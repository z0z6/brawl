// Zasady gry. Przeniesione 1:1 z Game.kt: te same liczby, ta sama kolejność kroków.
// Ten plik nic nie rysuje. Dla warstwy graficznej i dźwięku zostawia zdarzenia w `events`.

export const WORLD = 1800;
export const BULLET_SPEED = 900;
export const BULLET_RANGE = 460;
export const MOVE_SPEED = 270;
export const BRAWLERS = 7;
const TAU = Math.PI * 2;

export const MENU = 0, PLAY = 1, WON = 2, LOST = 3;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const contains = (r, x, y) => x >= r.l && x < r.r && y >= r.t && y < r.b;
const intersects = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const rect = (l, t, r, b) => ({ l, t, r, b });

export class Brawler {
  constructor(id, x, y, isPlayer) {
    this.id = id; this.x = x; this.y = y; this.isPlayer = isPlayer;
    this.radius = 26;
    this.maxHp = 3600; this.hp = 3600;
    this.angle = 0; this.ammo = 3; this.superCharge = 0; this.cubes = 0;
    this.alive = true; this.aiTimer = 0; this.tx = x; this.ty = y; this.strafe = 1;
    this.inBush = false; this.hitFlash = 0;
  }
  get dmgMul() { return 1 + 0.1 * this.cubes; }
}

export class Game {
  constructor(random = Math.random) {
    this.rnd = random;
    this.walls = []; this.bushes = []; this.brawlers = []; this.bullets = []; this.cubes = [];
    this.events = [];
    this.nextId = 1;
    this.start();
    this.state = MENU;
  }

  emit(type, data) { if (this.events.length < 400) this.events.push({ type, ...data }); }

  distToRect(r, x, y) { return Math.hypot(x - clamp(x, r.l, r.r), y - clamp(y, r.t, r.b)); }

