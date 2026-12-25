// Arena: podłoga, ściany, krzaki, otoczenie i kisiel. Wszystko powstaje z kodu przy starcie meczu.
import * as THREE from 'three';
import { WORLD } from './game.js';
import { C, TAU, blob, star, scallop, petal, roundRect, move, Stack, rosette, paperMaterial, COMIC } from './paper.js';
import { comicFloor, comicWall, comicCity, comicTuft } from './comic.js';

const MID = WORLD / 2;
const rand = seed => () => { seed = Math.imul(seed ^ seed >>> 15, 1 | seed) + 0x6D2B79F5 | 0; return ((seed ^ seed >>> 14) >>> 0) / 4294967296; };

const solid = (st, mat, cast = true) => {
  const m = new THREE.Mesh(st.geometry(), mat);
  m.castShadow = cast; m.receiveShadow = true;
  return m;
};

// płaska naklejka z namalowanym cieniem pod spodem
function decal(st, pts, y, color, sh = 3) {
  st.sheet(pts.map(([x, z]) => [x + sh, z + sh * 0.5]), y, 0.3, '#07474a', { flat: true });
  st.sheet(pts, y + 0.4, 0.4, color, { flat: true });
}

function floor(mat) {
  if (COMIC) return solid(comicFloor(), mat, false);
  const st = new Stack(), r = rand(77);
  st.sheet([[-900, -900], [WORLD + 900, -900], [WORLD + 900, WORLD + 900], [-900, WORLD + 900]], -2, 2, C.ground);
  // wielka gwiazda na środku areny, ton w ton, żeby nie zagłuszać postaci
  const ring = (n, r0, r1, w, y, c, off = 0, tip = 1.4) => { for (let i = 0; i < n; i++) decal(st, petal(r0, r1, w, (i + off) / n * TAU, MID, MID, tip), y, c); };
  decal(st, scallop(520, 32, 0.05, MID, MID), 0, C.groundLo);
  ring(16, 200, 500, 42, 1, C.groundHi);
  ring(16, 250, 470, 20, 2, C.groundLo);
  ring(16, 290, 430, 9, 3, C.marigold);
  decal(st, scallop(225, 24, 0.07, MID, MID), 3, C.groundHi);
  ring(12, 60, 208, 26, 4, C.groundLo, 0.5);
  ring(12, 90, 190, 12, 5, C.cerise, 0.5);
  decal(st, scallop(74, 12, 0.14, MID, MID), 5, C.marigold);
  decal(st, scallop(50, 10, 0.14, MID, MID), 6, C.cream);
  decal(st, blob(24, 24, MID, MID), 7, C.cerise);
  // narożne gałązki
  for (const [cx, cz, a0] of [[0, 0, 0], [WORLD, 0, 1], [WORLD, WORLD, 2], [0, WORLD, 3]]) {
    for (let i = 0; i < 7; i++) {
      const a = (a0 + (i + 0.5) / 7) * Math.PI / 2;
      decal(st, petal(70, 400 - Math.abs(i - 3) * 34, 32, a, cx, cz, 1.5), 1, i % 2 ? C.groundLo : C.groundHi);
      decal(st, petal(150, 330 - Math.abs(i - 3) * 28, 8, a, cx, cz, 1.4), 2, [C.orange, C.lemon, C.sky, C.pink][a0]);
    }
  }
  // ścinki rozsypane po podłodze
  for (let i = 0; i < 150; i++) {
    const x = r() * WORLD, z = r() * WORLD, a = r() * TAU, s = 8 + r() * 13;
    decal(st, r() < 0.5 ? petal(-s, s, s * 0.4, a, x, z) : star(s, 5, 0.5, x, z, a), 1.6, r() < 0.82 ? (r() < 0.5 ? C.groundHi : C.groundLo) : [C.lemon, C.pink, C.sky, C.cream][i % 4], 1.6);
  }
  return solid(st, mat, false);
}

// paski jak na łowickim pasiaku
const STRIPES = [
  [C.cerise, C.orange, C.marigold, C.leaf, C.lime, C.cream, '#1c3fae'],
  [C.cobalt, C.sky, C.cream, C.violet, C.pink, C.lemon, '#56249f'],
  [C.orange, C.marigold, C.red, C.cream, C.leaf, C.lemon, '#b5341c'],
  [C.violet, C.cerise, C.pink, C.marigold, C.cobalt, C.sky, '#0c5d49'],
];
const TOPS = [
  [C.ink, C.lemon, C.cerise, C.cream, C.orange], [C.ink, C.pink, C.marigold, C.cream, C.cerise],
  [C.ink, C.sky, C.cream, C.cerise, C.lemon], [C.ink, C.lime, C.lemon, C.orange, C.cream],
];

