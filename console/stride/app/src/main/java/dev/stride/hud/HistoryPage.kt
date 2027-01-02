package dev.stride.hud

import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone

/**
 * What the history screen shows: one person's recorded workouts, and how far
 * they went in each of the last [WEEKS] weeks.
 *
 * After 1h8fulkat's fork, whose history screen this one is ported from. The
 * adding up is done here rather than on the page so that it can be tested.
 *
 * Reads only. Nothing here can change a record, or reach the belt.
 */
object HistoryPage {
    const val WEEKS = 10
    private const val MONTH_DAYS = 30

    /** Distance in metres and moving time in seconds over some set of workouts. */
    data class Sum(val distance: Double, val elapsed: Double, val runs: Int) {
        fun json(): JSONObject = JSONObject()
            .put("distance", Math.round(distance))
            .put("elapsed", Math.round(elapsed))
            .put("runs", runs)
    }

    private fun sum(walks: List<History.Walk>) =
        Sum(walks.sumOf { it.distance }, walks.sumOf { it.elapsed }, walks.size)

    /** Midnight at the start of the Monday on or before [now]. */
    private fun monday(now: Long, zone: TimeZone): Calendar = Calendar.getInstance(zone).apply {
        timeInMillis = now
        set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
        while (get(Calendar.DAY_OF_WEEK) != Calendar.MONDAY) add(Calendar.DAY_OF_YEAR, -1)
    }

    /**
     * The last [WEEKS] weeks, oldest first, each with when it began. Weeks run
     * Monday to Sunday and a week with nothing in it is still there, because a
     * gap is part of the picture. A workout with no date is in no week.
     */
    fun weeks(walks: List<History.Walk>, now: Long, zone: TimeZone = TimeZone.getDefault()): List<Pair<Long, Sum>> {
        val start = monday(now, zone)
        // Stepped by calendar days: a week the clocks change in is not 168 hours.
        val starts = List(WEEKS) { i ->
            (start.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, -7 * (WEEKS - 1 - i)) }.timeInMillis
        }
        return starts.mapIndexed { i, from ->
            val to = starts.getOrElse(i + 1) { Long.MAX_VALUE }
            from to sum(walks.filter { it.startedAt in from until to })
        }
    }

    fun json(walks: List<History.Walk>, now: Long, zone: TimeZone = TimeZone.getDefault()): String {
        val month = now - MONTH_DAYS * 86_400_000L
        return JSONObject()
            .put("walks", JSONArray().apply { walks.forEach { put(it.json()) } })
            .put("weeks", JSONArray().apply {
                weeks(walks, now, zone).forEach { (start, s) -> put(s.json().put("start", start)) }
            })
            .put("month", sum(walks.filter { it.startedAt >= month }).json())
            .put("total", sum(walks).json())
            .toString()
    }
}
