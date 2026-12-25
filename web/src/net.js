// Gra obok siebie. Jeden telefon jest gospodarzem: liczy całą grę i rozsyła jej stan.
// Goście wysyłają tylko ruchy i strzały, a u siebie wygładzają obraz. Serwera nie ma.
import { Game, MAXB, PLAY } from './game.js';
import { cleanDiff, HERO, MODES, WEAPON } from './data.js';
import { cleanBuild, cleanName, fairBuild } from './profile.js';

export const PROTO = 1;
export const MAX_PLAYERS = { wifi: 8, direct: 8, bt: 5, tab: 8 };
const SNAP = 0.05;    // co ile sekund gospodarz wysyła stan
const DELAY = 0.09;   // o tyle goście pokazują innych graczy w przeszłości, żeby ruch był płynny
const r1 = v => Math.round(v), r2 = v => Math.round(v * 100) / 100;
const num = (v, lo, hi, d = 0) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);

// ---------- stan → wiadomość ----------
const F = { alive: 1, flash: 2, ghost: 4, burn: 8, slow: 16, safe: 32, rage: 64, dash: 128 };
const packB = b => [
  r1(b.x), r1(b.y), r2(b.angle), r1(b.hp), r1(b.maxHp), r1(b.ammo * 10), r1(b.superCharge * 100), r1(b.shield), b.cubes,
  (b.alive ? F.alive : 0) | (b.hitFlash > 0 ? F.flash : 0) | (b.ghost > 0 || b.boosts.ghost > 0 ? F.ghost : 0) | (b.burnT > 0 ? F.burn : 0)
  | (b.slowT > 0 ? F.slow : 0) | (b.safe > 0 ? F.safe : 0) | (b.rage > 0 ? F.rage : 0) | (b.dash ? F.dash : 0),
  r2(b.speed / 270),
];
const packShot = s => [s.id, s.key, s.owner.id, r1(s.x), r1(s.y), r1(s.vx), r1(s.vy), r2(s.life), s.side, r2(s.t)];
const metaOf = b => [b.id, b.hero, b.weapon, b.name, b.badge, b.team, b.human ? 1 : 0, b.scale, b.enemy ? 1 : 0, b.ctrl === 'bot' ? 0 : 1, b.baseWeapon, r1(b.baseHp)];
const LOCAL_ONLY = new Set(['wall', 'fizzle', 'end', 'fallen']); // te zdarzenia gość wytwarza sam albo dostaje inaczej
const packEv = e => { const o = {}; for (const k in e) { const v = e[k]; o[k] = v && typeof v === 'object' ? { b: v.id } : typeof v === 'number' ? r2(v) : v; } return o; };
const unpackEv = (e, g) => { const o = {}; for (const k in e) { const v = e[k]; o[k] = v && typeof v === 'object' ? g.brawlers[v.b] : v; } return o; };

export class HostSync {
  constructor(game) { this.g = game; game.netHost = true; this.ev = []; this.t = 0; this.meta = new Map(); this.sig = ''; this.n = 0; for (const b of game.brawlers) this.meta.set(b.id, JSON.stringify(metaOf(b))); }
  first() { const s = this.g.serialize(); s.bullets = []; return s; }
  // wołane po każdym game.update, zanim widok wyczyści zdarzenia; zwraca wiadomość albo null
  step(dt) {
    const g = this.g;
    for (const e of g.events) if (!LOCAL_ONLY.has(e.type) && e.type !== 'empty') this.ev.push(packEv(e));
    this.t += dt;
    if (this.t < SNAP && !g.over) return null;
    this.t = Math.min(this.t - SNAP, SNAP); this.n++;
    const m = { k: 's', t: r2(g.time), b: g.brawlers.map(b => (b.alive ? packB(b) : 0)), z: [g.wave, g.waveLeft, r2(g.waveT), g.scores[0], g.scores[1]] };
    if (this.ev.length) { m.e = this.ev; this.ev = []; }
    if (g.spawned.length) { m.p = g.spawned.filter(s => s.life > 0).map(packShot); g.spawned.length = 0; }
    const meta = [];
    for (const b of g.brawlers) { const a = metaOf(b), j = JSON.stringify(a); if (this.meta.get(b.id) !== j) { this.meta.set(b.id, j); meta.push(a); } }
    if (meta.length) m.m = meta;
    const bo = g.brawlers.filter(b => Object.keys(b.boosts).length).map(b => [b.id, Object.fromEntries(Object.entries(b.boosts).map(([k, v]) => [k, r2(v)]))]);
    if (bo.length) m.o = bo;
    const sig = g.cubes.map(c => c.id).join() + '/' + g.crates.map(c => c.id).join();
    if (sig !== this.sig || this.n % 12 === 0) { this.sig = sig; m.c = g.cubes.map(c => [c.id, r1(c.x), r1(c.y)]); m.x = g.crates.map(c => [c.id, r1(c.x), r1(c.y)]); }
    return m;
  }
}

