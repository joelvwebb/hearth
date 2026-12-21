package org.hearth.family.kids

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.media.AudioManager
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.JsResult
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject

/** The phone's home screen: the Hearth web app in kid mode. Everything that matters is checked here in Kotlin, never trusted to the page. */
class KidsActivity : Activity() {
    private lateinit var web: WebView

    /** What the web page may ask for. Each call that changes something re-checks the rule itself. */
    inner class Kids {
        @JavascriptInterface fun hasPin() = Guard.hasPin(this@KidsActivity)
        @JavascriptInterface fun setPin(pin: String): String = if (Guard.hasPin(this@KidsActivity)) "A PIN is already set." else Guard.setPin(this@KidsActivity, pin)
        @JavascriptInterface fun changePin(old: String, new: String): String = if (Guard.check(this@KidsActivity, old) == "ok") Guard.setPin(this@KidsActivity, new) else "That PIN is not right."
        @JavascriptInterface fun unlock(pin: String): String = Guard.check(this@KidsActivity, pin)
        @JavascriptInterface fun config(json: String) { Guard.saveSession(this@KidsActivity, json); GuardService.start(applicationContext); Thread { try { Guard.sync(applicationContext) } catch (_: Throwable) {} }.start() }
        @JavascriptInterface fun apps(): String = try { Guard.apps(this@KidsActivity).toString() } catch (_: Throwable) { "[]" }
        @JavascriptInterface fun launch(pkg: String): String = try { Guard.launch(this@KidsActivity, pkg) } catch (e: Throwable) { "Could not open that app." }
        /** "" or the time bedtime ends, like "07:00". */
        @JavascriptInterface fun bedtime(): String = Guard.bedtime(this@KidsActivity) ?: ""
        @JavascriptInterface fun contacts(): String = Guard.contacts(this@KidsActivity).toString()
        @JavascriptInterface fun call(phone: String): String {
            if (!Guard.approved(this@KidsActivity, phone)) return "That number is not on your list."
            if (checkSelfPermission(android.Manifest.permission.CALL_PHONE) != android.content.pm.PackageManager.PERMISSION_GRANTED) return "Calling is not allowed on this phone yet."
            runOnUiThread { startActivity(Intent(Intent.ACTION_CALL, android.net.Uri.parse("tel:" + phone.filter { it.isDigit() || it == '+' }))) }; return ""
        }
        @JavascriptInterface fun sms(phone: String): String = Guard.sms(this@KidsActivity, phone).toString()
        @JavascriptInterface fun smsSend(phone: String, text: String): String = Guard.smsSend(this@KidsActivity, phone, text)
        @JavascriptInterface fun getVolume(): String { val a = getSystemService(AudioManager::class.java); return (a.getStreamVolume(AudioManager.STREAM_MUSIC) * 100 / a.getStreamMaxVolume(AudioManager.STREAM_MUSIC)).toString() }
        @JavascriptInterface fun setVolume(pct: Int) { val a = getSystemService(AudioManager::class.java); for (s in listOf(AudioManager.STREAM_MUSIC, AudioManager.STREAM_RING)) a.setStreamVolume(s, pct.coerceIn(0, 100) * a.getStreamMaxVolume(s) / 100, 0) }
        @JavascriptInterface fun getBrightness(): String = (Settings.System.getInt(contentResolver, Settings.System.SCREEN_BRIGHTNESS, 128) * 100 / 255).toString()
        @JavascriptInterface fun setBrightness(pct: Int) { if (Settings.System.canWrite(this@KidsActivity)) { Settings.System.putInt(contentResolver, Settings.System.SCREEN_BRIGHTNESS_MODE, Settings.System.SCREEN_BRIGHTNESS_MODE_MANUAL); Settings.System.putInt(contentResolver, Settings.System.SCREEN_BRIGHTNESS, pct.coerceIn(5, 100) * 255 / 100) } }
        /** "" when Settings was opened, otherwise why not. */
        @JavascriptInterface fun parentMode(pin: String, minutes: Int): String {
            if (Guard.check(this@KidsActivity, pin) != "ok") return "That PIN is not right."
            Guard.openParent(this@KidsActivity, minutes.coerceIn(1, 60))
            runOnUiThread { try { stopLockTask() } catch (_: Exception) {}; startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }; return ""
        }
        @JavascriptInterface fun release(pin: String): String {
            if (Guard.check(this@KidsActivity, pin) != "ok") return "That PIN is not right."
            runOnUiThread { try { stopLockTask() } catch (_: Exception) {} }; Guard.release(this@KidsActivity); stopService(Intent(this@KidsActivity, GuardService::class.java)); return ""
        }
    }

