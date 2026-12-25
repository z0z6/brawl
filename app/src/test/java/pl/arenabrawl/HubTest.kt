package pl.arenabrawl

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.Socket
import java.util.concurrent.CopyOnWriteArrayList

/** Prawdziwe gniazda na jednym komputerze: gospodarz, dwoje gości, szukanie gry, zator i rozłączenie. */
class HubTest {
    private class Side : Hub.Listener, WifiLan.Events {
        val peers = CopyOnWriteArrayList<Int>()
        val drops = CopyOnWriteArrayList<Int>()
        val got = CopyOnWriteArrayList<Pair<Int, String>>()
        val errors = CopyOnWriteArrayList<String>()
        @Volatile var games = emptyList<Pair<String, String>>()
        val hub = Hub(this)
        val lan = WifiLan(hub, this)
        override fun onPeer(id: Int) { peers += id }
        override fun onMessage(id: Int, text: String) { got += id to text }
        override fun onDrop(id: Int) { drops += id }
        override fun hosting(info: String) {}
        override fun found(list: List<Pair<String, String>>) { games = list }
        override fun error(text: String) { errors += text }
        fun close() { hub.close(); lan.close() }
    }

    private fun wait(what: String, ms: Long = 5000, ok: () -> Boolean) {
        val end = System.currentTimeMillis() + ms
        while (!ok()) { assertTrue("Nie doczekałem się: $what", System.currentTimeMillis() < end); Thread.sleep(5) }
    }

    @Test fun hostAndTwoGuests() {
        val host = Side(); val a = Side(); val b = Side()
        val port = host.lan.host("Ola")
        a.lan.join("127.0.0.1:$port"); b.lan.join("127.0.0.1:$port")
        wait("gości") { host.peers.size == 2 && a.peers.size == 1 && b.peers.size == 1 }
        assertEquals(listOf(0), a.peers.toList())

        val big = "Zażółć gęślą jaźń ".repeat(2000)
        a.hub.send(0, big)
        for (i in 0 until 300) a.hub.send(0, "m$i")
        wait("wiadomości") { host.got.size == 301 }
        assertEquals(big, host.got[0].second)
        assertEquals((0 until 300).map { "m$it" }, host.got.drop(1).map { it.second })

        val idA = host.got[0].first
        host.hub.send(idA, "tylko do a")
        wait("odpowiedź") { a.got.size == 1 }
        assertEquals(0, b.got.size)

        // pożegnanie dochodzi przed rozłączeniem
        host.hub.send(idA, "pa"); host.hub.kick(idA)
        wait("rozłączenie") { a.drops.size == 1 && host.drops.contains(idA) }
        assertEquals("pa", a.got.last().second)
        assertEquals(1, host.hub.size)
        host.close(); a.close()
        wait("koniec u b") { b.drops.size == 1 }
        b.close()
    }

    @Test fun strangerIsIgnored() {
        val host = Side(); val port = host.lan.host("Ola", announce = false)
        Socket("127.0.0.1", port).use { it.getOutputStream().write("GET / HTTP/1.1\r\n\r\n".toByteArray()); Thread.sleep(200) }
        Thread.sleep(200)
        assertEquals(0, host.peers.size); assertEquals(0, host.drops.size); assertEquals(0, host.hub.size)
        host.close()
    }

    @Test fun badAddressGivesAdvice() {
        val g = Side(); g.lan.join("telefon Oli")
        wait("podpowiedź") { g.errors.isNotEmpty() }
        assertTrue(g.errors[0].contains("192.168"))
        g.close()
    }

    @Test fun slowPeerSkipsOldState() {
        val got = CopyOnWriteArrayList<String>()
        val hub = Hub(object : Hub.Listener { override fun onPeer(id: Int) {}; override fun onMessage(id: Int, text: String) { got += text }; override fun onDrop(id: Int) {} })
        val gate = Object(); var openGate = false
        val slow = object : java.io.OutputStream() {
            var n = 0L
            override fun write(b: Int) { synchronized(gate) { while (!openGate) gate.wait() }; n++ }
        }
        val never = object : java.io.InputStream() { override fun read(): Int { Thread.sleep(3000); return -1 } }
        val id = hub.add(Pipe(never, slow, { }))
        for (i in 0 until 500) hub.send(id, "stan $i", droppable = true)
        assertEquals(1, hub.size) // zator nie rozłącza, bo stary stan jest pomijany
        for (i in 0 until 700) hub.send(id, "ważne $i")
        assertEquals(0, hub.size) // ale kolejka bez końca już tak
        synchronized(gate) { openGate = true; gate.notifyAll() }
    }
}
