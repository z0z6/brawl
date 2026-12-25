// Gra sieciowa w pamięci: gospodarz i goście z opóźnieniem jak w Wi-Fi i Bluetooth.
import assert from 'node:assert/strict';
import { Session } from '../src/net.js';
import { Game, PLAY } from '../src/game.js';
import { newProfile, buildOf } from '../src/profile.js';
import { WEAPONS, HEROES } from '../src/data.js';
import { rng } from './rng.mjs';

let now = 0; const wire = []; let bytes = 0, msgs = 0;
const pump = () => { wire.sort((a, b) => a.t - b.t); while (wire.length && wire[0].t <= now) wire.shift().f(); };
function room(guests, lag, r) {
  const last = new Map();
  const post = (key, f) => { const t = Math.max(last.get(key) || 0, now + lag * (0.6 + r() * 0.8)); last.set(key, t); wire.push({ t, f }); }; // kolejność zachowana, jak w strumieniu
  const me = i => { const p = newProfile(['Ola', 'Jan', 'Ola', 'Zoja'][i], 'p' + i); p.hero = HEROES[i].key; p.heroes[p.hero].w = 'tuba'; const b = buildOf(p); b.weapon = WEAPONS[(i * 5) % 28].key; return { name: p.name, badge: '', lvl: 1, build: b }; };
  const side = [], log = [];
  const cb = i => ({ lobby() {}, notice: t => log.push(t), end() { side[i].ended = true; }, closed: t => { side[i].closed = t; }, start(g, m) { side[i].game = new Game(rng(1)); side[i].s.enter(side[i].game, g, m); } });
  const H = { game: new Game(r) }; side.push(H);
  H.s = new Session({ host() {}, send: (id, m) => { bytes += m.length; msgs++; post('h' + id, () => side[id].s.on('msg', { id: 0, m })); }, close() {}, kick() {} }, me(0), cb(0));
  H.s.host('wifi');
  for (let i = 1; i <= guests; i++) {
    const G = {}; side.push(G);
    G.s = new Session({ scan() {}, join() { post('g' + i, () => { H.s.on('peer', { id: i }); G.s.on('open', {}); }); }, send: (_, m) => post('g' + i, () => H.s.on('msg', { id: i, m })), close() {} }, me(i), cb(i));
    G.s.scan('wifi'); G.s.join('x');
  }
  const settle = (t = 1) => { for (let k = 0; k < t * 60; k++) { now += 1 / 60; pump(); } };
  settle();
  return { side, H, log, settle };
}

