// Pociski, konfetti, gwiazdki mocy, fale i linia celowania.
import * as THREE from 'three';
import { MAXB } from './game.js';
import { HERO, shotDef } from './data.js';
import { C, TAU, star, scallop, blob, petal, Stack, paperMaterial, COMIC } from './paper.js';
import { SHOTS, crateStack } from './props.js';

const AIM = 1000; // tyle strzałek ma najdłuższa linia celowania
const o = new THREE.Object3D(), col = new THREE.Color();
const hide = new THREE.Matrix4().makeScale(0, 0, 0);

const flat = (opacity = 1, extra = {}) => new THREE.MeshBasicMaterial({ transparent: opacity < 1, opacity, side: THREE.DoubleSide, ...extra,
  // w komiksie alfa niesie numer obiektu, więc przezroczystości jej nie ruszają
  ...(COMIC && opacity < 1 ? { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } : {}) });

export class Fx {
  constructor(scene) {
    this.scene = scene;
    const mat = this.mat = paperMaterial('static');

    // siatka pocisku powstaje dopiero, gdy ktoś pierwszy raz strzeli z takiej broni
    this.shots = {};

    // smugi: papierowe serpentyny za pociskiem
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -7, 0, 0, 7, -74, 0, 0], 3));
    this.trails = new THREE.InstancedMesh(tg, flat(0.75, { depthWrite: false }), 220);
    this.trails.count = 0; this.trails.frustumCulled = false; scene.add(this.trails);
    this.trails.setColorAt(0, col.set('#fff'));

    // konfetti: zostaje na podłodze, dopóki nie zabraknie karteczek
    this.max = 700; this.next = 0; this.bits = [];
    const cg = new THREE.PlaneGeometry(9, 6); cg.rotateX(-Math.PI / 2);
    this.confetti = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), this.max);
    this.confetti.frustumCulled = false; this.confetti.receiveShadow = true;
    for (let i = 0; i < this.max; i++) { this.confetti.setMatrixAt(i, hide); this.confetti.setColorAt(i, col.set('#fff')); this.bits.push({ on: false }); }
    scene.add(this.confetti);

    const s = new Stack();
    [[17, C.cerise], [20, C.marigold], [16, C.lemon], [10, C.cream]].forEach(([r, c], i) => s.sheet(star(r, 5, 0.52, 0, 0, i * 0.08), i * 5, 5, c));
    this.stars = new THREE.InstancedMesh(s.geometry(), mat, 60);
    this.stars.count = 0; this.stars.castShadow = true; this.stars.frustumCulled = false; scene.add(this.stars);
    this.born = new Map();

    this.crates = new THREE.InstancedMesh(crateStack().geometry(), mat, 12);
    this.crates.count = 0; this.crates.castShadow = true; this.crates.frustumCulled = false; scene.add(this.crates);

    // tarcze: papierowa korona krążąca wokół postaci
    const sh = new Stack();
    for (let i = 0; i < 8; i++) sh.sheet(petal(38, 60, 11, i / 8 * TAU, 0, 0, 0.8), 0, 3, i % 2 ? C.sky : C.cobalt);
    this.shields = new THREE.InstancedMesh(sh.geometry(), mat, MAXB);
    this.shields.count = 0; this.shields.castShadow = true; this.shields.frustumCulled = false; scene.add(this.shields);

    // iskry: zygzak z papieru między dwoma punktami
    const zg = new Stack(), zz = []; for (let i = 0; i <= 8; i++) zz.push([i / 8, (i % 2 ? 1 : -1) * (i % 8 ? 7 : 0) - 2]); for (let i = 8; i >= 0; i--) zz.push([i / 8, (i % 2 ? 1 : -1) * (i % 8 ? 7 : 0) + 2]);
    zg.sheet(zz, 0, 3, '#ffffff', { low: 1, flat: true });
    this.zaps = [0, 1, 2, 3, 4, 5].map(() => { const m = new THREE.Mesh(zg.geometry(), flat(0.95, { color: C.lemon, depthWrite: false })); m.visible = false; m.t = 1; scene.add(m); return m; });

    const w = new Stack(); if (COMIC) w.sheet(star(1, 18, 0.8), 0, 0.02, '#ffffff', { holes: [star(0.82, 18, 0.72)], low: 1 }); else w.sheet(scallop(1, 22, 0.09), 0, 0.02, '#ffffff', { holes: [scallop(0.8, 22, 0.09)], low: 1 });
    this.waves = [0, 1, 2, 3].map(() => {
      const m = new THREE.Mesh(w.geometry(), flat(0.9, { depthWrite: false })); m.visible = false; m.t = 1; scene.add(m); return m;
    });

    const a = new Stack();
    for (let x = 34; x < AIM; x += 30) a.sheet([[x, -7], [x + 18, 0], [x, 7], [x + 6, 0]], 0, 0.5, '#ffffff', { low: 1 });
    this.aim = new THREE.Group();
    this.aimGeo = a.geometry();
    this.lanes = [-1, 0, 1].map(i => {
      const m = new THREE.Mesh(this.aimGeo, flat(i ? 0.55 : 0.95, { depthWrite: false })); m.off = i * 0.14; m.renderOrder = 3; this.aim.add(m); return m;
    });
    this.aim.visible = false; scene.add(this.aim);

    const r = new Stack();
    r.sheet(scallop(41, 18, 0.1), 0, 1.6, C.lemon, { holes: [blob(33, 33, 0, 0, null, 30)], low: 1 });
    this.ring = new THREE.Mesh(r.geometry(), flat(1, { vertexColors: true })); scene.add(this.ring);
  }

  reset() {
    for (const b of this.bits) b.on = false;
    for (let i = 0; i < this.max; i++) this.confetti.setMatrixAt(i, hide);
    this.confetti.instanceMatrix.needsUpdate = true;
    this.born.clear();
    for (const w of this.waves) { w.t = 1; w.visible = false; }
  }

  burst(x, y, z, n, colors, { speed = 200, up = 180, dir = null, spread = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      const k = this.next++ % this.max, b = this.bits[k];
      const a = dir === null ? Math.random() * TAU : dir + (Math.random() - 0.5) * spread, v = speed * (0.35 + Math.random() * 0.8);
      Object.assign(b, { on: true, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: up * (0.4 + Math.random() * 0.9), rx: Math.random() * 6, ry: Math.random() * 6, sx: Math.random() * 16 - 8, sy: Math.random() * 10 - 5, s: 0.6 + Math.random() * 0.8 });
      this.confetti.setColorAt(k, col.set(colors[i % colors.length]));
    }
    this.confetti.instanceColor.needsUpdate = true;
  }

  wave(x, z, size, color) {
    const w = this.waves.find(m => m.t >= 1) || this.waves[0];
    w.t = 0; w.size = size; w.position.set(x, 6, z); w.material.color.set(color); w.visible = true;
  }

  zap(x, z, x2, z2) {
    const m = this.zaps.find(q => q.t >= 1) || this.zaps[0], d = Math.hypot(x2 - x, z2 - z);
    m.t = 0; m.visible = true; m.position.set(x, 40, z); m.rotation.y = -Math.atan2(z2 - z, x2 - x); m.scale.set(d, 1, 1);
  }

  shotMesh(kind) {
    if (this.shots[kind]) return this.shots[kind];
    const st = new Stack(); st.auto = COMIC; (SHOTS[kind] || SHOTS.confetti)(st);
    const m = new THREE.InstancedMesh(st.geometry(), this.mat, 90);
    m.count = 0; m.castShadow = true; m.frustumCulled = false; this.scene.add(m);
    return (this.shots[kind] = m);
  }

  sync(game, dt, t, seen) {
    for (const k in this.shots) this.shots[k].count = 0;
    let n = 0;
    for (const b of game.bullets) {
      const d = shotDef(b.key), m = this.shotMesh(d.shot), a = Math.atan2(b.vy, b.vx);
      const s = (d.big ? 1.45 : 1.1) * (d.grow ? 0.7 + 1.1 * b.t / b.max : 1) * (d.shot === 'tornado' ? 1.15 : 1);
      if (m.count >= 90 || n >= 220) continue;
      // lob leci łukiem, mina leży i mruga, reszta sunie na wysokości lufy
      const q = Math.min(1, b.t / b.max), lift = d.lob ? 24 + Math.sin(q * Math.PI) * 150 : d.mine ? 12 : 24;
      if (d.mine && b.owner.team !== game.player.team && b.t > 1 && Math.sin(t * 7 + b.id) > 0.75) continue;
      const roll = d.mine ? 0 : d.shot === 'scissors' || d.shot === 'star4' || d.shot === 'button' || d.shot === 'stamp' ? 0 : ['confetti', 'spike', 'cork', 'ball', 'spark', 'splat'].includes(d.shot) ? t * 14 + b.id : 0;
      const yaw = d.shot === 'scissors' || d.shot === 'star4' || d.shot === 'button' || d.shot === 'tornado' || d.shot === 'stamp' ? t * 15 + b.id : 0;
      o.position.set(b.x, lift, b.y); o.rotation.set(roll, -a + yaw, d.shot === 'roller' ? -t * 9 : 0, 'YXZ'); o.scale.setScalar(s); o.updateMatrix();
      m.setMatrixAt(m.count++, o.matrix);
      if (d.mine && b.t > 0.5) continue;
      o.rotation.set(0, -a, 0); o.position.y = lift - 1; o.scale.set(d.v > 1400 ? 2 : d.v < 600 ? 0.7 : 1.1, 1, d.rad > 12 ? 1.6 : 1.1); o.updateMatrix();
      this.trails.setMatrixAt(n, o.matrix); this.trails.setColorAt(n++, col.set(b.owner.isPlayer ? C.lemon : HERO[b.owner.hero].color));
    }
    for (const k in this.shots) this.shots[k].instanceMatrix.needsUpdate = true;
    this.trails.count = n; this.trails.instanceMatrix.needsUpdate = true; this.trails.instanceColor.needsUpdate = true;

    this.crates.count = Math.min(12, game.crates.length);
    for (let i = 0; i < this.crates.count; i++) {
      const c = game.crates[i], w = Math.sin(t * 2.4 + c.id);
      o.position.set(c.x, 2 + Math.max(0, w) * 5, c.y); o.rotation.set(0, 0.4 + c.id + Math.sin(t * 1.3 + c.id) * 0.25, w * 0.05); o.scale.setScalar(1.05); o.updateMatrix();
      this.crates.setMatrixAt(i, o.matrix);
    }
    this.crates.instanceMatrix.needsUpdate = true;

    let k = 0;
    for (const b of game.brawlers) {
      if (!b.alive || !(b.shield > 0) || !seen(b)) continue;
      o.position.set(b.x, 30, b.y); o.rotation.set(0, t * 2.2 + b.id, 0); o.scale.setScalar(b.scale * (0.8 + 0.25 * Math.min(1, b.shield / 1200))); o.updateMatrix();
      this.shields.setMatrixAt(k++, o.matrix);
    }
    this.shields.count = k; this.shields.instanceMatrix.needsUpdate = true;
    for (const m of this.zaps) if (m.t < 1) { m.t += dt * 6; m.material.opacity = 1 - m.t; m.visible = m.t < 1; }

    for (let i = 0; i < this.max; i++) {
      const b = this.bits[i];
      if (!b.on) continue;
      b.vy -= 520 * dt; const drag = Math.exp(-dt * 2.2);
      b.vx *= drag; b.vz *= drag; if (b.vy < -110) b.vy = -110;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rx += b.sx * dt; b.ry += b.sy * dt;
      if (b.y < 4) { b.y = 3.2 + (i % 10) * 0.06; b.rx = 0; b.on = false; }
      o.position.set(b.x, b.y, b.z); o.rotation.set(b.rx, b.ry, 0); o.scale.setScalar(b.s); o.updateMatrix();
      this.confetti.setMatrixAt(i, o.matrix);
    }
    this.confetti.instanceMatrix.needsUpdate = true;

    this.stars.count = Math.min(60, game.cubes.length);
    for (let i = 0; i < this.stars.count; i++) {
      const c = game.cubes[i];
      if (!this.born.has(c.id)) this.born.set(c.id, t);
      const q = Math.min(1, (t - this.born.get(c.id)) / 0.45), k = 1 + Math.sin(q * Math.PI) * 0.35;
      o.position.set(c.x, 9 + Math.sin(q * Math.PI) * 60 + Math.sin(t * 3 + c.id) * 3, c.y);
      o.rotation.set(0.35, t * 1.8 + c.id, 0); o.scale.setScalar(q * k); o.updateMatrix(); this.stars.setMatrixAt(i, o.matrix);
    }
    this.stars.instanceMatrix.needsUpdate = true;

    for (const w of this.waves) if (w.visible) {
      w.t += dt / 0.55; if (w.t >= 1) { w.visible = false; continue; }
      const e = 1 - Math.pow(1 - w.t, 3); w.scale.set(w.size * e, 1, w.size * e); w.material.opacity = 0.9 * (1 - w.t); w.rotation.y = w.t;
    }
  }

  // linia kończy się na pierwszej ścianie, tak jak pocisk
  setAim(game, angle) {
    this.aim.visible = angle !== null;
    if (angle === null) return;
    const p = game.player, w = p.def, over = w.lob || w.mine;
    const range = Math.min(AIM - 10, w.r * (over ? 1 : 1 + (p.mods.zasieg || 0) / 100)), half = w.two || w.wave ? 0 : (w.p - 1) / 2 * w.sp;
    this.aim.position.set(p.x, 9, p.y);
    const count = this.aimGeo.attributes.position.count, step = count / Math.ceil((AIM - 34) / 30);
    this.lanes.forEach((m, i) => {
      m.visible = i === 1 || half > 0;
      if (!m.visible) return;
      const a = angle + (i - 1) * half; let d = 26;
      for (; d < range; d += 10) { const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (!over && game.walls.some(w => x >= w.l && x < w.r && y >= w.t && y < w.b)) break; }
      m.rotation.y = -a;
      const n = Math.max(0, Math.floor((d - 40) / 30) + 1);
      if (!m.own) { m.geometry = this.aimGeo.clone(); m.own = true; }
      m.geometry.setDrawRange(0, Math.min(count, n * step));
    });
  }
}
