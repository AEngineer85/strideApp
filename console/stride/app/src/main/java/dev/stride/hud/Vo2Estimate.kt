package dev.stride.hud

/**
 * VO2 max estimated from **this run's own** pulse against the work the belt
 * asked for. An estimate for watching a trend, not a lab result.
 *
 * Ported from 1h8fulkat's fork of STRIDE (github.com/1h8fulkat/strideApp).
 *
 * **How.** Two textbook relations, joined:
 *
 *  - **ACSM's metabolic equations** give the oxygen cost of each moment from
 *    belt speed and deck grade: walking `3.5 + 0.1·v + 1.8·v·g`, running
 *    `3.5 + 0.2·v + 0.9·v·g`, v in m/min, g a fraction. The split is the
 *    console's own walk/run break, [RUN_KPH], rather than
 *    ACSM's gap between 100 and 134 m/min, because that is where this console
 *    already says the gait changes. Downhill is counted as level: ACSM's
 *    grade terms are fitted uphill, and a negative one would claim a descent
 *    costs less than standing still at speed.
 *  - **%HRR ≈ %VO2R** (Swain & Leutholtz, 1997): the fraction of heart-rate
 *    reserve in use matches the fraction of VO2 reserve. So one steady moment
 *    at cost C and pulse H gives
 *    `VO2max = 3.5 + (C − 3.5) · (max − rest) / (H − rest)`.
 *    That anchors the line at rest, which is why one steady pace is enough and
 *    a run need not sweep through several speeds to be estimated.
 *
 * **The heart is late**, by a minute or two, so the cost is passed through the
 * usual lag (dead time θ, then a first-order τ)
 * before it is set beside the pulse, and only moments where the lagged cost
 * has caught up with the belt (within [STEADY]) count. Every eligible moment
 * gives an estimate and the **median** is reported, which shrugs off a
 * strap's odd reading and the tail of a transition.
 *
 * **When it says nothing.** Below [MIN_HRR] of heart-rate reserve (the floor
 * of zone 2) the reserve ratio is a small number divided into a small number,
 * and a stroll is exactly where printing a fitness score invites the reading
 * that the stroll earned it. Fewer than [MIN_SEC] eligible seconds is
 * likewise no estimate. No resting rate, or none believable, is no estimate —
 * the formula has nothing to anchor to.
 *
 * The fork learns each walker's own lag over many runs. This version does not,
 * so it uses the starting values the fork learns from, [TAU] and [THETA]. Only
 * steady stretches count, which is what keeps that from mattering much.
 *
 * Pure, so it can be tested off the device.
 */
object Vo2Estimate {

    /** Above this is running, km/h. */
    const val RUN_KPH = 7.0
    /** Seconds for the heart to cover most of a change, and to start on it. */
    const val TAU = 45.0
    const val THETA = 10.0
    /** Resting heart rates worth believing. */
    val RESTING = 30..100

    /** Fraction of heart-rate reserve below which a moment is not used —
     *  the floor of zone 2. */
    const val MIN_HRR = 0.60

    /** How close the lagged cost must be to the belt's present cost, as a
     *  fraction, for the heart to count as having caught up. */
    const val STEADY = 0.05

    /** Eligible seconds needed before anything is said: ten minutes. */
    const val MIN_SEC = 600.0

    /** Resting VO2, ml/kg/min — one MET. */
    const val REST_VO2 = 3.5

    /** The result, and how much of the run it stands on. */
    data class Result(val vo2max: Double, val seconds: Double)

    /** ACSM cost of one moment, ml/kg/min. */
    fun cost(kph: Double, gradePct: Double): Double {
        if (kph < 1.0) return REST_VO2
        val v = kph * 1000.0 / 60.0
        val g = Math.max(0.0, gradePct / 100.0)
        return if (kph < RUN_KPH) REST_VO2 + 0.1 * v + 1.8 * v * g
               else REST_VO2 + 0.2 * v + 0.9 * v * g
    }

    /**
     * The estimate from a trace, or null when the run does not support one.
     *
     * [samples] are in time order, as [HrTrace.samples] gives them; only those
     * at or before [upToSec] are read, so the cool-down can be left out the
     * way the rest of the summary leaves it out. [tauSec] and [thetaSec] are
     * the heart's rise and dead time.
     */
    fun estimate(
        samples: List<HrTrace.Sample>,
        upToSec: Double,
        restingHr: Int,
        maxHr: Int,
        tauSec: Double = TAU,
        thetaSec: Double = THETA,
    ): Result? {
        if (restingHr !in RESTING || maxHr <= restingHr) return null
        val reserve = (maxHr - restingHr).toDouble()
        val tau = Math.max(1.0, tauSec)

        // The cost history, for reading it θ seconds ago.
        val ts = ArrayList<Double>()
        val cs = ArrayList<Double>()
        fun costAt(t: Double): Double {
            // Before the walk began the walker was at rest.
            if (ts.isEmpty() || t < ts[0]) return REST_VO2
            var i = ts.size - 1
            while (i > 0 && ts[i] > t) i--
            return cs[i]
        }

        val ests = ArrayList<Double>()
        var secs = 0.0
        var lag = REST_VO2
        var prevT = Double.NaN
        for (s in samples) {
            if (s.at > upToSec) break
            val c = cost(s.kph, s.grade)
            ts.add(s.at); cs.add(c)
            val dt = if (prevT.isNaN()) 0.0 else s.at - prevT
            prevT = s.at
            if (dt > 0.0) lag += (costAt(s.at - thetaSec) - lag) * (1.0 - Math.exp(-dt / tau))

            if (s.bpm <= 0 || s.kph < 1.0) continue
            val frac = (s.bpm - restingHr) / reserve
            if (frac < MIN_HRR) continue
            if (Math.abs(c - lag) / lag > STEADY) continue
            ests.add(REST_VO2 + (lag - REST_VO2) / frac)
            secs += dt
        }
        if (secs < MIN_SEC || ests.isEmpty()) return null
        ests.sort()
        val n = ests.size
        val median = if (n % 2 == 1) ests[n / 2] else (ests[n / 2 - 1] + ests[n / 2]) / 2.0
        return Result(median, secs)
    }
}
