package id.makeitbetter.qrisdetect

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.os.SystemClock
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant

data class QueueItem(
    val id: String,
    val payload: String,
    val preview: String,
    val enqueuedAt: String,
    val attempts: Int,
)

object QrisDispatcher {
    private val lock = Any()
    @Volatile private var draining = false
    @Volatile private var drainQueued = false

    fun queueSize(context: Context): Int = loadQueue(prefs(context)).size

    fun enqueueShopee(context: Context, payload: String, preview: String) {
        val prefs = prefs(context)
        synchronized(lock) {
            val queue = loadQueue(prefs).toMutableList()
            val id = QrisDetectStore.payloadId(payload)
            if (queue.any { it.id == id }) return
            if (queue.size >= 30) {
                val dropped = queue.removeAt(0)
                QrisDetectStore.writeLast(
                    prefs,
                    QrisDetectStore.KIND_SKIP,
                    "Antrean penuh. Kiriman lama dibuang.\n${dropped.preview}",
                )
            }
            queue.add(
                QueueItem(
                    id = id,
                    payload = payload,
                    preview = preview,
                    enqueuedAt = Instant.now().toString(),
                    attempts = 0,
                ),
            )
            saveQueue(prefs, queue)
        }
    }

    fun drain(context: Context) {
        val app = context.applicationContext
        synchronized(lock) {
            if (draining) {
                drainQueued = true
                return
            }
            draining = true
        }
        try {
            do {
                drainQueued = false
                val stoppedForRetry = drainOnce(app)
                if (stoppedForRetry) break
            } while (drainQueued)
        } finally {
            draining = false
        }
    }

    private fun drainOnce(context: Context): Boolean {
        val prefs = prefs(context)
        val url = prefs.getString(QrisDetectStore.KEY_URL, "")?.trim().orEmpty()
        val secret = prefs.getString(QrisDetectStore.KEY_SECRET, "")?.trim().orEmpty()
        if (url.isBlank() || secret.isBlank() || !url.startsWith("https://")) return false

        while (true) {
            val item = synchronized(lock) { loadQueue(prefs).firstOrNull() } ?: return false
            val result = QrisDetectStore.postJson(url, secret, item.payload)
            if (result.ok || !shouldRetry(result)) {
                synchronized(lock) {
                    saveQueue(prefs, loadQueue(prefs).filter { it.id != item.id })
                }
                QrisDetectStore.writeLast(
                    prefs,
                    QrisDetectStore.KIND_SHOPEE,
                    "${item.preview}\n${result.summary()}",
                )
                QrisAlerts.notifyDetect(context, result)
            } else {
                val attempts = item.attempts + 1
                synchronized(lock) {
                    saveQueue(
                        prefs,
                        loadQueue(prefs).map { queued ->
                            if (queued.id == item.id) queued.copy(attempts = attempts) else queued
                        },
                    )
                }
                QrisDetectStore.writeLast(
                    prefs,
                    QrisDetectStore.KIND_SHOPEE,
                    "${item.preview}\n${result.summary()}\nMenunggu kirim ulang. Percobaan $attempts.",
                    recordHistory = false,
                )
                scheduleRetry(context, attempts)
                return true
            }
        }
    }

    fun shouldRetry(result: WebhookResult): Boolean {
        if (result.error != null || result.httpCode == 0) return true
        return result.httpCode == 408 || result.httpCode == 429 || result.httpCode >= 500
    }

    private fun scheduleRetry(context: Context, attempts: Int) {
        val delayMs = when {
            attempts <= 1 -> 5_000L
            attempts == 2 -> 20_000L
            attempts == 3 -> 60_000L
            else -> 5 * 60_000L
        }
        val alarm = context.getSystemService(AlarmManager::class.java) ?: return
        val intent = Intent(context, QrisRetryReceiver::class.java).setAction(QrisRetryReceiver.ACTION_RETRY)
        val pending = PendingIntent.getBroadcast(
            context,
            71,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        alarm.setAndAllowWhileIdle(
            AlarmManager.ELAPSED_REALTIME_WAKEUP,
            SystemClock.elapsedRealtime() + delayMs,
            pending,
        )
    }

    private fun prefs(context: Context): SharedPreferences {
        return context.getSharedPreferences(QrisDetectStore.PREFS, Context.MODE_PRIVATE)
    }

    private fun loadQueue(prefs: SharedPreferences): List<QueueItem> {
        val raw = prefs.getString(QrisDetectStore.KEY_QUEUE, "") ?: ""
        if (raw.isBlank()) return emptyList()
        return try {
            val array = JSONArray(raw)
            buildList {
                for (index in 0 until array.length()) {
                    val obj = array.optJSONObject(index) ?: continue
                    val id = obj.optString("id")
                    val payload = obj.optString("payload")
                    val preview = obj.optString("preview")
                    val enqueuedAt = obj.optString("enqueuedAt")
                    if (id.isNotBlank() && payload.isNotBlank()) {
                        add(
                            QueueItem(
                                id = id,
                                payload = payload,
                                preview = preview,
                                enqueuedAt = enqueuedAt,
                                attempts = obj.optInt("attempts", 0),
                            ),
                        )
                    }
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun saveQueue(prefs: SharedPreferences, items: List<QueueItem>) {
        val array = JSONArray()
        for (item in items) {
            array.put(
                JSONObject()
                    .put("id", item.id)
                    .put("payload", item.payload)
                    .put("preview", item.preview)
                    .put("enqueuedAt", item.enqueuedAt)
                    .put("attempts", item.attempts),
            )
        }
        prefs.edit().putString(QrisDetectStore.KEY_QUEUE, array.toString()).commit()
    }
}
