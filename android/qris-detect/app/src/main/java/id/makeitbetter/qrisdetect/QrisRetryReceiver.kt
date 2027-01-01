package id.makeitbetter.qrisdetect

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class QrisRetryReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != ACTION_RETRY) return
        val pending = goAsync()
        Thread {
            try {
                QrisDispatcher.drain(context)
            } finally {
                pending.finish()
            }
        }.start()
    }

    companion object {
        const val ACTION_RETRY = "id.makeitbetter.qrisdetect.RETRY_OUTBOX"
    }
}
