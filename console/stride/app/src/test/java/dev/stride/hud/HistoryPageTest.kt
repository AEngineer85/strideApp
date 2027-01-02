package dev.stride.hud

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test
import java.util.Calendar
import java.util.TimeZone

class HistoryPageTest {
    private val zone = TimeZone.getTimeZone("America/New_York")

    private fun at(y: Int, m: Int, d: Int, h: Int = 12, min: Int = 0) = Calendar.getInstance(zone).apply {
        clear(); set(y, m - 1, d, h, min)
    }.timeInMillis

    private fun walk(at: Long, metres: Double = 1000.0) = History.Walk(
        who = "Sam", startedAt = at, elapsed = 600.0, distance = metres, calories = 50.0, climbM = 5.0,
        avgSpeed = 6.0, maxSpeed = 7.0, maxIncline = 2.0, avgPulse = 0, maxPulse = 0, plan = "")

    // Thursday 31 December 2026.
    private val now = at(2026, 12, 31)

    @Test fun `weeks run from Monday to Sunday, oldest first`() {
        val w = HistoryPage.weeks(listOf(
            walk(at(2026, 12, 28, 0, 0), 100.0), walk(at(2026, 12, 27, 23, 59), 30.0), walk(at(2026, 12, 21), 7.0)), now, zone)
        assertEquals(HistoryPage.WEEKS, w.size)
        assertEquals(at(2026, 12, 28, 0), w.last().first)
        assertEquals(100.0, w.last().second.distance, 0.0)
        assertEquals(37.0, w[w.size - 2].second.distance, 0.0)
        assertEquals(2, w[w.size - 2].second.runs)
    }

    @Test fun `a Sunday belongs to the week that began the Monday before`() {
        val w = HistoryPage.weeks(emptyList(), at(2026, 12, 27, 20), zone)
        assertEquals(at(2026, 12, 21, 0), w.last().first)
    }

    @Test fun `every week starts at midnight across the clocks going back`() {
        // 1 November 2026 has 25 hours in New York.
        HistoryPage.weeks(emptyList(), now, zone).forEach { (start, _) ->
            val c = Calendar.getInstance(zone).apply { timeInMillis = start }
            assertEquals(0, c.get(Calendar.HOUR_OF_DAY))
            assertEquals(Calendar.MONDAY, c.get(Calendar.DAY_OF_WEEK))
        }
    }

    @Test fun `a workout with no date counts in the total and in no week`() {
        val o = JSONObject(HistoryPage.json(listOf(walk(0L, 500.0), walk(now, 1000.0)), now, zone))
        val weeks = o.getJSONArray("weeks")
        assertEquals(1, (0 until weeks.length()).sumOf { weeks.getJSONObject(it).getInt("runs") })
        assertEquals(1, o.getJSONObject("month").getInt("runs"))
        assertEquals(1500, o.getJSONObject("total").getInt("distance"))
        assertEquals(2, o.getJSONArray("walks").length())
    }

    @Test fun `the page is given descent as well as climb`() {
        val o = JSONObject(HistoryPage.json(listOf(walk(now).copy(descentM = 12.0)), now, zone))
        assertEquals(12, o.getJSONArray("walks").getJSONObject(0).getInt("descentM"))
    }

    @Test fun `nobody's history is empty weeks rather than nothing`() {
        val o = JSONObject(HistoryPage.json(emptyList(), now, zone))
        assertEquals(HistoryPage.WEEKS, o.getJSONArray("weeks").length())
        assertEquals(0, o.getJSONObject("total").getInt("runs"))
    }
}
