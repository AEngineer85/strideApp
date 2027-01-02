package dev.stride.hud

/**
 * A pretend FitPro 1 motor board.
 *
 * It answers the same frames the real one does, so everything above the USB
 * cable is the real app. What it copies is what protocol/FITPRO_PROTOCOL.md and
 * treadmills/nordictrack-c1750-gen6.md record about a C 1750:
 *
 *  - a speed written while the board is idle is accepted and ignored;
 *  - ActualKph reads 0 at every speed, and Distance counts whole metres;
 *  - the safety key stops the belt and reports mode 8.
 *
 * How fast the belt and deck respond comes from timings published for other
 * 1750s, see below. The calories and the heart rate are made up. Passing here
 * says nothing about how a real belt behaves.
 */
class SimBoard(private val now: () -> Long) {

    companion object {
        const val MIN_KPH = 1.6
        const val MAX_KPH = 20.0
        const val MIN_GRADE = -3.0
        const val MAX_GRADE = 12.0

        /*
         * Response rates, per second. Reviewers' timings of 1750s, none of them
         * confirmed to be the 2019 NTL14119, spread evenly over the change
         * because nobody published a curve. Replace them with stopwatch times
         * from the real machine when there are some.
         */
        /** 1 to 12 mph in about 15 s (treadmillreviewguru.com); 15 to 20 s from
         *  lowest to highest (barbend.com). One other review is slower: 2 to
         *  8 mph in about 14 s (bigguytreadmillreview.com). */
        const val BELT_UP = 1.2
        /** Not measured anywhere. MainActivity.BELT_DOWN_KPH_PER_SEC's figure. */
        const val BELT_DOWN = 2.5
        /** 6 mph to a standstill in 3.4 s after pulling the key
         *  (garagegymreviews.com). Using it for PAUSE too is an assumption. */
        const val BELT_STOP = 2.8
        /** Highest incline down to level in about 15 s (barbend.com), taken as
         *  12 to 0 %. Using it going up too is an assumption. */
        const val DECK = 0.8

        // Made up.
        private const val PULSE_RATE = 1.5

        private const val MAX_STEP_SEC = 0.1
        /** After a gap this long, the computer slept. Do not invent the distance. */
        private const val MAX_GAP_MS = 5_000L
    }

    private var mode = FitPro.Mode.IDLE
    private var setKph = 0.0
    private var beltKph = 0.0
    private var setGrade = 0.0
    private var grade = 0.0
    private var metres = 0.0
    private var seconds = 0.0
    private var kcal = 0.0
    private var fan = 0.0
    private var lockout = 0.0
    private var pulse = 0.0
    private var lastMs = now()
    /** Frames answered. It stands still when the app stops talking to the board. */
    private var seq = 0L

    /** The safety key. Out stops the belt; back in leaves the board paused. */
    var keyOut = false
        @Synchronized get
        @Synchronized set(out) {
            advance()
            if (out == field) return
            field = out
            setKph = 0.0
            mode = if (out) FitPro.Mode.DMK else FitPro.Mode.PAUSE
        }

    /** Hands on the contact grips, which is the only pulse a board reports. */
    var gripped = false
        @Synchronized get
        @Synchronized set(on) { advance(); field = on; if (on && pulse == 0.0) pulse = 75.0 }

    /** What the belt is really doing. For the panel and the tests, not the app. */
    val actualKph: Double @Synchronized get() { advance(); return beltKph }
    val actualGrade: Double @Synchronized get() { advance(); return grade }

    /** The console's own STOP button, which the board obeys without the app. */
    @Synchronized fun pressStop() {
        advance()
        if (driven()) { mode = FitPro.Mode.PAUSE; setKph = 0.0 }
    }

    /** The console's own speed buttons. They do nothing on a stopped belt. */
    @Synchronized fun pressSpeed(delta: Double) {
        advance()
        if (driven() && setKph > 0.0) setKph = (setKph + delta).coerceIn(MIN_KPH, MAX_KPH)
    }

