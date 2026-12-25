// Styl komiksowy: scena trafia najpierw do bufora, a potem dostaje kontury tuszem.
// W kanale alfa materiały zapisują numer obiektu (część całkowita) i numer części (ułamek):
// różne obiekty rozdziela gruba linia, różne kolory w obrębie obiektu cienka.
import * as THREE from 'three';
import { dots, shadeMode, shadeTint } from './paper.js';

// Odmiany komiksu. key trafia do body[data-look], n do shadera, mode i tint sterują cieniem.
export const LOOKS = [
  { key: 'klasyk', name: 'Klasyk', mode: 0, tint: [0.5, 0.4, 0.74] },
  { key: 'noir', name: 'Noir', mode: 1, tint: [0.1, 0.1, 0.1] },
  { key: 'manga', name: 'Manga', mode: 1, tint: [0.36, 0.36, 0.36] },
  { key: 'gazeta', name: 'Stary druk', mode: 1, tint: [0.5, 0.42, 0.5] },
  { key: 'neon', name: 'Neon', mode: 1, tint: [0.3, 0.16, 0.7] },
  { key: 'kreska', name: 'Czysta kreska', mode: 1, tint: [0.66, 0.66, 0.82] },
];

export class Ink {
  constructor(r) {
    this.r = r;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.u = { tMap: { value: this.rt.texture }, uS: { value: 1 }, uSize: { value: new THREE.Vector2() }, uImpact: { value: 0 }, uSeed: { value: 0 }, uLook: { value: 0 }, uTime: { value: 0 }, uOff: { value: new THREE.Vector2() } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */`
        uniform sampler2D tMap; uniform vec2 uSize; uniform float uS, uImpact, uSeed, uLook, uTime;
        float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float id(vec2 p){ return texture2D(tMap, clamp(p/uSize, vec2(.001), vec2(.999))).a; }
        float dotg(vec2 q, float a, float cell){ float c=cos(a), s=sin(a); return length(fract(mat2(c,s,-s,c)*q/cell)-.5); }
        vec3 tex(vec2 p){ return texture2D(tMap, clamp(p/uSize, vec2(.001), vec2(.999))).rgb; }
        float lumi(vec3 c){ return sqrt(max(0.,dot(c, vec3(.21,.72,.07)))); }
        vec3 grade(vec3 col, vec2 p, vec2 q, float obj){
          float l = lumi(col), ground = step(obj, 1.5);
          if(uLook < 1.5){ // noir: noc, światło latarni, jeden kolor
            float red = smoothstep(.22,.4,col.r-max(col.g,col.b)*1.35)*(1.-ground)*step(max(col.g,col.b),.16);
            float hatch = step(.5, fract((q.x+q.y)/5.)), t;
            if(ground > .5) t = l>.88 ? .3 : l>.8 ? .07 : l>.6 ? .026 : l>.42 ? .012 : .002;
            else t = l>.72 ? .86 : l>.5 ? .4 : l>.3 ? mix(.03,.24,hatch) : .008;
            if(obj > 11.9 && obj < 13.) t *= .3; // żywopłoty w półmroku
            vec3 c = mix(vec3(t), vec3(.72,.006,.012), red);
            float lane = floor((q.x - q.y*.16)*.5), r = fract(q.y*.0042 + uTime*1.7 + h(vec2(lane,3.)));
            return c + .2*step(.9,r)*step(.86,h(vec2(lane,floor(uTime*1.7+h(vec2(lane,3.))+q.y*.0042))));
          }
          if(uLook < 2.5){ // manga: czerń, biel i rastry
            float v = ground > .5 ? min(1., l*1.55) : pow(l,.72); v = floor(v*5.+.4)/5.;
            float d = dotg(q, .785, 4.1), R = sqrt(max(0.,1.-v))*.62;
            return v < .22 ? vec3(.008) : vec3(mix(.92, .008, smoothstep(.07,-.07, d-R)*step(v,.93)));
          }
          if(uLook < 3.5){ // stary druk: cztery farby, nierówny pasek, żółty papier
            vec3 c = 1.-pow(vec3(tex(p+vec2(1.6,.6)*uS).r, tex(p+vec2(-1.2,1.1)*uS).g, tex(p).b), vec3(.4545));
            c = smoothstep(.04,.86,c);
            vec3 R = sqrt(c)*.74, e = vec3(dotg(q,.26,4.4), dotg(q,1.31,4.4), dotg(q,0.,4.4)), m = smoothstep(.09,-.09, e-R);
            vec3 ink = mix(vec3(1.), vec3(.01,.36,.72), m.r)*mix(vec3(1.), vec3(.84,.03,.16), m.g)*mix(vec3(1.), vec3(1.,.72,.02), m.b);
            return ink*vec3(.93,.83,.62)*(.9+.14*n(q*.6));
          }
          if(uLook < 4.5){ // neon: przesunięte kolory i noc w fioletach
            vec3 s = vec3(tex(p+vec2(2.6,0.)*uS).r, col.g, tex(p-vec2(2.6,0.)*uS).b); float v = lumi(s);
            vec3 g = v<.5 ? mix(vec3(.008,.002,.05), vec3(.16,.012,.42), v*2.) : mix(vec3(.16,.012,.42), vec3(.02,.72,.9), v*2.-1.);
            if(ground > .5){ vec3 w = g*g*.5 + vec3(.012,.002,.045); float dd = dotg(q,.785,9.); return w + vec3(.07,.0,.16)*step(dd, .1+.2*n(q*.006+uTime*.12)); }
            float mx = max(s.r,max(s.g,s.b)), mn = min(s.r,min(s.g,s.b)); vec3 sat = mix(vec3(mx), (s-mn)/max(.02,mx-mn)*mx, .9);
            sat = mix(sat, vec3(sat.r, sat.g*.62, max(sat.b, sat.r*.55)), .7); return mix(sat*.86, g, .16);
          }
          // czysta kreska: spokojne, lekko przygaszone barwy
          return mix(mix(vec3(l*l), col, .92), vec3(.95,.9,.78), .1*smoothstep(.16,.5,l));
        }
        void main(){
          vec2 p = gl_FragCoord.xy, q = p/uS;
          // ręka rysownika: linia lekko drży i zmienia grubość
          float calm = step(4.5,uLook);
          vec2 w = p + (vec2(n(q*.045), n(q*.045+31.7))-.5)*2.4*uS*(1.-calm);
          float press = mix(.7 + .75*n(q*.018+9.), .58, calm), a0 = id(w), big = 0., thin = 0.;
          for(int i=0;i<14;i++){
            float a = float(i)*.4488; vec2 d = vec2(cos(a),sin(a))*uS;
            float b = id(w + d*2.*press), c = id(w + d*.95);
            big += step(.5, abs(floor(b+.004)-floor(a0+.004)));
            thin += step(.012, abs(c-a0));
          }
          float ink = max(smoothstep(.04,.2,big/14.), smoothstep(.06,.3,thin/14.)*.92);
          vec3 line = vec3(.006,.004,.012), col = tex(p);
          if(uLook > .5) col = grade(col, p, q, a0);
          // w nocy sylwetki obrysowuje światło, nie cień
          if(uLook > .5 && uLook < 1.5) line = mix(line, vec3(.62), step(a0,1.5)*step(.04,big/14.));
          if(uLook > 3.5 && uLook < 4.5 && big > 0.) line = mix(vec3(1.,.02,.42), vec3(.02,.85,1.), smoothstep(.35,.65,n(q*.012+uTime*.1)));
          if(uLook > 4.5) line = vec3(.035,.025,.05);
          if(uLook > 2.5 && uLook < 3.5) line = vec3(.03,.02,.035);
          col = mix(col, line, ink);
          // linie uderzenia zbiegają się do środka
          if(uImpact > 0.){
            vec2 k = (p/uSize-.5)*vec2(uSize.x/uSize.y,1.); float r = length(k), a = atan(k.y,k.x);
            float s = floor(a*15. + uSeed), e = h(vec2(s,uSeed)), f = abs(fract(a*15.+uSeed)-.5)*2.;
            float ray = step(f, smoothstep(.42+e*.35, 1.15, r)*uImpact*1.6)*step(.35,e);
            col = mix(col, e > .7 ? vec3(1.) : vec3(.006,.004,.012), ray);
          }
          gl_FragColor = vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    });
    this.scene = new THREE.Scene();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const q = new THREE.Mesh(g, m); q.frustumCulled = false; this.scene.add(q);
    this.cam = new THREE.Camera();
  }
  set(i) { const l = LOOKS[i]; this.look = i; this.u.uLook.value = i; shadeMode.value = l.mode; shadeTint.value.set(...l.tint); document.body.dataset.look = l.key; return l; }
  // w, h w pikselach urządzenia; s = ile pikseli ma jeden piksel CSS
  draw(scene, cam, w, h, s) {
    w = Math.floor(w); h = Math.floor(h);
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    this.u.uSize.value.set(w, h); this.u.uS.value = s; dots.value = 5.2 * s;
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam);
    this.r.setRenderTarget(null); this.r.render(this.scene, this.cam);
  }
}
