// Zasady gry. Ten plik nic nie rysuje i niczego nie zapisuje: dla grafiki i dźwięku zostawia
// zdarzenia w `events`, a cały stan meczu da się zamienić na JSON (serialize/restore).
// Ten sam kod działa u gospodarza gry sieciowej (pełna symulacja) i u gości (replica = true).
import { HEROES, HERO, WEAPONS, WEAPON, shotDef, perkValue, BOOSTS, BOOST, DIFFS, cleanDiff, WEAPON_LV_BONUS, TRACKS, TEAM_GOAL, TEAM_TIME, WAVES } from './data.js';

export const WORLD = 1800;
export const BULLET_RANGE = 460;
export const MOVE_SPEED = 270;
export const MAXB = 12; // tyle postaci naraz mieści arena
export const FFA_SIZE = 7;
export const BASE_HP = 3600;
const GOO0 = 1300, GOO_MIN = 260;
export const OVERTIME = 150; // po tylu sekundach kisiel zalewa resztę areny, żeby żaden mecz nie trwał bez końca
const TAU = Math.PI * 2, MID = WORLD / 2;

export const MENU = 0, PLAY = 1, WON = 2, LOST = 3, DRAW = 4;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const contains = (r, x, y) => x >= r.l && x < r.r && y >= r.t && y < r.b;
const intersects = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const rect = (l, t, r, b) => ({ l, t, r, b });
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const distToRect = (r, x, y) => Math.hypot(x - clamp(x, r.l, r.r), y - clamp(y, r.t, r.b));

export const emptyStats = () => ({ kills: 0, dmg: 0, cubes: 0, crates: 0, supers: 0, deaths: 0, pranks: 0, waves: 0 });
const idle = () => ({ mx: 0, my: 0, fire: false, auto: false, ang: 0, dist: 1, sup: false, supAng: null });

export class Brawler {
  constructor(id, x, y) {
    this.id = id; this.x = x; this.y = y;
    this.hero = 'kogut'; this.weapon = 'tuba'; this.baseWeapon = 'tuba'; this.wl = 1;
    this.name = ''; this.badge = ''; this.lvl = 1; this.team = id;
    this.human = false; this.ctrl = 'bot'; // 'local' | 'net' | 'bot'
    this.radius = 26; this.scale = 1;
    this.baseHp = BASE_HP; this.maxHp = BASE_HP; this.hp = BASE_HP;
    this.atk = 1; this.spd = 1; this.sup = 1; this.mods = {};
    this.angle = 0; this.ammo = 3; this.superCharge = 0; this.cubes = 0;
    this.alive = true; this.aiTimer = 0; this.tx = x; this.ty = y; this.strafe = 1;
    this.inBush = false; this.hitFlash = 0;
    this.shield = 0; this.shieldT = 0; this.reflect = 0;
    this.ghost = 0; this.ghostHit = false; this.rage = 0; this.safe = 0;
    this.slowT = 0; this.slowK = 0; this.burnT = 0; this.burnDps = 0; this.burnSrc = -1;
    this.kx = 0; this.ky = 0; this.dash = null; this.queue = [];
    this.boosts = {}; this.lastHit = -9; this.lastSrc = -1; this.revived = false;
    this.respawn = 0; this.place = 0;
    this.st = emptyStats(); this.in = idle();
  }
  get isPlayer() { return this.ctrl === 'local'; }
  get def() { return WEAPON[this.weapon]; }
  get mag() { return this.def.mag; }
  get low() { return this.hp < this.maxHp * 0.35; }
  get dmgMul() {
    let k = (1 + 0.1 * this.cubes * (1 + (this.mods.gwiazdozbior || 0) / 100)) * this.atk * (1 + (this.mods.ostrze || 0) / 100);
    if (this.boosts.dmg > 0) k *= 1.3;
    if (this.rage > 0) k *= 1.25;
    if (this.low && this.mods.desperat) k *= 1 + this.mods.desperat / 100;
    return k;
  }
  get speed() {
    let k = MOVE_SPEED * this.spd * (1 + (this.mods.krok || 0) / 100);
    if (this.boosts.speed > 0) k *= 1.35;
    if (this.ghost > 0) k *= 1.2;
    if (this.rage > 0) k *= 1.15;
    if (this.low && this.mods.desperat) k *= 1 + this.mods.desperat / 100;
    if (this.slowT > 0) k *= 1 - this.slowK;
    return k;
  }
  get hidden() { return this.inBush || this.ghost > 0 || this.boosts.ghost > 0; }
}

// build = { hero, weapon, wl, up: [hp, atk, spd, sup], perks: { klucz: poziom } }
export function applyBuild(b, build, power = { hp: 1, dmg: 1 }) {
  const h = HERO[build.hero] || HEROES[0], up = build.up || [0, 0, 0, 0];
  b.hero = h.key;
  b.weapon = b.baseWeapon = WEAPON[build.weapon] ? build.weapon : 'tuba';
  b.wl = build.wl || 1;
  b.mods = {};
  for (const [k, lv] of Object.entries(build.perks || {})) if (lv > 0) b.mods[k] = perkValue(k, lv);
  b.baseHp = Math.round(BASE_HP * h.hp * (1 + TRACKS[0].step * up[0]) * (1 + (b.mods.karton || 0) / 100) * power.hp);
  b.atk = (1 + TRACKS[1].step * up[1]) * power.dmg;
  b.spd = h.spd * (1 + TRACKS[2].step * up[2]);
  b.sup = 1 + TRACKS[3].step * up[3];
  b.maxHp = b.hp = b.baseHp + 360 * b.cubes;
  b.ammo = b.mag;
  if (b.mods.pancerz) { b.shield = b.mods.pancerz; b.shieldT = 999; }
}

export class Game {
  constructor(random = Math.random) {
    this.rnd = random;
    this.walls = []; this.bushes = []; this.brawlers = []; this.bullets = []; this.cubes = []; this.crates = [];
    this.events = []; this.spawned = [];
    this.on = false; this.replica = false; this.netHost = false; this.solo = true;
    this.nextId = 1;
    this.start();
    this.on = false;
  }

  emit(type, data) { if (this.events.length < 500) this.events.push({ type, ...data }); }

  get state() {
    if (!this.on) return MENU;
    if (this.over) return this.win === -1 ? DRAW : this.win === this.player.team ? WON : LOST;
    if (this.solo && this.mode === 'ffa' && !this.player.alive) return LOST;
    return PLAY;
  }
  get placement() { return this.player.place || 1; }
  get humans() { return this.brawlers.filter(b => b.human); }

