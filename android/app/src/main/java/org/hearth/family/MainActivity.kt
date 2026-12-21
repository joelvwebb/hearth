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
        }

        /** Notifications (phone only): the web app hands over the server, sign-in and choices; the phone checks every few minutes. */
        @JavascriptInterface
        fun photos(json: String) { try { Class.forName("org.hearth.family.widgets.PhotoWidget").getMethod("save", android.content.Context::class.java, String::class.java).invoke(null, applicationContext, json) } catch (_: Throwable) {} }
        @JavascriptInterface
        fun notifyConfig(json: String) { try { Class.forName("org.hearth.family.widgets.Notifier").getMethod("configure", android.content.Context::class.java, String::class.java).invoke(null, applicationContext, json) } catch (_: Throwable) {} }
        @JavascriptInterface
        fun notifyStatus(): String = try { Class.forName("org.hearth.family.widgets.Notifier").getMethod("status", android.content.Context::class.java).invoke(null, applicationContext) as String } catch (_: Throwable) { "{}" }
        @JavascriptInterface
        fun notifyTest() { try { Class.forName("org.hearth.family.widgets.Notifier").getMethod("test", android.content.Context::class.java).invoke(null, applicationContext) } catch (_: Throwable) {} }
        /** Opens Android's battery list, where Hearth can be set to Unrestricted so checks are not postponed. */
        @JavascriptInterface
        fun notifyBattery() { runOnUiThread { try { startActivity(Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) } catch (_: Exception) { try { startActivity(Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))) } catch (_: Exception) {} } } }
        @JavascriptInterface
        fun notifySupported(): Boolean = try { Class.forName("org.hearth.family.widgets.Notifier"); true } catch (_: Throwable) { false }
        /** Android 13+ asks the person before an app may show notifications. */
        @JavascriptInterface
        fun notifyAllowed(): Boolean = (getSystemService(android.app.NotificationManager::class.java)).areNotificationsEnabled()
        @JavascriptInterface
        fun notifyAsk() {
            runOnUiThread {
                if (android.os.Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) requestPermissions(arrayOf("android.permission.POST_NOTIFICATIONS"), 11)
                else if (!getSystemService(android.app.NotificationManager::class.java).areNotificationsEnabled()) try { startActivity(Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, packageName)) } catch (_: Exception) {}
            }
        }
        @JavascriptInterface
        fun takePending(): String = try { Class.forName("org.hearth.family.widgets.WidgetData").getMethod("takePending", android.content.Context::class.java).invoke(null, applicationContext) as String } catch (_: Throwable) { "{}" }   // task ticks made on a widget, waiting for the web app to apply them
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

        /** Saves an attachment to Downloads and opens it in whatever app handles that file type. */
        @JavascriptInterface
        fun saveFile(name: String, mime: String, b64: String) {
            try {
                val v = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, name)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v)!!
                contentResolver.openOutputStream(uri)!!.use { it.write(android.util.Base64.decode(b64, android.util.Base64.DEFAULT)) }
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "Saved $name to Downloads", Toast.LENGTH_LONG).show()
                    try { startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
                }
            } catch (e: Exception) {
                runOnUiThread { Toast.makeText(this@MainActivity, "Could not save the file", Toast.LENGTH_LONG).show() }
            }
        }

        /** Check in: reads the position once (asking Android for permission first) and hands it to the web app. */
        @JavascriptInterface
        fun locate() { runOnUiThread { locateNow() } }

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

    private fun locFail(msg: String) = web.evaluateJavascript("H.X.locateFail(" + org.json.JSONObject.quote(msg) + ")", null)

    @SuppressLint("MissingPermission")
    private fun locateNow() {
        val fine = checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
        if (!fine && checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION), 12); return
        }
        val lm = getSystemService(android.location.LocationManager::class.java)
        val provider = listOfNotNull(if (fine) android.location.LocationManager.GPS_PROVIDER else null, android.location.LocationManager.NETWORK_PROVIDER).firstOrNull { try { lm.isProviderEnabled(it) } catch (_: Exception) { false } }
        if (provider == null) { locFail("Location is turned off on this phone. Turn it on in Android settings, then try again."); return }
        val done = { l: android.location.Location? ->
            if (l == null) locFail("Could not get your location. Try again outside.")
            else web.evaluateJavascript("H.X.located(${l.latitude},${l.longitude},${l.accuracy})", null)
        }
        try {
            if (android.os.Build.VERSION.SDK_INT >= 30) lm.getCurrentLocation(provider, null, mainExecutor) { done(it) }
            else lm.requestSingleUpdate(provider, object : android.location.LocationListener {
                override fun onLocationChanged(l: android.location.Location) { done(l) }
                @Deprecated("Deprecated in Java") override fun onStatusChanged(p: String?, s: Int, x: Bundle?) {}
                override fun onProviderEnabled(p: String) {}
                override fun onProviderDisabled(p: String) {}
            }, android.os.Looper.getMainLooper())
        } catch (e: Exception) { locFail("Could not get your location.") }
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
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                if (r.url.scheme == "file") return false
                if (r.url.scheme == "https" || r.url.scheme == "http") try { startActivity(Intent(Intent.ACTION_VIEW, r.url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Exception) {}
                return true
            }
            override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean { runOnUiThread { recreate() }; return true }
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
        try { Class.forName("org.hearth.family.widgets.Notifier").getMethod("channels", android.content.Context::class.java).invoke(null, applicationContext) } catch (_: Throwable) {}   // phone only
        web.requestFocus()
        pendingAction = intent.getStringExtra("hearth_action")
        web.loadUrl(BuildConfig.START)
    }

    private fun fg(on: Boolean) { try { Class.forName("org.hearth.family.widgets.Notifier").getMethod("foreground", android.content.Context::class.java, Boolean::class.javaPrimitiveType).invoke(null, applicationContext, on) } catch (_: Throwable) {} }
    override fun onResume() { super.onResume(); fg(true) }
    override fun onPause() { fg(false); super.onPause() }

    override fun onRequestPermissionsResult(code: Int, perms: Array<out String>, res: IntArray) {
        super.onRequestPermissionsResult(code, perms, res)
        if (code == 11) web.evaluateJavascript("window.H&&H.render&&H.render()", null)
        if (code == 12) { if (res.isNotEmpty() && res.any { it == android.content.pm.PackageManager.PERMISSION_GRANTED }) locateNow() else locFail("Location is not allowed for Hearth. Allow it in Android settings, then try again.") }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(req: Int, res: Int, data: Intent?) {
        if (req == 7) { chooser?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data)); chooser = null }
        else super.onActivityResult(req, res, data)
    }

    /** Back closes a dialog first, then returns to Today, then leaves the app. */
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("""(function(){var d=document.querySelector('dialog[open]');if(d){d.close();return 'x'}if(window.H&&H.ui&&H.ui.tvMenu){H.ui.tvMenu=false;H.render();return 'x'}
          if(window.H&&H.cfg.setup&&H.prefs.view!=='today'){H.prefs.view='today';H.savePrefs();H.render();return 'x'}return ''})()""") { r ->
            if (r == "\"x\"") return@evaluateJavascript
            @Suppress("DEPRECATION") super.onBackPressed()
        }
    }
}
