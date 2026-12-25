// Prawdziwe gniazda na jednym komputerze: gospodarz, dwoje gości, szukanie, pożegnanie, obcy program.
const assert = require('node:assert/strict'), net = require('node:net');
const { Lan, broadcasts } = require('../lan.js');
const side = () => { const s = { ev: [] }; s.lan = new Lan((t, d) => s.ev.push([t, d]), 47791); s.of = t => s.ev.filter(e => e[0] === t).map(e => e[1]); return s; };
const wait = async (what, ok, ms = 6000) => { const end = Date.now() + ms; while (!ok()) { assert.ok(Date.now() < end, 'Nie doczekałem się: ' + what); await new Promise(r => setTimeout(r, 5)); } };
(async () => {
  const h = side(), a = side(), b = side();
  h.lan.host('Ola'); await wait('start', () => h.of('hosting').length);
  const addr = '127.0.0.1:' + h.lan.server.address().port;
  a.lan.join(addr); b.lan.join(addr);
  await wait('gości', () => h.of('peer').length === 2 && a.of('open').length === 1 && b.of('open').length === 1);
  const big = 'Zażółć gęślą jaźń '.repeat(4000);
  a.lan.send(0, big); for (let i = 0; i < 300; i++) a.lan.send(0, 'm' + i);
  await wait('wiadomości', () => h.of('msg').length === 301);
  assert.equal(h.of('msg')[0].m, big); assert.deepEqual(h.of('msg').slice(1).map(m => m.m), Array.from({ length: 300 }, (_, i) => 'm' + i));
  const id = h.of('msg')[0].id;
  h.lan.send(id, 'pa'); h.lan.kick(id);
  await wait('rozłączenie', () => a.of('drop').length === 1 && h.of('drop').length === 1);
  assert.equal(a.of('msg').at(-1).m, 'pa'); assert.equal(b.of('msg').length, 0);
  const s = net.connect(h.lan.server.address().port, '127.0.0.1'); s.on('error', () => {}); s.resume(); s.write('GET / HTTP/1.1\r\n\r\n'); await new Promise(r => s.on('close', r));
  assert.equal(h.of('peer').length, 2);
  h.lan.close(); await wait('koniec u b', () => b.of('drop').length === 1);
  a.lan.join('komputer Oli'); assert.match(a.of('error')[0].text, /192\.168/);
  assert.ok(broadcasts().includes('255.255.255.255'));
  a.lan.close(); b.lan.close(); console.log('sieć na komputerze: OK'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
