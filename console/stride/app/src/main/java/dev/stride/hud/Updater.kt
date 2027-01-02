package dev.stride.hud

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import kotlin.concurrent.thread

/**
 * Finds a new version on our GitHub releases page, and installs it when asked.
 *
 * It never installs by itself: [start] runs only from a press, and Android then
 * asks its own question, which an app built for API 28 cannot skip.
 *
 * It sends nothing to the board. What it does do is take STRIDE down, so from
 * the press until the end [locked] is true and no workout can start, and it
 * hands over to Android only when [why] says nothing is moving.
 *
 * Only the release build has anywhere to look ([BuildConfig.UPDATE_BASE]). A
 * debug build is signed with another key, and the simulator is another app.
 */
class Updater(
    private val activity: Activity,
    private val autoCheck: () -> Boolean,
    private val onWelcome: () -> Boolean,
    private val why: () -> UpdateGate.Why,
    private val changed: () -> Unit,
) {
    private enum class State { IDLE, CHECKING, DOWNLOADING, INSTALLING }

    private val base = BuildConfig.UPDATE_BASE
    val enabled = base.isNotEmpty()

    private val prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    @Volatile private var state = State.IDLE
    @Volatile private var release: Updates.Release? = null
    /** Shown on the card until the next attempt. Empty when there is nothing to say. */
    @Volatile private var error = ""
    @Volatile private var got = 0L
    @Volatile private var cancelled = false
    @Volatile private var closed = false
    @Volatile private var checkedAt = 0L
    @Volatile private var nextCheckAt = SystemClock.elapsedRealtime() + FIRST_CHECK_MS
    @Volatile private var sessionId = NO_SESSION
    @Volatile private var backAt = 0L
    /** What to say once Android has let go of an install that was called off. */
    @Volatile private var ending = ""

    /** True from the press of UPDATE until it is over. No workout may start. */
    val locked: Boolean get() = state == State.DOWNLOADING || state == State.INSTALLING

    private val installer: PackageInstaller get() = activity.packageManager.packageInstaller

    private val results = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) = onInstallStatus(intent)
    }

    init {
        if (enabled) {
            val f = IntentFilter(ACTION_STATUS)
            if (Build.VERSION.SDK_INT >= 33) {
                activity.registerReceiver(results, f, Context.RECEIVER_NOT_EXPORTED)
            } else {
                @Suppress("UnspecifiedRegisterReceiverFlag")
                activity.registerReceiver(results, f)
            }
            // Whatever a previous run left half done must not finish behind us.
            dropSessions()
            apk().delete()
        }
    }

    fun close() {
        if (!enabled) return
        closed = true
        cancelled = true
        try { activity.unregisterReceiver(results) } catch (_: IllegalArgumentException) {}
    }

    // --- what the page sees -------------------------------------------------

    fun json(): JSONObject {
        val r = release
        val to = prefs.getInt(UPDATED_TO, 0)
        return JSONObject()
            .put("enabled", enabled)
            .put("auto", autoCheck())
            .put("state", state.name.lowercase())
            .put("installed", BuildConfig.VERSION_NAME)
            .put("available", r != null)
            .put("version", r?.name ?: "")
            .put("size", r?.size ?: 0L)
            .put("got", got)
            .put("moves", r?.moves ?: false)
            .put("notes", r?.notesJson() ?: JSONArray())
            .put("why", why().key)
            .put("error", error)
            .put("allowed", !enabled || mayInstall())
            .put("checkedAt", checkedAt)
            .put("updated", to == BuildConfig.VERSION_CODE)
            .put("updatedMoves", prefs.getBoolean(UPDATED_MOVES, true))
    }

    /** "GOT IT" on the screen that follows an update. */
    fun acknowledge() = prefs.edit().remove(UPDATED_TO).remove(UPDATED_MOVES).apply()

    // --- looking -------------------------------------------------------------

    /** Called every so often. Looks only from the home screen. */
    fun tick() {
        if (!enabled || closed) return
        if (state == State.INSTALLING) watchInstall()
        if (state != State.IDLE || !autoCheck() || !onWelcome()) return
        if (SystemClock.elapsedRealtime() >= nextCheckAt) check(byHand = false)
    }

    fun check(byHand: Boolean) {
        synchronized(this) {
            if (!enabled || state != State.IDLE) return
            state = State.CHECKING
        }
        error = ""
        changed()
        thread(name = "update-check") {
            try {
                val text = String(fetch(Updates.manifestUrl(base)).use {
                    readAll(it, Updates.MAX_MANIFEST_BYTES)
                })
                val r = Updates.parse(text)
                release = r.takeIf { Updates.isNewer(it, BuildConfig.VERSION_CODE, Build.VERSION.SDK_INT) }
                Log.i(TAG, "update: newest is ${r.name} (${r.code}), this is ${BuildConfig.VERSION_CODE}")
                checked()
            } catch (e: Exception) {
                if (e is Updates.Trouble && e.key == "none") {
                    release = null
                    checked()
                } else {
                    val t = Updates.trouble(e, System.currentTimeMillis())
                    Log.w(TAG, "update: check failed ($t): $e")
                    nextCheckAt = SystemClock.elapsedRealtime() + RETRY_MS
                    // A console with no internet is normal, and says so only to
                    // somebody who asked.
                    if (byHand) error = t
                }
            } finally {
                state = State.IDLE
                changed()
            }
        }
    }

    private fun checked() {
        checkedAt = System.currentTimeMillis()
        nextCheckAt = SystemClock.elapsedRealtime() + EVERY_MS
    }

    // --- installing ------------------------------------------------------------

    /** UPDATE was pressed. Runs on the same thread as every start button. */
    fun start() {
        val r = release ?: return
        if (!mayInstall()) { error = "permission"; changed(); return }
        synchronized(this) {
            if (!enabled || state != State.IDLE) return
            // Locked first and asked second, so nothing can start in between.
            state = State.DOWNLOADING
        }
        error = ""
        got = 0L
        cancelled = false
        val w = why()
        if (w != UpdateGate.Why.CLEAR) {
            Log.i(TAG, "update: not now — ${w.key}")
            state = State.IDLE
            changed()
            return
        }
        Log.i(TAG, "update: downloading ${r.name} (${r.code}), ${r.size} bytes")
        changed()
        thread(name = "update") {
            val file = apk()
            try {
                download(r, file)
                inspect(r, file)
                awaitClear()
                synchronized(this) {
                    if (cancelled) throw Updates.Trouble(CANCELLED)
                    state = State.INSTALLING
                    backAt = 0L
                }
                changed()
                prefs.edit().putInt(UPDATED_TO, r.code).putBoolean(UPDATED_MOVES, r.moves).commit()
                commit(file, r.size)
            } catch (e: Exception) {
                val t = Updates.trouble(e, System.currentTimeMillis())
                Log.w(TAG, "update: stopped ($t): $e")
                finish(if (e is Updates.Trouble && e.key == CANCELLED) "" else t)
            } finally {
                file.delete()
            }
        }
    }

    fun cancel() {
        cancelled = true
        if (state == State.INSTALLING) stopInstall("")
    }

    /**
     * From the poll loop, while an update is under way. A belt or a deck that
     * moves now — the machine's own START button, say — calls it off.
     */
    fun moved() {
        if (!locked) return
        val w = why()
        if (w != UpdateGate.Why.BELT && w != UpdateGate.Why.WORKOUT) return
        Log.w(TAG, "update: called off — ${w.key}")
        cancelled = true
        if (state == State.INSTALLING) stopInstall("moved") else error = "moved"
    }

    private fun download(r: Updates.Release, file: File) {
        val sum = MessageDigest.getInstance("SHA-256")
        var n = 0L
        var drawn = 0L
        fetch(Updates.apkUrl(base, r)).use { from ->
            file.outputStream().use { to ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    if (cancelled) throw Updates.Trouble(CANCELLED)
                    val k = from.read(buf)
                    if (k < 0) break
                    n += k
                    if (n > r.size) throw Updates.Trouble("file", "longer than promised")
                    to.write(buf, 0, k)
                    sum.update(buf, 0, k)
                    got = n
                    val now = SystemClock.elapsedRealtime()
                    if (now - drawn > 250) { drawn = now; changed() }
                }
            }
        }
        // A short file is a dropped connection, which trying again can fix.
        if (n < r.size) throw Updates.Trouble("internet", "only $n of ${r.size} bytes")
        val hex = sum.digest().joinToString("") { "%02x".format(it) }
        if (hex != r.sha256) throw Updates.Trouble("file", "checksum is $hex")
        changed()
    }

    /** Is this STRIDE, newer, and signed with the key that signed this one? */
    @Suppress("DEPRECATION")   // GET_SIGNATURES is the one that reads a file on every API from 24.
    private fun inspect(r: Updates.Release, file: File) {
        val pm = activity.packageManager
        val theirs = pm.getPackageArchiveInfo(file.path, PackageManager.GET_SIGNATURES)
            ?: throw Updates.Trouble("file", "not an app")
        val ours = pm.getPackageInfo(activity.packageName, PackageManager.GET_SIGNATURES)
        if (theirs.packageName != activity.packageName)
            throw Updates.Trouble("other", "it is ${theirs.packageName}")
        if (signers(theirs).isEmpty() || signers(theirs) != signers(ours))
            throw Updates.Trouble("signature")
        if (theirs.versionCode != r.code || theirs.versionCode <= BuildConfig.VERSION_CODE)
            throw Updates.Trouble("file", "version ${theirs.versionCode}")
        if ((theirs.applicationInfo?.flags ?: 0) and ApplicationInfo.FLAG_DEBUGGABLE != 0)
            throw Updates.Trouble("file", "debuggable")
    }

    @Suppress("DEPRECATION")
    private fun signers(p: PackageInfo): Set<String> =
        p.signatures?.map { it.toCharsString() }?.toSet() ?: emptySet()

    /** Taking the key out can take a moment to settle; anything else is a no. */
    private fun awaitClear() {
        val until = SystemClock.elapsedRealtime() + SETTLE_MS
        while (true) {
            if (cancelled) throw Updates.Trouble(CANCELLED)
            val w = why()
            if (w == UpdateGate.Why.CLEAR) return
            if (SystemClock.elapsedRealtime() > until) throw Updates.Trouble(
                if (w == UpdateGate.Why.BOARD) "board" else "moved", w.key)
            Thread.sleep(200)
        }
    }

    private fun commit(file: File, size: Long) {
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        params.setAppPackageName(activity.packageName)
        params.setSize(size)
        val id = installer.createSession(params)
        sessionId = id
        installer.openSession(id).use { s ->
            s.openWrite("stride.apk", 0, size).use { to ->
                file.inputStream().use { it.copyTo(to) }
                s.fsync(to)
            }
            // Mutable: Android writes its question into this intent.
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
            val pi = PendingIntent.getBroadcast(
                activity, id, Intent(ACTION_STATUS).setPackage(activity.packageName), flags)
            s.commit(pi.intentSender)
        }
    }

    @Suppress("DEPRECATION")
    private fun onInstallStatus(intent: Intent) {
        if (intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, NO_SESSION) != sessionId) return
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        Log.i(TAG, "update: android says $status " +
                (intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: ""))
        when (status) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                if (why() != UpdateGate.Why.CLEAR) { stopInstall("moved"); return }
                val ask = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                try {
                    activity.startActivity(ask)
                } catch (e: Exception) {
                    Log.e(TAG, "update: android could not ask", e)
                    stopInstall("android")
                }
            }
            // Android replaces us before this can arrive; nothing to do if it does.
            PackageInstaller.STATUS_SUCCESS -> Unit
            PackageInstaller.STATUS_FAILURE_ABORTED -> finish("")
            PackageInstaller.STATUS_FAILURE_BLOCKED -> finish("blocked")
            PackageInstaller.STATUS_FAILURE_CONFLICT,
            PackageInstaller.STATUS_FAILURE_INCOMPATIBLE -> finish("signature")
            PackageInstaller.STATUS_FAILURE_STORAGE -> finish("space")
            else -> finish("android")
        }
    }

    /** STRIDE is back in front: Android's question has been answered, or left. */
    fun resumed() {
        if (state == State.INSTALLING) backAt = SystemClock.elapsedRealtime()
    }

    /**
     * Some Androids say nothing when their question is dismissed. Waiting is
     * the safe side of that: INSTALL may have been pressed, and letting a
     * workout start with the install still running is the thing to avoid. So
     * the lock holds until Android has dropped the session.
     */
    private fun watchInstall() {
        val back = backAt
        if (back == 0L) return
        val gone = try { installer.getSessionInfo(sessionId) == null } catch (_: Exception) { false }
        if (gone && SystemClock.elapsedRealtime() - back > GONE_MS) finish(ending)
        else if (SystemClock.elapsedRealtime() - back > ANSWER_MS) stopInstall(ending)
    }

    private fun stopInstall(reason: String) {
        val id = sessionId
        try { installer.abandonSession(id) } catch (e: Exception) {
            Log.w(TAG, "update: could not drop the install: $e")
        }
        val still = try { installer.getSessionInfo(id) != null } catch (_: Exception) { false }
        // Still there means Android is part way through it. Stay locked.
        if (still) { ending = reason; backAt = SystemClock.elapsedRealtime(); return }
        finish(reason)
    }

    private fun finish(reason: String) {
        prefs.edit().remove(UPDATED_TO).remove(UPDATED_MOVES).apply()
        sessionId = NO_SESSION
        ending = ""
        // "moved" was set by the poll loop, which got there first.
        if (reason.isNotEmpty() || error != "moved") error = reason
        state = State.IDLE
        changed()
    }

    private fun dropSessions() {
        try {
            installer.mySessions.forEach {
                try { installer.abandonSession(it.sessionId) } catch (_: Exception) {}
            }
        } catch (e: Exception) { Log.w(TAG, "update: $e") }
    }

    // --- Android's permission to install ----------------------------------------

    @Suppress("DEPRECATION")
    private fun mayInstall(): Boolean = try {
        if (Build.VERSION.SDK_INT >= 26) activity.packageManager.canRequestPackageInstalls()
        else android.provider.Settings.Secure.getInt(
            activity.contentResolver, android.provider.Settings.Secure.INSTALL_NON_MARKET_APPS, 0) == 1
    } catch (e: Exception) { Log.w(TAG, "update: $e"); false }

    fun openPermission() {
        val i = if (Build.VERSION.SDK_INT >= 26)
            Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                   Uri.parse("package:${activity.packageName}"))
        else Intent(android.provider.Settings.ACTION_SECURITY_SETTINGS)
        error = ""
        try { activity.startActivity(i) } catch (e: Exception) {
            Log.w(TAG, "update: no settings screen for that: $e")
            error = "permission"
            changed()
        }
    }

    // --- the network --------------------------------------------------------------

    private fun fetch(from: URL): InputStream {
        var url = from
        repeat(MAX_HOPS) {
            if (!Updates.allowed(url, base)) throw Updates.Trouble("file", "sent to ${url.host}")
            val c = url.openConnection() as HttpURLConnection
            c.connectTimeout = 15_000
            c.readTimeout = 20_000
            c.instanceFollowRedirects = false
            c.useCaches = false
            c.setRequestProperty("User-Agent", "STRIDE")
            when (val code = c.responseCode) {
                200 -> return c.inputStream
                301, 302, 303, 307, 308 -> {
                    val to = c.getHeaderField("Location")
                    c.disconnect()
                    url = URL(url, to ?: throw Updates.Trouble("internet", "redirect to nowhere"))
                }
                // No release has been published yet.
                404 -> { c.disconnect(); throw Updates.Trouble("none") }
                else -> { c.disconnect(); throw Updates.Trouble("internet", "HTTP $code") }
            }
        }
        throw Updates.Trouble("internet", "too many redirects")
    }

    private fun readAll(from: InputStream, max: Int): ByteArray {
        val out = ByteArrayOutputStream()
        val buf = ByteArray(8192)
        while (true) {
            val k = from.read(buf)
            if (k < 0) return out.toByteArray()
            out.write(buf, 0, k)
            if (out.size() > max) throw Updates.Trouble("file", "update.json is too long")
        }
    }

    private fun apk() = File(activity.cacheDir, "update.apk")

    companion object {
        private const val TAG = "Stride"
        const val PREFS = "stride_updates"
        /** The version Android was asked to install, so the next start can say so. */
        const val UPDATED_TO = "updated_to"
        const val UPDATED_MOVES = "updated_moves"

        private const val ACTION_STATUS = "dev.stride.hud.UPDATE_STATUS"
        private const val CANCELLED = "cancelled"
        private const val NO_SESSION = -1
        private const val MAX_HOPS = 5

        /** Wi-Fi joins about ten seconds after boot. */
        private const val FIRST_CHECK_MS = 30_000L
        private const val RETRY_MS = 30 * 60_000L
        private const val EVERY_MS = 24 * 3_600_000L
        private const val SETTLE_MS = 20_000L
        private const val GONE_MS = 3_000L
        private const val ANSWER_MS = 60_000L
        const val TICK_MS = 1_000L
    }
}