// U gościa: Game w trybie repliki, karmiony stanami od gospodarza
export class GuestSync {
  constructor(game, state, me) {
    this.g = game; game.replica = true; game.netHost = false;
    game.restore(state); game.solo = false;
    game.brawlers.forEach(b => { b.ctrl = b.id === me ? 'local' : 'net'; b.buf = []; b.netSpeed = 1; });
    game.player = game.brawlers[me];
    this.clock = state.time; this.latest = state.time; this.seq = 0; this.hist = []; this.age = 0; this.acked = 0;
  }
  // co klatkę: ruch własnej postaci od razu, reszta z bufora
  step(dt) {
    const g = this.g, p = g.player, c = p.in, out = [];
    this.age += dt;
    if (g.over) { g.update(dt); return out; }
    this.clock += dt;
    const err = this.latest - this.clock;
    this.clock += Math.abs(err) > 0.4 ? err : err * Math.min(1, dt * 3);
    if (p.alive && this.age < 1.5) {
      const still = Math.hypot(c.mx, c.my) <= 0.01;
      if (!still && !p.dashing) {
        const v = 270 * p.netSpeed * dt;
        p.x += c.mx * v; p.y += c.my * v; g.unwall(p); p.angle = Math.atan2(c.my, c.mx);
      }
      if (c.fire && !c.auto) p.angle = c.ang;
      this.seq++;
      this.hist.push([this.seq, p.x, p.y]); if (this.hist.length > 240) this.hist.shift();
    }
    this.acc = (this.acc || 0) + dt;
    const moved = r2(c.mx) !== this.lx || r2(c.my) !== this.ly;
    if (c.fire || c.sup || (moved && this.acc > 0.015) || this.acc > 0.05) {
      this.acc = 0; this.lx = r2(c.mx); this.ly = r2(c.my);
      const m = { k: 'i', s: this.seq, m: [this.lx, this.ly] };
      if (c.fire) m.f = [c.auto ? 1 : 0, r2(c.ang), r2(c.dist)];
      if (c.sup) m.u = [c.supAng === null ? null : r2(c.supAng)];
      out.push(m);
    }
    c.fire = c.sup = false;
    const at = this.clock - DELAY;
    for (const b of g.brawlers) {
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b === p || !b.buf.length) continue;
      while (b.buf.length > 2 && b.buf[1][0] <= at) b.buf.shift();
      const [a, z] = b.buf;
      if (!z || at <= a[0]) { b.x = a[1]; b.y = a[2]; b.angle = a[3]; continue; }
      const k = Math.min(1, (at - a[0]) / Math.max(0.001, z[0] - a[0]));
      if (Math.hypot(z[1] - a[1], z[2] - a[2]) > 260) { b.x = z[1]; b.y = z[2]; b.angle = z[3]; continue; }
      b.x = a[1] + (z[1] - a[1]) * k; b.y = a[2] + (z[2] - a[2]) * k;
      b.angle = a[3] + Math.atan2(Math.sin(z[3] - a[3]), Math.cos(z[3] - a[3])) * k;
    }
    g.update(dt);
    return out;
  }
  apply(m) {
    const g = this.g, p = g.player;
    this.age = 0; this.latest = m.t; g.time = m.t; g.setZone();
    if (m.m) for (const a of m.m) this.meta(a);
    [g.wave, g.waveLeft, g.waveT] = m.z; g.scores = [m.z[3], m.z[4]];
    m.b.forEach((s, i) => {
      const b = g.brawlers[i];
      if (!b) return;
      if (!s) { b.alive = false; b.buf = []; return; }
      const f = s[9], was = b.alive;
      b.hp = s[3]; b.maxHp = s[4]; b.ammo = s[5] / 10; b.superCharge = s[6] / 100; b.shield = s[7]; b.cubes = s[8];
      b.alive = !!(f & F.alive); if (f & F.flash) b.hitFlash = 0.1;
      b.ghost = f & F.ghost ? 1 : 0; b.burnT = f & F.burn ? 1 : 0; b.slowT = f & F.slow ? 1 : 0; b.slowK = 0; b.safe = f & F.safe ? 1 : 0; b.rage = f & F.rage ? 1 : 0;
      b.dashing = !!(f & F.dash); b.netSpeed = s[10]; b.boosts = {};
      if (b !== p) { if (!was) b.buf = []; b.buf.push([m.t, s[0], s[1], s[2]]); if (!was) { b.x = s[0]; b.y = s[1]; } return; }
      if (!was) { b.x = s[0]; b.y = s[1]; this.hist = []; return; }
      // porównujemy z miejscem, w którym byliśmy, wysyłając ruch, który gospodarz już widział
      const h = this.hist.find(q => q[0] >= (m.a || 0)) || [0, b.x, b.y], ex = s[0] - h[1], ey = s[1] - h[2], d = Math.hypot(ex, ey);
      const k = d > 140 || b.dashing ? 1 : d > 40 ? 0.35 : 0.12;
      b.x += ex * k; b.y += ey * k; for (const q of this.hist) { q[1] += ex * k; q[2] += ey * k; }
      g.unwall(b);
    });
    for (const [id, bo] of m.o || []) if (g.brawlers[id]) g.brawlers[id].boosts = bo;
    for (const q of m.p || []) {
      const owner = g.brawlers[q[2]];
      if (owner) g.bullets.push({ id: q[0], key: q[1], owner, dmg: 0, t: q[9], life: q[7], max: q[7] + q[9], side: q[8], x: q[3], y: q[4], vx: q[5], vy: q[6], bounce: WEAPON[q[1]]?.bounce || 0, pierce: q[1] === 's_fire' ? 9 : WEAPON[q[1]]?.pierce || 0, hit: [], back: false });
    }
    if (m.c) g.cubes = m.c.map(([id, x, y]) => ({ id, x, y }));
    if (m.x) g.crates = m.x.map(([id, x, y]) => ({ id, x, y }));
    for (const e of m.e || []) {
      const o = unpackEv(e, g);
      if (o.type === 'kill' && o.who) { o.who.alive = false; if (o.who === p) g.emit('fallen', { who: p }); }
      g.events.push(o);
      if (o.type === 'blast') g.bullets = g.bullets.filter(b => !(Math.hypot(b.x - o.x, b.y - o.y) < 60 && b.owner === o.who && b.t > 0.1));
    }
  }
  meta([id, hero, weapon, name, badge, team, human, scale, enemy, ctrl, base, baseHp]) {
    const b = this.g.brawlers[id];
    if (!b) return;
    Object.assign(b, { hero, weapon, name, badge, team, human: !!human, scale, radius: 26 * scale, enemy: !!enemy, baseWeapon: base, baseHp });
    if (b !== this.g.player) b.ctrl = ctrl ? 'net' : 'bot';
  }
}

