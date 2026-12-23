// Siedem zwierzaków złożonych z poziomych arkuszy papieru. Przód postaci to +x.
import * as THREE from 'three';
import { C, TAU, blob, star, scallop, petal, move, Stack, paperMaterial, bendDepthMaterial } from './paper.js';

const T = 4.4; // grubość arkusza
const mir = pts => pts.map(([x, z]) => [x, -z]).reverse();

// kadłub: stos krążków o zadanym profilu; c(i) zwraca kolor warstwy
function pile(st, y, radii, c, { cx = 0, sx = 1, sz = 1, fn = null, n = 30 } = {}) {
  radii.forEach((r, i) => st.sheet(blob(r * sx, r * sz, typeof cx === 'function' ? cx(i) : cx, 0, fn && (a => fn(a, i)), n),
    y + i * T, T, c(i), { shade: i % 2 ? 0.9 : 1 }));
  return y + radii.length * T;
}
const belt = (base, pal) => i => (i >= 2 && i - 2 < pal.length ? pal[i - 2] : base);

function eyes(st, x, y, z, r, { ring = null, look = 0.35, up = 0.75, pupil = C.ink } = {}) {
  for (const s of [-1, 1]) {
    const n = [1, up, s * look], l = Math.hypot(...n), a = n.map(v => v / l);
    const at = k => [x + a[0] * k, y + a[1] * k, s * z + a[2] * k];
    if (ring) st.disc(...at(-1.5), ...n, r * 1.45, 2, ring);
    st.disc(...at(0), ...n, r, 2.4, C.cream);
    st.disc(...at(2.4), ...n, r * 0.56, 1.2, pupil);
    const g = at(3.6);
    st.disc(g[0], g[1] + r * 0.2, g[2] - r * 0.2, ...n, r * 0.18, 0.6, '#ffffff');
  }
}

// papierowa tuba na konfetti, wspólna dla wszystkich
function blaster(st, a, b) {
  const box = (x0, x1, w) => [[x0, 19 - w], [x1, 19 - w], [x1, 19 + w], [x0, 19 + w]];
  [[5, C.ink], [6.5, a], [7, b], [6.5, a], [5, C.cream]].forEach(([w, c], i) => st.sheet(box(6, 42, w), 17 + i * 3, 3, c));
  [[7, C.cream], [9, b], [9.5, C.cream], [9, b], [7, C.cream]].forEach(([w, c], i) => st.sheet(box(40, 50, w), 17 + i * 3, 3.1, c));
}
const feet = (st, c, x = 4, z = 12) => { for (const s of [-1, 1]) st.sheet(blob(11, 8, x, s * z, null, 16), 0, T, c); };

