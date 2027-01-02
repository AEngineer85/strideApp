package dev.stride.hud

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.net.URL
import java.security.cert.CertificateExpiredException
import java.security.cert.CertificateNotYetValidException

/**
 * What a published update is, and whether this console should want it.
 *
 * Everything here is plain Kotlin so it can be tested without a console. The
 * parts that need Android are in [Updater].
 *
 * The release workflow publishes two files: the APK, and `update.json`, which
 * describes it. Nothing in `update.json` is trusted to say the APK is ours. It
 * only says what to fetch and what to tell the person; the APK's own signature
 * is what decides, in [Updater] and then again in Android.
 */
object Updates {

    /** Bigger than any STRIDE build, and small enough not to fill a console. */
    const val MAX_BYTES = 64L * 1024 * 1024
    const val MAX_MANIFEST_BYTES = 64 * 1024

    /**
     * A clock before this is wrong, whatever it says. The updater didn't exist
     * until 2027, and a console that has lost its date reads 2010 or 2022.
     */
    const val EARLIEST_MS = 1_798_761_600_000L   // 2027-01-01T00:00:00Z

    class Note(val title: String, val text: String, val moves: Boolean) {
        fun json(): JSONObject =
            JSONObject().put("title", title).put("text", text).put("moves", moves)
    }

    class Release(
        val code: Int,
        val name: String,
        val minSdk: Int,
        val tag: String,
        val file: String,
        val size: Long,
        val sha256: String,
        val notes: List<Note>,
    ) {
        /** Does anything in it change how the belt or the deck moves? */
        val moves: Boolean get() = notes.any { it.moves }
        fun notesJson(): JSONArray = JSONArray().apply { notes.forEach { put(it.json()) } }
    }

    private val SAFE_NAME = Regex("[A-Za-z0-9][A-Za-z0-9._-]{0,79}")
    private val SHA256 = Regex("[0-9a-f]{64}")

    /**
     * Read `update.json`, or throw [JSONException] if any of it is off.
     *
     * The tag and file name become part of an address, so they may only be
     * plain names: no slashes, and nothing that climbs out of our releases.
     */
    fun parse(text: String): Release {
        val o = JSONObject(text)
        val r = Release(
            code = o.getInt("versionCode"),
            name = o.getString("versionName").take(24),
            minSdk = o.getInt("minSdk"),
            tag = o.getString("tag"),
            file = o.getString("file"),
            size = o.getLong("size"),
            sha256 = o.getString("sha256").lowercase(),
            notes = o.optJSONArray("notes")?.let { a ->
                (0 until minOf(a.length(), 8)).map { i ->
                    val n = a.getJSONObject(i)
                    Note(n.getString("title").take(80), n.optString("text").take(240),
                         n.optBoolean("moves", false))
                }
            } ?: emptyList(),
        )
        if (r.code <= 0) throw JSONException("versionCode")
        if (!SAFE_NAME.matches(r.tag)) throw JSONException("tag")
        if (!SAFE_NAME.matches(r.file) || !r.file.endsWith(".apk")) throw JSONException("file")
        if (r.size !in 1..MAX_BYTES) throw JSONException("size")
        if (!SHA256.matches(r.sha256)) throw JSONException("sha256")
        return r
    }

    fun isNewer(r: Release, installedCode: Int, sdk: Int): Boolean =
        r.code > installedCode && r.minSdk <= sdk

    /** [base] is a GitHub releases page: https://github.com/owner/repo/releases */
    fun manifestUrl(base: String) = URL("$base/latest/download/update.json")
    fun apkUrl(base: String, r: Release) = URL("$base/download/${r.tag}/${r.file}")

    /**
     * May the download go here?
     *
     * GitHub answers with a redirect to its file host, so redirects have to be
     * followed, but only to GitHub, and never down from https.
     */
    fun allowed(url: URL, base: String): Boolean {
        val home = URL(base)
        if (url.protocol != home.protocol) return false
        if (!url.userInfo.isNullOrEmpty()) return false
        return (url.host == home.host && url.port == home.port) ||
            (home.host == "github.com" && url.port == -1 &&
                url.host.endsWith(".githubusercontent.com"))
    }

    /** Why a check or a download failed, as one word the page has a sentence for. */
    fun trouble(e: Throwable, nowMs: Long): String {
        // First, because a wrong clock shows up as several different failures.
        if (nowMs < EARLIEST_MS) return "date"
        var c: Throwable? = e
        var depth = 0
        while (c != null && depth++ < 10) {
            if (c is CertificateExpiredException || c is CertificateNotYetValidException) return "date"
            c = c.cause
        }
        return when (e) {
            is Trouble -> e.key
            is JSONException -> "file"
            is javax.net.ssl.SSLException -> "secure"
            is java.io.IOException -> "internet"
            else -> "android"
        }
    }

    class Trouble(val key: String, detail: String = key) : Exception(detail)
}