// ---------- pokój ----------
// cb: lobby(), start(state, me), end(msg), closed(text), notice(text)
export class Session {
  constructor(link, me, cb) {
    this.link = link; this.cb = cb; this.role = ''; this.kind = ''; this.playing = false; this.net = null; this.game = null;
    this.me = me; // { name, badge, lvl, build }
    this.players = []; this.mode = 'ffa'; this.fair = true; this.diff = 1; this.myId = 0; this.stall = 0;
  }
  get isHost() { return this.role === 'host'; }
  get limit() { return MAX_PLAYERS[this.kind] || 8; }

  host(kind) { this.role = 'host'; this.kind = kind; this.players = [{ id: 0, ...this.me, ready: true, team: 0 }]; this.link.host(kind, this.me.name); }
  scan(kind) { this.role = 'guest'; this.kind = kind; this.link.scan(kind); }
  join(addr) { this.link.join(this.kind, addr); }

  on(type, d) {
    if (type === 'msg') { let m; try { m = JSON.parse(d.m); } catch { return; } if (m && typeof m === 'object') this.recv(d.id, m); return; }
    if (type === 'open') this.tell(0, { k: 'hi', v: PROTO, p: this.me });
    else if (type === 'drop') this.lost(d.id);
    else this.cb.link?.(type, d);
  }
  tell(id, m, drop = false) { this.link.send(id, JSON.stringify(m), drop); }
  all(m, drop = false) { const s = JSON.stringify(m); for (const p of this.players) if (p.id) this.link.send(p.id, s, drop); }

