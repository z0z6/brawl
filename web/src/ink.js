// Czysta kreska: scena trafia najpierw do bufora, a potem dostaje kontury tuszem.
// W kanale alfa materiały zapisują numer obiektu (część całkowita) i numer części (ułamek):
// różne obiekty rozdziela gruba linia, różne kolory w obrębie obiektu cienka.
import * as THREE from 'three';
export class Ink {
  constructor(r) {
    this.r = r;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.u = { tMap: { value: this.rt.texture }, uS: { value: 1 }, uSize: { value: new THREE.Vector2() }, uImpact: { value: 0 }, uSeed: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */`
        uniform sampler2D tMap; uniform vec2 uSize; uniform float uS, uImpact, uSeed;
        float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85); }
        vec4 tex(vec2 p){ return texture2D(tMap, clamp(p/uSize, vec2(.001), vec2(.999))); }
        void main(){
          vec2 p = gl_FragCoord.xy; vec4 c = tex(p);
          float big = 0., thin = 0.;
          for(int i=0;i<14;i++){
            float a = float(i)*.4488; vec2 d = vec2(cos(a),sin(a))*uS;
            big += step(.5, abs(floor(tex(p + d*1.16).a+.004)-floor(c.a+.004)));
            thin += step(.012, abs(tex(p + d*.95).a-c.a));
          }
          float ink = max(smoothstep(.04,.2,big/14.), smoothstep(.06,.3,thin/14.)*.92);
          // spokojne, lekko przygaszone barwy; czerń zostaje czernią
          float l = sqrt(max(0.,dot(c.rgb, vec3(.21,.72,.07))));
          vec3 col = mix(mix(vec3(l*l), c.rgb, .92), vec3(.95,.9,.78), .1*smoothstep(.16,.5,l));
          col = mix(col, vec3(.035,.025,.05), ink);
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
    this.u.uSize.value.set(w, h); this.u.uS.value = s;
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam);
    this.r.setRenderTarget(null); this.r.render(this.scene, this.cam);
  }
}
