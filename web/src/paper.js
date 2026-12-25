// Papier: kolory, wycinanie kształtów, składanie arkuszy w stosy i materiał.
import * as THREE from 'three';

// Wariant komiksowy włącza się przy budowaniu (node build.mjs komiks).
/* global __COMIC__ */
export const COMIC = typeof __COMIC__ !== 'undefined' && __COMIC__;
export const shadeMode = { value: 0 }; // 0 = kropki, 1 = płaski cień z ostrą krawędzią
export const shadeTint = { value: new THREE.Vector3(0.5, 0.4, 0.74) };
export const dots = { value: 6 }; // odstęp kropek rastra w pikselach

export const C = {
  ground: '#12807e', groundLo: '#0d6b6b', groundHi: '#1d9690',
  cerise: '#e8175d', red: '#ff3b2f', orange: '#ff7a1a', marigold: '#ffb916', lemon: '#ffe04a',
  leaf: '#1ea64b', lime: '#9fdc2c', mint: '#7fe3c0', cobalt: '#2b59f5', sky: '#5cc4ff',
  violet: '#7a35d6', pink: '#ff8ec4', cream: '#fff6e6', ink: '#1a1426', brown: '#7a4326', cocoa: '#4d2a1c',
};
export const TAU = Math.PI * 2;

// ---------- kontury: listy punktów [x, z] ----------
export function blob(rx, rz = rx, cx = 0, cz = 0, fn = null, n = 28) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, k = fn ? fn(a, i) : 1;
    p.push([cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k]);
  }
  return p;
}
export const scallop = (r, n, depth, cx = 0, cz = 0) => blob(r, r, cx, cz, a => 1 - depth + depth * Math.abs(Math.cos(a * n / 2)), n * 6);
export const star = (r, n, inner, cx = 0, cz = 0, rot = 0) => {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + i / (n * 2) * TAU, k = i % 2 ? r * inner : r;
    p.push([cx + Math.cos(a) * k, cz + Math.sin(a) * k]);
  }
  return p;
};
// płatek od środka na zewnątrz: r0..r1, szerokość w, kąt a
export function petal(r0, r1, w, a, cx = 0, cz = 0, tip = 1, n = 6) {
  const p = [], c = Math.cos(a), s = Math.sin(a);
  const put = (u, v) => p.push([cx + u * c - v * s, cz + u * s + v * c]);
  const wid = t => w * Math.pow(Math.sin(Math.PI * Math.pow(t, tip)), 0.75);
  for (let i = 0; i <= n; i++) put(r0 + (r1 - r0) * i / n, -wid(i / n) - (i === 0 || i === n ? 0.01 : 0));
  for (let i = n; i >= 0; i--) put(r0 + (r1 - r0) * i / n, wid(i / n) + (i === 0 || i === n ? 0.01 : 0));
  return p;
}
export function roundRect(l, t, r, b, rad, wob = 0, seed = 0) {
  const p = [], q = [[r - rad, b - rad, 0], [l + rad, b - rad, 1], [l + rad, t + rad, 2], [r - rad, t + rad, 3]];
  for (const [x, z, k] of q) for (let i = 0; i <= 4; i++) {
    const a = (k + i / 4) * Math.PI / 2;
    p.push([x + Math.cos(a) * rad, z + Math.sin(a) * rad]);
  }
  if (!wob) return p;
  // dogęszczenie długich boków i lekkie falowanie, jak przy cięciu nożyczkami
  const out = [];
  p.forEach((v, i) => {
    const w = p[(i + 1) % p.length], d = Math.hypot(w[0] - v[0], w[1] - v[1]), n = Math.max(1, Math.round(d / 30));
    for (let k = 0; k < n; k++) {
      const x = v[0] + (w[0] - v[0]) * k / n, z = v[1] + (w[1] - v[1]) * k / n;
      out.push([x + wob * Math.sin(z * 0.09 + seed), z + wob * Math.sin(x * 0.08 + seed * 2)]);
    }
  });
  return out;
}
export const move = (pts, x, z, rot = 0, s = 1) => pts.map(([a, b]) => {
  const c = Math.cos(rot) * s, k = Math.sin(rot) * s;
  return [x + a * c - b * k, z + a * k + b * c];
});

// ---------- stos arkuszy → jedna siatka ----------
const col = new THREE.Color();
export class Stack {
  constructor() { this.p = []; this.n = []; this.c = []; this.l = []; this.q = []; this.pal = []; this.obj = 0; this.k = 0; this.auto = false; this.wait = []; this.height = 1; this.count = 0; }

