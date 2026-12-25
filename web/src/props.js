// Modele broni i pocisków. Broń trzyma się prawej łapy: lufa biegnie wzdłuż +x, środek ma z = 19.
import { C, TAU, blob, star, scallop, petal, move, Stack, COMIC } from './paper.js';
import { WEAPON } from './data.js';

const Z = 19, Y = 17, H = 3;
const box = (x0, x1, w, z = Z) => [[x0, z - w], [x1, z - w], [x1, z + w], [x0, z + w]];
// lufa: pięć arkuszy, najszersza w środku, więc z góry wygląda na okrągłą
const barrel = (st, x0, x1, w, a, b, z = Z, y = Y) => [0.72, 0.94, 1, 0.94, 0.72].forEach((k, i) => st.sheet(box(x0, x1, w * k, z), y + i * H, H, i === 2 ? b : i % 2 ? a : b === C.ink ? a : b));
const grip = (st, c) => st.sheet(box(2, 12, 4), 9, 8, c);

const GUNS = {
  tube(st, a, b) {
    [[5, C.ink], [6.5, a], [7, b], [6.5, a], [5, C.cream]].forEach(([w, c], i) => st.sheet(box(6, 42, w), Y + i * H, H, c));
    [[7, C.cream], [9, b], [9.5, C.cream], [9, b], [7, C.cream]].forEach(([w, c], i) => st.sheet(box(40, 50, w), Y + i * H, H + 0.1, c));
  },
  sling(st, a, b) {
    grip(st, a);
    st.sheet(box(6, 28, 3), Y + 2, 6, a);
    for (const s of [-1, 1]) st.sheet(move([[0, -2.6], [22, -2.6], [22, 2.6], [0, 2.6]], 26, Z, s * 0.62), Y + 2, 6, a).sheet(blob(4, 4, 44, Z + s * 12.8, null, 12), Y + 1, 8.4, b);
    st.sheet([[42, Z - 13], [45, Z - 13], [30, Z], [45, Z + 13], [42, Z + 13], [24, Z]], Y + 8, 2.4, b);
  },
  rifle(st, a, b) {
    grip(st, b); barrel(st, 4, 34, 6, a, b); barrel(st, 32, 64, 3, b, C.cream);
    st.sheet(box(18, 27, 3), 6, 11, C.ink).sheet(box(10, 28, 2.4), Y + 15, 3.4, C.lemon);
  },
  shotgun(st, a, b) {
    grip(st, C.brown); st.sheet(box(2, 22, 7.5), Y + 1, 12, a);
    for (const s of [-1, 1]) barrel(st, 20, 50, 4.4, a, b, Z + s * 4.8);
    st.sheet(box(28, 34, 10.5), Y + 1, 13, C.cream);
  },
  sniper(st, a, b) {
    grip(st, b); st.sheet(box(-4, 26, 5), Y + 1, 11, a); barrel(st, 24, 78, 2.8, a, b);
    st.sheet(box(72, 79, 5), Y, 14, b).sheet(box(10, 26, 3.2), Y + 13, 6, C.ink); st.disc(26, Y + 16, Z, 1, 0.2, 0, 4, 2, C.sky);
  },
  launcher(st, a, b) {
    grip(st, C.ink); barrel(st, 4, 40, 9.5, a, b, Z, Y - 2); barrel(st, 38, 50, 12.5, b, C.ink, Z, Y - 3);
    st.sheet(scallop(5, 6, 0.3, 20, Z), Y + 13.5, 2, C.cream);
  },
  sprayer(st, a, b) {
    grip(st, b); barrel(st, 6, 34, 6, a, b); barrel(st, 32, 44, 3.2, C.ink, C.cream); st.sheet(box(43, 49, 7), Y + 4, 6, b);
    [7, 8.4, 8.8, 8.4, 6].forEach((r, i) => st.sheet(blob(r, r, 15, Z, null, 18), Y + 14 + i * 3.4, 3.4, i === 2 ? C.cream : b));
  },
  stapler(st, a, b) {
    st.sheet(box(0, 50, 6), 11, 4, C.ink).sheet(box(2, 48, 4), 15, 2, b);
    [6, 7, 7, 5].forEach((w, i) => st.sheet(box(0, 50 - i * 3, w), 21 + i * 3.4, 3.4, i === 1 ? b : a)); st.sheet(box(0, 9, 5), 14, 9, a);
  },
  wand(st, a, b) {
    barrel(st, 2, 44, 2.8, a, C.cream);
    [13, 14, 10, 6].forEach((r, i) => st.sheet(star(r, 5, 0.5, 50, Z, i * 0.1), Y - 1 + i * 4, 4, i % 2 ? b : i ? C.cream : a));
  },
  hive(st, a, b) {
    grip(st, b); barrel(st, 4, 24, 4, b, a);
    [9, 13, 15, 15.5, 14, 10.5, 6].forEach((r, i) => st.sheet(blob(r, r, 36, Z, null, 22), 8 + i * 4.2, 4.2, i % 2 ? b : a)); st.disc(50.5, 20, Z, 1, 0, 0, 5, 1.6, C.ink);
  },
};

