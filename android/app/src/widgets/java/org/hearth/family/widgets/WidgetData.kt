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
    private val providers = listOf(TodayWidget::class.java, TasksWidget::class.java, GroceriesWidget::class.java, MoneyWidget::class.java, NextWidget::class.java)

    @JvmStatic
    fun save(ctx: Context, json: String) {
        ctx.getSharedPreferences(PREFS, 0).edit().putString("s", json).apply()
        refresh(ctx)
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

abstract class ListWidget : AppWidgetProvider() {
    abstract val title: String
    abstract val empty: String
    abstract fun rows(s: JSONObject): List<CharSequence>

    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        val s = WidgetData.get(ctx)
        val rows = if (WidgetData.fresh(s)) rows(s!!) else emptyList()
        val rowIds = intArrayOf(R.id.r0, R.id.r1, R.id.r2, R.id.r3, R.id.r4, R.id.r5, R.id.r6, R.id.r7, R.id.r8, R.id.r9, R.id.r10, R.id.r11)
        val v = RemoteViews(ctx.packageName, R.layout.widget_list)
        v.setTextViewText(R.id.title, title)
        rowIds.forEachIndexed { i, id ->
            if (i < rows.size) { v.setViewVisibility(id, View.VISIBLE); v.setTextViewText(id, rows[i]) } else v.setViewVisibility(id, View.GONE)
        }
        v.setTextViewText(R.id.empty, WidgetData.message(ctx, s, empty))
        v.setViewVisibility(R.id.empty, if (rows.isEmpty()) View.VISIBLE else View.GONE)
        v.setOnClickPendingIntent(R.id.root, WidgetData.open(ctx))
        for (id in ids) mgr.updateAppWidget(id, v)
    }
}

class TodayWidget : ListWidget() {
    override val title = "Family today"
    override val empty = "Nothing scheduled today."
    override fun rows(s: JSONObject) = WidgetData.list(s.optJSONArray("events")).map { e ->
        val cs = e.optJSONArray("cs")?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: listOf(e.optString("c"))
        val who = e.optString("who")
        WidgetData.dots("${e.optString("t")}  ${e.optString("title")}" + if (who.isNotEmpty()) "  ·  $who" else "", cs)
    }
}

class TasksWidget : ListWidget() {
    override val title = "Due now"
    override val empty = "Nothing overdue or due today."
    override fun rows(s: JSONObject) = WidgetData.list(s.optJSONArray("tasks")).map { WidgetData.dot(it.optString("title") + if (it.optBoolean("late")) "  (late)" else "", it.optString("c")) }
}

class GroceriesWidget : ListWidget() {
    override val title = "Groceries"
    override val empty = "The list is empty."
    override fun rows(s: JSONObject) = WidgetData.list(s.optJSONArray("groceries")).map { val q = it.optInt("qty", 1); "☐  ${it.optString("name")}" + if (q > 1) "  ×$q" else "" }
}

class MoneyWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        val s = WidgetData.get(ctx)
        val v = RemoteViews(ctx.packageName, R.layout.widget_money)
        val m = s?.optJSONObject("money")
        if (WidgetData.fresh(s) && m != null) {
            v.setTextViewText(R.id.big, m.optString("left"))
            v.setTextViewText(R.id.sub, "In ${m.optString("in")}   Out ${m.optString("out")}")
            v.setTextViewText(R.id.label, "Left this month")
        } else {
            v.setTextViewText(R.id.big, "")
            v.setTextViewText(R.id.label, "Money")
            v.setTextViewText(R.id.sub, if (WidgetData.fresh(s)) "Money is shown to adults and admins." else WidgetData.message(ctx, s, ""))
        }
        v.setOnClickPendingIntent(R.id.root, WidgetData.open(ctx))
        for (id in ids) mgr.updateAppWidget(id, v)
    }
}

class NextWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        val s = WidgetData.get(ctx)
        val v = RemoteViews(ctx.packageName, R.layout.widget_money)
        v.setTextViewText(R.id.label, "Next up")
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
