package dev.stride.hud

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** When a moving belt becomes an emergency. After 1h8fulkat's BeltGuardTest. */
class CoastGraceTest {

    /** Polls at 5 Hz, as the loop does; the times an emergency was declared. */
    private fun poll(g: CoastGrace, from: Long, ms: Long, kph: (Long) -> Double): List<Long> =
        (from until from + ms step 200).filter { g.moving(it, kph(it)) }

    private fun stoppedFrom(kph: Double, at: Long) = CoastGrace().apply { running(at - 200, kph); commanded(at) }

    @Test fun `the grace grows with speed and is capped`() {
        assertEquals(5_000L, CoastGrace.graceMs(0.0))
        assertEquals(8_920L, CoastGrace.graceMs(5.6))
        assertEquals(12_000L, CoastGrace.graceMs(17.6))
        assertEquals(5_000L, CoastGrace.graceMs(-1.0))
    }

    @Test fun `an ordinary stop is no emergency`() {
        // Runs down over 4 s, and the odometer calls it moving for 4 s more.
        val g = stoppedFrom(5.6, 10_000)
        assertTrue(poll(g, 10_000, 8_000) { t -> maxOf(1.0, 5.6 * (1 - (t - 10_000) / 4_000.0)) }.isEmpty())
        assertFalse(g.stopped())
    }

    @Test fun `a belt that runs on is declared once, when the grace ends`() {
        val g = stoppedFrom(5.6, 10_000)
        assertEquals(listOf(19_000L), poll(g, 10_000, 20_000) { 4.3 })
        assertTrue(g.declared)
        assertTrue(g.stopped())
        assertFalse(g.declared)
    }

    @Test fun `no stop behind it means no grace`() {
        assertEquals(listOf(10_000L), poll(CoastGrace(), 10_000, 3_000) { 4.9 })
    }

    @Test fun `a stop that crossed with a poll still gets its grace`() {
        val g = stoppedFrom(5.6, 10_000)
        g.running(10_001, 5.6)
        assertFalse(g.moving(10_200, 5.0))
        assertTrue(g.moving(19_000, 4.3))
    }

    @Test fun `a belt speeding up is not coasting`() {
        val g = stoppedFrom(5.0, 10_000)
        assertEquals(listOf(11_000L), poll(g, 10_000, 5_000) { t -> if (t < 11_000) 5.0 else 12.0 })
    }

    @Test fun `a first reading nearly double the truth is not speeding up`() {
        assertTrue(poll(stoppedFrom(5.0, 10_000), 10_000, 3_000) { 9.5 }.isEmpty())
    }

    @Test fun `pressing stop again does not put the alarm off`() {
        val g = stoppedFrom(5.6, 10_000)
        g.commanded(14_000)
        g.commanded(18_000)
        assertEquals(listOf(19_000L), poll(g, 18_200, 5_000) { 4.3 })
        g.commanded(21_000)
        assertTrue(g.declared)
    }

    @Test fun `a belt that starts again by itself later is declared at once`() {
        val g = stoppedFrom(5.6, 10_000)
        assertEquals(listOf(60_000L), poll(g, 60_000, 1_000) { 3.0 })
    }

    @Test fun `the next workout gets its own grace`() {
        val g = stoppedFrom(5.6, 10_000)
        g.running(99_800, 8.0)
        g.commanded(100_000)
        assertFalse(g.moving(103_000, 6.0))
    }
}
