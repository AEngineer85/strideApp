package dev.stride.hud

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class IntervalsTest {

    private val speeds = 1.6..19.0
    private val grades = -3.0..12.0

    private fun Intervals.go(which: String, kph: Double, grade: Double, at: Double = 0.0) =
        press(which, kph, grade, at, speeds, grades)

    private fun started() = Intervals().apply { begin() }

    /** The ramp the poll loop runs, one pace per tick, until it arrives. */
    private fun ramp(from: Double, goal: Double, sec: Double = 0.2): List<Double> {
        val out = arrayListOf(from)
        while (out.last() != goal && out.size < 1000) {
            out += Intervals.towards(out.last(), goal, 1.6, sec)
        }
        return out
    }

    @Test fun `nothing is asked of the belt or deck until a button is pressed`() {
        val i = started()
        assertNull(i.deckGoal)
        assertEquals("", i.section)
        assertEquals(0, i.view(60.0, 2.0, 0.0, 0.0)!!.count)
        assertFalse(i.view(60.0, 2.0, 0.0, 0.0)!!.held)
    }

    @Test fun `a press is kept inside the board's range`() {
        val i = started()
        assertTrue(i.go(Intervals.WORK, 40.0, 30.0))
        assertEquals(19.0, i.kph, 0.0)
        assertEquals(12.0, i.grade, 0.0)
        assertTrue(i.go(Intervals.REST, 0.4, -9.0))
        assertEquals(1.6, i.kph, 0.0)
        assertEquals(-3.0, i.grade, 0.0)
    }

    @Test fun `a press that is not a real setting changes nothing`() {
        val i = started()
        i.go(Intervals.REST, 5.0, 1.0)
        assertFalse(i.go("sprint", 12.0, 0.0))
        assertFalse(i.go(Intervals.WORK, Double.NaN, 0.0))
        assertFalse(i.go(Intervals.WORK, 9.0, Double.NaN))
        assertFalse(i.go(Intervals.WORK, 0.0, 0.0))
        assertFalse(i.go(Intervals.WORK, -5.0, 0.0))
        assertEquals(Intervals.REST, i.section)
        assertEquals(5.0, i.kph, 0.0)
        assertFalse("not in an interval workout", Intervals().go(Intervals.WORK, 9.0, 0.0))
    }

    @Test fun `the belt climbs and slows at a fixed rate and never overshoots`() {
        for (sec in listOf(0.2, 0.35, 1.0)) {
            val up = ramp(5.6, 12.9, sec)
            assertEquals(12.9, up.last(), 0.0)
            assertTrue(up.zipWithNext().all { (a, b) -> b > a && b - a <= 1.0 * sec + 1e-9 })
            val down = ramp(12.9, 5.6, sec)
            assertEquals(5.6, down.last(), 0.0)
            assertTrue(down.zipWithNext().all { (a, b) -> b < a && a - b <= 2.0 * sec + 1e-9 })
        }
        // 3.5 to 8 mph and back: about 7 s up and 4 s down.
        assertEquals(7.2, (ramp(5.63, 12.87).size - 1) * 0.2, 0.3)
        assertEquals(3.6, (ramp(12.87, 5.63).size - 1) * 0.2, 0.3)
    }

    @Test fun `from a standstill the belt starts at its slowest speed`() {
        assertEquals(1.6, Intervals.towards(0.0, 8.0, 1.6, 0.2), 0.0)
        assertEquals(1.6, Intervals.towards(0.0, 1.6, 1.6, 0.2), 0.0)
    }

    @Test fun `changing your mind part-way turns round from where the belt is`() {
        val half = ramp(5.0, 12.0).first { it > 8.0 }
        assertTrue(Intervals.towards(half, 5.0, 1.6, 0.2) in (half - 0.41)..half)
    }

    @Test fun `counts intervals, not changes made during one`() {
        val i = started()
        i.go(Intervals.REST, 5.0, 0.0, 120.0)
        i.go(Intervals.WORK, 10.0, 1.0, 180.0)
        i.go(Intervals.WORK, 11.0, 1.0, 200.0)
        assertEquals(1, i.view(210.0, 11.0, 0.0, 1.0)!!.count)
        assertEquals("timed from when the interval began", 30.0, i.view(210.0, 11.0, 0.0, 1.0)!!.secs, 0.0)
        i.go(Intervals.REST, 5.0, 0.0, 240.0)
        i.go(Intervals.WORK, 11.0, 1.0, 300.0)
        assertEquals(2, i.view(300.0, 11.0, 0.0, 1.0)!!.count)
    }

    @Test fun `knows when the belt or deck has been moved off the setting by hand`() {
        val i = started()
        i.go(Intervals.WORK, 10.0, 2.0)
        assertTrue("on its way", i.view(1.0, 5.0, 10.0, 0.0)!!.held)
        i.deckArrived(2.0)
        assertTrue("arrived", i.view(20.0, 10.0, 0.0, 2.0)!!.held)
        assertTrue("the board rounds", i.view(20.0, 10.05, 0.0, 2.0)!!.held)
        assertFalse("belt slowed by hand", i.view(20.0, 9.0, 0.0, 2.0)!!.held)
        assertFalse("deck moved by hand", i.view(20.0, 10.0, 0.0, 3.0)!!.held)
    }

    @Test fun `the deck is driven to a setting once, then left alone`() {
        val i = started()
        i.go(Intervals.WORK, 10.0, 2.0)
        assertEquals(2.0, i.deckGoal!!, 0.0)
        i.go(Intervals.REST, 5.0, 0.0)
        i.deckArrived(2.0)
        assertEquals("a newer press is not finished by an older arrival", 0.0, i.deckGoal!!, 0.0)
        i.deckArrived(0.0)
        assertNull(i.deckGoal)
        i.go(Intervals.WORK, 10.0, 2.0)
        i.deckByHand()
        assertNull(i.deckGoal)
        i.deckAgain()
        assertEquals(2.0, i.deckGoal!!, 0.0)
    }

    @Test fun `pulling the safety key forgets the setting`() {
        val i = started()
        i.go(Intervals.WORK, 10.0, 2.0)
        i.letGo()
        i.deckAgain()
        assertNull(i.deckGoal)
        assertEquals("", i.view(5.0, 0.0, 0.0, 0.0)!!.section)
        assertEquals("the workout so far still counts", 1, i.view(5.0, 0.0, 0.0, 0.0)!!.count)
    }

    @Test fun `a finished interval workout leaves nothing for the next one`() {
        val i = started()
        i.go(Intervals.WORK, 10.0, 2.0)
        i.clear()
        assertNull(i.view(5.0, 10.0, 0.0, 2.0))
        assertNull(i.deckGoal)
    }
}
