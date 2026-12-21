package org.hearth.family.kids

import android.app.AppOpsManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.admin.DevicePolicyManager
import android.app.usage.UsageStatsManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.BatteryManager
import android.os.Build
import android.os.UserManager
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.security.SecureRandom
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/**
 * Everything that makes Hearth Kids a controlled phone: the parent PIN, the rules a parent set, screen-time counting,
 * and (when this app is the device owner) the lock-down itself. Without device-owner status the launcher still works,
 * but Android lets the child leave it, so the dashboard shows "not fully managed".
 */
object Guard {
    private const val PREFS = "hearth_kids"
    private fun p(ctx: Context) = ctx.getSharedPreferences(PREFS, 0)
    private fun dpm(ctx: Context) = ctx.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    private fun admin(ctx: Context) = ComponentName(ctx, AdminReceiver::class.java)
    fun owner(ctx: Context) = dpm(ctx).isDeviceOwnerApp(ctx.packageName)

    /* ---------- parent PIN ---------- */
    private fun hash(pin: String, salt: ByteArray): String = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec(pin.toCharArray(), salt, 60000, 256)).encoded.joinToString("") { "%02x".format(it) }
    fun hasPin(ctx: Context) = p(ctx).getString("pin", "")!!.isNotEmpty()
    fun setPin(ctx: Context, pin: String): String {
        if (!Regex("\\d{4,8}").matches(pin)) return "Use 4 to 8 digits."
        val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        p(ctx).edit().putString("salt", Base64.encodeToString(salt, Base64.NO_WRAP)).putString("pin", hash(pin, salt)).putInt("tries", 0).apply(); return ""
    }
    /** "ok", "bad", or "wait:N" seconds after five wrong tries in a row. */
    fun check(ctx: Context, pin: String): String {
        val sp = p(ctx)
        val now = System.currentTimeMillis()
        if (sp.getLong("lockUntil", 0L) > now) return "wait:" + (sp.getLong("lockUntil", 0L) - now) / 1000
        if (!hasPin(ctx)) return "bad"
        val ok = hash(pin, Base64.decode(sp.getString("salt", ""), Base64.NO_WRAP)) == sp.getString("pin", "")
        if (ok) { sp.edit().putInt("tries", 0).apply(); return "ok" }
        val t = sp.getInt("tries", 0) + 1
        sp.edit().putInt("tries", if (t >= 5) 0 else t).putLong("lockUntil", if (t >= 5) now + 300_000L else 0L).apply()
        return if (t >= 5) "wait:300" else "bad"
    }

    /* ---------- the family's server: sign-in, rules, reports ---------- */
    fun session(ctx: Context): JSONObject? = try { JSONObject(p(ctx).getString("session", "")!!).takeIf { it.optString("url").startsWith("https://") && it.optString("token").isNotEmpty() } } catch (_: Exception) { null }
    fun saveSession(ctx: Context, json: String) { p(ctx).edit().putString("session", json).apply() }
    fun cfg(ctx: Context): JSONObject = try { JSONObject(p(ctx).getString("cfg", "{}")!!) } catch (_: Exception) { JSONObject() }
    private fun cfgApps(ctx: Context): List<JSONObject> = cfg(ctx).optJSONArray("apps").let { a -> (0 until (a?.length() ?: 0)).map { a!!.getJSONObject(it) } }
    fun contacts(ctx: Context): JSONArray = cfg(ctx).optJSONArray("contacts") ?: JSONArray()
    private fun digits(s: String) = s.filter { it.isDigit() }.takeLast(10)
    fun approved(ctx: Context, phone: String): Boolean = (0 until contacts(ctx).length()).any { digits(contacts(ctx).getJSONObject(it).optString("t")) == digits(phone) && digits(phone).length >= 3 }

    private fun call(ctx: Context, method: String, path: String, body: String?): String? {
        val s = session(ctx) ?: return null
        val c = URL("${s.getString("url").trimEnd('/')}/api/h/${s.getString("code")}$path").openConnection() as HttpURLConnection
        return try {
            c.requestMethod = method; c.connectTimeout = 15000; c.readTimeout = 25000
            c.setRequestProperty("Authorization", "Bearer " + s.getString("token"))
            if (body != null) { c.doOutput = true; c.setRequestProperty("Content-Type", "application/json"); c.outputStream.use { it.write(body.toByteArray()) } }
            if (c.responseCode == 200) c.inputStream.bufferedReader().readText() else null
        } finally { c.disconnect() }
    }

    /** Pulls the parents' rules and any "Check now" request, then reports this phone's day. */
    @Synchronized
    fun sync(ctx: Context) {
        val s = session(ctx) ?: return
        call(ctx, "GET", "?only=kidcfg,pings", null)?.let { body ->
            val db = JSONObject(body).getJSONObject("db")
            val list = db.optJSONArray("kidcfg") ?: JSONArray()
            p(ctx).edit().putString("cfg", if (list.length() > 0) list.getJSONObject(0).toString() else "{}").apply()
            val pings = db.optJSONArray("pings") ?: JSONArray()
            val done = p(ctx).getStringSet("pinged", emptySet())!!.toMutableSet()
            for (i in 0 until pings.length()) {
                val g = pings.getJSONObject(i)
                if (!g.optBoolean("force") || g.optBoolean("del") || done.contains(g.getString("id")) || System.currentTimeMillis() - g.optLong("u") > 24 * 3600_000L) continue
                if (answerPing(ctx, g)) done.add(g.getString("id"))
            }
            p(ctx).edit().putStringSet("pinged", done.toList().takeLast(100).toSet()).apply()
        }
        enforce(ctx)
        val rec = JSONObject().put("seen", System.currentTimeMillis()).put("u", System.currentTimeMillis()).put("device", device(ctx)).put("installed", installed(ctx)).put("usage", usage(ctx))
        call(ctx, "PUT", "", JSONObject().put("db", JSONObject().put("kidstats", JSONArray().put(rec))).toString())
    }

    private fun device(ctx: Context): JSONObject {
        val b = ctx.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val pct = b?.let { it.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) * 100 / maxOf(1, it.getIntExtra(BatteryManager.EXTRA_SCALE, 100)) } ?: -1
        val st = b?.getIntExtra(BatteryManager.EXTRA_STATUS, 0)
        return JSONObject().put("model", Build.MANUFACTURER.replaceFirstChar { it.uppercase() } + " " + Build.MODEL).put("os", Build.VERSION.RELEASE).put("battery", pct)
            .put("charging", st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL).put("mode", if (owner(ctx)) "managed" else "soft")
    }

    /* ---------- apps and screen time ---------- */
    private fun launchables(ctx: Context) = ctx.packageManager.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0).map { it.activityInfo.packageName to it.loadLabel(ctx.packageManager).toString() }.filter { it.first != ctx.packageName }.distinctBy { it.first }.sortedBy { it.second.lowercase() }
    private fun installed(ctx: Context) = JSONArray().also { a -> launchables(ctx).forEach { a.put(JSONObject().put("p", it.first).put("l", it.second)) } }
    fun usageAccess(ctx: Context) = (ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager).checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), ctx.packageName) == AppOpsManager.MODE_ALLOWED
    private fun dayStart(back: Int) = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, -back); set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0) }.timeInMillis
    /** Minutes in the foreground per app, for one day (0 = today). */
    private fun usageDay(ctx: Context, back: Int): Map<String, Int> {
        if (!usageAccess(ctx)) return emptyMap()
        val end = if (back == 0) System.currentTimeMillis() else dayStart(back - 1)
        return (ctx.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager).queryAndAggregateUsageStats(dayStart(back), end).mapValues { (it.value.totalTimeInForeground / 60000).toInt() }.filter { it.value > 0 && it.key != ctx.packageName }
    }
    fun usageToday(ctx: Context) = usageDay(ctx, 0)
    private fun usage(ctx: Context) = JSONObject().also { o -> for (d in 0..6) { val m = usageDay(ctx, d); if (m.isNotEmpty()) o.put(SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(dayStart(d))), JSONObject(m)) } }
    private val icons = HashMap<String, String>()
    private fun icon(ctx: Context, pkg: String): String = icons.getOrPut(pkg) {
        try {
            val d = ctx.packageManager.getApplicationIcon(pkg)
            val bmp = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888)
            d.setBounds(0, 0, 96, 96); d.draw(Canvas(bmp))
            ByteArrayOutputStream().also { bmp.compress(Bitmap.CompressFormat.PNG, 90, it) }.toByteArray().let { Base64.encodeToString(it, Base64.NO_WRAP) }
        } catch (_: Exception) { "" }
    }
    /** What the launcher shows: the parent-approved apps that are installed, with time used and time allowed. */
    fun apps(ctx: Context): JSONArray {
        val use = usageToday(ctx)
        val have = launchables(ctx).toMap()
        val out = JSONArray()
        cfgApps(ctx).filter { have.containsKey(it.getString("p")) }.forEach { a -> out.put(JSONObject().put("p", a.getString("p")).put("l", have[a.getString("p")]).put("i", icon(ctx, a.getString("p"))).put("used", use[a.getString("p")] ?: 0).put("lim", a.optInt("lim"))) }
        return out
    }
    /** "" when the app was started, otherwise why not. The check happens here, not in the web page. */
    fun launch(ctx: Context, pkg: String): String {
        val a = cfgApps(ctx).firstOrNull { it.getString("p") == pkg } ?: return "That app is not allowed."
        bedtime(ctx)?.let { return "It is bedtime. Apps are back at $it." }
        if (a.optInt("lim") > 0 && (usageToday(ctx)[pkg] ?: 0) >= a.optInt("lim")) return "Time is up for today."
        val i = ctx.packageManager.getLaunchIntentForPackage(pkg) ?: return "That app is not installed."
        ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return ""
    }

    /* ---------- bedtime ---------- */
    private fun minutesOf(hhmm: String, fallback: Int): Int = try { hhmm.split(":").let { it[0].toInt() * 60 + it[1].toInt() } } catch (_: Exception) { fallback }
    /** The time bedtime ends ("07:00") while it is bedtime now, otherwise null. Works across midnight. */
    fun bedtime(ctx: Context): String? {
        val b = cfg(ctx).optJSONObject("bed") ?: return null
        if (!b.optBoolean("on")) return null
        val from = minutesOf(b.optString("from"), 21 * 60)
        val to = minutesOf(b.optString("to"), 7 * 60)
        val now = Calendar.getInstance().let { it.get(Calendar.HOUR_OF_DAY) * 60 + it.get(Calendar.MINUTE) }
        val inside = if (from <= to) now in from until to else now >= from || now < to
        return if (inside) b.optString("to", "07:00") else null
    }

    /* ---------- the lock-down ---------- */
    private val RESTRICT = listOf(UserManager.DISALLOW_CONFIG_WIFI, UserManager.DISALLOW_CONFIG_BLUETOOTH, UserManager.DISALLOW_BLUETOOTH, UserManager.DISALLOW_USB_FILE_TRANSFER, UserManager.DISALLOW_MOUNT_PHYSICAL_MEDIA,
        UserManager.DISALLOW_INSTALL_APPS, UserManager.DISALLOW_UNINSTALL_APPS, UserManager.DISALLOW_FACTORY_RESET, UserManager.DISALLOW_SAFE_BOOT, UserManager.DISALLOW_ADD_USER, UserManager.DISALLOW_CONFIG_MOBILE_NETWORKS,
        UserManager.DISALLOW_CONFIG_DATE_TIME, UserManager.DISALLOW_CONFIG_LOCATION, UserManager.DISALLOW_MODIFY_ACCOUNTS, UserManager.DISALLOW_APPS_CONTROL, UserManager.DISALLOW_CONFIG_VPN, UserManager.DISALLOW_NETWORK_RESET)
    fun parentUntil(ctx: Context) = p(ctx).getLong("parentUntil", 0L)
    private fun grant(ctx: Context) { val d = dpm(ctx); listOf("android.permission.CALL_PHONE", "android.permission.SEND_SMS", "android.permission.READ_SMS", "android.permission.ACCESS_FINE_LOCATION", "android.permission.ACCESS_COARSE_LOCATION", "android.permission.ACCESS_BACKGROUND_LOCATION", "android.permission.POST_NOTIFICATIONS")
        .forEach { try { d.setPermissionGrantState(admin(ctx), ctx.packageName, it, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED) } catch (_: Throwable) {} } }

    /** Applies the rules: restrictions, which apps may run, and which approved apps are paused because their time is up. */
    fun enforce(ctx: Context) {
        if (!owner(ctx)) return
        val d = dpm(ctx)
        val a = admin(ctx)
        if (parentUntil(ctx) > System.currentTimeMillis()) return   // a parent has the phone open
        if (parentUntil(ctx) != 0L) p(ctx).edit().putLong("parentUntil", 0L).apply()
        try {
            RESTRICT.forEach { try { d.addUserRestriction(a, it) } catch (_: Throwable) {} }
            val use = usageToday(ctx)
            val apps = cfgApps(ctx)
            val all = launchables(ctx).map { it.first }
            val dialer = try { ctx.getSystemService(android.telecom.TelecomManager::class.java).defaultDialerPackage } catch (_: Throwable) { null }
            d.setLockTaskPackages(a, (apps.map { it.getString("p") } + listOfNotNull(ctx.packageName, dialer)).toTypedArray())
            if (Build.VERSION.SDK_INT >= 28) d.setLockTaskFeatures(a, DevicePolicyManager.LOCK_TASK_FEATURE_HOME)
            val night = bedtime(ctx) != null   // at bedtime every approved app is paused, whatever its limit
            val over = apps.filter { night || (it.optInt("lim") > 0 && (use[it.getString("p")] ?: 0) >= it.optInt("lim")) }.map { it.getString("p") }.filter { all.contains(it) }
            val ok = apps.map { it.getString("p") }.filter { all.contains(it) && !over.contains(it) }
            if (over.isNotEmpty()) d.setPackagesSuspended(a, over.toTypedArray(), true)
            if (ok.isNotEmpty()) d.setPackagesSuspended(a, ok.toTypedArray(), false)
            d.addPersistentPreferredActivity(a, IntentFilter(Intent.ACTION_MAIN).apply { addCategory(Intent.CATEGORY_HOME); addCategory(Intent.CATEGORY_DEFAULT) }, ComponentName(ctx, KidsActivity::class.java))
            grant(ctx)
            filterWeb(ctx)
        } catch (_: Throwable) {}
    }

    /** Web filtering: a family DNS service (Private DNS, system-wide) set by the parent. It blocks adult and malicious sites in every app and browser that uses Android's DNS. */
    private fun filterWeb(ctx: Context) {
        if (Build.VERSION.SDK_INT < 29) return
        val web = cfg(ctx).optString("web")
        val host = when { web == "cloudflare" -> "family.cloudflare-dns.com"; web == "cleanbrowsing" -> "family-filter-dns.cleanbrowsing.org"; web.startsWith("host:") && Regex("[a-z0-9][a-z0-9.-]{3,200}").matches(web.drop(5).lowercase()) -> web.drop(5).lowercase(); else -> "" }
        if (host == p(ctx).getString("dns", "")) return
        val d = dpm(ctx)
        val r = if (host.isEmpty()) d.setGlobalPrivateDnsModeOpportunistic(admin(ctx)) else d.setGlobalPrivateDnsModeSpecifiedHost(admin(ctx), host)
        if (r == DevicePolicyManager.PRIVATE_DNS_SET_NO_ERROR) p(ctx).edit().putString("dns", host).apply()   // on an error (for example no network yet) the next minute tries again
    }

    /** A parent has entered the PIN: lift the restrictions for a while so Settings, Wi-Fi and devices can be changed. */
    fun openParent(ctx: Context, minutes: Int) {
        p(ctx).edit().putLong("parentUntil", System.currentTimeMillis() + minutes * 60_000L).apply()
        if (!owner(ctx)) return
        val d = dpm(ctx)
        val a = admin(ctx)
        RESTRICT.forEach { try { d.clearUserRestriction(a, it) } catch (_: Throwable) {} }
        try { d.setLockTaskPackages(a, arrayOf(ctx.packageName, "com.android.settings")) } catch (_: Throwable) {}
    }
    fun release(ctx: Context) {
        val d = dpm(ctx)
        val a = admin(ctx)
        if (!owner(ctx)) return
        RESTRICT.forEach { try { d.clearUserRestriction(a, it) } catch (_: Throwable) {} }
        try { d.setPackagesSuspended(a, launchables(ctx).map { it.first }.toTypedArray(), false) } catch (_: Throwable) {}
        try { d.clearPackagePersistentPreferredActivities(a, ctx.packageName) } catch (_: Throwable) {}
        try { if (Build.VERSION.SDK_INT >= 29) d.setGlobalPrivateDnsModeOpportunistic(a) } catch (_: Throwable) {}
        d.clearDeviceOwnerApp(ctx.packageName)
    }

    /* ---------- location (a parent's Check now) ---------- */
    @android.annotation.SuppressLint("MissingPermission")
    fun locate(ctx: Context): android.location.Location? {
        val lm = ctx.getSystemService(android.location.LocationManager::class.java)
        val fine = ctx.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (!fine && ctx.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) return null
        val provider = listOfNotNull(if (fine) android.location.LocationManager.GPS_PROVIDER else null, android.location.LocationManager.NETWORK_PROVIDER).firstOrNull { try { lm.isProviderEnabled(it) } catch (_: Exception) { false } } ?: return null
        val latch = java.util.concurrent.CountDownLatch(1); var got: android.location.Location? = null
        val ht = android.os.HandlerThread("kids-loc").also { it.start() }
        try {
            if (Build.VERSION.SDK_INT >= 30) lm.getCurrentLocation(provider, null, java.util.concurrent.Executor { android.os.Handler(ht.looper).post(it) }) { got = it; latch.countDown() }
            else lm.requestSingleUpdate(provider, object : android.location.LocationListener {
                override fun onLocationChanged(l: android.location.Location) { got = l; latch.countDown() }
                @Deprecated("Deprecated in Java") override fun onStatusChanged(p: String?, s: Int, x: android.os.Bundle?) {}
                override fun onProviderEnabled(p: String) {}
                override fun onProviderDisabled(p: String) {}
            }, ht.looper)
            latch.await(20, java.util.concurrent.TimeUnit.SECONDS)
        } finally { ht.quitSafely() }
        return got ?: lm.getLastKnownLocation(provider)
    }

    /** Answers a parent's Check now: sends the location as a check-in and tells the child it happened. */
    private fun answerPing(ctx: Context, g: JSONObject): Boolean {
        val l = locate(ctx) ?: return false
        val from = g.optString("byName").ifEmpty { "A parent" }
        val rec = JSONObject().put("id", java.util.UUID.randomUUID().toString().replace("-", "").take(12)).put("lat", l.latitude).put("lon", l.longitude).put("acc", l.accuracy.toInt()).put("note", "Requested by $from").put("re", g.getString("id")).put("u", System.currentTimeMillis())
        if (call(ctx, "PUT", "", JSONObject().put("db", JSONObject().put("checkins", JSONArray().put(rec))).toString()) == null) return false
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("ping", "Location requests", NotificationManager.IMPORTANCE_HIGH))
        nm.notify(rec.getString("id").hashCode(), android.app.Notification.Builder(ctx, "ping").setSmallIcon(android.R.drawable.ic_dialog_map).setContentTitle("$from checked your location").setContentText("Hearth sent your current location to your family.").setAutoCancel(true).build())
        return true
    }

    /** Whether a call to or from this number may go through. A parent can turn blocking off; emergency numbers never reach this check. */
    fun callAllowed(ctx: Context, phone: String?): Boolean = !cfg(ctx).optBoolean("block", true) || (phone != null && approved(ctx, phone))

    /* ---------- messages with approved people ---------- */
    fun sms(ctx: Context, phone: String): JSONArray {
        val out = JSONArray(); if (!approved(ctx, phone)) return out
        val rows = ArrayList<JSONObject>()
        try {
            ctx.contentResolver.query(android.net.Uri.parse("content://sms"), arrayOf("address", "date", "body", "type"), "address LIKE ?", arrayOf("%" + digits(phone)), "date DESC LIMIT 40")?.use { c ->
                while (c.moveToNext()) rows.add(JSONObject().put("out", c.getInt(3) == 2).put("t", c.getLong(1)).put("body", c.getString(2)))
            }
        } catch (_: Throwable) {}
        val sent = try { JSONArray(p(ctx).getString("sent:" + digits(phone), "[]")) } catch (_: Exception) { JSONArray() }
        for (i in 0 until sent.length()) rows.add(sent.getJSONObject(i))   // texts sent from here are not stored by Android unless this is the default messaging app
        rows.sortedBy { it.getLong("t") }.takeLast(40).forEach { out.put(it) }; return out
    }
    fun smsSend(ctx: Context, phone: String, text: String): String {
        if (!approved(ctx, phone)) return "That number is not on your list."
        if (text.isBlank()) return ""
        if (ctx.checkSelfPermission(android.Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) return "Texting is not allowed on this phone yet."
        return try {
            val m = if (Build.VERSION.SDK_INT >= 31) ctx.getSystemService(android.telephony.SmsManager::class.java) else @Suppress("DEPRECATION") android.telephony.SmsManager.getDefault()
            m.sendMultipartTextMessage(phone, null, m.divideMessage(text), null, null)
            val sent = try { JSONArray(p(ctx).getString("sent:" + digits(phone), "[]")) } catch (_: Exception) { JSONArray() }
            sent.put(JSONObject().put("out", true).put("t", System.currentTimeMillis()).put("body", text))
            p(ctx).edit().putString("sent:" + digits(phone), JSONArray((0 until sent.length()).map { sent.get(it) }.takeLast(30)).toString()).apply(); ""
        } catch (e: Throwable) { "Could not send." }
    }
}
