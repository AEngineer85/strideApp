package dev.stride.hud

import org.json.JSONException
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import java.net.URL
import java.net.UnknownHostException
import java.security.cert.CertificateNotYetValidException
import javax.net.ssl.SSLHandshakeException

class UpdatesTest {
    private val base = "https://github.com/AEngineer85/strideApp/releases"
    private val good = """{"versionCode":1002,"versionName":"1.2.0","minSdk":24,"tag":"stride-1.2.0",
        "file":"stride-1.2.0.apk","size":4100000,"sha256":"${"ab".repeat(32)}",
        "notes":[{"title":"Intervals","text":"Two paces.","moves":true},{"title":"History"}]}"""
    private val later = Updates.EARLIEST_MS + 1

    private fun with(key: String, value: Any) = JSONObject(good).put(key, value).toString()

    @Test fun `reads a release`() {
        val r = Updates.parse(good)
        assertEquals(1002, r.code)
        assertEquals(2, r.notes.size)
        assertTrue(r.moves)
        assertEquals("$base/download/stride-1.2.0/stride-1.2.0.apk", Updates.apkUrl(base, r).toString())
    }

    @Test fun `refuses a description that is off`() {
        for (bad in listOf(
            "", "not json", "{}",
            with("tag", "../../other/releases"), with("tag", ""), with("file", "a/b.apk"),
            with("file", "stride.zip"), with("file", "..apk"), with("size", 0), with("size", Updates.MAX_BYTES + 1),
            with("sha256", "abc"), with("versionCode", 0),
        )) try {
            Updates.parse(bad)
            fail("accepted $bad")
        } catch (_: JSONException) {}
    }

    @Test fun `offers only something newer that this console can run`() {
        val r = Updates.parse(good)
        assertTrue(Updates.isNewer(r, 1001, 28))
        assertFalse("the same one", Updates.isNewer(r, 1002, 28))
        assertFalse("an older one", Updates.isNewer(r, 1003, 28))
        assertFalse("needs a newer Android", Updates.isNewer(r, 1001, 23))
    }

    @Test fun `follows GitHub and nobody else`() {
        fun ok(u: String) = Updates.allowed(URL(u), base)
        assertTrue(ok("$base/latest/download/update.json"))
        assertTrue(ok("https://release-assets.githubusercontent.com/x"))
        assertFalse("not down to http", ok("http://github.com/x"))
        assertFalse(ok("https://example.com/x"))
        assertFalse(ok("https://evilgithubusercontent.com/x"))
        assertFalse(ok("https://github.com.example.com/x"))
        assertFalse(ok("https://github.com@example.com/x"))
        assertFalse(ok("https://github.com:8443/x"))
    }

    @Test fun `a wrong clock is called a wrong clock`() {
        val tls = SSLHandshakeException("no").apply { initCause(CertificateNotYetValidException()) }
        assertEquals("date", Updates.trouble(tls, later))
        // 2022, where this console wakes up: whatever failed, the date is why.
        assertEquals("date", Updates.trouble(SSLHandshakeException("no"), 1_650_000_000_000L))
    }

    @Test fun `names the other failures`() {
        assertEquals("internet", Updates.trouble(UnknownHostException(), later))
        assertEquals("secure", Updates.trouble(SSLHandshakeException("no"), later))
        assertEquals("file", Updates.trouble(JSONException("no"), later))
        assertEquals("signature", Updates.trouble(Updates.Trouble("signature"), later))
    }
}