    @Synchronized fun exchange(frame: ByteArray): ByteArray? {
        advance()
        seq++
        if (!FitPro.isValid(frame)) return null
        val dev = frame[0]
        val cmd = frame[2].toInt() and 0xFF
        if (dev != FitPro.Dev.TREADMILL && dev != FitPro.Dev.MAIN)
            return reply(dev, cmd, FitPro.Status.DEV_NOT_SUPPORTED)
        return when (cmd) {
            FitPro.Cmd.READ_WRITE_DATA -> readWrite(frame)
            // Software version 75 and below has no security to unlock.
            FitPro.Cmd.DEVICE_INFO -> reply(dev, cmd, FitPro.Status.DONE, byteArrayOf(75, 0, 0, 0, 0, 0))
            else -> reply(dev, cmd, FitPro.Status.CMD_NOT_SUPPORTED)
        }
    }

    /** What the board is doing, for a viewer to draw. See [SimStateServer]. */
    @Synchronized fun stateJson(connected: Boolean): String {
        advance()
        val word = when {
            !connected -> "off"
            driven() -> "running"
            mode == FitPro.Mode.PAUSE || mode == FitPro.Mode.DMK -> "paused"
            else -> "idle"
        }
        // Locale.US: a comma for a decimal mark is not JSON.
        fun n(v: Double) = String.format(java.util.Locale.US, "%.2f", v)
        return "{\"v\":1,\"simulated\":true,\"seq\":$seq" +
            ",\"beltKph\":${n(beltKph)},\"targetKph\":${n(setKph)}" +
            ",\"inclinePct\":${n(grade)},\"targetInclinePct\":${n(setGrade)}" +
            ",\"mode\":\"$word\",\"safetyKey\":${!keyOut}" +
            ",\"minKph\":${n(MIN_KPH)},\"maxKph\":${n(MAX_KPH)}" +
            ",\"minInclinePct\":${n(MIN_GRADE)},\"maxInclinePct\":${n(MAX_GRADE)}}"
    }

    private fun driven() = drives(mode)

    private fun drives(m: Int) = m == FitPro.Mode.RUNNING || m == FitPro.Mode.WARM_UP ||
        m == FitPro.Mode.COOL_DOWN || m == FitPro.Mode.RESUME

    private fun readWrite(frame: ByteArray): ByteArray {
        val dev = frame[0]
        val cmd = FitPro.Cmd.READ_WRITE_DATA
        val end = (frame[1].toInt() and 0xFF) - 1
        var at = 3

        fun section(): List<FitPro.Field>? {
            if (at >= end) return null
            val n = frame[at++].toInt() and 0xFF
            if (at + n > end) return null
            val ids = (0 until n * 8).filter { (frame[at + it / 8].toInt() shr (it % 8)) and 1 == 1 }
            at += n
            val fields = ids.map { id -> FitPro.Field.values().firstOrNull { it.id == id } }
            return if (null in fields) null else fields.filterNotNull()
        }

        val writes = LinkedHashMap<FitPro.Field, Double>()
        for (f in section() ?: return reply(dev, cmd, FitPro.Status.FAILED)) {
            if (at + f.size > end) return reply(dev, cmd, FitPro.Status.FAILED)
            writes[f] = f.decode(frame, at)
            at += f.size
        }
        val reads = section() ?: return reply(dev, cmd, FitPro.Status.FAILED)

        // One bad field refuses the whole frame, and nothing in it is applied.
        if (writes.any { (f, v) -> !accepts(f, v) }) return reply(dev, cmd, FitPro.Status.FAILED)
        // The mode first: it is what lets a speed beside it count.
        writes[FitPro.Field.WORKOUT_MODE]?.let {
            // With the key out the mode stays "key out", whatever is asked.
            if (!keyOut) mode = it.toInt()
            if (!driven()) setKph = 0.0
        }
        for ((f, v) in writes) when (f) {
            FitPro.Field.KPH -> if (driven()) setKph = v
            FitPro.Field.GRADE -> setGrade = v
            FitPro.Field.FAN_STATE, FitPro.Field.FAN_SPEED -> fan = v
            FitPro.Field.IDLE_MODE_LOCKOUT -> lockout = v
            else -> {}
        }

        var data = ByteArray(0)
        for (f in reads) data += f.encode(read(f))
        return reply(dev, cmd, FitPro.Status.DONE, data)
    }

