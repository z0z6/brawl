// Gra w sieci lokalnej na komputerze. Ten sam protokół co w aplikacji na Androida (Hub.kt i WifiLan.kt),
// więc komputer i telefony widzą się nawzajem. Nic nie wychodzi poza sieć domową.
const net = require('node:net'), dgram = require('node:dgram'), os = require('node:os');

const MAGIC = 0x41425231, MAX_FRAME = 1 << 20, MAX_WAIT = 2 << 20, BEAT = 1500, DEAD = 9000;
const TCP = 47700, UDP = 47701, ASK = 'ABR1?', HERE = 'ABR1!';

// karty wirtualne (Docker, maszyny) mają adresy, pod którymi nikt nie znajdzie gry
const VIRTUAL = /^(docker|br-|veth|virbr|vmnet|vbox|tun|tap|zt|wg|tailscale)|vEthernet|VirtualBox|VMware|WSL|Loopback/i;
const cards = () => Object.entries(os.networkInterfaces()).filter(([n]) => !VIRTUAL.test(n)).flatMap(([, l]) => l).filter(a => a.family === 'IPv4' && !a.internal);
const addresses = () => cards().map(a => a.address).filter(a => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a));
const broadcasts = () => {
  const out = cards().map(a => { const m = a.netmask.split('.').map(Number); return a.address.split('.').map((v, i) => (+v & m[i]) | (~m[i] & 255)).join('.'); });
  return [...new Set([...out, '255.255.255.255'])];
};

class Peer {
  constructor(sock, id, lan) {
    Object.assign(this, { sock, id, lan, buf: Buffer.alloc(0), greeted: false, gone: false, heard: Date.now() });
    sock.setNoDelay(true);
    const hello = Buffer.alloc(4); hello.writeUInt32BE(MAGIC); sock.write(hello);
    sock.on('data', d => this.read(d)); sock.on('error', () => {}); sock.on('close', () => this.shut());
    this.beat = setInterval(() => { if (Date.now() - this.heard > DEAD) this.shut(); else if (!this.ending) sock.write(Buffer.alloc(4)); }, BEAT);
  }
  read(d) {
    this.heard = Date.now();
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    if (!this.greeted) {
      if (this.buf.length < 4) return;
      if (this.buf.readUInt32BE(0) !== MAGIC) return this.shut(); // obcy program
      this.buf = this.buf.subarray(4); this.greeted = true;
      this.lan.emit(this.id ? 'peer' : 'open', this.id ? { id: this.id } : {});
    }
    while (!this.gone && this.buf.length >= 4) {
      const n = this.buf.readInt32BE(0);
      if (n < 0 || n > MAX_FRAME) return this.shut();
      if (this.buf.length < 4 + n) return;
      const m = this.buf.toString('utf8', 4, 4 + n);
      this.buf = this.buf.subarray(4 + n);
      if (n) this.lan.emit('msg', { id: this.id, m });
    }
  }
  send(text, droppable) {
    if (this.gone || this.ending) return;
    const wait = this.sock.writableLength;
    if (droppable && wait > 4096) return; // stary stan gry i tak zaraz się zdezaktualizuje
    if (wait > MAX_WAIT) return this.shut();
    const b = Buffer.from(text, 'utf8'), h = Buffer.alloc(4); h.writeInt32BE(b.length);
    this.sock.write(Buffer.concat([h, b]));
  }
  // pożegnanie musi dojść przed zamknięciem
  finish() { if (this.gone || this.ending) return; this.ending = true; this.sock.end(); setTimeout(() => this.shut(), 600); }
  shut() {
    if (this.gone) return;
    this.gone = true; clearInterval(this.beat); this.sock.destroy(); this.lan.peers.delete(this.id);
    if (this.greeted || !this.id) this.lan.emit('drop', { id: this.id });
  }
}

class Lan {
  // on(typ, dane): te same zdarzenia co w web/src/link.js
  constructor(on, udpPort = UDP) { this.on = on; this.udpPort = udpPort; this.peers = new Map(); this.next = 1; this.open = true; this.timers = []; this.found = new Map(); }
  emit(t, d) { if (this.open) this.on(t, d); }
  add(sock, id = this.next++) { const p = new Peer(sock, id, this); this.peers.set(id, p); return p; }

