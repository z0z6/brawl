// Napisy, paski życia i ekrany. Zwykły HTML nad obrazem 3D, więc tekst jest zawsze ostry.
import { MENU, PLAY, WON, LOST, WORLD } from './game.js';
import { HEROES } from './heroes.js';

const $ = id => document.getElementById(id);
const place = n => `${n}. miejsce`;

export class Hud {
  constructor(view) {
    this.view = view;
    this.bars = Array.from({ length: 7 }, (_, i) => {
      const d = document.createElement('div');
      d.className = 'bar' + (i ? '' : ' me');
      d.innerHTML = `<b></b><i><u></u></i>${i ? '' : '<s><em></em><em></em><em></em></s>'}`;
      $('bars').append(d);
      return { el: d, name: d.querySelector('b'), fill: d.querySelector('u'), ammo: [...d.querySelectorAll('em')], txt: '', w: -1, on: null };
    });
    this.nums = Array.from({ length: 16 }, () => { const d = document.createElement('div'); d.className = 'num'; $('bars').append(d); return { el: d, t: 1 }; });
    this.last = {};
  }

  set(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } }
  cls(id, c, on) { const k = id + c; if (this.last[k] !== on) { this.last[k] = on; $(id).classList.toggle(c, on); } }

  damage(who, dmg, mine) {
    // trafienia tej samej postaci w krótkim odstępie sumują się w jedną liczbę
    let n = this.nums.find(q => q.who === who && q.t < 0.25);
    if (n) n.sum += dmg; else { n = this.nums.reduce((a, b) => (b.t > a.t ? b : a)); n.sum = dmg; n.who = who; n.dx = Math.random() * 30 - 15; }
    n.t = 0; n.x = who.x; n.y = who.y;
    n.el.textContent = Math.round(n.sum); n.el.classList.toggle('mine', mine);
  }
  hurt() { const h = $('hurt'); h.getAnimations().forEach(a => a.cancel()); h.animate([{ opacity: 0.75 }, { opacity: 0 }], 260); }
  empty() { this.bars[0].el.querySelector('s').animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 160); }
  kill(who) {
    const d = document.createElement('div');
    d.textContent = `${HEROES[this.view.kinds[who.id]].name} w strzępach`;
    d.style.setProperty('--c', HEROES[this.view.kinds[who.id]].color);
    $('feed').prepend(d); while ($('feed').children.length > 3) $('feed').lastChild.remove();
    setTimeout(() => d.remove(), 2600);
  }

  screen(state) {
    document.body.dataset.s = ['menu', 'play', 'end', 'end'][state];
    if (state === MENU || state === PLAY) { $('feed').textContent = ''; for (const n of this.nums) { n.t = 1; n.el.style.opacity = 0; } }
  }

  sync(game, dt) {
    if (game.state === MENU) return;
    const p = game.player, v = this.view, u = Math.max(0.72, Math.min(1.25, v.h / 720 * 1130 / v.dist));
    game.brawlers.forEach((b, i) => {
      const q = this.bars[i], on = v.visible(game, b);
      if (q.on !== on) { q.on = on; q.el.style.display = on ? '' : 'none'; }
      if (!on) return;
      const [x, y] = v.project(b.x, v.heroes[i].tall * 1.2 + 20, b.y);
      q.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${u.toFixed(2)}) translate(-50%,-100%)`;
      const txt = (b.isPlayer ? 'Ty' : HEROES[v.kinds[i]].name) + (b.cubes ? ` ★${b.cubes}` : '');
      if (q.txt !== txt) { q.txt = txt; q.name.textContent = txt; }
      const w = Math.round(Math.max(0, Math.min(1, b.hp / b.maxHp)) * 100);
      if (q.w !== w) { q.w = w; q.fill.style.width = w + '%'; q.el.classList.toggle('low', w < 34); }
      q.ammo.forEach((e, k) => { const f = Math.max(0, Math.min(1, b.ammo - k)); e.style.setProperty('--f', f.toFixed(2)); e.classList.toggle('full', f >= 1); });
    });
    for (const n of this.nums) {
      if (n.t >= 1) { if (n.vis) { n.vis = false; n.el.style.opacity = 0; } continue; }
      n.t += dt / 0.8; n.vis = true;
      const [x, y] = v.project(n.x, 105 + n.t * 42, n.y);
      n.el.style.transform = `translate(${(x + n.dx).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%) scale(${(1 + Math.max(0, 0.18 - n.t) * 3).toFixed(2)})`;
      n.el.style.opacity = n.t < 0.6 ? 1 : (1 - n.t) / 0.4;
    }

    this.set('alive', game.aliveCount()); this.set('stars', p.cubes);
    const s = $('super'), f = Math.round(p.superCharge * 100);
    if (this.last.f !== f) { this.last.f = f; s.style.setProperty('--f', f + '%'); s.classList.toggle('ready', f >= 100); s.setAttribute('aria-label', f >= 100 ? 'Super gotowy' : `Super ${f}%`); }
    const inGoo = p.alive && Math.hypot(p.x - WORLD / 2, p.y - WORLD / 2) > game.zoneR;
    this.cls('goo', 'on', inGoo);
    const wait = Math.ceil(15 - game.time);
    this.set('zone', inGoo ? 'Uciekaj z kisielu!' : wait > 0 ? `Kisiel rusza za ${wait} s` : game.zoneR > 260 ? 'Kisiel się zbliża' : 'Kisiel stanął');
    this.cls('zone', 'warn', inGoo);

    if (game.state === WON || game.state === LOST) {
      this.set('result', game.state === WON ? 'Zwycięstwo!' : place(game.placement));
      this.set('resultLine', game.state === WON ? 'Reszta leży na podłodze w strzępach.' : `Na 7 zawodników. Zebrane gwiazdki: ${p.cubes}.`);
      this.cls('end', 'show', game.endTimer > 1);
    } else this.cls('end', 'show', false);
  }

  hero(i) {
    const h = HEROES[i];
    $('heroName').textContent = h.name; $('heroLine').textContent = h.line;
    document.body.style.setProperty('--hero', h.color);
    [...$('dots').children].forEach((d, k) => d.setAttribute('aria-current', k === i));
  }
}