  // komiks: zbliżone odcienie zlewają się w jeden płaski kolor, a każdy kolor to osobna część do obrysowania
  ink(color, part, near = 0.17) {
    if (part !== undefined) { this.k = this.obj + part % 32 / 32; return color; }
    col.set(color); const v = [col.r, col.g, col.b].map(x => Math.pow(x, 1 / 2.2));
    let i = this.pal.findIndex(q => Math.hypot(q[0] - v[0], q[1] - v[1], q[2] - v[2]) < near);
    if (i < 0) { i = this.pal.length; this.pal.push([...v, color]); }
    this.k = this.obj + i % 32 / 32;
    return this.pal[i][3];
  }

  tri(a, b, c, n, ca, cb, cc, id) {
    this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n); this.c.push(...ca, ...cb, ...cc);
    for (const v of [a, b, c]) { this.l.push(v[1], id); this.q.push(this.k); }
  }

  // Jeden arkusz: górna powierzchnia i brzeg. Brzeg jest jaśniejszy u góry i ciemny u dołu,
  // dzięki czemu warstwy odcinają się od siebie bez dodatkowych świateł.
  sheet(contour, y, h, color, { holes = [], shade = 1, low = 0.5, flat = false, part, id = this.count++ } = {}) {
    if (this.auto && !flat && !holes.length) { this.queue({ contour, y, h, color, part }); return this; }
    if (COMIC) { color = this.ink(color, flat ? 0 : part); shade = 1; low = 1; }
    const v2 = pts => pts.map(p => new THREE.Vector2(p[0], p[1]));
    const area = pts => THREE.ShapeUtils.area(v2(pts));
    const outer = area(contour) < 0 ? contour.slice().reverse() : contour;
    const hs = holes.map(o => (area(o) > 0 ? o.slice().reverse() : o));
    const all = [outer, ...hs].flat();
    col.set(color);
    const top = [col.r * shade, col.g * shade, col.b * shade];
    const edge = COMIC ? top : top.map(v => v + (1 - v) * 0.16);
    const bot = top.map(v => v * low);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v2(outer), hs.map(v2))) {
      const P = i => [all[i][0], y + h, all[i][1]];
      this.tri(P(a), P(c), P(b), [0, 1, 0], top, top, top, id);
    }
    if (!flat) for (const ring of [outer, ...hs]) {
      const L = ring.length;
      const en = ring.map(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % L], d = Math.hypot(bx - ax, bz - az) || 1; return [(bz - az) / d, 0, -(bx - ax) / d]; });
      // łagodne krzywizny dostają wspólną normalną, ostre rogi zostają ostre
      const soft = (e, f) => { const d = e[0] * f[0] + e[2] * f[2]; if (d < 0.8) return e; const x = e[0] + f[0], z = e[2] + f[2], l = Math.hypot(x, z); return [x / l, 0, z / l]; };
      for (let i = 0; i < L; i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % L];
        const n0 = soft(en[i], en[(i + L - 1) % L]), n1 = soft(en[i], en[(i + 1) % L]);
        const A = [ax, y, az], B = [bx, y, bz], A2 = [ax, y + h, az], B2 = [bx, y + h, bz];
        this.p.push(...A, ...A2, ...B2, ...A, ...B2, ...B);
        // w komiksie brzegi patrzą trochę w górę, więc schodki między arkuszami nie migoczą
        if (COMIC) for (const m of [n0, n1]) m[1] = 0.45;
        this.n.push(...n0, ...n0, ...n1, ...n0, ...n1, ...n1);
        this.c.push(...bot, ...edge, ...edge, ...bot, ...edge, ...bot);
        for (const v of [y, y + h, y + h, y, y + h, y]) { this.l.push(v, id); this.q.push(this.k); }
      }
    }
    this.height = Math.max(this.height, y + h);
    return this;
  }

  // komiks: arkusze leżące jeden na drugim o tej samej liczbie punktów (uszy, rogi, lufy) łączą się w gładką bryłę
  queue(s) {
    const l = this.wait[this.wait.length - 1], mid = c => [c.reduce((t, p) => t + p[0], 0) / c.length, c.reduce((t, p) => t + p[1], 0) / c.length];
    if (l) { const a = mid(l.contour), b = mid(s.contour); if (l.contour.length !== s.contour.length || Math.abs(l.y + l.h - s.y) > 1 || l.part !== s.part || Math.hypot(a[0] - b[0], a[1] - b[1]) > 9) this.flush(); }
    this.wait.push(s);
  }
  flush() {
    const w = this.wait; this.wait = [];
    if (!w.length) return;
    this.auto = false;
    if (w.length < 2) this.sheet(w[0].contour, w[0].y, w[0].h, w[0].color, { part: w[0].part });
    else this.loft(w.map(s => s.contour), w[0].y, (w[w.length - 1].y + w[w.length - 1].h - w[0].y) / w.length, i => w[i].color, { part: w[0].part });
    this.auto = true;
  }

  // Gładka bryła rozpięta na konturach (tylko komiks). Kolejne kontury mają tyle samo punktów.
  loft(rings, y, h, c, { part } = {}) {
    if (this.wait.length) this.flush();
    const n = rings[0].length, L = rings.length, mid = r => [r.reduce((s, p) => s + p[0], 0) / n, r.reduce((s, p) => s + p[1], 0) / n];
    const row = (r, k, yy) => { const [mx, mz] = mid(r); return r.map(([x, z]) => [mx + (x - mx) * k, yy, mz + (z - mz) * k]); };
    const top = y + L * h, last = rings[L - 1];
    // [wiersz punktów, numer warstwy]: spód, środki warstw, zaokrąglony wierzch
    const rows = [[row(rings[0], 0.84, y), 0], ...rings.map((r, i) => [row(r, 1, y + (i + 0.5) * h), i]), [row(last, 0.8, top + h * 0.05), L - 1], [row(last, 0.45, top + h * 0.42), L - 1], [row(last, 0.02, top + h * 0.55), L - 1]];
    const P = rows.map(r => r[0]), N = P.map((r, j) => r.map((_, i) => {
      const a = r[(i + 1) % n], b = r[(i + n - 1) % n], u = P[Math.min(P.length - 1, j + 1)][i], d = P[Math.max(0, j - 1)][i];
      const t = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [u[0] - d[0], u[1] - d[1], u[2] - d[2]];
      const m = [v[1] * t[2] - v[2] * t[1], v[2] * t[0] - v[0] * t[2], v[0] * t[1] - v[1] * t[0]], l = Math.hypot(...m) || 1;
      return j >= P.length - 1 ? [0, 1, 0] : [m[0] / l, m[1] / l, m[2] / l];
    }));
    const mix = (a, b) => a.map((v, i) => (v + b[i]) / 2), id0 = this.count; this.count += L;
    const out = P[1].reduce((s, p, i) => s + N[1][i][0] * (p[0] - mid(rings[0])[0]) + N[1][i][2] * (p[2] - mid(rings[0])[1]), 0) < 0 ? -1 : 1;
    const quad = (A, B, C2, D, a, b, c2, d, layer) => {
      col.set(this.ink(c(layer), part, 0.256)); const k = [col.r, col.g, col.b];
      const vs = out > 0 ? [A, C2, B, B, C2, D] : [A, B, C2, B, D, C2], ns = out > 0 ? [a, c2, b, b, c2, d] : [a, b, c2, b, d, c2];
      vs.forEach((v, i) => { this.p.push(...v); this.n.push(...ns[i].map(q => q * out)); this.c.push(...k); this.l.push(v[1], id0 + layer); this.q.push(this.k); });
    };
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < n; i++) {
      const e = (i + 1) % n, l0 = rows[j][1], l1 = rows[j + 1][1], A = P[j][i], B = P[j][e], U = P[j + 1][i], V = P[j + 1][e], a = N[j][i], b = N[j][e], u = N[j + 1][i], v = N[j + 1][e];
      if (l0 === l1) { quad(A, B, U, V, a, b, u, v, l0); continue; }
      const M = mix(A, U), W = mix(B, V), m = mix(a, u), w = mix(b, v);
      quad(A, B, M, W, a, b, m, w, l0); quad(M, W, U, V, m, w, u, v, l1);
    }
    this.height = Math.max(this.height, top);
    return this;
  }

  // krążek ustawiony dowolnie w przestrzeni (oczy, nosy)
  disc(cx, cy, cz, nx, ny, nz, r, h, color, id = this.count++, n = 18) {
    const N = new THREE.Vector3(nx, ny, nz).normalize();
    const U = new THREE.Vector3(0, 1, 0).cross(N).normalize(), V = N.clone().cross(U);
    col.set(color);
    if (COMIC) this.ink(color, 20 + id % 11);
    const top = [col.r, col.g, col.b], bot = COMIC ? top : top.map(v => v * 0.55);
    const at = (a, k) => [0, 1, 2].map(i => [cx, cy, cz][i] + (U.getComponent(i) * Math.cos(a) + V.getComponent(i) * Math.sin(a)) * r + N.getComponent(i) * k);
    const mid = [0, 1, 2].map(i => [cx, cy, cz][i] + N.getComponent(i) * h);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2;
      const s = [0, 1, 2].map(k => U.getComponent(k) * Math.cos(m) + V.getComponent(k) * Math.sin(m));
      this.tri(mid, at(a, h), at(b, h), N.toArray(), top, top, top, id);
      this.tri(at(a, 0), at(b, 0), at(b, h), s, bot, bot, top, id);
      this.tri(at(a, 0), at(b, h), at(a, h), s, bot, top, top, id);
    }
    return this;
  }

  geometry() {
    if (this.wait.length) this.flush();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (COMIC) g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.q, 1));
    g.setAttribute('aLayer', new THREE.Float32BufferAttribute(this.l, 2));
    return g;
  }
}

