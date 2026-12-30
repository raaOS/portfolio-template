package id.makeitbetter.qrisdetect

import android.content.Intent
import android.content.SharedPreferences
import android.os.Bundle
import android.provider.Settings
import android.text.Editable
import android.text.TextWatcher
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject
import java.time.Instant
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {
    private val executor = Executors.newSingleThreadExecutor()
    private lateinit var prefs: SharedPreferences
    private lateinit var urlInput: EditText
    private lateinit var secretInput: EditText
    private lateinit var saveEvidence: TextView
    private lateinit var lastEvent: TextView
    private lateinit var permissionPanel: LinearLayout
    private lateinit var permissionTitle: TextView
    private lateinit var permissionDetail: TextView
    private lateinit var permissionButton: Button
    private lateinit var testButton: Button

    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        if (key == QrisDetectStore.KEY_LAST_AT ||
            key == QrisDetectStore.KEY_LAST_KIND ||
            key == QrisDetectStore.KEY_LAST_DETAIL
        ) {
            runOnUiThread { renderLastEvent() }
        }
    }

    private val fieldWatcher = object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
        override fun afterTextChanged(s: Editable?) {
            if (::saveEvidence.isInitialized) renderSaveEvidence()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        applySafeInsets(findViewById(R.id.screenRoot))

        prefs = getSharedPreferences(QrisDetectStore.PREFS, MODE_PRIVATE)
        rememberExistingSettings()
        urlInput = findViewById(R.id.webhookUrl)
        secretInput = findViewById(R.id.webhookSecret)
        saveEvidence = findViewById(R.id.saveEvidence)
        lastEvent = findViewById(R.id.lastEvent)
        permissionPanel = findViewById(R.id.permissionPanel)
        permissionTitle = findViewById(R.id.permissionTitle)
        permissionDetail = findViewById(R.id.permissionDetail)
        permissionButton = findViewById(R.id.permissionButton)
        testButton = findViewById(R.id.testButton)

        urlInput.setText(prefs.getString(QrisDetectStore.KEY_URL, DEFAULT_URL))
        secretInput.setText(prefs.getString(QrisDetectStore.KEY_SECRET, ""))
        urlInput.addTextChangedListener(fieldWatcher)
        secretInput.addTextChangedListener(fieldWatcher)
        renderSaveEvidence()
        renderLastEvent()

        findViewById<Button>(R.id.saveButton).setOnClickListener { saveSettings() }
        testButton.setOnClickListener { testConnection() }
        permissionButton.setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
    }

    override fun onResume() {
        super.onResume()
        prefs.registerOnSharedPreferenceChangeListener(prefListener)
        renderPermission()
        renderSaveEvidence()
        renderLastEvent()
    }

    override fun onPause() {
        prefs.unregisterOnSharedPreferenceChangeListener(prefListener)
        super.onPause()
    }

    override fun onDestroy() {
        executor.shutdown()
        super.onDestroy()
    }

    private fun applySafeInsets(root: View) {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val base = (20 * resources.displayMetrics.density).toInt()
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(bars.left + base, bars.top + base, bars.right + base, bars.bottom + base)
            insets
        }
        ViewCompat.requestApplyInsets(root)
    }

    private fun rememberExistingSettings() {
        val url = prefs.getString(QrisDetectStore.KEY_URL, "")?.trim().orEmpty()
        val secret = prefs.getString(QrisDetectStore.KEY_SECRET, "")?.trim().orEmpty()
        val savedAt = prefs.getString(QrisDetectStore.KEY_SAVED_AT, "")?.trim().orEmpty()
        if (savedAt.isBlank() && url.startsWith("https://") && secret.isNotEmpty()) {
            prefs.edit().putString(QrisDetectStore.KEY_SAVED_AT, Instant.now().toString()).apply()
        }
    }

    private fun isListenerEnabled(): Boolean {
        return NotificationManagerCompat.getEnabledListenerPackages(this).contains(packageName)
    }

    private fun fieldsDifferFromSaved(): Boolean {
        val savedUrl = prefs.getString(QrisDetectStore.KEY_URL, "")?.trim().orEmpty()
        val savedSecret = prefs.getString(QrisDetectStore.KEY_SECRET, "")?.trim().orEmpty()
        return urlInput.text.toString().trim() != savedUrl ||
            secretInput.text.toString().trim() != savedSecret
    }

    private fun renderPermission() {
        val enabled = isListenerEnabled()
        permissionPanel.setBackgroundResource(
            if (enabled) R.drawable.status_on else R.drawable.status_off
        )
        permissionTitle.text =
            if (enabled) getString(R.string.permission_on_title) else getString(R.string.permission_off_title)
        permissionDetail.text =
            if (enabled) getString(R.string.permission_on_detail) else getString(R.string.permission_off_detail)
        permissionButton.text =
            if (enabled) getString(R.string.permission_button_on) else getString(R.string.permission_button_off)
        permissionPanel.contentDescription =
            "${permissionTitle.text}. ${permissionDetail.text}"
    }

    private fun renderSaveEvidence() {
        val savedAt = prefs.getString(QrisDetectStore.KEY_SAVED_AT, "") ?: ""
        val storedSecret = prefs.getString(QrisDetectStore.KEY_SECRET, "") ?: ""
        val storedUrl = prefs.getString(QrisDetectStore.KEY_URL, "") ?: ""
        val base = if (savedAt.isBlank()) {
            "Belum pernah disimpan di HP ini."
        } else {
            "Tersimpan ${QrisDetectStore.formatTime(savedAt)}.\nURL: $storedUrl\n${QrisDetectStore.secretEvidence(storedSecret)}"
        }
        saveEvidence.text = if (fieldsDifferFromSaved()) {
            "$base\nKolom berbeda dari yang tersimpan. Ketuk Simpan sebelum tes."
        } else {
            base
        }
    }

    private fun renderLastEvent() {
        val text = QrisDetectStore.lastText(prefs)
        lastEvent.text = text.ifBlank { getString(R.string.last_empty) }
    }

    private fun saveSettings() {
        val url = urlInput.text.toString().trim()
        val secret = secretInput.text.toString().trim()
        if (!url.startsWith("https://")) {
            saveEvidence.text = "Tidak disimpan. URL harus diawali https://"
            return
        }
        if (secret.isEmpty()) {
            saveEvidence.text = "Tidak disimpan. Secret masih kosong."
            return
        }
        prefs.edit()
            .putString(QrisDetectStore.KEY_URL, url)
            .putString(QrisDetectStore.KEY_SECRET, secret)
            .putString(QrisDetectStore.KEY_SAVED_AT, Instant.now().toString())
            .apply()
        renderSaveEvidence()
    }

    private fun testConnection() {
        if (fieldsDifferFromSaved()) {
            lastEvent.text = "Tes ditahan. Simpan dulu. Kolom berbeda dari yang tersimpan."
            return
        }
        val url = prefs.getString(QrisDetectStore.KEY_URL, "")?.trim().orEmpty()
        val secret = prefs.getString(QrisDetectStore.KEY_SECRET, "")?.trim().orEmpty()
        if (url.isEmpty() || secret.isEmpty()) {
            lastEvent.text = "Tes ditahan. Simpan URL dan secret dulu."
            return
        }
        if (!url.startsWith("https://")) {
            lastEvent.text = "Tes ditahan. URL tersimpan harus https://"
            return
        }
        testButton.isEnabled = false
        lastEvent.text = getString(R.string.testing)
        val payload = JSONObject()
            .put("packageName", QrisDetectStore.TEST_PACKAGE)
            .put("title", "Tes koneksi QRIS Detect")
            .put("text", "Tes koneksi. Bukan pembayaran.")
            .put("postedAt", Instant.now().toString())
            .toString()
        executor.execute {
            val result = QrisDetectStore.postJson(url, secret, payload)
            val detail = if (result.ok) {
                "${result.summary()}\nTes tidak menandai order. ignored_package = secret dan URL diterima server."
            } else {
                result.summary()
            }
            QrisDetectStore.writeLast(prefs, QrisDetectStore.KIND_TEST, detail)
            runOnUiThread {
                testButton.isEnabled = true
                renderLastEvent()
            }
        }
    }

    companion object {
        const val DEFAULT_URL = "https://makeitbetter.my.id/api/billing/qris-detect"
    }
}
