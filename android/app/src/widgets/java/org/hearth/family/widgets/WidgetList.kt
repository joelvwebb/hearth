package org.hearth.family.widgets

import android.app.Activity
import android.app.AlertDialog
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.graphics.Color
import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.StrikethroughSpan
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import org.hearth.family.MainActivity
import org.hearth.family.R
import org.json.JSONObject

/** One row in a list widget: a heading ("Tomorrow") or an item. */
data class Row(val text: CharSequence, val heading: Boolean = false, val cat: JSONObject? = null, val taskId: String? = null, val done: Boolean = false)

object TaskPrefs {
    private const val PREFS = "hearth_widgets"
    /** 0 = due now only, 1 = plus the next 7 days, 2 = everything in the future. */
    fun range(ctx: Context, id: Int) = ctx.getSharedPreferences(PREFS, 0).getInt("trange_$id", 2)
    fun setRange(ctx: Context, id: Int, n: Int) = ctx.getSharedPreferences(PREFS, 0).edit().putInt("trange_$id", n).apply()
    /** Member ids to show ("none" = unassigned). Empty means everyone. */
    fun people(ctx: Context, id: Int): Set<String> = ctx.getSharedPreferences(PREFS, 0).getStringSet("tpeople_$id", emptySet()) ?: emptySet()
    fun setPeople(ctx: Context, id: Int, v: Set<String>) = ctx.getSharedPreferences(PREFS, 0).edit().putStringSet("tpeople_$id", v).apply()
    fun next(n: Int) = (n + 1) % 3
    fun label(n: Int) = when (n) { 0 -> "Due now"; 1 -> "7 days"; else -> "All" }
}

object WidgetCats {
    private const val PREFS = "hearth_widgets"
    /** Category ids chosen for one budget widget; empty means "show them all". */
    fun get(ctx: Context, id: Int): Set<String> = ctx.getSharedPreferences(PREFS, 0).getStringSet("cats_$id", emptySet()) ?: emptySet()
    fun set(ctx: Context, id: Int, v: Set<String>) = ctx.getSharedPreferences(PREFS, 0).edit().putStringSet("cats_$id", v).apply()
}

