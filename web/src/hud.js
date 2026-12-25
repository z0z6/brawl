// Napisy, paski życia i komunikaty w trakcie meczu. Zwykły HTML nad obrazem 3D, więc tekst jest zawsze ostry.
import { MENU, PLAY, WORLD, MAXB } from './game.js';
import { HERO, BOOST, MODES, WAVES, TEAM_GOAL, TEAM_TIME } from './data.js';
import { icon, badgeSvg } from './icons.js';
import { COMIC } from './paper.js';

const $ = id => document.getElementById(id);
export const pl = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return n === 1 ? one : b >= 2 && b <= 4 && (a < 12 || a > 14) ? few : many; };

export class Hud {
  constructor(view) {
    this.view = view;
    this.bars = Array.from({ length: MAXB }, () => {
      const d = document.createElement('div');
      d.className = 'bar';
      d.innerHTML = '<b><span></span><em class="bd"></em></b><i><u></u><q></q></i><s></s>';
      $('bars').append(d);
      return { el: d, name: d.querySelector('span'), badge: d.querySelector('.bd'), fill: d.querySelector('u'), sh: d.querySelector('q'), mag: d.querySelector('s'), pips: [], txt: '', w: -1, q: -1, on: null, cls: '', bcode: '' };
    });
    this.nums = Array.from({ length: 18 }, () => { const d = document.createElement('div'); d.className = 'num'; $('bars').append(d); return { el: d, t: 1 }; });
    this.pows = COMIC ? Array.from({ length: 7 }, () => { const d = document.createElement('div'); d.className = 'pow'; $('bars').append(d); return { el: d, t: 9 }; }) : [];
    this.bubble = { el: document.createElement('div'), t: 9 }; this.bubble.el.className = 'say'; if (COMIC) $('bars').append(this.bubble.el);
    this.last = {}; this.chips = new Map(); this.toastT = 0;
  }

