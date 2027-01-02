package dev.stride.hud

import java.util.concurrent.atomic.AtomicReference

/**
 * What is waiting to go to the board, which any thread may add to.
 *
 * Two kinds of thing wait here. A **command** starts the belt or tidies up after
 * a workout, and there is one at a time. **Presses** are single settings (speed,
 * incline, fan) that join whatever is waiting, each one replacing only an
 * earlier press of its own kind. When every press replaced the lot, INCLINE
 * straight after SPEED left the belt at its old speed under a screen showing the
 * new one, and FAN straight after BEGIN could lose the start.
 *
 * A frame takes long enough on the wire for somebody to press a button while it
 * is out. So presses are kept apart from the command until [take], and whoever
 * sent one says which it was: a press that landed meanwhile still gets its turn.
 *
 * Stopping the belt does not wait here at all (see [StopOrder]). It empties this.
 */
class Pending {
    private class State(val command: Map<FitPro.Field, Double>?, val presses: Map<FitPro.Field, Double>?)
    private val ref = AtomicReference(State(null, null))

    private inline fun change(f: (State) -> State) {
        while (true) {
            val now = ref.get()
            if (ref.compareAndSet(now, f(now))) return
        }
    }

    /** Everything waiting, or null. Setting it throws away whatever was. */
    var next: Map<FitPro.Field, Double>?
        get() = ref.get().let { join(it.command, it.presses) }
        set(v) = ref.set(State(v, null))

    /** What the last [take] gave, if nothing has replaced it since. */
    val command: Map<FitPro.Field, Double>? get() = ref.get().command

    /** Ask for [what] as well as anything already waiting. */
    fun press(what: Map<FitPro.Field, Double>) = change { State(it.command, join(it.presses, what)) }

    /**
     * Put [what] in place of anything waiting that could move the belt. A press
     * on the deck or the fan that has not gone yet still stands, unless [what]
     * says otherwise.
     */
    fun replaceBelt(what: Map<FitPro.Field, Double>?) = change { s ->
        State(what, join(s.command, s.presses)?.filterKeys { it in NOT_BELT }?.ifEmpty { null }
            ?.let { it - what.orEmpty().keys }?.ifEmpty { null })
    }

    /** What to work on next. Presses join it, unless it is [whole], which has to go as it is. */
    fun take(whole: Map<FitPro.Field, Double>?): Map<FitPro.Field, Double>? {
        change { if (it.presses == null || (whole != null && it.command === whole)) it
                 else State(join(it.command, it.presses), null) }
        return command
    }

    /**
     * [sent] is dealt with, and [then] is what is left of it to do.
     *
     * If something newer has replaced it, that wins wherever the two disagree,
     * and a newer change of mode replaces the rest outright. If the queue has
     * been emptied meanwhile, a stop did that, and [then] goes with it.
     */
    fun settle(sent: Map<FitPro.Field, Double>?, then: Map<FitPro.Field, Double>?) = change { s ->
        val now = s.command
        when {
            now === sent -> State(then, s.presses)
            now == null || then == null || FitPro.Field.WORKOUT_MODE in now -> s
            else -> State(then + now, s.presses)
        }
    }

    /** As [settle], for when [then] has to go alone: [after] waits behind it, under any newer press. */
    fun settleWhole(sent: Map<FitPro.Field, Double>, then: Map<FitPro.Field, Double>,
                    after: Map<FitPro.Field, Double>?) = change { s ->
        if (s.command === sent) State(then, join(after, s.presses)) else s
    }

    companion object {
        private val NOT_BELT = setOf(FitPro.Field.GRADE, FitPro.Field.FAN_STATE)
        private val ORDER = listOf(FitPro.Field.WORKOUT_MODE, FitPro.Field.KPH)

        private fun join(a: Map<FitPro.Field, Double>?, b: Map<FitPro.Field, Double>?) =
            if (a == null) b else if (b == null) a else a + b

        /**
         * One setting to send now, and the rest for after it.
         *
         * The board refuses a whole frame over one field it will not take, so
         * sharing one would let an incline it dislikes cost somebody their
         * speed. The mode goes first because the belt ignores a speed until it
         * is running, then the speed.
         */
        fun split(w: Map<FitPro.Field, Double>): Pair<Map<FitPro.Field, Double>, Map<FitPro.Field, Double>?> {
            if (w.size < 2) return Pair(w, null)
            val first = ORDER.firstOrNull { it in w } ?: w.keys.first()
            return Pair(mapOf(first to w.getValue(first)), w - first)
        }
    }
}
