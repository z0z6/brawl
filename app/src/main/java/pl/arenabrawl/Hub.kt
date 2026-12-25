package pl.arenabrawl

import java.io.Closeable
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/** Dwa strumienie i zamykanie: pasuje zarówno do gniazda TCP, jak i Bluetooth. */
class Pipe(val input: InputStream, val output: OutputStream, private val closer: Closeable) : Closeable {
    override fun close() = closer.close()
}

/**
 * Wymiana wiadomości tekstowych z kilkoma urządzeniami naraz. Czysta Java, bez klas Androida,
 * więc testuje się na zwykłym komputerze (HubTest).
 *
 * Ramka: 4 bajty długości i tekst UTF-8. Pusta ramka to "żyję". Na początku obie strony wysyłają MAGIC,
 * żeby obce programy trafiające na ten port od razu odpadły.
 */
class Hub(private val listener: Listener) {
    interface Listener {
        fun onPeer(id: Int)
        fun onMessage(id: Int, text: String)
        fun onDrop(id: Int)
    }

    companion object {
        private const val MAGIC = 0x41425231 // ABR1
        private const val MAX_FRAME = 1 shl 20
        private const val MAX_QUEUE = 600
        const val BEAT_MS = 1500L
        const val DEAD_MS = 9000L
    }

    private val peers = ConcurrentHashMap<Int, Peer>()
    private val nextId = AtomicInteger(1)
    @Volatile private var closed = false

    val size: Int get() = peers.size

    /** Dodaje połączenie. Gość podaje id = 0, bo tak widzi gospodarza. */
    fun add(pipe: Pipe, id: Int = nextId.getAndIncrement()): Int {
        val p = Peer(id, pipe)
        if (closed) { p.shut(); return id }
        peers[id] = p
        p.start()
        return id
    }

    /** droppable: stan gry, który i tak zaraz się zdezaktualizuje; przy zatorze pomijamy go zamiast kolejkować. */
    fun send(id: Int, text: String, droppable: Boolean = false) {
        peers[id]?.send(text, droppable)
    }

    fun kick(id: Int) { peers[id]?.let { it.finish(); } }

    /** Zamyka wszystko, ale najpierw daje chwilę na wysłanie pożegnania. */
    fun close() {
        closed = true
        for (p in peers.values) p.finish()
    }

    private inner class Peer(val id: Int, val pipe: Pipe) {
        private val queue = LinkedBlockingQueue<ByteArray>()
        private val gone = AtomicBoolean(false)
        private val greeted = AtomicBoolean(false)
        @Volatile private var ending = false
        @Volatile private var lastRead = System.nanoTime()

        fun start() {
            thread("lan-read-$id") { read() }
            thread("lan-write-$id") { write() }
        }

        private fun thread(name: String, body: () -> Unit) = Thread(body, name).apply { isDaemon = true; start() }

        fun send(text: String, droppable: Boolean) {
            if (gone.get() || ending) return
            if (droppable && queue.size > 3) return
            if (queue.size > MAX_QUEUE) { shut(); return }
            queue.offer(text.toByteArray(Charsets.UTF_8))
        }

        fun finish() { ending = true; queue.offer(ByteArray(0)) }

        private fun read() {
            try {
                val s = DataInputStream(pipe.input.buffered(1 shl 14))
                if (s.readInt() != MAGIC) throw IOException("obcy program")
                lastRead = System.nanoTime()
                greeted.set(true)
                listener.onPeer(id)
                while (!gone.get()) {
                    val n = s.readInt()
                    if (n < 0 || n > MAX_FRAME) throw IOException("zła ramka: $n")
                    lastRead = System.nanoTime()
                    if (n == 0) continue
                    val b = ByteArray(n)
                    s.readFully(b)
                    lastRead = System.nanoTime()
                    listener.onMessage(id, String(b, Charsets.UTF_8))
                }
            } catch (_: IOException) {
            } finally { shut() }
        }

        private fun write() {
            try {
                val s = DataOutputStream(pipe.output.buffered(1 shl 14))
                s.writeInt(MAGIC); s.flush()
                while (!gone.get()) {
                    val b = queue.poll(BEAT_MS, TimeUnit.MILLISECONDS)
                    if ((System.nanoTime() - lastRead) / 1_000_000 > DEAD_MS) throw IOException("cisza")
                    if (b == null) { s.writeInt(0); s.flush(); continue }
                    if (b.isNotEmpty()) { s.writeInt(b.size); s.write(b) }
                    if (queue.isEmpty()) { s.flush(); if (ending) break }
                }
                // chwila, żeby pożegnanie doszło przed zamknięciem gniazda
                if (ending) Thread.sleep(150)
            } catch (_: IOException) {
            } catch (_: InterruptedException) {
            } finally { shut() }
        }

        fun shut() {
            if (!gone.compareAndSet(false, true)) return
            peers.remove(id, this)
            try { pipe.close() } catch (_: IOException) { }
            if (greeted.get()) listener.onDrop(id) else if (id == 0) listener.onDrop(0)
        }
    }
}
