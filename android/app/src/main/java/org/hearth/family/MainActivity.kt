package org.hearth.family

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.webkit.*
import android.widget.Toast

/** Hosts the Hearth web app (bundled in assets/web) in a WebView. Data stays in the WebView's local storage. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var chooser: ValueCallback<Array<Uri>>? = null
    private var pendingAction: String? = null

    /** A widget's Add button asks the web app to open a new-entry screen. Waits for the page to be ready. */
    private fun runAction(a: String?) {
        if (a.isNullOrEmpty()) return
        val safe = a.replace(Regex("[^a-z0-9:-]"), "")
        web.evaluateJavascript("(function t(n){if(window.H&&H.cfg&&H.widgetAction){H.widgetAction('$safe')}else if(n<60){setTimeout(function(){t(n+1)},150)}})(0)", null)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        runAction(intent.getStringExtra("hearth_action"))
    }

    /** The web app sends a snapshot of today's data for the home-screen widgets. Only the phone app has widgets. */
    inner class Widgets {
        @JavascriptInterface
        fun snapshot(json: String) {
            try { Class.forName("org.hearth.family.widgets.WidgetData").getMethod("save", android.content.Context::class.java, String::class.java).invoke(null, applicationContext, json) } catch (_: Throwable) {}
            /** Task ticks made on a widget, waiting for the web app to apply them. */
        @JavascriptInterface
        fun takePending(): String = try { Class.forName("org.hearth.family.widgets.WidgetData").getMethod("takePending", android.content.Context::class.java).invoke(null, applicationContext) as String } catch (_: Throwable) { "{}" }
    }
    }

    /** Lets the web app save a backup file to Downloads, since a WebView cannot download blob links. */
    inner class Native {
        /** TV only: opens the system screen saver settings, where the start delay is chosen. */
        @JavascriptInterface
        fun openScreensaverSettings() {
            runOnUiThread {
                for (action in listOf(android.provider.Settings.ACTION_DREAM_SETTINGS, android.provider.Settings.ACTION_DISPLAY_SETTINGS, android.provider.Settings.ACTION_SETTINGS)) {
                    try { startActivity(Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return@runOnUiThread } catch (_: Exception) {}
                }
                Toast.makeText(this@MainActivity, "Open Settings, Device Preferences, Screen saver", Toast.LENGTH_LONG).show()
            }
        }

        @JavascriptInterface
        fun save(name: String, text: String) {
            try {
                val v = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, name)
                    put(MediaStore.Downloads.MIME_TYPE, if (name.endsWith(".csv")) "text/csv" else "application/json")
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v)!!
                contentResolver.openOutputStream(uri)!!.use { it.write(text.toByteArray()) }
                runOnUiThread { Toast.makeText(this@MainActivity, "Saved $name to Downloads", Toast.LENGTH_LONG).show() }
            } catch (e: Exception) {
                runOnUiThread { Toast.makeText(this@MainActivity, "Could not save the backup", Toast.LENGTH_LONG).show() }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        setContentView(web)
        web.fitsSystemWindows = !BuildConfig.TV
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            mediaPlaybackRequiresUserGesture = true
        }
        web.addJavascriptInterface(Native(), "HearthNative")
        web.addJavascriptInterface(Widgets(), "HearthWidgets")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean = r.url.scheme != "file"
            override fun onPageFinished(v: WebView, url: String) { pendingAction?.let { runAction(it); pendingAction = null } }
        }
        web.webChromeClient = object : WebChromeClient() {
            // The web app asks "Are you sure?" before deleting things; a WebView needs these handlers to show real dialogs.
            override fun onJsConfirm(v: WebView, url: String, message: String, result: JsResult): Boolean {
                android.app.AlertDialog.Builder(this@MainActivity).setMessage(message).setCancelable(false)
                    .setPositiveButton("OK") { _, _ -> result.confirm() }.setNegativeButton("Cancel") { _, _ -> result.cancel() }.show()
                return true
            }
            override fun onJsAlert(v: WebView, url: String, message: String, result: JsResult): Boolean {
                android.app.AlertDialog.Builder(this@MainActivity).setMessage(message).setCancelable(false)
                    .setPositiveButton("OK") { _, _ -> result.confirm() }.show()
                return true
            }
            override fun onShowFileChooser(w: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                chooser?.onReceiveValue(null); chooser = cb
                return try { startActivityForResult(p.createIntent(), 7); true } catch (e: Exception) { chooser = null; false }
            }
        }
        if (BuildConfig.TV) window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web.requestFocus()
        pendingAction = intent.getStringExtra("hearth_action")
        web.loadUrl(BuildConfig.START)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(req: Int, res: Int, data: Intent?) {
        if (req == 7) { chooser?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data)); chooser = null }
        else super.onActivityResult(req, res, data)
    }

    /** Back closes a dialog first, then returns to Today, then leaves the app. */
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("""(function(){var d=document.querySelector('dialog[open]');if(d){d.close();return 'x'}
          if(window.H&&H.cfg.setup&&H.prefs.view!=='today'){H.prefs.view='today';H.savePrefs();H.render();return 'x'}return ''})()""") { r ->
            if (r == "\"x\"") return@evaluateJavascript
            @Suppress("DEPRECATION") super.onBackPressed()
        }
    }
}