object WidgetGo {
    /** Opens Hearth on a new-entry screen ("ev-new", "tx-out", "tx-in"). */
    fun pending(ctx: Context, code: Int, action: String): PendingIntent =
        PendingIntent.getActivity(ctx, code, Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("hearth_action", action).setAction("go-$action"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
}

object WidgetDays {
    val CHOICES = intArrayOf(1, 3, 5, 7)
    private const val PREFS = "hearth_widgets"
    fun get(ctx: Context, id: Int) = ctx.getSharedPreferences(PREFS, 0).getInt("days_$id", 1)
    fun set(ctx: Context, id: Int, n: Int) = ctx.getSharedPreferences(PREFS, 0).edit().putInt("days_$id", n).apply()
    fun next(n: Int) = CHOICES[(CHOICES.indexOf(n) + 1) % CHOICES.size]
    fun label(n: Int) = if (n == 1) "Today" else "$n days"
}

/** Builds the rows for each kind of list widget from the last snapshot the web app saved. */
object WidgetRows {
    fun build(ctx: Context, kind: String, id: Int): List<Row> {
        val s = WidgetData.get(ctx)
        if (s == null || !WidgetData.fresh(s)) return emptyList()
        return when (kind) {
            "today" -> today(s, WidgetDays.get(ctx, id))
            "money" -> money(s, WidgetCats.get(ctx, id))
            "tasks" -> tasks(s, WidgetData.pending(ctx), TaskPrefs.range(ctx, id), TaskPrefs.people(ctx, id))
            "groceries" -> WidgetData.list(s.optJSONArray("groceries")).map { val q = it.optInt("qty", 1); Row("☐  ${it.optString("name")}" + if (q > 1) "  ×$q" else "") }
            else -> emptyList()
        }
    }

    /** Overdue and due today first, then what is coming, then projects, then tasks with no date. */
    private fun tasks(s: JSONObject, pending: JSONObject, range: Int, people: Set<String>): List<Row> {
        fun who(mid: String) = people.isEmpty() || people.contains(mid.ifEmpty { "none" })
        val day = s.optString("day")
        val horizon = try { java.time.LocalDate.parse(day).plusDays(7).toString() } catch (e: Exception) { "9999" }
        fun taskWho(t: JSONObject): Boolean {
            val ms = t.optJSONArray("mids")
            if (ms == null || ms.length() == 0) return who(t.optString("mid"))
            return people.isEmpty() || (0 until ms.length()).any { people.contains(ms.optString(it)) }
        }
        val all = WidgetData.list(s.optJSONArray("tasks")).filter { taskWho(it) }.filter {
            val dd = it.optString("dd")
            it.optBoolean("now") || range == 2 || dd.isEmpty() || (range == 1 && dd <= horizon)
        }
        val out = ArrayList<Row>()
        fun item(t: JSONObject): Row {
            val id = t.optString("id")
            val done = pending.optBoolean(id, false)
            val bits = listOfNotNull(
                if (t.optBoolean("late")) "late" else t.optString("due").takeIf { it.isNotEmpty() && !t.optBoolean("now") },
                t.optString("who").takeIf { it.isNotEmpty() })
            val txt = SpannableString(WidgetData.dot(t.optString("title") + if (bits.isNotEmpty()) "\n" + bits.joinToString("  ·  ") else "", t.optString("c")))
            if (done) { txt.setSpan(StrikethroughSpan(), 0, txt.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE); txt.setSpan(ForegroundColorSpan(Color.parseColor("#80808080")), 0, txt.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) }
            return Row(txt, false, null, id, done)
        }
        val now = all.filter { it.optBoolean("now") }
        val later = all.filter { !it.optBoolean("now") && it.optString("due").isNotEmpty() }
        val none = if (range == 0) emptyList() else all.filter { it.optString("due").isEmpty() }
        if (now.isNotEmpty()) { out.add(Row("Due now", true)); now.forEach { out.add(item(it)) } }
        if (later.isNotEmpty()) { out.add(Row("Coming up", true)); later.forEach { out.add(item(it)) } }
        val projects = WidgetData.list(s.optJSONArray("projects")).filter { who(it.optString("mid")) }
        if (projects.isNotEmpty()) {
            out.add(Row("Projects", true))
            projects.forEach { p ->
                val total = p.optInt("total")
                val sub = listOfNotNull(p.optString("due").takeIf { it.isNotEmpty() }?.let { "Due $it" }, p.optString("who").takeIf { it.isNotEmpty() }).joinToString("  ·  ")
                out.add(Row("", false, JSONObject()
                    .put("name", p.optString("title"))
                    .put("spent", if (total == 0) "no steps yet" else "${p.optInt("done")}")
                    .put("plan", if (total == 0) "" else "$total steps")
                    .put("pct", p.optInt("pct")).put("over", p.optBoolean("over")).put("left", sub)))
            }
        }
        if (none.isNotEmpty()) { out.add(Row("No date", true)); none.forEach { out.add(item(it)) } }
        return out
    }

    private fun money(s: JSONObject, chosen: Set<String>): List<Row> {
        val m = s.optJSONObject("money") ?: return emptyList()
        val out = ArrayList<Row>()
        out.add(Row("Left ${m.optString("left")}   ·   In ${m.optString("in")}   ·   Out ${m.optString("out")}", true))
        WidgetData.list(m.optJSONArray("cats")).filter { chosen.isEmpty() || chosen.contains(it.optString("id")) }.forEach { out.add(Row("", false, it)) }
        return out
    }

    private fun today(s: JSONObject, n: Int): List<Row> {
        val days = WidgetData.list(s.optJSONArray("days"))
        // Older snapshots only carry today's events.
        val src = if (days.isEmpty()) listOf(JSONObject().put("label", "Today").put("events", s.optJSONArray("events"))) else days.take(n)
        val out = ArrayList<Row>()
        val wx = s.optString("weather")
        if (wx.isNotEmpty()) out.add(Row(wx, true))
        for (d in src) {
            val evs = WidgetData.list(d.optJSONArray("events"))
            if (evs.isEmpty()) continue
            if (n > 1) out.add(Row(d.optString("label"), true))
            for (e in evs) {
                val cs = e.optJSONArray("cs")?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: listOf(e.optString("c"))
                val who = e.optString("who")
                out.add(Row(WidgetData.dots("${e.optString("t")}\n${e.optString("title")}" + if (who.isNotEmpty()) "  ·  $who" else "", cs)))
            }
        }
        if (wx.isNotEmpty() && out.size == 1) out.add(Row("Nothing on the calendar"))
        return out
    }
}

class HearthListService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory =
        Factory(applicationContext, intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0), intent.getStringExtra("kind") ?: "today")

