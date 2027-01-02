package dev.stride.hud

/**
 * One run through a timed interval workout: which phase it is in, and when to
 * ask the belt for a new speed.
 *
 * **It asks once for each speed.** A flat phase asks as it starts; a ramp asks
 * again each time the line has moved on by a step. Between asks the belt is
 * left alone, so a hand on the speed, on the glass or on the treadmill's own
 * keys, is not fought. [byHand] says the glass was pressed, and the phase then
 * asks for nothing more. The next phase takes the speed back.
 *
 * Nothing here moves the belt. [MainActivity.hiitTick] takes the answer there
 * as gradually as it comes back from a pause.
 */
class HiitRun(val steps: List<Hiit.Step>) {

    companion object {
        /** Less than this is not a new speed: the grid the belt moves on is 0.1. */
        private const val STEP_KPH = 0.05
    }

    /** The phase it is in. Stays on the last one once [done]. */
    @Volatile var index = 0
        private set

    /** Every phase has run. Whatever happens after that is an ordinary workout. */
    @Volatile var done = false
        private set

    /** Somebody changed the speed by hand in this phase. */
    @Volatile var held = false
        private set

    /** Seconds the workout has been moved on by [skip]. */
    private var ahead = 0.0
    private var asked = Double.NaN

    val step: Hiit.Step get() = steps[index]
    val next: Hiit.Step? get() = steps.getOrNull(index + 1)

    /** Where the workout has got to, given [sec] of moving time. */
    @Synchronized fun clock(sec: Double): Double = sec + ahead

    fun left(sec: Double): Double = if (done) 0.0 else (step.endSec - clock(sec)).coerceAtLeast(0.0)

    /**
     * Move on to [sec] of moving time.
     *
     * @param limit puts a speed on the belt's grid and inside its range
     * @return the speed to take the belt to, or null to leave it alone
     */
    @Synchronized fun tick(sec: Double, limit: (Double) -> Double): Double? {
        if (done) return null
        val t = clock(sec)
        val i = Hiit.indexAt(steps, t)
        if (i < 0) {
            index = steps.size - 1
            done = true
            return null
        }
        if (i != index) {
            index = i
            held = false
            asked = Double.NaN
        }
        if (held) return null
        val want = limit(step.kphAt(t))
        if (!asked.isNaN() && Math.abs(want - asked) < STEP_KPH) return null
        asked = want
        return want
    }

    /** NEXT: end this phase now. On the last one, that ends the workout. */
    @Synchronized fun skip(sec: Double) {
        if (!done) ahead += left(sec)
    }

    /** The speed was changed by hand, so leave it until the next phase. */
    @Synchronized fun byHand() { held = true }

    /** Back from a pause or a cool-down, so ask for this phase's speed again. */
    @Synchronized fun resumed() { asked = Double.NaN }
}
