// Łącza między urządzeniami. Każde wygląda tak samo:
//   host(kind, name) / scan(kind) / join(kind, addr) / send(id, tekst, wolnoZgubić) / close()
// i woła `on(typ, dane)`. Gość widzi gospodarza jako id 0.
//   'hosting' {info}   gra ogłoszona, info = adres do wpisania ręcznie
//   'found'   {list}   znalezione gry [{addr, name}]
//   'open'    {}       gość połączony z gospodarzem
//   'peer'    {id}     u gospodarza pojawił się gość
//   'drop'    {id}     ktoś się rozłączył
//   'msg'     {id, m}  wiadomość
//   'error'   {text}   coś poszło nie tak
//   'status'  {text}   co się teraz dzieje

// Android: gniazda, Wi-Fi Direct i Bluetooth obsługuje kod w app/src/main/java (Lan*.kt).
export class NativeLink {
  static available() { return typeof window !== 'undefined' && !!window.AndroidLan; }
  constructor(on) {
    this.on = on; this.n = window.AndroidLan;
    window.__lan = batch => { for (const [type, d] of batch) this.on?.(type, d); };
  }
  kinds() { try { return JSON.parse(this.n.kinds()); } catch { return ['wifi']; } }
  host(kind, name) { this.n.host(kind, name); }
  scan(kind) { this.n.scan(kind); }
  join(kind, addr) { this.n.join(kind, addr); }
  send(id, text, drop = false) { this.n.send(id, text, drop); }
  kick(id) { this.n.kick(id); }
  close() { this.on = null; this.n.close(); }
}

// Przeglądarka: druga karta na tym samym komputerze. Służy do wypróbowania gry sieciowej bez telefonów.
export class TabLink {
  static available() { return typeof BroadcastChannel !== 'undefined'; }
  constructor(on) {
    this.on = on; this.me = Math.random().toString(36).slice(2, 10); this.peers = new Map(); this.next = 1; this.role = '';
    this.ch = new BroadcastChannel('arena-brawl');
    this.ch.onmessage = e => this.recv(e.data);
    this.bye = () => this.close();
    addEventListener('pagehide', this.bye);
  }
  kinds() { return ['tab']; }
  post(to, t, m) { this.ch?.postMessage({ from: this.me, to, t, m, name: this.name }); }
  recv(d) {
    if (d.to && d.to !== this.me) return;
    if (this.role === 'host') {
      if (d.t === 'who') return this.post(d.from, 'here');
      if (d.t === 'join') { const id = this.next++; this.peers.set(d.from, id); this.post(d.from, 'ok'); this.on?.('peer', { id }); return; }
      const id = this.peers.get(d.from);
      if (!id) return;
      if (d.t === 'bye') { this.peers.delete(d.from); this.on?.('drop', { id }); } else if (d.t === 'm') this.on?.('msg', { id, m: d.m });
    } else if (d.t === 'here') { this.found.set(d.from, d.name); this.on?.('found', { list: [...this.found].map(([addr, name]) => ({ addr, name })) }); }
    else if (d.from !== this.hostId) return;
    else if (d.t === 'ok') this.on?.('open', {});
    else if (d.t === 'bye') this.on?.('drop', { id: 0 });
    else if (d.t === 'm') this.on?.('msg', { id: 0, m: d.m });
  }
  host(kind, name) { this.role = 'host'; this.name = name; this.on('hosting', { info: '' }); this.post('', 'here'); }
  scan() { this.role = 'guest'; this.found = new Map(); this.on('found', { list: [] }); this.post('', 'who'); this.timer ||= setInterval(() => this.hostId || this.post('', 'who'), 1200); }
  join(kind, addr) { this.role = 'guest'; this.hostId = addr; this.post(addr, 'join'); }
  addrOf(id) { return this.role === 'host' ? [...this.peers].find(([, v]) => v === id)?.[0] : this.hostId; }
  send(id, m) { const to = this.addrOf(id); if (to) this.post(to, 'm', m); }
  kick(id) { const to = this.addrOf(id); if (to) { this.post(to, 'bye'); this.peers.delete(to); } }
  close() {
    if (!this.ch) return;
    clearInterval(this.timer);
    if (this.role === 'host') for (const a of this.peers.keys()) this.post(a, 'bye'); else if (this.hostId) this.post(this.hostId, 'bye');
    removeEventListener('pagehide', this.bye);
    this.on = null; this.ch.close(); this.ch = null;
  }
}

export const makeLink = on => (NativeLink.available() ? new NativeLink(on) : TabLink.available() ? new TabLink(on) : null);
