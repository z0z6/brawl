// Świat w stylu komiksu: miejski plac zamiast papierowej łąki. Zastępuje części world.js i menu.
import * as THREE from 'three';
import { WORLD } from './game.js';
import { C, TAU, blob, star, petal, scallop, roundRect, move, Stack } from './paper.js';

const MID = WORLD / 2, INK = '#120c1c';
const rand = seed => () => { seed = Math.imul(seed ^ seed >>> 15, 1 | seed) + 0x6D2B79F5 | 0; return ((seed ^ seed >>> 14) >>> 0) / 4294967296; };
const box = (l, t, r, b) => [[l, t], [r, t], [r, b], [l, b]];
const F = { flat: true };

export function comicFloor() {
  const st = new Stack(), r = rand(12), g = '#58c6cf', lo = '#3fabb8', hi = '#86dde0';
  st.obj = 1;
  st.sheet(box(-900, -900, WORLD + 900, WORLD + 900), -2, 2, g, F);
  const put = (pts, y, c) => st.sheet(pts, y, 0.4, c, F);
  // płyty placu
  for (let i = 0; i <= 12; i++) { const q = i * 150; put(box(q - 1.6, 0, q + 1.6, WORLD), 0, lo); put(box(0, q - 1.6, WORLD, q + 1.6), 0.1, lo); }
  for (let i = 0; i < 26; i++) { const x = Math.floor(r() * 12) * 150, z = Math.floor(r() * 12) * 150; put(box(x + 2, z + 2, x + 148, z + 148), 0.3, r() < 0.5 ? hi : '#4ab9c4'); }
  // raster drukarski: kropki maleją ku środkowi
  for (const [cx, cz, a0] of [[0, 0, 0], [WORLD, 0, 1], [WORLD, WORLD, 2], [0, WORLD, 3]]) for (let k = 0; k < 13; k++) for (let j = 0; j < 13; j++) {
    const u = k * 40 + (j % 2) * 20 + 20, v = j * 36 + 20, d = Math.hypot(u, v), s = 17 * (1 - d / 560);
    if (s > 2) put(blob(s, s, cx + (a0 % 3 ? -u : u), cz + (a0 > 1 ? -v : v), null, 12), 0.8, lo);
  }
  // przejścia dla pieszych
  for (const a of [0, 1, 2, 3]) for (let i = -4; i <= 4; i++) {
    const p = move(box(-60, i * 36 - 11, 60, i * 36 + 11), MID + Math.cos(a * Math.PI / 2) * 660, MID + Math.sin(a * Math.PI / 2) * 660, a * Math.PI / 2);
    put(p, 1.2, '#f7fbff');
  }
  // wielkie „BUM” na środku areny
  const jag = (R, k, n = 17) => star(R, n, 0.72, MID, MID, 0.1).map(([x, z], i) => [MID + (x - MID) * (1 + 0.1 * Math.sin(i * 2.7)) + k, MID + (z - MID) * (1 + 0.1 * Math.cos(i * 1.9)) + k]);
  put(jag(262, 0), 1.6, lo); put(jag(252, 0), 2, '#a6ecea');
  for (let i = 0; i < 260; i++) { const a = i * 2.4, d = 11.5 * Math.sqrt(i), s = 7.5 * (d / 190); if (s > 1 && d < 186) put(blob(s, s, MID + Math.cos(a) * d, MID + Math.sin(a) * d, null, 10), 2.4, '#74d6da'); }
  put(jag(104, 0, 12), 3.2, '#23707c'); put(jag(96, 0, 12), 3.6, '#ffd21f'); put(jag(56, 0, 12), 4, '#ff7a1a'); put(blob(22, 22, MID, MID), 4.4, '#ffffff');
  // pęknięcia i kałuże farby
  for (let i = 0; i < 24; i++) {
    const x = r() * WORLD, z = r() * WORLD; if (Math.hypot(x - MID, z - MID) < 300) continue;
    if (i % 3) { let a = r() * TAU, px = x, pz = z; for (let k = 0; k < 4; k++) { const nx = px + Math.cos(a) * 26, nz = pz + Math.sin(a) * 26; put(move(box(-14, -1.6 + k * 0.3, 14, 1.6 - k * 0.3), (px + nx) / 2, (pz + nz) / 2, a), 1.5, '#23707c'); px = nx; pz = nz; a += r() * 1.6 - 0.8; } }
    else { const c = ['#ff8ec4', '#ffd21f', '#ffffff'][Math.floor(r() * 3)]; put(blob(24, 20, x, z, a => 1 + 0.24 * Math.sin(a * 5 + i), 34), 1.4, c); for (let k = 0; k < 4; k++) put(blob(4, 4, x + 34 * Math.cos(k * 1.9 + i), z + 30 * Math.sin(k * 1.9 + i), null, 10), 1.4, c); }
  }
  return st;
}

