package org.hearth.family.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.widget.RemoteViews
import org.hearth.family.R

/** Current weather, today's rain chance and sun times, and five days ahead. Tapping it opens the forecast source. */
class WeatherWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        val s = WidgetData.get(ctx)
        val w = s?.optJSONObject("wx")
        for (id in ids) {
            val v = RemoteViews(ctx.packageName, R.layout.widget_weather)
            val dayIds = intArrayOf(R.id.d0, R.id.d1, R.id.d2, R.id.d3, R.id.d4)
            if (w == null) {
                v.setTextViewText(R.id.place, "Weather")
                v.setTextViewText(R.id.emoji, ""); v.setTextViewText(R.id.temp, "")
                v.setTextViewText(R.id.cond, "")
                v.setTextViewText(R.id.line1, "Add your town in Household, then Weather, and open Hearth once.")
                v.setTextViewText(R.id.line2, "")
                for (d in dayIds) v.setTextViewText(d, "")
                v.setOnClickPendingIntent(R.id.root, WidgetData.open(ctx))
            } else {
                v.setTextViewText(R.id.place, w.optString("place"))
                v.setTextViewText(R.id.emoji, w.optString("emoji"))
                v.setTextViewText(R.id.temp, w.optString("temp"))
                v.setTextViewText(R.id.cond, w.optString("cond") + "\nFeels like " + w.optString("feels"))
                v.setTextViewText(R.id.line1, "H ${w.optString("hi")}  L ${w.optString("lo")}  ·  ${w.optInt("rain")}% chance of rain")
                v.setTextViewText(R.id.line2, "Sunrise ${w.optString("sunrise")}  ·  Sunset ${w.optString("sunset")}")
                val days = w.optJSONArray("days")
                for ((i, d) in dayIds.withIndex()) {
                    val o = days?.optJSONObject(i)
                    if (o == null) { v.setTextViewText(d, ""); continue }
                    val t = SpannableString("${o.optString("d")}\n${o.optString("emoji")}\n${o.optString("hi")}\n${o.optString("lo")}\n${o.optInt("rain")}%")
                    val rainAt = t.lastIndexOf('\n') + 1
                    t.setSpan(ForegroundColorSpan(0xFF5B9DFF.toInt()), rainAt, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                    t.setSpan(RelativeSizeSpan(0.9f), rainAt, t.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                    v.setTextViewText(d, t)
                }
                val al = w.optJSONArray("alerts")
                if (al != null && al.length() > 0) {
                    val names = (0 until al.length()).joinToString(" · ") { al.optString(it) }
                    v.setTextViewText(R.id.src, "⚠ $names")
                    v.setTextColor(R.id.src, 0xFFFF6B6B.toInt())
                    v.setTextViewTextSize(R.id.src, android.util.TypedValue.COMPLEX_UNIT_SP, 13f)
                } else {
                    v.setTextViewText(R.id.src, "Open-Meteo")
                    v.setTextColor(R.id.src, ctx.getColor(R.color.widget_muted))
                    v.setTextViewTextSize(R.id.src, android.util.TypedValue.COMPLEX_UNIT_SP, 10f)
                }
                val url = w.optString("url")
                v.setOnClickPendingIntent(R.id.root, if (url.startsWith("https://"))
                    PendingIntent.getActivity(ctx, 7, Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
                else WidgetData.open(ctx))
            }
            mgr.updateAppWidget(id, v)
        }
    }
}
