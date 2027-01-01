package id.makeitbetter.qrisdetect

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL

data class OwnerOrder(
    val id: String,
    val buyerName: String,
    val buyerWhatsapp: String,
    val desiredSlug: String,
    val amount: Int,
    val status: String,
    val qrisDetectedAt: String,
    val proofUrl: String,
    val isTest: Boolean,
    val updatedAt: String,
)

data class OwnerCoupon(
    val id: String,
    val code: String,
    val kind: String,
    val value: Int,
    val minSubtotal: Int,
    val maxDiscount: Int?,
    val appliesTo: String?,
    val startsAt: String?,
    val endsAt: String?,
    val maxRedemptions: Int?,
    val maxPerEmail: Int?,
    val isActive: Boolean,
    val note: String?,
    val archived: Boolean,
    val redeemedCount: Int,
)

data class OwnerApiResult(
    val ok: Boolean,
    val message: String,
    val orders: List<OwnerOrder> = emptyList(),
    val coupons: List<OwnerCoupon> = emptyList(),
    val text: String = "",
    val flag: Boolean = false,
    val imageBytes: ByteArray? = null,
    val redirectUrl: String = "",
)

object OwnerSession {
    private const val PREFS = "qris_owner_session"
    private const val KEY_AUTH = "site_user_token"
    private const val KEY_CSRF = "csrf_token"
    private const val KEY_EMAIL = "email"

    fun prefs(context: Context): SharedPreferences {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    }

    fun isLoggedIn(context: Context): Boolean {
        return prefs(context).getString(KEY_AUTH, "").orEmpty().isNotBlank()
    }

    fun email(context: Context): String {
        return prefs(context).getString(KEY_EMAIL, "").orEmpty()
    }

    fun save(context: Context, auth: String, csrf: String, email: String) {
        prefs(context).edit()
            .putString(KEY_AUTH, auth)
            .putString(KEY_CSRF, csrf)
            .putString(KEY_EMAIL, email)
            .apply()
    }

    fun saveCsrf(context: Context, csrf: String) {
        if (csrf.isBlank()) return
        prefs(context).edit().putString(KEY_CSRF, csrf).apply()
    }

    fun clear(context: Context) {
        prefs(context).edit().clear().apply()
    }

    fun cookieHeader(context: Context): String {
        val store = prefs(context)
        val auth = store.getString(KEY_AUTH, "").orEmpty()
        val csrf = store.getString(KEY_CSRF, "").orEmpty()
        return listOfNotNull(
            auth.takeIf { it.isNotBlank() }?.let { "site_user_token=$it" },
            csrf.takeIf { it.isNotBlank() }?.let { "csrf_token=$it" },
        ).joinToString("; ")
    }

    fun csrf(context: Context): String {
        return prefs(context).getString(KEY_CSRF, "").orEmpty()
    }
}

object OwnerApi {
    fun originFromWebhook(webhookUrl: String): String {
        return try {
            val uri = URI(webhookUrl.trim())
            val scheme = uri.scheme ?: "https"
            val host = uri.host ?: return "https://makeitbetter.my.id"
            if (uri.port > 0) "$scheme://$host:${uri.port}" else "$scheme://$host"
        } catch (_: Exception) {
            "https://makeitbetter.my.id"
        }
    }

    fun login(context: Context, origin: String, email: String, password: String): OwnerApiResult {
        val body = JSONObject().put("email", email).put("password", password).toString()
        val response = request(context, origin, "POST", "/api/auth/login", body, withAuth = false)
        if (!response.ok) return OwnerApiResult(false, response.message)
        val auth = response.cookies["site_user_token"].orEmpty()
        val csrf = response.cookies["csrf_token"].orEmpty()
        if (auth.isBlank() || csrf.isBlank()) {
            return OwnerApiResult(false, "Login berhasil, tetapi sesi tidak tersimpan. Coba lagi.")
        }
        OwnerSession.save(context, auth, csrf, email)
        return OwnerApiResult(true, "Masuk sebagai $email")
    }

