package id.makeitbetter.qrisdetect

import android.content.ComponentName
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject
import java.time.Instant
import java.util.concurrent.Executors

class QrisNotificationListener : NotificationListenerService() {
    private val executor = Executors.newSingleThreadExecutor()

    override fun onListenerConnected() {
        QrisGuardService.startIfReady(this)
        executor.execute { QrisDispatcher.drain(this) }
    }

    override fun onListenerDisconnected() {
        requestRebind(ComponentName(this, QrisNotificationListener::class.java))
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName != SHOPEE_PARTNER_PACKAGE) return

        val extras = sbn.notification.extras
        val title = extras.getCharSequence("android.title")?.toString().orEmpty()
        val text = extras.getCharSequence("android.text")?.toString().orEmpty()
        val bigText = extras.getCharSequence("android.bigText")?.toString().orEmpty()
        val combinedText = listOf(text, bigText).filter { it.isNotBlank() }.distinct().joinToString("\n")
        if (title.isBlank() && combinedText.isBlank()) return

        val prefs = getSharedPreferences(QrisDetectStore.PREFS, MODE_PRIVATE)
        val webhookUrl = prefs.getString(QrisDetectStore.KEY_URL, "")?.trim().orEmpty()
        val secret = prefs.getString(QrisDetectStore.KEY_SECRET, "")?.trim().orEmpty()
        val preview = listOf(title, combinedText).filter { it.isNotBlank() }.joinToString(" — ").take(160)

        if (webhookUrl.isBlank() || secret.isBlank()) {
            QrisDetectStore.writeLast(
                prefs,
                QrisDetectStore.KIND_SKIP,
                "Notifikasi Shopee ada, tetapi URL atau secret belum disimpan.\n$preview",
            )
            return
        }
        if (!webhookUrl.startsWith("https://")) {
            QrisDetectStore.writeLast(
                prefs,
                QrisDetectStore.KIND_SKIP,
                "Notifikasi Shopee ada, tetapi URL bukan https.\n$preview",
            )
            return
        }

        val payload = JSONObject()
            .put("packageName", sbn.packageName)
            .put("title", title)
            .put("text", combinedText)
            .put("postedAt", Instant.ofEpochMilli(sbn.postTime).toString())
            .toString()

        executor.execute {
            QrisDispatcher.enqueueShopee(this, payload, preview)
            QrisDispatcher.drain(this)
        }
    }

    override fun onDestroy() {
        executor.shutdown()
        super.onDestroy()
    }

    companion object {
        const val SHOPEE_PARTNER_PACKAGE = "com.shopeepay.merchant.id"
    }
}
