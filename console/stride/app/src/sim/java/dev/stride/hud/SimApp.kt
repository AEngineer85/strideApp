package dev.stride.hud

import android.app.Activity
import android.app.Application
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout

/**
 * The parts of a treadmill that are not on its screen: the safety key, the
 * grips and the console's own buttons.
 *
 * They sit behind a SIMULATOR tab at the left edge, over the app. It stays in view so
 * nobody mistakes this for the real thing.
 */
class SimApp : Application(), Application.ActivityLifecycleCallbacks {

    override fun onCreate() {
        super.onCreate()
        registerActivityLifecycleCallbacks(this)
        SimStateServer.start()
    }

    override fun onActivityStarted(activity: Activity) {
        if (activity !is MainActivity || activity.findViewById<View>(PANEL) != null) return
        activity.addContentView(panel(activity), FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.START or Gravity.CENTER_VERTICAL))
    }

    private fun panel(activity: Activity): View {
        val board = FitProConnection.board
        val drawer = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
        }
        fun button(label: () -> String, press: () -> Unit) = Button(activity).apply {
            text = label()
            isAllCaps = false
            setTextColor(Color.BLACK)
            setBackgroundColor(Color.rgb(255, 200, 60))
            setOnClickListener { press(); text = label() }
        }
        drawer.addView(button({ if (board.keyOut) "Put safety key in" else "Pull safety key" }) {
            board.keyOut = !board.keyOut
        })
        drawer.addView(button({ "Console STOP" }) { board.pressStop() })
        drawer.addView(button({ "Console speed +" }) { board.pressSpeed(0.5) })
        drawer.addView(button({ "Console speed \u2212" }) { board.pressSpeed(-0.5) })
        drawer.addView(button({ if (board.gripped) "Let go of grips" else "Hold heart-rate grips" }) {
            board.gripped = !board.gripped
        })

        return LinearLayout(activity).apply {
            id = PANEL
            orientation = LinearLayout.VERTICAL
            alpha = 0.9f
            addView(button({ "SIMULATOR" }) {
                drawer.visibility = if (drawer.visibility == View.GONE) View.VISIBLE else View.GONE
            }, LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            addView(drawer)
        }
    }

    override fun onActivityCreated(activity: Activity, state: Bundle?) {}
    override fun onActivityResumed(activity: Activity) {}
    override fun onActivityPaused(activity: Activity) {}
    override fun onActivityStopped(activity: Activity) {}
    override fun onActivitySaveInstanceState(activity: Activity, state: Bundle) {}
    override fun onActivityDestroyed(activity: Activity) {}

    private companion object {
        const val PANEL = 0x51D
    }
}
