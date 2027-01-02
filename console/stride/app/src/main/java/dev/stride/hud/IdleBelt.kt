package dev.stride.hud

/**
 * How fast the belt is turning while no workout is running, from the odometer.
 *
 * [MainActivity]'s enforceStopped is the net that catches a belt running with
 * nobody driving it, and it was fed ActualKph, which this board reports as 0.00
 * at every speed. A net whose input is always zero can never fire. On the
 * morning of 2026-08-28 the belt was found running on the welcome screen, and
 * there is not one "belt still moving" line in the log for the twenty-three
 * hours before it: the check ran every poll and returned at the first `if`
 * every time.
 *
 * Distance is the signal that works. It is whole metres and monotonic, it is
 * already polled several times a second, and it only advances when the belt
 * turns. So it says little about how fast, but it is decisive about *whether*,
 * which is the entire question the net asks.
 */
class IdleBelt {
    /** The verdict, km/h. Zero until the odometer has shown otherwise. */
    @Volatile var kph = 0.0
        private set

    /** Where the current measurement started; negative means "not anchored yet". */
    private var anchorMetres = -1.0
    private var anchorAt = 0L

    /** The last odometer reading, and when it last went up. */
    private var lastMetres = 0.0
    private var advancedAt = 0L

    /** A workout is running, so the belt is meant to be moving. */
    fun reset() {
        anchorMetres = -1.0
        kph = 0.0
    }

    /** One odometer reading, taken at [now] milliseconds. */
    fun update(metres: Double, now: Long) {
        // First idle frame, or an odometer that has gone backwards because the
        // board reseeded it: anchor here and claim nothing.
        if (anchorMetres < 0.0 || metres < lastMetres) {
            kph = 0.0
            lastMetres = metres
            advancedAt = now
            anchor(metres, now)
            return
        }
        if (metres > lastMetres) {
            lastMetres = metres
            advancedAt = now
        }
        val moved = metres - anchorMetres
        val dt = now - anchorAt
        if (moved >= MOVING_METRES) {
            kph = if (dt > 0L) moved / (dt / 1000.0) * 3.6 else 0.0
            anchor(metres, now)
        } else if (now - advancedAt > STILL_MS) {
            // Timed from the last metre, not the last verdict. A belt that
            // stopped one metre after a verdict used to keep that speed for
            // ever: too little to measure again, too much to count as still.
            kph = 0.0
            // With a metre already counted the anchor stays, so a belt creeping
            // along still adds up to a verdict instead of starting over.
            if (moved <= 0.0) anchor(metres, now)
        }
    }

    private fun anchor(metres: Double, now: Long) {
        anchorMetres = metres
        anchorAt = now
    }

    companion object {
        /**
         * Metres the odometer must advance before an idle belt counts as moving.
         *
         * Distance is whole metres, so one of them can appear at the boundary of
         * a walk that has just ended. Two cannot arrive on a belt that is
         * standing still — nothing fabricates metres.
         */
        const val MOVING_METRES = 2.0

        /**
         * No odometer movement at all for this long, and the idle belt really is
         * stopped. The slowest this treadmill runs, 1.6 km/h, adds a metre every
         * 2.25 s, so a belt the motor is driving cannot be mistaken for a still one.
         */
        const val STILL_MS = 4000L
    }
}
