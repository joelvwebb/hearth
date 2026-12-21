package org.hearth.family.widgets

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import org.hearth.family.MainActivity
import org.hearth.family.R
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.TimeZone

/**
 * Notifications without Google's push service: a self-hosted server cannot push to a phone, so the phone asks it
 * every ~10 minutes (an inexact alarm that survives Doze) what is new. The server decides what is worth telling
 * (chat, suggestions, event reminders, tasks due) and the phone shows each id once.
 */
object Notifier {
    private const val PREFS = "hearth_notify"
    private const val EVERY = 10 * 60 * 1000L
    const val ACTION = "org.hearth.family.NOTIFY_POLL"
    private const val NEXT_ID = 7

    private fun p(ctx: Context) = ctx.getSharedPreferences(PREFS, 0)

    /** The web app passes the server, sign-in and what the person wants to hear about. {} or enabled:false turns it off. */
    @JvmStatic
    fun configure(ctx: Context, json: String) {
        val o = try { JSONObject(json) } catch (e: Exception) { return }
        val on = o.optBoolean("enabled") && o.optString("url").startsWith("https://") && o.optString("token").isNotEmpty() && o.optString("code").isNotEmpty()
        val old = p(ctx)
        val sig = json.hashCode().toString()
        if (old.getString("sig", "") == sig && old.getBoolean("on", false) == on) return   // nothing changed: keep the current schedule
        val changedHouse = old.getString("code", "") != o.optString("code") || old.getString("url", "") != o.optString("url")
        old.edit().putBoolean("on", on).putString("url", o.optString("url").trimEnd('/')).putString("code", o.optString("code")).putString("token", o.optString("token"))
            .putString("tz", o.optString("tz")).putBoolean("chat", o.optBoolean("chat", true)).putBoolean("sug", o.optBoolean("sug", true))
            .putString("sig", sig).putInt("ev", o.optInt("ev", 30)).putBoolean("tasks", o.optBoolean("tasks", true)).putBoolean("brief", o.optBoolean("brief", true)).putBoolean("next", o.optBoolean("next", false)).putString("wx", o.optString("wx")).apply()
        if (changedHouse || !on) old.edit().remove("seen").putBoolean("primed", false).apply()
        if (on) schedule(ctx, 60_000L) else cancel(ctx)
        if (!on || !o.optBoolean("next", false)) ctx.getSystemService(NotificationManager::class.java).cancel(NEXT_ID)
    }

    /** The app is on screen (set by MainActivity): the person can already see new things, so stay quiet. */
    @JvmStatic
    fun foreground(ctx: Context, fg: Boolean) { p(ctx).edit().putLong("fg", if (fg) System.currentTimeMillis() else 0L).apply() }

    private fun pi(ctx: Context) = PendingIntent.getBroadcast(ctx, 41, Intent(ctx, NotifyReceiver::class.java).setAction(ACTION), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    fun schedule(ctx: Context, inMs: Long = EVERY) {
        if (!p(ctx).getBoolean("on", false)) return
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + inMs, pi(ctx))
    }

