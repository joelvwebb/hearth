package org.hearth.family

import android.annotation.SuppressLint
import android.service.dreams.DreamService
import android.webkit.WebView

/** Android TV screen saver: shows the dimmed family board. The TV decides when it starts (Settings, Screen saver, When to start). */
class HearthDream : DreamService() {
    private var web: WebView? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isInteractive = false   // any remote button ends the screen saver
        isFullscreen = true
        isScreenBright = false
        val w = WebView(this)
        w.settings.javaScriptEnabled = true
        w.settings.domStorageEnabled = true
        w.settings.allowFileAccess = true
        w.setBackgroundColor(0xFF000000.toInt())
        w.isFocusable = false
        web = w
        setContentView(w)
        w.loadUrl(BuildConfig.START + "&dream=1")
    }

    override fun onDetachedFromWindow() {
        web?.destroy(); web = null
        super.onDetachedFromWindow()
    }
}