  start() {
    const { rnd } = this;
    for (const k of ['walls', 'bushes', 'brawlers', 'bullets', 'cubes', 'events']) this[k].length = 0;
    this.time = 0; this.zoneR = 1300; this.endTimer = 0; this.placement = 0;
    this.moveX = 0; this.moveY = 0;
    this.fireRequested = false; this.fireAuto = false; this.fireAngle = 0; this.superRequested = false;

    const t = 80;
    this.walls.push(rect(-t, -t, WORLD + t, 0), rect(-t, WORLD, WORLD + t, WORLD + t),
      rect(-t, 0, 0, WORLD), rect(WORLD, 0, WORLD + t, WORLD));

    const spawns = [];
    for (let i = 0; i < BRAWLERS; i++) {
      const a = i * TAU / BRAWLERS;
      spawns.push([WORLD / 2 + Math.cos(a) * 700, WORLD / 2 + Math.sin(a) * 700]);
    }

    for (let placed = 0, tries = 0; placed < 28 && tries < 500; tries++) {
      const w = 70 + rnd() * 190, h = 70 + rnd() * 140;
      const x = 60 + rnd() * (WORLD - w - 120), y = 60 + rnd() * (WORLD - h - 120);
      const r = rect(x, y, x + w, y + h);
      if (spawns.some(s => this.distToRect(r, s[0], s[1]) < 150)) continue;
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

    for (let i = 0; i < BRAWLERS; i++) {
      const b = new Brawler(i, spawns[i][0], spawns[i][1], i === 0);
      b.angle = Math.atan2(WORLD / 2 - b.y, WORLD / 2 - b.x);
      this.brawlers.push(b);
    }
    this.player = this.brawlers[0];
    this.state = PLAY;
  }

  aliveCount() { let n = 0; for (const b of this.brawlers) if (b.alive) n++; return n; }

  update(dt) {
    if (this.state === MENU) return;
    if (this.state === WON || this.state === LOST) this.endTimer += dt;
    if (this.state === WON) return;

    this.time += dt;
    this.zoneR = Math.max(260, 1300 - Math.max(0, this.time - 15) * 11);

    for (const b of this.brawlers) b.inBush = this.bushes.some(r => contains(r, b.x, b.y));

    const p = this.player;
    if (p.alive) {
      if (Math.hypot(this.moveX, this.moveY) > 0.01) {
        this.move(p, this.moveX, this.moveY, dt);
        if (!this.fireRequested) p.angle = Math.atan2(this.moveY, this.moveX);
      }
      if (this.fireRequested) {
        let ang = this.fireAngle;
        if (this.fireAuto) {
          const tg = this.nearestVisible(p);
          ang = tg ? Math.atan2(tg.y - p.y, tg.x - p.x) : p.angle;
        }
        if (!this.shoot(p, ang)) this.emit('empty', {});
      }
      if (this.superRequested) this.useSuper(p);
    }
    this.fireRequested = false;
    this.superRequested = false;

    for (const b of this.brawlers) {
      if (!b.alive) continue;
      b.ammo = Math.min(3, b.ammo + dt / 1.1);
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (!b.isPlayer) this.botThink(b, dt);
    }

    this.stepBullets(dt);

    this.cubes = this.cubes.filter(c => {
      for (const b of this.brawlers) {
        if (!b.alive || Math.hypot(b.x - c.x, b.y - c.y) >= b.radius + 20) continue;
        b.cubes++;
        b.maxHp += 360;
        b.hp = Math.min(b.maxHp, b.hp + 360);
        this.emit('pickup', { x: c.x, y: c.y, who: b });
        return false;
      }
      return true;
    });

    for (const b of this.brawlers) {
      if (b.alive && Math.hypot(b.x - WORLD / 2, b.y - WORLD / 2) > this.zoneR) {
        b.hp -= 260 * dt;
        b.hitFlash = 0.05;
        if (b.hp <= 0) this.kill(b);
      }
    }

    if (this.state === PLAY && this.player.alive && this.aliveCount() === 1) {
      this.state = WON;
      this.placement = 1;
      this.emit('won', {});
    }
  }

  stepBullets(dt) {
    this.bullets = this.bullets.filter(bl => {
      bl.x += bl.vx * dt; bl.y += bl.vy * dt; bl.life -= dt;
      if (bl.life <= 0) { this.emit('fizzle', { x: bl.x, y: bl.y, who: bl.owner }); return false; }
      for (const w of this.walls) {
        if (contains(w, bl.x, bl.y)) { this.emit('wall', { x: bl.x, y: bl.y, who: bl.owner }); return false; }
      }
      for (const tg of this.brawlers) {
        if (!tg.alive || tg === bl.owner) continue;
        if (Math.hypot(tg.x - bl.x, tg.y - bl.y) < tg.radius + 6) {
          this.emit('hit', { x: bl.x, y: bl.y, vx: bl.vx, vy: bl.vy, who: tg, src: bl.owner, dmg: bl.dmg });
          this.damage(tg, bl.dmg, bl.owner);
          return false;
        }
      }
      return true;
    });
  }

  damage(t, d, src) {
    t.hp -= d;
    t.hitFlash = 0.12;
    const before = src.superCharge;
    src.superCharge = Math.min(1, src.superCharge + d / 4000);
    if (src.isPlayer && before < 1 && src.superCharge >= 1) this.emit('superReady', {});
    if (t.hp <= 0) this.kill(t);
  }

  kill(t) {
    if (!t.alive) return;
    t.alive = false;
    this.emit('kill', { x: t.x, y: t.y, who: t });
    for (let i = 0; i < 1 + t.cubes; i++) {
      this.cubes.push({ id: this.nextId++, x: t.x + this.rnd() * 60 - 30, y: t.y + this.rnd() * 60 - 30 });
    }
    if (t === this.player) {
      this.placement = this.aliveCount() + 1;
      this.state = LOST;
      this.endTimer = 0;
      this.emit('lost', {});
    }
  }

  addBullet(b, a, speed, dmg, life, big) {
    this.bullets.push({
      id: this.nextId++, x: b.x + Math.cos(a) * b.radius, y: b.y + Math.sin(a) * b.radius,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, owner: b, dmg, life, big,
    });
  }

  shoot(b, ang) {
    if (b.ammo < 1) return false;
    b.ammo -= 1;
    b.angle = ang;
    for (let i = -1; i <= 1; i++) this.addBullet(b, ang + i * 0.14, BULLET_SPEED, 380 * b.dmgMul, BULLET_RANGE / BULLET_SPEED, false);
    this.emit('shoot', { x: b.x, y: b.y, angle: ang, who: b });
    return true;
  }

  useSuper(b) {
    if (b.superCharge < 1) return;
    b.superCharge = 0;
    for (let i = 0; i < 16; i++) this.addBullet(b, i * TAU / 16, BULLET_SPEED * 0.8, 520 * b.dmgMul, 0.6, true);
    this.emit('super', { x: b.x, y: b.y, who: b });
  }

  move(b, dx, dy, dt) {
    b.x += dx * MOVE_SPEED * dt;
    b.y += dy * MOVE_SPEED * dt;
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
  }

  nearestVisible(b) {
    let best = null, bd = Infinity;
    for (const o of this.brawlers) {
      if (o === b || !o.alive) continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y);
      if (o.inBush && d > 220) continue;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  botThink(b, dt) {
    const { rnd } = this;
    b.aiTimer -= dt;
    let dx = 0, dy = 0;
    const c = WORLD / 2;
    const target = this.nearestVisible(b);
    const td = target ? Math.hypot(target.x - b.x, target.y - b.y) : Infinity;

    if (Math.hypot(b.x - c, b.y - c) > this.zoneR - 120) {
      dx = c - b.x; dy = c - b.y;
    } else if (target && td < 650) {
      const ang = Math.atan2(target.y - b.y, target.x - b.x);
      if (b.aiTimer <= 0) { b.strafe = rnd() < 0.5 ? 1 : -1; b.aiTimer = 1 + rnd() * 1.5; }
      if (td > 330) { dx = Math.cos(ang); dy = Math.sin(ang); }
      else if (td < 200) { dx = -Math.cos(ang); dy = -Math.sin(ang); }
      else { dx = -Math.sin(ang) * b.strafe; dy = Math.cos(ang) * b.strafe; }
      b.angle = ang;
      if (td < 480 && b.ammo >= 1 && rnd() < dt * 2.5) this.shoot(b, ang + (rnd() - 0.5) * 0.3);
      if (b.superCharge >= 1 && td < 400) this.useSuper(b);
    } else {
      if (b.aiTimer <= 0) {
        let bestC = null, bd = 700;
        for (const cu of this.cubes) {
          const d = Math.hypot(cu.x - b.x, cu.y - b.y);
          if (d < bd) { bd = d; bestC = cu; }
        }
        if (bestC) { b.tx = bestC.x; b.ty = bestC.y; }
        else {
          const a = rnd() * TAU, r = rnd() * this.zoneR * 0.8;
          b.tx = c + Math.cos(a) * r; b.ty = c + Math.sin(a) * r;
        }
        b.aiTimer = 1.5 + rnd() * 2;
      }
      dx = b.tx - b.x; dy = b.ty - b.y;
      if (Math.hypot(dx, dy) < 25) { dx = 0; dy = 0; }
      if (dx || dy) b.angle = Math.atan2(dy, dx);
    }
    const len = Math.hypot(dx, dy);
    if (len > 0.001) this.move(b, dx / len * 0.85, dy / len * 0.85, dt);
  }
}
