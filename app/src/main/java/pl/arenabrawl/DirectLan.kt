package pl.arenabrawl

import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.wifi.WpsInfo
import android.net.wifi.p2p.WifiP2pConfig
import android.net.wifi.p2p.WifiP2pManager
import android.net.wifi.p2p.nsd.WifiP2pDnsSdServiceInfo
import android.net.wifi.p2p.nsd.WifiP2pDnsSdServiceRequest
import android.os.Handler
import android.os.Looper

/**
 * Wi-Fi Direct: telefony łączą się wprost, bez routera. Gospodarz zakłada grupę, a po połączeniu
 * dalej działa to samo co w zwykłym Wi-Fi (WifiLan). Uprawnienia sprawdza wcześniej LanBridge.
 */
@SuppressLint("MissingPermission")
class DirectLan(private val ctx: Context, private val wifi: WifiLan, private val events: WifiLan.Events, private val status: (String) -> Unit) {
    private val main = Handler(Looper.getMainLooper())
    private val manager = ctx.getSystemService(Context.WIFI_P2P_SERVICE) as? WifiP2pManager
    private val channel = manager?.initialize(ctx, Looper.getMainLooper(), null)
    private val names = HashMap<String, String>()
    private var shown = emptyList<Pair<String, String>>()
    private var open = true
    private var hosting = false
    private var joining = false
    private var linked = false

    private val receiver = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) {
            when (i.action) {
                WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION -> if (!hosting) refresh()
                WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION -> if (!hosting && joining) connected()
                WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION ->
                    if (i.getIntExtra(WifiP2pManager.EXTRA_WIFI_STATE, -1) == WifiP2pManager.WIFI_P2P_STATE_DISABLED) events.error("Włącz Wi-Fi w telefonie. Internet nie jest potrzebny, samo Wi-Fi tak.")
            }
        }
    }

    init {
        val f = IntentFilter()
        f.addAction(WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION)
        f.addAction(WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION)
        f.addAction(WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION)
        ctx.registerReceiver(receiver, f)
    }

    private fun act(fail: String? = null, ok: () -> Unit = {}) = object : WifiP2pManager.ActionListener {
        override fun onSuccess() { if (open) ok() }
        override fun onFailure(reason: Int) {
            if (open && fail != null) events.error(if (reason == WifiP2pManager.P2P_UNSUPPORTED) "Ten telefon nie obsługuje Wi-Fi Direct." else fail)
        }
    }

    // ---------- gospodarz ----------
    fun host(name: String) {
        val m = manager ?: return events.error("Ten telefon nie obsługuje Wi-Fi Direct.")
        hosting = true
        wifi.host(name)
        // stara grupa po poprzedniej grze przeszkadza w założeniu nowej
        m.removeGroup(channel, object : WifiP2pManager.ActionListener {
            override fun onSuccess() { main.postDelayed({ create(name) }, 600) }
            override fun onFailure(reason: Int) { create(name) }
        })
    }
    private fun create(name: String) {
        val m = manager ?: return
        if (!open) return
        m.createGroup(channel, act("Nie udało się założyć grupy Wi-Fi Direct. Wyłącz i włącz Wi-Fi, a potem spróbuj ponownie.") {
            val info = WifiP2pDnsSdServiceInfo.newInstance("ArenaBrawl", "_arenabrawl._tcp", mapOf("n" to name))
            m.addLocalService(channel, info, act())
            m.discoverPeers(channel, act())
            main.postDelayed({
                if (open) m.requestGroupInfo(channel) { g -> if (g != null) status("Kto nie widzi gry na liście, może wejść w ustawienia Wi-Fi, połączyć się z siecią ${g.networkName} (hasło ${g.passphrase}) i wybrać w grze „Wi-Fi”.") }
            }, 1200)
        })
    }

    // ---------- gość ----------
    fun scan() {
        val m = manager ?: return events.error("Ten telefon nie obsługuje Wi-Fi Direct.")
        events.found(emptyList())
        m.setDnsSdResponseListeners(channel, { _, _, _ -> }, { domain, txt, device ->
            if (domain.lowercase().contains("_arenabrawl")) { names[device.deviceAddress] = txt["n"] ?: device.deviceName; refresh() }
        })
        m.clearServiceRequests(channel, act {
            m.addServiceRequest(channel, WifiP2pDnsSdServiceRequest.newInstance(), act { look() })
        })
    }
    private fun look() {
        val m = manager ?: return
        if (!open || joining) return
        m.discoverPeers(channel, act())
        m.discoverServices(channel, act())
        main.postDelayed({ look() }, 12000)
    }
    private fun refresh() {
        manager?.requestPeers(channel) { peers ->
            // gospodarz jest właścicielem grupy; nazwa gracza dochodzi z ogłoszenia, a do tego czasu widać nazwę telefonu
            val list = peers.deviceList.filter { it.isGroupOwner || names.containsKey(it.deviceAddress) }
                .map { it.deviceAddress to (names[it.deviceAddress] ?: it.deviceName) }
            if (list != shown) { shown = list; events.found(list) }
        }
    }
    fun join(addr: String) {
        val m = manager ?: return
        joining = true
        status("Łączę. Na telefonie gospodarza może wyskoczyć pytanie o zgodę.")
        val c = WifiP2pConfig().apply { deviceAddress = addr; wps.setup = WpsInfo.PBC; groupOwnerIntent = 0 }
        m.connect(channel, c, act("Nie udało się połączyć przez Wi-Fi Direct. Spróbujcie jeszcze raz."))
        main.postDelayed({ if (open && !linked) { joining = false; events.error("Gospodarz nie odpowiada. Sprawdź, czy zaakceptował połączenie.") } }, 45000)
    }
    private fun connected() {
        manager?.requestConnectionInfo(channel) { info ->
            if (!open || linked || info == null || !info.groupFormed || info.isGroupOwner) return@requestConnectionInfo
            val host = info.groupOwnerAddress?.hostAddress ?: return@requestConnectionInfo
            linked = true
            wifi.join(host, 5)
        }
    }

    fun close() {
        if (!open) return
        open = false
        main.removeCallbacksAndMessages(null)
        try { ctx.unregisterReceiver(receiver) } catch (_: IllegalArgumentException) { }
        val m = manager ?: return
        m.clearLocalServices(channel, null); m.clearServiceRequests(channel, null)
        if (joining && !linked) m.cancelConnect(channel, null)
        m.stopPeerDiscovery(channel, null); m.removeGroup(channel, null)
    }
}