const build = {
  kogut(st) {
    feet(st, C.marigold, 7, 11);
    const tail = [C.cobalt, C.leaf, C.marigold, C.cerise, C.violet, C.sky];
    tail.forEach((c, i) => { for (let k = -2; k <= 2; k++) st.sheet(petal(8, 40 + i * 2.4 - Math.abs(k) * 5, 7.5, Math.PI + k * (0.42 - i * 0.03), 0, 0, 1.6), T * (3 + i * 1.5), T, c, { shade: k % 2 ? 0.88 : 1 }); });
    let y = pile(st, T, [19, 23, 25, 25, 24, 21], belt(C.red, [C.marigold, C.cream, C.leaf]));
    y = pile(st, y, [19, 22, 23, 23, 22, 19, 14], i => (i < 2 ? C.orange : C.cream), { cx: 4 });
    st.sheet([[22, -8], [43, 0], [22, 8]], y - T * 5, T, C.marigold).sheet([[22, -7], [38, 0], [22, 7]], y - T * 4, T, C.orange);
    st.sheet(blob(5, 5, 27, 0, null, 12), y - T * 7, T * 1.6, C.cerise);
    [17, 18, 15, 10].forEach((r, i) => st.sheet(blob(r, 4.6, 3, 0, a => 0.78 + 0.22 * Math.abs(Math.cos(a * 2.5)), 30), y + i * T, T, i % 2 ? C.cerise : C.red));
    eyes(st, 22, y - T * 2.8, 11, 6.5);
    blaster(st, C.cobalt, C.marigold);
  },
  jez(st) {
    feet(st, C.cream, 9, 11);
    const spike = (n, d) => a => { const back = 0.5 - 0.5 * Math.cos(a), k = Math.abs(((a * n / TAU) % 1) - 0.5) * 2; return 1 + back * d * k; };
    const rs = [19, 22, 24, 25, 25.5, 25, 24, 22, 19, 15, 10];
    rs.forEach((r, i) => st.sheet(blob(r, r, -4, 0, spike(18, 0.55), 72).map(([x, z]) => { const q = (i % 2) * 0.17; return [x * Math.cos(q) - z * Math.sin(q), x * Math.sin(q) + z * Math.cos(q)]; }),
      T * (1 + i), T, [C.violet, '#5a22ad', C.violet, C.pink][i % 4]));
    pile(st, T, [15, 17, 18, 18, 17.5, 16, 13], i => (i === 1 ? C.cerise : C.cream), { cx: 11 });
    pile(st, T * 3.4, [8, 9, 7], () => C.cream, { cx: 27 });
    st.disc(35, T * 5.6, 0, 1, 0.5, 0, 5, 4, C.ink);
    eyes(st, 23.5, T * 7.2, 9.5, 6.5);
    for (const s of [-1, 1]) st.sheet(blob(6, 6, 6, s * 17, null, 14), T * 8, T, C.pink);
    blaster(st, C.lime, C.cerise);
  },
  lis(st) {
    feet(st, C.cocoa, 6, 11);
    [[13, C.orange], [16, C.orange], [17, C.red], [16, C.orange], [12, C.orange]].forEach(([w, c], i) => {
      st.sheet(petal(8, 50, w, Math.PI - 0.55, 0, 0, 1.7, 12), T * (1.5 + i), T, c);
      st.sheet(petal(36, 57, w * 0.62, Math.PI - 0.62, 0, 0, 0.8, 8), T * (1.7 + i), T, C.cream);
    });
    let y = pile(st, T, [17, 20, 22, 22, 21, 19], belt(C.orange, [C.cobalt, C.cream, C.cobalt]));
    const face = a => 1 + 0.34 * Math.pow(Math.max(0, Math.cos(a)), 6);
    y = pile(st, y, [21, 25, 27, 27, 25, 21, 15], i => (i < 2 ? C.cream : C.orange), { cx: 3, fn: face });
    st.disc(38, y - T * 5.2, 0, 1, 0.45, 0, 4.6, 4, C.ink);
    for (const s of [-1, 1]) [11, 10, 8, 6, 3.5].forEach((r, i) => {
      const e = [[-r * 0.7, -r], [r * 0.7, -r * 0.8], [r * 0.5, r * 0.9], [-r * 0.6, r]].map(([a, b]) => [a + 1, b + s * 16]);
      st.sheet(e, y - T * 1.6 + i * T, T, i > 2 ? C.cocoa : i % 2 ? C.red : C.orange);
    });
    eyes(st, 27.5, y - T * 2.6, 11.5, 6.6);
    blaster(st, C.leaf, C.lemon);
  },
  zubr(st) {
    feet(st, C.ink, 10, 14); feet(st, C.ink, -12, 14);
    const shag = a => 1 + 0.07 * Math.sin(a * 13);
    pile(st, T, [24, 27, 29, 30, 30, 29, 27, 24, 19], belt(C.brown, [C.cobalt, C.cream, C.red]), { cx: -5, fn: shag, n: 60 });
    let y = pile(st, T * 4, [17, 20, 22, 23, 23, 22, 18], i => (i < 2 ? C.cocoa : i < 4 ? '#a8643a' : C.brown), { cx: 14 });
    pile(st, T * 4.2, [10, 11, 9], i => (i === 1 ? '#d9a27a' : '#c98c62'), { cx: 32, sz: 1.25 });
    for (const s of [-1, 1]) {
      const horn = [[10, 17], [18, 20], [21, 34], [27, 42], [16, 40], [9, 28]];
      st.sheet(s > 0 ? horn : mir(horn), y - T * 2.2, T * 1.2, C.cream).sheet(move(s > 0 ? horn : mir(horn), 1.6, s * 2.4, 0, 0.9), y - T, T, C.marigold);
      st.disc(42, T * 6.2, s * 5, 1, 0.5, 0, 2.2, 1, C.ink);
    }
    [15, 13, 9].forEach((r, i) => st.sheet(blob(r, r * 1.1, 12, 0, a => 1 + 0.2 * Math.sin(a * 7 + i), 42), y + i * T, T, i % 2 ? C.brown : C.cocoa));
    eyes(st, 33, y - T * 1.6, 12, 5.6);
    blaster(st, C.cobalt, C.sky);
  },
  zaba(st) {
    for (const s of [-1, 1]) { st.sheet(petal(0, 26, 8, s * 0.7, -2, s * 12, 1.8), 0, T, C.leaf); st.sheet(blob(14, 9, -10, s * 20, null, 18), T, T * 2, C.leaf); }
    let y = pile(st, T, [21, 25, 27, 27], i => [C.cream, C.cream, C.cerise, C.lemon][i], { sz: 1.05 });
    y = pile(st, y, [27, 30, 31, 31, 30, 27, 22], i => (i === 2 ? C.ink : i < 2 ? C.lemon : C.lime), { cx: 2, sz: 1.12 });
    for (const s of [-1, 1]) {
      [10, 11, 10.5, 9].forEach((r, i) => st.sheet(blob(r, r, 9, s * 17, null, 18), y - T + i * T, T, i % 2 ? C.leaf : C.lime));
      st.sheet(blob(3.6, 3.6, -8, s * 9, null, 10), y, 2, C.leaf).sheet(blob(2.6, 2.6, -14, s * 2, null, 10), y - 0.1, 2, C.leaf);
      st.disc(34, y - T * 5.3, s * 17, 1, 0.3, s * 0.5, 4, 1.4, C.pink);
    }
    eyes(st, 18.5, y + T * 1.7, 17, 8.5, { look: 0.12, up: 0.6 });
    blaster(st, C.cerise, C.pink);
  },
  sowa(st) {
    feet(st, C.marigold, 10, 9);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const w = petal(0, 44 - i * 4, 11, Math.PI - 0.5, 8, 20, 0.8);
      st.sheet(s > 0 ? w : mir(w), T * (2 + i), T, [C.violet, C.cerise, C.marigold, C.cerise, C.violet, C.cerise][i]);
    }
    const y1 = pile(st, T, [18, 21, 23, 24, 24, 23], i => [C.cerise, C.pink, C.cream, C.pink, C.cream, C.cerise][i]);
    const y = pile(st, y1, [24, 26, 27, 27, 26, 23, 17], i => (i % 3 === 2 ? '#c20f4b' : C.cerise), { sz: 1.08 });
    for (const s of [-1, 1]) [10, 8, 5.5, 3].forEach((r, i) => st.sheet(petal(-r, r * 1.2, r * 0.5, s * 1.0, 4 - i, s * (16 + i * 1.2), 1), y - T + i * T, T, i % 2 ? C.violet : C.cerise));
    eyes(st, 23, y - T * 2.8, 11, 8, { ring: C.marigold, look: 0.25 });
    st.sheet([[24, -5], [37, 0], [24, 5]], y - T * 5, T * 1.4, C.marigold);
    blaster(st, C.violet, C.marigold);
  },
  bobr(st) {
    feet(st, C.brown, 8, 12);
    const paddle = petal(12, 62, 17, Math.PI, 0, 0, 1.45, 12);
    const waffle = [];
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) waffle.push([[-30 - i * 9, s * 5 - 3], [-26 - i * 9, s * 5], [-30 - i * 9, s * 5 + 3], [-34 - i * 9, s * 5]]);
    st.sheet(paddle, T, T, C.cocoa).sheet(paddle, T * 2, T, C.brown, { holes: waffle });
    const y1 = pile(st, T, [19, 23, 25, 26, 25, 23], belt(C.marigold, [C.leaf, C.cream, C.leaf]));
    const y = pile(st, y1, [22, 25, 26, 26, 25, 21, 15], i => (i < 2 ? '#ffd98a' : C.marigold), { cx: 4, sz: 1.05 });
    pile(st, y1 + T * 0.6, [11, 12, 10], () => C.cream, { cx: 23, sz: 1.2 });
    st.sheet([[30, -5], [36, -5], [36, -0.4], [30, -0.4]], y1 - T * 0.9, T * 1.6, '#ffffff').sheet([[30, 0.4], [36, 0.4], [36, 5], [30, 5]], y1 - T * 0.9, T * 1.6, '#ffffff');
    st.disc(34, y1 + T * 3.1, 0, 1, 0.7, 0, 5, 3, C.ink);
    for (const s of [-1, 1]) { st.sheet(blob(7.5, 7.5, -2, s * 21, null, 16), y - T * 2, T, C.orange).sheet(blob(4.5, 4.5, -1, s * 21, null, 12), y - T, 2, C.pink); }
    eyes(st, 23, y - T * 2.2, 11.5, 6.2);
    blaster(st, C.orange, C.leaf);
  },
};