export function comicWall(w, i) {
  const st = new Stack(), W = w.r - w.l, D = w.b - w.t, cx = (w.l + w.r) / 2, cz = (w.t + w.b) / 2, kind = i % 3, wide = W > D;
  st.obj = 14 + i % 5;
  const R = (g, y, h, c, o) => st.sheet(box(w.l + g, w.t + g, w.r - g, w.b - g), y, h, c, o);
  if (kind === 0) {
    // ceglany dach: rzędy cegieł, gzyms i coś na górze
    const c = ['#e8492f', '#c93f6d', '#e0752a'][i % 9 / 3 | 0];
    for (let k = 0; k < 4; k++) { R(k % 2 ? 1.6 : 0, k * 9, 7.6, c); R(2.4, k * 9 + 7.6, 1.4, INK); }
    for (let k = 0; k < 4; k++) for (let x = w.l + 14 + (k % 2) * 13; x < w.r - 8; x += 27) st.sheet(box(x, w.b - 1.4, x + 1.6, w.b + 0.6), k * 9, 7.6, INK, { part: 9 });
    st.sheet(box(w.l - 3, w.t - 3, w.r + 3, w.b + 3), 36, 6, '#ffe3c2', { holes: [box(w.l + 10, w.t + 10, w.r - 10, w.b - 10)] });
    R(9, 34, 4, '#ff9d7d');
    const n = Math.max(1, Math.round(Math.max(W, D) / 105));
    for (let q = 0; q < n; q++) {
      const x = wide ? w.l + W * (q + 0.5) / n : cx, z = wide ? cz : w.t + D * (q + 0.5) / n;
      if ((i + q) % 2) { st.sheet(box(x - 17, z - 14, x + 17, z + 14), 38, 11, '#dfe7f2'); st.sheet(blob(10, 10, x, z, null, 18), 49, 1.4, INK, { part: 9 }); for (let k = 0; k < 4; k++) st.sheet(petal(1, 9, 4, k * TAU / 4 + 0.4, x, z), 50.4, 1.4, '#ffd21f'); }
      else { st.loft([12, 13, 13, 13].map(s => blob(s, s, x, z, null, 20)), 38, 5, () => '#5cc4ff'); }
    }
  } else if (kind === 1) {
    // drewniane skrzynie
    const nx = Math.max(1, Math.round(W / 82)), nz = Math.max(1, Math.round(D / 82));
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const l = w.l + W * a / nx + 1, r = w.l + W * (a + 1) / nx - 1, t = w.t + D * b / nz + 1, d = w.t + D * (b + 1) / nz - 1, H = 34 + ((a + b + i) % 2) * 7;
      const p = 9 + (a + b) % 2;
      st.sheet(box(l + 2, t + 2, r - 2, d - 2), 0, H - 2, '#f2a93b', { part: p });
      for (const y of [0, H - 7]) st.sheet(box(l, t, r, d), y, 7, '#ffd06a', { part: p + 2 });
      st.sheet(box(l + 9, t + 9, r - 9, d - 9), H - 3, 3.6, '#f2a93b', { part: p });
      const L = Math.hypot(r - l - 16, d - t - 16) / 2, an = Math.atan2(d - t - 16, r - l - 16);
      for (const s of [-1, 1]) st.sheet(move(box(-L, -4.4, L, 4.4), (l + r) / 2, (t + d) / 2, an * s), H + (s > 0 ? 1 : 0), 2.4, '#ffd06a', { part: p + 2 + (s > 0 ? 2 : 0) });
      for (const [x, z] of [[l + 5, t + 5], [r - 5, t + 5], [r - 5, d - 5], [l + 5, d - 5]]) st.sheet(blob(2, 2, x, z, null, 8), H, 1.4, INK, { part: 14 });
    }
  } else {
    // kontener z żebrami i pasem ostrzegawczym
    const c = ['#7a35d6', '#2b59f5', '#1ea64b'][(i / 3 | 0) % 3], rib = [], s = 11;
    for (let x = w.l; x < w.r - 4; x += s) rib.push([x, w.t + (rib.length % 2 ? 3 : 0)]);
    rib.push([w.r, w.t]); for (let z = w.t + s; z < w.b - 4; z += s) rib.push([w.r - (rib.length % 2 ? 3 : 0), z]);
    rib.push([w.r, w.b]); for (let x = w.r - s; x > w.l + 4; x -= s) rib.push([x, w.b - (rib.length % 2 ? 3 : 0)]);
    rib.push([w.l, w.b]); for (let z = w.b - s; z > w.t + 4; z -= s) rib.push([w.l + (rib.length % 2 ? 3 : 0), z]);
    st.sheet(rib, 4, 32, c); R(-1, 0, 5, INK); R(-1.5, 35, 5, '#ffd21f');
    for (let q = 0, L = wide ? W : D; q < Math.floor(L / 20); q++) { const v = 10 + q * 20; st.sheet(wide ? [[w.l + v, w.b - 9], [w.l + v + 9, w.b - 9], [w.l + v + 3, w.b + 1.8], [w.l + v - 6, w.b + 1.8]] : [[w.l - 1.8, w.t + v], [w.l + 9, w.t + v + 6], [w.l + 9, w.t + v + 15], [w.l - 1.8, w.t + v + 9]], 35, 5.3, INK, { part: 14 }); }
    R(11, 40, 1.6, c);
    for (let q = 1; q < Math.floor((wide ? W : D) / 22); q++) st.sheet(wide ? box(w.l + q * 22 - 2, w.t + 15, w.l + q * 22 + 2, w.b - 15) : box(w.l + 15, w.t + q * 22 - 2, w.r - 15, w.t + q * 22 + 2), 41.6, 2.4, INK, { part: 14 });
    const m = Math.min(W, D) * 0.27; st.sheet(star(m * 1.25, 9, 0.66, cx, cz), 44, 1.6, INK, { part: 15 }).sheet(star(m, 9, 0.66, cx, cz), 45.6, 1.6, '#ffffff').sheet(blob(m * 0.42, m * 0.42, cx, cz, null, 16), 47.2, 1.4, '#ff3b2f');
  }
  return st;
}

