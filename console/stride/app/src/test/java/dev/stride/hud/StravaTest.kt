package dev.stride.hud

import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.ByteArrayInputStream
import java.net.HttpURLConnection
import java.net.ServerSocket
import java.net.URL
import java.util.zip.GZIPInputStream
import javax.xml.parsers.DocumentBuilderFactory

/** Linking and uploading, against a pretend Strava on this machine. */
class StravaTest {
    @get:Rule val tmp = TemporaryFolder()

    private val now = 1_800_000_000_000L
    private val clock = object : StravaLink.Clock {
        var time = now
        var up = 1_000_000L
        var bootNo = 4
        override fun now() = time
        override fun uptime() = up
        override fun boot() = bootNo
    }
    private val secret = "0123456789abcdef0123456789abcdef01234567"

    private lateinit var web: ServerSocket
    private val calls = ArrayList<String>()
    private val uploads = ArrayList<ByteArray>()
    private var athlete = 77L
    private var tokenStatus = 200
    private var uploadStatus = 201
    private var error: String? = null
    private var serial = 0

    private fun strava(method: String, path: String, b: ByteArray): Pair<Int, String> = when {
        path == "/api/v3/oauth/token" -> {
            val f = StravaSetup.params(String(b))
            serial++
            tokenStatus to JSONObject().put("access_token", "a$serial").put("refresh_token", "r$serial")
                .put("expires_at", clock.time / 1000 + 21_600).apply {
                    if (f["grant_type"] == "authorization_code") put("athlete",
                        JSONObject().put("id", athlete).put("firstname", "Test").put("lastname", "Walker"))
                }.toString()
        }
        path == "/api/v3/uploads" && method == "POST" -> {
            uploads.add(b)
            uploadStatus to """{"id":5,"id_str":"5","error":null,"activity_id":null}"""
        }
        path == "/api/v3/uploads/5" -> 200 to JSONObject().put("id", 5).put("error", error ?: JSONObject.NULL)
            .put("activity_id", if (error == null) 99 else JSONObject.NULL).toString()
        path == "/oauth/revoke" -> 200 to ""
        else -> 404 to ""
    }

    @Before fun up() {
        web = ServerSocket(0)
        Thread {
            while (true) {
                val s = try { web.accept() } catch (e: Exception) { break }
                s.use {
                    val input = s.getInputStream()
                    val head = StringBuilder()
                    while (!head.endsWith("\r\n\r\n")) head.append(input.read().toChar())
                    val n = Regex("(?i)content-length: (\\d+)").find(head)?.groupValues?.get(1)?.toInt() ?: 0
                    val body = ByteArray(n)
                    java.io.DataInputStream(input).readFully(body)
                    val (method, path) = head.lines().first().split(" ")
                    synchronized(calls) { calls.add("$method $path") }
                    val (status, text) = strava(method, path, body)
                    s.getOutputStream().write(("HTTP/1.1 $status X\r\nContent-Length: ${text.length}\r\n" +
                        "Connection: close\r\n\r\n$text").toByteArray())
                }
            }
        }.apply { isDaemon = true }.start()
    }

    @After fun down() = web.close()

    private fun link(pretend: Boolean = false): StravaLink {
        val base = "http://127.0.0.1:${web.localPort}"
        return StravaLink(tmp.root, StravaApi(base, "$base/api/v3"), clock, pretend)
    }

    private fun StravaLink.join(id: String) = connect(id, "c", "read,activity:write") { it }
    private fun ready() = link().apply { saveApp("123", secret); assertNull(join("nick")) }
    private fun outbox() = tmp.root.resolve("outbox").listFiles()!!.size
    private fun count(s: String) = synchronized(calls) { calls.count { it == s } }

    /** add() also sends on its own thread, so wait for that rather than race it. */
    private fun settle(done: () -> Boolean) {
        val end = System.currentTimeMillis() + 5_000
        while (!done() && System.currentTimeMillis() < end) Thread.sleep(10)
        assertTrue("timed out", done())
    }

    private fun walk(startedAt: Long = now - 900_000, kph: Double = 6.0, height: Boolean = false, plan: String = ""): JSONObject {
        val cols = mutableListOf("tS", "distanceM", "speedKph", "gradePct", "hrBpm")
        if (height) cols += "elevationM"
        val rows = JSONArray()
        for (i in 0..10) rows.put(JSONArray(listOf<Any>(i, i * 10.0, kph, 5.0, if (i > 2) 120 else 0))
            .apply { if (height) put(i * -0.5) })
        return JSONObject()
            .put("summary", JSONObject().put("id", "11111111-1111-1111-1111-111111111111")
                .put("startedAtMs", startedAt).put("activeS", 600).put("distanceM", 1000).put("climbM", 50)
                .put("boardKcal", 80).put("avgHr", 118).put("maxHr", 140).put("plan", plan))
            .put("trace", JSONObject().put("columns", JSONArray(cols)).put("rows", rows))
    }

    // --- the file -------------------------------------------------------------------