  // opts.mode: 'ffa' | 'team' | 'waves'
  // opts.players: [{ ctrl, name, badge, lvl, team?, build }]; brak listy = jeden lokalny gracz
  // opts.diff: poziom trudności 0-3 (DIFFS w data.js)
  // opts.botPower: mnożnik siły botów, żeby nadążały za rozwiniętą postacią
  start(opts = {}) {
    const { rnd } = this;
    this.mode = opts.mode || 'ffa';
    const players = opts.players || [{ ctrl: 'local', name: 'Ty', build: opts.build || { hero: 'kogut', weapon: 'tuba' } }];
    this.solo = players.length < 2; this.botPower = opts.botPower || 1; this.diff = cleanDiff(opts.diff);
    for (const k of ['walls', 'bushes', 'brawlers', 'bullets', 'cubes', 'crates', 'events', 'spawned']) this[k].length = 0;
    this.time = 0; this.zoneR = GOO0; this.endTimer = 0; this.over = false; this.win = -1;
    this.scores = [0, 0]; this.wave = 0; this.waveLeft = 0; this.waveT = 3; this.crateT = 9;
    this.fields = new Map();

    const t = 80;
    this.walls.push(rect(-t, -t, WORLD + t, 0), rect(-t, WORLD, WORLD + t, WORLD + t),
      rect(-t, 0, 0, WORLD), rect(WORLD, 0, WORLD + t, WORLD));

    const spawns = this.spawns = this.spawnPoints(players.length);
    this.buildArena(spawns);

    const mk = (i, s) => { const b = new Brawler(i, s[0], s[1]); b.angle = Math.atan2(MID - b.y, MID - b.x); this.brawlers.push(b); return b; };
    const human = (i, p) => {
      const b = mk(i, spawns[i]);
      b.human = true; b.ctrl = p.ctrl || 'net'; b.name = p.name || 'Gracz'; b.badge = p.badge || ''; b.lvl = p.lvl || 1;
      applyBuild(b, p.build);
      b.team = this.mode === 'ffa' ? i : this.mode === 'waves' ? 0 : (p.team ?? i % 2);
      return b;
    };
    players.forEach((p, i) => human(i, p));
    this.player = this.brawlers.find(b => b.ctrl === 'local') || this.brawlers[0];

    const used = new Set(this.brawlers.map(b => b.hero));
    if (this.mode === 'ffa') {
      for (let i = players.length; i < Math.max(FFA_SIZE, players.length); i++) this.makeBot(mk(i, spawns[i]), used);
    } else if (this.mode === 'team') {
      const count = [0, 1].map(k => this.brawlers.filter(b => b.team === k).length), side = Math.max(4, ...count);
      let i = players.length;
      for (const k of [0, 1]) for (let q = count[k]; q < side && i < MAXB; q++, i++) { const b = mk(i, spawns[i]); b.team = k; this.makeBot(b, used); }
      for (const b of this.brawlers) this.placeAtBase(b);
    } else {
      let i = players.length;
      if (this.solo) { const b = mk(i, spawns[i]); b.team = 0; this.makeBot(b, used); b.st.ally = 1; i++; }
      for (; i < MAXB; i++) { const b = mk(i, [MID, MID]); b.team = 1; b.alive = false; b.enemy = true; b.name = 'Wróg'; }
    }
    if (this.mode !== 'waves') for (let i = 0; i < 5; i++) this.addCrate();
    this.on = true;
  }