    fun refreshSession(context: Context, origin: String): OwnerApiResult {
        val response = request(context, origin, "GET", "/api/auth/check-auth", null, withAuth = true)
        val csrf = response.cookies["csrf_token"].orEmpty()
        if (csrf.isNotBlank()) OwnerSession.saveCsrf(context, csrf)
        if (!response.ok) return OwnerApiResult(false, response.message)
        val authenticated = try {
            JSONObject(response.body).optBoolean("authenticated", false)
        } catch (_: Exception) {
            false
        }
        if (!authenticated) {
            OwnerSession.clear(context)
            return OwnerApiResult(false, "Sesi habis. Masuk lagi.")
        }
        return OwnerApiResult(true, "Sesi aktif")
    }

    fun listWaitingOrders(context: Context, origin: String): OwnerApiResult {
        return listOrders(context, origin, "waiting_verification")
    }

    fun listOrders(context: Context, origin: String, status: String? = null): OwnerApiResult {
        val session = refreshSession(context, origin)
        if (!session.ok) return session
        val query = if (status.isNullOrBlank()) {
            "/api/admin/orders?limit=100"
        } else {
            "/api/admin/orders?status=$status&limit=100"
        }
        val response = request(context, origin, "GET", query, null, withAuth = true)
        if (!response.ok) return OwnerApiResult(false, response.message)
        return try {
            val json = JSONObject(response.body)
            if (!json.optBoolean("success", false)) {
                return OwnerApiResult(false, json.optString("error", "Gagal memuat order."))
            }
            OwnerApiResult(true, "Order dimuat", parseOrders(json.optJSONArray("orders")))
        } catch (_: Exception) {
            OwnerApiResult(false, "Balasan daftar order tidak terbaca.")
        }
    }

    fun mutateOrder(
        context: Context,
        origin: String,
        orderId: String,
        action: String,
        cancelReason: String = "",
        allowExpired: Boolean = false,
    ): OwnerApiResult {
        val session = refreshSession(context, origin)
        if (!session.ok) return session
        val payload = JSONObject()
            .put("orderId", orderId)
            .put("action", action)
        if (action == "cancel") payload.put("cancelReason", cancelReason)
        if (action == "activate" && allowExpired) payload.put("allowExpired", true)
        val response = request(
            context,
            origin,
            "POST",
            "/api/admin/orders",
            payload.toString(),
            withAuth = true,
            withCsrf = true,
        )
        if (!response.ok) return OwnerApiResult(false, response.message)
        return try {
            val json = JSONObject(response.body)
            if (!json.optBoolean("success", false)) {
                OwnerApiResult(false, json.optString("error", "Aksi order gagal."))
            } else {
                OwnerApiResult(true, json.optString("message", "Order diperbarui."))
            }
        } catch (_: Exception) {
            OwnerApiResult(false, "Balasan aksi order tidak terbaca.")
        }
    }

    fun loadProof(context: Context, origin: String, orderId: String): OwnerApiResult {
        val session = refreshSession(context, origin)
        if (!session.ok) return session
        val response = requestBytes(
            context,
            origin,
            "/api/billing/orders/$orderId/proof",
        )
        if (response.redirectUrl.isNotBlank()) {
            return OwnerApiResult(true, "Bukti eksternal", redirectUrl = response.redirectUrl)
        }
        if (!response.ok) return OwnerApiResult(false, response.message)
        if (response.bytes == null || response.bytes.isEmpty()) {
            return OwnerApiResult(false, "Bukti kosong.")
        }
        return OwnerApiResult(true, "Bukti dimuat", imageBytes = response.bytes)
    }

