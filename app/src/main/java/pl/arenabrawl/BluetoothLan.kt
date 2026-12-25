package pl.arenabrawl

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothServerSocket
import android.bluetooth.BluetoothSocket
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Handler
import android.os.Looper
import java.io.IOException
import java.util.UUID

/** Bluetooth bez parowania: gospodarz jest widoczny przez 5 minut, goście wybierają go z listy telefonów w pobliżu. */
@SuppressLint("MissingPermission")
class BluetoothLan(private val ctx: Context, private val adapter: BluetoothAdapter, private val hub: Hub, private val events: WifiLan.Events, private val status: (String) -> Unit) {
    private val id: UUID = UUID.fromString("7a1c5f0e-3b52-4d0a-9c1e-a12eab2a3101")
    private val main = Handler(Looper.getMainLooper())
    private val found = LinkedHashMap<String, String>()
    @Volatile private var open = true
    private var server: BluetoothServerSocket? = null
    private var receiver: BroadcastReceiver? = null
    private var joining = false

    private fun thread(name: String, body: () -> Unit) = Thread(body, name).apply { isDaemon = true; start() }

    fun host() {
        val s = try { adapter.listenUsingInsecureRfcommWithServiceRecord("ArenaBrawl", id) } catch (_: IOException) {
            return events.error("Bluetooth nie chce ruszyć. Wyłącz go i włącz ponownie.")
        }
        server = s
        thread("bt-accept") {
            while (open) {
                val c = try { s.accept() } catch (_: IOException) { break }
                adopt(c, null)
            }
        }
        events.hosting(adapter.name ?: "")
    }

    fun scan() {
        val r = object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) {
                when (i.action) {
                    BluetoothDevice.ACTION_FOUND, BluetoothDevice.ACTION_NAME_CHANGED -> {
                        @Suppress("DEPRECATION")
                        val d = i.getParcelableExtra<BluetoothDevice>(BluetoothDevice.EXTRA_DEVICE) ?: return
                        see(d)
                    }
                    BluetoothAdapter.ACTION_DISCOVERY_FINISHED -> main.postDelayed({ if (open && !joining) adapter.startDiscovery() }, 1500)
                }
            }
        }
        receiver = r
        ctx.registerReceiver(r, IntentFilter().apply {
            addAction(BluetoothDevice.ACTION_FOUND); addAction(BluetoothDevice.ACTION_NAME_CHANGED); addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED)
        })
        events.found(emptyList())
        adapter.bondedDevices.orEmpty().forEach { see(it) }
        adapter.cancelDiscovery()
        if (!adapter.startDiscovery()) events.error("Nie mogę szukać urządzeń Bluetooth. Na starszych telefonach trzeba też włączyć lokalizację.")
    }
    private fun see(d: BluetoothDevice) {
        val major = d.bluetoothClass?.majorDeviceClass
        // słuchawki i zegarki nie zagrają; tablety zgłaszają się jako komputery
        if (major != null && major != BluetoothClass.Device.Major.PHONE && major != BluetoothClass.Device.Major.COMPUTER && major != BluetoothClass.Device.Major.UNCATEGORIZED) return
        val name = d.name ?: return
        if (found.put(d.address, name) != name) events.found(found.map { it.key to it.value })
    }

    fun join(addr: String) {
        joining = true
        adapter.cancelDiscovery()
        val name = found[addr] ?: "telefonem"
        status("Łączę z: $name")
        thread("bt-join") {
            for (i in 0 until 3) {
                if (!open) return@thread
                val s: BluetoothSocket = try { adapter.getRemoteDevice(addr).createInsecureRfcommSocketToServiceRecord(id) } catch (_: Exception) { break }
                try { s.connect(); adopt(s, 0); return@thread } catch (_: IOException) {
                    try { s.close() } catch (_: IOException) { }
                    Thread.sleep(700)
                }
            }
            joining = false
            if (open) {
                events.error("Nie udało się połączyć. Sprawdź, czy na tamtym telefonie jest otwarty pokój przez Bluetooth.")
                main.post { if (open) adapter.startDiscovery() }
            }
        }
    }

    private fun adopt(s: BluetoothSocket, peer: Int?) {
        try {
            val p = Pipe(s.inputStream, s.outputStream, s)
            if (peer == null) hub.add(p) else hub.add(p, peer)
        } catch (_: IOException) { }
    }

    fun close() {
        if (!open) return
        open = false
        main.removeCallbacksAndMessages(null)
        receiver?.let { try { ctx.unregisterReceiver(it) } catch (_: IllegalArgumentException) { } }
        try { adapter.cancelDiscovery() } catch (_: SecurityException) { }
        try { server?.close() } catch (_: IOException) { }
    }
}
