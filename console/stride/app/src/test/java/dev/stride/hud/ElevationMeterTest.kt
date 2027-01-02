package dev.stride.hud

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test

class ElevationMeterTest {
    private val meter = ElevationMeter()

    /** Cover ground in one-metre polls, as the board's odometer does. */
    private fun cover(from: Int, to: Int, grade: Double) {
        for (d in from + 1..to) meter.add(d.toDouble(), grade)
    }

    @Test fun `a hill up and back down counts as climbed`() {
        cover(0, 1000, 5.0)
        cover(1000, 3000, -2.5)
        assertEquals(50.0, meter.gainM, 1e-6)
        assertEquals(50.0, meter.lossM, 1e-6)
        assertEquals(0.0, meter.heightM, 1e-6)
    }

    @Test fun `a downhill walk never reports a negative climb`() {
        cover(0, 1000, -3.0)
        assertEquals(0.0, meter.gainM, 0.0)
        assertEquals(30.0, meter.lossM, 1e-6)
        assertEquals(-30.0, meter.heightM, 1e-6)
    }

    @Test fun `flat ground and a stopped belt add nothing`() {
        cover(0, 500, 0.0)
        repeat(50) { meter.add(500.0, 12.0) }
        assertEquals(0.0, meter.gainM, 0.0)
        assertEquals(0.0, meter.lossM, 0.0)
    }

    @Test fun `an odometer jump is ignored and counting carries on after it`() {
        cover(0, 100, 10.0)
        meter.add(0.0, 10.0)
        cover(0, 100, 10.0)
        meter.add(5000.0, 10.0)
        meter.add(5010.0, 10.0)
        assertEquals(21.0, meter.gainM, 1e-6)
        assertEquals(0.0, meter.lossM, 0.0)
    }

    @Test fun `reset starts a new workout from zero`() {
        cover(0, 100, 10.0)
        meter.reset()
        cover(0, 10, 10.0)
        assertEquals(1.0, meter.gainM, 1e-6)
    }

    @Test fun `history keeps climb and descent, and reads walks without descent`() {
        val saved = History.Walk.from(JSONObject()
            .put("who", "Walker").put("climbM", 84.0).put("descentM", 61.0))
        val loaded = History.Walk.from(JSONObject(saved.json().toString()))
        assertEquals(84.0, loaded.climbM, 0.0)
        assertEquals(61.0, loaded.descentM, 0.0)
        assertEquals(0.0, History.Walk.from(JSONObject().put("climbM", 12)).descentM, 0.0)
    }
}