function wall(w, i, mat) {
  if (COMIC) return solid(comicWall(w, i), mat);
  const st = new Stack(), pal = STRIPES[i % 4], H = 5.4, W = w.r - w.l, D = w.b - w.t;
  pal.forEach((c, k) => {
    const g = [0, 2.5, 0.5, 3, 1, 4, 2][k], last = k === pal.length - 1, holes = [];
    if (last) {
      // ażurowa krawędź: przez romby widać arkusz pod spodem
      const hole = (x, z, a) => holes.push(move([[-7, 0], [0, -4], [7, 0], [0, 4]], x, z, a));
      const nx = Math.floor((W - 44) / 22), nz = Math.floor((D - 44) / 22);
      for (let q = 0; q <= nx; q++) for (const z of [w.t + 13, w.b - 13]) hole(w.l + 22 + (W - 44) * (nx ? q / nx : 0.5), z, 0);
      for (let q = 1; q < nz; q++) for (const x of [w.l + 13, w.r - 13]) hole(x, w.t + 22 + (D - 44) * q / nz, Math.PI / 2);
    }
    st.sheet(roundRect(w.l + g, w.t + g, w.r - g, w.b - g, 13, k ? 1.3 : 0, i + k), k * H, H, c, { holes });
  });
  const m = Math.min(W, D) * 0.36, n = Math.max(1, Math.round(Math.max(W, D) / (m * 2.7)));
  for (let q = 0; q < n; q++) {
    const t = (q + 0.5) / n;
    rosette(st, W > D ? w.l + W * t : (w.l + w.r) / 2, W > D ? (w.t + w.b) / 2 : w.t + D * t, n > 1 ? Math.min(m, Math.max(W, D) / n * 0.44) : m, pal.length * H, 2.4, TOPS[(i + q) % 4], 6 + (i + q) % 3 * 2, i);
  }
  return solid(st, mat);
}

function surroundings(mat) {
  if (COMIC) return solid(comicCity(), mat);
  const group = new THREE.Group(), r = rand(5);
  const cols = ['#0a4a63', '#125f9e', C.cobalt, '#5a35d0', '#9a2fc4', C.cerise];
  const offs = [0, 34, 78, 134, 205, 290], tops = [24, 46, 70, 98, 130, 168];
  const st = new Stack();
  offs.forEach((o, i) => {
    const south = i ? Math.max(o, tops[i] * 1.35) : 0, hole = [];
    const wave = (q, k) => (i ? 1 : 0.25) * (12 + 12 * Math.sin(q * 0.013 * (1 + i * 0.12) + i * 2 + k) + 5 * Math.sin(q * 0.05 + k));
    const N = 44;
    for (let q = 0; q < N; q++) { const x = -o + (WORLD + 2 * o) * q / N; hole.push([x, -o - (q ? wave(x, 0) : 0)]); }
    for (let q = 0; q < N; q++) { const z = -o + (WORLD + o + south) * q / N; hole.push([WORLD + o + (q ? wave(z, 1) : 0), z]); }
    for (let q = 0; q < N; q++) { const x = WORLD + o - (WORLD + 2 * o) * q / N; hole.push([x, WORLD + south + (q ? wave(x, 2) : 0)]); }
    for (let q = 0; q < N; q++) { const z = WORLD + south - (WORLD + o + south) * q / N; hole.push([-o - (q ? wave(z, 3) : 0), z]); }
    const y0 = i ? tops[i - 1] : 0, e = 1000;
    st.sheet([[-e, -e], [WORLD + e, -e], [WORLD + e, WORLD + e], [-e, WORLD + e]], y0, tops[i] - y0, cols[i], { holes: [hole], low: 0.42 });
  });
  group.add(solid(st, mat));

  // papierowe choinki i kwiaty na tarasach
  const fir = new Stack();
  fir.sheet(blob(5, 5, 0, 0, null, 8), 0, 14, C.cocoa);
  for (let i = 0; i < 8; i++) fir.sheet(star(34 - i * 4, 9, 0.68, 0, 0, i * 0.35), 12 + i * 9, 5, i % 2 ? C.lime : C.leaf);
  fir.sheet(star(9, 5, 0.45), 84, 4, C.lemon);
  const flower = new Stack();
  flower.sheet(blob(3.4, 3.4, 0, 0, null, 8), 0, 44, C.leaf).sheet(petal(2, 30, 8, 0.6), 14, 3, C.lime).sheet(petal(2, 28, 8, 3.6), 20, 3, C.leaf);
  rosette(flower, 0, 0, 27, 44, 3, [C.cream, C.marigold, C.red, C.ink, C.lemon], 7, 0, 3);
  const spots = { fir: [], flower: [] };
  for (let i = 0; i < 120; i++) {
    const side = i % 3, lv = 1 + Math.floor(r() * 4), o = offs[lv] + 26 + r() * 12 + (offs[lv + 1] - offs[lv]) * 0.18, q = -150 + r() * (WORLD + 300);
    const pos = side === 0 ? [q, -o - 14] : side === 1 ? [-o - 14, q] : [WORLD + o + 14, q];
    spots[r() < 0.55 ? 'fir' : 'flower'].push([pos[0], tops[lv], pos[1], r() * TAU, 0.75 + r() * 0.7]);
  }
  for (const [k, s] of [['fir', fir], ['flower', flower]]) group.add(instances(s, mat, spots[k]));
  return group;
}

