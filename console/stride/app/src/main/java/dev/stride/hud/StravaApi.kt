package dev.stride.hud

import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.zip.GZIPOutputStream

/**
 * The five calls STRIDE makes to Strava, and nothing that decides anything.
 *
 * Strava is moving the v3 API to a new host and retiring this one on
 * 1 June 2027. Its pages don't agree yet on the new name, so [API] is still
 * the old address and is the one line to change.
 * https://developers.strava.com/docs/changelog/
 */
class StravaApi(private val site: String = SITE, private val api: String = API) {

    /** [body] is an empty object when the answer wasn't JSON. */
    class Reply(val status: Int, val body: JSONObject) {
        val ok get() = status in 200..299
        /** Worth the same request again later: their trouble, or too many requests. */
        val later get() = status == 429 || status >= 500
    }

    fun authorizeUrl(clientId: String, redirect: String, state: String): String =
        "$site/oauth/authorize?" + form(
            "client_id" to clientId, "redirect_uri" to redirect, "response_type" to "code",
            // Always shown, so a phone signed in as somebody else is noticed.
            "approval_prompt" to "force", "scope" to SCOPES, "state" to state)

    fun exchange(clientId: String, secret: String, code: String): Reply =
        post("$api/oauth/token", form("client_id" to clientId, "client_secret" to secret,
            "code" to code, "grant_type" to "authorization_code"))

    fun refresh(clientId: String, secret: String, refreshToken: String): Reply =
        post("$api/oauth/token", form("client_id" to clientId, "client_secret" to secret,
            "refresh_token" to refreshToken, "grant_type" to "refresh_token"))

    fun revoke(clientId: String, secret: String, token: String): Reply =
        post("$site/oauth/revoke", form("token" to token),
            auth = "Basic " + base64("$clientId:$secret".toByteArray()))

    fun upload(access: String, tcx: String, fields: Map<String, String>, filename: String): Reply {
        val edge = "stride-" + java.util.UUID.randomUUID()
        val body = ByteArrayOutputStream()
        for ((k, v) in fields) {
            body.write("--$edge\r\nContent-Disposition: form-data; name=\"$k\"\r\n\r\n$v\r\n".toByteArray())
        }
        body.write(("--$edge\r\nContent-Disposition: form-data; name=\"file\"; filename=\"$filename\"\r\n" +
                "Content-Type: application/octet-stream\r\n\r\n").toByteArray())
        val zipped = ByteArrayOutputStream()
        GZIPOutputStream(zipped).use { it.write(tcx.toByteArray()) }
        body.write(zipped.toByteArray())
        body.write("\r\n--$edge--\r\n".toByteArray())
        return send("POST", "$api/uploads", body.toByteArray(), "multipart/form-data; boundary=$edge", "Bearer $access")
    }

    fun uploadStatus(access: String, uploadId: String): Reply =
        send("GET", "$api/uploads/$uploadId", null, null, "Bearer $access")

    private fun post(url: String, body: String, auth: String? = null) =
        send("POST", url, body.toByteArray(), "application/x-www-form-urlencoded", auth)

    private fun send(method: String, url: String, body: ByteArray?, type: String?, auth: String?): Reply {
        val c = URL(url).openConnection() as HttpURLConnection
        try {
            c.requestMethod = method
            c.connectTimeout = 15_000
            c.readTimeout = 30_000
            c.instanceFollowRedirects = false
            auth?.let { c.setRequestProperty("Authorization", it) }
            if (body != null) {
                c.doOutput = true
                c.setRequestProperty("Content-Type", type)
                c.setFixedLengthStreamingMode(body.size)
                c.outputStream.use { it.write(body) }
            }
            val status = c.responseCode
            val text = (if (status < 400) c.inputStream else c.errorStream)
                ?.use { it.readBytes().toString(Charsets.UTF_8) }.orEmpty()
            return Reply(status, try { JSONObject(text) } catch (e: Exception) { JSONObject() })
        } finally {
            c.disconnect()
        }
    }

    companion object {
        const val SITE = "https://www.strava.com"
        const val API = "https://www.strava.com/api/v3"
        /** Write only. STRIDE has no reason to read anybody's activities. */
        const val SCOPES = "read,activity:write"

        fun form(vararg pairs: Pair<String, String>): String =
            pairs.joinToString("&") { (k, v) -> "$k=" + URLEncoder.encode(v, "UTF-8") }

        /** java.util.Base64 is API 26 and android.util.Base64 isn't in unit tests. */
        fun base64(b: ByteArray): String {
            val abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
            val out = StringBuilder()
            for (i in b.indices step 3) {
                val n = (b[i].toInt() and 255 shl 16) or
                        ((b.getOrElse(i + 1) { 0 }.toInt() and 255) shl 8) or
                        (b.getOrElse(i + 2) { 0 }.toInt() and 255)
                out.append(abc[n shr 18 and 63]).append(abc[n shr 12 and 63])
                out.append(if (i + 1 < b.size) abc[n shr 6 and 63] else '=')
                out.append(if (i + 2 < b.size) abc[n and 63] else '=')
            }
            return out.toString()
        }
    }
}
