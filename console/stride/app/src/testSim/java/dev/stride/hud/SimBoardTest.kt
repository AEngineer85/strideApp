package dev.stride.hud

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The pretend board, spoken to with the app's own frames. */
class SimBoardTest {

    private var clock = 0L
    private val board = SimBoard { clock }
    private val dev = FitPro.Dev.TREADMILL

    private fun write(vararg w: Pair<FitPro.Field, Double>): String? {
        val reads = MainActivity.READS
        return FitPro.rejectReason(board.exchange(FitPro.readWrite(dev, reads, mapOf(*w)))!!, reads)
    }

    private fun read(f: FitPro.Field): Double =
        FitPro.parse(board.exchange(FitPro.readWrite(dev, listOf(f)))!!, listOf(f)).getValue(f)

    private fun mode(m: Int) = FitPro.Field.WORKOUT_MODE to m.toDouble()
    private fun kph(v: Double) = FitPro.Field.KPH to v

    /** Time passing as the app sees it, one poll at a time. */
    private fun wait(sec: Int) = repeat(sec * 5) { clock += 200; board.actualKph }

    private fun run(speed: Double) {
        assertNull(write(mode(FitPro.Mode.RUNNING)))
        assertNull(write(kph(speed)))
        wait(20)
    }

    @Test fun `every poll frame reads back clean`() = assertNull(write())

    @Test fun `limits come back as the app reads them`() {
        val v = FitPro.parse(board.exchange(FitPro.readWrite(dev, MainActivity.LIMITS))!!, MainActivity.LIMITS)
        assertEquals(1.6, v.getValue(FitPro.Field.MIN_KPH), 0.001)
        assertEquals(20.0, v.getValue(FitPro.Field.MAX_KPH), 0.001)
        assertEquals(-3.0, v.getValue(FitPro.Field.MIN_GRADE), 0.001)
        assertEquals(12.0, v.getValue(FitPro.Field.MAX_GRADE), 0.001)
    }

    @Test fun `speed is ignored while idle`() {
        assertNull(write(kph(5.0)))
        wait(5)
        assertEquals(0.0, board.actualKph, 0.0)
    }

    @Test fun `a running belt covers ground but never reports its speed`() {
        run(6.0)
        assertEquals(6.0, board.actualKph, 0.01)
        val before = read(FitPro.Field.DISTANCE)
        wait(60)
        assertEquals(100.0, read(FitPro.Field.DISTANCE) - before, 2.0)
        assertEquals(0.0, read(FitPro.Field.ACTUAL_KPH), 0.0)
    }

    @Test fun `pause stops the belt and forgets the speed`() {
        run(6.0)
        assertNull(write(mode(FitPro.Mode.PAUSE)))
        wait(3)
        assertEquals(0.0, board.actualKph, 0.0)
        assertNull(write(mode(FitPro.Mode.RUNNING)))
        wait(3)
        assertEquals(0.0, board.actualKph, 0.0)
    }

    @Test fun `the safety key stops the belt and refuses a start until it is back`() {
        run(10.0)
        board.keyOut = true
        assertEquals(FitPro.Mode.DMK.toDouble(), read(FitPro.Field.WORKOUT_MODE), 0.0)
        assertEquals("status:failed", write(mode(FitPro.Mode.RUNNING)))
        assertNull("a stop is never refused", write(mode(FitPro.Mode.PAUSE)))
        assertEquals(FitPro.Mode.DMK.toDouble(), read(FitPro.Field.WORKOUT_MODE), 0.0)
        wait(4)
        assertEquals(0.0, board.actualKph, 0.0)
        board.keyOut = false
        wait(3)
        assertEquals(0.0, board.actualKph, 0.0)
        run(3.0)
        assertEquals(3.0, board.actualKph, 0.01)
    }

    private fun secondsUntil(done: () -> Boolean): Double {
        var polls = 0
        while (!done() && polls < 300) { clock += 100; polls++ }
        return polls / 10.0
    }

    @Test fun `the belt and deck take as long as the published timings`() {
        val mph = 1.609344
        run(1 * mph)
        write(kph(12 * mph))
        assertEquals("1 to 12 mph", 15.0, secondsUntil { board.actualKph >= 12 * mph - 0.01 }, 1.0)
        write(kph(6 * mph))
        wait(20)
        board.keyOut = true
        assertEquals("key out at 6 mph", 3.4, secondsUntil { board.actualKph == 0.0 }, 0.3)
        write(FitPro.Field.GRADE to 12.0)
        wait(30)
        write(FitPro.Field.GRADE to 0.0)
        assertEquals("12 % to level", 15.0, secondsUntil { board.actualGrade < 0.01 }, 1.0)
    }

    @Test fun `one value out of range refuses the whole frame`() {
        run(5.0)
        assertEquals("status:failed", write(kph(25.0), FitPro.Field.GRADE to 5.0))
        wait(20)
        assertEquals(5.0, board.actualKph, 0.01)
        assertEquals(0.0, board.actualGrade, 0.0)
    }

    @Test fun `the deck moves below level`() {
        assertNull(write(FitPro.Field.GRADE to -3.0))
        wait(10)
        assertEquals(-3.0, read(FitPro.Field.ACTUAL_INCLINE), 0.01)
    }

    @Test fun `console buttons work only on a moving belt`() {
        board.pressSpeed(1.0)
        wait(3)
        assertEquals(0.0, board.actualKph, 0.0)
        run(5.0)
        board.pressSpeed(0.5)
        assertEquals(5.5, read(FitPro.Field.KPH), 0.001)
        board.pressStop()
        assertEquals(FitPro.Mode.PAUSE.toDouble(), read(FitPro.Field.WORKOUT_MODE), 0.0)
    }

    @Test fun `heart rate is there only while the grips are held`() {
        assertEquals(0.0, read(FitPro.Field.PULSE), 0.0)
        board.gripped = true
        assertTrue(read(FitPro.Field.PULSE) >= 70.0)
        board.gripped = false
        assertEquals(0.0, read(FitPro.Field.PULSE), 0.0)
    }

    @Test fun `a viewer gets valid JSON, in any locale`() {
        val was = java.util.Locale.getDefault()
        java.util.Locale.setDefault(java.util.Locale.GERMANY)
        try {
            run(6.0)
            val s = org.json.JSONObject(board.stateJson(true))
            assertTrue(s.getBoolean("simulated"))
            assertEquals(6.0, s.getDouble("beltKph"), 0.01)
            assertEquals("running", s.getString("mode"))
            board.keyOut = true
            val out = org.json.JSONObject(board.stateJson(true))
            assertEquals(false, out.getBoolean("safetyKey"))
            assertEquals("paused", out.getString("mode"))
            assertEquals("off", org.json.JSONObject(board.stateJson(false)).getString("mode"))
        } finally {
            java.util.Locale.setDefault(was)
        }
    }

    @Test fun `a sleeping computer does not add distance`() {
        run(10.0)
        val before = read(FitPro.Field.DISTANCE)
        clock += 3_600_000
        assertEquals(before, read(FitPro.Field.DISTANCE), 1.0)
    }
}
