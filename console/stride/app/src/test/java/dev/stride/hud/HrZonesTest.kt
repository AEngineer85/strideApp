package dev.stride.hud

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class HrZonesTest {
    private val own = listOf(98, 116, 132, 146, 164)

    private fun person(mode: String, age: Int = 0, max: Int = 0, zones: List<Int> = emptyList()) =
        Settings.Person(
            id = "sam", name = "Sam", coached = true, publish = false,
            age = age, zoneMode = mode, hrMax = max, ownZones = zones,
        )

    /** People who set an age before this existed must see the zones they had. */
    @Test fun `zones from a maximum match the old percentage split`() {
        for (max in 120..207) for (bpm in 30..230) {
            val share = bpm.toDouble() / max
            val old = when {
                share < 0.50 -> 0
                share < 0.60 -> 1
                share < 0.70 -> 2
                share < 0.80 -> 3
                share < 0.90 -> 4
                else -> 5
            }
            assertEquals("$bpm of $max", old, HrZones.zoneOf(bpm, HrZones.fromMax(max)))
        }
    }

    @Test fun `a zone starts on its own limit`() {
        assertEquals(0, HrZones.zoneOf(97, own))
        assertEquals(1, HrZones.zoneOf(98, own))
        assertEquals(3, HrZones.zoneOf(145, own))
        assertEquals(4, HrZones.zoneOf(146, own))
        assertEquals(5, HrZones.zoneOf(200, own))
    }

    @Test fun `limits that are not zones are refused`() {
        assertEquals(own, HrZones.valid(own))
        assertNull(HrZones.valid(own.dropLast(1)))
        assertNull(HrZones.valid(listOf(98, 116, 114, 146, 164)))
        assertNull(HrZones.valid(listOf(98, 116, 116, 146, 164)))
        assertNull(HrZones.valid(listOf(10, 116, 132, 146, 164)))
        assertNull(HrZones.valid(listOf(98, 116, 132, 146, 250)))
    }

    @Test fun `each way of setting zones uses its own number`() {
        assertEquals(listOf(90, 108, 126, 144, 162), person(HrZones.FROM_AGE, age = 40, max = 200, zones = own).zones)
        assertEquals(listOf(100, 120, 140, 160, 180), person(HrZones.FROM_MAX, age = 40, max = 200, zones = own).zones)
        assertEquals(own, person(HrZones.OWN, age = 40, max = 200, zones = own).zones)
    }

    @Test fun `nobody is given zones they did not ask for`() {
        assertTrue(person(HrZones.FROM_AGE).zones.isEmpty())
        assertTrue(person(HrZones.FROM_MAX).zones.isEmpty())
        assertTrue(person(HrZones.OWN, age = 40).zones.isEmpty())
    }

    @Test fun `effort is the share of maximum when zones came from one`() {
        assertEquals(0.75, HrZones.effort(135, 180, HrZones.fromMax(180)), 1e-9)
        assertEquals(0.75, HrZones.effort(135, 180, emptyList()), 1e-9)
        assertEquals(0.0, HrZones.effort(135, 0, emptyList()), 1e-9)
        assertEquals(0.0, HrZones.effort(0, 180, own), 1e-9)
    }

    @Test fun `effort follows somebody's own limits and never falls as the heart speeds up`() {
        for ((i, start) in own.withIndex()) assertEquals(0.5 + 0.1 * i, HrZones.effort(start, 180, own), 1e-9)
        assertEquals(0.85, HrZones.effort(155, 0, own), 1e-9)
        for (bpm in 31..220) assertTrue(HrZones.effort(bpm, 0, own) > HrZones.effort(bpm - 1, 0, own))
    }
}