// Ludowa rozeta: kilka krążków i wieńców płatków, coraz mniejszych ku górze.
export function rosette(st, x, z, r, y, h, pal, petals = 8, rot = 0, n = 5) {
  st.sheet(n < 5 ? blob(r, r, x, z, null, 14) : scallop(r, petals * 2, 0.1, x, z), y, h, pal[0]);
  for (let i = 0; i < petals; i++) st.sheet(petal(r * 0.2, r * 0.92, r * 0.19, rot + i / petals * TAU, x, z, 1.5, n), y + h, h, pal[1]);
  for (let i = 0; i < petals; i++) st.sheet(petal(r * 0.2, r * 0.66, r * 0.11, rot + (i + 0.5) / petals * TAU, x, z, 1.3, n), y + h * 2, h, pal[2]);
  st.sheet(blob(r * 0.32, r * 0.32, x, z, null, n < 5 ? 8 : 16), y + h * 3, h, pal[3]);
  st.sheet(blob(r * 0.15, r * 0.15, x, z, null, 8), y + h * 4, h, pal[4]);
}

// ---------- materiał ----------
let grainTex;
function grain() {
  if (grainTex) return grainTex;
  const n = 128, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), im = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const v = 150 + Math.random() * 105; im.data.set([v, v, v, 255], i * 4); }
  g.putImageData(im, 0, 0);
  // włókna papieru
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * n, y = Math.random() * n, a = Math.random() * TAU, l = 4 + Math.random() * 10;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(90,90,90,.25)';
    g.lineWidth = 0.7;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); }
  }
  grainTex = new THREE.CanvasTexture(cv);
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
  grainTex.generateMipmaps = true; grainTex.minFilter = THREE.LinearMipmapLinearFilter;
  return grainTex;
}

