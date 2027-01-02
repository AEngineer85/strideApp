package dev.stride.hud

/**
 * The interval workout: two settings, Rest and Interval, and a button for each.
 *
 * Nothing here runs on a clock. The belt and the deck change because somebody
 * pressed a section's button, and go to that section's speed and incline once.
 * After they arrive they are left alone, so the machine's own buttons still
 * work and nothing drags the belt back to a number somebody has moved off.
 *
 * The speed is approached at a fixed rate rather than handed to the board in
 * one go. Rest to Interval is often a jump of 7 km/h, where SPEED + moves a
 * tenth at a time. The deck uses the same one-step-every-few-seconds pace as a
 * guided workout.
 */
class Intervals {

    companion object {
        /** What history, the phone and the summary call this workout. */
        const val NAME = "Intervals"
        const val REST = "rest"
        const val WORK = "work"

        /** km/h per second. Up is the RESUME ramp's rate, down the automatic finish's. */
        const val UP_KPH_PER_SEC = MainActivity.RAMP_KPH_PER_SEC
        const val DOWN_KPH_PER_SEC = MainActivity.DECEL_KPH_PER_SEC

        /** Closer than this is the same setting; the board rounds both. */
        private const val SAME_KPH = 0.1
        private const val SAME_GRADE = 0.3

        /**
         * One tick of the belt from [now] towards [goal]. Never past it.
         *
         * Below [minKph] there is no "slow", only stopped, so the first step up
         * from a standstill goes straight to it.
         */
        fun towards(now: Double, goal: Double, minKph: Double, sec: Double): Double = when {
            now < goal -> (if (now < minKph) minKph else now + UP_KPH_PER_SEC * sec).coerceAtMost(goal)
            else -> (now - DOWN_KPH_PER_SEC * sec).coerceAtLeast(goal)
        }
    }

    /** What the page draws. */
    data class View(
        /** [REST], [WORK], or empty before the first press. */
        val section: String,
        val kph: Double,
        val grade: Double,
        /** Intervals started, not counting changes made during one. */
        val count: Int,
        /** Seconds in this section. */
        val secs: Double,
        /** False once the belt or deck has been moved off the setting by hand. */
        val held: Boolean,
    )

    @Volatile var on = false; private set
    @Volatile var section = ""; private set
    @Volatile var kph = 0.0; private set
    @Volatile var grade = 0.0; private set
    @Volatile private var count = 0
    @Volatile private var since = 0.0
    /** The incline the deck is on its way to, or null when it has arrived. */
    @Volatile var deckGoal: Double? = null; private set

    @Synchronized fun begin() { clear(); on = true }
    @Synchronized fun clear() { on = false; letGo(); count = 0 }

    /** The safety key came out: whatever happens next has to be asked for again. */
    @Synchronized fun letGo() { section = ""; kph = 0.0; grade = 0.0; since = 0.0; deckGoal = null }

    /**
     * A section's button. False for anything that is not a real setting.
     *
     * The limits are the board's own. The page's sliders stop at them too, but
     * the page is never the only check.
     */
    @Synchronized fun press(which: String, wantKph: Double, wantGrade: Double, elapsedSec: Double,
                            speeds: ClosedFloatingPointRange<Double>,
                            grades: ClosedFloatingPointRange<Double>): Boolean {
        if (!on || (which != REST && which != WORK)) return false
        if (wantKph.isNaN() || wantGrade.isNaN() || wantKph <= 0.0) return false
        if (which != section) {
            since = elapsedSec
            if (which == WORK) count++
        }
        section = which
        kph = wantKph.coerceIn(speeds)
        grade = wantGrade.coerceIn(grades)
        deckGoal = grade
        return true
    }

    /** The deck got to [goal]. A press that has since asked for another stands. */
    @Synchronized fun deckArrived(goal: Double) { if (deckGoal == goal) deckGoal = null }

    /** Somebody took the incline over by hand. */
    @Synchronized fun deckByHand() { deckGoal = null }

    /** Back from a cool-down, which levelled the deck. */
    @Synchronized fun deckAgain() { if (section.isNotEmpty()) deckGoal = grade }

    /** @param ramp where the belt is on its way to, or 0 if it is not on its way anywhere. */
    @Synchronized fun view(elapsedSec: Double, targetKph: Double, ramp: Double, targetGrade: Double): View? {
        if (!on) return null
        val belt = if (ramp > 0.0) ramp else targetKph
        return View(section, kph, grade, count,
            if (section.isEmpty()) 0.0 else (elapsedSec - since).coerceAtLeast(0.0),
            section.isNotEmpty() && Math.abs(belt - kph) < SAME_KPH &&
                Math.abs((deckGoal ?: targetGrade) - grade) < SAME_GRADE)
    }
}
