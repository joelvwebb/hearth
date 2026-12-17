package org.hearth.family.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.widget.RemoteViews
import org.hearth.family.R
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/**
 * Weather in three sizes (the layout follows however big the widget is stretched), tinted by the sky outside,
 * with the next hours, a sunrise-to-sunset bar and a red bar for warnings.
 * Tapping it opens the forecast source.
 */
class WeatherWidget : AppWidgetProvider() {
    override fun onAppWidgetOptionsChanged(ctx: Context, mgr: AppWidgetManager, id: Int, newOptions: Bundle) {
        onUpdate(ctx, mgr, intArrayOf(id))
    }

    private fun layoutFor(mgr: AppWidgetManager, id: Int): Int {
        val o = mgr.getAppWidgetOptions(id)
        val w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)
        val h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110)
        return when {
            h < 100 || w < 190 -> R.layout.widget_weather_s
            h >= 200 && w >= 250 -> R.layout.widget_weather_l
            else -> R.layout.widget_weather
        }
    }

    private fun theme(w: JSONObject, alert: Boolean): Int {
        if (alert) return R.drawable.widget_wx_alert
        val day = w.optBoolean("day", true)
        return when (w.optString("kind")) {
            "clear" -> if (day) R.drawable.widget_wx_clear_day else R.drawable.widget_wx_clear_night
            "rain" -> R.drawable.widget_wx_rain
            "snow" -> R.drawable.widget_wx_snow
            "storm" -> R.drawable.widget_wx_storm
            "fog" -> R.drawable.widget_wx_fog
            else -> if (day) R.drawable.widget_wx_cloud else R.drawable.widget_wx_clear_night
        }
    }

    private fun span(text: String, rainFrom: Int): SpannableString {
        val t = SpannableString(text)
        if (rainFrom in 0 until text.length) {
            t.setSpan(ForegroundColorSpan(0xFF9CC7FF.toInt()), rainFrom, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            t.setSpan(RelativeSizeSpan(0.9f), rainFrom, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        }
        return t
    }

    private fun left(ms: Long): String {
        val m = (ms / 60000).coerceAtLeast(0); val h = m / 60
        return if (h > 0) "${h}h ${m % 60}m" else "${m}m"
    }

    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        val s = WidgetData.get(ctx)
        val w = s?.optJSONObject("wx")
        val fmtTime = DateTimeFormatter.ofPattern("h:mm a").withZone(ZoneId.systemDefault())
        val fmtHour = DateTimeFormatter.ofPattern("ha").withZone(ZoneId.systemDefault())
        for (id in ids) {
            val v = RemoteViews(ctx.packageName, layoutFor(mgr, id))
            val hourIds = intArrayOf(R.id.h0, R.id.h1, R.id.h2, R.id.h3, R.id.h4, R.id.h5)
            val dayIds = intArrayOf(R.id.d0, R.id.d1, R.id.d2, R.id.d3, R.id.d4)
            if (w == null) {
                v.setInt(R.id.root, "setBackgroundResource", R.drawable.widget_wx_cloud)
                v.setTextViewText(R.id.place, "Weather")
                v.setTextViewText(R.id.emoji, "☁️"); v.setTextViewText(R.id.temp, "")
                v.setTextViewText(R.id.cond, "No town yet")
                v.setTextViewText(R.id.line1, "Add your town in Household › Weather, then open Hearth once.")
                v.setTextViewText(R.id.line2, "")
                for (x in hourIds + dayIds) v.setTextViewText(x, "")
                v.setOnClickPendingIntent(R.id.root, WidgetData.open(ctx))
                mgr.updateAppWidget(id, v); continue
            }
            val now = System.currentTimeMillis()
            val al = w.optJSONArray("alerts")
            val hasAlert = al != null && al.length() > 0
            v.setInt(R.id.root, "setBackgroundResource", theme(w, hasAlert))
            val at = w.optLong("at", 0)
            val stale = at > 0 && now - at > 30 * 60000
            v.setTextViewText(R.id.place, w.optString("place") + if (stale) "  ·  updated ${fmtTime.format(Instant.ofEpochMilli(at)).lowercase()}" else "")
            v.setTextViewText(R.id.emoji, w.optString("emoji"))
            v.setTextViewText(R.id.temp, w.optString("temp"))
            v.setTextViewText(R.id.cond, w.optString("cond") + "\nFeels like " + w.optString("feels"))
            v.setTextViewText(R.id.line1, "H ${w.optString("hi")}  L ${w.optString("lo")}  ·  ${w.optInt("rain")}% rain")
            val sr = w.optLong("sr"); val ss = w.optLong("ss")
            val sunLine = when {
                sr == 0L || ss == 0L -> ""
                now < sr -> "Sunrise in ${left(sr - now)}  ·  ${fmtTime.format(Instant.ofEpochMilli(sr)).lowercase()}"
                now < ss -> "Sunset in ${left(ss - now)}  ·  ${fmtTime.format(Instant.ofEpochMilli(ss)).lowercase()}"
                else -> "Sun set at ${fmtTime.format(Instant.ofEpochMilli(ss)).lowercase()}"
            }
            v.setTextViewText(R.id.line2, w.optString("sunrise").let { "Sunrise $it  ·  Sunset ${w.optString("sunset")}" })
            v.setTextViewText(R.id.dayTxt, sunLine)
            if (sr > 0 && ss > sr) v.setProgressBar(R.id.dayBar, 100, (((now - sr).toDouble() / (ss - sr)) * 100).toInt().coerceIn(0, 100), false)
            // The next six hours from now (the app stores a day's worth).
            val hours = w.optJSONArray("hours")
            val next = ArrayList<JSONObject>()
            if (hours != null) for (i in 0 until hours.length()) { val o = hours.optJSONObject(i) ?: continue; if (o.optLong("ts") >= now - 30 * 60000) next.add(o) }
            for ((i, x) in hourIds.withIndex()) {
                val o = next.getOrNull(i)
                if (o == null) { v.setTextViewText(x, ""); continue }
                val label = fmtHour.format(Instant.ofEpochMilli(o.optLong("ts"))).lowercase().replace("m", "")
                val r = o.optInt("r")
                val t = SpannableString("$label\n${o.optString("emoji")}\n${o.optString("t")}" + if (r >= 30) "\n$r%" else "")
                if (r >= 30) { val at2 = t.lastIndexOf('\n') + 1; t.setSpan(ForegroundColorSpan(0xFF9CC7FF.toInt()), at2, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE); t.setSpan(RelativeSizeSpan(0.85f), at2, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) }
                v.setTextViewText(x, t)
            }
            val days = w.optJSONArray("days")
            for ((i, x) in dayIds.withIndex()) {
                val o = days?.optJSONObject(i)
                if (o == null) { v.setTextViewText(x, ""); continue }
                val txt = "${o.optString("d")}\n${o.optString("emoji")}\n${o.optString("hi")}\n${o.optString("lo")}\n${o.optInt("rain")}%"
                v.setTextViewText(x, span(txt, txt.lastIndexOf('\n') + 1))
            }
            if (hasAlert) {
                val names = (0 until al!!.length()).joinToString(" · ") { al.optString(it) }
                v.setTextViewText(R.id.src, "⚠ $names")
                v.setTextColor(R.id.src, 0xFFFFD0D0.toInt())
                v.setTextViewTextSize(R.id.src, android.util.TypedValue.COMPLEX_UNIT_SP, 13f)
            } else {
                v.setTextViewText(R.id.src, "Open-Meteo")
                v.setTextColor(R.id.src, 0x99FFFFFF.toInt())
                v.setTextViewTextSize(R.id.src, android.util.TypedValue.COMPLEX_UNIT_SP, 10f)
            }
            // The compact layout has no alert row, so surface the warning on its detail line.
            if (hasAlert) v.setTextViewText(R.id.line1, "⚠ " + al!!.optString(0))
            val url = w.optString("url")
            v.setOnClickPendingIntent(R.id.root, if (url.startsWith("https://"))
                PendingIntent.getActivity(ctx, 7, Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            else WidgetData.open(ctx))
            mgr.updateAppWidget(id, v)
        }
    }
}
