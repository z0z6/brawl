// Zwierzaki złożone z poziomych arkuszy papieru. Przód postaci to +x. Broń jest osobną siatką (props.js).
import * as THREE from 'three';
import { HERO } from './data.js';
import { gunGeometry } from './props.js';
import { C, TAU, blob, star, scallop, petal, move, Stack, paperMaterial, bendDepthMaterial, COMIC } from './paper.js';

const T = 4.4; // grubość arkusza
const mir = pts => pts.map(([x, z]) => [x, -z]).reverse();

// kadłub: stos krążków o zadanym profilu; c(i) zwraca kolor warstwy
function pile(st, y, radii, c, { cx = 0, sx = 1, sz = 1, fn = null, n = 30 } = {}) {
  if (COMIC && radii.length > 2) { st.loft(radii.map((r, i) => blob(r * sx, r * sz, typeof cx === 'function' ? cx(i) : cx, 0, fn && (a => fn(a, i)), n)), y, T, c); return y + radii.length * T; }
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
    // komiksowy bohater patrzy groźnie
    if (COMIC) st.sheet(move([[-r * 0.34, -r * 1.1], [r * 0.34, -r * 1.1], [r * 0.34, r * 1.1], [-r * 0.34, r * 1.1]], x + r * 0.2, s * z, s * 0.42), y + r * 0.86, 3.6, C.ink, { part: 19 });
  }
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
  },

  // ---------- nowe postacie ----------
  zajac(st) {
    const fur = '#cdb79b', dark = '#a48a6a';
    feet(st, C.cream, 10, 11); for (const s of [-1, 1]) st.sheet(petal(-22, 14, 9, s * 0.15, -6, s * 15, 1), T * 0.6, T * 1.6, dark);
    [9, 11, 10].forEach((r, i) => st.sheet(scallop(r, 9, 0.2, -25, 0), T * (1.5 + i), T, C.cream));
    let y = pile(st, T, [17, 20, 21, 20, 18], belt(fur, [C.cerise, C.cream, C.cerise]));
    y = pile(st, y, [18, 21, 22, 22, 20, 16], i => (i < 2 ? C.cream : fur), { cx: 5 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) st.sheet(petal(-4, 52 - i * 5, 9.5 - i * 1.8, Math.PI - s * (0.34 - i * 0.02), 4, s * 6, 1.1, 9), y - T * 0.6 + i * T * 0.9, T, i === 1 ? C.pink : i === 2 ? '#ffc2dd' : i ? dark : fur);
    st.disc(27, y - T * 3.8, 0, 1, 0.5, 0, 4, 3, C.cerise);
    for (const s of [-1, 1]) st.sheet([[25, s * 0.4], [31, s * 0.4], [31, s * 4], [25, s * 4]].map(p => p), y - T * 5.8, T * 1.3, '#ffffff');
    eyes(st, 21.5, y - T * 2, 10.5, 6.8);
  },
  krowa(st) {
    feet(st, C.ink, 13, 13); feet(st, C.ink, -13, 13);
    const spot = (x, z, r, y) => st.sheet(blob(r, r * 0.8, x, z, a => 1 + 0.2 * Math.sin(a * 3 + x), 18), y, 1.4, C.ink);
    pile(st, T, [23, 26, 28, 29, 28, 26, 22], i => (i === 3 ? '#f1e6d6' : C.cream), { cx: -5 });
    spot(-17, 9, 10, T * 8); spot(-8, -11, 8, T * 8);
    st.sheet(petal(20, 46, 3, Math.PI), T * 4, T * 0.8, C.cream).sheet(scallop(6, 6, 0.3, -48, 0), T * 3.6, T * 1.6, C.ink);
    const y = pile(st, T * 4, [16, 20, 22, 23, 22, 19, 14], () => C.cream, { cx: 13, sz: 1.02 });
    spot(12, 10, 9, y); pile(st, T * 4.2, [11, 12.5, 11], i => (i === 1 ? C.pink : '#ffa6cf'), { cx: 32, sz: 1.35 });
    for (const s of [-1, 1]) {
      st.disc(43, T * 6.2, s * 6, 1, 0.5, 0, 2.4, 1, C.cerise);
      st.sheet(petal(8, 34, 7, s * 1.75, 10, 0, 0.9), y - T * 2.4, T, C.ink).sheet(petal(12, 29, 3.6, s * 1.75, 10, 0, 0.9), y - T * 1.4, 2, C.pink);
      st.sheet(petal(0, 17, 4.4, s * 0.9, 11, s * 13, 0.7), y - T * 0.8, T * 1.3, C.marigold);
    }
    eyes(st, 32, y - T * 1.4, 11.5, 6);
    st.sheet(scallop(8, 7, 0.2, 40, 0), T * 2.2, T, C.lemon);
  },
  ges(st) {
    feet(st, C.orange, 7, 10);
    for (let k = -2; k <= 2; k++) st.sheet(petal(6, 40 - Math.abs(k) * 4, 7, Math.PI + k * 0.24, 0, 0, 1.4), T * 3.5, T, k % 2 ? '#e8dcc6' : C.cream);
    pile(st, T, [17, 21, 23, 24, 23, 20, 15], i => (i % 3 === 2 ? '#efe4d0' : C.cream), { cx: -3, sx: 1.12 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const w = petal(0, 42 - i * 5, 11 - i, Math.PI - 0.24, 10, 19, 0.8); st.sheet(s > 0 ? w : mir(w), T * (3 + i), T, [C.sky, C.cream, C.cobalt, C.cream][i]); }
    let y = pile(st, T * 6, [11, 10, 9.5, 9.5, 10], i => (i === 1 ? C.cerise : C.cream), { cx: i => 12 + i * 1.4 });
    y = pile(st, y, [14, 16, 16.5, 15.5, 12], () => C.cream, { cx: 20 });
    st.sheet(petal(-6, 26, 9, 0, 30, 0, 0.7), y - T * 4, T, C.orange).sheet(petal(-6, 22, 7, 0, 30, 0, 0.7), y - T * 3, T, C.marigold);
    eyes(st, 29, y - T * 1.6, 9.5, 5.6);
    [6, 7, 5].forEach((r, i) => st.sheet(blob(r * 1.5, 2.6, 16, 0, null, 12), y + i * 2.6, 2.6, i % 2 ? C.lemon : C.cerise));
  },
  kret(st) {
    const fur = '#4a4468', deep = '#342f4d';
    feet(st, C.pink, 6, 11);
    pile(st, T, [20, 24, 26, 27, 27, 26, 25, 23, 20, 15], i => (i % 2 ? deep : fur), { cx: -2, sx: 1.08 });
    const y = T * 11;
    pile(st, T * 4, [15, 17, 16, 12], () => fur, { cx: 17 }); pile(st, T * 5, [7, 7.5, 6], () => C.pink, { cx: 34 });
    st.disc(41, T * 6.6, 0, 1, 0.3, 0, 5.5, 3.5, C.cerise);
    for (const s of [-1, 1]) {
      st.sheet(blob(13, 10, 12, s * 27, null, 18), T * 2.2, T * 1.4, C.pink);
      for (let i = -1; i <= 1; i++) st.sheet(petal(8, 24, 3, i * 0.42 + s * 0.12, 11, s * 27, 0.6, 4), T * 2.6, T, C.cream);
      st.disc(24, T * 8.4, s * 9, 1, 0.8, s * 0.2, 7.4, 2, C.marigold); st.disc(25, T * 8.9, s * 9.2, 1, 0.8, s * 0.2, 5.4, 1.6, C.cream); st.disc(26, T * 9.3, s * 9.2, 1, 0.8, s * 0.2, 2.2, 1.6, C.ink);
    }
    // kask z latarką
    [17, 18, 14, 9].forEach((r, i) => st.sheet(blob(r, r, -1, 0, null, 24), y - T * 0.4 + i * T, T, i ? C.marigold : C.orange));
    st.disc(14, y + T * 1.4, 0, 1, 0.5, 0, 6, 4, C.lemon);
  },
  wilk(st) {
    const a1 = '#8496ae', a2 = '#66758c';
    feet(st, C.ink, 6, 11);
    [[12, a1], [15, a2], [16, a1], [12, a2]].forEach(([w, c], i) => { st.sheet(petal(8, 52, w, Math.PI + 0.5, 0, 0, 1.7, 12), T * (1.5 + i), T, c); });
    let y = pile(st, T, [18, 21, 23, 23, 22, 20], belt(a1, [C.red, C.cream, C.red]));
    y = pile(st, y, [22, 26, 28, 28, 26, 22, 15], i => (i < 2 ? C.cream : i % 2 ? a1 : a2), { cx: 3, fn: b => (1 + 0.36 * Math.pow(Math.max(0, Math.cos(b)), 7)) * (1 + 0.1 * Math.abs(Math.sin(b * 6)) * (Math.cos(b) < 0.3)), n: 48 });
    st.disc(41, y - T * 5, 0, 1, 0.45, 0, 5, 4, C.ink);
    for (const s of [-1, 1]) {
      [12, 10, 7.5, 4.5].forEach((r, i) => st.sheet([[-r * 0.6, -r], [r * 0.8, -r * 0.7], [r * 0.2, r]].map(([p, q]) => [p - 1, s * (17 + q * 0.7)]), y - T * 1.4 + i * T * 1.1, T * 1.1, i === 2 ? C.pink : i ? a2 : a1));
      st.sheet([[30, s * 6], [34, s * 4], [31, s * 9]], y - T * 6.6, T * 1.2, '#ffffff');
    }
    eyes(st, 27.5, y - T * 2.6, 11.5, 6.2, { up: 0.6, pupil: '#c47a00' });
    for (const s of [-1, 1]) st.sheet(move([[-9, -2], [9, -2], [9, 2], [-9, 2]], 27, s * 12, s * -1.1), y - T * 0.9, 2.4, a2);
  },
  dzik(st) {
    const a1 = '#8a5a3c', a2 = '#6b4029';
    feet(st, C.ink, 12, 13); feet(st, C.ink, -13, 13);
    pile(st, T, [23, 26, 28, 28, 27, 25, 21], i => (i % 2 ? a2 : a1), { cx: -6, fn: b => 1 + 0.08 * Math.abs(Math.sin(b * 11)), n: 66 });
    const y = pile(st, T * 3, [18, 21, 23, 23, 21, 17], i => (i < 2 ? a2 : a1), { cx: 14 });
    pile(st, T * 3.6, [10, 11.5, 11], () => '#d98f86', { cx: 33 });
    for (const s of [-1, 1]) {
      st.disc(43.5, T * 5.4, s * 4.4, 1, 0.3, 0, 2.3, 1, C.ink);
      st.sheet([[32, s * 10], [38, s * 13], [44, s * 12], [46, s * 7], [41, s * 10]], T * 4.4, T * 1.5, '#ffffff');
      [9, 7, 4].forEach((r, i) => st.sheet(petal(-r * 0.4, r * 1.7, r * 0.7, s * 1.9, 6, s * 13, 0.8), y - T + i * T, T, i === 1 ? C.pink : a2));
    }
    for (let i = 0; i < 7; i++) st.sheet([[-30 + i * 8, -5], [-20 + i * 8, 0], [-30 + i * 8, 5], [-36 + i * 8, 0]], (i < 3 ? T * 8 : y - T * 0.3) - (i === 0 ? T : 0), T * (1.6 - i * 0.05), i % 2 ? C.orange : C.ink);
    eyes(st, 31, y - T * 1.1, 11, 5.8, { up: 0.5 });
  },
  wiewiorka(st) {
    const a1 = '#e2622a', a2 = '#c04413';
    feet(st, C.cream, 8, 10);
    // ogon: rosnący stos falbanek zawinięty nad plecami
    for (let i = 0; i < 15; i++) { const k = i / 14, r = 13 + 12 * Math.sin(k * 2.7); st.sheet(scallop(r, 11, 0.16, -24 - 8 * Math.sin(k * 3) + (i > 10 ? (i - 10) * 3 : 0), 0), T * (0.6 + i * 1.05), T * 1.05, i % 3 === 2 ? C.cream : i % 2 ? a2 : a1); }
    let y = pile(st, T, [15, 18, 19.5, 19, 17], i => (i === 2 ? C.leaf : a1), { cx: 4 });
    pile(st, T * 1.6, [11, 12, 11], () => C.cream, { cx: 12 });
    y = pile(st, y, [18, 21, 22, 21, 18, 13], i => (i < 2 ? C.cream : a1), { cx: 7 });
    for (const s of [-1, 1]) [8, 6.5, 4, 2].forEach((r, i) => st.sheet(petal(-r, r * 1.5, r * 0.6, s * 1.35, 3 - i, s * (12 + i * 1.4), 1), y - T + i * T * 1.15, T * 1.15, i > 1 ? C.cocoa : i ? a2 : a1));
    st.disc(28.5, y - T * 3.8, 0, 1, 0.5, 0, 3.6, 3, C.cocoa);
    for (const s of [-1, 1]) st.sheet([[27, s * 0.4], [32, s * 0.4], [32, s * 3.6], [27, s * 3.6]], y - T * 5.7, T * 1.2, '#ffffff');
    eyes(st, 23, y - T * 2, 10, 6.6);
  },
  bocian(st) {
    feet(st, C.red, 6, 8); for (const s of [-1, 1]) st.sheet(blob(3, 3, 0, s * 8, null, 10), T, T * 2.4, C.red);
    for (let k = -2; k <= 2; k++) st.sheet(petal(8, 46 - Math.abs(k) * 4, 7, Math.PI + k * 0.2, 0, 0, 1.3), T * 4.6, T, C.ink);
    pile(st, T * 3, [15, 19, 21, 21, 19, 15], () => C.cream, { cx: -2, sx: 1.14 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const w = petal(0, 46 - i * 6, 11 - i, Math.PI - 0.2, 12, 17, 0.8); st.sheet(s > 0 ? w : mir(w), T * (4.4 + i), T, i < 2 ? C.ink : C.cream); }
    let y = pile(st, T * 8.4, [9.5, 8.5, 8, 8, 8.5], () => C.cream, { cx: i => 9 + i * 1.6 });
    y = pile(st, y, [13, 15, 15.5, 14.5, 11], () => C.cream, { cx: 18 });
    st.sheet([[26, -5.5], [66, 0], [26, 5.5]], y - T * 3.8, T, C.red).sheet([[26, -4.5], [62, 0], [26, 4.5]], y - T * 2.8, T * 0.8, C.orange);
    eyes(st, 26.5, y - T * 1.5, 9, 5.2, { ring: C.ink });
    [8, 7, 5].forEach((r, i) => st.sheet(petal(-r, r * 1.6, r * 0.4, Math.PI, 14, 0, 1), y + i * 2.6, 2.6, i % 2 ? C.cobalt : C.sky));
  },
  zolw(st) {
    const sk = '#7fc86a';
    for (const [x, z] of [[17, 20], [-15, 20]]) for (const s of [-1, 1]) st.sheet(blob(11, 8, x, s * z, null, 16), 0, T * 1.8, sk);
    st.sheet(petal(20, 40, 5, Math.PI), T, T, sk);
    const y = pile(st, T, [29, 32, 33, 32, 30, 27, 23, 18, 12], i => (i === 0 ? C.cream : i === 1 ? C.marigold : i % 2 ? '#157a3a' : C.leaf), { cx: -4 });
    // tarczki pancerza
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; st.sheet(blob(6.6, 6.6, -4 + Math.cos(a) * 20, Math.sin(a) * 20, null, 6), T * 7, 2.2, C.lime); }
    st.sheet(blob(9, 9, -4, 0, null, 6), y, 2.6, C.lemon).sheet(blob(5, 5, -4, 0, null, 6), y + 2.6, 2, C.cerise);
    const h = pile(st, T * 2.4, [11, 14, 15.5, 15.5, 14, 10], () => sk, { cx: 34 });
    for (const s of [-1, 1]) st.disc(48.5, T * 4.6, s * 3, 1, 0.3, 0, 1.4, 1, C.ink);
    eyes(st, 42, h - T * 1.8, 9, 5.8);
    st.sheet([[24, -13], [30, -15], [30, 15], [24, 13]], h - T * 5, T * 1.3, C.cerise);
  },
  baran(st) {
    const wool = '#fbf1dc', w2 = '#e6d5b2';
    feet(st, C.cocoa, 11, 12); feet(st, C.cocoa, -13, 12);
    [23, 27, 29, 30, 29, 26, 20].forEach((r, i) => st.sheet(scallop(r, 12, 0.16, -6, 0).map(([x, z]) => { const q = (i % 2) * 0.13; return [x * Math.cos(q) - z * Math.sin(q), x * Math.sin(q) + z * Math.cos(q)]; }), T * (1 + i), T, i % 2 ? w2 : wool));
    const y = pile(st, T * 4, [14, 17, 19, 19.5, 18, 14], i => (i === 0 ? '#3d2c28' : '#57403a'), { cx: 19, sx: 1.12 });
    [15, 17, 14, 9].forEach((r, i) => st.sheet(scallop(r, 8, 0.2, 11, 0), y - T * 0.8 + i * T, T, i % 2 ? w2 : wool));
    // zakręcone rogi
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = -0.5 + i * 0.62, r = 13 - i * 0.7; st.sheet(blob(6.6 - i * 0.5, 6.6 - i * 0.5, 12 - Math.sin(a) * r * 0.9, s * (24 + i * 0.7), null, 12), y - T * 1.2 + Math.cos(a) * r - 6, T * 1.1, i % 2 ? C.marigold : '#d9942a'); }
    eyes(st, 33.5, y - T * 1.9, 9.5, 5.6);
    for (const s of [-1, 1]) st.disc(39, y - T * 4.2, s * 3, 1, 0.4, 0, 1.6, 1, C.pink);
  },
  borsuk(st) {
    const g1 = '#7b8494', g2 = '#565e6e';
    feet(st, C.ink, 9, 12); feet(st, C.ink, -12, 12);
    st.sheet(petal(16, 42, 8, Math.PI, 0, 0, 1.4), T * 2, T * 1.4, g1);
    pile(st, T, [22, 26, 28, 28, 27, 24, 19], i => (i % 2 ? g2 : g1), { cx: -5, fn: b => 1 + 0.05 * Math.abs(Math.sin(b * 12)), n: 60 });
    const face = b => 1 + 0.3 * Math.pow(Math.max(0, Math.cos(b)), 6);
    const y = pile(st, T * 4, [17, 21, 23, 23.5, 22, 18, 13], () => C.cream, { cx: 10, fn: face });
    // dwa czarne pasy biegną przez oczy
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) st.sheet([[34 - i * 4.6, s * 5], [30 - i * 5, s * (13 - i)], [-8 + i, s * (13 - i * 0.6)], [-9 + i, s * 5]], y - T * (3 - i), T * 1.05, C.ink);
    st.disc(39.5, y - T * 5, 0, 1, 0.5, 0, 5, 4, C.ink);
    for (const s of [-1, 1]) st.sheet(blob(6.5, 6.5, -3, s * 18, null, 14), y - T * 1.8, T, C.ink).sheet(blob(3.8, 3.8, -2, s * 18, null, 12), y - T * 0.8, 2, C.cream);
    eyes(st, 27.5, y - T * 2.4, 9.5, 5.6);
    st.sheet([[0, -24], [7, -22], [7, 22], [0, 24]], T * 4.2, T, C.marigold);
  },
  gacek(st) {
    const v = '#6a35c0', v2 = '#4a2090';
    feet(st, C.ink, 5, 8);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const k = 1 - i * 0.14, w = [[8, 10], [16, 34], [6, 62], [-4, 54], [-12, 58], [-16, 44], [-26, 42], [-22, 26], [-14, 12]].map(([x, z]) => [x * k, 8 + (z - 8) * k]);
      st.sheet(s > 0 ? w : mir(w), T * (4 + i * 0.9), T * 0.9, [v2, v, C.cerise, v][i]);
    }
    let y = pile(st, T, [14, 17, 19, 19, 18, 16], i => (i === 3 ? C.pink : v));
    y = pile(st, y, [18, 21, 22, 21.5, 19, 14], i => (i % 3 === 2 ? v2 : v), { cx: 4 });
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) st.sheet(petal(-6, 22 - i * 3, 9 - i * 1.4, s * 2.2, 2, s * 9, 0.9), y - T + i * T * 1.1, T * 1.1, i === 1 || i === 3 ? C.pink : v2);
    st.disc(26, y - T * 3.4, 0, 1, 0.6, 0, 4, 2.4, C.pink);
    for (const s of [-1, 1]) st.sheet([[23, s * 3], [28, s * 4], [24, s * 7]], y - T * 5.7, T * 1.2, '#ffffff');
    eyes(st, 20.5, y - T * 2, 10, 7, { pupil: C.cerise });
  },
  rak(st) {
    const r1 = '#ff5a3c', r2 = '#d93320';
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) st.sheet(petal(12, 40, 4, s * (1.25 + i * 0.36), 0, 0, 1.1), T * 0.4, T, i % 2 ? r2 : C.orange);
    // odwłok w plastrach
    for (let i = 0; i < 4; i++) st.sheet(blob(11, 17 - i * 2.6, -20 - i * 8, 0, null, 20), T * (2.6 - i * 0.4), T * 1.6, i % 2 ? r2 : r1);
    for (let k = -1; k <= 1; k++) st.sheet(petal(0, 20, 8, Math.PI + k * 0.6, -46, 0, 1.3), T * 1.2, T, C.orange);
    const y = pile(st, T, [22, 26, 28, 28, 26, 23, 17], i => (i === 0 ? C.cream : i % 2 ? r2 : r1), { sx: 1.05 });
    for (const s of [-1, 1]) {
      st.sheet(petal(0, 30, 7, s * 0.72, 12, s * 16, 0.9), T * 2.6, T * 1.4, r2);
      [0, 1, 2, 3].forEach(i => {
        const k = 1 - i * 0.13, cl = [[-12, -7], [2, -14], [18, -12], [27, -4], [13, -4], [9, 0], [13, 4], [26, 5], [16, 13], [0, 13], [-12, 7]].map(([a, b]) => [a * k, b * k]);
        st.sheet(move(s > 0 ? cl : mir(cl), 38, s * 32, s * -0.25), T * (3 + i), T, [r2, r1, C.orange, r1][i]);
      });
      st.sheet(blob(3.6, 3.6, 17, s * 9, null, 10), y - T * 1.4, T * 2.6, r2);
      st.sheet(petal(0, 44, 1.6, s * 0.34, 20, s * 5, 1, 8), y - T * 2.6, 2, C.cream);
    }
    eyes(st, 18, y + T * 1.9, 9, 7, { look: 0.1, up: 0.5 });
  },
  rys(st) {
    const a1 = '#e0a55a', a2 = '#b97b35';
    feet(st, C.cream, 8, 12);
    st.sheet(petal(14, 34, 6, Math.PI), T * 3, T * 1.6, a1).sheet(blob(6, 6, -33, 0, null, 12), T * 2.8, T * 2, C.ink);
    let y = pile(st, T, [18, 21, 23, 23, 21, 19], belt(a1, [C.violet, C.cream, C.violet]));
    [[-14, 10], [-10, -13], [-18, -2]].forEach(([x, z]) => st.sheet(blob(3.6, 3, x, z, null, 10), y - 0.6, 1.6, C.cocoa));
    y = pile(st, y, [21, 25, 27, 27, 25, 21, 14], i => (i < 2 ? C.cream : a1), { cx: 3, fn: b => 1 + 0.16 * Math.pow(Math.abs(Math.sin(b)), 14), n: 48 });
    for (const s of [-1, 1]) {
      // bokobrody i pędzelki na uszach
      for (let i = 0; i < 3; i++) st.sheet(petal(6, 25 - i * 5, 8 - i * 2, s * 1.35, 4, s * 13, 1.1), y - T * (5.6 - i), T, [C.cream, C.ink, C.cream][i]);
      [10, 8, 5.5, 3.4, 1.8].forEach((r, i) => st.sheet([[-r * 0.6, -r], [r * 0.8, -r * 0.7], [0, r]].map(([p, q]) => [p, s * (16 + q * 0.6)]), y - T * 1.4 + i * T * 1.15, T * 1.15, i > 2 ? C.ink : i === 1 ? C.pink : a2));
    }
    [[6, 0], [-3, 7], [-3, -7]].forEach(([x, z]) => st.sheet(blob(4.4, 1.8, x, z, null, 10), y, 1.4, C.cocoa));
    st.disc(31.5, y - T * 4.2, 0, 1, 0.5, 0, 3.8, 3, C.cerise);
    eyes(st, 26, y - T * 2.4, 11.5, 6.8, { pupil: '#157a3a' });
  },
  mis(st) {
    const a1 = '#a5602c', a2 = '#86491c';
    feet(st, a2, 8, 14);
    let y = pile(st, T, [23, 27, 30, 31, 31, 29, 26], i => (i === 3 ? C.red : i === 4 ? C.cream : i === 5 ? C.red : i % 2 ? a2 : a1));
    pile(st, T * 1.4, [14, 15], () => '#e0b070', { cx: 19 });
    y = pile(st, y, [24, 28, 30, 30, 28, 24, 17], i => (i % 3 === 2 ? a2 : a1), { cx: 3 });
    pile(st, y - T * 6, [12, 13.5, 12], () => '#f0c98c', { cx: 26, sz: 1.15 });
    st.disc(38, y - T * 3.6, 0, 1, 0.6, 0, 5.6, 3.6, C.ink);
    for (const s of [-1, 1]) [10, 11, 10, 7].forEach((r, i) => st.sheet(blob(r, r, -4, s * 22, null, 18), y - T * 2 + i * T, T, i === 3 ? '#f0c98c' : i % 2 ? a2 : a1));
    eyes(st, 28.5, y - T * 2, 12.5, 6);
    // szlafmyca, bo ktoś go obudził
    [19, 18, 15, 11].forEach((r, i) => st.sheet(blob(r, r, -4 - i * 2, 0, null, 24), y + i * T, T, i % 2 ? C.cream : C.cobalt));
    st.sheet(petal(0, 30, 7, Math.PI - 0.5, -12, 0, 0.7), y + T * 3.4, T, C.cobalt).sheet(scallop(6, 7, 0.2, -36, 14), y + T * 3.2, T * 1.7, C.lemon);
  },
  los(st) {
    const a1 = '#7a563c', a2 = '#5c3f2a';
    feet(st, C.ink, 13, 13); feet(st, C.ink, -14, 13);
    pile(st, T * 1.2, [23, 27, 29, 29, 28, 25, 20], i => (i === 2 ? C.cerise : i === 3 ? C.cream : i === 4 ? C.cerise : i % 2 ? a2 : a1), { cx: -7 });
    const y = pile(st, T * 5, [15, 18, 20, 20.5, 19, 16, 12], i => (i % 2 ? a2 : a1), { cx: 13 });
    pile(st, T * 4.6, [13, 15, 15, 12], i => (i === 3 ? a1 : '#a07a5a'), { cx: 33, sx: 1.1 });
    for (const s of [-1, 1]) {
      st.disc(47, T * 7, s * 5, 1, 0.4, 0, 2.6, 1, C.ink);
      // łopaty poroża, trzy warstwy
      const ant = [[2, 8], [-2, 22], [8, 26], [22, 20], [18, 30], [32, 34], [20, 40], [28, 52], [12, 50], [10, 62], [0, 52], [-10, 60], [-12, 46], [-20, 44], [-12, 30], [-8, 10]];
      [[1, C.cream], [0.92, C.marigold], [0.8, C.cream]].forEach(([k, c], i) => { const w = ant.map(([x, z]) => [x * k + 6, 8 + (z - 8) * k]); st.sheet(s > 0 ? w : mir(w), y - T * 0.6 + i * T, T, c); });
      st.sheet(petal(6, 26, 6, s * 2.0, 8, 0, 0.9), y - T * 2.6, T, a2);
    }
    eyes(st, 29, y - T * 1.7, 10.5, 5.8);
    st.sheet(petal(-4, 14, 6, Math.PI, 24, 0, 1), T * 3, T * 1.6, a2);
  },
  smok(st) {
    const a1 = '#18b28b', a2 = '#0d7f66';
    feet(st, C.marigold, 9, 13);
    // ogon z grotem
    for (let i = 0; i < 6; i++) st.sheet(blob(10 - i, 10 - i, -20 - i * 7, Math.sin(i * 0.7) * 7, null, 14), T * (2.2 - i * 0.16), T * 1.3, i % 2 ? a2 : a1);
    st.sheet(move([[-16, 0], [2, -11], [-3, 0], [2, 11]], -62, -4, 0.2), T * 1.2, T * 1.3, C.orange);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const k = 1 - i * 0.16, w = [[4, 14], [10, 44], [-8, 60], [-14, 46], [-24, 50], [-26, 34], [-36, 32], [-22, 12]].map(([x, z]) => [x * k, 12 + (z - 12) * k]);
      st.sheet(s > 0 ? w : mir(w), T * (6.4 + i), T, [C.orange, C.marigold, C.red][i]);
    }
    let y = pile(st, T, [20, 23, 25, 25, 24, 21], i => (i % 2 ? a2 : a1));
    pile(st, T * 1.2, [13, 15, 15, 13], i => (i % 2 ? C.lemon : C.cream), { cx: 13 });
    const face = b => 1 + 0.42 * Math.pow(Math.max(0, Math.cos(b)), 5);
    y = pile(st, y, [20, 23, 24.5, 24.5, 23, 19, 13], i => (i === 1 ? C.lemon : i % 2 ? a2 : a1), { cx: 2, fn: face });
    for (const s of [-1, 1]) {
      st.disc(36, y - T * 4, s * 5, 1, 0.9, 0, 2.8, 2, C.ink);
      for (let i = 0; i < 5; i++) st.sheet(blob(5.4 - i, 5.4 - i, -6 - i * 3.4, s * (12 + i * 1.6), null, 10), y - T * 0.6 + i * T, T, i % 2 ? C.marigold : C.cream);
      st.sheet([[30, s * 7], [34, s * 6], [31, s * 10]], y - T * 6.4, T * 1.2, '#ffffff');
    }
    for (let i = 0; i < 4; i++) st.sheet([[10 - i * 8, -3.4], [15 - i * 8, 0], [10 - i * 8, 3.4], [3 - i * 8, 0]], y - (i > 1 ? T * (i - 1) : 0), T * 1.7, C.orange);
    eyes(st, 25.5, y - T * 2.2, 10.5, 6.8, { pupil: C.red });
  },
};