    private fun points(xml: String, tag: String): List<String> {
        val d = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(ByteArrayInputStream(xml.toByteArray()))
        val n = d.getElementsByTagName(tag)
        return (0 until n.length).map { n.item(it).textContent }
    }

    @Test fun `height comes from the trace, or from the incline when the trace has none`() {
        assertEquals("-5.0", points(StravaTcx.build(walk(height = true), now), "AltitudeMeters").last())
        assertEquals("5.0", points(StravaTcx.build(walk(), now), "AltitudeMeters").last())
    }

    @Test fun `the file has real times, and no heart rate where none was read`() {
        val xml = StravaTcx.build(walk(), now)
        assertEquals("2027-01-15T08:00:10Z", points(xml, "Time").last())
        assertEquals(8, points(xml, "HeartRateBpm").size)
        assertTrue(points(xml, "Name").single().endsWith("with barometer"))
    }

    @Test fun `run or walk follows most of the distance, not the average`() {
        assertEquals("Walk", StravaTcx.sportType(walk(kph = 6.0)))
        assertEquals("Run", StravaTcx.sportType(walk(kph = 10.0)))
        val mixed = walk(kph = 12.0)
        val rows = mixed.getJSONObject("trace").getJSONArray("rows")
        for (i in 1..4) rows.getJSONArray(i).put(2, 5.0)
        assertEquals("Run", StravaTcx.sportType(mixed))
    }

    @Test fun `base64 matches the platform's`() {
        for (s in listOf("", "a", "ab", "abc", "123:$secret"))
            assertEquals(java.util.Base64.getEncoder().encodeToString(s.toByteArray()), StravaApi.base64(s.toByteArray()))
    }

    // --- linking --------------------------------------------------------------------

    @Test fun `status never carries a token or the secret`() {
        val s = ready()
        val shown = s.status("nick").toString()
        assertTrue(s.status("nick").getBoolean("linked"))
        for (hidden in listOf("a1", "r1", secret, "77")) assertFalse(hidden in shown)
    }

    @Test fun `links survive a restart and are separate per person`() {
        ready()
        val again = link()
        assertTrue(again.linked("nick"))
        assertFalse(again.linked("sam"))
        assertFalse(again.linked(""))
    }

    @Test fun `one Strava account can't be linked to two people`() {
        val s = ready()
        assertTrue(s.join("sam")!!.contains("already linked to nick"))
        assertFalse(s.linked("sam"))
        athlete = 78
        assertNull(s.join("sam"))
    }

    @Test fun `without permission to upload nothing is linked`() {
        val s = link().apply { saveApp("123", secret) }
        assertTrue(s.connect("nick", "c", "read") { it } != null)
        assertFalse(s.linked("nick"))
        assertEquals(0, calls.size)
    }

    @Test fun `unlinking forgets the account, its waiting walks, and tells Strava`() {
        val s = ready()
        clock.time = 0                     // before the clock is set, so the walk waits
        s.add("nick", walk(), 1)
        settle { outbox() == 1 }
        s.unlink("nick")
        assertFalse(link().linked("nick"))
        assertEquals(0, outbox())
        settle { count("POST /oauth/revoke") == 1 }
    }

    // --- sending --------------------------------------------------------------------

    @Test fun `a walk goes up once and is then forgotten`() {
        val s = ready()
        s.add("nick", walk(plan = "Hills"), 1)
        settle { uploads.size == 1 && outbox() == 0 }
        assertTrue(s.sendAll())
        assertEquals(1, uploads.size)
        val body = String(uploads[0], Charsets.ISO_8859_1)
        for (part in listOf("stride-11111111", "tcx.gz", "Hills (treadmill)", "Climb from the incline: 50 m"))
            assertTrue(part, part in body)
        val from = body.indexOf("\r\n\r\n", body.indexOf("filename=")) + 4
        val xml = GZIPInputStream(ByteArrayInputStream(uploads[0], from, uploads[0].size - from)).readBytes()
        assertEquals(11, points(String(xml), "Trackpoint").size)
        assertEquals("Last workout is on Strava.", s.status("nick").getString("last"))
    }

    @Test fun `a guest or an unlinked person sends nothing`() {
        val s = ready()
        s.add("", walk(), 1)
        s.add("sam", walk(), 1)
        assertEquals(0, outbox())
    }

    @Test fun `Strava being down keeps the walk, and it goes later`() {
        val s = ready()
        uploadStatus = 503
        s.add("nick", walk(), 1)
        settle { uploads.size >= 1 }
        assertFalse(s.sendAll())
        assertEquals(1, outbox())
        uploadStatus = 201
        assertTrue(s.sendAll())
        assertEquals(0, outbox())
    }

    @Test fun `a duplicate counts as sent`() {
        val s = ready()
        error = "x.tcx duplicate of activity 9"
        s.add("nick", walk(), 1)
        settle { s.status("nick").getString("last").isNotEmpty() }
        assertEquals(0, outbox())
        assertFalse(s.status("nick").getBoolean("problem"))
    }