    /** The page's check-in button asks for one position, once. */
    inner class Native {
        @JavascriptInterface fun locate() {
            Thread {
                val l = try { Guard.locate(applicationContext) } catch (_: Throwable) { null }
                runOnUiThread { web.evaluateJavascript(if (l == null) "H.X.locateFail(" + JSONObject.quote("Could not get your location. Location may be turned off or not allowed.") + ")" else "H.X.located(${l.latitude},${l.longitude},${l.accuracy})", null) }
            }.start()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        web = WebView(this); setContentView(web); web.fitsSystemWindows = true
        web.settings.apply { javaScriptEnabled = true; domStorageEnabled = true; allowFileAccess = true; mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW }
        web.addJavascriptInterface(Kids(), "HearthKids"); web.addJavascriptInterface(Native(), "HearthNative")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = r.url.scheme != "file"   // the child cannot browse away from the app
            /** OpenStreetMap refuses tile requests with no Referer or a WebView user agent (a file:// page sends no Referer), so fetch tiles ourselves and identify the app. */
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? {
                if (r.url.host != "tile.openstreetmap.org" || r.url.scheme != "https") return null
                return try {
                    val c = java.net.URL(r.url.toString()).openConnection() as java.net.HttpURLConnection
                    c.setRequestProperty("User-Agent", "Hearth-family-app/1.5 (+https://github.com/joelvwebb/hearth)"); c.setRequestProperty("Referer", "https://github.com/joelvwebb/hearth")
                    c.connectTimeout = 10000; c.readTimeout = 10000
                    if (c.responseCode != 200) null else WebResourceResponse("image/png", null, c.inputStream)
                } catch (_: Exception) { null }
            }
            override fun onRenderProcessGone(v: WebView, d: android.webkit.RenderProcessGoneDetail): Boolean { runOnUiThread { recreate() }; return true }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onJsAlert(v: WebView, url: String, message: String, result: JsResult): Boolean { android.app.AlertDialog.Builder(this@KidsActivity).setMessage(message).setPositiveButton("OK") { _, _ -> result.confirm() }.setOnCancelListener { result.confirm() }.show(); return true }
            override fun onJsConfirm(v: WebView, url: String, message: String, result: JsResult): Boolean { android.app.AlertDialog.Builder(this@KidsActivity).setMessage(message).setPositiveButton("OK") { _, _ -> result.confirm() }.setNegativeButton("Cancel") { _, _ -> result.cancel() }.setOnCancelListener { result.cancel() }.show(); return true }
        }
        web.loadUrl(BuildConfig.START)
        if (Guard.owner(this) || Guard.session(this) != null) GuardService.start(applicationContext)
    }

    override fun onResume() {
        super.onResume()
        // Back in the launcher: lock the phone to it again (unless a parent has Settings open).
        if (Guard.owner(this) && Guard.hasPin(this) && Guard.parentUntil(this) < System.currentTimeMillis()) {
            Thread { try { Guard.enforce(applicationContext) } catch (_: Throwable) {} ; runOnUiThread { try { startLockTask() } catch (_: Throwable) {} } }.start()
        }
        web.evaluateJavascript("window.H&&H.render&&H.render('remote')", null)
    }

    @Deprecated("Deprecated in Java") override fun onBackPressed() { /* this is the home screen: nowhere to go back to */ }
}
