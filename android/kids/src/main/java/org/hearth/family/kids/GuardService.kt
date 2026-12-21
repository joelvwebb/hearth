package org.hearth.family.kids

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.IBinder
import android.os.Looper

/** Runs while the phone is on: once a minute it enforces time limits, every five it syncs with the family's server. */
class GuardService : Service() {
    private val h = Handler(Looper.getMainLooper())
    private var n = 0
    private val tick = object : Runnable {
        override fun run() {
            val app = applicationContext
            Thread {
                try { Guard.enforce(app); if (n % 5 == 0) Guard.sync(app) } catch (_: Throwable) {}
                n++
            }.start()
            h.postDelayed(this, 60_000L)
        }
    }

    override fun onStartCommand(i: Intent?, f: Int, id: Int): Int {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("guard", "Hearth Kids", NotificationManager.IMPORTANCE_MIN))
        startForeground(1, Notification.Builder(this, "guard").setSmallIcon(android.R.drawable.ic_lock_idle_lock).setContentTitle("Hearth Kids is on").build())
        h.removeCallbacks(tick); h.post(tick)
        return START_STICKY
    }

    override fun onDestroy() { h.removeCallbacks(tick); super.onDestroy() }
    override fun onBind(i: Intent?): IBinder? = null

    companion object {
        fun start(ctx: Context) { try { ctx.startForegroundService(Intent(ctx, GuardService::class.java)) } catch (_: Throwable) {} }
    }
}
