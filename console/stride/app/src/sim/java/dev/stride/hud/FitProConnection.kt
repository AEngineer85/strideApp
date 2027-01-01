package dev.stride.hud

import android.app.PendingIntent
import android.content.Context
import android.os.Parcel
import android.os.Parcelable
import android.os.SystemClock

/** Stands in for the USB device. Parcelable only because the real one is. */
class BoardDevice(val deviceName: String) : Parcelable {
    override fun describeContents() = 0
    override fun writeToParcel(dest: Parcel, flags: Int) = dest.writeString(deviceName)

    companion object {
        @JvmField val CREATOR = object : Parcelable.Creator<BoardDevice> {
            override fun createFromParcel(p: Parcel) = BoardDevice(p.readString() ?: "")
            override fun newArray(size: Int) = arrayOfNulls<BoardDevice>(size)
        }
    }
}

/**
 * The simulator's side of the class in src/usb, with the same members.
 *
 * Frames go to [SimBoard] in this process. There is deliberately no USB call in
 * this file: this build must have no way to reach a motor.
 */
@Suppress("UNUSED_PARAMETER")
class FitProConnection(context: Context) {

    companion object {
        const val TAG = "Stride"
        const val VID = 0x213c

        /** One board for the life of the app, as a real one outlives a screen. */
        val board = SimBoard { SystemClock.elapsedRealtime() }
        /** Whether the app has the board open. Static, so a viewer can see it. */
        @Volatile var connected = false
            private set
        private val device = BoardDevice("simulator")
    }

    val isOpen: Boolean get() = connected

    /** Always FitPro 1. A pretend Gen 7 board would need its own simulator. */
    val isFitPro2: Boolean get() = false

    fun findDevice(): BoardDevice? = device
    fun hasPermission(device: BoardDevice): Boolean = true
    fun requestPermission(device: BoardDevice, reply: PendingIntent) {}

    fun open(device: BoardDevice): String? { connected = true; return null }
    fun close() { connected = false }

    fun exchange(frame: ByteArray): ByteArray? = if (isOpen) board.exchange(frame) else null

    fun send(frame: ByteArray): Boolean = false
    fun receive(timeoutMs: Int): ByteArray? = null
}