export const HEROES = [
  { key: 'kogut', name: 'Kogut Kuba', line: 'Pieje przed każdym strzałem', color: C.red, shot: st => st.sheet(petal(-16, 16, 6, 0, 0, 0, 1.5), 0, 3, C.cream).sheet(petal(-12, 10, 3, 0), 3, 2, C.red) },
  { key: 'jez', name: 'Jeżyna', line: 'Nie podchodź bez rękawiczek', color: C.violet, shot: st => st.sheet([[-14, -4], [18, 0], [-14, 4], [-9, 0]], 0, 4, C.pink) },
  { key: 'lis', name: 'Lis Ryży', line: 'Zawsze ma plan B i plan C', color: C.orange, shot: st => st.sheet(star(12, 4, 0.42), 0, 3, C.lemon).sheet(star(7, 4, 0.42), 3, 2, C.orange) },
  { key: 'zubr', name: 'Żubr Bronek', line: 'Spokojny. Do czasu', color: C.cobalt, shot: st => st.sheet(blob(11, 9, 0, 0, null, 14), 0, 4, C.cobalt).sheet(blob(6, 5, 0, 0, null, 12), 4, 3, C.sky) },
  { key: 'zaba', name: 'Żaba Rechotka', line: 'Skacze najwyżej w całym stawie', color: C.lime, shot: st => st.sheet(petal(-16, 11, 9, 0, 0, 0, 1.8), 0, 4, C.lime).sheet(blob(4, 4, 4, 0, null, 10), 4, 2, C.cream) },
  { key: 'sowa', name: 'Sowa Hukma', line: 'Widzi cię nawet w krzakach. Prawie', color: C.cerise, shot: st => st.sheet(scallop(11, 6, 0.3), 0, 3, C.cerise).sheet(blob(5, 5, 0, 0, null, 12), 3, 3, C.marigold) },
  { key: 'bobr', name: 'Bóbr Tamek', line: 'Buduje tamy i napięcie', color: C.marigold, shot: st => st.sheet([[-13, -6], [13, -6], [10, 6], [-10, 6]], 0, 4, C.marigold).sheet([[-9, -2], [9, -2], [7, 2], [-7, 2]], 4, 2, C.brown) },
];

