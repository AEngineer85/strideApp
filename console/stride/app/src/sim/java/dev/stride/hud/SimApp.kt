package dev.stride.hud

import android.app.Activity
import android.app.Application
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

/**
 * The parts of a treadmill that are not on its screen: the safety key, the
 * grips and the console's own buttons.
 *
 * They sit in a yellow strip above the app, never over it, and the strip is
 * always there so nobody mistakes this for the real thing.
 */
class SimApp : Application(), Application.ActivityLifecycleCallbacks {

    override fun onCreate() {
        super.onCreate()
        registerActivityLifecycleCallbacks(this)
        SimStateServer.start()
    }

    override fun onActivityStarted(activity: Activity) {
        if (activity !is MainActivity || activity.findViewById<View>(STRIP) != null) return
        val height = (STRIP_DP * activity.resources.displayMetrics.density).toInt()
        val app = activity.findViewById<ViewGroup>(android.R.id.content).getChildAt(0)
        app.layoutParams = (app.layoutParams as FrameLayout.LayoutParams).apply { topMargin = height }
        activity.addContentView(strip(activity), FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, height, Gravity.TOP))
    }

    private fun strip(activity: Activity): View {
        val board = FitProConnection.board
        val row = LinearLayout(activity).apply {
            id = STRIP
            orientation = LinearLayout.HORIZONTAL
            setBackgroundColor(YELLOW)
        }
        val cell = { LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f) }
        row.addView(TextView(activity).apply {
            text = "SIMULATOR"
            gravity = Gravity.CENTER
            setTypeface(typeface, Typeface.BOLD)
            setTextColor(YELLOW)
            setBackgroundColor(Color.BLACK)
        }, cell())
        fun button(label: () -> String, press: () -> Unit) = row.addView(Button(activity).apply {
            text = label()
            isAllCaps = false
            setPadding(0, 0, 0, 0)
            setTextColor(Color.BLACK)
            setBackgroundColor(Color.TRANSPARENT)
            setOnClickListener { press(); text = label() }
        }, cell())

        button({ if (board.keyOut) "Put safety key in" else "Pull safety key" }) { board.keyOut = !board.keyOut }
        button({ "Console STOP" }) { board.pressStop() }
        button({ "Console speed \u2212" }) { board.pressSpeed(-0.5) }
        button({ "Console speed +" }) { board.pressSpeed(0.5) }
        button({ if (board.gripped) "Let go of grips" else "Hold grips" }) { board.gripped = !board.gripped }
        return row
    }

    override fun onActivityCreated(activity: Activity, state: Bundle?) {}
    override fun onActivityResumed(activity: Activity) {}
    override fun onActivityPaused(activity: Activity) {}
    override fun onActivityStopped(activity: Activity) {}
    override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) {}
    override fun onActivityDestroyed(activity: Activity) {}

    private companion object {
        const val STRIP = 0x51D
        const val STRIP_DP = 36
        val YELLOW = Color.rgb(255, 200, 60)
    }
}