    fun cancel(ctx: Context) { (ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(pi(ctx)) }

    /** Also called at app start, so Hearth is listed under Settings > Notifications before the first alert arrives. */
    @JvmStatic
    fun channels(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        fun ch(id: String, name: String, imp: Int, desc: String) { if (nm.getNotificationChannel(id) == null) nm.createNotificationChannel(NotificationChannel(id, name, imp).also { it.description = desc }) }
        ch("chat", "Family chat", NotificationManager.IMPORTANCE_HIGH, "New messages from the family")
        ch("event", "Event reminders", NotificationManager.IMPORTANCE_HIGH, "Shortly before an event starts")
        ch("ideas", "Suggestions", NotificationManager.IMPORTANCE_DEFAULT, "New suggestions and replies to yours")
        ch("next", "Next event", NotificationManager.IMPORTANCE_LOW, "A standing note, visible on the lock screen, with your next event today")
        ch("brief", "Daily briefing", NotificationManager.IMPORTANCE_DEFAULT, "A morning summary of the day: events, tasks and weather")
        ch("ping", "Check-in requests", NotificationManager.IMPORTANCE_HIGH, "When a parent asks where you are")
        ch("checkin", "Check-ins", NotificationManager.IMPORTANCE_DEFAULT, "When someone in the family checks in")
        ch("tasks", "Tasks due", NotificationManager.IMPORTANCE_DEFAULT, "A morning note of what is due today")
    }

    /** What the last check did, so the web app can show it. */
    @JvmStatic
    fun note(ctx: Context, res: String) { p(ctx).edit().putLong("last", System.currentTimeMillis()).putString("res", res).apply() }

    @JvmStatic
    fun status(ctx: Context): String = p(ctx).let { JSONObject().put("on", it.getBoolean("on", false)).put("last", it.getLong("last", 0L)).put("res", it.getString("res", "")).toString() }

    /** Shows one notification now, and runs a check, so the person can see whether alerts get through. */
    @JvmStatic
    fun test(ctx: Context) {
        channels(ctx)
        post(ctx, JSONObject().put("id", "test" + System.currentTimeMillis()).put("kind", "chat").put("title", "Hearth test").put("text", "Notifications are working on this phone.").put("act", ""))
        Thread { try { poll(ctx) } catch (e: Exception) { note(ctx, "Could not reach the server: " + (e.message ?: e.javaClass.simpleName)) } }.start()
    }

    /** One check: ask the server, show anything not shown before. Runs on a background thread. */
    fun poll(ctx: Context) {
        val sp = p(ctx)
        if (!sp.getBoolean("on", false)) return
        val q = "tz=" + Uri.encode(sp.getString("tz", "").takeIf { !it.isNullOrEmpty() } ?: TimeZone.getDefault().id) +
            "&chat=" + (if (sp.getBoolean("chat", true)) 1 else 0) + "&sug=" + (if (sp.getBoolean("sug", true)) 1 else 0) +
            "&ev=" + sp.getInt("ev", 30) + "&tasks=" + (if (sp.getBoolean("tasks", true)) 1 else 0) +
            "&next=" + (if (sp.getBoolean("next", false)) 1 else 0) + "&brief=" + (if (sp.getBoolean("brief", true)) 1 else 0) + "&wx=" + Uri.encode(sp.getString("wx", ""))
        val c = URL("${sp.getString("url", "")}/api/h/${sp.getString("code", "")}/notify?$q").openConnection() as HttpURLConnection
        try {
            c.connectTimeout = 15000; c.readTimeout = 20000
            c.setRequestProperty("Authorization", "Bearer " + sp.getString("token", ""))
            if (c.responseCode == 401 || c.responseCode == 404) { sp.edit().putBoolean("on", false).apply(); note(ctx, "Server refused the sign-in (${c.responseCode}). Sign in again, then turn notifications on"); return }   // signed out or household gone: stop quietly
            if (c.responseCode != 200) { note(ctx, "Server answered ${c.responseCode}"); return }
            val body = c.inputStream.bufferedReader().readText()
            val items = JSONObject(body).optJSONArray("items") ?: JSONArray()
            showNext(ctx, sp.getBoolean("next", false), JSONObject(body).optJSONObject("next"))
            val seen = try { JSONArray(sp.getString("seen", "[]")) } catch (e: Exception) { JSONArray() }
            val have = LinkedHashSet<String>().also { set -> for (i in 0 until seen.length()) set.add(seen.getString(i)) }
            val primed = sp.getBoolean("primed", false)
            val fgAt = sp.getLong("fg", 0L)
            val quiet = fgAt > 0L && System.currentTimeMillis() - fgAt < 6 * 3600_000L   // on screen right now (cleared when the app leaves the screen)
            channels(ctx)
            for (i in 0 until items.length()) {
                val item = items.getJSONObject(i)
                val id = item.getString("id")
                if (!have.add(id)) continue
                // The first check after turning notifications on only records what already exists, so old messages don't all pop up at once.
                if (primed && item.optBoolean("force") && forceCheckin(ctx, sp, item)) continue
                if (primed && !quiet) post(ctx, item)
            }
            val keep = JSONArray(); have.toList().takeLast(300).forEach { keep.put(it) }
            sp.edit().putString("seen", keep.toString()).putBoolean("primed", true).apply()
            note(ctx, "ok, ${items.length()} items on the server")
        } finally { c.disconnect() }
    }

    /** A parent pressed Check now: read the position once, send it as a check-in, and tell the child it happened. False when it could not (no permission, no fix), so the normal "check in" notification is shown instead. */
    @android.annotation.SuppressLint("MissingPermission")
    private fun forceCheckin(ctx: Context, sp: android.content.SharedPreferences, item: JSONObject): Boolean {
        try {
            val lm = ctx.getSystemService(android.location.LocationManager::class.java)
            val fine = ctx.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
            if (!fine && ctx.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) != android.content.pm.PackageManager.PERMISSION_GRANTED) return false
            val provider = listOfNotNull(if (fine) android.location.LocationManager.GPS_PROVIDER else null, android.location.LocationManager.NETWORK_PROVIDER).firstOrNull { lm.isProviderEnabled(it) } ?: return false
            val latch = java.util.concurrent.CountDownLatch(1); var got: android.location.Location? = null
            val ht = android.os.HandlerThread("hearth-loc").also { it.start() }
            try {
                if (android.os.Build.VERSION.SDK_INT >= 30) lm.getCurrentLocation(provider, null, java.util.concurrent.Executor { android.os.Handler(ht.looper).post(it) }) { got = it; latch.countDown() }
                else lm.requestSingleUpdate(provider, object : android.location.LocationListener {
                    override fun onLocationChanged(l: android.location.Location) { got = l; latch.countDown() }
                    @Deprecated("Deprecated in Java") override fun onStatusChanged(p: String?, s: Int, x: android.os.Bundle?) {}
                    override fun onProviderEnabled(p: String) {}
                    override fun onProviderDisabled(p: String) {}
                }, ht.looper)
                latch.await(20, java.util.concurrent.TimeUnit.SECONDS)
            } finally { ht.quitSafely() }
            val l = got ?: lm.getLastKnownLocation(provider) ?: return false
            val from = item.optString("from").ifEmpty { "A parent" }
            val rec = JSONObject().put("id", java.util.UUID.randomUUID().toString().replace("-", "").take(12)).put("lat", l.latitude).put("lon", l.longitude).put("acc", l.accuracy.toInt())
                .put("note", "Requested by $from").put("re", item.getString("id").removePrefix("ping:")).put("u", System.currentTimeMillis())
            val c = URL("${sp.getString("url", "")}/api/h/${sp.getString("code", "")}").openConnection() as HttpURLConnection
            try {
                c.requestMethod = "PUT"; c.doOutput = true; c.connectTimeout = 15000; c.readTimeout = 20000
                c.setRequestProperty("Authorization", "Bearer " + sp.getString("token", "")); c.setRequestProperty("Content-Type", "application/json")
                c.outputStream.use { it.write(JSONObject().put("db", JSONObject().put("checkins", JSONArray().put(rec))).toString().toByteArray()) }
                if (c.responseCode != 200) return false
            } finally { c.disconnect() }
            channels(ctx)
            post(ctx, JSONObject().put("id", "forced:" + rec.getString("id")).put("kind", "ping").put("title", "$from checked your location").put("text", "Hearth sent your current location to the family. Tap to see your check-ins.").put("act", "go:checkin"))
            return true
        } catch (_: Throwable) { return false }
    }

