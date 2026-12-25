package pl.arenabrawl

import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import android.os.Build
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject
import java.net.DatagramSocket
import java.net.Socket

/**
 * Łącznik między grą (JavaScript, web/src/link.js) a radiem telefonu.
 * JS woła metody z @JavascriptInterface, a zdarzenia wracają paczkami do window.__lan.
 */
class LanBridge(private val act: MainActivity, private val web: WebView) : Hub.Listener, WifiLan.Events {
    private var hub = Hub(this)
    private var wifi: WifiLan? = null
    private var direct: DirectLan? = null
    private var bt: BluetoothLan? = null
    private var lock: WifiManager.MulticastLock? = null
    private var speed: WifiManager.WifiLock? = null
    private var guest = false
    /** Każde zamknięcie unieważnia zdarzenia ze starego połączenia. */
    @Volatile private var alive = false

    private val adapter: BluetoothAdapter? get() = (act.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

    // ---------- wołane z gry ----------
    @JavascriptInterface
    fun kinds(): String {
        val a = JSONArray().put("wifi")
        if (act.packageManager.hasSystemFeature(PackageManager.FEATURE_WIFI_DIRECT)) a.put("direct")
        if (adapter != null) a.put("bt")
        return a.toString()
    }

    @JavascriptInterface fun host(kind: String, name: String) = ui { open(kind, false) { launch(kind, name.take(24)) } }
    @JavascriptInterface fun scan(kind: String) = ui { open(kind, true) { search(kind) } }
    @JavascriptInterface fun join(kind: String, addr: String) = ui {
        when (kind) {
            "direct" -> direct?.join(addr)
            "bt" -> bt?.join(addr)
            else -> wifi?.join(addr)
        }
    }
    @JavascriptInterface fun send(id: Int, text: String, droppable: Boolean) = hub.send(id, text, droppable)
    @JavascriptInterface fun kick(id: Int) = hub.kick(id)
    @JavascriptInterface fun close() = ui { shut() }

    // ---------- start ----------
    private fun ui(f: () -> Unit) = act.runOnUiThread(f)

    private fun open(kind: String, asGuest: Boolean, go: () -> Unit) {
        shut()
        alive = true; guest = asGuest; hub = Hub(this)
        val need = when (kind) {
            "direct" -> if (Build.VERSION.SDK_INT >= 33) listOf("android.permission.NEARBY_WIFI_DEVICES") else listOf("android.permission.ACCESS_FINE_LOCATION")
            "bt" -> if (Build.VERSION.SDK_INT >= 31) listOf("android.permission.BLUETOOTH_CONNECT", if (asGuest) "android.permission.BLUETOOTH_SCAN" else "android.permission.BLUETOOTH_ADVERTISE")
                else if (asGuest) listOf("android.permission.ACCESS_FINE_LOCATION") else emptyList()
            else -> emptyList()
        }
        val mine = hub
        act.withPermissions(need) { ok ->
            if (!alive || hub !== mine) return@withPermissions
            if (!ok) { error("Bez tej zgody telefon nie znajdzie innych graczy. Możesz ją włączyć w ustawieniach aplikacji albo zagrać przez zwykłe Wi-Fi."); return@withPermissions }
            if ("android.permission.ACCESS_FINE_LOCATION" in need && !locationOn()) { error("Android wymaga włączonej lokalizacji, żeby szukać urządzeń w pobliżu. Włącz ją i spróbuj ponownie. Gra nie odczytuje Twojego położenia."); return@withPermissions }
            try { go() } catch (e: Exception) { error("Nie udało się uruchomić połączenia: ${e.message ?: e.javaClass.simpleName}") }
        }
    }

    private fun launch(kind: String, name: String) {
        when (kind) {
            "bt" -> act.askResult(Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE).putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 300)) { ok ->
                if (!alive) return@askResult
                if (!ok) error("Żeby znajomi Cię znaleźli, telefon musi być przez chwilę widoczny w Bluetooth.")
                else adapter?.let { a -> bt = BluetoothLan(act, a, hub, this, ::status).also { it.host() } }
            }
            "direct" -> { holdWifi(); val w = WifiLan(hub, this).also { wifi = it }; direct = DirectLan(act, w, this, ::status).also { it.host(name) } }
            else -> {
                holdWifi()
                val w = WifiLan(hub, this).also { wifi = it }
                Thread { try { w.host(name) } catch (_: Exception) { error("Nie udało się otworzyć gry w sieci.") } }.start()
            }
        }
    }

    private fun search(kind: String) {
        when (kind) {
            "bt" -> {
                val a = adapter ?: return error("Ten telefon nie ma Bluetooth.")
                val go = { bt = BluetoothLan(act, a, hub, this, ::status).also { it.scan() } }
                if (a.isEnabled) go() else act.askResult(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE)) { ok -> if (alive) { if (ok) go() else error("Włącz Bluetooth, żeby szukać gry.") } }
            }
            "direct" -> { holdWifi(); val w = WifiLan(hub, this).also { wifi = it }; direct = DirectLan(act, w, this, ::status).also { it.scan() } }
            else -> {
                holdWifi()
                val w = WifiLan(hub, this).also { wifi = it }
                Thread { try { w.scan() } catch (_: Exception) { error("Nie mogę szukać gier. Wpisz adres ręcznie.") } }.start()
            }
        }
    }

    fun shut() {
        alive = false
        hub.close(); direct?.close(); bt?.close(); wifi?.close()
        direct = null; bt = null; wifi = null
        lock?.let { if (it.isHeld) it.release() }; lock = null
        speed?.let { if (it.isHeld) it.release() }; speed = null
    }

    /** Bez tych blokad telefon ucina ogłoszenia i usypia radio między pakietami. */
    @Suppress("DEPRECATION")
    private fun holdWifi() {
        val m = act.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager ?: return
        lock = m.createMulticastLock("arena-brawl").apply { setReferenceCounted(false); acquire() }
        val mode = if (Build.VERSION.SDK_INT >= 29) 4 /* WIFI_MODE_FULL_LOW_LATENCY */ else WifiManager.WIFI_MODE_FULL_HIGH_PERF
        speed = m.createWifiLock(mode, "arena-brawl").apply { setReferenceCounted(false); acquire() }
    }
    private fun locationOn(): Boolean {
        val m = act.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return true
        return m.isProviderEnabled(LocationManager.GPS_PROVIDER) || m.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
    }
    @Suppress("DEPRECATION")
    private fun wifiNetwork(): Network? {
        val m = act.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return null
        return m.allNetworks.firstOrNull { m.getNetworkCapabilities(it)?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true }
    }
    override fun viaWifi(s: Socket) { if (direct == null) wifiNetwork()?.bindSocket(s) }
    override fun viaWifi(s: DatagramSocket) { wifiNetwork()?.bindSocket(s) }

    // ---------- zdarzenia do gry ----------
    override fun onPeer(id: Int) = if (guest) emit("open", JSONObject()) else emit("peer", JSONObject().put("id", id))
    override fun onMessage(id: Int, text: String) = emit("msg", JSONObject().put("id", id).put("m", text))
    override fun onDrop(id: Int) = emit("drop", JSONObject().put("id", id))
    override fun hosting(info: String) = emit("hosting", JSONObject().put("info", info))
    override fun found(list: List<Pair<String, String>>) =
        emit("found", JSONObject().put("list", JSONArray().apply { for ((a, n) in list) put(JSONObject().put("addr", a).put("name", n)) }))
    override fun error(text: String) = emit("error", JSONObject().put("text", text))
    private fun status(text: String) = emit("status", JSONObject().put("text", text))

    private val pending = ArrayList<String>()
    private fun emit(type: String, data: JSONObject) {
        if (!alive) return
        synchronized(pending) {
            pending.add(JSONArray().put(type).put(data).toString())
            if (pending.size > 1) return // paczka już czeka na wysłanie
        }
        act.runOnUiThread {
            val batch = synchronized(pending) { pending.joinToString(",", "[", "]").also { pending.clear() } }
            web.evaluateJavascript("window.__lan&&window.__lan($batch)", null)
        }
    }
}