  spawnPoints(n) {
    const out = [], count = this.mode === 'ffa' ? Math.max(FFA_SIZE, n) : this.mode === 'team' ? 12 : 12;
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count, r = this.mode === 'waves' ? 190 : 700;
      out.push([MID + Math.cos(a) * r, MID + Math.sin(a) * r]);
    }
    if (this.mode === 'team') for (let i = 0; i < 12; i++) out[i] = [i % 2 ? WORLD - 150 : 150, 420 + Math.floor(i / 2) * 192];
    return out;
  }

  buildArena(spawns) {
    const { rnd } = this, clear = this.mode === 'waves' ? 110 : 150;
    for (let placed = 0, tries = 0; placed < 28 && tries < 500; tries++) {
      const w = 70 + rnd() * 190, h = 70 + rnd() * 140;
      const x = 60 + rnd() * (WORLD - w - 120), y = 60 + rnd() * (WORLD - h - 120);
      const r = rect(x, y, x + w, y + h);
      if (spawns.some(s => distToRect(r, s[0], s[1]) < clear)) continue;
      const padded = rect(r.l - 50, r.t - 50, r.r + 50, r.b + 50);
      if (this.walls.slice(4).some(o => intersects(o, padded))) continue;
      this.walls.push(r); placed++;
    }
    for (let placed = 0, tries = 0; placed < 14 && tries < 300; tries++) {
      const w = 140 + rnd() * 110, h = 100 + rnd() * 90;
      const x = 60 + rnd() * (WORLD - w - 120), y = 60 + rnd() * (WORLD - h - 120);
      const r = rect(x, y, x + w, y + h);
      if (this.walls.some(o => intersects(o, r))) continue;
      this.bushes.push(r); placed++;
    }
  }

  placeAtBase(b) {
    const mates = this.brawlers.filter(o => o.team === b.team), k = mates.indexOf(b);
    b.x = b.team ? WORLD - 150 : 150; b.y = 420 + (k % 6) * 192; b.angle = b.team ? Math.PI : 0;
    b.tx = b.x; b.ty = b.y;
  }

  makeBot(b, used, power = null) {
    let pool = HEROES.filter(h => !used?.has(h.key));
    if (!pool.length) pool = HEROES;
    const h = pool[Math.floor(this.rnd() * pool.length)];
    used?.add(h.key);
    // bot bierze ulubioną broń postaci albo coś losowego
    const w = this.rnd() < 0.5 ? h.fav : WEAPONS[Math.floor(this.rnd() * WEAPONS.length)].key;
    applyBuild(b, { hero: h.key, weapon: w }, (({ hp, dmg }) => ({ hp: hp * this.skill(b).hp, dmg: dmg * this.skill(b).dmg }))(power || { hp: this.botPower, dmg: this.botPower }));
    b.name = h.name;
  }

  // Poziom bota: wybrany dla przeciwników, a dla sojuszników nie niższy niż drugi.
  skill(b) { return DIFFS[this.mode !== 'ffa' && this.brawlers.some(o => o.human && o.team === b.team) ? Math.max(1, this.diff - 1) : this.diff]; }

  aliveCount() { let n = 0; for (const b of this.brawlers) if (b.alive) n++; return n; }
  enemies(b, o) { return o.team !== b.team; }

  // ---------- krok symulacji ----------
  update(dt) {
    if (!this.on) return;
    if (this.state !== PLAY) this.endTimer += dt;
    if (this.over) return;
    this.time += dt;
    this.setZone();
    for (const b of this.brawlers) b.inBush = b.alive && this.bushes.some(r => contains(r, b.x, b.y));
    if (this.replica) { this.stepBullets(dt); return; }

    for (const b of this.brawlers) {
      if (!b.alive) continue;
      this.tick(b, dt);
      if (!b.alive) continue;
      if (b.ctrl === 'bot') this.botThink(b, dt); else this.obey(b, dt);
    }
    for (const b of this.brawlers) if (b.ctrl !== 'bot') { b.in.fire = false; b.in.sup = false; }

    this.stepBullets(dt);
    this.stepPickups();

    if (this.mode === 'ffa') for (const b of this.brawlers) {
      if (b.alive && Math.hypot(b.x - MID, b.y - MID) > this.zoneR) {
        b.hp -= 260 * (1 - (b.mods.klapki || 0) / 100) * dt;
        b.hitFlash = 0.05; b.lastHit = this.time;
        if (b.hp <= 0) this.kill(b, null);
      }
    }
    this.stepCrates(dt);
    if (this.mode === 'team') this.stepTeams(dt);
    if (this.mode === 'waves') this.stepWaves(dt);
    this.checkEnd();
  }

  setZone() { this.zoneR = this.mode === 'ffa' ? Math.max(Math.max(0, GOO_MIN - Math.max(0, this.time - OVERTIME) * 6), GOO0 - Math.max(0, this.time - 15) * 11) : GOO0 * 2; }

  // ładowanie, stany, serie, odrzut
  tick(b, dt) {
    const rl = b.def.rl * (1 - (b.mods.spust || 0) / 100 * 0.8);
    b.ammo = Math.min(b.mag, b.ammo + dt / rl);
    b.hitFlash = Math.max(0, b.hitFlash - dt);
    for (const k of ['ghost', 'rage', 'safe', 'slowT']) if (b[k] > 0) b[k] = Math.max(0, b[k] - dt);
    if (b.shieldT > 0) { b.shieldT -= dt; if (b.shieldT <= 0) { b.shield = 0; b.reflect = 0; } }
    for (const k in b.boosts) {
      b.boosts[k] -= dt;
      if (b.boosts[k] <= 0) { delete b.boosts[k]; if (k === 'weapon') { b.weapon = b.baseWeapon; b.ammo = Math.min(b.ammo, b.mag); } }
    }
    if (b.burnT > 0) {
      b.burnT -= dt;
      b.burnAcc = (b.burnAcc || 0) + b.burnDps * dt;
      if (b.burnAcc >= 45 || b.burnT <= 0) { const d = b.burnAcc; b.burnAcc = 0; this.damage(b, d, this.brawlers[b.burnSrc] || null, { quiet: true, x: b.x, y: b.y }); if (!b.alive) return; }
    }
    if (b.mods.apteka && this.time - b.lastHit > 4 && b.hp < b.maxHp) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * b.mods.apteka / 100 * dt);
    if (b.kx || b.ky) {
      b.x += b.kx * dt; b.y += b.ky * dt; this.unwall(b);
      const f = Math.exp(-dt * 7); b.kx *= f; b.ky *= f;
      if (Math.abs(b.kx) + Math.abs(b.ky) < 8) b.kx = b.ky = 0;
    }
    if (b.dash) {
      const d = b.dash; d.t -= dt;
      for (let i = 0; i < 2; i++) { b.x += d.vx * dt / 2; b.y += d.vy * dt / 2; this.unwall(b); }
      for (const o of this.brawlers) {
        if (!o.alive || !this.enemies(b, o) || d.hit.includes(o.id) || Math.hypot(o.x - b.x, o.y - b.y) > b.radius + o.radius + 14) continue;
        d.hit.push(o.id);
        this.push(o, Math.atan2(o.y - b.y, o.x - b.x), 520);
        this.damage(o, 950 * this.superMul(b), b, { sup: true, x: o.x, y: o.y, vx: d.vx, vy: d.vy });
      }
      if (d.t <= 0) b.dash = null;
    }
    if (b.queue.length) b.queue = b.queue.filter(q => { q.t -= dt; if (q.t > 0) return true; this.fire(b, q.key, q.ang, q.dmg, q.o); return false; });
  }

  // sterowanie człowieka: b.in wypełnia ekran dotykowy, klawiatura albo sieć
  obey(b, dt) {
    const c = b.in;
    if (Math.hypot(c.mx, c.my) > 0.01 && !b.dash) {
      this.move(b, c.mx, c.my, dt);
      if (!c.fire) b.angle = Math.atan2(c.my, c.mx);
    } else if (!b.dash) b.vx = b.vy = 0;
    if (c.fire) {
      let ang = c.ang, dist = c.dist * b.def.r;
      if (c.auto) { const tg = this.nearestVisible(b); ang = tg ? this.lead(b, tg) : b.angle; dist = tg ? Math.hypot(tg.x - b.x, tg.y - b.y) : b.def.r; }
      if (!this.shoot(b, ang, dist)) this.emit('empty', { who: b });
    }
    if (c.sup) this.useSuper(b, c.supAng);
  }

  // auto-celowanie patrzy prosto w cel; tylko wolne pociski lekko wyprzedzają
  lead(b, tg, sense = 0) {
    const w = b.def, d = Math.hypot(tg.x - b.x, tg.y - b.y);
    const k = Math.max(sense, w.lob || w.v < 700 ? 0.5 : 0) * d / w.v;
    return Math.atan2(tg.y + (tg.vy || 0) * k - b.y, tg.x + (tg.vx || 0) * k - b.x);
  }

  // ---------- pociski ----------
  stepBullets(dt) {
    this.bullets = this.bullets.filter(bl => {
      const n = Math.max(1, Math.ceil(Math.hypot(bl.vx, bl.vy) * dt / 26));
      for (let i = 0; i < n; i++) if (!this.stepBullet(bl, dt / n)) return false;
      return true;
    });
  }

  stepBullet(bl, dt) {
    const d = shotDef(bl.key);
    bl.t += dt; bl.life -= dt;
    if (d.accel) { const k = Math.exp(d.accel * dt); if (Math.hypot(bl.vx, bl.vy) < 1500) { bl.vx *= k; bl.vy *= k; } }
    if (d.home && bl.t > 0.08) {
      let best = null, bd = 420;
      for (const o of this.brawlers) {
        if (!o.alive || !this.enemies(bl.owner, o) || (o.hidden && Math.hypot(o.x - bl.x, o.y - bl.y) > 120)) continue;
        const q = Math.hypot(o.x - bl.x, o.y - bl.y); if (q < bd) { bd = q; best = o; }
      }
      if (best) {
        const v = Math.hypot(bl.vx, bl.vy), a = Math.atan2(bl.vy, bl.vx);
        const na = a + clamp(wrap(Math.atan2(best.y - bl.y, best.x - bl.x) - a), -d.home * dt, d.home * dt);
        bl.vx = Math.cos(na) * v; bl.vy = Math.sin(na) * v;
      }
    }
    if (d.boom && bl.t > bl.max / 2) {
      if (!bl.back) { bl.back = true; bl.hit = []; }
      const o = bl.owner, a = Math.atan2(o.y - bl.y, o.x - bl.x);
      bl.vx = Math.cos(a) * d.v * 1.1; bl.vy = Math.sin(a) * d.v * 1.1;
      if (Math.hypot(o.x - bl.x, o.y - bl.y) < 30) return false;
    }
    if (d.mine) { const k = Math.exp(-5.5 * dt); bl.vx *= k; bl.vy *= k; }
    bl.x += bl.vx * dt; bl.y += bl.vy * dt;
    if (d.wave) {
      // boczne wychylenie: pochodna sinusa dodana do prostego toru
      const v = Math.hypot(bl.vx, bl.vy) || 1, s = d.wave * 11 * Math.cos(bl.t * 11) * bl.side * dt;
      bl.x += -bl.vy / v * s; bl.y += bl.vx / v * s;
    }

    if (bl.life <= 0) {
      if (d.lob || d.splash) this.blast(bl, d);
      else if (d.split) this.split(bl, d);
      else this.emit('fizzle', { x: bl.x, y: bl.y, who: bl.owner });
      return false;
    }
    if (d.lob) return true;

    for (const w of this.walls) {
      if (!contains(w, bl.x, bl.y)) continue;
      if (d.boom && bl.back) continue;
      if (d.boom) { bl.t = Math.max(bl.t, bl.max / 2); break; }
      if (d.mine) { bl.x -= bl.vx * dt; bl.y -= bl.vy * dt; bl.vx = bl.vy = 0; break; }
      if (bl.bounce > 0) {
        bl.bounce--;
        const px = bl.x - bl.vx * dt, py = bl.y - bl.vy * dt;
        if (py >= w.t && py < w.b) bl.vx = -bl.vx; else if (px >= w.l && px < w.r) bl.vy = -bl.vy; else { bl.vx = -bl.vx; bl.vy = -bl.vy; }
        bl.x = px; bl.y = py; bl.hit = [];
        this.emit('wall', { x: bl.x, y: bl.y, who: bl.owner });
        break;
      }
      if (d.splash) this.blast(bl, d);
      else if (d.split) this.split(bl, d);
      else this.emit('wall', { x: bl.x, y: bl.y, who: bl.owner });
      return false;
    }

    const rad = (d.rad || 6) + (d.grow ? d.grow * bl.t / bl.max : 0);
    for (const tg of this.brawlers) {
      if (!tg.alive || !this.enemies(bl.owner, tg)) continue;
      const q = Math.hypot(tg.x - bl.x, tg.y - bl.y);
      if (d.mine) {
        if (bl.t > 0.35 && q < tg.radius + 22) { this.blast(bl, d); return false; }
        continue;
      }
      if (q >= tg.radius + rad) continue;
      const seen = bl.hit.find(h => h[0] === tg.id);
      if (seen && !(d.rehit && bl.t - seen[1] > d.rehit)) continue;
      if (seen) seen[1] = bl.t; else bl.hit.push([tg.id, bl.t]);
      if (d.splash) { this.blast(bl, d); return false; }
      if (!this.replica) this.strike(tg, bl, d);
      if (d.split) { this.split(bl, d); return false; }
      if (bl.pierce > 0) bl.pierce--; else return false;
    }
    return true;
  }

  // trafienie pociskiem: premie zależne od sytuacji, potem skutki uboczne
  strike(tg, bl, d) {
    const src = bl.owner, m = src.mods;
    let dmg = bl.dmg;
    const dist = Math.hypot(tg.x - src.x, tg.y - src.y);
    if (m.snajper) dmg *= 1 + m.snajper / 100 * clamp(dist / 600, 0, 1);
    if (m.bokser && dist < 190) dmg *= 1 + m.bokser / 100;
    this.sideEffects(tg, src, d, Math.atan2(bl.vy, bl.vx), dmg, bl.sup);
    this.damage(tg, dmg, src, { x: bl.x, y: bl.y, vx: bl.vx, vy: bl.vy, leech: d.leech, sup: bl.sup });
    if (d.chain) {
      let from = tg; const done = new Set([tg.id]);
      for (let i = 0; i < d.chain; i++) {
        let best = null, bd = 270;
        for (const o of this.brawlers) {
          if (!o.alive || done.has(o.id) || !this.enemies(src, o)) continue;
          const q = Math.hypot(o.x - from.x, o.y - from.y); if (q < bd) { bd = q; best = o; }
        }
        if (!best) break;
        done.add(best.id);
        this.emit('zap', { x: from.x, y: from.y, x2: best.x, y2: best.y, who: src });
        this.damage(best, dmg * 0.6, src, { x: best.x, y: best.y, vx: best.x - from.x, vy: best.y - from.y });
        from = best;
      }
    }
  }

  sideEffects(tg, src, d, ang, dmg) {
    const m = src.mods;
    if (d.slow) this.slow(tg, d.slow, d.slowT);
    else if (src.boosts.ice > 0) this.slow(tg, 0.4, 1.2);
    else if (m.klejem) this.slow(tg, m.klejem / 100, 1);
    if (d.burn) this.burn(tg, src, d.burn * src.atk, d.burnT);
    else if (m.iskry && this.rnd() < m.iskry / 100) this.burn(tg, src, Math.max(90, dmg * 0.18), 2);
    if (d.knock) this.push(tg, ang, d.knock);
  }
  slow(tg, k, t) { if (tg.safe > 0) return; tg.slowK = tg.slowT > 0 ? Math.max(tg.slowK, k) : k; tg.slowT = Math.max(tg.slowT, t); }
  burn(tg, src, dps, t) { if (tg.safe > 0) return; tg.burnDps = Math.max(tg.burnT > 0 ? tg.burnDps : 0, dps); tg.burnT = Math.max(tg.burnT, t); tg.burnSrc = src.id; }
  push(tg, a, v) { if (tg.safe > 0) return; const k = v / tg.scale; tg.kx += Math.cos(a) * k; tg.ky += Math.sin(a) * k; }

  blast(bl, d) {
    if (this.replica) return;
    const r = d.splash, src = bl.owner;
    this.emit('blast', { x: bl.x, y: bl.y, r, who: src });
    for (const o of this.brawlers) {
      const q = Math.hypot(o.x - bl.x, o.y - bl.y);
      if (!o.alive || !this.enemies(src, o) || q > r + o.radius) continue;
      const a = Math.atan2(o.y - bl.y, o.x - bl.x), dmg = bl.dmg * (q < r * 0.55 ? 1 : 0.65);
      this.sideEffects(o, src, d, a, dmg);
      this.push(o, a, 160);
      this.damage(o, dmg, src, { x: o.x, y: o.y, vx: Math.cos(a), vy: Math.sin(a), sup: bl.sup });
    }
  }
  split(bl, d) {
    if (this.replica) return;
    this.emit('pop', { x: bl.x, y: bl.y, who: bl.owner });
    for (let i = 0; i < d.split; i++) this.addBullet(bl.owner, 's_frag', (i + 0.5) / d.split * TAU, EXTRA_FRAG * bl.owner.dmgMul, { x: bl.x, y: bl.y, hit: bl.hit.slice() });
  }

  // jedyne miejsce, w którym ktoś traci życie od ciosu
  damage(t, d, src, o = {}) {
    if (!t.alive || t.safe > 0) return;
    if (src && src !== t) {
      if (src.mods.kat && t.low) d *= 1 + src.mods.kat / 100;
      src.st.dmg += Math.min(d, t.hp + t.shield);
      t.lastSrc = src.id; t.lastSrcT = this.time;
    }
    this.emit('hit', { x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0, who: t, src: src || t, dmg: d, dot: !!o.quiet, sh: t.shield > 0 });
    const dealt = d;
    if (t.shield > 0) {
      const s = Math.min(t.shield, d); t.shield -= s; d -= s;
      if (t.reflect && src && src !== t && src.alive && !o.thorn) this.damage(src, s * t.reflect, t, { thorn: true, x: src.x, y: src.y });
      if (t.shield <= 0) { t.shieldT = 0; t.reflect = 0; }
    }
    t.hp -= d; t.hitFlash = 0.12; t.lastHit = this.time;
    if (src && src !== t && src.alive) {
      if (!o.sup) this.charge(src, dealt / 4000 * src.sup * (1 + (src.mods.bateria || 0) / 100));
      const l = (o.leech || 0) + (src.mods.wampir || 0) / 100 + (src.boosts.vamp > 0 ? 0.2 : 0);
      if (l) src.hp = Math.min(src.maxHp, src.hp + dealt * l);
      if (t.mods.kolce && !o.thorn) this.damage(src, dealt * t.mods.kolce / 100, t, { thorn: true, x: src.x, y: src.y });
    }
    if (t.hp <= 0) this.kill(t, src);
  }

  charge(b, v) {
    const before = b.superCharge;
    b.superCharge = Math.min(1, before + v);
    if (before < 1 && b.superCharge >= 1) this.emit('superReady', { who: b });
  }

  kill(t, src) {
    if (!t.alive) return;
    if (t.mods.kopia && !t.revived) {
      t.revived = true; t.hp = t.maxHp * t.mods.kopia / 100; t.safe = 1.2; t.burnT = 0;
      this.emit('revive', { x: t.x, y: t.y, who: t });
      return;
    }
    // śmierć w kisielu liczy się temu, kto wepchnął
    if ((!src || src === t) && t.lastSrc >= 0 && this.time - (t.lastSrcT ?? -9) < 4) src = this.brawlers[t.lastSrc];
    t.alive = false; t.hp = 0; t.st.deaths++;
    t.dash = null; t.queue = []; t.boosts = {}; t.weapon = t.baseWeapon; t.shield = 0; t.shieldT = 0; t.reflect = 0;
    t.ghost = t.rage = t.slowT = t.burnT = t.kx = t.ky = 0;
    if (src && src !== t) {
      src.st.kills++;
      if (src.mods.zniwa && src.alive) src.hp = Math.min(src.maxHp, src.hp + src.maxHp * src.mods.zniwa / 100);
      if (this.mode === 'team') this.scores[src.team]++;
    }
    this.emit('kill', { x: t.x, y: t.y, who: t, src: src || t });
    let drop = 1 + t.cubes;
    if (this.mode === 'team') drop = 1;
    if (this.mode === 'waves') drop = t.boss ? 4 : t.team === 1 && this.rnd() < 0.4 ? 1 : 0;
    for (let i = 0; i < drop; i++) this.cubes.push({ id: this.nextId++, x: clamp(t.x + this.rnd() * 60 - 30, 20, WORLD - 20), y: clamp(t.y + this.rnd() * 60 - 30, 20, WORLD - 20) });
    if (this.mode === 'ffa') t.place = this.aliveCount() + 1;
    if (this.mode === 'team') { t.respawn = 3; t.cubes = 0; }
    if (t === this.player) this.emit('fallen', { who: t });
  }

  // ---------- strzał i supermoce ----------
  addBullet(b, key, a, dmg, o = {}) {
    const d = shotDef(key), r = (o.r || d.r) * (d.lob && o.r ? 1 : 1 + (b.mods.zasieg || 0) / 100), v = d.v;
    // droga pocisku z przyspieszeniem liczy się inaczej niż prędkość razy czas
    let life = d.accel ? Math.log(1 + r * d.accel / v) / d.accel : r / v;
    if (d.mine) life = d.mine;
    if (d.boom) life *= 2.4;
    const off = o.side2 || 0;
    const bl = {
      id: this.nextId++, key, owner: b, dmg, t: 0, life, max: life, side: o.side || 1, sup: !!o.sup,
      x: (o.x ?? b.x + Math.cos(a) * b.radius) - Math.sin(a) * off, y: (o.y ?? b.y + Math.sin(a) * b.radius) + Math.cos(a) * off,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v, bounce: d.bounce || 0, pierce: d.pierce || 0, hit: o.hit || [], back: false,
    };
    // mina wyhamowuje, więc startuje z prędkością dobraną do odległości
    if (d.mine) { const s = (o.r || d.r) * 5.5; bl.vx = Math.cos(a) * s; bl.vy = Math.sin(a) * s; }
    this.bullets.push(bl);
    if (this.netHost) this.spawned.push(bl);
    return bl;
  }

  weaponDmg(b) {
    const w = b.def;
    return w.dmg * (1 + WEAPON_LV_BONUS * (b.wl - 1)) * (HERO[b.hero].fav === b.weapon ? 1.08 : 1) * b.dmgMul;
  }

  shoot(b, ang, dist = Infinity) {
    if (b.dash) return false;
    const free = b.rage > 0 || b.boosts.ammo > 0;
    if (b.ammo < 1 && !free) return false;
    if (free) { if (this.time - (b.lastShot ?? -9) < 0.16) return true; }
    else if (!(b.mods.gratis && this.rnd() < b.mods.gratis / 100)) b.ammo -= 1;
    b.lastShot = this.time;
    b.angle = ang; b.safe = 0;
    const w = b.def, key = b.weapon;
    let dmg = this.weaponDmg(b);
    if (b.inBush && b.mods.krzaczek) dmg *= 1 + b.mods.krzaczek / 100;
    if (b.ghostHit) { dmg *= 1.4; b.ghostHit = false; b.ghost = 0; }
    const n = w.p + (b.boosts.triple > 0 ? 2 : 0), sp = w.sp || 0.12;
    const o = w.lob || w.mine ? { r: clamp(dist, 70, w.r) } : {};
    if (w.burst) for (let i = 0; i < w.burst + (n - w.p); i++) b.queue.push({ t: i * 0.055, key, ang: ang + (this.rnd() - 0.5) * sp * 2, dmg, o });
    else for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2;
      this.fire(b, key, w.two || w.wave ? ang : ang + k * sp, dmg, { ...o, side2: w.two ? k * w.two * 2 : 0, side: i % 2 ? -1 : 1, ...(w.mine ? { r: o.r * (0.8 + 0.2 * (i % 2)) } : {}) });
    }
    this.emit('shoot', { x: b.x, y: b.y, angle: ang, who: b });
    return true;
  }
  fire(b, key, ang, dmg, o) { this.addBullet(b, key, ang, dmg, o); }

  superMul(b) { return b.dmgMul * b.sup * (1 + (b.mods.dyrygent || 0) / 100); }

  useSuper(b, ang = null) {
    if (b.superCharge < 1 || b.dash) return;
    b.superCharge = b.mods.dyrygent ? 0.25 : 0; b.st.supers++; b.safe = 0;
    const kind = HERO[b.hero].sup, k = this.superMul(b), tg = this.nearestVisible(b);
    if (ang === null || ang === undefined) ang = tg ? Math.atan2(tg.y - b.y, tg.x - b.x) : b.angle;
    const around = (r, fn) => { for (const o of this.brawlers) if (o.alive && this.enemies(b, o) && Math.hypot(o.x - b.x, o.y - b.y) < r + o.radius) fn(o, Math.atan2(o.y - b.y, o.x - b.x), Math.hypot(o.x - b.x, o.y - b.y)); };
    const sup = { sup: true };
    this.emit('super', { x: b.x, y: b.y, who: b, kind, angle: ang });
    switch (kind) {
      case 'nova': for (let i = 0; i < 16; i++) this.addBullet(b, 's_nova', i * TAU / 16, 520 * k, sup); break;
      case 'barrage': for (let w = 0; w < 3; w++) for (let i = -2; i <= 2; i++) b.queue.push({ t: 0.001 + w * 0.17, key: 's_fan', ang: ang + i * 0.16 + (w - 1) * 0.05, dmg: 470 * k, o: sup }); b.angle = ang; break;
      case 'breath': for (let w = 0; w < 4; w++) for (let i = -2; i <= 2; i++) b.queue.push({ t: 0.001 + w * 0.09, key: 's_fire', ang: ang + (i + (w % 2) * 0.5) * 0.19, dmg: 330 * k, o: sup }); b.angle = ang; break;
      case 'mines': for (let i = 0; i < 8; i++) this.addBullet(b, 's_mine', i * TAU / 8, 800 * k, { ...sup, r: i % 2 ? 110 : 170 }); break;
      case 'rain': {
        const cx = tg ? tg.x : b.x + Math.cos(ang) * 320, cy = tg ? tg.y : b.y + Math.sin(ang) * 320;
        for (let i = 0; i < 7; i++) {
          const a = i * TAU / 6, x = cx + (i ? Math.cos(a) * 105 : 0), y = cy + (i ? Math.sin(a) * 105 : 0);
          b.queue.push({ t: 0.001 + i * 0.07, key: 's_rain', ang: Math.atan2(y - b.y, x - b.x), dmg: 620 * k, o: { ...sup, r: Math.max(80, Math.hypot(x - b.x, y - b.y)) } });
        }
        break;
      }
      case 'dash': b.dash = { t: 0.34, vx: Math.cos(ang) * 1250, vy: Math.sin(ang) * 1250, hit: [] }; b.angle = ang; break;
      case 'shield': b.shield = Math.max(b.shield, 0) + 1700 * b.sup; b.shieldT = 5; b.reflect = 0.3; break;
      case 'ghost': b.ghost = 5; b.ghostHit = true; break;
      case 'rage': b.rage = 5 * Math.min(1.4, b.sup); b.ammo = b.mag; break;
      case 'heal':
        for (const o of this.brawlers) if (o.alive && !this.enemies(b, o) && Math.hypot(o.x - b.x, o.y - b.y) < 300) this.heal(o, o.maxHp * 0.35 * b.sup);
        break;
      case 'frost': around(310, (o, a) => { this.slow(o, 0.6, 2.6); this.damage(o, 650 * k, b, { ...sup, x: o.x, y: o.y, vx: Math.cos(a), vy: Math.sin(a) }); }); break;
      case 'pull': around(400, (o, a, d) => { this.push(o, a + Math.PI, Math.max(0, d - 70) * 7); this.slow(o, 0.4, 1.8); this.damage(o, 600 * k, b, { ...sup, x: o.x, y: o.y, vx: -Math.cos(a), vy: -Math.sin(a) }); }); break;
    }
  }
  heal(b, v) { b.hp = Math.min(b.maxHp, b.hp + v); this.emit('heal', { x: b.x, y: b.y, who: b, v }); }

  // ---------- gwiazdki i skrzynki ----------
  reach(b) { return b.radius + 20 * (1 + (b.mods.magnes || 0) / 100); }

  stepPickups() {
    this.cubes = this.cubes.filter(c => {
      for (const b of this.brawlers) {
        if (!b.alive || b.enemy || Math.hypot(b.x - c.x, b.y - c.y) >= this.reach(b)) continue;
        this.addCube(b);
        this.emit('pickup', { x: c.x, y: c.y, who: b });
        return false;
      }
      return true;
    });
    this.crates = this.crates.filter(c => {
      for (const b of this.brawlers) {
        if (!b.alive || b.enemy || Math.hypot(b.x - c.x, b.y - c.y) >= this.reach(b) + 10) continue;
        this.openCrate(b, c);
        return false;
      }
      return true;
    });
  }
  addCube(b) { b.cubes++; b.st.cubes++; b.maxHp += 360; b.hp = Math.min(b.maxHp, b.hp + 360); }

  addCrate() {
    const R = this.mode === 'ffa' ? Math.max(180, this.zoneR * 0.8) : 780;
    for (let i = 0; i < 30; i++) {
      const a = this.rnd() * TAU, r = Math.sqrt(this.rnd()) * Math.min(R, 800), x = MID + Math.cos(a) * r, y = MID + Math.sin(a) * r;
      if (this.walls.some(w => distToRect(w, x, y) < 34) || this.crates.some(c => Math.hypot(c.x - x, c.y - y) < 200)) continue;
      this.crates.push({ id: this.nextId++, x, y });
      return;
    }
  }
  stepCrates(dt) {
    this.crateT -= dt;
    if (this.crateT <= 0) { this.crateT = 11; if (this.crates.length < 5) this.addCrate(); }
  }

  openCrate(b, c) {
    const sum = BOOSTS.reduce((s, x) => s + x.w, 0);
    let q = this.rnd() * sum, bo = BOOSTS[0];
    for (const x of BOOSTS) { q -= x.w; if (q <= 0) { bo = x; break; } }
    b.st.crates++;
    this.giveBoost(b, bo.key, c);
  }

  giveBoost(b, key, c = b) {
    const bo = BOOST[key], long = 1 + (b.mods.wlamywacz || 0) / 100;
    let label = bo.name;
    if (bo.dur) b.boosts[key] = bo.dur * long;
    if (key === 'shield') { b.shield += 1200; b.shieldT = Math.max(b.shieldT, 20); }
    if (key === 'heal') this.heal(b, b.maxHp * 0.4);
    if (key === 'super') this.charge(b, 1);
    if (key === 'stars') { this.addCube(b); this.addCube(b); }
    if (key === 'weapon') {
      const pool = WEAPONS.filter(w => w.key !== b.baseWeapon && w.rar > 0), w = pool[Math.floor(this.rnd() * pool.length)];
      b.weapon = w.key; b.ammo = w.mag; label = w.name;
    }
    if (key === 'prank') { this.slow(b, 0.5, 2.2); b.st.pranks++; }
    this.emit('crate', { x: c.x, y: c.y, who: b, boost: key, label });
  }

  // ---------- tryby ----------
  stepTeams(dt) {
    for (const b of this.brawlers) {
      if (b.alive) continue;
      b.respawn -= dt;
      if (b.respawn > 0) continue;
      this.revive(b); this.placeAtBase(b); b.safe = 2;
      this.emit('spawn', { x: b.x, y: b.y, who: b });
    }
  }
  revive(b) {
    b.alive = true; b.maxHp = b.baseHp + 360 * b.cubes; b.hp = b.maxHp; b.ammo = b.mag; b.superCharge = Math.min(b.superCharge, 0.5);
    b.lastSrc = -1; b.revived = false; b.hitFlash = 0;
    if (b.mods.pancerz) { b.shield = b.mods.pancerz; b.shieldT = 999; }
  }

  stepWaves(dt) {
    const foes = this.brawlers.filter(b => b.enemy), up = foes.filter(b => b.alive);
    if (this.waveT > 0) {
      this.waveT -= dt;
      if (this.waveT > 0) return;
      this.wave++;
      const humans = this.humans.length;
      this.waveLeft = 2 + this.wave + humans * 2;
      this.waveBoss = this.wave % 5 === 0;
      for (const b of this.brawlers) {
        if (b.enemy) continue;
        if (!b.alive) { this.revive(b); b.x = MID; b.y = MID; b.safe = 2; this.unwall(b); this.emit('spawn', { x: b.x, y: b.y, who: b }); }
        else b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.35);
      }
      this.emit('wave', { n: this.wave, boss: this.waveBoss });
      this.addCrate();
    }
    const cap = Math.min(foes.length, 3 + Math.floor(this.wave / 2) + this.humans.length);
    this.spawnT = (this.spawnT || 0) - dt;
    if (this.waveLeft > 0 && up.length < cap && this.spawnT <= 0) {
      const b = foes.find(f => !f.alive);
      if (b) { this.spawnFoe(b); this.waveLeft--; this.spawnT = 0.7; }
    } else if (this.waveLeft === 0 && !up.length) {
      for (const b of this.brawlers) if (!b.enemy) b.st.waves++;
      if (this.wave >= WAVES) return;
      this.waveT = 4;
      this.emit('cleared', { n: this.wave });
    }
  }

  spawnFoe(b) {
    const boss = this.waveBoss, w = this.wave, hs = this.humans.filter(h => h.alive);
    this.waveBoss = false;
    // najpierw miejsce z dala od ludzi
    let best = null, bd = -1;
    for (let i = 0; i < 10; i++) {
      const x = 90 + this.rnd() * (WORLD - 180), y = 90 + this.rnd() * (WORLD - 180);
      if (this.walls.some(q => distToRect(q, x, y) < 50)) continue;
      const d = Math.min(900, ...hs.map(h => Math.hypot(h.x - x, h.y - y)));
      if (d > bd) { bd = d; best = [x, y]; }
    }
    const keep = { id: b.id }, fresh = new Brawler(keep.id, ...(best || [100, 100]));
    Object.assign(b, fresh, { team: 1, enemy: true, boss });
    b.scale = boss ? 1.75 : 1; b.radius = 26 * b.scale;
    const p = this.botPower;
    this.makeBot(b, null, { hp: (boss ? 3.2 + this.humans.length : 0.3 + 0.045 * w) * p * DIFFS[this.diff].wave, dmg: (boss ? 0.75 : 0.3 + 0.035 * w) * p * DIFFS[this.diff].wave });
    if (boss) { b.name = 'Boss: ' + b.name; b.spd *= 0.85; }
    this.emit('spawn', { x: b.x, y: b.y, who: b });
  }

  checkEnd() {
    const alive = this.brawlers.filter(b => b.alive);
    if (this.mode === 'ffa') {
      if (alive.length === 1) { alive[0].place = 1; this.finish(alive[0].team); }
      else if (!alive.length) this.finish(-1);
      else if (!this.solo && !alive.some(b => b.human)) this.finish(alive[0].team);
    } else if (this.mode === 'team') {
      const [a, b] = this.scores;
      if (a >= TEAM_GOAL || b >= TEAM_GOAL || this.time >= TEAM_TIME) this.finish(a === b ? -1 : a > b ? 0 : 1);
    } else if (this.wave > 0 && !this.humans.some(b => b.alive)) this.finish(1);
    else if (this.wave >= WAVES && this.waveLeft === 0 && !alive.some(b => b.enemy)) this.finish(0);
  }
  finish(team) {
    if (this.over) return;
    this.over = true; this.win = team; this.endTimer = this.state === LOST && this.solo && this.mode === 'ffa' ? this.endTimer : 0;
    this.emit('end', { win: team });
  }

  // ---------- ruch ----------
  move(b, dx, dy, dt) {
    const v = b.speed;
    b.vx = dx * v; b.vy = dy * v;
    b.x += b.vx * dt; b.y += b.vy * dt;
    this.unwall(b);
  }
  unwall(b) {
    for (const w of this.walls) {
      const ex = b.x - clamp(b.x, w.l, w.r), ey = b.y - clamp(b.y, w.t, w.b);
      const d2 = ex * ex + ey * ey;
      if (d2 >= b.radius * b.radius) continue;
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2), push = b.radius - d;
        b.x += ex / d * push; b.y += ey / d * push;
      } else {
        const dl = b.x - w.l, dr = w.r - b.x, dt2 = b.y - w.t, db = w.b - b.y;
        const m = Math.min(dl, dr, dt2, db);
        if (m === dl) b.x = w.l - b.radius;
        else if (m === dr) b.x = w.r + b.radius;
        else if (m === dt2) b.y = w.t - b.radius;
        else b.y = w.b + b.radius;
      }
    }
    b.x = clamp(b.x, b.radius, WORLD - b.radius); b.y = clamp(b.y, b.radius, WORLD - b.radius);
  }

  // czy `b` widzi `o`: krzaki i kalka chowają, dopóki nie podejdziesz
  sees(b, o) {
    if (!o.hidden || o.team === b.team) return true;
    const ghost = o.ghost > 0 || o.boosts.ghost > 0;
    return Math.hypot(o.x - b.x, o.y - b.y) <= (ghost ? 110 : 220) * (1 + (b.mods.oko || 0) / 100);
  }

  nearestVisible(b) {
    let best = null, bd = Infinity;
    for (const o of this.brawlers) {
      if (o === b || !o.alive || !this.enemies(b, o) || o.safe > 0 || !this.sees(b, o)) continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  // ---------- boty ----------
  clearPath(x0, y0, x1, y1, pad = 0) {
    for (let i = 4; i < this.walls.length; i++) {
      const w = this.walls[i];
      let t0 = 0, t1 = 1;
      const dx = x1 - x0, dy = y1 - y0;
      for (const [p, q] of [[-dx, x0 - w.l + pad], [dx, w.r + pad - x0], [-dy, y0 - w.t + pad], [dy, w.b + pad - y0]]) {
        if (Math.abs(p) < 1e-9) { if (q < 0) { t0 = 2; break; } continue; }
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
      }
      if (t0 < t1) return false;
    }
    return true;
  }

  // mapa odległości do celu na siatce 30 x 30; liczona najwyżej raz na 0,4 s dla każdego celu
  field(tg) {
    let f = this.fields.get(tg.id);
    if (f && this.time - f.t < 0.4 && this.time >= f.t) return f.d;
    const N = 30, S = WORLD / N;
    if (!this.solidGrid || this.solidGrid.w !== this.walls[4]) {
      const g = new Uint8Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (this.walls.slice(4).some(w => distToRect(w, (i + 0.5) * S, (j + 0.5) * S) < 27)) g[j * N + i] = 1;
      this.solidGrid = { g, w: this.walls[4] };
    }
    const g = this.solidGrid.g, d = new Int16Array(N * N).fill(999);
    const s = clamp(Math.floor(tg.y / S), 0, N - 1) * N + clamp(Math.floor(tg.x / S), 0, N - 1), q = [s];
    d[s] = 0;
    for (let k = 0; k < q.length; k++) {
      const c = q[k], i = c % N, j = (c - i) / N;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = i + a, y = j + b, n = y * N + x;
        if (x < 0 || y < 0 || x >= N || y >= N || g[n] || d[n] <= d[c] + 1) continue;
        d[n] = d[c] + 1; q.push(n);
      }
    }
    this.fields.set(tg.id, { t: this.time, d });
    return d;
  }
  steer(b, tg) {
    if (this.clearPath(b.x, b.y, tg.x, tg.y, b.radius - 2)) return [tg.x - b.x, tg.y - b.y];
    const N = 30, S = WORLD / N, d = this.field(tg), i = clamp(Math.floor(b.x / S), 0, N - 1), j = clamp(Math.floor(b.y / S), 0, N - 1);
    let best = null, bv = 998;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
      const p = i + x, q = j + y; if (p < 0 || q < 0 || p >= N || q >= N) continue;
      const v = d[q * N + p] + (x && y ? 0.4 : 0);
      if (v < bv) { bv = v; best = [(p + 0.5) * S - b.x, (q + 0.5) * S - b.y]; }
    }
    return best && (best[0] || best[1]) ? best : [tg.x - b.x, tg.y - b.y];
  }

  botThink(b, dt) {
    const { rnd } = this, w = b.def, reach = w.r * (w.mine ? 0.8 : 1) * (1 + (b.mods.zasieg || 0) / 100);
    if (b.dash) return;
    const sk = this.skill(b);
    b.aiTimer -= dt;
    let dx = 0, dy = 0;
    const c = MID, hunt = this.mode !== 'ffa';
    let target = this.nearestVisible(b);
    let td = target ? Math.hypot(target.x - b.x, target.y - b.y) : Infinity;
    const far = Math.min(650, reach * 1.41), sight = Math.max(420, far);

    if (this.mode === 'ffa' && Math.hypot(b.x - c, b.y - c) > this.zoneR - 120) {
      dx = c - b.x; dy = c - b.y;
    } else if (target && td < sight) {
      const ang = Math.atan2(target.y - b.y, target.x - b.x);
      const want = Math.min(reach, 620), los = this.clearPath(b.x, b.y, target.x, target.y);
      if (b.aiTimer <= 0) { b.strafe = rnd() < 0.5 ? 1 : -1; b.aiTimer = 1 + rnd() * 1.5; }
      if (td > want * 0.72 || (hunt && !los)) { [dx, dy] = hunt ? this.steer(b, target) : [Math.cos(ang), Math.sin(ang)]; }
      else if (td < want * 0.43) { dx = -Math.cos(ang); dy = -Math.sin(ang); }
      else { dx = -Math.sin(ang) * b.strafe; dy = Math.cos(ang) * b.strafe; }
      b.angle = ang;
      if (sk.flee && b.low && !b.enemy && td < 420) { dx = -Math.cos(ang) - Math.sin(ang) * b.strafe * 0.6; dy = -Math.sin(ang) + Math.cos(ang) * b.strafe * 0.6; }
      const rate = 2.5 * 1.1 / Math.max(0.6, w.rl) * sk.rate;
      if (td < reach * 1.04 && (b.ammo >= 1 || b.rage > 0) && (los || !sk.los || w.lob) && rnd() < dt * rate) this.shoot(b, this.lead(b, target, sk.lead) + (rnd() - 0.5) * sk.aim, td);
      if (b.superCharge >= 1 && this.wantsSuper(b, td)) this.useSuper(b, ang);
    } else if (hunt && (target = this.nearestFoe(b)) && (b.enemy || rnd() < 0.985)) {
      [dx, dy] = this.steer(b, target);
      b.angle = Math.atan2(dy, dx);
    } else {
      if (b.aiTimer <= 0) {
        let bestC = null, bd = 700;
        for (const cu of this.cubes) {
          const d = Math.hypot(cu.x - b.x, cu.y - b.y);
          if (d < bd) { bd = d; bestC = cu; }
        }
        for (const cu of this.crates) {
          const d = Math.hypot(cu.x - b.x, cu.y - b.y) * 1.3;
          if (d < bd) { bd = d; bestC = cu; }
        }
        if (bestC) { b.tx = bestC.x; b.ty = bestC.y; }
        else {
          const a = rnd() * TAU, r = rnd() * Math.min(850, this.zoneR * 0.8);
          b.tx = c + Math.cos(a) * r; b.ty = c + Math.sin(a) * r;
        }
        b.aiTimer = 1.5 + rnd() * 2;
      }
      dx = b.tx - b.x; dy = b.ty - b.y;
      if (Math.hypot(dx, dy) < 25) { dx = 0; dy = 0; }
      if (dx || dy) b.angle = Math.atan2(dy, dx);
    }
    if (sk.dodge) {
      const side = this.threat(b, sk.dodge);
      if (side) { dx = side[0]; dy = side[1]; }
    }
    const len = Math.hypot(dx, dy);
    if (len > 0.001) this.move(b, dx / len * sk.move, dy / len * sk.move, dt); else b.vx = b.vy = 0;
  }
  // Kierunek uniku przed pociskiem, który zaraz trafi. Każdy bot raz na pocisk decyduje, czy go zauważył.
  threat(b, chance) {
    for (const bl of this.bullets) {
      if (!this.enemies(bl.owner, b)) continue;
      const v = Math.hypot(bl.vx, bl.vy), rx = b.x - bl.x, ry = b.y - bl.y, ahead = (rx * bl.vx + ry * bl.vy) / (v || 1);
      if (v < 200 || ahead < 0 || ahead > v * 0.45) continue;
      const off = (rx * bl.vy - ry * bl.vx) / v;
      if (Math.abs(off) > b.radius + 16 || (bl.id * 7919 + b.id * 104729) % 100 / 100 >= chance) continue;
      const s = off >= 0 ? 1 : -1;
      return [bl.vy / v * s, -bl.vx / v * s];
    }
    return null;
  }
  nearestFoe(b) {
    let best = null, bd = Infinity;
    for (const o of this.brawlers) {
      if (!o.alive || !this.enemies(b, o)) continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y); if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  wantsSuper(b, td) {
    switch (HERO[b.hero].sup) {
      case 'heal': return b.hp < b.maxHp * 0.55;
      case 'shield': return td < 420 && b.hp < b.maxHp * 0.8;
      case 'dash': return td < 400;
      case 'frost': return td < 270;
      case 'pull': return td < 350;
      case 'mines': return td < 220;
      case 'rain': return td < 600;
      default: return td < 400;
    }
  }

  // ---------- zapis meczu ----------
  serialize() {
    const bs = this.brawlers.map(b => { const o = { ...b }; delete o.in; return o; });
    return {
      v: 1, mode: this.mode, solo: this.solo, diff: this.diff, botPower: this.botPower, time: this.time, over: this.over, win: this.win, scores: this.scores,
      wave: this.wave, waveLeft: this.waveLeft, waveT: this.waveT, waveBoss: !!this.waveBoss, crateT: this.crateT, nextId: this.nextId,
      walls: this.walls, bushes: this.bushes, cubes: this.cubes, crates: this.crates, brawlers: bs,
      bullets: this.bullets.map(b => ({ ...b, owner: b.owner.id })), me: this.player.id,
    };
  }
  restore(s) {
    for (const k of ['mode', 'solo', 'botPower', 'time', 'over', 'win', 'scores', 'wave', 'waveLeft', 'waveT', 'waveBoss', 'crateT', 'nextId']) this[k] = s[k];
    const c = JSON.parse(JSON.stringify(s));
    this.walls = c.walls; this.bushes = c.bushes; this.cubes = c.cubes; this.crates = c.crates;
    this.brawlers = c.brawlers.map(o => Object.assign(new Brawler(o.id, o.x, o.y), o));
    this.bullets = c.bullets.map(b => ({ ...b, owner: this.brawlers[b.owner] }));
    this.player = this.brawlers[s.me]; this.events.length = 0; this.spawned.length = 0; this.fields = new Map(); this.solidGrid = null;
    this.diff = cleanDiff(s.diff); // zapis sprzed poziomów trudności
    this.endTimer = 0; this.setZone(); this.on = true;
  }
}
const EXTRA_FRAG = 340;
