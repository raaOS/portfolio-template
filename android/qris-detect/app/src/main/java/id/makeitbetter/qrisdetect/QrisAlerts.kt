package id.makeitbetter.qrisdetect

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

object QrisAlerts {
    const val CHANNEL_ID = "qris_detect_alerts"
    private const val KEY_SEEN = "seen_waiting_ids"
    private const val KEY_SEEDED = "seen_waiting_seeded"

    fun ensureChannel(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        val channel = NotificationChannel(
            CHANNEL_ID,
            context.getString(R.string.alert_channel),
            NotificationManager.IMPORTANCE_HIGH,
        )
        channel.description = context.getString(R.string.alert_channel_detail)
        manager.createNotificationChannel(channel)
    }

    fun notifyDetect(context: Context, result: WebhookResult) {
        if (!result.ok) return
        val code = result.resultCode()
        if (code !in setOf("matched", "unmatched", "ambiguous", "late")) return
        val amount = result.amountValue()?.let { WebhookResult.formatRupiah(it) }.orEmpty()
        val orderId = result.orderId()
        val title = WebhookResult.resultLabel(code)
        val body = listOf(amount, orderId, "Cek mutasi dulu. Deteksi ini bukan aktivasi.")
            .filter { it.isNotBlank() }
            .joinToString(" · ")
        notify(context, ("detect-$code-$orderId-$amount").hashCode(), title, body)
    }

    fun pollWaitingOrders(context: Context) {
        if (!OwnerSession.isLoggedIn(context)) return
        val origin = OwnerApi.originFromWebhook(
            context.getSharedPreferences(QrisDetectStore.PREFS, Context.MODE_PRIVATE)
                .getString(QrisDetectStore.KEY_URL, "")
                .orEmpty()
                .ifBlank { "https://makeitbetter.my.id/api/billing/qris-detect" },
        )
        val result = OwnerApi.listOrders(context, origin, "waiting_verification")
        if (!result.ok) return
        val ids = result.orders.map { it.id }.toSet()
        val prefs = OwnerSession.prefs(context)
        val seeded = prefs.getBoolean(KEY_SEEDED, false)
        val previous = prefs.getString(KEY_SEEN, "").orEmpty()
            .split(',')
            .map { it.trim() }
            .filter { it.isNotBlank() }
            .toSet()
        prefs.edit()
            .putString(KEY_SEEN, ids.joinToString(","))
            .putBoolean(KEY_SEEDED, true)
            .apply()
        if (!seeded) return
        val fresh = result.orders.filter { it.id !in previous }
        for (order in fresh) {
            val title = if (order.isTest) "Order tes menunggu dicek" else "Order menunggu verifikasi"
            val body = "${order.id} · ${WebhookResult.formatRupiah(order.amount)} · ${order.buyerName}. Cek mutasi dulu."
            notify(context, order.id.hashCode(), title, body)
        }
    }

    private fun notify(context: Context, id: Int, title: String, body: String) {
        ensureChannel(context)
        val openApp = PendingIntent.getActivity(
            context,
            id,
            Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_qris)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setContentIntent(openApp)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build()
        try {
            NotificationManagerCompat.from(context).notify(id, notification)
        } catch (_: SecurityException) {
            // Izin POST_NOTIFICATIONS belum diberikan.
        }
    }
}