  lost(id) {
    if (!this.isHost) return this.end('Gospodarz zakończył grę albo połączenie zniknęło.');
    const p = this.players.find(q => q.id === id);
    if (!p) return;
    this.players = this.players.filter(q => q !== p);
    if (this.playing && this.game && !this.game.over) {
      const b = this.game.brawlers[p.slot];
      if (b) { b.ctrl = 'bot'; b.name = p.name + ' (bot)'; b.human = false; }
    }
    this.cb.notice?.(`${p.name} wychodzi z gry`);
    this.lobby();
  }

  recv(id, m) {
    if (this.isHost) {
      const p = this.players.find(q => q.id === id);
      if (m.k === 'hi' && !p) {
        const bye = m.v !== PROTO ? 'Macie różne wersje gry. Zaktualizujcie obie do tej samej.' : this.players.length >= this.limit ? 'Pokój jest pełny.' : '';
        if (bye) { this.tell(id, { k: 'bye', t: bye }); setTimeout(() => this.link.kick?.(id), 400); return; }
        const c = [0, 1].map(t => this.players.filter(q => q.team === t).length);
        const q = { id, ...this.card(m.p), ready: false, team: c[1] < c[0] ? 1 : 0 };
        // dwie osoby o tym samym imieniu muszą się czymś różnić
        for (let i = 2, base = q.name; this.players.some(o => o.name === q.name); i++) q.name = `${base} ${i}`;
        this.players.push(q);
        this.cb.notice?.(`${q.name} dołącza`);
        this.lobby();
      } else if (!p) return;
      else if (m.k === 'me') { Object.assign(p, this.card(m.p), { name: p.name }); this.lobby(); }
      else if (m.k === 'ready') { p.ready = !!m.r; this.lobby(); }
      else if (m.k === 'team') { p.team = p.team ? 0 : 1; this.lobby(); }
      else if (m.k === 'i' && this.playing && this.game) this.input(p, m);
      return;
    }
    if (m.k === 'lobby') { this.players = m.p.map(q => ({ ...this.card(q), id: q.id, ready: !!q.ready, team: q.team ? 1 : 0 })); this.mode = MODES[m.mode] ? m.mode : 'ffa'; this.fair = !!m.fair; this.diff = cleanDiff(m.diff); this.myId = m.you; this.joined = true; this.busy = !!m.busy; this.cb.lobby(); }
    else if (m.k === 'start') { this.playing = true; this.cb.start(m.g, m.me); }
    else if (m.k === 's' && this.net) this.net.apply(m);
    else if (m.k === 'end') { if (this.game && this.playing) { this.playing = false; this.game.over = true; this.game.win = m.w; this.game.endTimer = 0; const b = this.game.player; b.st = { ...b.st, ...m.st }; b.place = m.pl; this.game.emit('end', { win: m.w }); this.cb.end(); } }
    else if (m.k === 'bye') this.end(String(m.t || 'Gospodarz zakończył grę.'));
    else if (m.k === 'pause') this.cb.notice?.('Gospodarz wstrzymał grę');
  }
  card(p) { return { name: cleanName(p?.name) || 'Gracz', badge: String(p?.badge || '').slice(0, 24), lvl: num(p?.lvl, 1, 999, 1), build: cleanBuild(p?.build) }; }

