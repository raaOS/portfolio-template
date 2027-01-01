package id.makeitbetter.qrisdetect

import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.text.NumberFormat
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

data class WebhookResult(
    val httpCode: Int,
    val body: String,
    val error: String? = null,
) {
    val ok: Boolean get() = error == null && httpCode in 200..299

    fun resultCode(): String = parseField("result")

    fun orderId(): String = parseField("orderId")

    fun amountValue(): Int? = parseAmount()

    fun summary(): String {
        if (error != null) return error
        val result = parseField("result")
        val message = parseField("message")
        val errorField = parseField("error")
        val orderId = parseField("orderId")
        val amount = parseAmount()
        val parts = mutableListOf("HTTP $httpCode")
        val label = resultLabel(result)
        if (label.isNotBlank()) parts.add(label)
        if (amount != null) parts.add(formatRupiah(amount))
        if (orderId.isNotBlank()) parts.add(orderId)
        if (label.isBlank() && message.isNotBlank()) parts.add(message)
        if (errorField.isNotBlank()) parts.add(errorField)
        if (parts.isEmpty()) parts.add("HTTP $httpCode")
        return parts.joinToString(" · ")
    }

    companion object {
        fun resultLabel(code: String): String {
            return when (code) {
                "matched" -> "Cocok ke satu order"
                "unmatched" -> "Tidak ada order yang cocok"
                "ambiguous" -> "Nominal bentrok, jangan tebak order"
                "late" -> "Order sudah kedaluwarsa"
                "duplicate" -> "Notifikasi ini sudah diproses"
                "unparsed" -> "Nominal tidak terbaca"
                "ignored_package" -> "Tes diterima, order tidak diubah"
                else -> code
            }
        }

        fun formatRupiah(amount: Int): String {
            return "Rp ${NumberFormat.getIntegerInstance(Locale("id", "ID")).format(amount)}"
        }
    }

    private fun parseField(key: String): String {
        return try {
            val json = JSONObject(body)
            if (!json.has(key) || json.isNull(key)) return ""
            val value = json.optString(key, "").trim()
            if (value.equals("null", ignoreCase = true)) "" else value
        } catch (_: Exception) {
            ""
        }
    }

    private fun parseAmount(): Int? {
        return try {
            val json = JSONObject(body)
            if (!json.has("amount") || json.isNull("amount")) null
            else json.optInt("amount").takeIf { json.opt("amount") is Number }
        } catch (_: Exception) {
            null
        }
    }
}

data class HistoryItem(
    val at: String,
    val kind: String,
    val detail: String,
)

data class HistoryView(
    val at: String,
    val kind: String,
    val amount: Int?,
    val result: String,
    val orderId: String,
    val preview: String,
)

object QrisDetectStore {
    const val PREFS = "qris_detect"
    const val KEY_URL = "webhook_url"
    const val KEY_SECRET = "webhook_secret"
    const val KEY_SAVED_AT = "saved_at"
    const val KEY_LAST_AT = "last_at"
    const val KEY_LAST_KIND = "last_kind"
    const val KEY_LAST_DETAIL = "last_detail"
    const val KEY_HISTORY = "history"
    const val KEY_QUEUE = "outbox"
    const val KIND_TEST = "tes"
    const val KIND_SHOPEE = "shopee"
    const val KIND_SKIP = "skip"
    const val TEST_PACKAGE = "id.makeitbetter.qrisdetect.test"
    const val HISTORY_LIMIT = 30

    private val clockFormat: DateTimeFormatter =
        DateTimeFormatter.ofPattern("d MMM yyyy, HH.mm", Locale("id", "ID"))
            .withZone(ZoneId.systemDefault())
    private val AMOUNT = Regex("""Rp\.?\s*([0-9]{1,3}(?:[.\s][0-9]{3})+|[0-9]{4,})""", RegexOption.IGNORE_CASE)
    private val ORDER_ID = Regex("""ORD-[A-Z0-9-]+""")
    private val RESULT_LABELS = listOf(
        "Cocok ke satu order",
        "Tidak ada order yang cocok",
        "Nominal bentrok, jangan tebak order",
        "Order sudah kedaluwarsa",
        "Notifikasi ini sudah diproses",
        "Nominal tidak terbaca",
        "Tes diterima, order tidak diubah",
        "Menunggu kirim ulang",
    )

    fun formatTime(iso: String?): String {
        if (iso.isNullOrBlank()) return "belum pernah"
        return try {
            clockFormat.format(Instant.parse(iso))
        } catch (_: Exception) {
            iso
        }
    }

