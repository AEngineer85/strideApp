package dev.stride.hud

/**
 * May STRIDE go down for an update right now?
 *
 * Installing an update kills this process, and on a FitPro 1 board the belt can
 * hold its speed when that happens (see SAFETY.md). So the answer is yes only
 * while there is fresh evidence, from the board, that nothing has moved for
 * [STILL_MS] and nobody has a workout open.
 *
 * It is a second line, not the first. The first is the safety key, which the
 * screen asks for and which needs no software at all.
 *
 * Fed by the poll loop, read by [Updater].
 */
class UpdateGate {

    enum class Why(val key: String) {
        CLEAR(""), WORKOUT("workout"), BOARD("board"), BELT("belt"), DECK("deck"), SETTLING("settling")
    }

    private var seenAt = NEVER
    private var beltSince = NEVER
    private var deckSince = NEVER
    private var deckAt = Double.NaN

    /**
     * One good answer from the board.
     *
     * @param beltBusy a stop is still being carried out or waiting to go
     * @param deckBusy the deck has been told to move
     */
    @Synchronized
    fun saw(now: Long, beltKph: Double, beltBusy: Boolean, grade: Double, deckBusy: Boolean) {
        // A gap proves nothing about what happened during it.
        if (seenAt == NEVER || now - seenAt > FRESH_MS) { beltSince = NEVER; deckSince = NEVER }
        seenAt = now

        // Written so that a reading that isn't a number counts as moving.
        val beltStill = !beltBusy && beltKph < STOPPED_KPH
        if (!beltStill) beltSince = NEVER else if (beltSince == NEVER) beltSince = now

        // Against where it was when it last counted as still, not against the
        // last poll: a slow deck moves too little in 200 ms to notice.
        val deckStill = !deckBusy && Math.abs(grade - deckAt) < DECK_MOVED
        if (!deckStill) { deckSince = if (deckBusy || grade.isNaN()) NEVER else now; deckAt = grade }
        else if (deckSince == NEVER) deckSince = now
    }

    @Synchronized
    fun why(now: Long, session: Int): Why = when {
        session != Session.WELCOME -> Why.WORKOUT
        seenAt == NEVER || now - seenAt > FRESH_MS -> Why.BOARD
        beltSince == NEVER -> Why.BELT
        deckSince == NEVER -> Why.DECK
        now - beltSince < STILL_MS || now - deckSince < STILL_MS -> Why.SETTLING
        else -> Why.CLEAR
    }

    companion object {
        const val STILL_MS = 10_000L
        const val FRESH_MS = 2_000L
        const val STOPPED_KPH = 0.3
        const val DECK_MOVED = 0.3
        private const val NEVER = -1L
    }
}
