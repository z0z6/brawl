package pl.arenabrawl

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.WebView

/**
 * Powłoka: pokazuje grę z assets/index.html na pełnym ekranie. Nie potrzebuje internetu.
 * LanBridge łączy telefony obok siebie, AppBridge zapisuje i otwiera pliki kont.
 */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var lan: LanBridge
    private var onPermissions: ((Boolean) -> Unit)? = null
    private var onData: ((Int, Intent?) -> Unit)? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (Build.VERSION.SDK_INT >= 28) {
            val attrs = window.attributes
            attrs.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            window.attributes = attrs
        }
        web = WebView(this)
        web.setBackgroundColor(Color.rgb(243, 207, 107))
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.isHapticFeedbackEnabled = false
        web.setOnLongClickListener { true }
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.settings.textZoom = 100
        lan = LanBridge(this, web)
        web.addJavascriptInterface(lan, "AndroidLan")
        web.addJavascriptInterface(AppBridge(this, web), "AndroidApp")
        setContentView(web)
        web.loadUrl("file:///android_asset/index.html")
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
    }

    override fun onDestroy() {
        lan.shut()
        web.destroy()
        super.onDestroy()
    }

    /** Wstecz cofa w menu gry; dopiero z ekranu głównego chowa aplikację. */
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("window.__back?window.__back():false") { if (it != "true") moveTaskToBack(true) }
    }

    // ---------- zgody i okna systemowe ----------
    fun withPermissions(names: List<String>, done: (Boolean) -> Unit) {
        val missing = names.filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isEmpty()) return done(true)
        onPermissions = done
        requestPermissions(missing.toTypedArray(), 1)
    }
    override fun onRequestPermissionsResult(code: Int, names: Array<String>, results: IntArray) {
        val f = onPermissions ?: return
        onPermissions = null
        f(results.isNotEmpty() && results.all { it == PackageManager.PERMISSION_GRANTED })
    }

    fun askData(i: Intent, done: (Int, Intent?) -> Unit) {
        onData = done
        @Suppress("DEPRECATION")
        try { startActivityForResult(i, 2) } catch (_: ActivityNotFoundException) { onData = null; done(RESULT_CANCELED, null) }
    }
    /** Okno widoczności Bluetooth zwraca liczbę sekund zamiast RESULT_OK, więc liczy się tylko odmowa. */
    fun askResult(i: Intent, done: (Boolean) -> Unit) = askData(i) { code, _ -> done(code != RESULT_CANCELED) }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(request: Int, result: Int, data: Intent?) {
        val f = onData ?: return
        onData = null
        f(result, data)
    }

    @Suppress("DEPRECATION")
    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION)
        }
    }
}
