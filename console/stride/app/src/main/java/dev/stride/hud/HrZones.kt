package dev.stride.hud

/**
 * Five heart-rate zones, held as the five heart rates they start at.
 *
 * Each zone runs up to the beat before the next one starts and the last has no
 * top, so a list of starts cannot describe a gap or an overlap. Below the first
 * start is zone 0. An empty list means this person has no zones, which is an
 * ordinary answer everywhere these are used.
 *
 * Display and coaching words only. Nothing here reaches the belt.
 */
object HrZones {
    const val COUNT = 5

    /** How the person said where their zones are. See Settings.Person. */
    const val FROM_AGE = "age"
    const val FROM_MAX = "max"
    const val OWN = "own"

    /** Limits on what the settings screen may store. A start outside these is
     *  a slip of the finger, not a heart. */
    const val LOWEST = 50
    const val HIGHEST = 217
    const val NARROWEST = 3
    val MAX_RANGE = 120..220

    /** The usual split of a maximum: 50, 60, 70, 80 and 90%, rounded up so a
     *  reading is in a zone exactly when its share of maximum is. */
    fun fromMax(max: Int): List<Int> =
        if (max <= 0) emptyList() else listOf(50, 60, 70, 80, 90).map { (max * it + 99) / 100 }

    /** [starts] if they can be used as they are, or null. Never repaired: a
     *  guess at what somebody meant would be shown to them as their own. */
    fun valid(starts: List<Int>): List<Int>? = starts.takeIf {
        it.size == COUNT && it.first() >= LOWEST && it.last() <= HIGHEST &&
            it.zipWithNext().all { (a, b) -> b - a >= NARROWEST }
    }

    /** 1-5, or 0 for below zone 1. Meaningless without zones, so ask first. */
    fun zoneOf(bpm: Int, starts: List<Int>): Int = starts.count { bpm >= it }

    /**
     * Effort on the scale the coach's thresholds are written in, where the
     * zones start at 0.5, 0.6, 0.7, 0.8 and 0.9. Zero when it cannot be known.
     *
     * For zones split from [hrMax] that is simply the share of maximum. For
     * somebody's own limits it is how far through their own zone they are, so
     * "high in zone 4" means their zone 4.
     */
    fun effort(bpm: Int, hrMax: Int, starts: List<Int>): Double {
        if (bpm <= 0) return 0.0
        if (starts.size != COUNT || starts == fromMax(hrMax)) {
            return if (hrMax > 0) bpm.toDouble() / hrMax else 0.0
        }
        val z = zoneOf(bpm, starts)
        if (z == 0) return 0.5 * bpm / starts[0]
        // The top zone has no end of its own; it is taken to be as wide as the
        // one below it.
        val from = starts[z - 1]
        val width = if (z < COUNT) starts[z] - from else from - starts[z - 2]
        return 0.4 + 0.1 * z + 0.1 * (bpm - from) / width
    }
}
