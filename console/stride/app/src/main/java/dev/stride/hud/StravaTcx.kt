package dev.stride.hud

import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * One finished walk as the file Strava takes, from the same second-by-second
 * trace the phone gets (see [WalkTrace]). Pure, so it is tested off the console.
 *
 * TCX rather than FIT because Strava documents one way to keep a file's own
 * climb, and it only exists for TCX: a creator name ending "with barometer".
 * There is no GPS here for Strava to look the hills up from, so the deck's
 * angle is the only source of height there is.
 */
object StravaTcx {

    /** Above this a person is jogging rather than walking. */
    const val RUN_KPH = 7.5

    /**
     * Run or Walk, by where most of the distance was covered. An average would
     * call a run with walking rests a walk.
     */
    fun sportType(walk: JSONObject): String {
        val rows = Rows(walk)
        var ran = 0.0
        var all = 0.0
        for (i in 1 until rows.size) {
            val d = rows.distance(i) - rows.distance(i - 1)
            if (d <= 0) continue
            all += d
            if (rows.speed(i) >= RUN_KPH) ran += d
        }
        return if (all > 0 && ran > all / 2) "Run" else "Walk"
    }

    fun name(walk: JSONObject): String {
        val plan = walk.getJSONObject("summary").optString("plan").trim()
        if (plan.isNotEmpty()) return "$plan (treadmill)"
        return if (sportType(walk) == "Run") "Treadmill run" else "Treadmill walk"
    }

    /**
     * Strava works out its own climb from the heights and may smooth some of it
     * away, so the treadmill's figure is written down where it can't change.
     */
    fun description(walk: JSONObject): String {
        val climb = walk.getJSONObject("summary").optLong("climbM")
        return "Recorded on a treadmill with STRIDE." + if (climb > 0) " Climb from the incline: $climb m." else ""
    }

    fun build(walk: JSONObject, startedAtMs: Long): String {
        val s = walk.getJSONObject("summary")
        val rows = Rows(walk)
        val heights = rows.heights()
        val iso = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
            .apply { timeZone = TimeZone.getTimeZone("UTC") }
        fun at(sec: Long) = iso.format(Date(startedAtMs + sec * 1000))

        return buildString {
            append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n")
            append("<TrainingCenterDatabase xmlns=\"http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2\"")
            append(" xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\"><Activities>")
            append("<Activity Sport=\"${if (sportType(walk) == "Run") "Running" else "Walking"}\">")
            append("<Id>${at(0)}</Id><Lap StartTime=\"${at(0)}\">")
            append("<TotalTimeSeconds>${s.optLong("activeS")}</TotalTimeSeconds>")
            append("<DistanceMeters>${s.optLong("distanceM")}</DistanceMeters>")
            append("<Calories>${s.optLong("boardKcal")}</Calories>")
            if (s.optInt("avgHr") > 0) append("<AverageHeartRateBpm><Value>${s.optInt("avgHr")}</Value></AverageHeartRateBpm>")
            if (s.optInt("maxHr") > 0) append("<MaximumHeartRateBpm><Value>${s.optInt("maxHr")}</Value></MaximumHeartRateBpm>")
            append("<Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod><Track>")
            for (i in 0 until rows.size) {
                append("<Trackpoint><Time>${at(rows.second(i))}</Time>")
                append("<AltitudeMeters>${dp1(heights[i])}</AltitudeMeters>")
                append("<DistanceMeters>${dp1(rows.distance(i))}</DistanceMeters>")
                if (rows.pulse(i) > 0) append("<HeartRateBpm><Value>${rows.pulse(i)}</Value></HeartRateBpm>")
                append("</Trackpoint>")
            }
            append("</Track></Lap><Creator xsi:type=\"Device_t\"><Name>STRIDE with barometer</Name>")
            append("<UnitId>0</UnitId><ProductID>0</ProductID><Version><VersionMajor>1</VersionMajor>")
            append("<VersionMinor>0</VersionMinor></Version></Creator></Activity></Activities></TrainingCenterDatabase>")
        }
    }

    /** Not String.format with the console's locale: a comma is not a decimal point here. */
    private fun dp1(v: Double) = String.format(Locale.US, "%.1f", v)

    /** The trace, by column name, so a column added to it can't shift the others. */
    private class Rows(walk: JSONObject) {
        private val rows = walk.getJSONObject("trace").getJSONArray("rows")
        private val cols = walk.getJSONObject("trace").getJSONArray("columns")
            .let { c -> (0 until c.length()).associateBy { c.getString(it) } }
        val size = rows.length()

        private fun v(i: Int, col: String) = cols[col]?.let { rows.getJSONArray(i).optDouble(it, 0.0) } ?: 0.0
        fun second(i: Int) = v(i, "tS").toLong()
        fun distance(i: Int) = v(i, "distanceM")
        fun speed(i: Int) = v(i, "speedKph")
        fun pulse(i: Int) = v(i, "hrBpm").toInt()

        /** The recorded height, or the deck's angle added up where a trace has none. */
        fun heights(): DoubleArray {
            val out = DoubleArray(size)
            val recorded = cols.containsKey("elevationM")
            for (i in 0 until size) {
                out[i] = when {
                    recorded -> v(i, "elevationM")
                    i == 0 -> 0.0
                    else -> out[i - 1] + maxOf(0.0, distance(i) - distance(i - 1)) * v(i, "gradePct") / 100.0
                }
            }
            return out
        }
    }
}