    fun loadOps(context: Context, origin: String): OwnerApiResult {
        val session = refreshSession(context, origin)
        if (!session.ok) return session
        val pricing = request(context, origin, "GET", "/api/admin/pricing", null, withAuth = true)
        val payment = request(context, origin, "GET", "/api/admin/payment-config", null, withAuth = true)
        val coupons = request(context, origin, "GET", "/api/admin/coupons", null, withAuth = true)
        val vacation = request(context, origin, "GET", "/api/admin/vacation", null, withAuth = true)
        val health = request(context, origin, "GET", "/api/health", null, withAuth = false)
        val activated = listOrders(context, origin, "activated")
        if (!activated.ok) return activated
        val pendingPay = listOrders(context, origin, "pending_payment")
        val waiting = listOrders(context, origin, "waiting_verification")
        val lines = mutableListOf<String>()
        try {
            if (health.ok) {
                val json = JSONObject(health.body)
                lines.add("Situs: ${json.optString("status", "?")} · versi ${json.optString("version", "?")}")
            } else {
                lines.add("Situs: ${health.message}")
            }
            if (pricing.ok) {
                val json = JSONObject(pricing.body)
                lines.add("Harga dasar: ${WebhookResult.formatRupiah(json.optInt("basePrice"))}")
                val wa = json.optString("adminWhatsapp").trim()
                lines.add(if (wa.isBlank() || wa == "null") "WA owner: kosong" else "WA owner: $wa")
            } else {
                lines.add("Harga: ${pricing.message}")
            }
            var paymentActive = false
            if (payment.ok) {
                val config = JSONObject(payment.body).optJSONObject("config")
                paymentActive = config?.optBoolean("isActive", false) == true
                lines.add(if (paymentActive) "Checkout: aktif" else "Checkout: dijeda")
            } else {
                lines.add("Checkout: ${payment.message}")
            }
            var vacationOn = false
            if (vacation.ok) {
                val config = JSONObject(vacation.body).optJSONObject("config")
                vacationOn = config?.optBoolean("enabled", false) == true
                val message = config?.optString("message").orEmpty()
                lines.add(if (vacationOn) "Mode cuti: aktif. $message" else "Mode cuti: nonaktif")
            } else {
                lines.add("Mode cuti: ${vacation.message}")
            }
            val revenue = summarizeRevenue(activated.orders)
            lines.add(revenue)
            lines.add(
                "Antrean: ${waiting.orders.size} menunggu verifikasi · ${pendingPay.orders.size} belum bayar",
            )
            val couponList = if (coupons.ok) parseCoupons(JSONObject(coupons.body).optJSONArray("coupons")) else emptyList()
            return OwnerApiResult(
                ok = true,
                message = if (vacationOn) "vacation_on" else "ops",
                coupons = couponList,
                text = lines.joinToString("\n"),
                flag = paymentActive,
            )
        } catch (_: Exception) {
            return OwnerApiResult(false, "Balasan operasi tidak terbaca.")
        }
    }

    fun setPaymentActive(context: Context, origin: String, active: Boolean): OwnerApiResult {
        val session = refreshSession(context, origin)
        if (!session.ok) return session
        val body = JSONObject().put("isActive", active).toString()
        val response = request(
            context,
            origin,
            "PUT",
            "/api/admin/payment-config",
            body,
            withAuth = true,
            withCsrf = true,
        )
        if (!response.ok) return OwnerApiResult(false, response.message)
        return OwnerApiResult(true, if (active) "Pembayaran checkout dinyalakan." else "Pembayaran checkout dijeda.")
    }

    fun setVacation(context: Context, origin: String, enabled: Boolean, message: String): OwnerApiResult {
        val session = refreshSession(context, origin)
        if (!session.ok) return session
        val body = JSONObject().put("enabled", enabled).put("message", message).toString()
        val response = request(
            context,
            origin,
            "PUT",
            "/api/admin/vacation",
            body,
            withAuth = true,
            withCsrf = true,
        )
        if (!response.ok) return OwnerApiResult(false, response.message)
        return try {
            val json = JSONObject(response.body)
            OwnerApiResult(true, json.optString("message", "Mode cuti diperbarui."))
        } catch (_: Exception) {
            OwnerApiResult(true, "Mode cuti diperbarui.")
        }
    }