  set(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } }
  cls(id, c, on) { const k = id + '.' + c; if (this.last[k] !== on) { this.last[k] = on; $(id).classList.toggle(c, on); } }

  damage(who, dmg, mine) {
    // trafienia tej samej postaci w krótkim odstępie sumują się w jedną liczbę
    let n = this.nums.find(q => q.who === who && q.t < 0.25);
    if (n) n.sum += dmg; else { n = this.nums.reduce((a, b) => (b.t > a.t ? b : a)); n.sum = dmg; n.who = who; n.dx = Math.random() * 30 - 15; }
    n.t = 0; n.x = who.x; n.y = who.y;
    n.el.textContent = Math.round(n.sum); n.el.classList.toggle('mine', mine);
  }
  // napis wybuchowy w miejscu zdarzenia
  pow(text, x, y, color, size) {
    const q = this.pows.reduce((a, b) => (b.t > a.t ? b : a)), n = 11 + text.length, pts = [];
    for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, k = (i % 2 ? 0.72 : 1) * (0.9 + Math.random() * 0.14); pts.push(`${(100 + Math.cos(a) * 96 * k).toFixed(0)},${(60 + Math.sin(a) * 56 * k).toFixed(0)}`); }
    Object.assign(q, { t: 0, x: x + Math.random() * 60 - 30, y, size, rot: Math.random() * 24 - 14 });
    q.el.innerHTML = `<svg viewBox="-6 -6 216 136"><polygon points="${pts.join(' ')}" fill="#120c1c" transform="translate(6 7)"/><polygon points="${pts.join(' ')}" fill="${color}" stroke="#120c1c" stroke-width="6" stroke-linejoin="round"/><polygon points="${pts.join(' ')}" fill="#fff" transform="translate(100 60) scale(.74) translate(-100 -60)"/></svg><b></b>`;
    q.el.lastChild.textContent = text; q.el.lastChild.style.color = color === '#ffd21f' ? '#ff3b2f' : color; q.el.style.setProperty('--n', Math.max(3.2, text.length));
  }
  speak(who, text) { Object.assign(this.bubble, { who, t: 0 }); this.bubble.el.textContent = text; }
  hurt() { const h = $('hurt'); h.getAnimations().forEach(a => a.cancel()); h.animate([{ opacity: 0.75 }, { opacity: 0 }], 260); }
  empty() { this.me?.mag.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 160); }

  kill(who, src, p) {
    const d = document.createElement('div'), nm = b => (b === p ? 'Ty' : b.name);
    d.textContent = src && src !== who ? `${nm(src)} → ${nm(who)}` : `${nm(who)} w strzępach`;
    d.style.setProperty('--c', HERO[who.hero].color);
    if (src === p) d.className = 'mine';
    $('feed').prepend(d); while ($('feed').children.length > 3) $('feed').lastChild.remove();
    setTimeout(() => d.remove(), 2600);
  }
  toast(title, line = '', color = '#ffe04a', ic = '') {
    const t = $('toast');
    t.innerHTML = `${ic ? icon(ic, 30) : ''}<div><b></b><span></span></div>`;
    t.querySelector('b').textContent = title; t.querySelector('span').textContent = line;
    t.style.setProperty('--c', color);
    t.getAnimations().forEach(a => a.cancel());
    t.animate([{ opacity: 0, transform: 'translate(-50%,14px) scale(.85)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.1 }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.85 }, { opacity: 0, transform: 'translate(-50%,-10px)' }], { duration: 2100, easing: 'ease-out' });
  }
  boost(bo, label) { this.toast(label, bo.t, bo.color, bo.icon); }

  screen(s) {
    document.body.dataset.s = s;
    if (s !== 'end') { $('feed').textContent = ''; for (const n of this.nums) { n.t = 1; n.el.style.opacity = 0; } }
  }

  sync(game, dt, multi) {
    if (game.state === MENU) return;
    const p = game.player, v = this.view, u = Math.max(0.72, Math.min(1.25, v.h / 720 * 1130 / v.dist));
    this.bars.forEach((q, i) => {
      const b = game.brawlers[i], on = !!b && v.visible(game, b);
      if (q.on !== on) { q.on = on; q.el.style.display = on ? '' : 'none'; }
      if (!on) return;
      const me = b === p; if (me) this.me = q;
      const cls = 'bar' + (me ? ' me' : b.team === p.team ? ' ally' : '') + (b.boss ? ' boss' : '') + (b.scale > 1 ? ' big' : '');
      if (q.cls !== cls) { q.cls = cls; q.el.className = cls; q.w = -1; }
      const [x, y] = v.project(b.x, (v.heroes[i]?.tall || 60) * 1.2 * b.scale + 20, b.y);
      q.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${u.toFixed(2)}) translate(-50%,-100%)`;
      const txt = (me ? 'Ty' : b.name) + (b.cubes ? ` ★${b.cubes}` : '');
      if (q.txt !== txt) { q.txt = txt; q.name.textContent = txt; }
      if (q.bcode !== b.badge) { q.bcode = b.badge; q.badge.innerHTML = b.badge ? badgeSvg(b.badge, 18) : ''; }
      const w = Math.round(Math.max(0, Math.min(1, b.hp / b.maxHp)) * 100), sh = Math.round(Math.min(1, b.shield / 1700) * 100);
      if (q.w !== w) { q.w = w; q.fill.style.width = w + '%'; q.el.classList.toggle('low', w < 34); }
      if (q.q !== sh) { q.q = sh; q.sh.style.width = sh + '%'; }
      const mag = me ? b.mag : 0;
      if (q.pips.length !== mag) { q.mag.innerHTML = '<em></em>'.repeat(mag); q.pips = [...q.mag.children]; }
      const free = b.rage > 0 || b.boosts.ammo > 0;
      q.pips.forEach((e, k) => { const f = free ? 1 : Math.max(0, Math.min(1, b.ammo - k)); e.style.setProperty('--f', f.toFixed(2)); e.classList.toggle('full', f >= 1); });
    });
    for (const q of this.pows) {
      q.t += dt / 0.75; if (q.t >= 1) { q.el.style.opacity = 0; continue; }
      const [x, y] = v.project(q.x, 120 + q.t * 16, q.y), k = q.size * u * (q.t < 0.14 ? 0.4 + q.t / 0.14 * 0.85 : 1.25 - Math.min(0.25, (q.t - 0.14) * 3));
      q.el.style.opacity = q.t > 0.85 ? (1 - q.t) / 0.15 : 1; q.el.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-50%) rotate(${q.rot.toFixed(0)}deg) scale(${k.toFixed(2)})`;
    }
    const sb = this.bubble; sb.t += dt / 1.7;
    if (sb.t < 1 && sb.who.alive && v.visible(game, sb.who)) { const [x, y] = v.project(sb.who.x, 175 * sb.who.scale, sb.who.y); sb.el.style.opacity = 1; sb.el.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-22%,-100%) scale(${Math.min(1, sb.t * 14).toFixed(2)})`; } else sb.el.style.opacity = 0;
    for (const n of this.nums) {
      if (n.t >= 1) { if (n.vis) { n.vis = false; n.el.style.opacity = 0; } continue; }
      n.t += dt / 0.8; n.vis = true;
      const [x, y] = v.project(n.x, 105 + n.t * 42, n.y);
      n.el.style.transform = `translate(${(x + n.dx).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${(1 + Math.max(0, 0.18 - n.t) * 3).toFixed(2)})`;
      n.el.style.opacity = n.t < 0.6 ? 1 : (1 - n.t) / 0.4;
    }

    // lewy górny róg i pastylka na środku zależą od trybu
    const m = game.mode, left = Math.max(0, Math.ceil(TEAM_TIME - game.time));
    this.set('aliveLbl', m === 'team' ? 'Wy' : m === 'waves' ? 'Fala' : 'Na arenie');
    this.set('alive', m === 'team' ? `${game.scores[p.team] || 0} : ${game.scores[p.team ? 0 : 1] || 0}` : m === 'waves' ? `${Math.max(1, game.wave)}/${WAVES}` : game.aliveCount());
    this.set('stars', p.cubes);
    const f = Math.round(p.superCharge * 100), s = $('super');
    if (this.last.f !== f) { this.last.f = f; s.style.setProperty('--f', f + '%'); s.classList.toggle('ready', f >= 100); s.setAttribute('aria-label', f >= 100 ? 'Super gotowy' : `Super ${f}%`); }
    const inGoo = m === 'ffa' && p.alive && Math.hypot(p.x - WORLD / 2, p.y - WORLD / 2) > game.zoneR;
    this.cls('goo', 'on', inGoo); this.cls('zone', 'warn', inGoo);
    const wait = Math.ceil(15 - game.time), foes = game.waveLeft + game.brawlers.filter(b => b.enemy && b.alive).length;
    this.set('zone', m === 'team' ? `Do ${TEAM_GOAL} pokonanych · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
      : m === 'waves' ? (game.waveT > 0 ? `Następna fala za ${Math.ceil(game.waveT)} s` : `${pl(foes, 'Został', 'Zostało', 'Zostało')} ${foes} ${pl(foes, 'wróg', 'wrogów', 'wrogów')}`)
        : inGoo ? 'Uciekaj z kisielu!' : wait > 0 ? `Kisiel rusza za ${wait} s` : game.zoneR > 260 ? 'Kisiel się zbliża' : 'Kisiel stanął');

    // działające niespodzianki
    for (const k in p.boosts) {
      let c = this.chips.get(k);
      if (!c) { c = document.createElement('div'); c.innerHTML = icon(BOOST[k].icon, 20) + '<b></b>'; c.style.setProperty('--c', BOOST[k].color); c.title = BOOST[k].name; $('boosts').append(c); c.b = c.lastChild; this.chips.set(k, c); }
      const t = Math.ceil(p.boosts[k]); if (c.t !== t) { c.t = t; c.b.textContent = t; }
    }
    for (const [k, c] of this.chips) if (!(p.boosts[k] > 0)) { c.remove(); this.chips.delete(k); }

    // po odpadnięciu, gdy inni jeszcze grają
    const out = game.state === PLAY && !p.alive, eye = v.focus;
    this.cls('watch', 'on', out);
    if (out) this.set('watch', m === 'team' ? 'Zaraz wracasz na arenę' : m === 'waves' ? 'Wrócisz z następną falą' + (eye && eye !== p ? `. Oglądasz: ${eye.name}` : '') : `Odpadasz. Oglądasz: ${eye && eye !== p ? eye.name : 'arenę'}. Stuknij, żeby zmienić`);
    this.cls('pause', 'multi', !!multi);
  }
}
export { MODES };
