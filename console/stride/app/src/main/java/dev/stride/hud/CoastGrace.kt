package dev.stride.hud

/**
 * How long a belt may coast after a stop before a belt that is still moving is
 * an emergency.
 *
 * A belt stopped from a run takes a few seconds to come to rest, and the
 * odometer that shows it moving trails it by a few more. Without this every
 * ordinary stop would put the full-screen alarm up. A belt moving with no stop
 * behind it, one started from the treadmill's own keys for instance, gets no
 * grace at all.
 *
 * **Only the alarm waits.** The commands telling the belt to stop go out from
 * the first poll and on every one after, whatever this says.
 *
 * Ported from 1h8fulkat's fork of STRIDE, after an idea in Scott-Ain's. Three
 * things differ: two more seconds of grace, because this console goes on
 * believing in a stopped belt for up to [MainActivity.IDLE_STILL_MS]; a second
 * press of STOP does not start the grace again; and it takes a clear rise in
 * speed to end it early, because the first reading off a whole-metre odometer
 * can be nearly double the truth.
 *
 * Stops are commanded from the page's thread and the belt is watched from the
 * poll loop, hence the locking.
 */
class CoastGrace {

    companion object {
        const val BASE_MS = 5_000L
        const val PER_KPH_MS = 700L
        const val MAX_MS = 12_000L

        /** 5 s plus 0.7 s per km/h it was stopped from, at most 12 s. */
        fun graceMs(kph: Double): Long =
            minOf(MAX_MS, BASE_MS + Math.round(PER_KPH_MS * kph.coerceAtLeast(0.0)))

        /** Faster than this is not a belt running down from [kph]. */
        fun risen(kph: Double): Double = kph * 2 + 1
    }

    private var until = 0L
    private var fromKph = 0.0
    private var ranAt = 0L

    /** True from when the belt became an emergency until it stops. */
    @Volatile var declared = false
        private set

    /** A workout is moving the belt at [kph], so the next stop gets a grace. */
    @Synchronized fun running(now: Long, kph: Double) {
        until = 0L
        ranAt = now
        fromKph = kph
    }

    /** The console has commanded a stop. Only the first since [running] counts. */
    @Synchronized fun commanded(now: Long) {
        if (declared || until != 0L) return
        until = now + graceMs(fromKph)
    }

    /**
     * The belt is moving outside a workout at [kph]. True exactly once, on the
     * poll where it becomes an emergency.
     */
    @Synchronized fun moving(now: Long, kph: Double): Boolean {
        if (declared) return false
        // The poll that saw the workout running can land just after the stop
        // and wipe it, so a workout seen ending counts as a stop too.
        if (until == 0L && ranAt != 0L) until = ranAt + graceMs(fromKph)
        if (now < until && kph <= risen(fromKph)) return false
        declared = true
        return true
    }

    /** The belt has stopped. Returns whether there was an emergency to close. */
    @Synchronized fun stopped(): Boolean {
        val was = declared
        declared = false
        return was
    }
}
