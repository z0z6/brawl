package pl.arenabrawl

import java.io.IOException
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.util.Collections

/**
 * Wi-Fi i hotspot: gospodarz otwiera port TCP i co sekundę ogłasza się w sieci lokalnej (UDP).
 * Nic nie wychodzi poza sieć, do której podłączone są telefony. Bez klas Androida, żeby dało się testować.
 */
class WifiLan(private val hub: Hub, private val events: Events, private val udpPort: Int = UDP_PORT) {
    interface Events {
        fun hosting(info: String)
        fun found(list: List<Pair<String, String>>)
        fun error(text: String)
        /** Gniazda gościa muszą iść przez Wi-Fi, nawet gdy telefon woli internet z komórki. */
        fun viaWifi(s: Socket) {}
        fun viaWifi(s: DatagramSocket) {}
    }

    companion object {
        const val TCP_PORT = 47700
        const val UDP_PORT = 47701
        private const val ASK = "ABR1?"
        private const val HERE = "ABR1!"

        private fun interfaces() = try {
            Collections.list(NetworkInterface.getNetworkInterfaces()).filter { it.isUp && !it.isLoopback }
        } catch (_: Exception) { emptyList<NetworkInterface>() }

        fun addresses(): List<String> = interfaces()
            .filterNot { it.name.startsWith("rmnet") || it.name.startsWith("ccmni") || it.name.startsWith("tun") || it.name.startsWith("dummy") }
            .flatMap { Collections.list(it.inetAddresses) }
            .filterIsInstance<Inet4Address>().filter { it.isSiteLocalAddress }.mapNotNull { it.hostAddress }

        private fun broadcasts(): List<InetAddress> =
            (interfaces().flatMap { i -> i.interfaceAddresses.mapNotNull { it.broadcast } } + InetAddress.getByName("255.255.255.255")).distinct()
    }

    @Volatile private var open = true
    private var server: ServerSocket? = null
    private var udp: DatagramSocket? = null
    private val found = LinkedHashMap<String, Pair<String, Long>>()

    private fun thread(name: String, body: () -> Unit) = Thread(body, name).apply { isDaemon = true; start() }

    // ---------- gospodarz ----------
    fun host(name: String, announce: Boolean = true): Int {
        val s = ServerSocket()
        s.reuseAddress = true
        try { s.bind(InetSocketAddress(TCP_PORT)) } catch (_: IOException) { s.bind(InetSocketAddress(0)) }
        server = s
        val port = s.localPort
        thread("lan-accept") {
            while (open) {
                val c = try { s.accept() } catch (_: IOException) { break }
                adopt(c, null)
            }
        }
        if (announce) startUdp { text, from -> if (text == ASK) say(from, "$HERE$port|$name") }?.let { u ->
            thread("lan-beacon") {
                while (open && !u.isClosed) {
                    for (b in broadcasts()) say(b, "$HERE$port|$name")
                    Thread.sleep(1000)
                }
            }
        }
        events.hosting(addresses().joinToString("  ") { if (port == TCP_PORT) it else "$it:$port" })
        return port
    }

    // ---------- gość ----------
    fun scan() {
        val asker = DatagramSocket().apply { broadcast = true }
        try { events.viaWifi(asker) } catch (_: Exception) { }
        events.found(emptyList())
        val u = startUdp { text, from ->
            if (!text.startsWith(HERE)) return@startUdp
            val port = text.substring(HERE.length).substringBefore('|').toIntOrNull() ?: return@startUdp
            val addr = "${from.hostAddress}:$port"
            synchronized(found) {
                val old = found.put(addr, text.substringAfter('|').take(24) to System.currentTimeMillis())
                if (old == null) publish()
            }
        } ?: return
        thread("lan-ask") {
            while (open && !u.isClosed) {
                for (b in broadcasts()) try {
                    val d = ASK.toByteArray()
                    val p = DatagramPacket(d, d.size, b, udpPort)
                    asker.send(p); u.send(p)
                } catch (_: IOException) { }
                Thread.sleep(1200)
                synchronized(found) {
                    val limit = System.currentTimeMillis() - 5000
                    if (found.entries.removeAll { it.value.second < limit }) publish()
                }
            }
            asker.close()
        }
    }
    private fun publish() = events.found(found.map { it.key to it.value.first })

    /** addr: "192.168.1.5" albo "192.168.1.5:47700". tries: Wi-Fi Direct potrzebuje chwili, zanim sieć ruszy. */
    fun join(addr: String, tries: Int = 2) {
        thread("lan-join") {
            val host = addr.trim().substringBefore(':')
            val port = addr.trim().substringAfter(':', "").toIntOrNull() ?: TCP_PORT
            if (!Regex("""\d{1,3}(\.\d{1,3}){3}""").matches(host)) { events.error("Wpisz adres z ekranu gospodarza, na przykład 192.168.1.5."); return@thread }
            repeat(tries * 2) { i ->
                if (!open) return@thread
                val s = Socket()
                try {
                    if (i % 2 == 0) try { events.viaWifi(s) } catch (_: Exception) { }
                    s.connect(InetSocketAddress(host, port), 3000)
                    adopt(s, 0)
                    return@thread
                } catch (_: IOException) {
                    try { s.close() } catch (_: IOException) { }
                    if (i < tries * 2 - 1) Thread.sleep(500)
                }
            }
            if (open) events.error("Nie udało się połączyć z $host. Sprawdźcie, czy oba telefony są w tej samej sieci Wi-Fi.")
        }
    }

    private fun adopt(s: Socket, id: Int?) {
        try {
            s.tcpNoDelay = true
            val p = Pipe(s.getInputStream(), s.getOutputStream(), s)
            if (id == null) hub.add(p) else hub.add(p, id)
        } catch (_: IOException) { }
    }

    // ---------- ogłoszenia ----------
    private fun startUdp(got: (String, InetAddress) -> Unit): DatagramSocket? {
        val u = try {
            DatagramSocket(null).apply { reuseAddress = true; broadcast = true; bind(InetSocketAddress(udpPort)) }
        } catch (_: IOException) {
            events.error("Nie mogę szukać gier w tej sieci. Wpisz adres ręcznie."); return null
        }
        udp = u
        thread("lan-udp") {
            val buf = ByteArray(512)
            while (open) {
                val p = DatagramPacket(buf, buf.size)
                try { u.receive(p) } catch (_: IOException) { break }
                got(String(p.data, 0, p.length, Charsets.UTF_8), p.address)
            }
        }
        return u
    }
    private fun say(to: InetAddress, text: String) {
        val d = text.toByteArray(Charsets.UTF_8)
        try { udp?.send(DatagramPacket(d, d.size, to, udpPort)) } catch (_: IOException) { }
    }

    fun close() {
        open = false
        try { server?.close() } catch (_: IOException) { }
        udp?.close()
    }
}