    private class Factory(val ctx: Context, val id: Int, val kind: String) : RemoteViewsFactory {
        var rows: List<Row> = emptyList()
        override fun onCreate() {}
        override fun onDataSetChanged() { rows = WidgetRows.build(ctx, kind, id) }
        override fun onDestroy() {}
        override fun getCount() = rows.size
        override fun getViewAt(pos: Int): RemoteViews {
            val r = rows.getOrNull(pos) ?: return RemoteViews(ctx.packageName, R.layout.widget_row)
            val c = r.cat
            if (c != null) {
                val cv = RemoteViews(ctx.packageName, if (c.optBoolean("over")) R.layout.widget_cat_over else R.layout.widget_cat)
                cv.setTextViewText(R.id.name, c.optString("name"))
                cv.setTextViewText(R.id.amt, c.optString("spent") + if (c.optString("plan").isNotEmpty()) " of ${c.optString("plan")}" else "")
                cv.setProgressBar(R.id.bar, 100, c.optInt("pct").coerceIn(0, 100), false)
                cv.setViewVisibility(R.id.bar, if (c.optString("plan").isEmpty()) View.GONE else View.VISIBLE)
                cv.setTextViewText(R.id.sub, c.optString("left"))
                cv.setOnClickFillInIntent(R.id.name, Intent().putExtra("op", "open"))
                return cv
            }
            if (r.taskId != null) {
                val tv = RemoteViews(ctx.packageName, R.layout.widget_task)
                tv.setTextViewText(R.id.chk, if (r.done) "☑" else "☐")
                tv.setTextViewText(R.id.row, r.text)
                tv.setOnClickFillInIntent(R.id.chk, Intent().putExtra("op", "toggle").putExtra("id", r.taskId))
                tv.setOnClickFillInIntent(R.id.row, Intent().putExtra("op", "open"))
                return tv
            }
            val v = RemoteViews(ctx.packageName, if (r.heading) R.layout.widget_head else R.layout.widget_row)
            v.setTextViewText(R.id.row, r.text)
            v.setOnClickFillInIntent(R.id.row, Intent().putExtra("op", "open"))
            return v
        }
        override fun getLoadingView(): RemoteViews? = null
        override fun getViewTypeCount() = 5
        override fun getItemId(pos: Int) = pos.toLong()
        override fun hasStableIds() = true
    }
}