    fun setWhatsapp(context: Context, origin: String, number: String): OwnerApiResult {
        val session = refreshSession(context, origin)
        if (!session.ok) return session
        val body = JSONObject().put("adminWhatsapp", number).toString()
        val response = request(
            context,
            origin,
            "PUT",
            "/api/admin/pricing",
            body,
            withAuth = true,
            withCsrf = true,
        )
        if (!response.ok) return OwnerApiResult(false, response.message)
        return OwnerApiResult(true, "Nomor WhatsApp owner disimpan.")
    }

    fun createCoupon(context: Context, origin: String, raw: String): OwnerApiResult {
        val tokens = raw.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
        if (tokens.size < 2) {
            return OwnerApiResult(false, "Format: KODE 20% atau KODE 50000 10")
        }
        val code = tokens[0]
        val amountRaw = tokens[1]
        val percent = amountRaw.endsWith("%")
        val numeric = amountRaw.replace("%", "").replace(".", "").replace(",", "").toIntOrNull()
            ?: return OwnerApiResult(false, "Nilai diskon tidak valid.")
        val quota = tokens.getOrNull(2)?.replace(".", "")?.replace(",", "")?.toIntOrNull()
        val session = refreshSession(context, origin)
        if (!session.ok) return session
        val payload = JSONObject()
            .put("action", "create")
            .put("code", code)
            .put("kind", if (percent) "percent" else "fixed")
            .put("value", numeric)
            .put("minSubtotal", 0)
            .put("isActive", true)
            .put("note", "Dibuat dari QRIS Detect")
        if (quota != null) payload.put("maxRedemptions", quota)
        val response = request(
            context,
            origin,
            "POST",
            "/api/admin/coupons",
            payload.toString(),
            withAuth = true,
            withCsrf = true,
        )
        if (!response.ok) return OwnerApiResult(false, response.message)
        return try {
            val json = JSONObject(response.body)
            if (!json.optBoolean("success", false)) {
                OwnerApiResult(false, json.optString("error", "Gagal membuat kupon."))
            } else {
                OwnerApiResult(true, json.optString("message", "Kupon dibuat."))
            }
        } catch (_: Exception) {
            OwnerApiResult(false, "Balasan kupon tidak terbaca.")
        }
    }

    fun toggleCoupon(context: Context, origin: String, coupon: OwnerCoupon): OwnerApiResult {
        val session = refreshSession(context, origin)
        if (!session.ok) return session
        val payload = JSONObject()
            .put("action", "update")
            .put("id", coupon.id)
            .put("code", coupon.code)
            .put("kind", coupon.kind)
            .put("value", coupon.value)
            .put("minSubtotal", coupon.minSubtotal)
            .put("isActive", !coupon.isActive)
        if (coupon.maxDiscount != null) payload.put("maxDiscount", coupon.maxDiscount)
        if (!coupon.appliesTo.isNullOrBlank()) {
            try {
                payload.put("appliesTo", org.json.JSONArray(coupon.appliesTo))
            } catch (_: Exception) {
                payload.put("appliesTo", coupon.appliesTo)
            }
        }
        if (!coupon.startsAt.isNullOrBlank()) payload.put("startsAt", coupon.startsAt)
        if (!coupon.endsAt.isNullOrBlank()) payload.put("endsAt", coupon.endsAt)
        if (coupon.maxRedemptions != null) payload.put("maxRedemptions", coupon.maxRedemptions)
        if (coupon.maxPerEmail != null) payload.put("maxPerEmail", coupon.maxPerEmail)
        if (!coupon.note.isNullOrBlank()) payload.put("note", coupon.note)
        val response = request(
            context,
            origin,
            "POST",
            "/api/admin/coupons",
            payload.toString(),
            withAuth = true,
            withCsrf = true,
        )
        if (!response.ok) return OwnerApiResult(false, response.message)
        return OwnerApiResult(true, if (coupon.isActive) "Kupon ${coupon.code} dimatikan." else "Kupon ${coupon.code} dinyalakan.")
    }