const cache = {};
function heroGeometry(kind) {
  if (!cache[kind]) {
    const st = new Stack();
    build[HEROES[kind].key](st);
    cache[kind] = { geo: st.geometry(), tall: st.height };
  }
  return cache[kind];
}

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class HeroView {
  constructor(kind) {
    this.kind = kind;
    const { geo, tall } = heroGeometry(kind);
    this.u = {
      uLean: { value: new THREE.Vector2() }, uTwist: { value: 0 }, uSquash: { value: 1 }, uBoom: { value: 0 },
      uTall: { value: tall }, uFlash: { value: 0 }, uGhost: { value: 0 },
    };
    this.tall = tall;
    this.mesh = new THREE.Mesh(geo, paperMaterial('hero', this.u));
    this.mesh.customDepthMaterial = bendDepthMaterial(this.u);
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.reset(0, 0, 0);
  }

  reset(x, z, angle) {
    this.px = x; this.pz = z; this.head = angle; this.phase = Math.random() * 6;
    this.lx = this.lz = this.lvx = this.lvz = 0; this.tw = this.twv = 0; this.sq = 1; this.sqv = 0;
    this.vx = this.vz = 0; this.boom = -1; this.pop = 0;
    this.u.uBoom.value = 0; this.mesh.visible = true;
  }

  push(x, z) { this.lvx += x; this.lvz += z; }
  squash(v) { this.sqv += v; }

  // Sprężyny: stos papieru wychyla się, skręca i przygniata, a potem wraca do pionu.
  sync(x, z, angle, dt, t) {
    if (dt <= 0) return;
    const m = this.mesh;
    if (this.boom >= 0) {
      this.boom += dt / 1.15;
      this.u.uBoom.value = Math.min(1, this.boom); this.u.uFlash.value = Math.max(0, 0.7 - this.boom * 5);
      if (this.boom >= 1) m.visible = false;
      return;
    }
    const k = Math.min(1, dt * 16);
    this.vx += ((x - this.px) / dt - this.vx) * k; this.vz += ((z - this.pz) / dt - this.vz) * k;
    this.px = x; this.pz = z;
    const speed = Math.min(320, Math.hypot(this.vx, this.vz)), s = speed / 270;
    this.phase += dt * (2.2 + s * 11);
    const step = Math.sin(this.phase), hop = Math.abs(step) * 11 * s;

    const diff = wrap(angle - this.head);
    this.head += diff * Math.min(1, dt * 13);
    const h = Math.min(dt, 1 / 40);
    for (let i = 0, n = Math.ceil(dt / h - 0.001); i < n; i++) {
      const side = step * 6 * s, sp = speed || 1;
      const tx = this.vx * 0.055 - this.vz / sp * side, tz = this.vz * 0.055 + this.vx / sp * side;
      this.lvx += ((tx - this.lx) * 210 - this.lvx * 11) * h; this.lvz += ((tz - this.lz) * 210 - this.lvz * 11) * h;
      this.lx += this.lvx * h; this.lz += this.lvz * h;
      this.twv += ((diff * 0.55 - this.tw) * 230 - this.twv * 13) * h; this.tw += this.twv * h;
      const rest = 1 + (s > 0.1 ? (Math.abs(step) - 0.5) * 0.12 * s : Math.sin(t * 2.6 + this.phase) * 0.022);
      this.sqv += ((rest - this.sq) * 320 - this.sqv * 14) * h; this.sq += this.sqv * h;
    }
    this.sq = Math.max(0.45, Math.min(1.5, this.sq));
    const c = Math.cos(this.head), q = Math.sin(this.head);
    this.u.uLean.value.set(this.lx * c + this.lz * q, -this.lx * q + this.lz * c).clampLength(0, 42);
    this.u.uTwist.value = this.tw; this.u.uSquash.value = this.sq;
    m.position.set(x, hop, z);
    m.rotation.y = -this.head;
  }
}
