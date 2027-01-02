package dev.stride.hud

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** When a timed workout asks the belt for a new speed, and when it doesn't. */
class HiitRunTest {

    private val grid = { v: Double -> Math.round(v.coerceIn(1.6, 12.0) * 10) / 10.0 }
    private fun run(vararg p: Hiit.Phase) = HiitRun(Hiit.expand(
        Hiit.Workout("x", "x", null, p.map { Hiit.Item.Single(it) }), 1.6, 12.0, -3.0, 12.0))
    private fun walkRun() = run(Hiit.Phase("Walk", 60, 5.0, 0.0), Hiit.Phase("Run", 30, 10.0, 2.0),
        Hiit.Phase("Walk", 60, 4.0, 0.0))

    /** Every speed asked for, polled at 5 Hz. */
    private fun asks(r: HiitRun, from: Double, to: Double): List<Pair<Double, Double>> {
        val out = ArrayList<Pair<Double, Double>>()
        var i = Math.round(from * 5)
        while (i < Math.round(to * 5)) { r.tick(i / 5.0, grid)?.let { out.add(i / 5.0 to it) }; i++ }
        return out
    }

    @Test fun `each phase asks once, as it starts`() {
        val r = walkRun()
        assertEquals(listOf(0.0 to 5.0, 60.0 to 10.0, 90.0 to 4.0), asks(r, 0.0, 151.0))
        assertTrue(r.done)
        assertNull(r.tick(200.0, grid))
        assertEquals(2, r.index)
    }

    @Test fun `a ramp asks a step at a time, never past its end`() {
        val r = run(Hiit.Phase("Down", 100, 6.0, 0.0, endKph = 4.0), Hiit.Phase("Walk", 10, 4.0, 0.0))
        val a = asks(r, 0.0, 100.0).map { it.second }
        assertEquals(6.0, a.first(), 1e-9)
        assertEquals(4.0, a.last(), 1e-9)
        assertEquals(21, a.size)
        a.zipWithNext { x, y -> assertEquals(0.1, x - y, 1e-9) }
    }

    @Test fun `a hand on the speed has it until the next phase`() {
        val r = run(Hiit.Phase("Up", 60, 5.0, 0.0, endKph = 9.0), Hiit.Phase("Walk", 60, 4.0, 0.0))
        asks(r, 0.0, 10.0)
        r.byHand()
        assertTrue(asks(r, 10.0, 60.0).isEmpty())
        assertEquals(4.0, r.tick(60.0, grid)!!, 1e-9)
        assertFalse(r.held)
    }

    @Test fun `next ends the phase, and on the last one the workout`() {
        val r = walkRun()
        r.tick(10.0, grid)
        r.skip(10.0)
        assertEquals(10.0, r.tick(10.2, grid)!!, 1e-9)
        assertEquals(29.8, r.left(10.2), 1e-6)
        r.skip(10.2); r.tick(10.2, grid)
        assertEquals(2, r.index)
        assertFalse(r.done)
        r.skip(20.0)
        assertNull(r.tick(20.0, grid))
        assertTrue(r.done)
    }

    @Test fun `resuming asks again for the phase's speed`() {
        val r = walkRun()
        r.tick(70.0, grid)
        assertNull(r.tick(70.2, grid))
        r.resumed()
        assertEquals(10.0, r.tick(70.2, grid)!!, 1e-9)
    }

    @Test fun `resuming leaves a speed set by hand alone`() {
        val r = walkRun()
        r.tick(70.0, grid)
        r.byHand()
        r.resumed()
        assertNull(r.tick(70.2, grid))
    }

    @Test fun `no phase is asked for past the treadmill's range`() {
        val r = run(Hiit.Phase("Fast", 30, 25.0, 0.0), Hiit.Phase("Slow", 30, 0.5, 0.0))
        assertEquals(listOf(12.0, 1.6), asks(r, 0.0, 60.0).map { it.second })
    }
}
