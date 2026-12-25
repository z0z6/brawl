// Scena, światło, kamera. Zamienia stan gry (game.js) na obraz.
import * as THREE from 'three';
import { WORLD, MENU, MAXB } from './game.js';
import { HERO, WEAPON, BOOST, RARITY } from './data.js';
import { C, TAU, blob, scallop, petal, Stack, paperMaterial, COMIC } from './paper.js';
import { Ink } from './ink.js';
import { comicStage } from './comic.js';
import { HeroView } from './heroes.js';
import { gunGeometry, SHOTS } from './props.js';
import { World } from './world.js';
import { Fx } from './fx.js';
import * as audio from './audio.js';

const V = new THREE.Vector3();
const shotSound = w => ({ tube: 'shoot', sling: 'twang', rifle: 'rattle', shotgun: 'boom', sniper: 'snap', launcher: 'thump', sprayer: 'spray', stapler: 'clack', wand: 'whoosh', hive: 'buzz' }[WEAPON[w].gun[0]]);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function lights(scene) {
  const sun = new THREE.DirectionalLight('#fff1d6', 3.1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -980, right: 980, top: 760, bottom: -760, near: 10, far: 2600 });
  sun.shadow.bias = -0.0012; sun.shadow.normalBias = 1.2; sun.shadow.radius = COMIC ? 0.6 : 3;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#cfe8ff', '#7a4a8a', 1.55));
  return sun;
}

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.setClearColor(COMIC ? '#2c2f7a' : '#5a35d0');
    this.ink = COMIC ? new Ink(this.r) : null; this.impact = 0;
    this.scale = 1; this.slow = 0; this.t = 0; this.shake = 0;
    this.shared = { uTime: { value: 0 }, uPeek: { value: new THREE.Vector3() }, uWho: { value: Array.from({ length: MAXB }, () => new THREE.Vector4()) } };

    this.scene = new THREE.Scene();
    this.sun = lights(this.scene);
    this.cam = new THREE.PerspectiveCamera(30, 1, 60, 5200);
    this.world = new World(this.scene, this.shared);
    this.fx = new Fx(this.scene);
    this.heroes = []; this.focus = null; this.thumbs = new Map();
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
    this.wheels = [];
    if (COMIC) this.comicMenu(s, mat); else this.paperMenu(s, mat);
    this.mcam = new THREE.PerspectiveCamera(28, 1, 20, 3000);
    this.menuHeroes = {}; this.spin = 0;
  }

  comicMenu(s, mat) {
    s.background = new THREE.Color('#ffd21f');
    const st = comicStage(), put = (k, z) => { const m = new THREE.Mesh(st[k].geometry(), mat); m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.position.set(0, 85, z); g.add(m); s.add(g); this.wheels.push(g); };
    put('rays', -330); put('boom', -280); put('inner', -250);
    const p = this.pedestal = new THREE.Mesh(st.ped.geometry(), mat); p.receiveShadow = true; s.add(p);
  }

  // wielka obracająca się gwiazda za bohaterem
  paperMenu(s, mat) {
    const wheel = (z, fill, sh = true) => { const st = new Stack(); fill(st); const m = new THREE.Mesh(st.geometry(), mat); m.castShadow = m.receiveShadow = sh; m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.position.set(0, 85, z); g.add(m); s.add(g); this.wheels.push(g); };
    wheel(-330, st => { for (let i = 0; i < 20; i++) st.sheet(petal(120, 900, 78, i / 20 * TAU, 0, 0, 0.8), i % 2 ? 0 : 8, 6, i % 2 ? '#c90f4c' : '#ff3f7f'); }, false);
    wheel(-270, st => { st.sheet(scallop(262, 28, 0.07), 0, 8, C.ink); for (let i = 0; i < 14; i++) st.sheet(petal(80, 248, 30, i / 14 * TAU, 0, 0, 1.5), 8, 7, i % 2 ? C.marigold : C.lemon); });
    wheel(-240, st => { for (let i = 0; i < 14; i++) st.sheet(petal(60, 214, 14, (i + 0.5) / 14 * TAU, 0, 0, 1.4), 0, 6, i % 2 ? C.leaf : C.lime); st.sheet(scallop(140, 18, 0.1), 6, 8, C.cobalt); st.sheet(scallop(118, 18, 0.1), 14, 7, C.sky); });
    const ped = new Stack();
    [[104, C.ink], [100, C.violet], [90, C.cobalt], [84, C.sky], [74, C.cream], [69, C.marigold], [60, C.orange]].forEach(([r, c], i) => ped.sheet(i % 2 ? blob(r * 1.12, r * 1.12, 0, 0, null, 48) : scallop(r * 1.12, 22, 0.05), -56 + i * 8, 8, c));
    const pm = new THREE.Mesh(ped.geometry(), mat); pm.castShadow = pm.receiveShadow = true; s.add(pm); this.pedestal = pm;
  }

  showHero(key, weapon = 'tuba') {
    let h = this.menuHeroes[key];
    if (this.menuHero === h && h) { h.setWeapon(weapon); return; }
    for (const q of Object.values(this.menuHeroes)) q.mesh.visible = false;
    if (!h) { h = this.menuHeroes[key] = new HeroView(key, weapon); this.menu.add(h.mesh); }
    h.setWeapon(weapon);
    // szerokie poroża i skrzydła mają się zmieścić na podeście
    h.mesh.scale.setScalar(Math.min(1.75, 158 / h.tall * 1.05));
    h.reset(0, 0, Math.PI / 2 + 0.35); h.sq = 0.55; h.sqv = 6; h.lvx = 160; h.tw = -1.6;
    this.menuHero = h; this.spin = 0;
  }

  // Miniatura postaci albo broni: rysujemy ją w rogu płótna i od razu kopiujemy do obrazka.
  thumb(kind, key) {
    const id = kind + key;
    if (this.thumbs.has(id)) return this.thumbs.get(id);
    if (!this.studio) {
      const s = this.studio = new THREE.Scene(), sun = lights(s);
      sun.position.set(-200, 420, 320); sun.castShadow = false;
      this.scam = new THREE.PerspectiveCamera(22, 1, 10, 2000);
    }
    const S = 168, pr = this.r.getPixelRatio(), item = kind === 'h' ? HERO[key] : WEAPON[key], bg = new THREE.Color(RARITY[item.rar].color).lerp(new THREE.Color('#ffffff'), 0.28);
    let obj, view = null;
    if (kind === 'h') { view = new HeroView(key, 'tuba'); view.gun.visible = false; obj = view.mesh; obj.rotation.y = -(Math.PI / 2 + 0.45); view.u.uSquash.value = 1; }
    else {
      // obok broni leży jej pocisk, bo to po nim najłatwiej ją rozpoznać
      const mat = paperMaterial('static'), gun = new THREE.Mesh(gunGeometry(key), mat), st = new Stack(); st.auto = COMIC; SHOTS[item.shot](st);
      const g = st.geometry(); g.computeBoundingSphere();
      const shot = new THREE.Mesh(g, mat); shot.scale.setScalar(21 / g.boundingSphere.radius); shot.position.set(8, 16, 30); shot.rotation.y = 0.3;
      gun.position.set(-34, 0, -30); obj = new THREE.Group(); obj.add(gun, shot); obj.rotation.y = 0.5;
    }
    this.studio.background = bg; this.studio.add(obj);
    if (kind === 'h') { const bb = view.mesh.geometry; bb.computeBoundingBox(); const d = Math.max(view.tall * 3.5, Math.max(bb.boundingBox.max.z, bb.boundingBox.max.x * 0.95) * 5.4, 200); this.scam.position.set(0, view.tall * 0.62 + d * 0.5, d * 0.86); this.scam.lookAt(0, view.tall * 0.52, 0); }
    else { this.scam.position.set(0, 165, 165); this.scam.lookAt(2, 14, 0); }
    this.r.setViewport(0, 0, S / pr, S / pr); this.r.setScissor(0, 0, S / pr, S / pr); this.r.setScissorTest(true);
    if (this.ink) { this.ink.u.uImpact.value = 0; this.ink.draw(this.studio, this.scam, S, S, 1.35); } else this.r.render(this.studio, this.scam);
    this.r.setScissorTest(false); this.r.setViewport(0, 0, this.w, this.h);
    this.studio.remove(obj);
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    cv.getContext('2d').drawImage(this.r.domElement, 0, this.r.domElement.height - S, S, S, 0, 0, S, S);
    const url = cv.toDataURL('image/webp', 0.86);
    view?.dispose();
    this.thumbs.set(id, url);
    return url;
  }

  newMatch(game) {
    for (const h of this.heroes) { this.scene.remove(h.mesh); h.dispose(); }
    this.heroes = [];
    for (const b of game.brawlers) this.cast(b);
    this.world.rebuild(game); this.fx.reset();
    this.focus = game.player;
    this.look.set(game.player.x, game.player.y); this.shake = 0;
  }
  // nowa postać na miejscu b.id: start meczu albo kolejny wróg w falach
  cast(b) {
    const old = this.heroes[b.id];
    if (old) { this.scene.remove(old.mesh); old.dispose(); }
    const h = this.heroes[b.id] = new HeroView(b.hero, b.weapon);
    h.reset(b.x, b.y, b.angle); h.mesh.scale.setScalar(1.2 * b.scale); h.size = b.scale; h.mesh.visible = b.alive;
    if (!b.alive) h.boom = 1;
    this.scene.add(h.mesh);
    return h;
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.w = w; this.h = h;
    this.r.setPixelRatio(Math.min(COMIC ? Math.max(1.5, devicePixelRatio || 1) : devicePixelRatio || 1, 2) * this.scale);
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
    if (this.slow > 21 && this.scale > (COMIC ? 0.68 : 0.5) && this.cool <= 0) {
      this.scale *= 0.85; this.cool = 1500; this.slow = 16; this.resize();
      if (this.scale < 0.62 && this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    }
  }

  near(x, y) { return Math.max(0, 1 - Math.hypot(x - this.look.x, y - this.look.y) / 950); }

  handle(game, hud) {
    const p = game.player, at = e => this.near(e.x, e.y);
    for (const e of game.events) {
      const b = e.who;
      let v = b && this.heroes[b.id];
      if (b && e.type !== 'kill' && (!v || v.key !== b.hero || v.size !== b.scale)) v = this.cast(b);
      const c = b && HERO[b.hero].color;
      if (COMIC) this.shout(e, p, hud, at(e));
      switch (e.type) {
        case 'shoot':
          v.push(-Math.cos(e.angle) * 150, -Math.sin(e.angle) * 150); v.squash(-2.6);
          this.fx.burst(e.x + Math.cos(e.angle) * 50, 28, e.y + Math.sin(e.angle) * 50, 5, [c, C.cream, C.lemon], { speed: 230, up: 70, dir: e.angle, spread: 1 });
          audio.play(shotSound(b.weapon), at(e)); break;
        case 'super': this.superFx(e, v, c); break;
        case 'hit': {
          const l = Math.hypot(e.vx, e.vy) || 1, src = HERO[e.src.hero].color;
          v.pop = 1;
          if (!e.dot) { v.push(e.vx / l * 260, e.vy / l * 260); v.squash(-2); }
          this.fx.burst(e.x, 34, e.y, e.dot ? 2 : 6, e.sh ? [C.sky, C.cobalt, C.cream] : [c, src, C.cream], { speed: 190, up: 150, dir: Math.atan2(e.vy, e.vx), spread: 2.4 });
          if (b === p) { audio.play(e.dot ? 'burn' : 'hurt'); if (!e.dot) this.bump(6); hud.hurt(); } else audio.play(e.dot ? 'burn' : 'hit', at(e));
          if (e.src === p || b === p) hud.damage(b, e.dmg, b === p);
          break;
        }
        case 'wall': this.fx.burst(e.x, 26, e.y, 3, [c, C.cream], { speed: 110, up: 110 }); audio.play('wall', at(e)); break;
        case 'fizzle': this.fx.burst(e.x, 20, e.y, 1, [c], { speed: 50, up: 40 }); break;
        case 'blast': this.fx.wave(e.x, e.y, e.r * 1.05, C.lemon); this.fx.burst(e.x, 24, e.y, 16, [C.red, C.orange, C.lemon, C.cream], { speed: 300, up: 260 }); this.bump(at(e) * 5); audio.play('blast', at(e)); break;
        case 'pop': this.fx.wave(e.x, e.y, 70, C.violet); this.fx.burst(e.x, 40, e.y, 14, [C.violet, C.lemon, C.cerise], { speed: 240, up: 200 }); audio.play('blast', at(e) * 0.7); break;
        case 'zap': this.fx.zap(e.x, e.y, e.x2, e.y2); audio.play('zap', at(e)); break;
        case 'pickup': v.squash(3.6); this.fx.burst(e.x, 24, e.y, 10, [C.lemon, C.marigold, C.cream], { speed: 130, up: 220 }); audio.play('pickup', at(e)); break;
        case 'crate': {
          const bo = BOOST[e.boost];
          v.squash(4); this.fx.burst(e.x, 34, e.y, 26, [C.violet, C.marigold, C.cerise, bo.color, C.cream], { speed: 230, up: 340 }); this.fx.wave(e.x, e.y, 90, bo.color);
          audio.play(e.boost === 'prank' ? 'prank' : 'crate', at(e)); if (b === p) hud.boost(bo, e.label); break;
        }
        case 'heal': v.squash(3); this.fx.burst(e.x, 30, e.y, 12, [C.lime, C.leaf, C.cream], { speed: 90, up: 300 }); audio.play('heal', at(e)); break;
        case 'revive': v.squash(6); this.fx.wave(e.x, e.y, 170, C.lemon); this.fx.burst(e.x, 40, e.y, 40, [C.lemon, C.cream, c], { speed: 250, up: 380 }); audio.play('ready', at(e)); if (b === p) hud.toast('Kopia zapasowa', 'Wstajesz jeszcze raz'); break;
        case 'spawn': v = this.cast(b); v.sq = 0.5; v.sqv = 7; this.fx.wave(e.x, e.y, b.scale > 1 ? 200 : 80, b.scale > 1 ? C.red : C.cream); this.fx.burst(e.x, 30, e.y, 12, [c, C.cream], { speed: 160, up: 220 }); if (b.scale > 1) { this.bump(9); audio.play('boss'); } break;
        case 'wave': hud.toast(e.boss ? 'Fala z bossem' : `Fala ${e.n}`, e.boss ? 'Trzymajcie się razem' : ''); audio.play(e.boss ? 'boss' : 'ready'); break;
        case 'cleared': hud.toast('Fala odparta', 'Zbierz gwiazdki, zaraz następna'); audio.play('won'); break;
        case 'kill': {
          v.boom = 0; this.fx.wave(e.x, e.y, 150 * b.scale, C.cream);
          this.fx.burst(e.x, 40, e.y, 46, [c, C.cream, C.lemon, C.cerise, C.lime, C.sky], { speed: 280, up: 330 });
          this.bump(at(e) * 10); audio.play('kill', at(e)); hud.kill(b, e.src, p); break;
        }
        case 'empty': if (b === p) { audio.play('empty'); hud.empty(); } break;
        case 'superReady': if (b === p) audio.play('ready'); break;
        case 'fallen': audio.play('lost'); break;
        case 'end': if (e.win === p.team) { audio.play('won'); this.fx.burst(p.x, 60, p.y, 160, [C.cerise, C.lemon, C.lime, C.sky, C.cream, C.orange], { speed: 420, up: 520 }); } else if (p.alive) audio.play('lost'); break;
      }
    }
    game.events.length = 0;
  }
  // onomatopeje i dymki
  shout(e, p, hud, near) {
    if (near < 0.3) return;
    // przy dużej bójce napisy nie mogą zasłonić walki
    if (e.type !== 'kill' && e.type !== 'super') { if (this.t - (this.lastShout || -9) < 0.28) return; if (['blast', 'zap', 'crate'].includes(e.type)) this.lastShout = this.t; }
    const any = l => l[Math.floor(Math.random() * l.length)], mine = e.src === p || e.who === p;
    const say = (t, color, size = 1) => hud.pow(any(t), e.x, e.y, color, size);
    if (e.type === 'kill') { say(['TRACH!', 'ŁUBUDU!', 'BĘC!'], '#ff3b2f', 1.5); if (mine) this.impact = calm ? 0 : 1; if (e.src && e.src !== e.who && e.src.alive) hud.speak(e.src, any(['I po sprawie.', 'Następny!', 'Nie dziękuj.', 'Czysta robota.', 'Kto jeszcze chętny?'])); }
    else if (e.type === 'blast') say(['BUM!', 'KABUM!'], '#ff7a1a', 1.2);
    else if (e.type === 'zap') say(['BZZT!'], '#ffd21f', 0.9);
    else if (e.type === 'super') { say({ frost: ['BRRR!'], heal: ['UFF!'], ghost: ['PSTRYK!'], dash: ['ZIUUU!'], pull: ['CHAPS!'], shield: ['KLANG!'], breath: ['FUUUCH!'], rage: ['GRRRA!'] }[e.kind] || ['WRRUM!'], '#5cc4ff', 1.35); if (e.who === p && !calm) this.impact = 0.8; }
    else if (e.type === 'crate') say(e.boost === 'prank' ? ['KLAPS!'] : ['OHO!'], '#b04df0', 1);
    else if (e.type === 'hit' && !e.dot && mine && this.t - (this.lastPow || -9) > 0.35) { this.lastPow = this.t; say(['ŁUP!', 'PAC!', 'TRZASK!', 'BACH!'], e.who === p ? '#ff8ec4' : '#ffd21f', 0.8); }
  }
  superFx(e, v, c) {
    const n = this.near(e.x, e.y), k = e.kind;
    v.squash(-7);
    const big = { nova: 330, frost: 330, pull: 400, heal: 300, mines: 180 }[k];
    if (big) this.fx.wave(e.x, e.y, big, { frost: C.sky, heal: C.lime, pull: C.lemon }[k] || c);
    this.fx.burst(e.x, 40, e.y, k === 'ghost' ? 20 : 34, { frost: [C.sky, C.cream, C.mint], heal: [C.lime, C.leaf, C.cream], breath: [C.red, C.orange, C.lemon], ghost: [C.cream, '#c9d1de'] }[k] || [c, C.cream, C.lemon, C.cerise, C.sky], { speed: 380, up: 260 });
    this.bump(n * (k === 'nova' || k === 'dash' || k === 'frost' ? 13 : 6));
    audio.play({ heal: 'heal', frost: 'frost', ghost: 'ghost', shield: 'shield', breath: 'fire' }[k] || 'super', n);
  }
  bump(v) { if (!calm) this.shake = Math.min(18, this.shake + v); }

  visible(game, b) {
    if (!b.alive) return false;
    const p = game.player, eye = p.alive ? p : this.focus || p;
    return b === p || !p.alive && !eye.alive || game.sees(eye, b);
  }

  // kto jest w kamerze: gracz, a po jego śmierci wybrany sojusznik albo ktoś, kto jeszcze gra
  pickFocus(game) {
    const p = game.player;
    if (p.alive || (game.solo && game.mode === 'ffa')) return p;
    const f = this.focus;
    if (f && f !== p && f.alive && game.brawlers.includes(f)) return f;
    if (game.mode === 'team' && p.respawn > 0) return p;
    const up = game.brawlers.filter(b => b.alive && !b.enemy);
    return up.find(b => b.team === p.team) || up.find(b => b.human) || up[0] || p;
  }
  nextFocus(game) { const up = game.brawlers.filter(b => b.alive && !b.enemy); if (up.length) this.focus = up[(up.indexOf(this.focus) + 1) % up.length]; }

  render(game, dt, aim, hud) {
    this.t += dt; const t = this.t;
    if (game.state === MENU) return this.renderMenu(dt, t);
    this.shared.uTime.value = t;
    this.handle(game, hud);
    const p = game.player;

    for (const b of game.brawlers) {
      let h = this.heroes[b.id];
      if (!h || h.key !== b.hero || h.size !== b.scale) h = this.cast(b);
      if (b.alive && h.boom >= 0 && h.boom >= 1) { h.reset(b.x, b.y, b.angle); }
      h.setWeapon(b.weapon);
      const seen = this.visible(game, b);
      h.sync(b.x, b.y, b.angle, dt, t);
      if (h.boom < 0) h.mesh.visible = seen;
      h.pop = Math.max(0, h.pop - dt * 7);
      if (h.boom < 0) h.u.uFlash.value = Math.max(h.pop * (COMIC ? 0.38 : 0.6), b.safe > 0 ? 0.25 + 0.2 * Math.sin(t * 14) : 0);
      h.u.uGhost.value = b.alive && b.hidden && seen && b.team === p.team ? 0.9 : 0;
      // zabarwienie: szał, płomień, sklejenie
      const tint = h.u.uTint.value;
      if (b.rage > 0) tint.set(1, 0.1, 0.05, 0.25 + 0.12 * Math.sin(t * 18)); else if (b.burnT > 0) tint.set(1, 0.35, 0, 0.28); else if (b.slowT > 0) tint.set(0.25, 0.65, 1, 0.32); else tint.w = 0;
      if (b.burnT > 0 && seen && Math.random() < dt * 22) this.fx.burst(b.x + Math.random() * 30 - 15, 50, b.y + Math.random() * 30 - 15, 1, [C.orange, C.lemon, C.red], { speed: 30, up: 260 });
      this.shared.uWho.value[b.id].set(b.x, b.y, seen ? 1 : 0, 0);
    }
    for (let i = game.brawlers.length; i < MAXB; i++) this.shared.uWho.value[i].z = 0;
    const eye = this.focus = this.pickFocus(game);
    this.shared.uPeek.value.set(eye.x, eye.y, eye.alive ? 1 : 0);
    this.world.kisiel.visible = game.mode === 'ffa';
    this.world.kisiel.material.uniforms.uR.value = game.zoneR;
    this.fx.sync(game, dt, t, b => this.visible(game, b));
    this.fx.setAim(game, p.alive ? aim : null);
    this.fx.ring.visible = p.alive; this.fx.ring.position.set(p.x, 9, p.y); this.fx.ring.rotation.y = t * 0.6;

    // kamera
    const halfH = 360 * this.dist / 1130, halfW = halfH * this.cam.aspect, lim = (v, half) => {
      const lo = -60 + half, hi = WORLD + 60 - half; return lo > hi ? WORLD / 2 : Math.max(lo, Math.min(hi, v));
    };
    const k = Math.min(1, dt * 9);
    this.look.x += (lim(eye.x, halfW) - this.look.x) * k; this.look.y += (lim(eye.y, halfH) - this.look.y) * k;
    this.shake *= Math.exp(-dt * 7);
    const sx = Math.sin(t * 71) * this.shake, sz = Math.cos(t * 57) * this.shake, pitch = 0.98;
    this.cam.position.set(this.look.x + sx, Math.sin(pitch) * this.dist, this.look.y + Math.cos(pitch) * this.dist + sz);
    this.cam.lookAt(this.look.x + sx, 0, this.look.y + sz);
    this.cam.updateMatrixWorld();
    const gx = Math.round(this.look.x / 8) * 8, gz = Math.round(this.look.y / 8) * 8;
    this.sun.target.position.set(gx, 0, gz); this.sun.position.set(gx - 760, 1150, gz + 160);
    this.draw(this.scene, this.cam, dt);
  }

  renderMenu(dt, t) {
    const h = this.menuHero;
    if (h) {
      this.spin *= Math.exp(-dt * 1.5);
      const a = Math.PI / 2 + 0.35 + Math.sin(t * 0.7) * 0.3 + (this.turn || 0);
      h.sync(0, 0, a, dt, t);
    }
    this.wheels.forEach((w, i) => { w.rotation.z = t * [0.03, -0.07, 0.1][i] * (calm ? 0 : 1); });
    this.draw(this.menu, this.mcam, dt);
  }

  setLook(i) { const l = this.ink.set(i); this.thumbs.clear(); return l; }
  draw(scene, cam, dt) {
    if (!this.ink) { this.r.render(scene, cam); return; }
    const pr = this.r.getPixelRatio(), u = this.ink.u;
    this.impact = Math.max(0, this.impact - dt * 3.2);
    u.uTime.value = this.t % 600; u.uImpact.value = this.impact; u.uSeed.value = Math.floor(this.t * 14) % 9;
    this.ink.draw(scene, cam, this.w * pr, this.h * pr, pr * Math.max(0.8, Math.min(1.25, this.h / 620)));
  }

  // punkt świata → piksele ekranu
  project(x, y, z) { V.set(x, y, z).project(this.cam); return [(V.x + 1) / 2 * this.w, (1 - V.y) / 2 * this.h]; }
  ground(px, py) {
    V.set(px / this.w * 2 - 1, 1 - py / this.h * 2, 0.5).unproject(this.cam).sub(this.cam.position);
    const k = -(this.cam.position.y - 24) / V.y;
    return [this.cam.position.x + V.x * k, this.cam.position.z + V.z * k];
  }
}