    private fun accepts(f: FitPro.Field, v: Double): Boolean = when (f) {
        FitPro.Field.KPH -> v == 0.0 || v in (MIN_KPH - 0.01)..(MAX_KPH + 0.01)
        FitPro.Field.GRADE -> v in (MIN_GRADE - 0.01)..(MAX_GRADE + 0.01)
        // No start without the key. A stop is never refused.
        FitPro.Field.WORKOUT_MODE -> !(keyOut && drives(v.toInt())) && v.toInt() in setOf(
            FitPro.Mode.IDLE, FitPro.Mode.RUNNING, FitPro.Mode.PAUSE, FitPro.Mode.RESULTS,
            FitPro.Mode.WARM_UP, FitPro.Mode.COOL_DOWN, FitPro.Mode.RESUME)
        else -> f.writable
    }

    private fun read(f: FitPro.Field): Double = when (f) {
        FitPro.Field.KPH -> setKph
        FitPro.Field.GRADE -> setGrade
        FitPro.Field.ACTUAL_KPH -> 0.0
        FitPro.Field.ACTUAL_INCLINE -> grade
        FitPro.Field.WORKOUT_MODE -> mode.toDouble()
        FitPro.Field.DISTANCE, FitPro.Field.ACTUAL_DISTANCE -> Math.floor(metres)
        FitPro.Field.CURRENT_TIME -> Math.floor(seconds)
        FitPro.Field.CALORIES -> kcal
        FitPro.Field.PULSE -> if (gripped) Math.floor(pulse) else 0.0
        FitPro.Field.FAN_STATE, FitPro.Field.FAN_SPEED -> fan
        FitPro.Field.IDLE_MODE_LOCKOUT -> lockout
        FitPro.Field.MIN_KPH -> MIN_KPH
        FitPro.Field.MAX_KPH -> MAX_KPH
        FitPro.Field.MIN_GRADE -> MIN_GRADE
        FitPro.Field.MAX_GRADE -> MAX_GRADE
        FitPro.Field.RPM, FitPro.Field.IDLE_TIMEOUT, FitPro.Field.SLEEP_TIMER_STATE -> 0.0
    }

    private fun reply(dev: Byte, cmd: Int, status: Int, data: ByteArray = ByteArray(0)): ByteArray =
        FitPro.command(dev, cmd, byteArrayOf(status.toByte()) + data)

    /** Bring the belt, deck and counters up to the present. */
    private fun advance() {
        val t = now()
        var left = if (t - lastMs > MAX_GAP_MS) 0.0 else (t - lastMs) / 1000.0
        lastMs = t
        while (left > 0.0) {
            val dt = minOf(left, MAX_STEP_SEC)
            left -= dt
            val goal = if (driven()) setKph else 0.0
            val down = if (goal == 0.0) BELT_STOP else BELT_DOWN
            beltKph += (goal - beltKph).coerceIn(-down * dt, BELT_UP * dt)
            grade += (setGrade - grade).coerceIn(-DECK * dt, DECK * dt)
            val m = beltKph / 3.6 * dt
            metres += m
            if (beltKph > 0.0) seconds += dt
            kcal += m * (0.075 + 0.004 * maxOf(grade, 0.0))
            val beat = 75.0 + beltKph * 7.0 + maxOf(grade, 0.0) * 3.0
            if (pulse > 0.0) pulse += (minOf(beat, 190.0) - pulse).coerceIn(-PULSE_RATE * dt, PULSE_RATE * dt)
        }
    }
}