export function comicCity() {
  const st = new Stack(), r = rand(31), e = 1000;
  st.obj = 9;
  st.sheet(box(-e, -e, WORLD + e, WORLD + e), 0, 9, '#ffe9b5', { holes: [box(-4, -4, WORLD + 4, WORLD + 4)] });
  st.sheet(box(-e, -e, WORLD + e, WORLD + e), 9, 1, '#2c2f7a', { holes: [box(-62, -62, WORLD + 62, WORLD + 62)] });
  const cols = ['#ff5a4a', '#3f7bff', '#ff9d2e', '#9a4be0', '#ff6fae', '#23b2a0', '#f4d03a'];
  const house = (x, z, w, d, h, side, k) => {
    const c = cols[k % 7], p = 2 + k % 6; st.obj = 20 + k % 8;
    st.sheet(box(x, z, x + w, z + d), 10, h, c, { part: p }).sheet(box(x - 4, z - 4, x + w + 4, z + d + 4), 10 + h, 7, '#fff3d6', { part: p + 7 });
    st.sheet(box(x + 8, z + 8, x + w - 8, z + d - 8), 17 + h, 1, c, { part: p });
    if (k % 3 === 0) st.loft([15, 16, 16, 16, 12].map(s => blob(s, s, x + w * 0.65, z + d * 0.4, null, 16)), 18 + h, 9, () => '#c9793f');
    else st.sheet(box(x + w * 0.2, z + d * 0.3, x + w * 0.45, z + d * 0.62), 18 + h, 16, '#dfe7f2');
    const lit = () => (r() < 0.6 ? '#fff2a0' : '#2c2f7a'), len = side === 'n' ? w : d;
    for (let y = 26; y < h - 14; y += 40) for (let q = 14; q < len - 24; q += 34) {
      const o = side === 'n' ? box(x + q, z + d - 1, x + q + 18, z + d + 2) : side === 'w' ? box(x + w - 1, z + q, x + w + 2, z + q + 18) : box(x - 2, z + q, x + 1, z + q + 18);
      st.sheet(o, 10 + y, 22, lit(), { part: p + 14 });
    }
  };
  let k = 0;
  for (let q = -330; q < WORLD + 300;) { const w = 120 + r() * 90; house(q, -270 - r() * 40, w - 8, 190, 110 + r() * 130, 'n', k++); q += w; }
  for (let q = -80; q < WORLD + 150;) { const w = 130 + r() * 90; house(-300, q, 215, w - 8, 80 + r() * 90, 'w', k++); house(WORLD + 85, q, 215, w - 8, 80 + r() * 90, 'e', k++); q += w; }
  // od strony kamery tylko niskie rzeczy: ławki, kosze i latarnie
  for (let q = 0; q < 12; q++) { st.obj = 20 + q % 8; const x = 80 + q * 150; st.sheet(box(x, WORLD + 20, x + 62, WORLD + 40), 9, 12, cols[q % 7]).sheet(box(x, WORLD + 38, x + 62, WORLD + 46), 9, 24, '#fff3d6'); }
  return st;
}

