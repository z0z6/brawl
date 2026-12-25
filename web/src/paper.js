// Papier: kolory, wycinanie kształtów, składanie arkuszy w stosy i materiał.
import * as THREE from 'three';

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
  constructor() { this.p = []; this.n = []; this.c = []; this.l = []; this.height = 1; this.count = 0; }

  tri(a, b, c, n, ca, cb, cc, id) {
    this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n); this.c.push(...ca, ...cb, ...cc);
    for (const v of [a, b, c]) this.l.push(v[1], id);
  }

  // Jeden arkusz: górna powierzchnia i brzeg. Brzeg jest jaśniejszy u góry i ciemny u dołu,
  // dzięki czemu warstwy odcinają się od siebie bez dodatkowych świateł.
  sheet(contour, y, h, color, { holes = [], shade = 1, low = 0.5, flat = false, id = this.count++ } = {}) {
    const v2 = pts => pts.map(p => new THREE.Vector2(p[0], p[1]));
    const area = pts => THREE.ShapeUtils.area(v2(pts));
    const outer = area(contour) < 0 ? contour.slice().reverse() : contour;
    const hs = holes.map(o => (area(o) > 0 ? o.slice().reverse() : o));
    const all = [outer, ...hs].flat();
    col.set(color);
    const top = [col.r * shade, col.g * shade, col.b * shade];
    const edge = top.map(v => v + (1 - v) * 0.16);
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
        this.n.push(...n0, ...n0, ...n1, ...n0, ...n1, ...n1);
        this.c.push(...bot, ...edge, ...edge, ...bot, ...edge, ...bot);
        for (const v of [y, y + h, y + h, y, y + h, y]) this.l.push(v, id);
      }
    }
    this.height = Math.max(this.height, y + h);
    return this;
  }

  // krążek ustawiony dowolnie w przestrzeni (oczy, nosy)
  disc(cx, cy, cz, nx, ny, nz, r, h, color, id = this.count++, n = 18) {
    const N = new THREE.Vector3(nx, ny, nz).normalize();
    const U = new THREE.Vector3(0, 1, 0).cross(N).normalize(), V = N.clone().cross(U);
    col.set(color);
    const top = [col.r, col.g, col.b], bot = top.map(v => v * 0.55);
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
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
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
  uniform float uTime; uniform vec4 uWho[12];
  vec3 sway(vec3 w, float k){
    w.x += sin(uTime*1.6 + w.x*.02 + w.z*.03)*2.4*k;
    for(int i=0;i<12;i++){
      vec2 d = w.xz-uWho[i].xy; float q = length(d);
      float f = uWho[i].z*smoothstep(75.,10.,q)*k;
      w.xz += d/max(q,1.)*f*26.; w.y -= f*10.;
    }
    return w;
  }`;

// kind: 'static' | 'hero' | 'bush'
export function paperMaterial(kind = 'static', uniforms = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const u = { uGrain: { value: grain() }, ...uniforms };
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
