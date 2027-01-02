package dev.stride.hud

import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

/**
 * Each person's own Strava account, and the walks waiting to go to it.
 *
 * **Nothing here touches the belt, the deck or the session.** It is handed a
 * walk after it has ended.
 *
 * **No secret is in the source or the APK.** The repo is public, so the Strava
 * app's ID and secret are typed in once at home (see [StravaSetup]) and live
 * with the tokens in this app's private storage. None of it is ever handed to
 * the settings page.
 *
 * **A walk is written down before it is sent** and deleted once Strava has it,
 * so no wifi, a power cut or Strava being down only delays it. The upload's own
 * id is saved the moment Strava gives it, and the walk's id goes along as
 * `external_id`, so a retry can't post a workout twice.
 */
class StravaLink(
    private val dir: File,
    private val api: StravaApi,
    private val clock: Clock,
    /** The simulator's walks never happened. They go up private and labelled. */
    private val pretend: Boolean = false,
    private val log: (String) -> Unit = {},
) {
    /** The console's two clocks and its boot counter, so tests can set them. */
    interface Clock {
        fun now(): Long
        fun uptime(): Long
        fun boot(): Int
    }

    private val storeFile = File(dir, "accounts.json")
    private val outbox = File(dir, "outbox")
    private val worker = Executors.newSingleThreadScheduledExecutor { r ->
        Thread(r, "stride-strava").apply { isDaemon = true }
    }
    private var next: ScheduledFuture<*>? = null
    private var misses = 0
    /** Asked to send again while already sending: a new walk must not wait out a retry. */
    private var asked = false

    /** {app:{id,secret}, links:{personId:{…}}}. Guarded by this. */
    private val store: JSONObject

    init {
        outbox.mkdirs()
        store = try {
            if (storeFile.exists()) JSONObject(storeFile.readText()) else JSONObject()
        } catch (e: Exception) {
            log("accounts unreadable (${e.message})")
            JSONObject()
        }
        if (!store.has("links")) store.put("links", JSONObject())
    }

    // --- the Strava app -----------------------------------------------------------

    @Synchronized fun hasApp() = store.has("app")
    @Synchronized private fun appId() = store.optJSONObject("app")?.optString("id").orEmpty()
    @Synchronized private fun appSecret() = store.optJSONObject("app")?.optString("secret").orEmpty()

    /** False when either doesn't look like what Strava's page shows. */
    @Synchronized
    fun saveApp(id: String, secret: String): Boolean {
        val i = id.trim()
        val s = secret.trim()
        if (!Regex("\\d{1,12}").matches(i) || !Regex("[0-9a-fA-F]{20,80}").matches(s)) return false
        // Tokens belong to the app that made them.
        if (appId().isNotEmpty() && appId() != i) links().keys().forEach { link(it)?.put("relink", true) }
        store.put("app", JSONObject().put("id", i).put("secret", s))
        save()
        return true
    }

    // --- accounts -------------------------------------------------------------------

    private fun links(): JSONObject = store.getJSONObject("links")
    @Synchronized private fun link(personId: String): JSONObject? = links().optJSONObject(personId)
    @Synchronized fun linked(personId: String) = personId.isNotBlank() && links().has(personId)

    @Synchronized fun anyLinked() = links().length() > 0

    fun authorizeUrl(redirect: String, state: String) = api.authorizeUrl(appId(), redirect, state)

    /** Trade the code from Strava's page for this person's tokens. Null, or what went wrong. */
    fun connect(personId: String, code: String, scope: String, nameOf: (String) -> String?): String? {
        if ("activity:write" !in scope.split(',', ' ')) {
            return "Strava didn't give permission to add workouts. Try again and leave the upload box ticked."
        }
        val r = try { api.exchange(appId(), appSecret(), code) } catch (e: Exception) {
            log("link failed (${e.javaClass.simpleName}: ${e.message})")
            return "The treadmill couldn't reach Strava. Check its wifi and its clock, then try again."
        }
        val athlete = r.body.optJSONObject("athlete")
        if (!r.ok || athlete == null || r.body.optString("refresh_token").isEmpty()) {
            log("link refused (${r.status})")
            return if (r.later) "Strava is busy. Try again in a few minutes."
            else "Strava refused the link (${r.status}). Check the Client ID and Client Secret. " +
                "If those are right, the Strava app may be at its limit of linked people."
        }
        val athleteId = athlete.optLong("id").toString()
        var replaced: String? = null
        synchronized(this) {
            // A phone is usually signed in as its owner, so linking a second
            // person from it quietly offers the first one's account.
            val other = links().keys().asSequence()
                .firstOrNull { it != personId && link(it)?.optString("athleteId") == athleteId }
            if (other != null) {
                // Strava may have retired that person's old tokens just now.
                putTokens(link(other)!!, r.body)
                save()
                return "That Strava account is already linked to ${nameOf(other) ?: "someone else"}. " +
                    "Sign out of Strava on this phone first, then link again."
            }
            val before = link(personId)
            if (before != null && before.optString("athleteId") != athleteId) replaced = before.optString("access")
            val now = JSONObject().put("athleteId", athleteId)
                .put("athlete", (athlete.optString("firstname") + " " + athlete.optString("lastname")).trim())
            putTokens(now, r.body)
            links().put(personId, now)
            save()
        }
        replaced?.let { revoke(it) }
        log("linked $personId")
        kick()
        return null
    }

    private fun putTokens(l: JSONObject, r: JSONObject) {
        l.put("access", r.optString("access_token")).put("refresh", r.optString("refresh_token"))
            .put("expiresAt", r.optLong("expires_at"))
        l.remove("relink")
    }

    /** Forget the account and everything waiting for it, and tell Strava. */
    fun unlink(personId: String) {
        val token = synchronized(this) {
            val l = link(personId) ?: return
            links().remove(personId)
            save()
            l.optString("refresh")
        }
        waiting(personId).forEach { it.delete() }
        log("unlinked $personId")
        worker.execute { revoke(token) }
    }

    private fun revoke(token: String) {
        try { api.revoke(appId(), appSecret(), token) } catch (e: Exception) { log("revoke failed (${e.message})") }
    }

    /** What the settings page may know. No tokens, no secret. */
    fun status(personId: String): JSONObject {
        val l = link(personId)
        val o = JSONObject().put("app", hasApp()).put("linked", l != null)
        if (l != null) synchronized(this) {
            o.put("athlete", l.optString("athlete")).put("relink", l.optBoolean("relink"))
                .put("last", l.optString("last")).put("problem", l.optBoolean("problem"))
                .put("waiting", waiting(personId).size)
        }
        return o
    }

    // --- walks -----------------------------------------------------------------------

    /** Keep a finished walk for Strava. [startUptimeMs] dates it later if the clock isn't set yet. */
    fun add(personId: String, walk: JSONObject, startUptimeMs: Long) {
        if (!linked(personId)) return
        // Off this thread: the caller is ending a workout and may still have a belt to stop.
        worker.execute {
            val id = walk.getJSONObject("summary").getString("id")
            write(File(outbox, "$personId.$id.json"), JSONObject().put("personId", personId).put("walk", walk)
                .put("boot", clock.boot()).put("startUptimeMs", startUptimeMs))
            files().sortedByDescending { it.lastModified() }.drop(KEEP).forEach { it.delete() }
            kick()
        }
    }

    /** Try now: a new walk, the network back, the clock set, or start-up. */
    @Synchronized
    fun kick() {
        asked = true
        misses = 0
        schedule(0)
    }

    @Synchronized
    private fun schedule(delayMs: Long) {
        if (worker.isShutdown) return
        next?.cancel(false)
        next = worker.schedule({ pass() }, delayMs, TimeUnit.MILLISECONDS)
    }

    private fun pass() {
        synchronized(this) { asked = false }
        val done = try { sendAll() } catch (e: InterruptedException) { return } catch (e: Exception) {
            log("stopped (${e.message})")
            false
        }
        synchronized(this) {
            if (!done && !asked) schedule(WAITS_MIN[minOf(misses++, WAITS_MIN.size - 1)] * 60_000L)
        }
    }

    fun stop() { worker.shutdownNow() }

    /** True when nothing is left that time alone would fix. */
    internal fun sendAll(): Boolean = synchronized(outbox) {
        // TLS checks dates, and this console boots in 2010 until NTP lands.
        if (clock.now() < SANE_EPOCH_MS) return@synchronized files().isEmpty()
        var done = true
        for (f in files().sortedBy { it.lastModified() }) {
            val o = read(f) ?: continue
            try {
                if (!sendOne(f, o)) done = false
            } catch (e: java.io.IOException) {
                log("waiting (${e.javaClass.simpleName}: ${e.message})")
                done = false
            }
        }
        done
    }

    /** True when this walk needs no retry: sent, refused for good, or its person must act. */
    private fun sendOne(f: File, o: JSONObject): Boolean {
        val person = o.optString("personId")
        val walk = o.getJSONObject("walk")
        val summary = walk.getJSONObject("summary")
        if (!linked(person)) { f.delete(); return true }
        if (link(person)?.optBoolean("relink") == true) return true   // kept until linked again

        val started = startOf(o, summary)
        if (started == 0L) {
            note(person, "One workout had no date, so it stayed on the treadmill.", true)
            f.delete()
            return true
        }
        var token = access(person) ?: return link(person)?.optBoolean("relink") != false

        if (o.optString("uploadId").isEmpty()) {
            val sport = StravaTcx.sportType(walk)
            val fields = linkedMapOf(
                "data_type" to "tcx.gz", "sport_type" to sport, "trainer" to "1",
                "external_id" to "stride-${summary.getString("id")}",
                "name" to (if (pretend) "Simulator test: " else "") + StravaTcx.name(walk),
                "description" to (if (pretend) "Made by the STRIDE simulator. Nobody ran this. " else "") +
                    StravaTcx.description(walk))
            if (pretend) fields["visibility"] = "only_me"
            val tcx = StravaTcx.build(walk, started)
            val file = "stride-${summary.getString("id")}.tcx.gz"
            var r = api.upload(token, tcx, fields, file)
            if (r.status == 401) {
                token = access(person, force = true) ?: return link(person)?.optBoolean("relink") != false
                r = api.upload(token, tcx, fields, file)
            }
            if (r.later) return false
            val id = r.body.optString("id_str").ifEmpty { r.body.opt("id")?.toString().orEmpty() }
            if (r.status == 401 || r.status == 403) { needsLink(person); return true }
            if (!r.ok || id.isEmpty() || id == "null") return refused(f, person, r)
            o.put("uploadId", id)
            write(f, o)
        }

        // Usually ready in a couple of seconds. If not, the next pass asks again.
        for (i in 0 until POLLS) {
            val r = api.uploadStatus(token, o.getString("uploadId"))
            if (r.status == 401) { access(person, force = true); return false }
            if (r.later) return false
            if (!r.ok) return refused(f, person, r)
            if (!r.body.isNull("error") && r.body.optString("error").isNotBlank()) return refused(f, person, r)
            if (!r.body.isNull("activity_id")) {
                note(person, "Last workout is on Strava.", false)
                log("sent ${summary.getString("id")}")
                f.delete()
                return true
            }
            Thread.sleep(POLL_MS)
        }
        return false
    }

    /** Strava has said no to this file, and would again. */
    private fun refused(f: File, person: String, r: StravaApi.Reply): Boolean {
        val why = r.body.optString("error").ifBlank { r.body.optString("message") }
        if (why.contains("duplicate of", ignoreCase = true)) {
            note(person, "Last workout is on Strava.", false)
        } else {
            log("refused (${r.status}: $why)")
            note(person, "Strava didn't accept the last workout. It is still on the treadmill.", true)
        }
        f.delete()
        return true
    }

    private fun startOf(o: JSONObject, summary: JSONObject): Long {
        val known = summary.optLong("startedAtMs")
        if (known > 0L) return known
        // Same arithmetic as History.Walk.dated: good only within one boot.
        val up = clock.uptime()
        val at = o.optLong("startUptimeMs")
        if (clock.boot() < 0 || o.optInt("boot", -1) != clock.boot() || at !in 1L..up) return 0L
        return clock.now() - (up - at)
    }

    /**
     * A token good for at least a few minutes. Null if Strava can't be asked
     * now, or if the person has to link again (then `relink` is set).
     */
    private fun access(person: String, force: Boolean = false): String? {
        val l = link(person) ?: return null
        if (!force && l.optLong("expiresAt") * 1000 - clock.now() > 5 * 60_000L) return l.optString("access")
        val r = api.refresh(appId(), appSecret(), l.optString("refresh"))
        if (r.later) return null
        if (!r.ok || r.body.optString("refresh_token").isEmpty()) {
            log("token refused (${r.status})")
            needsLink(person)
            return null
        }
        return synchronized(this) {
            // Unlinked while we were asking: don't bring it back.
            val now = link(person) ?: return null
            // Saved before it is used: the old refresh token is already dead.
            putTokens(now, r.body)
            save()
            now.optString("access")
        }
    }

    @Synchronized
    private fun needsLink(person: String) {
        link(person)?.put("relink", true) ?: return
        save()
    }

    @Synchronized
    private fun note(person: String, text: String, problem: Boolean) {
        link(person)?.put("last", text)?.put("problem", problem) ?: return
        save()
    }

    // --- files ------------------------------------------------------------------------

    private fun files(): List<File> = outbox.listFiles { f -> f.name.endsWith(".json") }?.toList() ?: emptyList()

    /** By file name, so the settings page isn't reading whole workouts to count them. */
    private fun waiting(personId: String) = files().filter { it.name.startsWith("$personId.") }

    private fun read(f: File): JSONObject? = try { JSONObject(f.readText()) } catch (e: Exception) { null }

    @Synchronized private fun save() = write(storeFile, store)

    /** Whole, then moved into place: losing power mid-write is ordinary here. */
    private fun write(f: File, o: JSONObject) {
        try {
            val tmp = File(f.parentFile, f.name + ".tmp")
            tmp.writeText(o.toString())
            if (!tmp.renameTo(f)) { f.writeText(o.toString()); tmp.delete() }
        } catch (e: Exception) {
            log("could not save ${f.name} (${e.message})")
        }
    }

    companion object {
        /** As MainActivity.SANE_EPOCH_MS, which a unit test can't load. */
        const val SANE_EPOCH_MS = 1_704_067_200_000L
        const val KEEP = 30
        private const val POLLS = 8
        private const val POLL_MS = 1_500L
        private val WAITS_MIN = longArrayOf(1, 5, 15, 60)
    }
}