  host(name) {
    const s = this.server = net.createServer(c => this.add(c));
    s.on('error', () => { if (!this.retry) { this.retry = true; s.listen(0); } else this.emit('error', { text: 'Nie udało się otworzyć gry w sieci.' }); });
    s.on('listening', () => {
      const port = s.address().port, card = `${HERE}${port}|${String(name).slice(0, 24)}`;
      this.udp((text, from) => { if (text === ASK) this.say(from, card); }, () => { const tell = () => broadcasts().forEach(b => this.say(b, card)); tell(); this.timers.push(setInterval(tell, 1000)); });
      this.emit('hosting', { info: addresses().map(a => (port === TCP ? a : `${a}:${port}`)).join('  ') });
      if (process.platform === 'win32') this.emit('status', { text: 'Jeśli Windows zapyta o zaporę, zezwól grze w sieciach prywatnych. Inaczej nikt nie dołączy.' });
    });
    s.listen(TCP);
  }
  scan() {
    this.emit('found', { list: [] });
    const tell = () => this.emit('found', { list: [...this.found].map(([addr, g]) => ({ addr, name: g.name })) });
    this.udp((text, from) => {
      if (!text.startsWith(HERE)) return;
      const port = parseInt(text.slice(HERE.length), 10); if (!port) return;
      const addr = `${from}:${port}`, isNew = !this.found.has(addr);
      this.found.set(addr, { name: text.slice(text.indexOf('|') + 1).slice(0, 24), t: Date.now() });
      if (isNew) tell();
    }, () => {
      const ask = () => {
        broadcasts().forEach(b => this.say(b, ASK));
        let gone = false; for (const [a, g] of this.found) if (Date.now() - g.t > 5000) { this.found.delete(a); gone = true; }
        if (gone) tell();
      };
      ask(); this.timers.push(setInterval(ask, 1200));
    });
  }
  join(addr) {
    const [host, p] = String(addr).trim().split(':'), port = +p || TCP;
    if (net.isIP(host) !== 4) return this.emit('error', { text: 'Wpisz adres z ekranu gospodarza, na przykład 192.168.1.5.' });
    let tries = 0;
    const go = () => {
      if (!this.open) return;
      const s = net.connect({ host, port }), t = setTimeout(() => s.destroy(new Error('czas')), 3000);
      const fail = () => { clearTimeout(t); s.destroy(); if (++tries < 3) setTimeout(go, 500); else this.emit('error', { text: `Nie udało się połączyć z ${host}. Sprawdźcie, czy oba urządzenia są w tej samej sieci Wi-Fi i czy zapora komputera nie blokuje gry.` }); };
      s.once('error', fail);
      s.once('connect', () => { clearTimeout(t); s.off('error', fail); this.add(s, 0); });
    };
    go();
  }
  udp(got, ready) {
    const u = this.sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    u.on('error', () => { try { u.close(); } catch { /* już zamknięte */ } this.sock = null; this.emit('error', { text: 'Nie mogę szukać gier w tej sieci. Wpisz adres ręcznie.' }); });
    u.on('message', (m, r) => got(m.toString('utf8'), r.address));
    u.bind(this.udpPort, () => { u.setBroadcast(true); if (this.open) ready(); });
  }
  say(to, text) { try { this.sock?.send(text, this.udpPort, to, () => {}); } catch { /* karta sieciowa zniknęła */ } }
  send(id, text, drop) { this.peers.get(id)?.send(text, drop); }
  kick(id) { this.peers.get(id)?.finish(); }
  close() {
    this.open = false; this.timers.forEach(clearInterval);
    for (const p of this.peers.values()) p.finish();
    this.server?.close(); try { this.sock?.close(); } catch { /* już zamknięte */ } this.sock = null;
  }
}
module.exports = { Lan, addresses, broadcasts, TCP, UDP };