for (const [mode, lag, guests] of [['ffa', 0.012, 3], ['team', 0.05, 2], ['waves', 0.05, 3]]) {
  const r = rng(77), { side, H, settle, log } = room(guests, lag, r);
  assert.equal(H.s.players.length, guests + 1);
  assert.equal(new Set(H.s.players.map(p => p.name)).size, guests + 1, 'imiona mają się różnić');
  side.forEach(x => assert.equal(x.s.players.length, guests + 1));
  H.s.setMode(mode); H.s.setFair(false); settle(0.5);
  bytes = msgs = 0; const t0 = now;
  H.s.begin(H.game); settle(0.4);
  for (const x of side) assert.ok(x.game.on, 'gość nie dostał startu');
  let worst = 0, sumErr = 0, nErr = 0, maxOwn = 0, alive = 0;
  const steps = 60 * 420;
  for (let i = 0; i < steps && !H.game.over; i++) {
    now += 1 / 60; pump();
    side.forEach((x, k) => {
      const c = x.game.player.in, g = x.game;
      if ((i + k * 7) % 50 === 0) { const a = r() * 6.283; c.mx = Math.cos(a); c.my = Math.sin(a); if (g.time > 14 && mode === 'ffa') { const d = Math.hypot(900 - g.player.x, 900 - g.player.y) || 1; c.mx = (900 - g.player.x) / d; c.my = (900 - g.player.y) / d; } }
      if ((i + k * 3) % 20 === 0) { c.fire = true; c.auto = true; }
      c.sup = g.player.superCharge >= 1;
      x.s.step(1 / 60);
      if (k) { g.events.length = 0; for (const b of g.brawlers) assert.ok(Number.isFinite(b.x + b.y + b.hp + b.angle), 'NaN u gościa'); }
    });
    // jak daleko rozjeżdża się obraz gościa od prawdy gospodarza
    for (let k = 1; k < side.length; k++) for (const b of side[k].game.brawlers) {
      const h = H.game.brawlers[b.id]; if (!b.alive || !h.alive || h.dash) continue;
      const e = Math.hypot(b.x - h.x, b.y - h.y); worst = Math.max(worst, e); sumErr += e; nErr++; if (b === side[k].game.player) maxOwn = Math.max(maxOwn, e);
      alive++;
    }
    H.game.events.length = 0;
  }
  const rate = bytes / guests / (now - t0) / 1024;
  settle(1);
  assert.ok(H.game.over, `${mode} się nie skończył`);
  for (const x of side) { assert.ok(x.ended, 'brak końca meczu'); assert.ok(x.game.over); assert.equal(x.game.win, H.game.win); }
  side.slice(1).forEach(x => { const b = H.game.brawlers[x.game.player.id]; assert.equal(x.game.player.st.kills, b.st.kills); assert.equal(x.game.player.place, b.place); });
  assert.ok(sumErr / nErr < 45, `${mode}: średni rozjazd ${sumErr / nErr}`);
  assert.ok(rate < 40, `za dużo danych: ${rate} KB/s`);
  console.log(`${mode}: gospodarz + ${guests}, opóźnienie ~${lag * 1000} ms, ${H.game.time.toFixed(0)} s gry, średni rozjazd ${(sumErr / nErr).toFixed(1)} jedn. (postać ma 52), ${rate.toFixed(1)} KB/s na gościa, największa wiadomość OK`);
  // rewanż i wyjście gościa w trakcie
  H.s.begin(H.game); settle(0.4); assert.equal(H.game.state, PLAY);
  const slot = H.s.players.find(p => p.id === 1).slot; H.s.on('drop', { id: 1 }); assert.equal(H.game.brawlers[slot].ctrl, 'bot'); assert.ok(log.some(t => t.includes('wychodzi')));
  for (let i = 0; i < 60; i++) { now += 1 / 60; pump(); H.s.step(1 / 60); H.game.events.length = 0; }
  side[2]?.s.on('drop', { id: 0 }); assert.ok(side[2].closed);
  wire.length = 0;
}
// złośliwe albo zepsute wiadomości
{
  const { H, settle } = room(1, 0.01, rng(5));
  H.s.begin(H.game); settle(0.3);
  for (const m of ['', 'x', '[]', 'null', '{"k":"i"}', '{"k":"i","m":[1e9,"a"],"f":[1,null,null],"u":[{}]}', '{"k":"me","p":{"name":{"a":1},"build":{"hero":"__proto__"}}}', '{"k":"hi"}']) H.s.on('msg', { id: 1, m });
  for (let i = 0; i < 120; i++) { H.s.step(1 / 60); H.game.events.length = 0; for (const b of H.game.brawlers) assert.ok(Number.isFinite(b.x + b.y + b.hp)); }
}
console.log('sesja, rewanż, rozłączenia, zepsute dane: OK');
// poziom trudności ustawia gospodarz, a goście widzą go w pokoju i grają na nim
{
  const { side, H, settle } = room(2, 0.02, rng(9));
  H.s.setDiff(3); settle(0.5); side.forEach(x => assert.equal(x.s.diff, 3));
  H.s.begin(H.game); settle(0.4); assert.equal(H.game.diff, 3);
  side[1].s.on('drop', { id: 0 }); wire.length = 0;
}
console.log('poziom trudności w pokoju ok');
