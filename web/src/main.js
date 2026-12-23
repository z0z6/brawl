import './style.css';
import { Game, MENU, PLAY, WON, LOST } from './game.js';
import { HEROES } from './heroes.js';
import { View } from './view.js';
import { Hud } from './hud.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id);
const canvas = $('c');

function boot() {
  let view;
  try { view = new View(canvas); } catch (e) {
    console.error(e);
    document.body.dataset.s = 'none';
    return;
  }
  const game = new Game(), hud = new Hud(view);
  let kind = 0;
  try { kind = Math.min(6, Math.max(0, +localStorage.getItem('ab-hero') || 0)); } catch { /* bez pamięci startuje kogut */ }

  // ---------- menu ----------
  const pick = i => {
    kind = (i + HEROES.length) % HEROES.length;
    try { localStorage.setItem('ab-hero', kind); } catch { /* nic */ }
    view.showHero(kind); hud.hero(kind);
  };
  HEROES.forEach((h, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.style.setProperty('--c', h.color); b.setAttribute('aria-label', h.name);
    b.onclick = () => { audio.unlock(); audio.play('tap'); pick(i); };
    $('dots').append(b);
  });
  const go = s => { game.state = s; hud.screen(s); audio.setLevel(s === MENU ? 0 : 1); };
  const start = () => {
    audio.unlock(); audio.play('tap');
    clearInput(); game.start(); view.newMatch(game, kind); go(PLAY); canvas.focus();
  };
  const menu = () => { clearInput(); view.showHero(kind); go(MENU); };
  $('prev').onclick = () => { audio.unlock(); audio.play('tap'); pick(kind - 1); };
  $('next').onclick = () => { audio.unlock(); audio.play('tap'); pick(kind + 1); };
  $('play').onclick = start; $('again').onclick = start; $('change').onclick = () => { audio.play('tap'); menu(); };
  const mute = () => { audio.unlock(); audio.setMuted(!audio.isMuted()); showMute(); };
  const showMute = () => { $('mute').setAttribute('aria-pressed', audio.isMuted()); $('mute').setAttribute('aria-label', audio.isMuted() ? 'Włącz dźwięk' : 'Wycisz dźwięk'); };
  $('mute').onclick = mute; showMute();

  // ---------- sterowanie ----------
  const R = 60; // zasięg joysticka w pikselach CSS (= dp z wersji Kotlin)
  const stick = { move: null, aim: null }, mouse = { x: 0, y: 0, on: false }, keys = new Set();
  function clearInput() { stick.move = stick.aim = null; keys.clear(); game.moveX = game.moveY = 0; }

  canvas.addEventListener('pointerdown', e => {
    audio.unlock();
    if (game.state !== PLAY) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
      if (e.button === 2) game.superRequested = true;
      else { game.fireRequested = true; game.fireAuto = false; game.fireAngle = mouseAngle(); }
      return;
    }
    canvas.setPointerCapture?.(e.pointerId);
    const k = e.clientX < innerWidth / 2 ? 'move' : 'aim';
    if (!stick[k]) stick[k] = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
    mouse.on = false;
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; return; }
    for (const k of ['move', 'aim']) if (stick[k]?.id === e.pointerId) { stick[k].x = e.clientX; stick[k].y = e.clientY; }
  });
  const up = (e, cancel) => {
    if (stick.move?.id === e.pointerId) stick.move = null;
    const a = stick.aim;
    if (a?.id === e.pointerId) {
      stick.aim = null;
      if (cancel || game.state !== PLAY) return;
      const dx = e.clientX - a.ox, dy = e.clientY - a.oy;
      game.fireRequested = true; game.fireAuto = Math.hypot(dx, dy) <= 0.3 * R; game.fireAngle = Math.atan2(dy, dx);
    }
  };
  canvas.addEventListener('pointerup', e => up(e, false));
  canvas.addEventListener('pointercancel', e => up(e, true));
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  $('super').addEventListener('pointerdown', e => { e.preventDefault(); game.superRequested = true; });
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.code === 'KeyM') return mute();
    if (game.state === MENU) {
      if (e.code === 'ArrowLeft') pick(kind - 1); else if (e.code === 'ArrowRight') pick(kind + 1);
      else if (e.code === 'Enter' && document.activeElement === document.body) start();
      return;
    }
    if (game.state !== PLAY) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Space') game.superRequested = true;
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', clearInput);

  const mouseAngle = () => { const [x, y] = view.ground(mouse.x, mouse.y); return Math.atan2(y - game.player.y, x - game.player.x); };
  const has = (...c) => c.some(k => keys.has(k));
  function input() {
    let x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'), y = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp');
    const m = stick.move;
    if (m) {
      const dx = m.x - m.ox, dy = m.y - m.oy, l = Math.hypot(dx, dy);
      if (l >= 6) { const k = Math.min(1, l / R) / l; x = dx * k; y = dy * k; }
    } else if (x || y) { const l = Math.hypot(x, y); x /= l; y /= l; }
    game.moveX = x; game.moveY = y;
    for (const [k, el] of [['move', $('sm')], ['aim', $('sa')]]) {
      const s = stick[k]; el.style.display = s ? 'block' : 'none';
      if (!s) continue;
      let dx = s.x - s.ox, dy = s.y - s.oy; const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; }
      el.style.transform = `translate(${s.ox}px,${s.oy}px)`; el.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
    }
  }
  function aimAngle() {
    if (game.state !== PLAY) return null;
    const a = stick.aim;
    if (a) { const dx = a.x - a.ox, dy = a.y - a.oy; return Math.hypot(dx, dy) > 0.3 * R ? Math.atan2(dy, dx) : null; }
    return mouse.on ? mouseAngle() : null;
  }

  // ---------- pętla ----------
  let lastState = game.state;
  function frame(dt) {
    input();
    game.update(dt);
    if (game.state !== lastState) { lastState = game.state; hud.screen(game.state); }
    if (game.state === PLAY) audio.setLevel(game.aliveCount() <= 3 ? 2 : 1);
    view.render(game, dt, aimAngle(), hud);
    hud.sync(game, dt);
  }
  let last = 0, live = true;
  function loop(now) {
    if (!live) return;
    requestAnimationFrame(loop);
    const ms = Math.min(100, now - last); last = now;
    if (document.hidden) return;
    frame(Math.min(0.033, ms / 1000));
    view.adapt(ms);
  }
  addEventListener('resize', () => view.resize());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInput(); audio.suspend(); } else audio.unlock(); });

  pick(kind); hud.screen(MENU);
  window.arena = { game, view, hud, frame, start, menu, pick, stop: () => { live = false; } }; // dostęp z konsoli i testów
  requestAnimationFrame(t => { last = t; loop(t); });
}
boot();
