// Styl komiksowy: scena trafia najpierw do bufora, a potem dostaje kontury tuszem.
// W kanale alfa materiały zapisują numer obiektu (część całkowita) i numer części (ułamek):
// różne obiekty rozdziela gruba linia, różne kolory w obrębie obiektu cienka.
import * as THREE from 'three';
import { dots } from './paper.js';

export class Ink {
  constructor(r) {
    this.r = r;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.u = { tMap: { value: this.rt.texture }, uS: { value: 1 }, uSize: { value: new THREE.Vector2() }, uImpact: { value: 0 }, uSeed: { value: 0 }, uOff: { value: new THREE.Vector2() } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */`
        uniform sampler2D tMap; uniform vec2 uSize; uniform float uS, uImpact, uSeed;
        float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float id(vec2 p){ return texture2D(tMap, clamp(p/uSize, vec2(.001), vec2(.999))).a; }
        void main(){
          vec2 p = gl_FragCoord.xy, q = p/uS;
          // ręka rysownika: linia lekko drży i zmienia grubość
          vec2 w = p + (vec2(n(q*.045), n(q*.045+31.7))-.5)*2.4*uS;
          float press = .7 + .75*n(q*.018+9.), a0 = id(w), big = 0., thin = 0.;
          for(int i=0;i<14;i++){
            float a = float(i)*.4488; vec2 d = vec2(cos(a),sin(a))*uS;
            float b = id(w + d*2.*press), c = id(w + d*.95);
            big += step(.5, abs(floor(b+.004)-floor(a0+.004)));
            thin += step(.012, abs(c-a0));
          }
          float ink = max(smoothstep(.04,.2,big/14.), smoothstep(.06,.3,thin/14.)*.92);
          vec3 col = mix(texture2D(tMap, p/uSize).rgb, vec3(.006,.004,.012), ink);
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
  // w, h w pikselach urządzenia; s = ile pikseli ma jeden piksel CSS
  draw(scene, cam, w, h, s) {
    w = Math.floor(w); h = Math.floor(h);
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    this.u.uSize.value.set(w, h); this.u.uS.value = s; dots.value = 5.2 * s;
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam);
    this.r.setRenderTarget(null); this.r.render(this.scene, this.cam);
  }
}