abstract class ListWidget : AppWidgetProvider() {
    abstract val kind: String
    abstract val title: String
    abstract val empty: String
    open fun emptyText(ctx: Context, s: JSONObject?): String = WidgetData.message(ctx, s, empty)

    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        val s = WidgetData.get(ctx)
        for (id in ids) {
            val v = RemoteViews(ctx.packageName, R.layout.widget_list)
            v.setTextViewText(R.id.title, title)
            val svc = Intent(ctx, HearthListService::class.java).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).putExtra("kind", kind)
            svc.data = Uri.parse(svc.toUri(Intent.URI_INTENT_SCHEME))
            v.setRemoteAdapter(R.id.list, svc)
            v.setEmptyView(R.id.list, R.id.empty)
            v.setTextViewText(R.id.empty, emptyText(ctx, s))
            val tpl = PendingIntent.getActivity(ctx, 0, Intent(ctx, WidgetTapActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE)
            v.setPendingIntentTemplate(R.id.list, tpl)
            v.setOnClickPendingIntent(R.id.title, WidgetData.open(ctx))
            if (kind == "today") {
                v.setViewVisibility(R.id.days, View.VISIBLE)
                v.setTextViewText(R.id.days, WidgetDays.label(WidgetDays.get(ctx, id)))
                val cycle = Intent(ctx, TodayWidget::class.java).setAction(TodayWidget.CYCLE).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                v.setOnClickPendingIntent(R.id.days, PendingIntent.getBroadcast(ctx, id, cycle, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            } else if (kind == "tasks") {
                v.setViewVisibility(R.id.days, View.VISIBLE)
                v.setTextViewText(R.id.days, TaskPrefs.label(TaskPrefs.range(ctx, id)))
                val cycle = Intent(ctx, TasksWidget::class.java).setAction(TasksWidget.CYCLE).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                v.setOnClickPendingIntent(R.id.days, PendingIntent.getBroadcast(ctx, id, cycle, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            } else v.setViewVisibility(R.id.days, View.GONE)
            if (kind == "today") {
                v.setViewVisibility(R.id.add, View.VISIBLE); v.setTextViewText(R.id.add, "+ Add")
                v.setOnClickPendingIntent(R.id.add, WidgetGo.pending(ctx, id * 10 + 1, "ev-new"))
            } else if (kind == "tasks") {
                v.setViewVisibility(R.id.add, View.VISIBLE); v.setTextViewText(R.id.add, "+ Add")
                v.setOnClickPendingIntent(R.id.add, WidgetGo.pending(ctx, id * 10 + 6, "task-new"))
            } else if (kind == "groceries") {
                v.setViewVisibility(R.id.add, View.VISIBLE); v.setTextViewText(R.id.add, "+ Add")
                v.setOnClickPendingIntent(R.id.add, WidgetGo.pending(ctx, id * 10 + 5, "g-add"))
            } else if (kind == "money" && WidgetData.fresh(s) && s!!.optJSONObject("money") != null) {
                v.setViewVisibility(R.id.add, View.VISIBLE); v.setTextViewText(R.id.add, "+ Expense")
                v.setOnClickPendingIntent(R.id.add, WidgetGo.pending(ctx, id * 10 + 2, "tx-out"))
                v.setViewVisibility(R.id.add2, View.VISIBLE); v.setTextViewText(R.id.add2, "+ Income")
                v.setOnClickPendingIntent(R.id.add2, WidgetGo.pending(ctx, id * 10 + 3, "tx-in"))
            }
            mgr.updateAppWidget(id, v)
            mgr.notifyAppWidgetViewDataChanged(id, R.id.list)
        }
    }
}

class TodayWidget : ListWidget() {
    override val kind = "today"
    override val title = "Upcoming schedule"
    override val empty = "Nothing scheduled."

    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action == CYCLE) {
            val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0)
            if (id != 0) { WidgetDays.set(ctx, id, WidgetDays.next(WidgetDays.get(ctx, id))); onUpdate(ctx, AppWidgetManager.getInstance(ctx), intArrayOf(id)) }
            return
        }
        super.onReceive(ctx, intent)
    }

    companion object { const val CYCLE = "org.hearth.family.widgets.CYCLE_DAYS" }
}

class MoneyWidget : ListWidget() {
    override val kind = "money"
    override val title = "Budget"
    override val empty = "Add budget categories in Hearth to see them here."
    override fun emptyText(ctx: Context, s: JSONObject?) =
        if (WidgetData.fresh(s) && s!!.optJSONObject("money") == null) "The budget is shown to adults and admins." else WidgetData.message(ctx, s, empty)
}

class TasksWidget : ListWidget() {
    override val kind = "tasks"
    override val title = "Tasks & projects"
    override val empty = "No open tasks. Nice."

    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action == CYCLE) {
            val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0)
            if (id != 0) { TaskPrefs.setRange(ctx, id, TaskPrefs.next(TaskPrefs.range(ctx, id))); onUpdate(ctx, AppWidgetManager.getInstance(ctx), intArrayOf(id)) }
            return
        }
        super.onReceive(ctx, intent)
    }

    companion object { const val CYCLE = "org.hearth.family.widgets.CYCLE_TASKS" }
}

class GroceriesWidget : ListWidget() {
    override val kind = "groceries"
    override val title = "Groceries"
    override val empty = "The list is empty."
}

/** Shown when a Family widget is added (and from "Reconfigure"): how many days to scroll through. */
class WidgetConfigActivity : Activity() {
    override fun onCreate(b: android.os.Bundle?) {
        super.onCreate(b)
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        setResult(RESULT_CANCELED, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return }
        val names = arrayOf("Just that day", "Today and the next 2 days", "Today and the next 4 days", "The whole week (7 days)")
        AlertDialog.Builder(this)
            .setTitle("How many days should the widget show?")
            .setSingleChoiceItems(names, WidgetDays.CHOICES.indexOf(WidgetDays.get(this, id)).coerceAtLeast(0)) { d, i ->
                WidgetDays.set(this, id, WidgetDays.CHOICES[i])
                TodayWidget().onUpdate(this, AppWidgetManager.getInstance(this), intArrayOf(id))
                setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))
                d.dismiss(); finish()
            }
            .setOnCancelListener { finish() }
            .show()
    }
}

