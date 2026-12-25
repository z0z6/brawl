package pl.arenabrawl

import android.app.Activity
import android.content.Intent
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONObject

/** Pliki zapisu: eksport i import konta przez systemowe okno wyboru pliku. Wynik wraca do window.__file. */
class AppBridge(private val act: MainActivity, private val web: WebView) {
    private fun reply(kind: String, ok: Boolean, text: String = "") =
        web.evaluateJavascript("window.__file&&window.__file(${JSONObject.quote(kind)},$ok,${JSONObject.quote(text)})", null)

    @JavascriptInterface
    fun saveFile(name: String, text: String) = act.runOnUiThread {
        val i = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name)
        act.askData(i) { code, data ->
            val uri = data?.data
            if (code != Activity.RESULT_OK || uri == null) return@askData
            val ok = try { act.contentResolver.openOutputStream(uri)?.use { it.write(text.toByteArray(Charsets.UTF_8)); true } ?: false } catch (_: Exception) { false }
            reply("save", ok)
        }
    }

    @JavascriptInterface
    fun openFile() = act.runOnUiThread {
        val i = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
        act.askData(i) { code, data ->
            val uri = data?.data
            if (code != Activity.RESULT_OK || uri == null) return@askData
            val text = try {
                act.contentResolver.openInputStream(uri)?.use { s ->
                    val out = java.io.ByteArrayOutputStream(); val b = ByteArray(8192)
                    while (out.size() < 2_000_000) { val n = s.read(b); if (n < 0) break; out.write(b, 0, n) }
                    out.toString("UTF-8")
                }
            } catch (_: Exception) { null }
            reply("open", text != null, text ?: "")
        }
    }

    @JavascriptInterface
    fun leave() = act.runOnUiThread { act.moveTaskToBack(true) }
}
