// Arena: podłoga, ściany, krzaki, otoczenie i kisiel. Wszystko powstaje z kodu przy starcie meczu.
import * as THREE from 'three';
import { WORLD } from './game.js';
import { C, TAU, star, Stack, toonMaterial } from './shapes.js';
import { comicFloor, comicWall, comicCity, comicTuft } from './comic.js';

const MID = WORLD / 2;
const rand = seed => () => { seed = Math.imul(seed ^ seed >>> 15, 1 | seed) + 0x6D2B79F5 | 0; return ((seed ^ seed >>> 14) >>> 0) / 4294967296; };

const solid = (st, mat, cast = true) => {
  const m = new THREE.Mesh(st.geometry(), mat);
  m.castShadow = cast; m.receiveShadow = true;
  return m;
};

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
    this.mat = toonMaterial('static');
    this.bushMat = toonMaterial('bush', shared);
    scene.add(solid(comicFloor(), this.mat, false), solid(comicCity(), this.mat));
    this.match = new THREE.Group();
    scene.add(this.match);

    this.tufts = [0, 1, 2].map(comicTuft);
    this.tuftShadow = new Stack().sheet(star(38, 5, 0.6), 6, 3, C.ink).sheet(star(26, 5, 0.6), 26, 3, C.ink);
    this.shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    this.kisiel = this.makeKisiel(shared.uTime);
    scene.add(this.kisiel);
  }

  rebuild(game) {
    for (const o of this.match.children) o.geometry.dispose();
    this.match.clear();
    game.walls.slice(4).forEach((w, i) => this.match.add(solid(comicWall(w, i), this.mat)));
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
    const A = 200, K = 26, pos = [], idx = [];
    for (let k = 0; k <= K; k++) for (let a = 0; a <= A; a++) pos.push(a / A * TAU, k / K, 0);
    for (let k = 0; k < K; k++) for (let a = 0; a < A; a++) { const i = k * (A + 1) + a; idx.push(i, i + 1, i + A + 1, i + 1, i + A + 2, i + A + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime, uR: { value: 1300 } }, transparent: true, side: THREE.DoubleSide,
      // alfa w buforze to numer obiektu, więc kisiel jej nie rusza
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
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
          float a = hgt(vW.xz), w = 5.+3.*n(vW.xz*.03);
          vec3 c = a>.62 ? vec3(1.,.16,.3) : vec3(.86,.012,.1);
          vec2 g = mat2(.7071,-.7071,.7071,.7071)*vW.xz/15.;
          if(a<.5) c = mix(c, vec3(.5,0.,.12), step(length(fract(g)-.5), (.5-a)*1.15));
          if(abs(a-.62)<.014) c = vec3(.01,.004,.02);
          if(a>.86) c = vec3(1.,.93,.95);
          if(vD < w+13. && vD > w+4. && n(vW.xz*.02+uTime*.2)>.42) c = vec3(1.,.93,.95);
          if(vD < w) c = vec3(.01,.004,.02);
          gl_FragColor = vec4(c,1.);
        }`,
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false; m.renderOrder = 2;
    return m;
  }
}
