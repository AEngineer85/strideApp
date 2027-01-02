package dev.stride.hud

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class IdleBeltTest {
    private val belt = IdleBelt()
    private var now = 0L
    private var metres = 0.0

    /** Poll five times a second while the belt turns at [kph], in whole metres as the board gives them. */
    private fun run(kph: Double, seconds: Double, each: () -> Unit = {}) {
        repeat((seconds * 5).toInt()) {
            now += 200
            metres += kph / 3.6 * 0.2
            belt.update(Math.floor(metres + 1e-9), now)
            each()
        }
    }

    /** Wherever in a metre the belt happens to stop. */
    @Test fun `a belt that has stopped reads zero within five seconds`() {
        for (tenths in 0..60) {
            belt.reset()
            run(7.2, 6.0 + tenths / 10.0)
            assertTrue("was moving", belt.kph > 5.0)
            run(0.0, 5.0)
            assertEquals("ran ${6.0 + tenths / 10.0}s", 0.0, belt.kph, 0.0)
        }
    }

    @Test fun `a belt left running is seen and stays seen at every speed`() {
        for (kph in listOf(1.6, 2.0, 5.0, 12.0, 20.0)) {
            belt.reset()
            run(kph, 12.0)
            run(kph, 60.0) { assertTrue("$kph km/h read ${belt.kph}", belt.kph > MainActivity.STOPPED_KPH) }
        }
    }

    @Test fun `a belt that starts again after stopping is seen`() {
        run(7.2, 7.0); run(0.0, 30.0)
        assertEquals(0.0, belt.kph, 0.0)
        run(1.6, 12.0)
        assertTrue(belt.kph > MainActivity.STOPPED_KPH)
    }

    @Test fun `one stray metre on a still belt is not movement`() {
        run(0.0, 5.0)
        metres += 1.0
        run(0.0, 20.0) { assertEquals(0.0, belt.kph, 0.0) }
    }

    @Test fun `an odometer that goes back to zero is not movement`() {
        metres = 500.0
        run(7.2, 6.0)
        metres = 0.0
        run(0.0, 1.0) { assertEquals(0.0, belt.kph, 0.0) }
    }
}
