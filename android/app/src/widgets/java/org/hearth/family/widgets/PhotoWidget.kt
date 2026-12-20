package org.hearth.family.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.graphics.BitmapFactory
import android.util.Base64
import android.view.View
import android.widget.RemoteViews
import org.hearth.family.R
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/** A family photo on the home screen. The web app hands over the newest thumbnails when it is open; the widget shows a different one every half hour. */
class PhotoWidget : AppWidgetProvider() {
    companion object {
        private const val PREFS = "hearth_photos"

        @JvmStatic
        fun save(ctx: Context, json: String) {
            val list = try { JSONArray(json) } catch (e: Exception) { return }
            val dir = File(ctx.filesDir, "photos").apply { mkdirs() }
            dir.listFiles()?.forEach { it.delete() }
            val meta = JSONArray()
            for (i in 0 until list.length()) {
                val o = list.getJSONObject(i)
                File(dir, "$i.jpg").writeBytes(Base64.decode(o.getString("b"), Base64.DEFAULT))
                meta.put(JSONObject().put("c", o.optString("c")).put("d", o.optString("d")))
            }
            ctx.getSharedPreferences(PREFS, 0).edit().putString("meta", meta.toString()).apply()
            val m = AppWidgetManager.getInstance(ctx)
            val ids = m.getAppWidgetIds(ComponentName(ctx, PhotoWidget::class.java))
            if (ids.isNotEmpty()) PhotoWidget().onUpdate(ctx, m, ids)
        }
    }

    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        val meta = try { JSONArray(ctx.getSharedPreferences(PREFS, 0).getString("meta", "[]")) } catch (e: Exception) { JSONArray() }
        val v = RemoteViews(ctx.packageName, R.layout.widget_photo)
        v.setOnClickPendingIntent(R.id.root, WidgetGo.pending(ctx, 81, "go:photos"))
        val n = meta.length()
        val bmp = if (n > 0) {
            val i = ((System.currentTimeMillis() / 1_800_000L) % n).toInt()
            val m = meta.getJSONObject(i)
            v.setTextViewText(R.id.caption, listOf(m.optString("c"), m.optString("d")).filter { it.isNotEmpty() }.joinToString("\n"))
            BitmapFactory.decodeFile(File(ctx.filesDir, "photos/$i.jpg").path)
        } else null
        if (bmp != null) { v.setImageViewBitmap(R.id.photo, bmp); v.setViewVisibility(R.id.caption, View.VISIBLE); v.setViewVisibility(R.id.empty, View.GONE) }
        else { v.setImageViewBitmap(R.id.photo, null); v.setViewVisibility(R.id.caption, View.GONE); v.setViewVisibility(R.id.empty, View.VISIBLE) }
        for (id in ids) mgr.updateAppWidget(id, v)
    }
}
