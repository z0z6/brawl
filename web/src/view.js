// Scena, światło, kamera. Zamienia stan gry (game.js) na obraz.
import * as THREE from 'three';
import { WORLD, MENU, PLAY } from './game.js';
import { C, TAU, blob, scallop, petal, Stack, paperMaterial } from './paper.js';
import { HEROES, HeroView } from './heroes.js';
import { World } from './world.js';
import { Fx } from './fx.js';
import * as audio from './audio.js';

const V = new THREE.Vector3();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function lights(scene) {
  const sun = new THREE.DirectionalLight('#fff1d6', 3.1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -980, right: 980, top: 760, bottom: -760, near: 10, far: 2600 });
  sun.shadow.bias = -0.0012; sun.shadow.normalBias = 1.2; sun.shadow.radius = 3;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#cfe8ff', '#7a4a8a', 1.55));
  return sun;
}

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.setClearColor('#5a35d0');
    this.scale = 1; this.slow = 0; this.t = 0; this.shake = 0;
    this.shared = { uTime: { value: 0 }, uPeek: { value: new THREE.Vector3() }, uWho: { value: Array.from({ length: 7 }, () => new THREE.Vector4()) } };

    this.scene = new THREE.Scene();
    this.sun = lights(this.scene);
    this.cam = new THREE.PerspectiveCamera(30, 1, 60, 5200);
    this.world = new World(this.scene, this.shared);
    this.fx = new Fx(this.scene);
    this.heroes = []; this.kinds = [0, 1, 2, 3, 4, 5, 6];
    this.look = new THREE.Vector2(WORLD / 2, WORLD / 2);
    this.buildMenu();
    this.resize();
  }

  buildMenu() {
    const s = this.menu = new THREE.Scene();
    s.background = new THREE.Color('#e8175d');
    const sun = lights(s); sun.position.set(-420, 700, 520); sun.target.position.set(0, 40, 0);
    Object.assign(sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420 }); sun.shadow.camera.updateProjectionMatrix();
    const mat = paperMaterial('static');
    // wielka obracająca się gwiazda za bohaterem
    this.wheels = [];
    const wheel = (z, fill, sh = true) => { const st = new Stack(); fill(st); const m = new THREE.Mesh(st.geometry(), mat); m.castShadow = m.receiveShadow = sh; m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.position.set(0, 85, z); g.add(m); s.add(g); this.wheels.push(g); };
    wheel(-330, st => { for (let i = 0; i < 20; i++) st.sheet(petal(120, 900, 78, i / 20 * TAU, 0, 0, 0.8), i % 2 ? 0 : 8, 6, i % 2 ? '#c90f4c' : '#ff3f7f'); }, false);
    wheel(-270, st => { st.sheet(scallop(262, 28, 0.07), 0, 8, C.ink); for (let i = 0; i < 14; i++) st.sheet(petal(80, 248, 30, i / 14 * TAU, 0, 0, 1.5), 8, 7, i % 2 ? C.marigold : C.lemon); });
    wheel(-240, st => { for (let i = 0; i < 14; i++) st.sheet(petal(60, 214, 14, (i + 0.5) / 14 * TAU, 0, 0, 1.4), 0, 6, i % 2 ? C.leaf : C.lime); st.sheet(scallop(140, 18, 0.1), 6, 8, C.cobalt); st.sheet(scallop(118, 18, 0.1), 14, 7, C.sky); });
    const ped = new Stack();
    [[104, C.ink], [100, C.violet], [90, C.cobalt], [84, C.sky], [74, C.cream], [69, C.marigold], [60, C.orange]].forEach(([r, c], i) => ped.sheet(i % 2 ? blob(r * 1.12, r * 1.12, 0, 0, null, 48) : scallop(r * 1.12, 22, 0.05), -56 + i * 8, 8, c));
    const pm = new THREE.Mesh(ped.geometry(), mat); pm.castShadow = pm.receiveShadow = true; s.add(pm); this.pedestal = pm;
    this.mcam = new THREE.PerspectiveCamera(28, 1, 20, 3000);
    this.menuHeroes = {}; this.spin = 0;
  }

  showHero(kind) {
    for (const h of Object.values(this.menuHeroes)) h.mesh.visible = false;
    let h = this.menuHeroes[kind];
    if (!h) { h = this.menuHeroes[kind] = new HeroView(kind); h.mesh.scale.setScalar(1.75); this.menu.add(h.mesh); }
    h.reset(0, 0, Math.PI / 2 + 0.35); h.sq = 0.55; h.sqv = 6; h.lvx = 160; h.tw = -1.6;
    this.menuHero = h; this.spin = 0;
  }

  newMatch(game, kind) {
    const rest = HEROES.map((_, i) => i).filter(i => i !== kind).sort(() => Math.random() - 0.5);
    this.kinds = [kind, ...rest];
    for (const h of this.heroes) { this.scene.remove(h.mesh); h.mesh.material.dispose(); h.mesh.customDepthMaterial.dispose(); }
    this.heroes = game.brawlers.map(b => { const h = new HeroView(this.kinds[b.id]); h.reset(b.x, b.y, b.angle); h.mesh.scale.setScalar(1.2); this.scene.add(h.mesh); return h; });
    this.world.rebuild(game); this.fx.reset();
    this.look.set(game.player.x, game.player.y); this.shake = 0;
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.w = w; this.h = h;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * this.scale);
    this.r.setSize(w, h, false);
    const a = w / h;
    this.cam.aspect = a; this.cam.updateProjectionMatrix();
    // widać ok. 720 jednostek w pionie, tak jak w oryginale; na wąskim ekranie kamera się oddala
    this.dist = 1130 * Math.max(1, 0.95 / a);
    const m = this.mcam, wide = a > 1.15;
    m.aspect = a;
    m.setViewOffset(w, h, wide ? -w * 0.2 : 0, wide ? 0 : h * 0.1, w, h);
    m.position.set(0, 175, 560 * (wide ? 1 : Math.max(1.12, 0.84 / a))); m.lookAt(0, 52, 0);
  }

  // Gdy telefon nie wyrabia, zmniejszamy rozdzielczość, a nie liczbę efektów.
  adapt(ms) {
    this.slow = this.slow * 0.95 + ms * 0.05;
    this.cool = (this.cool || 0) - ms;
    if (this.slow > 21 && this.scale > 0.5 && this.cool <= 0) {
      this.scale *= 0.85; this.cool = 1500; this.slow = 16; this.resize();
      if (this.scale < 0.62 && this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    }
  }

  near(x, y) { return Math.max(0, 1 - Math.hypot(x - this.look.x, y - this.look.y) / 950); }

  handle(game, hud) {
    const p = game.player;
    for (const e of game.events) {
      const v = e.who && this.heroes[e.who.id], c = e.who && HEROES[this.kinds[e.who.id]].color;
      switch (e.type) {
        case 'shoot':
          v.push(-Math.cos(e.angle) * 150, -Math.sin(e.angle) * 150); v.squash(-2.6);
          this.fx.burst(e.x + Math.cos(e.angle) * 50, 28, e.y + Math.sin(e.angle) * 50, 5, [c, C.cream, C.lemon], { speed: 230, up: 70, dir: e.angle, spread: 1 });
          audio.play('shoot', this.near(e.x, e.y)); break;
        case 'super':
          v.squash(-7); this.fx.wave(e.x, e.y, 330, c); this.fx.burst(e.x, 40, e.y, 34, [c, C.cream, C.lemon, C.cerise, C.sky], { speed: 380, up: 260 });
          this.bump(this.near(e.x, e.y) * 13); audio.play('super', this.near(e.x, e.y)); break;
        case 'hit': {
          const l = Math.hypot(e.vx, e.vy) || 1, src = HEROES[this.kinds[e.src.id]].color;
          v.push(e.vx / l * 260, e.vy / l * 260); v.squash(-2); v.pop = 1;
          this.fx.burst(e.x, 34, e.y, 6, [c, src, C.cream], { speed: 190, up: 150, dir: Math.atan2(e.vy, e.vx), spread: 2.4 });
          if (e.who === p) { audio.play('hurt'); this.bump(6); hud.hurt(); } else audio.play('hit', this.near(e.x, e.y));
          if (e.src === p || e.who === p) hud.damage(e.who, e.dmg, e.who === p);
          break;
        }
        case 'wall': this.fx.burst(e.x, 26, e.y, 3, [c, C.cream], { speed: 110, up: 110 }); audio.play('wall', this.near(e.x, e.y)); break;
        case 'fizzle': this.fx.burst(e.x, 20, e.y, 1, [c], { speed: 50, up: 40 }); break;
        case 'pickup': v.squash(3.6); this.fx.burst(e.x, 24, e.y, 10, [C.lemon, C.marigold, C.cream], { speed: 130, up: 220 }); audio.play('pickup', this.near(e.x, e.y)); break;
        case 'kill': {
          v.boom = 0; this.fx.wave(e.x, e.y, 150, C.cream);
          this.fx.burst(e.x, 40, e.y, 46, [c, C.cream, C.lemon, C.cerise, C.lime, C.sky], { speed: 280, up: 330 });
          this.bump(this.near(e.x, e.y) * 10); audio.play('kill', this.near(e.x, e.y)); hud.kill(e.who); break;
        }
        case 'empty': audio.play('empty'); hud.empty(); break;
        case 'superReady': audio.play('ready'); break;
        case 'won': audio.play('won'); this.fx.burst(p.x, 60, p.y, 160, [C.cerise, C.lemon, C.lime, C.sky, C.cream, C.orange], { speed: 420, up: 520 }); break;
        case 'lost': audio.play('lost'); break;
      }
    }
    game.events.length = 0;
  }
  bump(v) { if (!calm) this.shake = Math.min(18, this.shake + v); }

  visible(game, b) {
    const p = game.player;
    return b.alive && (b.isPlayer || !b.inBush || !p.alive || Math.hypot(b.x - p.x, b.y - p.y) <= 220);
  }

  render(game, dt, aim, hud) {
    this.t += dt; const t = this.t;
    if (game.state === MENU) return this.renderMenu(dt, t);
    this.shared.uTime.value = t;
    this.handle(game, hud);
    const p = game.player;

    game.brawlers.forEach((b, i) => {
      const h = this.heroes[i], seen = this.visible(game, b);
      h.sync(b.x, b.y, b.angle, dt, t);
      if (h.boom < 0) h.mesh.visible = seen;
      h.pop = Math.max(0, h.pop - dt * 7);
      if (h.boom < 0) h.u.uFlash.value = h.pop * 0.6;
      h.u.uGhost.value = b.isPlayer && b.inBush ? 0.9 : 0;
      this.shared.uWho.value[i].set(b.x, b.y, seen ? 1 : 0, 0);
    });
    this.shared.uPeek.value.set(p.x, p.y, p.alive ? 1 : 0);
    this.world.kisiel.material.uniforms.uR.value = game.zoneR;
    this.fx.sync(game, this.kinds, dt, t);
    this.fx.setAim(game, p.alive ? aim : null);
    this.fx.ring.visible = p.alive; this.fx.ring.position.set(p.x, 9, p.y); this.fx.ring.rotation.y = t * 0.6;

    // kamera
    const halfH = 360 * this.dist / 1130, halfW = halfH * this.cam.aspect, lim = (v, half) => {
      const lo = -60 + half, hi = WORLD + 60 - half; return lo > hi ? WORLD / 2 : Math.max(lo, Math.min(hi, v));
    };
    const k = Math.min(1, dt * 9);
    this.look.x += (lim(p.x, halfW) - this.look.x) * k; this.look.y += (lim(p.y, halfH) - this.look.y) * k;
    this.shake *= Math.exp(-dt * 7);
    const sx = Math.sin(t * 71) * this.shake, sz = Math.cos(t * 57) * this.shake, pitch = 0.98;
    this.cam.position.set(this.look.x + sx, Math.sin(pitch) * this.dist, this.look.y + Math.cos(pitch) * this.dist + sz);
    this.cam.lookAt(this.look.x + sx, 0, this.look.y + sz);
    this.cam.updateMatrixWorld();
    const gx = Math.round(this.look.x / 8) * 8, gz = Math.round(this.look.y / 8) * 8;
    this.sun.target.position.set(gx, 0, gz); this.sun.position.set(gx - 760, 1150, gz + 160);
    this.r.render(this.scene, this.cam);
  }

  renderMenu(dt, t) {
    const h = this.menuHero;
    if (h) {
      this.spin *= Math.exp(-dt * 1.5);
      const a = Math.PI / 2 + 0.35 + Math.sin(t * 0.7) * 0.3 + (this.turn || 0);
      h.sync(0, 0, a, dt, t);
    }
    this.wheels.forEach((w, i) => { w.rotation.z = t * [0.03, -0.07, 0.1][i] * (calm ? 0 : 1); });
    this.r.render(this.menu, this.mcam);
  }

  // punkt świata → piksele ekranu
  project(x, y, z) { V.set(x, y, z).project(this.cam); return [(V.x + 1) / 2 * this.w, (1 - V.y) / 2 * this.h]; }
  ground(px, py) {
    V.set(px / this.w * 2 - 1, 1 - py / this.h * 2, 0.5).unproject(this.cam).sub(this.cam.position);
    const k = -(this.cam.position.y - 24) / V.y;
    return [this.cam.position.x + V.x * k, this.cam.position.z + V.z * k];
  }
}