const BEND = /* glsl */`
  attribute vec2 aLayer;
  uniform vec2 uLean; uniform float uTwist, uSquash, uBoom, uTall;
  float h1(float n){ return fract(sin(n*91.17+3.1)*4375.5); }
  vec3 bend(vec3 p){
    float l = clamp(aLayer.x/uTall, 0., 1.2);
    p.y *= uSquash; p.xz *= 1. + (1.-uSquash)*.55*(1.-abs(l-.4));
    float a = uTwist*l*l; float c = cos(a), s = sin(a);
    p.xz = mat2(c,s,-s,c)*p.xz;
    p.xz += uLean*l*l;
    p.y -= dot(uLean,uLean)*.006*l;
    if(uBoom>0.){
      float id = aLayer.y, r = h1(id)*6.283, t = uBoom;
      float q = (h1(id+5.)-.5)*9.*t; c = cos(q); s = sin(q);
      vec3 o = vec3(0., aLayer.x, 0.); p -= o;
      p.xy = mat2(c,s,-s,c)*p.xy; p.xz = mat2(c,s,-s,c)*p.xz;
      p *= 1.-smoothstep(.55,1.,t);
      p += o + vec3(cos(r),0.,sin(r))*(60.+90.*h1(id+2.))*t;
      p.y += (150.+130.*h1(id+9.))*t - 260.*t*t;
    }
    return p;
  }`;

const SWAY = /* glsl */`
  uniform float uTime; uniform vec4 uWho[12]; ${COMIC ? 'uniform vec3 uPeek;' : ''}
  vec3 sway(vec3 w, float k){
    w.x += sin(uTime*1.6 + w.x*.02 + w.z*.03)*2.4*k;
    for(int i=0;i<12;i++){
      vec2 d = w.xz-uWho[i].xy; float q = length(d);
      float f = uWho[i].z*smoothstep(75.,10.,q)*k;
      w.xz += d/max(q,1.)*f*26.; w.y -= f*10.;
    }
    ${COMIC ? 'w.y *= mix(1., .22, smoothstep(135.,60.,distance(w.xz,uPeek.xy))*uPeek.z);' : ''}
    return w;
  }`;