export const comicTuft = k => {
  const st = new Stack(), a = ['#2fb344', '#22a03c', '#2fb344'][k], b = ['#8fdc3a', '#63cc3f', '#a5e346'][k];
  st.obj = 12;
  st.loft([25, 33, 36, 35, 30, 21].map((r, i) => blob(r, r, 0, 0, q => 1 + 0.13 * Math.abs(Math.cos(q * 2.5 + i * 0.1)), 30)), 0, 7.6, i => (i < 3 ? a : b), { part: k });
  for (let i = 0; i < 5; i++) st.sheet(petal(-6, 6, 3, i * 1.3, Math.cos(i * 1.256) * 15, Math.sin(i * 1.256) * 15), 48.5 - (i % 2), 1.2, '#1c7f34', { part: k });
  if (k === 2) for (let i = 0; i < 3; i++) { const x = Math.cos(i * 2.1 + 0.4) * 17, z = Math.sin(i * 2.1 + 0.4) * 17; st.sheet(scallop(9, 5, 0.3, x, z), 47, 3, '#ffffff', { part: 8 }).sheet(blob(3.4, 3.4, x, z, null, 10), 50, 2, '#ff3b2f', { part: 9 }); }
  return st;
};

// tło menu: promienie, kleks wybuchu i dach
export function comicStage() {
  const rays = new Stack(), boom = new Stack(), inner = new Stack(), ped = new Stack();
  rays.obj = 1; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, b = (i + 0.5) / 18 * TAU; rays.sheet([[0, 0], [Math.cos(a) * 1200, Math.sin(a) * 1200], [Math.cos(b) * 1200, Math.sin(b) * 1200]], 0, 4, '#ff9d00', F); }
  for (let k = 5; k < 17; k++) for (let i = 0; i < 40; i++) { const a = (i + (k % 2) / 2) / 40 * TAU, R = 170 + k * 34, s = (k - 4) * 1.05; rays.sheet(blob(s, s, Math.cos(a) * R, Math.sin(a) * R, null, 10), 5, 1, '#ff5a1f', F); }
  boom.obj = 3; const jag = (R, n, k, d) => star(R, n, k, 0, 0, d).map(([x, z], i) => [x * (1 + 0.13 * Math.sin(i * 2.3)), z * (1 + 0.13 * Math.cos(i * 3.1))]);
  boom.sheet(jag(262, 15, 0.74, 0), 0, 6, '#ff3b2f'); inner.obj = 4; inner.sheet(jag(208, 13, 0.76, 0.2), 0, 6, '#ffffff'); inner.obj = 5; inner.sheet(jag(164, 11, 0.78, 0.4), 7, 5, '#5cc4ff');
  for (let k = 0; k < 7; k++) for (let i = 0; i < 26; i++) { const a = (i + (k % 2) / 2) / 26 * TAU, R = 44 + k * 14; inner.sheet(blob(1 + k * 0.62, 1 + k * 0.62, Math.cos(a) * R, Math.sin(a) * R, null, 8), 12, 1, '#2b8fe8', { ...F, part: 0 }); }
  ped.obj = 6;
  ped.sheet(blob(112, 112, 0, 0, null, 48), -60, 14, '#120c1c').sheet(blob(106, 106, 0, 0, null, 48), -46, 26, '#e8492f').sheet(blob(112, 112, 0, 0, null, 48), -20, 12, '#ffe3c2').sheet(blob(98, 98, 0, 0, null, 48), -8, 6, '#58c6cf').sheet(star(74, 13, 0.76), -2, 1, '#120c1c').sheet(star(66, 13, 0.76), -1, 1, '#ffd21f');
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; for (const y of [-44, -31]) { const q = a + (y > -40 ? 0.157 : 0); ped.sheet(move(box(-2, -14, 2, 14), Math.cos(q) * 105, Math.sin(q) * 105, q), y, 9, '#ff7a52'); } }
  return { rays, boom, inner, ped };
}
void C; void roundRect; void THREE;
