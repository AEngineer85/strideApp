package dev.stride.hud

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class RunRecorderTest {
    @get:Rule val tmp = TemporaryFolder()

    private fun snap(session: Int, t: Double, m: Double, bpm: Int = 150, kph: Double = 10.0) = Snapshot(
        speed = kph, incline = 0.0, targetSpeed = kph, targetIncline = 0.0, distance = m, elapsed = t,
        calories = 0.0, pulse = bpm, fan = 0, session = session, workout = "workout", dmk = false,
        ramping = "", phaseLeft = 0.0, boardMode = 2, avgSpeed = 0.0, maxSpeed = 0.0, avgIncline = 0.0, maxIncline = 0.0)

    /** Runs at 10 km/h from [t0], five frames a second, and returns where it got to. */
    private fun RunRecorder.run(session: Int, t0: Double, secs: Int, bpm: (Double) -> Int = { 150 }): Double {
        var t = t0
        repeat(secs * 5) { t += 0.2; frame(snap(session, t, t * 10 / 3.6, bpm(t - t0))) }
        return t
    }

    private fun RunRecorder.json() = json(60, 180, emptyList())

    @Test fun `splits stop where the cool-down starts`() {
        val r = RunRecorder().apply { begin() }
        val t = r.run(Session.ACTIVE, 0.0, 720)          // 2 km
        r.run(Session.COOLDOWN, t, 400)                    // over another km
        val km = r.json().getJSONArray("splitsKm")
        assertEquals(2, km.length())
        assertEquals(360.0, km.getJSONArray(1).getDouble(1), 0.3)
    }

    @Test fun `recovery is the pulse from the start of the cool-down`() {
        val r = RunRecorder().apply { begin() }
        val t = r.run(Session.ACTIVE, 0.0, 300)
        r.run(Session.COOLDOWN, t, 90) { 150 - it.toInt() / 3 }
        val rec = r.json().getJSONArray("recovery")
        assertEquals(0, rec.getJSONArray(0).getInt(0))
        val minute = (0 until rec.length()).map { rec.getJSONArray(it) }.first { it.getInt(0) == 60 }
        assertEquals(130, minute.getInt(1))
    }

    @Test fun `leaving a cool-down puts its ground back into the run`() {
        val r = RunRecorder().apply { begin() }
        var t = r.run(Session.ACTIVE, 0.0, 300)
        t = r.run(Session.COOLDOWN, t, 30)
        r.run(Session.ACTIVE, t, 390)                     // 720 s, 2 km in all
        val o = r.json()
        assertEquals(2, o.getJSONArray("splitsKm").length())
        assertEquals(0, o.getJSONArray("recovery").length())
    }

    @Test fun `a pause adds nothing`() {
        val r = RunRecorder().apply { begin() }
        r.run(Session.ACTIVE, 0.0, 60)
        val was = r.json().toString()
        r.frame(snap(Session.PAUSED, 60.0, 166.0, bpm = 90))
        assertEquals(was, r.json().toString())
    }

    @Test fun `no estimate says whether it is the person or the run`() {
        val r = RunRecorder().apply { begin() }
        r.run(Session.ACTIVE, 0.0, 300)
        assertEquals("rest", r.json(0, 180, emptyList()).getString("vo2why"))
        assertEquals("run", r.json(60, 180, emptyList()).getString("vo2why"))
        r.run(Session.ACTIVE, 300.0, 1200)
        val o = r.json()
        assertEquals("", o.getString("vo2why"))
        // 10 km/h costs 36.8; 150 is 75% of the way from 60 to 180.
        assertEquals(47.9, o.getDouble("vo2max"), 0.3)
    }

    @Test fun `a new workout starts empty`() {
        val r = RunRecorder().apply { begin() }
        r.run(Session.ACTIVE, 0.0, 700)
        r.begin()
        assertEquals(0, r.json().getJSONArray("samples").length())
        assertEquals(0, r.json().getJSONArray("splitsKm").length())
    }

    @Test fun `a stored run is reached only by an id the history has`() {
        val s = RunStore(tmp.newFolder("runs"))
        assertTrue(s.save("a", "{}")); assertTrue(s.save("b", "{}"))
        assertEquals("{}", s.load("a", setOf("a")))
        assertEquals("", s.load("b", setOf("a")))
        assertEquals("", s.load("../runs/a", setOf("a")))
        s.keepOnly(setOf("a"))
        assertEquals("", s.load("b", setOf("b")))
        assertEquals("{}", s.load("a", setOf("a")))
    }

    @Test fun `the history keeps the id and the estimate`() {
        val w = History.Walk("Sam", 1L, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0, 0, "", id = "x", vo2max = 44.44)
        val back = History.Walk.from(w.json())
        assertEquals("x", back.id)
        assertEquals(44.4, back.vo2max, 0.0)
        assertFalse(History.Walk.from(org.json.JSONObject("{}")).id.isNotEmpty())
    }
}
