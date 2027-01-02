package dev.stride.hud

import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.InputStream
import java.net.Inet4Address
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.security.SecureRandom

/**
 * The page a phone opens to link one person's Strava.
 *
 * **Why a phone.** Strava's sign-in is a web page, and the console is the wrong
 * place for it: its browser can be from 2016, Google sign-in refuses to run
 * inside apps, and nobody should type a password on a treadmill. So the console
 * shows a QR code, the phone signs in, and Strava sends the phone back here.
 *
 * **How it is kept small.** The server exists only while the link screen is
 * open, for one person, for [OPEN_MS] at most, or [FIRST_MS] the first time. Every address starts with a
 * random code shown on the console, and enough wrong guesses close it. It can
 * save a Strava app and finish a sign-in. It can't read anything back out, and
 * it can't reach the belt.
 */
class StravaSetup(
    private val strava: StravaLink,
    private val nameOf: (String) -> String?,
    private val log: (String) -> Unit = {},
    private val port: Int = PORT,
    private val address: () -> String? = ::homeAddress,
) {
    private class Visit(val personId: String, val code: String, val state: String, val server: ServerSocket,
                        openMs: Long) {
        val closesAt = System.nanoTime() + openMs * 1_000_000
        @Volatile var wrong = 0
        fun expired() = System.nanoTime() > closesAt
    }

    private class Request(val method: String, val path: String, val query: Map<String, String>,
                          val host: String, val form: Map<String, String>)
    private class Page(val status: Int, val body: String, val location: String? = null)

    @Volatile private var visit: Visit? = null
    private val random = SecureRandom()

    /** Open for [personId]. What the settings page draws, or an `error` to show instead. */
    @Synchronized
    fun open(personId: String): JSONObject {
        close()
        val ip = address() ?: return JSONObject().put("error", "The treadmill isn't on wifi. Connect it, then try again.")
        val socket = try { ServerSocket(port) } catch (e: Exception) {
            log("setup port busy (${e.message})")
            return JSONObject().put("error", "The link page couldn't open. Restart STRIDE and try again.")
        }
        val openMs = if (strava.hasApp()) OPEN_MS else FIRST_MS
        val v = Visit(personId, word(8), word(24), socket, openMs)
        visit = v
        Thread({ serve(v) }, "stride-strava-setup").apply { isDaemon = true }.start()
        val url = "http://$ip:${socket.localPort}/${v.code}"
        return JSONObject().put("url", url).put("qr", qr(url)).put("minutes", openMs / 60_000)
    }

    @Synchronized
    fun close() {
        try { visit?.server?.close() } catch (_: Exception) {}
        visit = null
    }

    fun isOpen(): Boolean = visit?.let { !it.expired() } ?: false

    private fun word(n: Int) = (1..n).map { ALPHABET[random.nextInt(ALPHABET.length)] }.joinToString("")

    // --- HTTP --------------------------------------------------------------------------

    private fun serve(v: Visit) {
        v.server.soTimeout = 1_000
        while (!v.server.isClosed) {
            if (v.expired() || v.wrong >= MAX_WRONG) break
            val s = try { v.server.accept() } catch (e: java.net.SocketTimeoutException) { continue }
                    catch (e: Exception) { break }
            // Phones open spare connections and say nothing on them, so each gets a thread.
            Thread({
                val finished = try { s.use { answer(v, it) } } catch (e: Exception) { false }
                if (finished) try { v.server.close() } catch (_: Exception) {}
            }, "stride-strava-page").apply { isDaemon = true }.start()
        }
        try { v.server.close() } catch (_: Exception) {}
        if (visit === v) visit = null
    }

    /** True once the person is linked and the page is no longer needed. */
    private fun answer(v: Visit, s: Socket): Boolean {
        s.soTimeout = 5_000
        val r = read(BufferedInputStream(s.getInputStream())) ?: return false
        val before = strava.status(v.personId).let { it.optBoolean("linked") && !it.optBoolean("relink") }
        val p = route(v, r)
        val body = p.body.toByteArray()
        val head = "HTTP/1.1 ${p.status} ${if (p.status < 400) "OK" else "Error"}\r\n" +
            (p.location?.let { "Location: $it\r\n" } ?: "") +
            "Content-Type: text/html; charset=utf-8\r\nContent-Length: ${body.size}\r\n" +
            // The address holds the code, so it isn't passed on to Strava.
            "Referrer-Policy: no-referrer\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
        s.getOutputStream().apply { write(head.toByteArray()); write(body); flush() }
        return !before && strava.status(v.personId).let { it.optBoolean("linked") && !it.optBoolean("relink") }
    }

    private fun route(v: Visit, r: Request): Page {
        val parts = r.path.trim('/').split('/')
        if (parts[0] != v.code) {
            // A browser asks for its icon unprompted. That is not a guess.
            if (r.path != "/favicon.ico") v.wrong++
            return Page(404, page("Not found", "<p>Scan the code on the treadmill again.</p>"))
        }
        val who = esc(nameOf(v.personId) ?: "this person")
        val home = "/${v.code}"
        return when (parts.getOrElse(1) { "" }) {
            "" -> if (!strava.hasApp() || r.query["app"] == "1") appForm(v, r, "") else linkPage(v, r, who, "")
            "app" -> if (r.method == "POST" && strava.saveApp(r.form["id"].orEmpty(), r.form["secret"].orEmpty()))
                Page(303, "", home)
                else appForm(v, r, "Those don't look right. The ID is a number and the secret is a long string of letters and digits.")
            "callback" -> finish(v, r, who, r.query)
            "paste" -> finish(v, r, who, params(r.form["address"].orEmpty().trim().substringAfter('?', "").substringBefore('#')))
            else -> Page(404, page("Not found", ""))
        }
    }

    private fun finish(v: Visit, r: Request, who: String, q: Map<String, String>): Page {
        if (q["state"] != v.state) return linkPage(v, r, who, "That wasn't the address from this link. Start again below.")
        if (q["error"] != null) return linkPage(v, r, who, "Strava wasn't given permission. Nothing was linked.")
        val problem = strava.connect(v.personId, q["code"].orEmpty(), q["scope"].orEmpty(), nameOf)
        if (problem != null) return linkPage(v, r, who, problem)
        return Page(200, page("Linked", "<p>$who's workouts will now go to Strava when they finish. You can close this page.</p>"))
    }

    private fun appForm(v: Visit, r: Request, problem: String): Page {
        val domain = esc(r.host.substringBefore(':'))
        return Page(200, page("Step 1 of 2: Set up Strava", warn(problem) +
            "<p>This is needed once for the whole treadmill, and takes about 5 minutes. " +
            "Whoever does it needs a Strava subscription. Strava calls what you make here an app, but there is nothing to install.</p><ol>" +
            "<li>Open <a target=_blank rel=noopener href=https://www.strava.com/settings/api>strava.com/settings/api</a> and sign in. Come back to this page when you need to.</li>" +
            "<li>Fill in the form there:<table>" +
            "<tr><td>Name<td><code>STRIDE treadmill</code>" +
            "<tr><td>Category<td>Any" +
            "<tr><td>Club<td>Leave empty" +
            "<tr><td>Website<td><code>https://example.com</code>" +
            "<tr><td>Authorization Callback Domain<td><code>$domain</code></table>" +
            "The last one has to match exactly. If Strava asks for an icon, any picture will do.</li>" +
            "<li>Create it. Strava then shows a <b>Client ID</b> and a <b>Client Secret</b>.</li>" +
            "<li>Copy both into the boxes below and press <b>Save</b>.</li></ol>" +
            "<form method=post action=/${v.code}/app><label>Client ID<input name=id inputmode=numeric autocomplete=off required value=\"${esc(r.form["id"].orEmpty())}\"></label>" +
            "<label>Client Secret<input name=secret autocomplete=off autocapitalize=off spellcheck=false required></label>" +
            "<button>Save</button></form>" +
            "<p class=s>They are kept on the treadmill only. Don't share the secret. This page is not encrypted, so use your own wifi.</p>"))
    }

    private fun linkPage(v: Visit, r: Request, who: String, problem: String): Page {
        val direct = strava.authorizeUrl("http://${r.host}/${v.code}/callback", v.state)
        val local = strava.authorizeUrl("http://localhost/", v.state)
        return Page(200, page(if (strava.anyLinked()) "Link $who to Strava" else "Step 2 of 2: Link $who", warn(problem) +
            "<ol><li>Press the button and sign in to Strava as <b>$who</b>. If this phone uses someone else's Strava, sign out there first.</li>" +
            "<li>Leave the box about uploading activities ticked, and approve.</li>" +
            "<li>You come back here, and the treadmill's screen changes to Linked.</li></ol>" +
            (if (strava.anyLinked()) "<p>A new Strava app only accepts the person who made it. To add anyone else, they first raise its limit to 10 people at " +
                "<a target=_blank rel=noopener href=https://www.strava.com/settings/api>strava.com/settings/api</a>.</p>" else "") +
            "<p><a class=b href=\"${esc(direct)}\">Connect with Strava</a></p>" +
            "<details><summary>Strava says the redirect address is invalid</summary>" +
            "<p>Set the app's Authorization Callback Domain to <code>${esc(r.host.substringBefore(':'))}</code> and try again. Or do it by hand:</p>" +
            "<ol><li><a target=_blank rel=noopener href=\"${esc(local)}\">Open Strava this way</a> and approve.</li>" +
            "<li>The next page won't load. That is expected. Copy its whole address.</li>" +
            "<li>Paste it here.</li></ol>" +
            "<form method=post action=/${v.code}/paste><input name=address autocomplete=off autocapitalize=off required>" +
            "<button>Finish</button></form></details>" +
            "<p class=s><a href=\"/${v.code}?app=1\">Use a different Strava app</a></p>"))
    }

    private fun warn(s: String) = if (s.isEmpty()) "" else "<p class=w>${esc(s)}</p>"

    private fun page(title: String, body: String) =
        "<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content=\"width=device-width,initial-scale=1\">" +
        "<title>$title</title><style>body{font:17px/1.5 sans-serif;max-width:30em;margin:0 auto;padding:24px;color:#1d2433;background:#fff}" +
        "h1{font-size:26px}label{display:block;margin:14px 0}input{display:block;width:100%;box-sizing:border-box;font-size:17px;padding:12px;margin:6px 0;border:1px solid #8a93a6;border-radius:8px}" +
        "button,.b{display:inline-block;background:#c73800;color:#fff;border:0;border-radius:8px;padding:14px 22px;font-size:18px;font-weight:700;text-decoration:none}" +
        "ol{padding-left:22px}table{margin:10px 0;border-collapse:collapse}td{display:block;padding:2px 0}td:first-child{padding-top:10px;font-weight:700}" +
        "code{-webkit-user-select:all;user-select:all;overflow-wrap:break-word;background:#eef0f4;padding:2px 6px;border-radius:4px}.w{background:#fdecea;color:#7a1c10;padding:12px;border-radius:8px}.s{font-size:15px;color:#555e70}" +
        "summary{padding:10px 0}li{margin:8px 0}</style><h1>$title</h1>$body</html>"

    private fun read(input: InputStream): Request? {
        val head = StringBuilder()
        while (!head.endsWith("\r\n\r\n")) {
            val b = input.read()
            if (b < 0 || head.length > 16_384) return null
            head.append(b.toChar())
        }
        val lines = head.toString().trim().split("\r\n")
        val first = lines[0].split(" ")
        if (first.size < 2) return null
        val headers = lines.drop(1).associate {
            it.substringBefore(':').trim().lowercase() to it.substringAfter(':').trim() }
        // Goes into a link and a page, so only what a host can look like.
        val host = headers["host"].orEmpty()
        if (!Regex("[A-Za-z0-9.-]{1,100}(:\\d{1,5})?").matches(host)) return null
        val length = headers["content-length"]?.toIntOrNull() ?: 0
        if (length !in 0..8_192) return null
        val body = ByteArray(length)
        var got = 0
        while (got < length) {
            val n = input.read(body, got, length - got)
            if (n < 0) break
            got += n
        }
        return Request(first[0], first[1].substringBefore('?'), params(first[1].substringAfter('?', "")),
            host, params(String(body, 0, got)))
    }

    companion object {
        /** Fixed, so the simulator can be reached with one `adb forward`. */
        const val PORT = 8791
        const val OPEN_MS = 15 * 60_000L
        /** The first time there is a form to fill in at Strava as well. */
        const val FIRST_MS = 30 * 60_000L
        private const val MAX_WRONG = 20
        /** No 0/o or 1/l: it may be typed from across the room. */
        private const val ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"

        fun params(s: String): Map<String, String> = s.split('&').filter { '=' in it }.associate {
            fun d(x: String) = try { URLDecoder.decode(x, "UTF-8") } catch (e: Exception) { "" }
            d(it.substringBefore('=')) to d(it.substringAfter('='))
        }

        fun esc(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace("\"", "&quot;").replace("'", "&#39;")

        /** One string of 0s and 1s per row, for the page to draw. */
        fun qr(text: String): JSONArray {
            val q = io.nayuki.qrcodegen.QrCode.encodeText(text, io.nayuki.qrcodegen.QrCode.Ecc.MEDIUM)
            return JSONArray((0 until q.size).map { y ->
                (0 until q.size).joinToString("") { x -> if (q.getModule(x, y)) "1" else "0" } })
        }

        /** This console's address on the home network. */
        fun homeAddress(): String? = try {
            NetworkInterface.getNetworkInterfaces().asSequence()
                .filter { it.isUp && !it.isLoopback }
                .sortedBy { if (it.name.startsWith("wlan") || it.name.startsWith("eth")) 0 else 1 }
                .flatMap { it.inetAddresses.asSequence() }
                .filterIsInstance<Inet4Address>().firstOrNull { it.isSiteLocalAddress }?.hostAddress
        } catch (e: Exception) { null }
    }
}