const guns = {};
export function gunGeometry(key) {
  if (!guns[key]) {
    const [kind, a, b] = (WEAPON[key] || WEAPON.tuba).gun, st = new Stack();
    st.auto = COMIC; st.count = 400; GUNS[kind](st, a, b);
    guns[key] = st.geometry();
  }
  return guns[key];
}

// ---------- pociski: przód to +x ----------
const poly = (...p) => p;
export const SHOTS = {
  confetti: st => { st.sheet(scallop(11, 6, 0.3), 0, 3, C.marigold).sheet(star(8, 5, 0.5), 3, 2.4, C.cerise).sheet(blob(3.4, 3.4, 0, 0, null, 10), 5.4, 2, C.cream); },
  feather: st => st.sheet(petal(-20, 20, 7, 0, 0, 0, 1.5), 0, 3, C.cream).sheet(petal(-15, 13, 3.4, 0), 3, 2, C.red).sheet(poly([-26, -1], [16, -1], [16, 1], [-26, 1]), 5, 1.4, C.ink),
  ball: st => [7, 10, 11, 10, 7].forEach((r, i) => st.sheet(blob(r, r, 0, 0, null, 16), i * 3.6 - 6, 3.6, i === 2 ? C.cream : C.pink)),
  staple: st => st.sheet(poly([-10, -6], [10, -6], [10, -3], [-7, -3], [-7, 3], [10, 3], [10, 6], [-10, 6]), 0, 4, '#e8edf7'),
  dot: st => st.sheet(blob(6, 6, 0, 0, null, 12), 0, 3, C.lime).sheet(blob(3.6, 3.6, 0, 0, null, 10), 3, 1.6, C.cream),
  clip: st => st.sheet(poly([-12, -4], [10, -4], [12, 0], [10, 4], [-12, 4]), 0, 3, C.sky, { holes: [poly([-8, -1.8], [7, -1.8], [7, 1.8], [-8, 1.8])] }),
  button: st => st.sheet(scallop(11, 6, 0.3), 0, 3, C.cerise).sheet(blob(6, 6, 0, 0, null, 14), 3, 3, C.marigold).sheet(blob(2, 2, 0, 0, null, 8), 6, 1.4, C.ink),
  spike: st => st.sheet([[-16, -4], [20, 0], [-16, 4], [-10, 0]], 0, 4, C.pink).sheet([[-10, -2], [12, 0], [-10, 2]], 4, 2, C.violet),
  star4: st => st.sheet(star(13, 4, 0.42), 0, 3, C.lemon).sheet(star(7.5, 4, 0.42), 3, 2, C.orange),
  cork: st => st.sheet(poly([-12, -9], [9, -11], [9, 11], [-12, 9]), -2, 6, '#b98553').sheet(poly([-10, -6], [7, -8], [7, 8], [-10, 6]), 4, 4, '#d9a873').sheet(poly([5, -10], [9, -11], [9, 11], [5, 10]), 8, 2, C.sky),
  drop: st => st.sheet(petal(-18, 12, 10, 0, 0, 0, 1.8), 0, 5, C.lime).sheet(petal(-8, 9, 5, 0, 0, 0, 1.6), 5, 2.4, C.cream),
  ruler: st => { st.sheet(poly([-32, -5], [32, -5], [32, 5], [-32, 5]), 0, 3, C.marigold); for (let i = -4; i <= 4; i++) st.sheet(poly([i * 7 - 0.7, -5], [i * 7 + 0.7, -5], [i * 7 + 0.7, i % 2 ? -2 : 1], [i * 7 - 0.7, i % 2 ? -2 : 1]), 3, 1, C.ink); },
  bomb: st => { [8, 13, 15, 13, 8].forEach((r, i) => st.sheet(scallop(r, 9, 0.12), i * 4.6 - 8, 4.6, [C.red, C.orange, C.lemon, C.orange, C.red][i])); st.sheet(petal(0, 12, 4, 0.7), 14, 4, C.leaf).sheet(petal(0, 12, 4, 3.6), 14, 4, C.lime); },
  splat: st => st.sheet(blob(9, 9, 0, 0, a => 1 + 0.3 * Math.sin(a * 5), 24), 0, 3.4, C.cerise).sheet(blob(5, 5, 1, 0, a => 1 + 0.2 * Math.sin(a * 4), 18), 3.4, 2, C.sky),
  ribbon: st => { for (let i = 0; i < 4; i++) st.sheet(poly([-16 + i * 9, -4 + (i % 2) * 5], [-7 + i * 9, 1 - (i % 2) * 5], [-7 + i * 9, 6 - (i % 2) * 5], [-16 + i * 9, 1 + (i % 2) * 5]), i % 2 * 2, 3.4, i % 2 ? C.pink : C.leaf); },
  pin: st => { st.sheet(blob(9, 9, 0, 0, null, 16), -10, 2.6, '#c9d1de'); [8, 7, 7, 8, 6].forEach((r, i) => st.sheet(blob(r, r, 0, 0, null, 16), -7.4 + i * 3.4, 3.4, i % 2 ? C.marigold : C.red)); },
  scissors: st => { for (const s of [-1, 1]) { st.sheet(move([[-4, -3], [28, -1], [28, 1], [-4, 3]], 0, 0, s * 0.42), s > 0 ? 0 : 3, 3, '#e8edf7'); st.sheet(blob(8, 6, -13, s * 8, null, 14), s > 0 ? 0 : 3, 3, C.cerise, { holes: [blob(4.4, 3, -13, s * 8, null, 10)] }); } st.sheet(blob(2.6, 2.6, 0, 0, null, 8), 6, 2, C.marigold); },
  crayon: st => st.sheet(poly([-22, -7], [10, -7], [24, 0], [10, 7], [-22, 7]), 0, 4, C.leaf).sheet(poly([-20, -5], [8, -5], [8, 5], [-20, 5]), 4, 3.4, C.lime).sheet(poly([-12, -7.5], [-6, -7.5], [-6, 7.5], [-12, 7.5]), 7, 1.6, C.ink).sheet(star(9, 6, 0.4, -26, 0), 1, 4, C.orange),
  compass: st => { for (const s of [-1, 1]) st.sheet(poly([-14, s * 1], [22, s * 6 - 1], [22, s * 6 + 1], [-14, s * 5]), 0, 3.4, '#aeb7c8'); st.sheet(blob(7, 7, -15, 0, null, 14), 0, 6, C.red); },
  crane: st => { for (const s of [-1, 1]) st.sheet(poly([8, 0], [-6, s * 22], [-12, s * 3]), 3, 2, C.cream).sheet(poly([5, 0], [-6, s * 14], [-9, s * 2]), 5, 1.4, C.pink); st.sheet(poly([24, 0], [0, -4], [-22, 0], [0, 4]), 0, 5, C.cerise); },
  icicle: st => st.sheet([[-14, -6], [22, 0], [-14, 6]], 0, 4, C.sky).sheet([[-10, -3], [14, 0], [-10, 3]], 4, 2.4, '#ffffff'),
  spark: st => st.sheet(star(12, 6, 0.4), 0, 3, C.lemon).sheet(star(7, 6, 0.45, 0, 0, 0.5), 3, 3, C.violet),
  stamp: st => st.sheet(scallop(14, 14, 0.1), 0, 3, C.cerise).sheet(star(9, 5, 0.5), 3, 2, C.cream),
  roller: st => [9, 14, 16, 16, 14, 9].forEach((w, i) => st.sheet(poly([-w, -19], [w, -19], [w, 19], [-w, 19]), i * 5 - 14, 5, i % 2 ? C.marigold : '#8a5a3c')),
  bee: st => { st.sheet(blob(8, 6, 0, 0, null, 14), 0, 3, C.marigold).sheet(poly([-2, -5.6], [2, -5.6], [2, 5.6], [-2, 5.6]), 3, 2, C.ink); for (const s of [-1, 1]) st.sheet(petal(0, 11, 4, s * 1.9), 4, 1.4, '#ffffff'); st.sheet(blob(3.4, 3.4, 8, 0, null, 10), 0.5, 3.4, C.ink); },
  firework: st => { st.sheet(poly([-16, -6], [10, -6], [22, 0], [10, 6], [-16, 6]), 0, 5, C.violet).sheet(poly([-10, -6.4], [-4, -6.4], [-4, 6.4], [-10, 6.4]), 5, 2, C.lemon).sheet(star(8, 5, 0.4, -20, 0), 1, 4, C.orange).sheet(poly([10, -6], [22, 0], [10, 6]), 5, 1.6, C.cerise); },
  tornado: st => { for (let i = 0; i < 9; i++) st.sheet(scallop(9 + i * 3.4, 7 + i, 0.16), i * 6 - 18, 5, [C.sky, C.cream, C.pink, C.mint][i % 4]); },
  flame: st => st.sheet(petal(-20, 14, 10, 0, 0, 0, 1.9), 0, 3.4, C.red).sheet(petal(-12, 11, 6.4, 0, 0, 0, 1.8), 3.4, 2.6, C.orange).sheet(petal(-5, 9, 3.4, 0, 0, 0, 1.6), 6, 2, C.lemon),
};

