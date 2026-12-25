import './style.css';
import './komiks.css';
import { Game, MENU, PLAY, WON, LOST, DRAW } from './game.js';
import { HEROES, HERO, MODES, WAVES } from './data.js';
import * as P from './profile.js';
import { View } from './view.js';
import { Hud } from './hud.js';
import { UI } from './ui.js';
import { Session } from './net.js';
import { makeLink } from './link.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id);
const canvas = $('c');
const memory = (() => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; })();
const disk = (() => { try { localStorage.setItem('ab-t', '1'); localStorage.removeItem('ab-t'); return localStorage; } catch { return memory; } })();

function boot() {
  let view;
  try { view = new View(canvas); } catch (e) {
    console.error(e);
    document.body.dataset.s = 'none';
    return;
  }
  const game = new Game(), hud = new Hud(view), store = new P.Store(disk);
  let p = store.current(), mode = MODES[disk.getItem('ab-mode')] ? disk.getItem('ab-mode') : 'ffa';
  let paused = false, ended = false, autosave = 0;
  const net = { session: null, kinds: [], found: [], info: '', status: '', error: '', busy: false };

  const inRoom = () => !!net.session;
  const card = () => ({ name: p.name, badge: P.badgeCode(p), lvl: P.level(p), build: P.buildOf(p) });
  const tap = () => { audio.unlock(); audio.play('tap'); };

  // ---------- konto ----------
  const ui = new UI(view, store, {
    sound: s => { audio.unlock(); audio.play(s); },
    level: i => { p.diff = i; ui.save(); },
    mode: k => { mode = k; try { disk.setItem('ab-mode', k); } catch { /* nic */ } ui.modes(k); },
    hero: k => pick(k),
    gear: () => { view.showHero(p.hero, p.heroes[p.hero].w); net.session?.update(card()); },
    account: id => { const q = store.use(id); if (q) become(q); },
    create: name => become(store.create(name)),
    remove: id => { store.remove(id); const q = store.current(); if (q) become(q); else { ui.p = null; ui.close(); firstRun(); } },
    loadSlot: i => { const q = store.loadSlot(p, i); if (q) become(q); },
    exportFile, importFile,
    net: () => net, host: k => room(k, true), scan: k => room(k, false), join: a => { net.busy = true; net.error = ''; net.session.join(a); ui.draw(); }, leaveRoom, begin: hostBegin,
  });
  function become(q) { p = ui.p = q; view.showHero(p.hero, p.heroes[p.hero].w); ui.top(); showResume(); net.session?.update(card()); }
  function pick(k) { if (!p.heroes[k]) return; p.hero = k; ui.save(); view.showHero(k, p.heroes[k].w); net.session?.update(card()); }
  const step = d => { const own = HEROES.filter(h => p.heroes[h.key]).map(h => h.key); pick(own[(own.indexOf(p.hero) + d + own.length) % own.length]); };
  const showResume = () => { $('resume').hidden = !p || !store.match(p); };
  function firstRun() {
    // tymczasowe konto tylko po to, żeby menu miało co pokazać pod pytaniem o imię
    const q = P.newProfile('Gracz', 'tmp'), old = +disk.getItem('ab-hero');
    if (HEROES[old] && old < 7) q.hero = HEROES[old].key; // wybór ze starszej wersji gry
    p = ui.p = q; view.showHero(q.hero, 'tuba'); ui.top(); ui.newAccount(true);
  }

  function exportFile() {
    const name = `arena-brawl-${p.name.normalize('NFD').replace(/[^\w-]/g, '') || 'konto'}.json`, text = store.exportText(p);
    if (window.AndroidApp) { window.__file = (k, ok) => { if (k === 'save') ui.note(ok ? 'Konto zapisane do pliku' : 'Nie udało się zapisać pliku.'); }; window.AndroidApp.saveFile(name, text); return; }
    if (window.top !== window) { ui.note('Tu nie da się zapisać pliku. Zrobisz to w aplikacji.'); return; } // podgląd w ramce blokuje pobieranie
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    ui.note('Konto zapisane do pliku');
  }
  function importFile() {
    const use = text => { try { become(store.importText(text)); ui.note(`Wczytano konto ${p.name}`); ui.draw(); } catch (e) { ui.note(e.message); } };
    if (window.AndroidApp) { window.__file = (k, ok, text) => { if (k === 'open') { if (ok) use(text); else ui.note('Nie udało się otworzyć pliku.'); } }; window.AndroidApp.openFile(); return; }
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { if (i.files[0]) use(await i.files[0].text()); }; i.click();
  }

  // ---------- przebieg meczu ----------
  const screen = s => { hud.screen(s); audio.setLevel(s === 'menu' ? 0 : 1); };
  function enterArena() { clearInput(); ended = false; paused = false; $('end').classList.remove('show'); $('panel').hidden = true; ui.screen = ''; view.newMatch(game); screen('play'); canvas.focus(); }
  function start() {
    tap(); game.replica = game.netHost = false;
    const build = P.buildOf(p);
    store.saveMatch(p, null);
    game.start({ mode, players: [{ ctrl: 'local', name: p.name, badge: P.badgeCode(p), lvl: P.level(p), build }], botPower: P.botPower(build), diff: p.diff });
    enterArena();
  }
  function resume() {
    tap(); const m = store.match(p);
    if (!m) return showResume();
    game.replica = game.netHost = false;
    try { game.restore(m); } catch { store.saveMatch(p, null); showResume(); ui.note('Tego meczu nie da się już wczytać.'); return; }
    enterArena(); openPause();
  }
  const keep = () => { if (p && !inRoom() && game.on && game.state === PLAY) store.saveMatch(p, game.serialize()); };
  function menu() { clearInput(); game.on = false; paused = false; view.showHero(p.hero, p.heroes[p.hero].w); ui.top(); showResume(); screen('menu'); }
  function openPause() {
    if (game.state !== PLAY || !$('dlg').hidden) return;
    clearInput(); paused = !inRoom();
    ui.pause(inRoom(), { resume: () => { paused = false; }, save: () => { keep(); menu(); }, quit: () => { if (inRoom()) leaveRoom(); else { store.saveMatch(p, null); menu(); } } });
  }

  function finish() {
    ended = true;
    if (!$('dlg').hidden) ui.shut();
    const s = game.state, me = game.player, m = game.mode, st = me.st, multi = inRoom();
    if (!multi) store.saveMatch(p, null);
    const of = m === 'ffa' ? game.brawlers.length : 0;
    const r = P.reward(p, { hero: me.hero, mode: m, won: s === WON, place: me.place || 1, of, multi, hpLeft: me.alive ? me.hp / me.maxHp : 0, time: game.time, st, diff: multi ? net.session.diff : game.diff });
    ui.save(); ui.loot(r);
    $('result').textContent = s === WON ? 'Zwycięstwo!' : s === DRAW ? 'Remis' : m === 'ffa' ? `${me.place}. miejsce` : m === 'waves' ? `Fala ${Math.max(1, game.wave)}` : 'Porażka';
    const beat = `Pokonani: ${st.kills}`;
    $('resultLine').textContent = m === 'waves' ? (s === WON ? `Wszystkie ${WAVES} fal odparte. ${beat}.` : `Odparte fale: ${st.waves}. ${beat}.`)
      : m === 'team' ? `Wynik ${game.scores[me.team]} : ${game.scores[me.team ? 0 : 1]}. ${beat}.`
        : multi ? `Wygrywa ${game.brawlers.find(b => b.team === game.win)?.name || 'nikt'}. ${beat}.` : s === WON ? `Reszta leży na podłodze w strzępach. ${beat}.` : `Na ${of} zawodników. ${beat}.`;
    $('again').textContent = multi ? 'Do pokoju' : 'Jeszcze raz'; $('change').textContent = multi ? 'Wyjdź z gry' : 'Menu';
    document.body.dataset.s = 'end';
    setTimeout(() => { if (ended && game.on) { $('end').classList.add('show'); if (r.levelUp || r.heroUp) audio.play('level'); } }, 1100);
  }

  // ---------- gra ze znajomymi ----------
  function room(kind, host) {
    Object.assign(net, { found: [], info: '', status: '', error: '', busy: false });
    let s;
    const link = makeLink((t, d) => s?.on(t, d));
    if (!link) return;
    s = net.session = new Session(link, card(), {
      lobby: () => { net.busy = false; net.error = ''; if (ui.screen === 'friends') ui.draw(); },
      start: (g, me) => { s.enter(game, g, me); enterArena(); },
      end: () => {},
      notice: t => ui.note(t),
      closed: t => { if (net.session !== s) return; net.session = null; if (game.on && !ended) menu(); else if (game.on) { $('again').hidden = true; } ui.note(t); if (ui.screen === 'friends') ui.draw(); },
      link: (t, d) => {
        if (t === 'hosting') net.info = d.info; else if (t === 'found') net.found = d.list; else if (t === 'status') net.status = d.text;
        else if (t === 'error') { net.error = d.text; net.busy = false; }
        if (ui.screen === 'friends') ui.draw();
      },
    });
    if (host) s.host(kind); else s.scan(kind);
    ui.draw();
  }
  function leaveRoom() {
    const s = net.session;
    if (s) { net.session = null; s.leave(); if (game.on) menu(); if (ui.screen === 'friends') ui.draw(); } else ui.close();
  }
  function hostBegin() { net.session.begin(game); enterArena(); }
  function toRoom() { $('again').hidden = false; menu(); ui.open('friends'); net.session?.lobby(); }

  // ---------- przyciski ----------
  $('prev').onclick = () => { tap(); step(-1); };
  $('next').onclick = () => { tap(); step(1); };
  $('play').onclick = start; $('resume').onclick = resume;
  $('friends').onclick = () => {
    tap();
    if (!net.kinds.length) { const l = makeLink(() => {}); net.kinds = l ? l.kinds() : []; l?.close(); }
    ui.open('friends');
  };
  $('again').onclick = () => { tap(); if (inRoom()) toRoom(); else start(); };
  $('change').onclick = () => { tap(); $('again').hidden = false; if (inRoom()) leaveRoom(); else menu(); };
  $('pause').onclick = () => { audio.play('tap'); openPause(); };
  const showMute = () => { $('mute').setAttribute('aria-pressed', audio.isMuted()); $('mute').setAttribute('aria-label', audio.isMuted() ? 'Włącz dźwięk' : 'Wycisz dźwięk'); };
  const mute = () => { audio.unlock(); audio.setMuted(!audio.isMuted()); showMute(); };
  $('mute').onclick = mute; showMute();
  // przycisk Wstecz na Androidzie; true = obsłużone w grze
  const back = window.__back = () => {
    if (ui.back()) return true;
    if (game.on && game.state === PLAY) { openPause(); return true; }
    if (game.on) { $('change').onclick(); return true; }
    return false;
  };

  // ---------- sterowanie ----------
  const R = 60; // zasięg joysticka w pikselach CSS (= dp z wersji Kotlin)
  const stick = { move: null, aim: null }, mouse = { x: 0, y: 0, on: false }, keys = new Set();
  const live = () => game.state === PLAY && !paused;
  const cmd = () => game.player.in;
  function clearInput() { stick.move = stick.aim = null; keys.clear(); const c = cmd(); if (c) { c.mx = c.my = 0; c.fire = c.sup = false; } }
  const fire = (auto, ang, dist = 1) => Object.assign(cmd(), { fire: true, auto, ang, dist });
  const reach = () => { const [x, y] = view.ground(mouse.x, mouse.y); return Math.min(1, Math.hypot(x - game.player.x, y - game.player.y) / game.player.def.r); };
  const sup = () => { if (live()) Object.assign(cmd(), { sup: true, supAng: mouse.on ? mouseAngle() : null }); };

  canvas.addEventListener('pointerdown', e => {
    audio.unlock();
    if (!live()) return;
    e.preventDefault();
    if (!game.player.alive) { view.nextFocus(game); return; }
    if (e.pointerType === 'mouse') {
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
      if (e.button === 2) sup(); else fire(false, mouseAngle(), reach());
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
      if (cancel || !live()) return;
      const dx = e.clientX - a.ox, dy = e.clientY - a.oy, l = Math.hypot(dx, dy);
      fire(l <= 0.3 * R, Math.atan2(dy, dx), Math.min(1, l / (R * 1.4)));
    }
  };
  canvas.addEventListener('pointerup', e => up(e, false));
  canvas.addEventListener('pointercancel', e => up(e, true));
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  $('super').addEventListener('pointerdown', e => { e.preventDefault(); sup(); });
  addEventListener('keydown', e => {
    if (e.repeat || e.target.tagName === 'INPUT') return;
    if (e.code === 'KeyM') return mute();
    if (e.code === 'Escape') { back(); return; }
    if (!game.on) {
      if (ui.screen || !$('dlg').hidden) return;
      if (e.code === 'ArrowLeft') step(-1); else if (e.code === 'ArrowRight') step(1);
      else if (e.code === 'Enter' && document.activeElement === document.body) start();
      return;
    }
    if (!live()) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Space') { if (game.player.alive) sup(); else view.nextFocus(game); }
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
    const c = cmd(); c.mx = x; c.my = y;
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
  function frame(dt) {
    if (game.state === MENU) { view.render(game, dt, null, hud); return; }
    if (paused) { view.render(game, 0, null, hud); return; }
    input();
    const s = net.session;
    if (s && s.net) s.step(dt); else game.update(dt);
    if (!ended && game.state !== PLAY) finish();
    if (game.state === PLAY) {
      audio.setLevel(game.mode === 'ffa' ? (game.aliveCount() <= 3 ? 2 : 1) : game.mode === 'team' ? (Math.max(...game.scores) >= 15 ? 2 : 1) : game.wave % 5 === 0 ? 2 : 1);
      if ((autosave += dt) > 5) { autosave = 0; keep(); }
    }
    view.render(game, dt, aimAngle(), hud);
    hud.sync(game, dt, !!s);
    if (s && s.stall > 1.5 && !ended) hud.set('zone', 'Czekam na gospodarza…');
  }
  let last = 0, run = true;
  function loop(now) {
    if (!run) return;
    requestAnimationFrame(loop);
    const ms = Math.min(100, now - last); last = now;
    if (document.hidden) return;
    frame(Math.min(0.033, ms / 1000));
    view.adapt(ms);
  }
  addEventListener('resize', () => view.resize());
  addEventListener('pagehide', keep);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearInput(); keep(); net.session?.pause(); audio.suspend(); if (!inRoom()) openPause(); } else audio.unlock();
  });

  ui.modes(mode); screen('menu');
  if (p) become(p); else firstRun();
  window.arena = { game, view, hud, ui, net, store, frame, start, menu, pick, get profile() { return p; }, stop: () => { run = false; } }; // dostęp z konsoli i testów
  requestAnimationFrame(t => { last = t; loop(t); });
}
boot();
void HERO; void LOST;