    /** One standing notification for the next event today, replaced on every check and removed when there is none. */
    private fun showNext(ctx: Context, on: Boolean, next: JSONObject?) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        if (!on || next == null || !nm.areNotificationsEnabled()) { nm.cancel(NEXT_ID); return }
        channels(ctx)
        val open = Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("hearth_action", "cal:" + java.time.LocalDate.now())
        val tap = PendingIntent.getActivity(ctx, NEXT_ID, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        nm.notify(NEXT_ID, android.app.Notification.Builder(ctx, "next").setSmallIcon(R.drawable.ic_launcher_monochrome).setContentTitle(next.optString("title")).setContentText(next.optString("text"))
            .setSubText("Next up").setOngoing(true).setOnlyAlertOnce(true).setVisibility(android.app.Notification.VISIBILITY_PUBLIC).setContentIntent(tap).setCategory(android.app.Notification.CATEGORY_EVENT).build())
    }

    private fun post(ctx: Context, it: JSONObject) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        if (!nm.areNotificationsEnabled()) return
        val open = Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("hearth_action", it.optString("act"))
        val id = it.getString("id")
        val tap = PendingIntent.getActivity(ctx, id.hashCode(), open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val kind = it.optString("kind", "chat")
        val n = android.app.Notification.Builder(ctx, kind).setSmallIcon(R.drawable.ic_launcher_monochrome).setContentTitle(it.optString("title")).setContentText(it.optString("text"))
            .setStyle(android.app.Notification.BigTextStyle().bigText(it.optString("text"))).setContentIntent(tap).setAutoCancel(true)
            .setCategory(if (kind == "event") android.app.Notification.CATEGORY_REMINDER else if (kind == "chat") android.app.Notification.CATEGORY_MESSAGE else android.app.Notification.CATEGORY_RECOMMENDATION)
            .setGroup("hearth_$kind").setVisibility(android.app.Notification.VISIBILITY_PUBLIC).build()
        nm.notify(id.hashCode(), n)
    }
}

/** Fires for each scheduled check, and after a restart or an app update to start the schedule again. */
class NotifyReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val app = ctx.applicationContext
        val pending = goAsync()
        Thread {
            try { if (intent.action == Notifier.ACTION) Notifier.poll(app) } catch (e: Throwable) { Notifier.note(app, "Check failed: " + (e.message ?: e.javaClass.simpleName)) }
            finally { Notifier.schedule(app); pending.finish() }
        }.start()
    }
}
