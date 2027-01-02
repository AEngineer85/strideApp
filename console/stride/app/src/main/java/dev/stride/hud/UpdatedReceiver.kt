package dev.stride.hud

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log

/**
 * Bring STRIDE back after it has updated itself.
 *
 * Android stops an app to replace it and does not start it again, which would
 * leave somebody standing beside a treadmill looking at a launcher. Only for an
 * update STRIDE asked for: an `adb install` starts it, or doesn't, by itself.
 *
 * On Android 10 and up this needs "display over other apps", like
 * [BootReceiver]. Without it, the icon is one tap away.
 */
class UpdatedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_MY_PACKAGE_REPLACED) return
        val to = context.getSharedPreferences(Updater.PREFS, Context.MODE_PRIVATE)
            .getInt(Updater.UPDATED_TO, 0)
        if (to != BuildConfig.VERSION_CODE) return
        Log.i("Stride", "update: now on ${BuildConfig.VERSION_NAME} — starting the console")
        try {
            context.startActivity(Intent(context, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) {
            Log.e("Stride", "update: could not start the console", e)
        }
    }
}