// skrzynka na arenie: pudełko z wstążką i znakiem zapytania z papieru
export function crateStack() {
  const st = new Stack(), sq = (r, k = 0) => [[-r, -r + k], [r, -r + k], [r, r - k], [-r, r - k]];
  st.sheet(sq(21), 0, 3, C.ink);
  for (let i = 0; i < 6; i++) st.sheet(sq(20 - (i % 2) * 0.8), 3 + i * 4.4, 4.4, i % 2 ? '#5a35d0' : C.violet);
  st.sheet(sq(23), 29.4, 4.4, C.marigold).sheet(sq(21.5), 33.8, 3, C.lemon);
  st.sheet([[-4, -23.6], [4, -23.6], [4, 23.6], [-4, 23.6]], 3, 34.4, C.cerise).sheet([[-23.6, -4], [23.6, -4], [23.6, 4], [-23.6, 4]], 3, 34.6, C.cerise);
  for (let i = 0; i < 4; i++) st.sheet(petal(0, 17, 7, i / 4 * TAU + 0.78, 0, 0, 1.3), 37.6 + (i % 2) * 2, 3.4, i % 2 ? C.pink : C.cerise);
  st.sheet(blob(4.6, 4.6, 0, 0, null, 12), 42, 3.4, C.cream);
  return st;
}