    @Test fun `an old token is renewed, and a dead one asks for linking and keeps the walk`() {
        val s = ready()
        clock.time += 7 * 3_600_000
        s.add("nick", walk(), 1)
        settle { uploads.size == 1 && outbox() == 0 }
        assertEquals(2, serial)
        clock.time += 7 * 3_600_000
        tokenStatus = 400
        s.add("nick", walk(), 1)
        settle { s.status("nick").getBoolean("relink") }
        assertTrue(s.sendAll())
        assertEquals(1, outbox())
        tokenStatus = 200
        assertNull(s.join("nick"))
        settle { uploads.size == 2 && outbox() == 0 }
    }

    @Test fun `a walk from before the clock was set is dated once it is`() {
        val s = ready()
        clock.time = 1_262_304_000_000
        s.add("nick", walk(startedAt = 0), 400_000)
        settle { outbox() == 1 }
        assertFalse(s.sendAll())
        assertEquals(0, uploads.size)
        clock.time = now
        assertTrue(s.sendAll())
        assertEquals(1, uploads.size)
    }

    @Test fun `a walk that can't be dated is not posted under a made-up day`() {
        val s = ready()
        clock.time = 1_262_304_000_000
        s.add("nick", walk(startedAt = 0), 400_000)
        settle { outbox() == 1 }
        clock.bootNo++        // first: the clock being right is what lets the worker send
        clock.time = now
        assertTrue(s.sendAll())
        assertEquals(0, uploads.size)
        assertTrue(s.status("nick").getBoolean("problem"))
    }

    @Test fun `the simulator posts privately and says so`() {
        val s = link(pretend = true).apply { saveApp("123", secret); join("nick") }
        s.add("nick", walk(), 1)
        settle { uploads.size == 1 && outbox() == 0 }
        val body = String(uploads[0], Charsets.ISO_8859_1)
        assertTrue("only_me" in body && "Simulator test: " in body)
    }

    // --- the phone's page -------------------------------------------------------------

    private fun fetch(url: String, form: String? = null): Triple<Int, String, String?> {
        val c = URL(url).openConnection() as HttpURLConnection
        c.instanceFollowRedirects = false
        if (form != null) { c.doOutput = true; c.outputStream.use { it.write(form.toByteArray()) } }
        val text = (if (c.responseCode < 400) c.inputStream else c.errorStream)?.readBytes()?.toString(Charsets.UTF_8).orEmpty()
        return Triple(c.responseCode, text, c.getHeaderField("Location"))
    }

    @Test fun `a phone sets up the app, signs in and is linked, then the page is gone`() {
        val s = link()
        val setup = StravaSetup(s, { "<Nick>" }, port = 0) { "127.0.0.1" }
        val url = setup.open("nick").getString("url")
        val form = fetch(url).second
        for (step in listOf("Step 1 of 2", "Client Secret", "<code>127.0.0.1</code>", "subscription")) assertTrue(step, step in form)
        assertTrue("look right" in fetch("$url/app", "id=abc&secret=no").second)
        assertEquals(303, fetch("$url/app", "id=123&secret=$secret").first)
        val page = fetch(url).second
        assertTrue("Step 2 of 2" in page)
        assertFalse(secret in page)
        assertFalse("<Nick>" in page)
        val state = Regex("state=([a-z0-9]+)").find(page)!!.groupValues[1]
        assertTrue("redirect_uri=http%3A%2F%2F" in page)

        fetch("$url/callback?state=wrong&code=c&scope=activity:write")
        assertFalse(s.linked("nick"))
        assertTrue("permission" in fetch("$url/callback?state=$state&error=access_denied").second)
        assertTrue("Linked" in fetch("$url/callback?state=$state&code=c&scope=read,activity:write").second)
        assertTrue(s.linked("nick"))
        settle { !setup.isOpen() }
    }

    @Test fun `the address can be pasted by hand`() {
        val s = link().apply { saveApp("123", secret) }
        val setup = StravaSetup(s, { "Nick" }, port = 0) { "127.0.0.1" }
        val url = setup.open("nick").getString("url")
        val state = Regex("state=([a-z0-9]+)").find(fetch(url).second)!!.groupValues[1]
        val pasted = "http://localhost/?state=$state&code=c&scope=read,activity:write"
        fetch("$url/paste", StravaApi.form("address" to pasted))
        assertTrue(s.linked("nick"))
    }

    @Test fun `guessing closes the page`() {
        val setup = StravaSetup(link(), { "Nick" }, port = 0) { "127.0.0.1" }
        val base = setup.open("nick").getString("url").substringBeforeLast('/')
        for (i in 1..20) try { assertEquals(404, fetch("$base/guess$i").first) } catch (e: java.io.IOException) { break }
        settle { !setup.isOpen() }
    }

    @Test fun `the code drawn is square`() {
        val rows = StravaSetup.qr("http://192.168.1.50:8791/abcdefgh")
        assertEquals(rows.length(), rows.getString(0).length)
    }
}
