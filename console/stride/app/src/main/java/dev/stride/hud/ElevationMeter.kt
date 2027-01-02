package dev.stride.hud

/**
 * Height gained and lost over a workout, from ground covered and deck grade.
 *
 * Gain and loss are kept apart, as a watch does outdoors. Summing the signed
 * rise instead reports nothing for a loop, because it comes back down
 * everything it went up, and a negative climb for a walk that ends downhill.
 */
class ElevationMeter {

    /** Total ascent, metres. Never negative. */
    @Volatile var gainM = 0.0
        private set

    /** Total descent, metres, as a positive number. */
    @Volatile var lossM = 0.0
        private set

    /** Height now, relative to where the workout started. May be negative. */
    val heightM: Double get() = gainM - lossM

    private var lastDistance = 0.0

    fun reset() {
        gainM = 0.0
        lossM = 0.0
        lastDistance = 0.0
    }

    /** One poll: the workout's distance so far, and the grade the deck reports. */
    fun add(distanceM: Double, gradePct: Double) {
        val ran = distanceM - lastDistance
        lastDistance = distanceM
        // The board resets its own odometer mid-session now and then, which
        // shows up as ground covered backwards or in one enormous stride.
        if (ran <= 0.0 || ran >= MAX_STEP_M) return
        val rise = ran * gradePct / 100.0
        if (rise > 0.0) gainM += rise else lossM -= rise
    }

    private companion object {
        const val MAX_STEP_M = 100.0
    }
}