// Komiks: dwa płaskie tony, a między nimi kropki rastra. Do alfy trafia numer obiektu i części dla ink.js.
function toon(s, kind) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart; flat varying float vPart; uniform float uObj;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPart = aPart + uObj;
      #ifdef USE_INSTANCING
        vPart += ${kind === 'bush' ? 'mod(float(gl_InstanceID),3.)*10./32.' : '2. + mod(float(gl_InstanceID),6.)'};
      #endif`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nflat varying float vPart; uniform float uDot, uMode; uniform vec3 uShadeTint;')
    .replace(/float gr = [^;]*;\s*diffuseColor.rgb \*= [^;]*;/, '')
    .replace(/if\(fract\(52[^;]*;/, '').replace(/if\(uGhost[^;]*;/, 'if(uGhost>0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35,.8,.95), .62);')
    .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n')
    .replace(/(vec3 outgoingLight = [^;]*;)/, `$1
      {
        vec3 base = diffuseColor.rgb;
        float k = dot(reflectedLight.directDiffuse, vec3(1.))/max(.001, dot(base, vec3(1.)));
        vec2 q = mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy/uDot;
        float shade = 1.-smoothstep(${kind === 'static' ? '.12,.4' : '.0,.4'},k), dd = length(fract(q)-.5);
        float m = smoothstep(-.07,.07, shade*.78-dd);
        if(uMode > .5) m = 1.-smoothstep(.2,.26,k);
        outgoingLight = mix(base, base*uShadeTint+vec3(.004,0.,.02), m);
        ${kind === 'hero' ? `vec3 hv = normalize(directionalLights[0].direction + normalize(vViewPosition));
        outgoingLight = mix(outgoingLight, vec3(1.), step(.978, dot(normalize(vNormal), hv))*step(.4,k)*step(.06, dot(base,vec3(1.)))*.75);` : ''}
      }`)
    .replace('#include <dithering_fragment>', 'gl_FragColor.a = vPart;');
}

// kind: 'static' | 'hero' | 'bush'
export function paperMaterial(kind = 'static', uniforms = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const u = { uGrain: { value: COMIC ? null : grain() }, uDot: dots, uMode: shadeMode, uShadeTint: shadeTint, uObj: { value: 0 }, ...uniforms };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vG; varying vec3 vWp;\n${kind === 'hero' ? BEND : ''}${kind === 'bush' ? SWAY : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vG = position;
        ${kind === 'hero' ? 'transformed = bend(transformed);' : ''}`)
      .replace('#include <project_vertex>', `
        vec4 wp_ = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix*wp_;
        #endif
        ${kind === 'bush' ? 'wp_.xyz = sway(wp_.xyz, clamp(position.y/30.,0.,1.));' : ''}
        ${kind === 'hero' ? '' : 'vG = wp_.xyz;'}
        vWp = (modelMatrix*wp_).xyz;
        vec4 mvPosition = modelViewMatrix*wp_;
        gl_Position = projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vG; varying vec3 vWp; uniform sampler2D uGrain;
        ${kind === 'hero' ? 'uniform float uFlash; uniform float uGhost; uniform vec4 uTint;' : ''}${kind === 'bush' ? 'uniform vec3 uPeek;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${kind === 'bush' ? `{
          float q = distance(vWp.xz, uPeek.xy);
          float keep = mix(1., smoothstep(55.,125.,q)*.75+.25, uPeek.z);
          if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))) > keep) discard;
        }` : ''}
        ${kind === 'hero' ? 'if(uGhost>.0 && mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<uGhost) discard;' : ''}
        float gr = texture2D(uGrain, (vG.xz+vec2(vG.y*.7,vG.y))*${kind === 'hero' ? '.022' : '.0105'}).r;
        diffuseColor.rgb *= .78 + .3*gr;`)
      .replace('#include <opaque_fragment>', `${kind === 'hero' ? 'outgoingLight = mix(outgoingLight, uTint.rgb, uTint.a); outgoingLight = mix(outgoingLight, vec3(1.), uFlash);' : ''}\n#include <opaque_fragment>`);
  };
  if (COMIC) { const paper = m.onBeforeCompile; m.onBeforeCompile = s => { paper(s); toon(s, kind); }; }
  m.customProgramCacheKey = () => 'paper-' + kind;
  return m;
}

export function bendDepthMaterial(uniforms) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + BEND)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = bend(transformed);');
  };
  m.customProgramCacheKey = () => 'paper-depth';
  return m;
}
