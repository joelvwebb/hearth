package org.hearth.family.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.view.View
import android.widget.RemoteViews
import org.hearth.family.MainActivity
import org.hearth.family.R
import org.json.JSONArray
import org.json.JSONObject

/** The web app sends a small JSON snapshot whenever its data changes; the widgets draw from the last one. */
object WidgetData {
    private const val PREFS = "hearth_widgets"
    private val providers = listOf(TodayWidget::class.java, TasksWidget::class.java, GroceriesWidget::class.java, MoneyWidget::class.java, NextWidget::class.java, MonthWidget::class.java, WeatherWidget::class.java, PhotoWidget::class.java)

    @JvmStatic
    fun save(ctx: Context, json: String) {
        ctx.getSharedPreferences(PREFS, 0).edit().putString("s", json).apply()
        refresh(ctx)
    }

    /** Tasks ticked or unticked on a widget, waiting for the web app: {taskId: done}. */
    fun pending(ctx: Context): JSONObject = try { JSONObject(ctx.getSharedPreferences(PREFS, 0).getString("pending", "{}") ?: "{}") } catch (e: Exception) { JSONObject() }

    fun toggleTask(ctx: Context, id: String) {
        val p = pending(ctx)
        p.put(id, !p.optBoolean(id, false))
        ctx.getSharedPreferences(PREFS, 0).edit().putString("pending", p.toString()).apply()
        refresh(ctx)
    }

    /** Called by the web app (through MainActivity): hands over the waiting changes once. */
    @JvmStatic
    fun takePending(ctx: Context): String {
        val prefs = ctx.getSharedPreferences(PREFS, 0)
        val v = prefs.getString("pending", "{}") ?: "{}"
        prefs.edit().remove("pending").apply()
        return v
    }

    fun get(ctx: Context): JSONObject? {
        val raw = ctx.getSharedPreferences(PREFS, 0).getString("s", null) ?: return null
        return try { JSONObject(raw) } catch (e: Exception) { null }
    }

    /** A snapshot from an earlier day would show the wrong "today", so it counts as stale. */
    fun fresh(s: JSONObject?) = s != null && !s.optBoolean("empty") && s.optString("day") == java.time.LocalDate.now().toString()

    fun refresh(ctx: Context) {
        val m = AppWidgetManager.getInstance(ctx)
        for (c in providers) {
            val ids = m.getAppWidgetIds(ComponentName(ctx, c))
            if (ids.isNotEmpty()) (c.getDeclaredConstructor().newInstance() as AppWidgetProvider).onUpdate(ctx, m, ids)
        }
    }

    fun open(ctx: Context): PendingIntent = PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    fun dot(text: String, color: String?): CharSequence = dots(text, listOf(color))

    /** One coloured dot per person, then the text. */
    fun dots(text: String, colors: List<String?>): CharSequence {
        val cs = if (colors.isEmpty()) listOf<String?>(null) else colors.take(5)
        val s = SpannableString("●".repeat(cs.size) + "  $text")
        cs.forEachIndexed { i, c ->
            try { s.setSpan(ForegroundColorSpan(Color.parseColor(c ?: "#64748B")), i, i + 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) } catch (_: Exception) {}
        }
        return s
    }

    fun list(a: JSONArray?): List<JSONObject> = (0 until (a?.length() ?: 0)).map { a!!.getJSONObject(it) }

    fun message(ctx: Context, s: JSONObject?, empty: String) = when {
        s == null || s.optBoolean("empty") -> "Open Hearth and set up your household to fill this widget."
        !fresh(s) -> "Open Hearth to refresh today's view."
        else -> empty
    }
}

class NextWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        val s = WidgetData.get(ctx)
        val v = RemoteViews(ctx.packageName, R.layout.widget_money)
        v.setTextViewText(R.id.label, "Next up")
        for (id in ids) v.setOnClickPendingIntent(R.id.add, WidgetGo.pending(ctx, id * 10 + 4, "ev-new"))
        if (WidgetData.fresh(s)) {
            val now = java.util.Calendar.getInstance().let { it.get(java.util.Calendar.HOUR_OF_DAY) * 60 + it.get(java.util.Calendar.MINUTE) }
            val next = WidgetData.list(s!!.optJSONArray("events")).firstOrNull { it.optInt("m") >= now }
            v.setTextViewText(R.id.big, next?.optString("title") ?: "All done today")
            val dinner = s.optString("dinner")
            v.setTextViewText(R.id.sub, listOfNotNull(next?.optString("t"), if (dinner.isNotEmpty()) "Dinner: $dinner" else null).joinToString("   "))
        } else { v.setTextViewText(R.id.big, ""); v.setTextViewText(R.id.sub, WidgetData.message(ctx, s, "")) }
        v.setOnClickPendingIntent(R.id.root, WidgetData.open(ctx))
        for (id in ids) mgr.updateAppWidget(id, v)
    }
}
