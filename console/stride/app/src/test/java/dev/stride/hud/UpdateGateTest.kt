package dev.stride.hud

import dev.stride.hud.UpdateGate.Why
import org.junit.Assert.assertEquals
import org.junit.Test

class UpdateGateTest {
    private val gate = UpdateGate()
    private var now = 1_000L

    /** Poll for [ms], the way the poll loop does, and answer on the last one. */
    private fun run(ms: Long, kph: Double = 0.0, beltBusy: Boolean = false,
                    deckBusy: Boolean = false, grade: (Long) -> Double = { 0.0 },
                    session: Int = Session.WELCOME): Why {
        val end = now + ms
        while (now <= end) {
            gate.saw(now, kph, beltBusy, grade(now), deckBusy)
            now += 200
        }
        return gate.why(now, session)
    }

    @Test fun `nothing heard from the board is a no`() = assertEquals(Why.BOARD, gate.why(now, Session.WELCOME))

    @Test fun `ten still seconds are enough, and five are not`() {
        assertEquals(Why.SETTLING, run(5_000))
        assertEquals(Why.CLEAR, run(6_000))
    }

    @Test fun `every screen but home is a no`() {
        run(20_000)
        for (s in listOf(Session.WARMUP, Session.ACTIVE, Session.PAUSED, Session.COOLDOWN, Session.SUMMARY))
            assertEquals(Why.WORKOUT, gate.why(now, s))
    }

    @Test fun `a moving belt starts the wait again`() {
        run(20_000)
        assertEquals(Why.BELT, run(200, kph = 1.6))
        assertEquals(Why.SETTLING, run(5_000))
        assertEquals(Why.CLEAR, run(6_000))
    }

    @Test fun `a stop still on its way is a moving belt`() {
        run(20_000)
        assertEquals(Why.BELT, run(200, beltBusy = true))
    }

    @Test fun `a board that goes quiet is a no, and its silence counts for nothing`() {
        run(20_000)
        now += 3_000
        assertEquals(Why.BOARD, gate.why(now, Session.WELCOME))
        assertEquals(Why.SETTLING, run(1_000))
    }

    @Test fun `a deck creeping slower than a poll can see is still moving`() {
        run(20_000)
        val from = now
        // 0.1% a second: 0.02% a poll.
        assertEquals(Why.SETTLING, run(15_000, grade = { (it - from) / 10_000.0 }))
    }

    @Test fun `a deck told to move is a no before it moves`() {
        run(20_000)
        assertEquals(Why.DECK, run(200, deckBusy = true))
    }

    @Test fun `a deck parked on a hill is still`() = assertEquals(Why.CLEAR, run(12_000, grade = { 6.0 }))

    @Test fun `a reading that is not a number is movement`() {
        assertEquals(Why.BELT, run(20_000, kph = Double.NaN))
        assertEquals(Why.DECK, run(20_000, grade = { Double.NaN }))
    }
}
