package id.makeitbetter.qrisdetect

import android.content.SharedPreferences
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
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

    fun summary(): String {
        if (error != null) return error
        val result = parseField("result")
        val message = parseField("message")
        val errorField = parseField("error")
        val parts = mutableListOf("HTTP $httpCode")
        if (result.isNotBlank()) parts.add(result)
        if (message.isNotBlank()) parts.add(message)
        if (errorField.isNotBlank()) parts.add(errorField)
        return parts.joinToString(" · ")
    }

    private fun parseField(key: String): String {
        return try {
            JSONObject(body).optString(key, "").trim()
        } catch (_: Exception) {
            ""
        }
    }
}

object QrisDetectStore {
    const val PREFS = "qris_detect"
    const val KEY_URL = "webhook_url"
    const val KEY_SECRET = "webhook_secret"
    const val KEY_SAVED_AT = "saved_at"
    const val KEY_LAST_AT = "last_at"
    const val KEY_LAST_KIND = "last_kind"
    const val KEY_LAST_DETAIL = "last_detail"
    const val KIND_TEST = "tes"
    const val KIND_SHOPEE = "shopee"
    const val KIND_SKIP = "skip"
    const val TEST_PACKAGE = "id.makeitbetter.qrisdetect.test"

    private val clockFormat: DateTimeFormatter =
        DateTimeFormatter.ofPattern("d MMM yyyy, HH.mm", Locale("id", "ID"))
            .withZone(ZoneId.systemDefault())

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

    fun writeLast(prefs: SharedPreferences, kind: String, detail: String) {
        prefs.edit()
            .putString(KEY_LAST_AT, Instant.now().toString())
            .putString(KEY_LAST_KIND, kind)
            .putString(KEY_LAST_DETAIL, detail.take(400))
            .apply()
    }

    fun lastText(prefs: SharedPreferences): String {
        val at = prefs.getString(KEY_LAST_AT, "") ?: ""
        val kind = prefs.getString(KEY_LAST_KIND, "") ?: ""
        val detail = prefs.getString(KEY_LAST_DETAIL, "") ?: ""
        if (at.isBlank() || detail.isBlank()) return ""
        val kindLabel = when (kind) {
            KIND_TEST -> "Tes koneksi"
            KIND_SHOPEE -> "Notifikasi Shopee Partner"
            KIND_SKIP -> "Notifikasi dilewati"
            else -> "Kiriman"
        }
        return "$kindLabel\n${formatTime(at)}\n$detail"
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
}
