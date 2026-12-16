package org.hearth.family.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.widget.RemoteViews
import org.hearth.family.R
import java.time.LocalDate
import java.time.format.TextStyle
import java.util.Locale

/** A full-size month grid. Each day shows a colored pip for every person who has something on. */
class MonthWidget : AppWidgetProvider() {
    companion object {
        const val PREV = "org.hearth.family.widgets.MONTH_PREV"
        const val NEXT = "org.hearth.family.widgets.MONTH_NEXT"
        const val NOW = "org.hearth.family.widgets.MONTH_NOW"
        private const val MIN = -1
        private const val MAX = 4
        private fun off(ctx: Context, id: Int) = ctx.getSharedPreferences("hearth_widgets", 0).getInt("moff_$id", 0)
        private fun setOff(ctx: Context, id: Int, n: Int) = ctx.getSharedPreferences("hearth_widgets", 0).edit().putInt("moff_$id", n.coerceIn(MIN, MAX)).apply()
    }

    override fun onReceive(ctx: Context, intent: Intent) {
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0)
        if (id != 0 && intent.action in listOf(PREV, NEXT, NOW)) {
            setOff(ctx, id, when (intent.action) { PREV -> off(ctx, id) - 1; NEXT -> off(ctx, id) + 1; else -> 0 })
            onUpdate(ctx, AppWidgetManager.getInstance(ctx), intArrayOf(id))
            return
        }
        super.onReceive(ctx, intent)
    }

    private fun nav(ctx: Context, id: Int, action: String) =
        PendingIntent.getBroadcast(ctx, id * 10 + action.hashCode().and(7), Intent(ctx, MonthWidget::class.java).setAction(action).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        val cal = WidgetData.get(ctx)?.optJSONObject("cal")
        val today = LocalDate.now()
        val ink = ctx.getColor(R.color.widget_ink)
        val muted = ctx.getColor(R.color.widget_muted)
        for (id in ids) {
            val first = today.withDayOfMonth(1).plusMonths(off(ctx, id).toLong())
            val start = first.minusDays((first.dayOfWeek.value % 7).toLong())   // weeks start on Sunday
            val v = RemoteViews(ctx.packageName, R.layout.widget_month)
            v.setTextViewText(R.id.title, first.month.getDisplayName(TextStyle.FULL, Locale.getDefault()) + " " + first.year)
            v.setOnClickPendingIntent(R.id.prev, nav(ctx, id, PREV))
            v.setOnClickPendingIntent(R.id.next, nav(ctx, id, NEXT))
            v.setOnClickPendingIntent(R.id.title, nav(ctx, id, NOW))
            v.setOnClickPendingIntent(R.id.add, WidgetGo.pending(ctx, id * 100 + 99, "ev-new"))
            for (i in 0 until 42) {
                val d = start.plusDays(i.toLong())
                val cell = ctx.resources.getIdentifier("c$i", "id", ctx.packageName)
                val colors = cal?.optJSONArray(d.toString())?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: emptyList()
                val pips = if (colors.isEmpty()) " " else "●".repeat(colors.size)
                val text = SpannableString("${d.dayOfMonth}\n$pips")
                val nl = text.indexOf('\n')
                text.setSpan(RelativeSizeSpan(0.75f), nl + 1, text.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                colors.forEachIndexed { k, c ->
                    try { text.setSpan(ForegroundColorSpan(Color.parseColor(c)), nl + 1 + k, nl + 2 + k, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) } catch (_: Exception) {}
                }
                val inMonth = d.month == first.month
                v.setTextViewText(cell, text)
                v.setTextColor(cell, if (d == today) ctx.getColor(R.color.widget_accent) else if (inMonth) ink else muted)
                v.setInt(cell, "setBackgroundResource", if (d == today) R.drawable.widget_today_cell else 0)
                v.setOnClickPendingIntent(cell, WidgetGo.pending(ctx, id * 100 + i, "cal:$d"))
            }
            mgr.updateAppWidget(id, v)
        }
    }
}
