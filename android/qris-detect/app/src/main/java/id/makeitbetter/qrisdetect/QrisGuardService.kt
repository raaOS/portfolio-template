package id.makeitbetter.qrisdetect

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

class QrisGuardService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private val pollOrders = object : Runnable {
        override fun run() {
            Thread { QrisAlerts.pollWaitingOrders(this@QrisGuardService) }.start()
            handler.postDelayed(this, 60_000)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        createChannel()
        QrisAlerts.ensureChannel(this)
        val openApp = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_qris)
            .setContentTitle(getString(R.string.guard_title))
            .setContentText(getString(R.string.guard_text))
            .setOngoing(true)
            .setContentIntent(openApp)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .build()
        startForeground(NOTIFICATION_ID, notification)
        Thread { QrisDispatcher.drain(this) }.start()
        handler.removeCallbacks(pollOrders)
        handler.post(pollOrders)
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(pollOrders)
        super.onDestroy()
    }

    private fun createChannel() {
        val manager = getSystemService(NotificationManager::class.java) ?: return
        val channel = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.guard_channel),
            NotificationManager.IMPORTANCE_LOW,
        )
        channel.description = getString(R.string.guard_text)
        manager.createNotificationChannel(channel)
    }

    companion object {
        const val CHANNEL_ID = "qris_detect_guard"
        const val NOTIFICATION_ID = 42

        fun startIfReady(context: Context) {
            val app = context.applicationContext
            if (!NotificationManagerCompat.getEnabledListenerPackages(app).contains(app.packageName)) {
                app.stopService(Intent(app, QrisGuardService::class.java))
                return
            }
            try {
                ContextCompat.startForegroundService(app, Intent(app, QrisGuardService::class.java))
            } catch (_: Exception) {
                // Android menolak start dari latar. Pembaca notifikasi tetap jalan.
            }
        }
    }
}