const cache = {};
function heroGeometry(key) {
  if (!cache[key]) {
    const st = new Stack();
    st.auto = COMIC; build[key](st);
    const geo = st.geometry();
    cache[key] = { geo, tall: st.height };
  }
  return cache[key];
}

let serial = 0;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class HeroView {
  constructor(key, weapon = 'tuba') {
    this.key = HERO[key] ? key : 'kogut';
    this.color = HERO[this.key].color;
    const { geo, tall } = heroGeometry(this.key);
    this.u = {
      uLean: { value: new THREE.Vector2() }, uTwist: { value: 0 }, uSquash: { value: 1 }, uBoom: { value: 0 },
      uObj: { value: 2 + (serial++ % 6) }, uTall: { value: tall }, uFlash: { value: 0 }, uGhost: { value: 0 }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) },
    };
    this.tall = tall;
    this.mesh = new THREE.Mesh(geo, paperMaterial('hero', this.u));
    this.mesh.customDepthMaterial = bendDepthMaterial(this.u);
    this.gun = new THREE.Mesh(gunGeometry(weapon), this.mesh.material);
    this.gun.customDepthMaterial = this.mesh.customDepthMaterial;
    this.weapon = weapon;
    this.mesh.add(this.gun);
    for (const m of [this.mesh, this.gun]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
    this.reset(0, 0, 0);
  }
  setWeapon(w) { if (w !== this.weapon) { this.weapon = w; this.gun.geometry = gunGeometry(w); this.squash(2); } }
  dispose() { this.mesh.material.dispose(); this.mesh.customDepthMaterial.dispose(); }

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
