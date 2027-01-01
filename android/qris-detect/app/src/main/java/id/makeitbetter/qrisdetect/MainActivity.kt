package id.makeitbetter.qrisdetect

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.view.LayoutInflater
import android.view.View
import android.graphics.BitmapFactory
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.app.NotificationManagerCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.bottomnavigation.BottomNavigationView
import org.json.JSONObject
import java.time.Instant
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {
    private val executor = Executors.newSingleThreadExecutor()
    private lateinit var prefs: SharedPreferences
    private lateinit var urlInput: EditText
    private lateinit var secretInput: EditText
    private lateinit var saveEvidence: TextView
    private lateinit var settingsResult: TextView
    private lateinit var permissionTitle: TextView
    private lateinit var permissionDetail: TextView
    private lateinit var permissionButton: Button
    private lateinit var batteryTitle: TextView
    private lateinit var batteryDetail: TextView
    private lateinit var batteryButton: Button
    private lateinit var queuePanel: LinearLayout
    private lateinit var queueDetail: TextView
    private lateinit var retryButton: Button
    private lateinit var testButton: Button
    private lateinit var readyTitle: TextView
    private lateinit var readyDetail: TextView
    private lateinit var headerChip: TextView
    private lateinit var lastAmount: TextView
    private lateinit var lastResult: TextView
    private lateinit var lastMeta: TextView
    private lateinit var todayTotal: TextView
    private lateinit var todaySuccess: TextView
    private lateinit var todayFailed: TextView
    private lateinit var historyList: LinearLayout
    private lateinit var historyEmpty: TextView
    private lateinit var historySearch: EditText
    private lateinit var pageStatus: ScrollView
    private lateinit var pageOrder: ScrollView
    private lateinit var pageWebhook: ScrollView
    private lateinit var pageHistory: ScrollView
    private lateinit var pageSettings: ScrollView
    private lateinit var orderLoginPanel: LinearLayout
    private lateinit var orderDeskPanel: LinearLayout
    private lateinit var ownerEmail: EditText
    private lateinit var ownerPassword: EditText
    private lateinit var ownerLoginButton: Button
    private lateinit var ownerLogoutButton: Button
    private lateinit var orderRefreshButton: Button
    private lateinit var orderSessionEmail: TextView
    private lateinit var orderEmpty: TextView
    private lateinit var orderList: LinearLayout
    private lateinit var orderStatus: TextView
    private lateinit var orderModeKasir: TextView
    private lateinit var orderModeOps: TextView
    private lateinit var orderCashierPanel: LinearLayout
    private lateinit var orderOpsPanel: LinearLayout
    private lateinit var orderFilterWait: TextView
    private lateinit var orderFilterPay: TextView
    private lateinit var orderFilterExpired: TextView
    private lateinit var orderFilterCanceled: TextView
    private lateinit var opsSummary: TextView
    private lateinit var opsRefreshButton: Button
    private lateinit var opsPaymentButton: Button
    private lateinit var opsVacationMessage: EditText
    private lateinit var opsVacationButton: Button
    private lateinit var opsWhatsapp: EditText
    private lateinit var opsWhatsappButton: Button
    private lateinit var opsCouponInput: EditText
    private lateinit var opsCouponCreateButton: Button
    private lateinit var opsCouponList: LinearLayout
    private var pendingOrderAction: Pair<String, String>? = null
    private var orderBusy = false
    private var lastOrders: List<OwnerOrder> = emptyList()
    private var lastCoupons: List<OwnerCoupon> = emptyList()
    private var orderFilter = FILTER_WAIT
    private var deskMode = MODE_KASIR
    private var paymentActive = true
    private var vacationOn = false
    private var pendingOpsAction: String? = null
    private lateinit var bottomNav: BottomNavigationView
    private lateinit var filterAll: TextView
    private lateinit var filterSuccess: TextView
    private lateinit var filterTest: TextView
    private lateinit var filterFailed: TextView
    private lateinit var settingsPermissionState: TextView
    private lateinit var settingsBatteryState: TextView
    private lateinit var toggleSecretButton: Button
    private var historyFilter = FILTER_ALL
    private var secretVisible = false

    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        if (key == QrisDetectStore.KEY_LAST_AT ||
            key == QrisDetectStore.KEY_LAST_KIND ||
            key == QrisDetectStore.KEY_LAST_DETAIL ||
            key == QrisDetectStore.KEY_HISTORY ||
            key == QrisDetectStore.KEY_QUEUE
        ) {
            runOnUiThread { renderLiveData() }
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
        applySafeInsets()

        prefs = getSharedPreferences(QrisDetectStore.PREFS, MODE_PRIVATE)
        rememberExistingSettings()
        bindViews()
        urlInput.setText(prefs.getString(QrisDetectStore.KEY_URL, DEFAULT_URL))
        secretInput.setText(prefs.getString(QrisDetectStore.KEY_SECRET, ""))
        urlInput.addTextChangedListener(fieldWatcher)
        secretInput.addTextChangedListener(fieldWatcher)
        historySearch.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                renderHistory()
            }
        })

        findViewById<Button>(R.id.saveButton).setOnClickListener { saveSettings() }
        testButton.setOnClickListener { testConnection() }
        permissionButton.setOnClickListener { openNotificationSettings() }
        batteryButton.setOnClickListener { requestBatteryExemption() }
        retryButton.setOnClickListener { retryQueue() }
        findViewById<Button>(R.id.copyUrlButton).setOnClickListener { copyUrl() }
        toggleSecretButton.setOnClickListener { toggleSecret() }
        findViewById<View>(R.id.settingsPermissionRow).setOnClickListener { openNotificationSettings() }
        findViewById<View>(R.id.settingsBatteryRow).setOnClickListener { requestBatteryExemption() }
        findViewById<View>(R.id.settingsAutostartRow).setOnClickListener { openAppSettings() }
        filterAll.setOnClickListener { setFilter(FILTER_ALL) }
        filterSuccess.setOnClickListener { setFilter(FILTER_SUCCESS) }
        filterTest.setOnClickListener { setFilter(FILTER_TEST) }
        filterFailed.setOnClickListener { setFilter(FILTER_FAILED) }
        ownerLoginButton.setOnClickListener { loginOwner() }
        ownerLogoutButton.setOnClickListener { logoutOwner() }
        orderRefreshButton.setOnClickListener { loadOrders() }
        orderModeKasir.setOnClickListener { setDeskMode(MODE_KASIR) }
        orderModeOps.setOnClickListener { setDeskMode(MODE_OPS) }
        orderFilterWait.setOnClickListener { setOrderFilter(FILTER_WAIT) }
        orderFilterPay.setOnClickListener { setOrderFilter(FILTER_PAY) }
        orderFilterExpired.setOnClickListener { setOrderFilter(FILTER_EXPIRED) }
        orderFilterCanceled.setOnClickListener { setOrderFilter(FILTER_CANCELED) }
        opsRefreshButton.setOnClickListener { loadOps() }
        opsPaymentButton.setOnClickListener { onOpsPayment() }
        opsVacationButton.setOnClickListener { onOpsVacation() }
        opsWhatsappButton.setOnClickListener { saveWhatsapp() }
        opsCouponCreateButton.setOnClickListener { createCoupon() }
        findViewById<View>(R.id.openCloudflareSignup).setOnClickListener {
            openCustomTab("https://dash.cloudflare.com/sign-up")
        }
        findViewById<View>(R.id.openCloudflareTokens).setOnClickListener {
            openCustomTab("https://dash.cloudflare.com/profile/api-tokens")
        }
        findViewById<View>(R.id.openGithubActions).setOnClickListener {
            openCustomTab("https://github.com/raaOS/portfolio-template/actions/workflows/pengelola-klien.yml")
        }
        bottomNav.setOnItemSelectedListener { item ->
            showPage(item.itemId)
            if (item.itemId == R.id.nav_order) renderOrderDesk()
            true
        }
        bottomNav.selectedItemId = R.id.nav_status
        renderSaveEvidence()
        renderLiveData()
        renderAbout()
        renderOrderDesk()
        requestNotificationPermissionIfNeeded()
    }

    override fun onResume() {
        super.onResume()
        prefs.registerOnSharedPreferenceChangeListener(prefListener)
        renderPermission()
        renderBattery()
        renderReady()
        renderSaveEvidence()
        renderLiveData()
        renderOrderDesk()
        QrisGuardService.startIfReady(this)
        executor.execute {
            QrisDispatcher.drain(this)
            runOnUiThread { renderLiveData() }
        }
    }

    override fun onPause() {
        prefs.unregisterOnSharedPreferenceChangeListener(prefListener)
        super.onPause()
    }

    override fun onDestroy() {
        executor.shutdown()
        super.onDestroy()
    }

    private fun bindViews() {
        urlInput = findViewById(R.id.webhookUrl)
        secretInput = findViewById(R.id.webhookSecret)
        saveEvidence = findViewById(R.id.saveEvidence)
        settingsResult = findViewById(R.id.settingsResult)
        permissionTitle = findViewById(R.id.permissionTitle)
        permissionDetail = findViewById(R.id.permissionDetail)
        permissionButton = findViewById(R.id.permissionButton)
        batteryTitle = findViewById(R.id.batteryTitle)
        batteryDetail = findViewById(R.id.batteryDetail)
        batteryButton = findViewById(R.id.batteryButton)
        queuePanel = findViewById(R.id.queuePanel)
        queueDetail = findViewById(R.id.queueDetail)
        retryButton = findViewById(R.id.retryButton)
        testButton = findViewById(R.id.testButton)
        readyTitle = findViewById(R.id.readyTitle)
        readyDetail = findViewById(R.id.readyDetail)
        headerChip = findViewById(R.id.headerChip)
        lastAmount = findViewById(R.id.lastAmount)
        lastResult = findViewById(R.id.lastResult)
        lastMeta = findViewById(R.id.lastMeta)
        todayTotal = findViewById(R.id.todayTotal)
        todaySuccess = findViewById(R.id.todaySuccess)
        todayFailed = findViewById(R.id.todayFailed)
        historyList = findViewById(R.id.historyList)
        historyEmpty = findViewById(R.id.historyEmpty)
        historySearch = findViewById(R.id.historySearch)
        pageStatus = findViewById(R.id.pageStatus)
        pageOrder = findViewById(R.id.pageOrder)
        pageWebhook = findViewById(R.id.pageWebhook)
        pageHistory = findViewById(R.id.pageHistory)
        pageSettings = findViewById(R.id.pageSettings)
        orderLoginPanel = findViewById(R.id.orderLoginPanel)
        orderDeskPanel = findViewById(R.id.orderDeskPanel)
        ownerEmail = findViewById(R.id.ownerEmail)
        ownerPassword = findViewById(R.id.ownerPassword)
        ownerLoginButton = findViewById(R.id.ownerLoginButton)
        ownerLogoutButton = findViewById(R.id.ownerLogoutButton)
        orderRefreshButton = findViewById(R.id.orderRefreshButton)
        orderSessionEmail = findViewById(R.id.orderSessionEmail)
        orderEmpty = findViewById(R.id.orderEmpty)
        orderList = findViewById(R.id.orderList)
        orderStatus = findViewById(R.id.orderStatus)
        orderModeKasir = findViewById(R.id.orderModeKasir)
        orderModeOps = findViewById(R.id.orderModeOps)
        orderCashierPanel = findViewById(R.id.orderCashierPanel)
        orderOpsPanel = findViewById(R.id.orderOpsPanel)
        orderFilterWait = findViewById(R.id.orderFilterWait)
        orderFilterPay = findViewById(R.id.orderFilterPay)
        orderFilterExpired = findViewById(R.id.orderFilterExpired)
        orderFilterCanceled = findViewById(R.id.orderFilterCanceled)
        opsSummary = findViewById(R.id.opsSummary)
        opsRefreshButton = findViewById(R.id.opsRefreshButton)
        opsPaymentButton = findViewById(R.id.opsPaymentButton)
        opsVacationMessage = findViewById(R.id.opsVacationMessage)
        opsVacationButton = findViewById(R.id.opsVacationButton)
        opsWhatsapp = findViewById(R.id.opsWhatsapp)
        opsWhatsappButton = findViewById(R.id.opsWhatsappButton)
        opsCouponInput = findViewById(R.id.opsCouponInput)
        opsCouponCreateButton = findViewById(R.id.opsCouponCreateButton)
        opsCouponList = findViewById(R.id.opsCouponList)
        bottomNav = findViewById(R.id.bottomNav)
        filterAll = findViewById(R.id.filterAll)
        filterSuccess = findViewById(R.id.filterSuccess)
        filterTest = findViewById(R.id.filterTest)
        filterFailed = findViewById(R.id.filterFailed)
        settingsPermissionState = findViewById(R.id.settingsPermissionState)
        settingsBatteryState = findViewById(R.id.settingsBatteryState)
        toggleSecretButton = findViewById(R.id.toggleSecretButton)
    }

    private fun applySafeInsets() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val root = findViewById<View>(R.id.screenRoot)
        val nav = findViewById<View>(R.id.bottomNav)
        val statusContent = findViewById<View>(R.id.statusContent)
        val orderContent = findViewById<View>(R.id.orderContent)
        val webhookContent = findViewById<View>(R.id.webhookContent)
        val historyContent = findViewById<View>(R.id.historyContent)
        val settingsContent = findViewById<View>(R.id.settingsContent)
        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            statusContent.setPadding(statusContent.paddingLeft, bars.top, statusContent.paddingRight, statusContent.paddingBottom)
            orderContent.setPadding(orderContent.paddingLeft, bars.top + 16, orderContent.paddingRight, orderContent.paddingBottom)
            webhookContent.setPadding(webhookContent.paddingLeft, bars.top + 16, webhookContent.paddingRight, webhookContent.paddingBottom)
            historyContent.setPadding(historyContent.paddingLeft, bars.top + 16, historyContent.paddingRight, historyContent.paddingBottom)
            settingsContent.setPadding(settingsContent.paddingLeft, bars.top + 16, settingsContent.paddingRight, settingsContent.paddingBottom)
            nav.setPadding(nav.paddingLeft, nav.paddingTop, nav.paddingRight, bars.bottom)
            root.setPadding(bars.left, 0, bars.right, 0)
            insets
        }
        ViewCompat.requestApplyInsets(root)
    }

    private fun showPage(itemId: Int) {
        pageStatus.visibility = if (itemId == R.id.nav_status) View.VISIBLE else View.GONE
        pageOrder.visibility = if (itemId == R.id.nav_order) View.VISIBLE else View.GONE
        pageWebhook.visibility = if (itemId == R.id.nav_webhook) View.VISIBLE else View.GONE
        pageHistory.visibility = if (itemId == R.id.nav_history) View.VISIBLE else View.GONE
        pageSettings.visibility = if (itemId == R.id.nav_settings) View.VISIBLE else View.GONE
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

    private fun isBatteryUnrestricted(): Boolean {
        val power = getSystemService(PowerManager::class.java) ?: return false
        return power.isIgnoringBatteryOptimizations(packageName)
    }

    private fun fieldsDifferFromSaved(): Boolean {
        val savedUrl = prefs.getString(QrisDetectStore.KEY_URL, "")?.trim().orEmpty()
        val savedSecret = prefs.getString(QrisDetectStore.KEY_SECRET, "")?.trim().orEmpty()
        return urlInput.text.toString().trim() != savedUrl ||
            secretInput.text.toString().trim() != savedSecret
    }

    private fun renderReady() {
        val ready = isListenerEnabled() && isBatteryUnrestricted()
        readyTitle.text = if (ready) getString(R.string.ready_on_title) else getString(R.string.ready_off_title)
        readyDetail.text = if (ready) getString(R.string.ready_on_detail) else getString(R.string.ready_off_detail)
        headerChip.text = if (ready) getString(R.string.chip_active) else getString(R.string.chip_inactive)
        headerChip.setBackgroundResource(if (ready) R.drawable.chip_ok else R.drawable.chip_fail)
        headerChip.setTextColor(if (ready) getColor(R.color.ink) else getColor(R.color.danger))
    }

    private fun renderPermission() {
        val enabled = isListenerEnabled()
        permissionTitle.text =
            if (enabled) getString(R.string.permission_on_title) else getString(R.string.permission_off_title)
        permissionDetail.text =
            if (enabled) getString(R.string.permission_on_detail) else getString(R.string.permission_off_detail)
        permissionButton.text =
            if (enabled) getString(R.string.permission_button_on) else getString(R.string.permission_button_off)
        settingsPermissionState.text =
            if (enabled) getString(R.string.permission_on_detail) else getString(R.string.permission_off_detail)
        renderReady()
    }

    private fun renderBattery() {
        val unrestricted = isBatteryUnrestricted()
        batteryTitle.text =
            if (unrestricted) getString(R.string.battery_on_title) else getString(R.string.battery_off_title)
        batteryDetail.text =
            if (unrestricted) getString(R.string.battery_on_detail) else getString(R.string.battery_off_detail)
        batteryButton.text =
            if (unrestricted) getString(R.string.battery_button_on) else getString(R.string.battery_button_off)
        settingsBatteryState.text =
            if (unrestricted) getString(R.string.battery_on_title) else getString(R.string.battery_off_title)
        renderReady()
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

    private fun renderLiveData() {
        renderToday()
        renderLast()
        renderHistory()
        renderQueue()
        renderLastTest()
    }

    private fun renderToday() {
        val today = QrisDetectStore.historyItems(prefs)
            .map { QrisDetectStore.historyView(it) to it }
            .filter { QrisDetectStore.isToday(it.second.at) }
        val success = today.count { QrisDetectStore.isSuccess(it.first) }
        val failed = today.count { QrisDetectStore.isFailed(it.first) }
        todayTotal.text = getString(R.string.today_total, today.size)
        todaySuccess.text = getString(R.string.today_success, success)
        todayFailed.text = getString(R.string.today_failed, failed)
    }

    private fun renderLast() {
        val latest = QrisDetectStore.historyItems(prefs).firstOrNull()
        if (latest == null) {
            lastAmount.visibility = View.GONE
            lastResult.text = getString(R.string.history_empty)
            lastMeta.text = ""
            return
        }
        val view = QrisDetectStore.historyView(latest)
        bindAmount(lastAmount, view.amount)
        lastResult.text = view.result
        lastMeta.text = "${QrisDetectStore.kindLabel(view.kind)} · ${QrisDetectStore.formatTime(view.at)}"
    }

    private fun renderLastTest() {
        val latestTest = QrisDetectStore.historyItems(prefs).firstOrNull { it.kind == QrisDetectStore.KIND_TEST }
        if (settingsResult.text.isNullOrBlank() || settingsResult.text == getString(R.string.testing)) {
            settingsResult.text = latestTest?.let { QrisDetectStore.humanizeDetail(it.detail) }
                ?: "Belum ada tes koneksi."
        }
    }

    private fun renderHistory() {
        val query = historySearch.text?.toString()?.trim().orEmpty().lowercase()
        val items = QrisDetectStore.historyItems(prefs).filter { item ->
            val view = QrisDetectStore.historyView(item)
            val matchesFilter = when (historyFilter) {
                FILTER_SUCCESS -> QrisDetectStore.isSuccess(view) && item.kind != QrisDetectStore.KIND_TEST
                FILTER_TEST -> item.kind == QrisDetectStore.KIND_TEST
                FILTER_FAILED -> QrisDetectStore.isFailed(view)
                else -> true
            }
            val haystack = listOf(
                view.result,
                view.orderId,
                view.preview,
                view.amount?.toString().orEmpty(),
                QrisDetectStore.kindLabel(view.kind),
            ).joinToString(" ").lowercase()
            matchesFilter && (query.isBlank() || haystack.contains(query))
        }
        historyList.removeAllViews()
        if (items.isEmpty()) {
            historyEmpty.visibility = View.VISIBLE
            historyEmpty.text = if (QrisDetectStore.historyItems(prefs).isEmpty()) {
                getString(R.string.history_empty)
            } else {
                getString(R.string.history_empty_filter)
            }
            return
        }
        historyEmpty.visibility = View.GONE
        val inflater = LayoutInflater.from(this)
        items.forEach { item ->
            val row = inflater.inflate(R.layout.item_history, historyList, false)
            val view = QrisDetectStore.historyView(item)
            val badge = row.findViewById<TextView>(R.id.historyBadge)
            val http = QrisDetectStore.httpBadge(item.detail)
            badge.text = http.ifBlank { QrisDetectStore.badgeLabel(view) }
            when {
                QrisDetectStore.isFailed(view) -> {
                    badge.setBackgroundResource(R.drawable.chip_fail)
                    badge.setTextColor(getColor(R.color.danger))
                }
                item.kind == QrisDetectStore.KIND_TEST -> {
                    badge.setBackgroundResource(R.drawable.chip_idle)
                    badge.setTextColor(getColor(R.color.cobalt))
                }
                else -> {
                    badge.setBackgroundResource(R.drawable.chip_ok)
                    badge.setTextColor(getColor(R.color.ink))
                }
            }
            bindAmount(row.findViewById(R.id.historyAmount), view.amount)
            row.findViewById<TextView>(R.id.historyResult).text = view.result
            row.findViewById<TextView>(R.id.historyKind).text = QrisDetectStore.kindLabel(view.kind)
            row.findViewById<TextView>(R.id.historyMeta).text = QrisDetectStore.formatTime(view.at)
            val orderView = row.findViewById<TextView>(R.id.historyOrder)
            if (view.orderId.isBlank()) {
                orderView.visibility = View.GONE
            } else {
                orderView.visibility = View.VISIBLE
                orderView.text = view.orderId
            }
            val previewView = row.findViewById<TextView>(R.id.historyPreview)
            if (view.preview.isBlank()) {
                previewView.visibility = View.GONE
            } else {
                previewView.visibility = View.VISIBLE
                previewView.text = view.preview
            }
            row.contentDescription = listOfNotNull(
                QrisDetectStore.badgeLabel(view),
                view.amount?.let { WebhookResult.formatRupiah(it) },
                view.result,
                view.orderId.ifBlank { null },
                QrisDetectStore.formatTime(view.at),
            ).joinToString(". ")
            val params = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
            params.topMargin = (10 * resources.displayMetrics.density).toInt()
            row.layoutParams = params
            historyList.addView(row)
        }
    }

    private fun setFilter(filter: String) {
        historyFilter = filter
        styleFilter(filterAll, filter == FILTER_ALL)
        styleFilter(filterSuccess, filter == FILTER_SUCCESS)
        styleFilter(filterTest, filter == FILTER_TEST)
        styleFilter(filterFailed, filter == FILTER_FAILED)
        renderHistory()
    }

    private fun styleFilter(view: TextView, selected: Boolean) {
        view.setBackgroundResource(if (selected) R.drawable.chip_filter_on else R.drawable.chip_filter_off)
        view.setTextColor(getColor(if (selected) R.color.on_cobalt else R.color.ink))
    }

    private fun bindAmount(view: TextView, amount: Int?) {
        if (amount == null) {
            view.visibility = View.GONE
            return
        }
        view.visibility = View.VISIBLE
        view.text = WebhookResult.formatRupiah(amount)
    }

    private fun renderQueue() {
        val size = QrisDispatcher.queueSize(this)
        if (size <= 0) {
            queuePanel.visibility = View.GONE
            return
        }
        queuePanel.visibility = View.VISIBLE
        queueDetail.text = getString(R.string.queue_detail, size)
        queuePanel.contentDescription = "${getString(R.string.queue_title)}. ${queueDetail.text}"
    }

    private fun renderAbout() {
        val version = try {
            packageManager.getPackageInfo(packageName, 0).versionName ?: "1.8.1"
        } catch (_: Exception) {
            "1.8.1"
        }
        findViewById<TextView>(R.id.settingsAboutDetail).text = getString(R.string.settings_about_detail, version)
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
        settingsResult.text = "Pengaturan tersimpan."
        executor.execute {
            QrisDispatcher.drain(this)
            runOnUiThread { renderLiveData() }
        }
    }

    private fun retryQueue() {
        retryButton.isEnabled = false
        executor.execute {
            QrisDispatcher.drain(this)
            runOnUiThread {
                retryButton.isEnabled = true
                renderLiveData()
            }
        }
    }

    private fun copyUrl() {
        val url = urlInput.text.toString().trim()
        val clipboard = getSystemService(ClipboardManager::class.java) ?: return
        clipboard.setPrimaryClip(ClipData.newPlainText("webhook", url))
        Toast.makeText(this, "URL disalin.", Toast.LENGTH_SHORT).show()
    }

    private fun toggleSecret() {
        secretVisible = !secretVisible
        secretInput.inputType = if (secretVisible) {
            InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
        } else {
            InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        secretInput.setSelection(secretInput.text?.length ?: 0)
        toggleSecretButton.text = if (secretVisible) "Tutup" else "Lihat"
    }

    private fun originUrl(): String {
        val webhook = prefs.getString(QrisDetectStore.KEY_URL, DEFAULT_URL) ?: DEFAULT_URL
        return OwnerApi.originFromWebhook(webhook)
    }

    private fun renderOrderDesk() {
        val loggedIn = OwnerSession.isLoggedIn(this)
        orderLoginPanel.visibility = if (loggedIn) View.GONE else View.VISIBLE
        orderDeskPanel.visibility = if (loggedIn) View.VISIBLE else View.GONE
        ownerLogoutButton.visibility = if (loggedIn) View.VISIBLE else View.GONE
        orderSessionEmail.visibility = if (loggedIn) View.VISIBLE else View.GONE
        if (!loggedIn) {
            orderStatus.text = ""
            return
        }
        orderSessionEmail.text = OwnerSession.email(this)
        renderDeskMode()
        if (deskMode == MODE_OPS) loadOps() else loadOrders()
    }

    private fun loginOwner() {
        val email = ownerEmail.text.toString().trim()
        val password = ownerPassword.text.toString()
        if (email.isBlank() || password.isBlank()) {
            orderStatus.text = "Isi email dan password owner."
            return
        }
        ownerLoginButton.isEnabled = false
        orderStatus.text = "Masuk…"
        executor.execute {
            val result = OwnerApi.login(this, originUrl(), email, password)
            runOnUiThread {
                ownerLoginButton.isEnabled = true
                ownerPassword.setText("")
                orderStatus.text = result.message
                if (result.ok) renderOrderDesk()
            }
        }
    }

    private fun logoutOwner() {
        OwnerApi.logout(this)
        pendingOrderAction = null
        pendingOpsAction = null
        orderList.removeAllViews()
        opsCouponList.removeAllViews()
        renderOrderDesk()
    }

    private fun setDeskMode(mode: String) {
        deskMode = mode
        pendingOpsAction = null
        renderDeskMode()
        if (!OwnerSession.isLoggedIn(this)) return
        if (mode == MODE_OPS) loadOps() else loadOrders()
    }

    private fun renderDeskMode() {
        val kasir = deskMode == MODE_KASIR
        orderCashierPanel.visibility = if (kasir) View.VISIBLE else View.GONE
        orderOpsPanel.visibility = if (kasir) View.GONE else View.VISIBLE
        styleFilter(orderModeKasir, kasir)
        styleFilter(orderModeOps, !kasir)
        styleFilter(orderFilterWait, orderFilter == FILTER_WAIT)
        styleFilter(orderFilterPay, orderFilter == FILTER_PAY)
        styleFilter(orderFilterExpired, orderFilter == FILTER_EXPIRED)
        styleFilter(orderFilterCanceled, orderFilter == FILTER_CANCELED)
    }

    private fun setOrderFilter(filter: String) {
        orderFilter = filter
        pendingOrderAction = null
        renderDeskMode()
        renderOrders(filteredOrders())
    }

    private fun filteredOrders(): List<OwnerOrder> {
        return lastOrders.filter { order ->
            when (orderFilter) {
                FILTER_PAY -> order.status == "pending_payment"
                FILTER_EXPIRED -> order.status == "expired"
                FILTER_CANCELED -> order.status == "canceled" || order.status == "failed"
                else -> order.status == "waiting_verification"
            }
        }
    }

    private fun loadOrders() {
        if (!OwnerSession.isLoggedIn(this) || orderBusy) return
        orderBusy = true
        orderRefreshButton.isEnabled = false
        orderStatus.text = getString(R.string.order_loading)
        executor.execute {
            val result = OwnerApi.listOrders(this, originUrl())
            runOnUiThread {
                orderBusy = false
                orderRefreshButton.isEnabled = true
                if (!result.ok) {
                    orderStatus.text = result.message
                    if (!OwnerSession.isLoggedIn(this)) renderOrderDesk()
                    return@runOnUiThread
                }
                lastOrders = result.orders
                val visible = filteredOrders()
                renderOrders(visible)
                orderStatus.text = if (visible.isEmpty()) {
                    ""
                } else {
                    "${visible.size} order di filter ini."
                }
            }
        }
    }

    private fun renderOrders(orders: List<OwnerOrder>) {
        orderList.removeAllViews()
        orderEmpty.visibility = if (orders.isEmpty()) View.VISIBLE else View.GONE
        val inflater = LayoutInflater.from(this)
        orders.forEach { order ->
            val row = inflater.inflate(R.layout.item_order, orderList, false)
            val badge = row.findViewById<TextView>(R.id.orderBadge)
            badge.text = when {
                order.isTest -> getString(R.string.order_test_badge)
                order.status == "pending_payment" -> getString(R.string.order_pay_badge)
                order.status == "expired" -> getString(R.string.order_expired_badge)
                order.status == "canceled" || order.status == "failed" -> getString(R.string.order_canceled_badge)
                else -> getString(R.string.order_wait_badge)
            }
            badge.setBackgroundResource(if (order.isTest) R.drawable.chip_idle else R.drawable.chip_ok)
            row.findViewById<TextView>(R.id.orderAmount).text = WebhookResult.formatRupiah(order.amount)
            row.findViewById<TextView>(R.id.orderId).text = order.id
            row.findViewById<TextView>(R.id.orderBuyer).text = order.buyerName.ifBlank { "Pembeli" }
            val detected = if (order.qrisDetectedAt.isBlank() || order.qrisDetectedAt == "null") {
                getString(R.string.order_not_detected)
            } else {
                getString(R.string.order_detected, QrisDetectStore.formatTime(order.qrisDetectedAt))
            }
            val wa = if (order.buyerWhatsapp.isBlank() || order.buyerWhatsapp == "null") {
                ""
            } else {
                "\n${order.buyerWhatsapp}"
            }
            row.findViewById<TextView>(R.id.orderMeta).text = "${order.desiredSlug}\n$detected$wa"
            val hint = row.findViewById<TextView>(R.id.orderConfirmHint)
            val proof = row.findViewById<Button>(R.id.orderProofButton)
            val activate = row.findViewById<Button>(R.id.orderActivateButton)
            val cancel = row.findViewById<Button>(R.id.orderCancelButton)
            val reopen = row.findViewById<Button>(R.id.orderReopenButton)
            val hasProof = order.proofUrl.isNotBlank() && order.proofUrl != "null"
            proof.visibility = if (hasProof) View.VISIBLE else View.GONE
            proof.setOnClickListener { showProof(order) }
            val canActivate = order.status == "waiting_verification" || order.status == "expired"
            val canCancel = order.status == "pending_payment" || order.status == "waiting_verification" || order.status == "expired"
            val canReopen = order.status == "canceled" || order.status == "failed"
            activate.visibility = if (canActivate) View.VISIBLE else View.GONE
            cancel.visibility = if (canCancel) View.VISIBLE else View.GONE
            reopen.visibility = if (canReopen) View.VISIBLE else View.GONE
            row.findViewById<View>(R.id.orderActionRow).visibility =
                if (canActivate || canCancel) View.VISIBLE else View.GONE
            if (order.status == "expired") activate.text = getString(R.string.order_late_activate)
            val pending = pendingOrderAction
            hint.visibility = View.GONE
            if (pending?.first == order.id && pending.second == "activate") {
                hint.visibility = View.VISIBLE
                hint.text = getString(R.string.order_confirm_activate, order.id)
                activate.text = getString(R.string.order_activate_confirm)
            } else if (pending?.first == order.id && pending.second == "cancel") {
                hint.visibility = View.VISIBLE
                hint.text = getString(R.string.order_confirm_cancel, order.id)
                cancel.text = getString(R.string.order_cancel_confirm)
            } else if (pending?.first == order.id && pending.second == "reopen") {
                hint.visibility = View.VISIBLE
                hint.text = getString(R.string.order_confirm_reopen, order.id)
                reopen.text = getString(R.string.order_reopen_confirm)
            }
            if (order.isTest) {
                activate.isEnabled = false
                activate.text = getString(R.string.order_test_locked)
            }
            activate.setOnClickListener { onOrderAction(order, "activate") }
            cancel.setOnClickListener { onOrderAction(order, "cancel") }
            reopen.setOnClickListener { onOrderAction(order, "reopen") }
            val params = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            )
            params.topMargin = (10 * resources.displayMetrics.density).toInt()
            row.layoutParams = params
            orderList.addView(row)
        }
    }

    private fun onOrderAction(order: OwnerOrder, action: String) {
        if (orderBusy) return
        if (action == "activate" && order.isTest) {
            orderStatus.text = getString(R.string.order_test_locked)
            return
        }
        val pending = pendingOrderAction
        if (pending?.first != order.id || pending.second != action) {
            pendingOrderAction = order.id to action
            renderOrders(filteredOrders())
            return
        }
        orderBusy = true
        orderStatus.text = when (action) {
            "activate" -> "Mengaktifkan…"
            "reopen" -> "Membuka kembali…"
            else -> "Membatalkan…"
        }
        executor.execute {
            val result = OwnerApi.mutateOrder(
                this,
                originUrl(),
                order.id,
                action,
                getString(R.string.cancel_reason_app),
                allowExpired = action == "activate" && order.status == "expired",
            )
            runOnUiThread {
                orderBusy = false
                pendingOrderAction = null
                orderStatus.text = result.message
                if (result.ok && action == "activate") showWorkshopTicket()
                loadOrders()
            }
        }
    }

    private fun showProof(order: OwnerOrder) {
        if (orderBusy) return
        orderBusy = true
        orderStatus.text = "Memuat bukti…"
        executor.execute {
            val result = OwnerApi.loadProof(this, originUrl(), order.id)
            runOnUiThread {
                orderBusy = false
                if (!result.ok) {
                    orderStatus.text = result.message
                    return@runOnUiThread
                }
                if (result.redirectUrl.isNotBlank()) {
                    openCustomTab(result.redirectUrl)
                    orderStatus.text = "Bukti eksternal dibuka di browser."
                    return@runOnUiThread
                }
                val bytes = result.imageBytes
                val bitmap = if (bytes != null) BitmapFactory.decodeByteArray(bytes, 0, bytes.size) else null
                if (bitmap == null) {
                    orderStatus.text = "Bukti bukan gambar yang bisa ditampil."
                    return@runOnUiThread
                }
                val image = ImageView(this)
                image.setImageBitmap(bitmap)
                image.adjustViewBounds = true
                image.contentDescription = "Bukti bayar ${order.id}"
                AlertDialog.Builder(this)
                    .setTitle(order.id)
                    .setView(image)
                    .setPositiveButton("Tutup", null)
                    .show()
                orderStatus.text = "Bukti ${order.id} ditampil. Cek mutasi sebelum aktifkan."
            }
        }
    }

    private fun showWorkshopTicket() {
        AlertDialog.Builder(this)
            .setTitle(R.string.workshop_title)
            .setMessage(R.string.workshop_body)
            .setPositiveButton("Tutup", null)
            .show()
    }

    private fun loadOps() {
        if (!OwnerSession.isLoggedIn(this) || orderBusy) return
        orderBusy = true
        opsRefreshButton.isEnabled = false
        opsSummary.text = getString(R.string.ops_loading)
        orderStatus.text = getString(R.string.ops_loading)
        executor.execute {
            val result = OwnerApi.loadOps(this, originUrl())
            runOnUiThread {
                orderBusy = false
                opsRefreshButton.isEnabled = true
                if (!result.ok) {
                    orderStatus.text = result.message
                    if (!OwnerSession.isLoggedIn(this)) renderOrderDesk()
                    return@runOnUiThread
                }
                paymentActive = result.flag
                vacationOn = result.message == "vacation_on"
                opsSummary.text = result.text
                opsPaymentButton.text = getString(if (paymentActive) R.string.ops_pause_payment else R.string.ops_resume_payment)
                opsVacationButton.text = getString(if (vacationOn) R.string.ops_vacation_off else R.string.ops_vacation_on)
                lastCoupons = result.coupons.filter { !it.archived }
                renderCoupons()
                orderStatus.text = "Operasi dimuat. Telegram tetap cadangan."
            }
        }
    }

    private fun renderCoupons() {
        opsCouponList.removeAllViews()
        lastCoupons.forEach { coupon ->
            val button = com.google.android.material.button.MaterialButton(this)
            val disc = if (coupon.kind == "percent") "${coupon.value}%" else WebhookResult.formatRupiah(coupon.value)
            val state = if (coupon.isActive) "aktif" else "mati"
            button.text = "${coupon.code}  ·  $disc  ·  $state"
            button.isAllCaps = false
            button.setTextColor(getColor(R.color.ink))
            button.backgroundTintList = android.content.res.ColorStateList.valueOf(getColor(R.color.bg))
            button.setOnClickListener { toggleCoupon(coupon) }
            opsCouponList.addView(button)
        }
    }

    private fun onOpsPayment() {
        val next = if (paymentActive) "pause" else "resume"
        if (pendingOpsAction != next) {
            pendingOpsAction = next
            orderStatus.text = if (paymentActive) {
                "Ketuk sekali lagi untuk menjeda checkout."
            } else {
                "Ketuk sekali lagi untuk menyalakan checkout."
            }
            return
        }
        pendingOpsAction = null
        runOps { OwnerApi.setPaymentActive(this, originUrl(), !paymentActive) }
    }

    private fun onOpsVacation() {
        val next = if (vacationOn) "vacation_off" else "vacation_on"
        if (pendingOpsAction != next) {
            pendingOpsAction = next
            orderStatus.text = "Ketuk sekali lagi untuk mengubah mode cuti."
            return
        }
        pendingOpsAction = null
        val message = opsVacationMessage.text.toString()
        runOps { OwnerApi.setVacation(this, originUrl(), !vacationOn, message) }
    }

    private fun saveWhatsapp() {
        val number = opsWhatsapp.text.toString().trim()
        runOps { OwnerApi.setWhatsapp(this, originUrl(), number) }
    }

    private fun createCoupon() {
        val raw = opsCouponInput.text.toString()
        runOps { OwnerApi.createCoupon(this, originUrl(), raw) }
    }

    private fun toggleCoupon(coupon: OwnerCoupon) {
        runOps { OwnerApi.toggleCoupon(this, originUrl(), coupon) }
    }

    private fun runOps(block: () -> OwnerApiResult) {
        if (orderBusy) return
        orderBusy = true
        executor.execute {
            val result = block()
            runOnUiThread {
                orderBusy = false
                orderStatus.text = result.message
                if (result.ok) loadOps()
            }
        }
    }

    private fun openCustomTab(url: String) {
        try {
            CustomTabsIntent.Builder().build().launchUrl(this, Uri.parse(url))
        } catch (_: Exception) {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }
    }

    private fun openNotificationSettings() {
        startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
    }

    private fun openAppSettings() {
        startActivity(
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.parse("package:$packageName")
            },
        )
    }

    private fun requestBatteryExemption() {
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:$packageName")
        }
        try {
            startActivity(intent)
        } catch (_: Exception) {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        }
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT < 33) return
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return
        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 33)
    }

    private fun testConnection() {
        if (fieldsDifferFromSaved()) {
            settingsResult.text = "Tes ditahan. Simpan dulu. Kolom berbeda dari yang tersimpan."
            return
        }
        val url = prefs.getString(QrisDetectStore.KEY_URL, "")?.trim().orEmpty()
        val secret = prefs.getString(QrisDetectStore.KEY_SECRET, "")?.trim().orEmpty()
        if (url.isEmpty() || secret.isEmpty()) {
            settingsResult.text = "Tes ditahan. Simpan URL dan secret dulu."
            return
        }
        if (!url.startsWith("https://")) {
            settingsResult.text = "Tes ditahan. URL tersimpan harus https://"
            return
        }
        testButton.isEnabled = false
        settingsResult.text = getString(R.string.testing)
        val payload = JSONObject()
            .put("packageName", QrisDetectStore.TEST_PACKAGE)
            .put("title", "Tes koneksi QRIS Detect")
            .put("text", "Tes koneksi. Bukan pembayaran.")
            .put("postedAt", Instant.now().toString())
            .toString()
        executor.execute {
            val result = QrisDetectStore.postJson(url, secret, payload)
            val detail = if (result.ok) {
                "${result.summary()}\nTes tidak menandai order. Jika URL dan secret benar, server menerima tes ini."
            } else {
                result.summary()
            }
            QrisDetectStore.writeLast(prefs, QrisDetectStore.KIND_TEST, detail)
            runOnUiThread {
                testButton.isEnabled = true
                settingsResult.text = detail
                renderLiveData()
            }
        }
    }

    companion object {
        const val DEFAULT_URL = "https://makeitbetter.my.id/api/billing/qris-detect"
        private const val FILTER_ALL = "all"
        private const val FILTER_SUCCESS = "success"
        private const val FILTER_TEST = "test"
        private const val FILTER_FAILED = "failed"
        private const val FILTER_WAIT = "wait"
        private const val FILTER_PAY = "pay"
        private const val FILTER_EXPIRED = "expired"
        private const val FILTER_CANCELED = "canceled"
        private const val MODE_KASIR = "kasir"
        private const val MODE_OPS = "ops"
    }
}
