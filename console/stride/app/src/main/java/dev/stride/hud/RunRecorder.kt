package dev.stride.hud

import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Everything the detailed summary draws, gathered while the workout runs: the
 * heart rate and pace trace, the splits, and the pulse through the cool-down.
 *
 * The pieces ([HrTrace], [RunDetail], [Vo2Estimate]) are ported from
 * 1h8fulkat's fork of STRIDE. This is what joins them to this version.
 *
 * Splits stop where the cool-down starts, and carry on if it is left. Listens
 * only: it is fed the frames the poll loop has already read, and has no way to
 * write to the board.
 *
 * Fed from the poll loop and read from the bridge, hence the locking.
 */
class RunRecorder {
    private val trace = HrTrace()
    private val splits = RunDetail.Pair()
    private val recovery = RunDetail.Recovery()

    private class At(val sec: Double, val metres: Double, val climbM: Double)
    private var last = At(0.0, 0.0, 0.0)
    /** Where the run ended and the cool-down began; null while there is none. */
    private var cut: At? = null

    @Synchronized fun begin() {
        trace.clear(); splits.clear(); recovery.clear()
        last = At(0.0, 0.0, 0.0)
        cut = null
    }

    /** One frame from the board. Times and distances are the workout's own. */
    @Synchronized fun frame(s: Snapshot) {
        if (!Session.isMoving(s.session)) return
        trace.add(s.elapsed, s.pulse, s.speed, s.incline)
        if (s.session == Session.COOLDOWN) {
            val from = cut ?: last.also { cut = it; recovery.clear() }
            recovery.add(s.elapsed - from.sec, s.pulse)
            return
        }
        // Back to the workout from a cool-down, which then was not the end of it.
        if (cut != null) { cut = null; recovery.clear() }
        last = At(s.elapsed, s.distance, s.climbM)
        splits.add(s.elapsed, s.distance, s.pulse, s.climbM)
    }

    /**
     * The whole of it, for the page and for keeping.
     *
     * `vo2why` says why there is no estimate: "rest" when this person has given
     * no resting heart rate or no age, "run" when the workout did not have ten
     * steady minutes hard enough to judge by.
     */
    @Synchronized fun json(restingHr: Int, hrMax: Int, zoneSecs: List<Int>): JSONObject {
        val end = cut ?: last
        val samples = trace.samples()
        val known = restingHr in Vo2Estimate.RESTING && hrMax > restingHr
        val vo2 = Vo2Estimate.estimate(samples, end.sec, restingHr, hrMax)?.vo2max ?: 0.0
        return RunDetail.Kept(
            splits.mi.result(end.sec, end.metres, end.climbM),
            splits.km.result(end.sec, end.metres, end.climbM),
            recovery.samples(),
        ).into(JSONObject()
            .put("v", 1)
            .put("bucket", trace.bucketSec)
            .put("samples", JSONArray().apply {
                for (p in samples) put(JSONArray().put(round1(p.at)).put(p.bpm).put(round1(p.kph)).put(round1(p.grade)))
            })
            .put("runSec", round1(end.sec))
            .put("zoneSecs", JSONArray(zoneSecs))
            .put("vo2max", round1(vo2))
            .put("vo2why", if (vo2 > 0.0) "" else if (!known) "rest" else "run"))
    }

    private fun round1(v: Double) = Math.round(v * 10.0) / 10.0
}

/**
 * One small file for each recorded workout, beside the history that lists them.
 *
 * Apart from history.json because that is read whole whenever the list opens,
 * and a few hundred traces would make it megabytes. [names] is what the history
 * still has, so a file is only ever reached by an id this console gave out.
 */
class RunStore(private val dir: File) {
    fun save(id: String, text: String): Boolean = try {
        dir.mkdirs()
        // Written whole and moved into place, as History.save does.
        val tmp = File(dir, "$id.tmp")
        tmp.writeText(text)
        tmp.renameTo(File(dir, "$id.json"))
    } catch (e: java.io.IOException) {
        false
    }

    /** The detail for [id], or "" when there is none. */
    fun load(id: String, names: Set<String>): String = try {
        if (id.isNotEmpty() && id in names) File(dir, "$id.json").readText() else ""
    } catch (e: java.io.IOException) {
        ""
    }

    /** Drop whatever belongs to no workout still in the history. */
    fun keepOnly(names: Set<String>) {
        dir.listFiles()?.forEach { if (it.name.removeSuffix(".json") !in names) it.delete() }
    }
}
