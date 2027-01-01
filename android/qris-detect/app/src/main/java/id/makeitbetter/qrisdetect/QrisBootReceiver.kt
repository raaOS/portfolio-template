package id.makeitbetter.qrisdetect

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class QrisBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        val pending = goAsync()
        Thread {
            try {
                QrisGuardService.startIfReady(context)
                QrisDispatcher.drain(context)
            } finally {
                pending.finish()
            }
        }.start()
    }
}