  input(p, m) {
    const b = this.game.brawlers[p.slot];
    if (!b || b.ctrl !== 'net') return;
    const x = num(m.m?.[0], -1, 1), y = num(m.m?.[1], -1, 1), l = Math.max(1, Math.hypot(x, y));
    b.in.mx = x / l; b.in.my = y / l; p.seq = num(m.s, 0, 1e9);
    if (m.f) { b.in.fire = true; b.in.auto = !!m.f[0]; b.in.ang = num(m.f[1], -7, 7); b.in.dist = num(m.f[2], 0, 1, 1); }
    if (m.u) { b.in.sup = true; b.in.supAng = m.u[0] === null ? null : num(m.u[0], -7, 7); }
  }

  // ---------- poczekalnia ----------
  update(me) { this.me = { ...this.me, ...me }; if (this.isHost) { Object.assign(this.players[0], this.me); this.lobby(); } else if (this.joined) this.tell(0, { k: 'me', p: this.me }); }
  ready(r) { if (!this.isHost) this.tell(0, { k: 'ready', r }); }
  swapTeam(id = this.myId) { if (this.isHost) { const p = this.players.find(q => q.id === id); if (p) p.team = p.team ? 0 : 1; this.lobby(); } else this.tell(0, { k: 'team' }); }
  setMode(mode) { this.mode = mode; this.lobby(); }
  setDiff(diff) { this.diff = diff; this.lobby(); }
  setFair(v) { this.fair = v; this.lobby(); }
  lobby() {
    if (!this.isHost) return;
    const p = this.players.map(({ id, name, badge, lvl, build, ready, team }) => ({ id, name, badge, lvl, build, ready, team }));
    for (const q of this.players) if (q.id) this.tell(q.id, { k: 'lobby', p, mode: this.mode, fair: this.fair, diff: this.diff, you: q.id, busy: this.playing });
    this.cb.lobby();
  }

  // ---------- mecz ----------
  begin(game) {
    if (!this.isHost) return;
    this.game = game;
    game.netHost = true;
    this.players.forEach((p, i) => { p.slot = i; p.seq = 0; });
    game.start({ mode: this.mode, diff: this.diff, players: this.players.map(p => ({ ctrl: p.id ? 'net' : 'local', name: p.name, badge: p.badge, lvl: p.lvl, team: p.team, build: this.fair ? fairBuild(p.build) : p.build })) });
    game.solo = false;
    this.net = new HostSync(game); this.playing = true;
    const g = this.net.first();
    for (const p of this.players) if (p.id) this.tell(p.id, { k: 'start', g, me: p.slot });
  }
  enter(game, state, me) { this.game = game; this.net = new GuestSync(game, state, me); }

  // jeden krok na klatkę zamiast game.update
  step(dt) {
    const g = this.game;
    if (!this.isHost) {
      for (const m of this.net.step(dt)) this.tell(0, m);
      this.stall = this.playing ? this.net.age : 0;
      return;
    }
    g.update(dt);
    if (!this.playing) return;
    const m = this.net.step(dt);
    if (m) for (const p of this.players) if (p.id) { m.a = p.seq; this.tell(p.id, m, !m.m && !m.e && !m.p); }
    if (g.over) {
      this.playing = false;
      for (const p of this.players) {
        const b = g.brawlers[p.slot];
        if (p.id && b) this.tell(p.id, { k: 'end', w: g.win, st: b.st, pl: b.place });
        if (p.id) p.ready = false;
      }
      this.cb.end(); this.lobby();
    }
  }
  pause() { if (this.isHost && this.playing) this.all({ k: 'pause' }); }

  leave() {
    if (this.isHost) this.all({ k: 'bye', t: 'Gospodarz zakończył grę.' });
    this.close();
  }
  end(text) { if (this.closed) return; this.close(); this.cb.closed(text); }
  close() { this.closed = true; this.playing = false; const l = this.link; setTimeout(() => l.close(), this.isHost ? 250 : 0); }
}

export const heroName = k => HERO[k]?.name || '';
export { MAXB, PLAY };