    fun logout(context: Context) {
        OwnerSession.clear(context)
    }

    private fun summarizeRevenue(orders: List<OwnerOrder>): String {
        val zone = java.time.ZoneId.of("Asia/Jakarta")
        val today = java.time.LocalDate.now(zone)
        val monthStart = today.withDayOfMonth(1)
        var todayCount = 0
        var todaySum = 0
        var monthCount = 0
        var monthSum = 0
        var allSum = 0
        for (order in orders) {
            allSum += order.amount
            val day = try {
                java.time.Instant.parse(order.updatedAt).atZone(zone).toLocalDate()
            } catch (_: Exception) {
                null
            } ?: continue
            if (day == today) {
                todayCount += 1
                todaySum += order.amount
            }
            if (!day.isBefore(monthStart)) {
                monthCount += 1
                monthSum += order.amount
            }
        }
        return "Omzet aktif: hari ini $todayCount · ${WebhookResult.formatRupiah(todaySum)}; " +
            "bulan ini $monthCount · ${WebhookResult.formatRupiah(monthSum)}; " +
            "total ${orders.size} · ${WebhookResult.formatRupiah(allSum)}"
    }

    private fun parseOrders(array: JSONArray?): List<OwnerOrder> {
        if (array == null) return emptyList()
        return buildList {
            for (index in 0 until array.length()) {
                val obj = array.optJSONObject(index) ?: continue
                val id = obj.optString("id").trim()
                if (id.isBlank()) continue
                add(
                    OwnerOrder(
                        id = id,
                        buyerName = obj.optString("buyer_name").trim(),
                        buyerWhatsapp = obj.optString("buyer_whatsapp").trim(),
                        desiredSlug = obj.optString("desired_slug").trim(),
                        amount = obj.optInt("amount"),
                        status = obj.optString("status").trim(),
                        qrisDetectedAt = obj.optString("qris_detected_at").trim(),
                        proofUrl = obj.optString("payment_proof_url").trim(),
                        isTest = obj.optInt("is_test") == 1,
                        updatedAt = obj.optString("updated_at").trim(),
                    ),
                )
            }
        }
    }

    private fun parseCoupons(array: JSONArray?): List<OwnerCoupon> {
        if (array == null) return emptyList()
        return buildList {
            for (index in 0 until array.length()) {
                val obj = array.optJSONObject(index) ?: continue
                val id = obj.optString("id").trim()
                if (id.isBlank()) continue
                add(
                    OwnerCoupon(
                        id = id,
                        code = obj.optString("code").trim(),
                        kind = obj.optString("kind").trim(),
                        value = obj.optInt("value"),
                        minSubtotal = obj.optInt("min_subtotal"),
                        maxDiscount = if (obj.isNull("max_discount")) null else obj.optInt("max_discount"),
                        appliesTo = obj.optString("applies_to").takeIf { it.isNotBlank() && it != "null" },
                        startsAt = obj.optString("starts_at").takeIf { it.isNotBlank() && it != "null" },
                        endsAt = obj.optString("ends_at").takeIf { it.isNotBlank() && it != "null" },
                        maxRedemptions = if (obj.isNull("max_redemptions")) null else obj.optInt("max_redemptions"),
                        maxPerEmail = if (obj.isNull("max_per_email")) null else obj.optInt("max_per_email"),
                        isActive = obj.optInt("is_active") == 1,
                        note = obj.optString("note").takeIf { it.isNotBlank() && it != "null" },
                        archived = obj.optString("archived_at").isNotBlank() && obj.optString("archived_at") != "null",
                        redeemedCount = obj.optInt("redeemed_count"),
                    ),
                )
            }
        }
    }