function instances(st, mat, list) {
  const m = new THREE.InstancedMesh(st.geometry(), mat, list.length), o = new THREE.Object3D();
  list.forEach(([x, y, z, a, s], i) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = m.receiveShadow = true;
  m.computeBoundingSphere();
  return m;
}

export class World {
  constructor(scene, shared) {
    this.scene = scene;
    this.mat = paperMaterial('static');
    this.bushMat = paperMaterial('bush', shared);
    scene.add(floor(this.mat), surroundings(this.mat));
    this.match = new THREE.Group();
    scene.add(this.match);

    const tuft = (cols, top) => {
      const st = new Stack();
      for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) st.sheet(petal(1, 41 - k * 6, 11 - k, (i + k * 0.5) / 5 * TAU, 0, 0, 1.5, 3), 6 + k * 10, 3, cols[k % cols.length], { shade: i % 2 ? 0.86 : 1 });
      if (top) rosette(st, 0, 0, 13, 47, 2, top, 5, 0, 3);
      return st;
    };
    this.tufts = [
      tuft([C.leaf, C.lime, C.leaf, C.lime]),
      tuft(['#14893c', C.leaf, C.lime, C.lemon]),
      tuft([C.leaf, C.lime, C.leaf, C.lime], [C.cream, C.cerise, C.pink, C.lemon, C.red]),
    ];
    if (COMIC) this.tufts = [0, 1, 2].map(comicTuft);
    this.tuftShadow = new Stack().sheet(star(38, 5, 0.6), 6, 3, C.ink).sheet(star(26, 5, 0.6), 26, 3, C.ink);
    this.shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    this.kisiel = this.makeKisiel(shared.uTime);
    scene.add(this.kisiel);
  }

  rebuild(game) {
    for (const o of this.match.children) o.geometry.dispose();
    this.match.clear();
    game.walls.slice(4).forEach((w, i) => this.match.add(wall(w, i, this.mat)));
    const r = rand(Math.floor(game.walls[4]?.l * 100) || 9), lists = [[], [], []];
    for (const b of game.bushes) {
      const W = b.r - b.l, D = b.b - b.t, nx = Math.max(2, Math.round(W / 44)), nz = Math.max(2, Math.round(D / 42));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const x = b.l + 18 + (W - 36) * Math.max(0, Math.min(nx - 1, i + (j % 2 ? 0.2 : -0.2))) / (nx - 1), z = b.t + 16 + (D - 32) * j / (nz - 1);
        const k = r();
        lists[k < 0.4 ? 0 : k < 0.75 ? 1 : 2].push([x + r() * 8 - 4, 0, z + r() * 8 - 4, r() * TAU, 0.86 + r() * 0.3]);
      }
    }
    lists.forEach((l, i) => {
      if (!l.length) return;
      // cień rzuca uproszczony kształt, więc krzaki kosztują o połowę mniej
      const m = instances(this.tufts[i], this.bushMat, l), s = instances(this.tuftShadow, this.shadowOnly, l);
      m.castShadow = false; s.receiveShadow = false;
      this.match.add(m, s);
    });
  }

  makeKisiel(uTime) {
    const m = this.gooMesh(uTime);
    if (!COMIC) return m;
    const mt = m.material, i = mt.fragmentShader.indexOf('void main(){');
    Object.assign(mt, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    mt.fragmentShader = mt.fragmentShader.slice(0, i) + `void main(){
      float a = hgt(vW.xz), w = 5.+3.*n(vW.xz*.03);
      vec3 c = a>.62 ? vec3(1.,.16,.3) : vec3(.86,.012,.1);
      vec2 g = mat2(.7071,-.7071,.7071,.7071)*vW.xz/15.;
      if(a<.5) c = mix(c, vec3(.5,0.,.12), step(length(fract(g)-.5), (.5-a)*1.15));
      if(abs(a-.62)<.014) c = vec3(.01,.004,.02);
      if(a>.86) c = vec3(1.,.93,.95);
      if(vD < w+13. && vD > w+4. && n(vW.xz*.02+uTime*.2)>.42) c = vec3(1.,.93,.95);
      if(vD < w) c = vec3(.01,.004,.02);
      gl_FragColor = vec4(c,1.);
    }`;
    return m;
  }

  gooMesh(uTime) {
    const A = 200, K = 26, pos = [], idx = [];
    for (let k = 0; k <= K; k++) for (let a = 0; a <= A; a++) pos.push(a / A * TAU, k / K, 0);
    for (let k = 0; k < K; k++) for (let a = 0; a < A; a++) { const i = k * (A + 1) + a; idx.push(i, i + 1, i + A + 1, i + 1, i + A + 2, i + A + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime, uR: { value: 1300 } }, transparent: true, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        uniform float uTime, uR; varying vec3 vW; varying float vD;
        void main(){
          float a = position.x, k = position.y;
          float d = pow(k,2.6)*1500.;
          float wob = sin(a*17.+uTime*1.3)*4. + sin(a*41.-uTime*2.1)*2.5;
          float r = uR + d + wob*(1.-smoothstep(0.,60.,d));
          float y = 15.*sqrt(clamp(d/16.,0.,1.)) + 1.;
          y += sin(d*.05 - uTime*2.4 + sin(a*9.)*1.5)*2.2*smoothstep(8.,40.,d);
          vD = d; vW = vec3(${MID}.+cos(a)*r, y, ${MID}.+sin(a)*r);
          gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime; varying vec3 vW; varying float vD;
        float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        // miękkie, powolne fałdy: szum przepuszczony przez własne przesunięcie
        float hgt(vec2 p){ float t=uTime*.22; p = mat2(.8,.6,-.6,.8)*p*.0105;
          vec2 q = vec2(n(p+vec2(t,0.)), n(p+vec2(5.2,-t)));
          return .5+.5*sin(6.283*(n(p*.8+q*1.7)+.4*q.x)); }
        void main(){
          vec2 p = vW.xz; float e = 4.;
          float a = hgt(p), b = hgt(p+vec2(e,0.)), c = hgt(p+vec2(0.,e));
          vec2 rad = normalize(p-vec2(${MID}.));
          float lip = 1.-smoothstep(0.,16.,vD);
          vec3 N = normalize(vec3((a-b)*2.4 - rad.x*lip*1.5, 1., (a-c)*2.4 - rad.y*lip*1.5));
          vec3 V = normalize(cameraPosition-vW), L = normalize(vec3(-.55,.9,.1));
          float sp = pow(max(dot(N,normalize(L+V)),0.),140.);
          float sp2 = pow(max(dot(N,normalize(vec3(.3,.8,-.7)+V)),0.),30.);
          vec3 deep = vec3(.62,.004,.11), mid = vec3(.92,.02,.17), hi = vec3(1.,.13,.33);
          vec3 col = mix(deep, mid, smoothstep(0.,.55,a));
          col = mix(col, hi, smoothstep(.6,1.,a)*.55 + lip*.75);
          // bąbelki
          vec2 g = p/46.; vec2 id = floor(g); float ph = fract(h(id)+uTime*(.18+.2*h(id+3.)));
          float q = length(fract(g)-.5-(vec2(h(id+1.),h(id+2.))-.5)*.5), R = .2*ph*step(.45,h(id+7.));
          float bub = smoothstep(R,R-.03,q)*step(ph,.93);
          col += bub*vec3(.22,.06,.1) + smoothstep(.035,.0,abs(q-R))*step(.03,R)*step(ph,.93)*vec3(.5,.2,.28);
          col += sp*vec3(.9) + sp2*vec3(.22,.06,.1);
          gl_FragColor = vec4(col, mix(.86,.97,smoothstep(0.,60.,vD)));
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false; m.renderOrder = 2;
    return m;
  }
}
