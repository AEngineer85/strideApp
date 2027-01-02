package dev.stride.hud

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Test

class PendingTest {
    private val kph = FitPro.Field.KPH
    private val grade = FitPro.Field.GRADE
    private val fan = FitPro.Field.FAN_STATE
    private val mode = FitPro.Field.WORKOUT_MODE
    private val running = mapOf(mode to FitPro.Mode.RUNNING.toDouble())
    private val p = Pending()

    /** What the poll loop sends, a frame at a time, until nothing is waiting. */
    private fun drain(during: (Map<FitPro.Field, Double>) -> Unit = {}): List<Map<FitPro.Field, Double>> {
        val out = ArrayList<Map<FitPro.Field, Double>>()
        while (true) {
            val asked = p.take(null) ?: return out
            val (now, rest) = Pending.split(asked)
            out += now
            during(now)
            p.settle(asked, rest)
        }
    }

    @Test fun `speed then incline before the board is asked sends both`() {
        p.press(mapOf(kph to 9.0)); p.press(mapOf(grade to 4.0))
        assertEquals(listOf(mapOf(kph to 9.0), mapOf(grade to 4.0)), drain())
    }

    @Test fun `all three buttons in any order are all sent, the speed first`() {
        p.press(mapOf(fan to 2.0)); p.press(mapOf(grade to 4.0)); p.press(mapOf(kph to 9.0))
        val sent = drain()
        assertEquals(mapOf(kph to 9.0), sent.first())
        assertEquals(mapOf(kph to 9.0, grade to 4.0, fan to 2.0), sent.reduce { a, b -> a + b })
    }

    @Test fun `only the newest press of the same button is sent`() {
        for (v in listOf(5.1, 5.2, 5.3)) p.press(mapOf(kph to v))
        assertEquals(listOf(mapOf(kph to 5.3)), drain())
    }

    @Test fun `a press straight after BEGIN doesn't lose the start`() {
        for (press in listOf(mapOf(grade to 1.0), mapOf(fan to 1.0), mapOf(kph to 1.6))) {
            p.replaceBelt(running); p.press(press)
            assertEquals(listOf(running, press), drain())
        }
    }

    @Test fun `a press while a frame is out waits its turn, and the frame isn't sent twice`() {
        p.replaceBelt(running)
        var pressed = false
        val sent = drain { if (!pressed) { pressed = true; p.press(mapOf(kph to 5.0)) } }
        assertEquals(listOf(running, mapOf(kph to 5.0)), sent)
    }

    @Test fun `the same press twice is still two presses`() {
        var again = true
        p.press(mapOf(kph to 5.0))
        assertEquals(2, drain { if (again) { again = false; p.press(mapOf(kph to 5.0)) } }.size)
    }

    @Test fun `a newer press wins over what was left`() {
        p.next = mapOf(mode to 2.0, kph to 5.0, grade to 0.0)
        val a = p.take(null)
        p.press(mapOf(kph to 6.0))
        p.settle(a, mapOf(kph to 5.0, grade to 0.0))
        assertEquals(mapOf(kph to 6.0, grade to 0.0), p.next)
    }

    @Test fun `a stop empties everything, whenever it comes`() {
        p.press(mapOf(kph to 9.0)); p.press(mapOf(grade to 4.0)); p.next = null
        assertNull(p.take(null))

        p.replaceBelt(running); p.press(mapOf(kph to 9.0))
        val a = p.take(null)
        p.press(mapOf(kph to 9.5))
        p.next = null
        p.settle(a, mapOf(kph to 9.0))
        assertNull("the rest of a start survived a stop", p.take(null))
    }

    @Test fun `a newer change of mode replaces what was left`() {
        val pause = mapOf(mode to FitPro.Mode.PAUSE.toDouble())
        p.next = mapOf(kph to 2.0, mode to 9.0)
        val a = p.take(null)
        p.next = pause; p.settle(a, running)
        assertEquals(pause, p.next)
    }

    @Test fun `starting again keeps a deck or fan press, never an old speed`() {
        p.press(mapOf(kph to 12.0)); p.press(mapOf(grade to 3.0)); p.press(mapOf(fan to 1.0))
        p.replaceBelt(running)
        assertEquals(listOf(running, mapOf(grade to 3.0), mapOf(fan to 1.0)), drain())

        p.press(mapOf(kph to 12.0)); p.press(mapOf(grade to 3.0))
        p.replaceBelt(mapOf(grade to 0.0) + running)
        assertEquals("a guided start levels the deck", listOf(running, mapOf(grade to 0.0)), drain())

        p.press(mapOf(kph to 12.0)); p.replaceBelt(null)
        assertNull(p.next)
    }

    @Test fun `a frame that must go whole is not added to`() {
        val asked = mapOf(kph to 6.0) + running
        val frame = mapOf(kph to 2.0, grade to 0.0, mode to FitPro.Mode.WARM_UP.toDouble())
        p.next = asked
        p.press(mapOf(grade to 2.0))
        p.settleWhole(asked, frame, mapOf(kph to 6.0, grade to 1.0))
        assertSame(frame, p.take(frame))
        p.settle(frame, running)
        assertEquals(listOf(running, mapOf(kph to 6.0), mapOf(grade to 2.0)), drain())
    }
}