/** Budget widget settings: which categories to scroll through (none ticked = all of them). */
class BudgetConfigActivity : Activity() {
    override fun onCreate(b: android.os.Bundle?) {
        super.onCreate(b)
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        setResult(RESULT_CANCELED, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return }
        val cats = WidgetData.list(WidgetData.get(this)?.optJSONObject("money")?.optJSONArray("cats"))
        fun done() {
            MoneyWidget().onUpdate(this, AppWidgetManager.getInstance(this), intArrayOf(id))
            setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)); finish()
        }
        if (cats.isEmpty()) {
            AlertDialog.Builder(this).setTitle("Budget widget")
                .setMessage("Open Hearth once, with the Money page set up, and the categories will appear here. Until then the widget shows them all.")
                .setPositiveButton("OK") { _, _ -> done() }.setOnCancelListener { finish() }.show()
            return
        }
        val chosen = WidgetCats.get(this, id)
        val ticked = BooleanArray(cats.size) { chosen.isEmpty() || chosen.contains(cats[it].optString("id")) }
        AlertDialog.Builder(this)
            .setTitle("Which categories should it show?")
            .setMultiChoiceItems(Array(cats.size) { cats[it].optString("name") }, ticked) { _, i, on -> ticked[i] = on }
            .setPositiveButton("Save") { _, _ ->
                val picked = cats.filterIndexed { i, _ -> ticked[i] }.map { it.optString("id") }.toSet()
                WidgetCats.set(this, id, if (picked.size == cats.size) emptySet() else picked)
                done()
            }
            .setNegativeButton("Cancel") { _, _ -> finish() }
            .setOnCancelListener { finish() }
            .show()
    }
}

/** Catches taps on list rows: a tick box toggles the task quietly, anything else opens the app. */
class WidgetTapActivity : Activity() {
    override fun onCreate(b: android.os.Bundle?) {
        super.onCreate(b)
        if (intent.getStringExtra("op") == "toggle") {
            intent.getStringExtra("id")?.let { WidgetData.toggleTask(this, it) }
        } else {
            startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
        finish()
        overridePendingTransition(0, 0)
    }
}

/** Tasks & projects settings: how far ahead to look, then whose tasks to show. */
class TasksConfigActivity : Activity() {
    override fun onCreate(b: android.os.Bundle?) {
        super.onCreate(b)
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        setResult(RESULT_CANCELED, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return }
        fun done() {
            TasksWidget().onUpdate(this, AppWidgetManager.getInstance(this), intArrayOf(id))
            setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)); finish()
        }
        val people = WidgetData.list(WidgetData.get(this)?.optJSONArray("members"))
        fun askPeople() {
            if (people.isEmpty()) { done(); return }
            val ids = people.map { it.optString("id") } + "none"
            val names = (people.map { it.optString("name") } + "Not assigned to anyone").toTypedArray()
            val chosen = TaskPrefs.people(this, id)
            val ticked = BooleanArray(ids.size) { chosen.isEmpty() || chosen.contains(ids[it]) }
            AlertDialog.Builder(this)
                .setTitle("Whose tasks should it show?")
                .setMultiChoiceItems(names, ticked) { _, i, on -> ticked[i] = on }
                .setPositiveButton("Save") { _, _ ->
                    val picked = ids.filterIndexed { i, _ -> ticked[i] }.toSet()
                    TaskPrefs.setPeople(this, id, if (picked.size == ids.size) emptySet() else picked)
                    done()
                }
                .setNegativeButton("Cancel") { _, _ -> finish() }
                .setOnCancelListener { finish() }
                .show()
        }
        AlertDialog.Builder(this)
            .setTitle("How far ahead should it look?")
            .setSingleChoiceItems(arrayOf("Only what is due now", "Due now and the next 7 days", "Everything, including all future tasks"), TaskPrefs.range(this, id)) { d, i ->
                TaskPrefs.setRange(this, id, i); d.dismiss(); askPeople()
            }
            .setOnCancelListener { finish() }
            .show()
    }
}