    private data class HttpResult(
        val ok: Boolean,
        val message: String,
        val body: String,
        val cookies: Map<String, String>,
    )

    private data class ByteResult(
        val ok: Boolean,
        val message: String,
        val bytes: ByteArray?,
        val redirectUrl: String,
    )

    private fun request(
        context: Context,
        origin: String,
        method: String,
        path: String,
        body: String?,
        withAuth: Boolean,
        withCsrf: Boolean = false,
    ): HttpResult {
        var connection: HttpURLConnection? = null
        return try {
            connection = (URL(origin.trimEnd('/') + path).openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = 15000
                readTimeout = 15000
                setRequestProperty("Accept", "application/json")
                if (withAuth) {
                    val cookie = OwnerSession.cookieHeader(context)
                    if (cookie.isNotBlank()) setRequestProperty("Cookie", cookie)
                }
                if (withCsrf) {
                    val csrf = OwnerSession.csrf(context)
                    if (csrf.isNotBlank()) setRequestProperty("x-csrf-token", csrf)
                }
                if (body != null) {
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                }
            }
            if (body != null) {
                OutputStreamWriter(connection.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(body)
                }
            }
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.readText().orEmpty()
            val cookies = readCookies(connection)
            if (code in 200..299) {
                HttpResult(true, "OK", text, cookies)
            } else {
                HttpResult(false, errorMessage(code, text), text, cookies)
            }
        } catch (error: Exception) {
            HttpResult(false, "Gagal jaringan: ${error.message ?: error.javaClass.simpleName}", "", emptyMap())
        } finally {
            connection?.disconnect()
        }
    }

    private fun requestBytes(context: Context, origin: String, path: String): ByteResult {
        var connection: HttpURLConnection? = null
        return try {
            connection = (URL(origin.trimEnd('/') + path).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 15000
                readTimeout = 20000
                instanceFollowRedirects = false
                val cookie = OwnerSession.cookieHeader(context)
                if (cookie.isNotBlank()) setRequestProperty("Cookie", cookie)
            }
            val code = connection.responseCode
            if (code in 300..399) {
                val location = connection.getHeaderField("Location").orEmpty()
                return ByteResult(true, "Alihan", null, location)
            }
            if (code !in 200..299) {
                val text = connection.errorStream?.bufferedReader(Charsets.UTF_8)?.readText().orEmpty()
                return ByteResult(false, errorMessage(code, text), null, "")
            }
            val bytes = connection.inputStream.use { it.readBytes() }
            ByteResult(true, "OK", bytes, "")
        } catch (error: Exception) {
            ByteResult(false, "Gagal jaringan: ${error.message ?: error.javaClass.simpleName}", null, "")
        } finally {
            connection?.disconnect()
        }
    }

    private fun readCookies(connection: HttpURLConnection): Map<String, String> {
        val headers = connection.headerFields["Set-Cookie"] ?: connection.headerFields["set-cookie"] ?: return emptyMap()
        val cookies = mutableMapOf<String, String>()
        for (header in headers) {
            val pair = header.substringBefore(';')
            val name = pair.substringBefore('=').trim()
            val value = pair.substringAfter('=', "").trim()
            if (name.isNotBlank() && value.isNotBlank()) cookies[name] = value
        }
        return cookies
    }

    private fun errorMessage(code: Int, body: String): String {
        val fromJson = try {
            val json = JSONObject(body)
            json.optString("error").ifBlank { json.optString("message") }
        } catch (_: Exception) {
            ""
        }
        if (fromJson.isNotBlank() && fromJson != "null") return fromJson
        return when (code) {
            401 -> "Sesi owner tidak sah. Masuk lagi."
            403 -> "Permintaan ditolak. Masuk lagi, lalu coba sekali lagi."
            404 -> "Fitur ini belum ada di situs. Deploy dulu jika baru ditambah."
            429 -> "Terlalu banyak percobaan. Tunggu sebentar."
            else -> "Server membalas HTTP $code."
        }
    }
}