    fun secretEvidence(secret: String): String {
        val trimmed = secret.trim()
        if (trimmed.isEmpty()) return "Secret belum terisi."
        return if (trimmed.length >= 4) {
            "Secret terisi, 4 karakter terakhir ${trimmed.takeLast(4)}."
        } else {
            "Secret terisi (${trimmed.length} karakter)."
        }
    }

    fun payloadId(payload: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(payload.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { byte -> "%02x".format(byte) }.take(20)
    }

    fun writeLast(
        prefs: SharedPreferences,
        kind: String,
        detail: String,
        recordHistory: Boolean = true,
    ) {
        val clipped = detail.take(400)
        val at = Instant.now().toString()
        val editor = prefs.edit()
            .putString(KEY_LAST_AT, at)
            .putString(KEY_LAST_KIND, kind)
            .putString(KEY_LAST_DETAIL, clipped)
        if (recordHistory) {
            editor.putString(KEY_HISTORY, encodeHistory(prependHistory(prefs, HistoryItem(at, kind, clipped))))
        }
        editor.apply()
    }

    fun lastText(prefs: SharedPreferences): String {
        val at = prefs.getString(KEY_LAST_AT, "") ?: ""
        val kind = prefs.getString(KEY_LAST_KIND, "") ?: ""
        val detail = prefs.getString(KEY_LAST_DETAIL, "") ?: ""
        if (at.isBlank() || detail.isBlank()) return ""
        return formatHistoryItem(HistoryItem(at, kind, detail))
    }

    fun historyText(prefs: SharedPreferences): String {
        migrateLastIntoHistory(prefs)
        val items = loadHistory(prefs)
        if (items.isEmpty()) return ""
        return items.joinToString("\n\n") { formatHistoryItem(it) }
    }

    fun historyItems(prefs: SharedPreferences): List<HistoryItem> {
        migrateLastIntoHistory(prefs)
        return loadHistory(prefs)
    }

    fun historyView(item: HistoryItem): HistoryView {
        val detail = humanizeDetail(item.detail)
        val amount = parseAmountFromText(detail)
        val orderId = ORDER_ID.find(detail)?.value.orEmpty()
        val result = resultFromDetail(detail, item.kind)
        val preview = previewFromDetail(detail, amount, orderId, result)
        return HistoryView(
            at = item.at,
            kind = item.kind,
            amount = amount,
            result = result,
            orderId = orderId,
            preview = preview,
        )
    }

    fun parseAmountFromText(text: String): Int? {
        val match = AMOUNT.find(text) ?: return null
        val digits = match.groupValues[1].replace(".", "").replace(" ", "")
        return digits.toIntOrNull()?.takeIf { it >= 1000 }
    }

    fun isToday(iso: String): Boolean {
        return try {
            val zone = ZoneId.systemDefault()
            Instant.parse(iso).atZone(zone).toLocalDate() == java.time.LocalDate.now(zone)
        } catch (_: Exception) {
            false
        }
    }

    fun isSuccess(view: HistoryView): Boolean {
        return view.result == "Cocok ke satu order" ||
            view.result == "Notifikasi ini sudah diproses" ||
            view.result == "Tes diterima, order tidak diubah"
    }

    fun isFailed(view: HistoryView): Boolean {
        if (isSuccess(view)) return false
        return view.kind == KIND_SKIP ||
            view.kind == KIND_TEST ||
            view.result == "Gagal jaringan" ||
            view.result == "Tidak ada order yang cocok" ||
            view.result == "Nominal bentrok, jangan tebak order" ||
            view.result == "Order sudah kedaluwarsa" ||
            view.result == "Nominal tidak terbaca" ||
            view.result == "Pengaturan belum lengkap" ||
            view.result == "URL tidak aman" ||
            view.result == "Menunggu kirim ulang"
    }

    fun badgeLabel(view: HistoryView): String {
        return when {
            isFailed(view) -> "Gagal"
            view.kind == KIND_TEST -> "Tes"
            isSuccess(view) -> "Cocok"
            else -> "Kiriman"
        }
    }

    fun httpBadge(detail: String): String {
        val match = Regex("""HTTP (\d{3})""").find(detail)
        return match?.let { "HTTP ${it.groupValues[1]}" }.orEmpty()
    }

    fun kindLabel(kind: String): String {
        return when (kind) {
            KIND_TEST -> "Tes koneksi"
            KIND_SHOPEE -> "Notifikasi Shopee Partner"
            KIND_SKIP -> "Notifikasi dilewati"
            else -> "Kiriman"
        }
    }

    fun humanizeDetail(detail: String): String {
        var text = detail
        val codes = listOf(
            "ignored_package",
            "unmatched",
            "unparsed",
            "ambiguous",
            "duplicate",
            "matched",
            "late",
        )
        for (code in codes) {
            text = text.replace(code, WebhookResult.resultLabel(code))
        }
        text = text.replace(" · null", "").replace("null · ", "").replace(Regex("""\bnull\b"""), "")
        return text.replace(Regex("""[ \t]{2,}"""), " ").trim()
    }

    fun postJson(webhookUrl: String, secret: String, body: String): WebhookResult {
        var connection: HttpURLConnection? = null
        return try {
            connection = (URL(webhookUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15000
                readTimeout = 15000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("x-qris-detect-secret", secret)
            }
            OutputStreamWriter(connection.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(body)
            }
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.readText().orEmpty()
            WebhookResult(code, text)
        } catch (error: Exception) {
            WebhookResult(
                httpCode = 0,
                body = "",
                error = "Gagal jaringan: ${error.message ?: error.javaClass.simpleName}",
            )
        } finally {
            connection?.disconnect()
        }
    }

    private fun formatHistoryItem(item: HistoryItem): String {
        return "${kindLabel(item.kind)}\n${formatTime(item.at)}\n${humanizeDetail(item.detail)}"
    }

    private fun resultFromDetail(detail: String, kind: String): String {
        for (label in RESULT_LABELS) {
            if (detail.contains(label)) return label
        }
        if (detail.startsWith("Gagal jaringan")) return "Gagal jaringan"
        if (detail.contains("URL atau secret belum disimpan")) return "Pengaturan belum lengkap"
        if (detail.contains("URL bukan https")) return "URL tidak aman"
        return kindLabel(kind)
    }

    private fun previewFromDetail(detail: String, amount: Int?, orderId: String, result: String): String {
        val firstLine = detail.lineSequence().firstOrNull().orEmpty().trim()
        if (firstLine.isNotBlank() &&
            !firstLine.startsWith("HTTP ") &&
            firstLine != result &&
            !firstLine.startsWith("Rp")
        ) {
            return firstLine.take(120)
        }
        val leftover = detail
            .replace(result, "")
            .replace(orderId, "")
            .replace(AMOUNT, "")
            .replace(Regex("""HTTP \d{3}"""), "")
            .replace("·", " ")
            .replace('\n', ' ')
            .replace(Regex("""\s+"""), " ")
            .trim()
        return leftover.take(120)
    }

    private fun migrateLastIntoHistory(prefs: SharedPreferences) {
        if (!prefs.getString(KEY_HISTORY, "").isNullOrBlank()) return
        val seeded = lastAsHistory(prefs)
        if (seeded.isEmpty()) return
        prefs.edit()
            .putString(KEY_HISTORY, encodeHistory(seeded))
            .commit()
    }

    private fun prependHistory(prefs: SharedPreferences, item: HistoryItem): List<HistoryItem> {
        val existing = loadHistory(prefs).ifEmpty { lastAsHistory(prefs) }
        return (listOf(item) + existing).take(HISTORY_LIMIT)
    }

    private fun lastAsHistory(prefs: SharedPreferences): List<HistoryItem> {
        val at = prefs.getString(KEY_LAST_AT, "") ?: ""
        val kind = prefs.getString(KEY_LAST_KIND, "") ?: ""
        val detail = prefs.getString(KEY_LAST_DETAIL, "") ?: ""
        if (at.isBlank() || detail.isBlank()) return emptyList()
        return listOf(HistoryItem(at, kind, detail))
    }

    private fun loadHistory(prefs: SharedPreferences): List<HistoryItem> {
        val raw = prefs.getString(KEY_HISTORY, "") ?: ""
        if (raw.isBlank()) return emptyList()
        return try {
            val array = JSONArray(raw)
            buildList {
                for (index in 0 until array.length()) {
                    val obj = array.optJSONObject(index) ?: continue
                    val at = obj.optString("at")
                    val kind = obj.optString("kind")
                    val detail = obj.optString("detail")
                    if (at.isNotBlank() && detail.isNotBlank()) {
                        add(HistoryItem(at, kind, detail))
                    }
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun encodeHistory(items: List<HistoryItem>): String {
        val array = JSONArray()
        for (item in items) {
            array.put(
                JSONObject()
                    .put("at", item.at)
                    .put("kind", item.kind)
                    .put("detail", item.detail),
            )
        }
        return array.toString()
    }
}
