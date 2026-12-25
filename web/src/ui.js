// Ekrany poza areną: postacie, bronie, perki, skrzynki, nagrody, konto i gra ze znajomymi.
import { DIFFS, HEROES, HERO, SUPERS, WEAPONS, WEAPON, PERKS, PERK, RARITY, TRACKS, TRACK_MAX, CHESTS, CHEST, ACHIEVEMENTS, BADGES, TIERS, MODES, MAX_WEAPON_LV, MAX_PERK_LV, MAX_HERO_LV, PERK_SLOT_LEVELS, WEAPON_LV_BONUS, perkText } from './data.js';
import * as P from './profile.js';
import { icon, badgeSvg } from './icons.js';
import { pl } from './hud.js';
import { MAX_PLAYERS } from './net.js';

const $ = id => document.getElementById(id);
const nf = new Intl.NumberFormat('pl-PL');
const num = v => nf.format(Math.round(v));
const dec = v => String(Math.round(v * 100) / 100).replace('.', ',');

// h('button.btn', { onclick }, 'tekst', dziecko); teksty nigdy nie są HTML-em, chyba że przez `html`
export function h(sel, attrs, ...kids) {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (tag === 'button') e.type = 'button';
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('aria-') && typeof v === 'boolean') { e.setAttribute(k, v); continue; }
    if (v === null || v === undefined || v === false) continue;
    if (k === 'html') e.innerHTML = v; else if (k === 'style') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}
const ic = (k, s) => h('span.i', { html: icon(k, s) });
const coins = (n, s = 18) => h('span.coins', ic('coin', s), num(n));
const bar = (v, of, label) => h('div.meter', { style: { '--v': `${Math.max(0, Math.min(100, of ? v / of * 100 : 100))}%` } }, label ? h('span', label) : null);

const pips = i => h('span.pips', { 'aria-hidden': 'true' }, DIFFS.map((d, k) => h('i' + (k <= i ? '.on' : ''))));
const payText = d => (d.pay === 1 ? 'Zwykłe nagrody' : `Nagrody ${d.pay > 1 ? '+' : '−'}${Math.round(Math.abs(d.pay - 1) * 100)}%`);

const chestSvg = (key, size = 96) => {
  const [a, b] = CHEST[key].colors;
  return `<svg class="chest" width="${size}" height="${size * 0.86}" viewBox="0 0 112 96" aria-hidden="true"><path d="M10 44h92v44l-6 6H16l-6-6z" fill="#1a1426"/><path d="M12 44h88v40l-5 5H17l-5-5z" fill="${b}"/><path d="M12 52h88v7H12zM12 68h88v7H12z" fill="${a}"/><g class="lid"><path d="M8 44l6-28 10-10h64l10 10 6 28z" fill="#1a1426"/><path d="M12 41l5-23 9-8h60l9 8 5 23z" fill="${a}"/><path d="M15 28h82l1.500 6h-85z" fill="${b}"/></g><path d="M48 6h16v84H48z" fill="#fff6e6"/><path d="M56 34l4.300 9.300 10.200 1.100-7.600 6.900 2.200 10-9.100-5.100-9.100 5.100 2.200-10-7.600-6.900 10.200-1.100z" fill="#ffe04a" stroke="#1a1426" stroke-width="3" paint-order="stroke"/></svg>`;
};

export class UI {
  // act: play sound, hero chosen, net callbacks... (z main.js)
  constructor(view, store, act) {
    this.v = view; this.store = store; this.act = act; this.p = null; this.screen = ''; this.sel = {};
    this.head = $('panel').firstElementChild; this.main = $('panel').lastElementChild;
    const nav = [['heroes', 'Postacie', 'user'], ['weapons', 'Bronie', 'cut'], ['perks', 'Perki', 'sheet'], ['chests', 'Skrzynki', 'gift'], ['awards', 'Nagrody', 'crown'], ['account', 'Konto', 'save']];
    this.navs = {};
    for (const [k, name, i] of nav) { const b = h('button', { onclick: () => { this.tap(); this.open(k); } }, ic(i, 22), h('span', name), h('em')); this.navs[k] = b.lastChild; $('nav').append(b); }
    for (const [k, m] of Object.entries(MODES)) $('modes').append(h('button', { role: 'radio', 'data-k': k, onclick: () => { this.tap(); this.act.mode(k); } }, ic(m.icon, 18), m.name));
    $('level').onclick = () => { this.tap(); this.levels(this.p.diff, i => this.act.level(i)); };
    $('who').onclick = () => { this.tap(); this.open('account'); };
  }
  tap(s = 'tap') { this.act.sound(s); }
  save() { if (!this.store.save(this.p)) this.note('Nie udało się zapisać gry. Sprawdź, czy telefon ma wolne miejsce.'); this.top(); }

  // ---------- menu główne ----------
  top() {
    const p = this.p; if (!p) return;
    const a = P.accountProgress(p), code = P.badgeCode(p);
    $('who').replaceChildren(h('img', { src: this.v.thumb('h', p.hero), alt: '', width: 40, height: 40 }), h('div', h('b', p.name), h('div.lv', h('span', `Poziom ${a.lv}`), bar(a.xp, a.need))), code ? h('span', { html: badgeSvg(code, 36) }) : '');
    $('who').setAttribute('aria-label', `Konto ${p.name}, poziom ${a.lv}`);
    $('purse').replaceChildren(coins(p.coins, 20));
    $('level').replaceChildren(pips(p.diff), h('span', DIFFS[p.diff].name)); $('level').setAttribute('aria-label', `Poziom trudności: ${DIFFS[p.diff].name}. Zmień`);
    const free = Object.keys(p.heroes).some(k => P.freePoints(p, k) > 0 && p.heroes[k].up.some(u => u < TRACK_MAX));
    const dots = { heroes: free ? '!' : '', weapons: Object.keys(p.weapons).some(k => P.canUpgrade(p, 'weapons', k)) ? '!' : '', perks: Object.keys(p.perks).some(k => P.canUpgrade(p, 'perks', k)) || (p.eq.some((k, i) => !k && P.slotOpen(p, i)) && Object.keys(p.perks).length > p.eq.filter(Boolean).length) ? '!' : '', chests: P.chestCount(p) || '', awards: P.readyAch(p) || '' };
    for (const k in this.navs) { this.navs[k].textContent = dots[k] || ''; }
    const hero = HERO[p.hero];
    $('heroName').textContent = hero.name; $('heroLine').textContent = hero.line;
    document.body.style.setProperty('--hero', hero.color);
    $('how').hidden = p.stats.matches >= 3;
  }
  modes(k) { for (const b of $('modes').children) b.setAttribute('aria-checked', b.dataset.k === k); }

  levels(now, pick) {
    this.dialog(h('div.levels', h('h4', 'Poziom trudności'), DIFFS.map((d, i) => h('button.opt', { 'aria-pressed': i === now, onclick: () => { this.tap(); this.shut(); pick(i); } }, pips(i), h('div', h('b', d.name), h('small', d.line)), h('span.pay', payText(d))))));
  }

  // ---------- panel ----------
  open(name, arg) {
    this.screen = name; $('panel').hidden = false; $('panel').dataset.p = name;
    this.arg = arg; this.main.scrollTop = 0; this.draw();
  }
  close() { this.screen = ''; $('panel').hidden = true; this.main.replaceChildren(); this.top(); this.act.closed?.(); }
  back() {
    if (!$('dlg').hidden) { if (this.dlgBack) this.dlgBack(); return true; }
    if (!this.screen) return false;
    if (this.screen === 'friends') return this.act.leaveRoom(), true;
    if (this.fromRoom) { this.fromRoom = false; this.open('friends'); return true; }
    this.close(); return true;
  }
  draw() {
    const titles = { heroes: 'Postacie', weapons: 'Bronie', perks: 'Perki', chests: 'Skrzynki', awards: 'Nagrody', account: 'Konto', friends: 'Gra ze znajomymi' };
    const tops = [...this.main.querySelectorAll('[data-keep]')].map(e => [e.dataset.keep, e.scrollTop]);
    this.head.replaceChildren(h('button.arrow', { 'aria-label': 'Wróć', html: icon('back', 22), onclick: () => { this.tap(); this.back(); } }), h('h3', titles[this.screen]), h('div.grow'), this.p ? coins(this.p.coins, 20) : '');
    this.main.replaceChildren(...[this['draw_' + this.screen]()].flat());
    for (const [k, t] of tops) { const e = this.main.querySelector(`[data-keep="${k}"]`); if (e) e.scrollTop = t; }
  }
  two(left, right, keep) { return h('div.two', h('div.scroll', { 'data-keep': keep }, left), h('section.scroll.sheet', { 'data-keep': keep + 'r' }, right)); }
  // miniatury rysują się po jednej na klatkę, żeby otwarcie ekranu nie szarpało
  img(kind, key, size = 84) {
    const e = h('img', { alt: '', width: size, height: size });
    if (this.v.thumbs.has(kind + key)) e.src = this.v.thumb(kind, key);
    else { (this.todo ||= []).push([e, kind, key]); if (this.todo.length === 1) requestAnimationFrame(() => this.thumbs()); }
    return e;
  }
  thumbs() {
    const [e, k, key] = this.todo[0];
    e.src = this.v.thumb(k, key); this.todo.shift();
    while (this.todo.length && this.v.thumbs.has(this.todo[0][1] + this.todo[0][2])) { const [f, a, b] = this.todo.shift(); f.src = this.v.thumb(a, b); }
    if (this.todo.length) requestAnimationFrame(() => this.thumbs());
  }
  card(o, ...kids) { return h('button.card' + (o.on ? '.on' : '') + (o.locked ? '.locked' : '') + (o.used ? '.used' : ''), { style: { '--r': RARITY[o.rar].color }, onclick: () => { this.tap(); o.pick(); }, 'aria-pressed': !!o.on }, kids, o.mark ? h('em.mark', o.mark) : null); }

  // ---------- postacie ----------
  draw_heroes() {
    const p = this.p, key = this.sel.hero && HERO[this.sel.hero] ? this.sel.hero : p.hero, d = HERO[key], own = p.heroes[key];
    const left = h('div.grid', HEROES.map(x => {
      const o = p.heroes[x.key];
      return this.card({ rar: x.rar, on: x.key === key, used: x.key === p.hero, locked: !o, mark: o && P.freePoints(p, x.key) > 0 && o.up.some(u => u < TRACK_MAX) ? '+' : '', pick: () => { this.sel.hero = x.key; this.draw(); } },
        this.img('h', x.key), h('b', x.name), o ? h('small', `Poziom ${P.heroProgress(p, x.key).lv}`) : h('small', ic('coin', 13), num(x.price)));
    }));
    const pr = P.heroProgress(p, key), pts = own ? P.freePoints(p, key) : 0;
    const stat = (name, v, lo, hi, txt) => h('div.stat', h('span', name), bar(v - lo, hi - lo), h('b', txt));
    const right = [
      h('div.title', this.img('h', key, 92), h('div', h('h4', d.name), h('p', d.line), own ? h('div.lv', h('span', pr.need ? `Poziom ${pr.lv}` : `Poziom ${pr.lv}, najwyższy`), bar(pr.xp, pr.need, pr.need ? `${pr.xp} / ${pr.need}` : '')) : h('p.tag', { style: { '--r': RARITY[d.rar].color } }, RARITY[d.rar].name))),
      own ? (key === p.hero ? h('p.inuse', ic('check', 16), 'Tą postacią grasz') : h('button.btn.sm', { onclick: () => { this.tap('ready'); this.act.hero(key); this.draw(); } }, 'Wybierz'))
        : h('button.btn.sm', { disabled: p.coins < d.price, onclick: () => { if (P.buyHero(p, key)) { this.tap('rare'); this.act.hero(key); this.save(); this.draw(); this.note(`${d.name} dołącza do drużyny`); } } }, 'Odblokuj ', coins(d.price)),
      !own && p.coins < d.price ? h('p.hint', `Brakuje ${num(d.price - p.coins)} ścinków. Postacie wypadają też ze skrzynek.`) : null,
      stat('Życie', d.hp, 0.7, 1.35, num(3600 * d.hp * (1 + (own ? own.up[0] * TRACKS[0].step : 0)))), stat('Szybkość', d.spd, 0.7, 1.2, num(270 * d.spd * (1 + (own ? own.up[2] * TRACKS[2].step : 0)))),
      h('div.about', ic('bolt', 20), h('p', h('b', `Super: ${SUPERS[d.sup].name}. `), SUPERS[d.sup].desc)),
      h('div.about', ic('cut', 20), h('p', h('b', 'Ulubiona broń: '), `${WEAPON[d.fav].name}. Zadaje nią 8% więcej obrażeń.`)),
      own ? [h('h5', 'Rozwój', h('span', pts ? `Masz ${pts} ${pl(pts, 'punkt', 'punkty', 'punktów')} do wydania` : pr.lv >= MAX_HERO_LV ? '' : 'Punkt za każdy nowy poziom')),
        TRACKS.map((t, i) => h('div.track', ic(t.icon, 18), h('span', t.name), h('div.pips', Array.from({ length: TRACK_MAX }, (_, k) => h('i' + (k < own.up[i] ? '.on' : '')))), h('b', `+${Math.round(own.up[i] * t.step * 100)}%`), h('button.plus', { disabled: !pts || own.up[i] >= TRACK_MAX, 'aria-label': `Rozwiń: ${t.name}`, html: icon('plus', 16), onclick: () => { P.raise(p, key, i); this.tap('level'); this.save(); this.draw(); } }))),
        own.up.some(Boolean) ? h('button.link', { onclick: () => { P.resetPoints(p, key); this.tap(); this.save(); this.draw(); } }, 'Rozdaj punkty od nowa') : null] : null,
    ];
    return this.two(left, right, 'heroes');
  }

  // ---------- bronie ----------
  traits(w) {
    return [w.lob && 'leci ponad ścianami', w.splash && !w.mine && 'wybucha', w.mine && 'zostaje na podłodze jako pułapka', w.bounce && `odbija się ${w.bounce === 1 ? 'raz' : w.bounce + ' razy'}`, w.pierce && 'przebija wrogów', w.home && 'sama szuka celu', w.slow && `spowalnia o ${Math.round(w.slow * 100)}%`,
      w.burn && 'podpala', w.knock && 'odpycha', w.chain && 'przeskakuje na sąsiadów', w.leech && 'leczy właściciela', w.boom && 'wraca do ręki', w.burst && `seria ${w.burst} strzałów`, w.split && 'rozsypuje się na odłamki', w.grow && 'rośnie w locie'].filter(Boolean);
  }
  draw_weapons() {
    const p = this.p, key = WEAPON[this.sel.weapon] ? this.sel.weapon : p.heroes[p.hero].w, w = WEAPON[key], own = p.weapons[key], lv = own?.l || 1;
    const left = h('div.grid', WEAPONS.map(x => {
      const o = p.weapons[x.key];
      return this.card({ rar: x.rar, on: x.key === key, used: p.heroes[p.hero].w === x.key, locked: !o, mark: P.canUpgrade(p, 'weapons', x.key) ? '+' : '', pick: () => { this.sel.weapon = x.key; this.draw(); } }, this.img('w', x.key), h('b', x.name), h('small', o ? `Poziom ${o.l}` : 'Ze skrzynki'));
    }));
    const shots = w.p * (w.burst || 1), dmg = w.dmg * (1 + WEAPON_LV_BONUS * (lv - 1)), fav = HERO[p.hero].fav === key, up = P.upgradeCost(lv);
    const row = (n, v, of, txt) => h('div.stat', h('span', n), bar(v, of), h('b', txt));
    const right = [
      h('div.title', this.img('w', key, 92), h('div', h('h4', w.name), h('p', w.line), h('p.tag', { style: { '--r': RARITY[w.rar].color } }, RARITY[w.rar].name))),
      own ? (p.heroes[p.hero].w === key ? h('p.inuse', ic('check', 16), `Trzyma ją ${HERO[p.hero].name}`) : h('button.btn.sm', { onclick: () => { p.heroes[p.hero].w = key; this.tap('ready'); this.save(); this.act.gear(); this.draw(); } }, 'Weź tę broń')) : h('p.hint', 'Tę broń znajdziesz w skrzynkach.'),
      fav ? h('p.hint', `Ulubiona broń: ${HERO[p.hero].name} zadaje nią 8% więcej obrażeń.`) : null,
      row('Obrażenia', dmg * shots, 2600, shots > 1 ? `${shots} × ${num(dmg)}` : num(dmg)), row('Zasięg', w.r, 900, num(w.r)), row('Prędkość', w.v, 1650, num(w.v)), row('Ładowanie', 2.2 - w.rl, 1.9, `${dec(w.rl)} s`), row('Magazynek', w.mag, 6, w.mag),
      this.traits(w).length ? h('p.traits', this.traits(w).map(t => h('span', t))) : null,
      own ? this.upgradeBox('weapons', key, own, lv, up, MAX_WEAPON_LV, `Następny poziom: +${Math.round(WEAPON_LV_BONUS * 100)}% obrażeń`) : null,
    ];
    return this.two(left, right, 'weapons');
  }
  upgradeBox(kind, key, own, lv, up, max, text) {
    if (lv >= max) return h('p.inuse', ic('star', 16), `Poziom ${lv}, najwyższy`);
    return h('div.upg', h('h5', `Poziom ${lv}`, h('span', text)), bar(own.c, up.cards, `Kopie: ${own.c} / ${up.cards}`),
      h('button.btn.sm', { disabled: !P.canUpgrade(this.p, kind, key), onclick: () => { if (P.upgrade(this.p, kind, key)) { this.tap('level'); this.save(); this.act.gear(); this.draw(); } } }, 'Ulepsz ', coins(up.coins)),
      own.c < up.cards ? h('p.hint', 'Kopie wypadają ze skrzynek.') : this.p.coins < up.coins ? h('p.hint', `Brakuje ${num(up.coins - this.p.coins)} ścinków.`) : null);
  }

  // ---------- perki ----------
  draw_perks() {
    const p = this.p, key = PERK[this.sel.perk] ? this.sel.perk : p.eq.find(Boolean) || 'karton', d = PERK[key], own = p.perks[key], lv = own?.l || 1, up = P.upgradeCost(lv), at = p.eq.indexOf(key);
    const slots = h('div.slots', p.eq.map((k, i) => {
      const open = P.slotOpen(p, i);
      return h('button.slot' + (k ? '.full' : ''), { style: k ? { '--r': RARITY[PERK[k].rar].color } : {}, onclick: () => { this.tap(); if (k) { this.sel.perk = k; this.draw(); } } }, ic(k ? PERK[k].icon : open ? 'plus' : 'lock', 24), h('span', k ? PERK[k].name : open ? 'Wolne miejsce' : `Od poziomu ${PERK_SLOT_LEVELS[i]}`));
    }));
    const left = [slots, h('div.grid.perks', PERKS.map(x => {
      const o = p.perks[x.key];
      return this.card({ rar: x.rar, on: x.key === key, used: p.eq.includes(x.key), locked: !o, mark: P.canUpgrade(p, 'perks', x.key) ? '+' : '', pick: () => { this.sel.perk = x.key; this.draw(); } }, h('div.pic', ic(x.icon, 40)), h('b', x.name), h('small', o ? `Poziom ${o.l}` : 'Ze skrzynki'));
    }))];
    const free = p.eq.some((k, i) => !k && P.slotOpen(p, i));
    const right = [
      h('div.title', h('div.pic.big', { style: { '--r': RARITY[d.rar].color } }, ic(d.icon, 52)), h('div', h('h4', d.name), h('p.tag', { style: { '--r': RARITY[d.rar].color } }, RARITY[d.rar].name))),
      h('p.effect', perkText(key, lv)),
      own ? (at >= 0 ? h('button.btn.sm.alt', { onclick: () => { P.equipPerk(p, key); this.tap(); this.save(); this.draw(); } }, 'Zdejmij') : h('button.btn.sm', { disabled: !free, onclick: () => { P.equipPerk(p, key); this.tap('ready'); this.save(); this.draw(); } }, 'Załóż')) : h('p.hint', 'Ten perk znajdziesz w skrzynkach.'),
      own && at < 0 && !free ? h('p.hint', 'Wszystkie otwarte miejsca są zajęte. Zdejmij któryś perk.') : null,
      own ? this.upgradeBox('perks', key, own, lv, up, MAX_PERK_LV, lv < MAX_PERK_LV ? `Potem: ${perkText(key, lv + 1)}` : '') : null,
    ];
    return this.two(left, right, 'perks');
  }

  // ---------- skrzynki ----------
  draw_chests() {
    const p = this.p;
    return h('div.scroll', { 'data-keep': 'chests' }, h('div.shelf', CHESTS.map(c => {
      const n = p.chests[c.key];
      return h('section.sheet.box', { style: { '--r': c.colors[1] } }, h('span', { html: chestSvg(c.key, 104) }), h('h4', c.name), h('p', `${c.cards} ${pl(c.cards, 'karta', 'karty', 'kart')} i ${c.coins[0]}–${c.coins[1]} ścinków`),
        h('button.btn.sm', { disabled: !n, onclick: () => this.reveal(c.key) }, n ? `Otwórz (${n})` : 'Otwórz'),
        h('button.btn.sm.alt', { disabled: p.coins < c.price, onclick: () => { if (P.buyChest(p, c.key)) { this.tap('coin'); this.save(); this.draw(); } } }, 'Kup ', coins(c.price)),
        h('p.odds', RARITY.map((r, i) => h('span', { style: { '--r': r.color } }, `${r.name} ${c.odds[i]}%`)), h('span', `Nowa postać ${Math.round(c.hero * 100)}%`)));
    })), h('p.foot', 'Skrzynki dostajesz za wygrane, nowe poziomy i osiągnięcia. Ścinki zarabia się tylko graniem.'));
  }
  reveal(key) {
    const p = this.p, got = P.openChest(p, key);
    if (!got) return;
    this.save(); this.tap('crate');
    const cards = got.map(g => {
      if (g.kind === 'coins') return h('div.won', { style: { '--r': '#ffb916' } }, h('div.pic', ic('coin', 48)), h('b', num(g.n)), h('small', pl(g.n, 'ścinek', 'ścinki', 'ścinków')));
      const d = g.kind === 'hero' ? HERO[g.key] : g.kind === 'weapons' ? WEAPON[g.key] : PERK[g.key];
      return h('div.won' + (d.rar > 1 || g.kind === 'hero' ? '.shine' : ''), { style: { '--r': RARITY[d.rar].color } }, g.kind === 'perks' ? h('div.pic', ic(d.icon, 44)) : this.img(g.kind === 'hero' ? 'h' : 'w', g.key, 84), h('b', d.name), h('small', g.isNew ? (g.kind === 'hero' ? 'Nowa postać!' : g.kind === 'perks' ? 'Nowy perk!' : 'Nowa broń!') : g.sold ? `Komplet, +${g.sold} ścinków` : `${g.n} ${pl(g.n, 'kopia', 'kopie', 'kopii')}`));
    });
    const row = h('div.wonrow', cards), box = h('div.reveal' + (cards.length > 6 ? '.many' : ''), h('span.pop', { html: chestSvg(key, 130) }), row, h('div.row', p.chests[key] ? h('button.btn.sm', { onclick: () => { this.shut(); this.reveal(key); } }, `Następna (${p.chests[key]})`) : null, h('button.btn.sm.alt', { onclick: () => this.shut() }, 'Dobrze')));
    this.dialog(box, { wide: true, onshut: () => { if (this.screen) this.draw(); else this.top(); } });
    cards.forEach((c, i) => { c.style.animationDelay = `${0.45 + i * 0.16}s`; setTimeout(() => { if (box.isConnected) this.tap(c.classList.contains('shine') ? 'rare' : i ? 'card' : 'coin'); }, 450 + i * 160); });
  }

  // ---------- osiągnięcia i odznaki ----------
  draw_awards() {
    const p = this.p, tab = this.sel.tab || 'ach', ready = P.readyAch(p);
    const tabs = h('div.tabs', [['ach', `Osiągnięcia ${Object.keys(p.ach).length + ready}/${ACHIEVEMENTS.length}`], ['badges', `Odznaki ${BADGES.filter(b => P.badgeTier(p, b) >= 0).length}/${BADGES.length}`]].map(([k, t]) => h('button', { 'aria-pressed': tab === k, onclick: () => { this.sel.tab = k; this.tap(); this.draw(); } }, t)),
      tab === 'ach' && ready > 1 ? h('button.btn.sm', { onclick: () => { for (const a of ACHIEVEMENTS) P.claim(p, a.key); this.tap('rare'); this.save(); this.draw(); } }, 'Odbierz wszystkie') : null);
    if (tab === 'badges') return h('div.scroll', { 'data-keep': 'badges' }, tabs, h('div.grid.badges', BADGES.map(b => {
      const t = P.badgeTier(p, b), v = P.stat(p, b.stat), goal = b.goals[Math.min(3, t + 1)];
      return h('button.card' + (p.badge === b.key ? '.on.used' : '') + (t < 0 ? '.locked' : ''), { style: { '--r': t < 0 ? '#5b5170' : TIERS[t].dark }, onclick: () => { if (t >= 0) { P.wearBadge(p, b.key); this.tap(); this.save(); this.draw(); } } }, h('span', { html: badgeSvg(`${b.key}:${t}`, 72) }), h('b', b.name), bar(v, goal), h('small', t === 3 ? `Odznaka ${TIERS[3].name}` : b.key === 'awans' ? `Poziom ${v} z ${goal}` : `${num(v)} z ${num(goal)} ${b.t}`));
    })), h('p.foot', 'Dotknij zdobytej odznaki, żeby ją przypiąć. Znajomi zobaczą ją obok Twojego imienia na arenie.'));
    const order = { ready: 0, open: 1, done: 2 };
    return h('div.scroll', { 'data-keep': 'ach' }, tabs, h('div.list', ACHIEVEMENTS.map(a => [a, P.achState(p, a)]).sort((a, b) => order[a[1]] - order[b[1]]).map(([a, s]) => {
      const v = Math.min(a.goal, P.stat(p, a.stat));
      return h('div.line.' + s, h('div', h('b', a.name), h('small', a.t), s === 'open' && a.goal > 1 ? bar(v, a.goal, `${num(v)} / ${num(a.goal)}`) : null),
        s === 'done' ? h('span.ok', ic('check', 22)) : h('span.prize', a.coins ? coins(a.coins) : h('span', { html: chestSvg(a.chest, 40), title: CHEST[a.chest].name })),
        s === 'ready' ? h('button.btn.sm', { onclick: () => { P.claim(p, a.key); this.tap(a.chest ? 'rare' : 'coin'); this.save(); this.draw(); } }, 'Odbierz') : null);
    })));
  }

  // ---------- konto ----------
  draw_account() {
    const p = this.p, s = p.stats, all = this.store.list();
    const when = t => new Date(t).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const left = [h('h5', 'Konta na tym urządzeniu'), h('div.list', all.map(q => h('button.line' + (q.id === p.id ? '.on' : ''), { onclick: () => { if (q.id !== p.id) { this.act.account(q.id); this.tap('ready'); this.draw(); } } }, this.img('h', q.hero, 44), h('div', h('b', q.name), h('small', `Poziom ${P.level(q)}, ${q.stats.wins} ${pl(q.stats.wins, 'wygrana', 'wygrane', 'wygranych')}`)), q.id === p.id ? h('span.ok', ic('check', 20)) : null))),
      h('div.row.l', h('button.btn.sm', { onclick: () => { this.tap(); this.newAccount(); } }, 'Nowe konto'), h('button.btn.sm.alt', { onclick: () => { this.tap(); this.act.importFile(); } }, 'Wczytaj z pliku'))];
    const facts = [['Mecze', s.matches], ['Wygrane', s.wins], ['Pokonani', s.kills], ['Najwięcej w meczu', s.bestKills], ['Zadane obrażenia', s.dmg], ['Najdalsza fala', s.bestWave], ['Ze znajomymi', s.multi], ['Czas na arenie', `${Math.floor(s.seconds / 3600)} h ${Math.floor(s.seconds / 60) % 60} min`]];
    const right = [
      h('div.title', this.img('h', p.hero, 72), h('div', h('h4', p.name), h('p', 'Gra zapisuje się sama po każdej zmianie.'))),
      h('div.row.l', h('button.link', { onclick: () => this.rename() }, 'Zmień imię'), h('button.link', { onclick: () => this.act.exportFile() }, 'Zapisz konto do pliku'), h('button.link.bad', { onclick: () => this.removeAccount() }, 'Usuń konto')),
      h('h5', 'Zapisy', h('span', 'Punkty, do których możesz wrócić')),
      this.store.slots(p).map((q, i) => h('div.line', h('div', h('b', `Miejsce ${i + 1}`), h('small', q ? `Poziom ${P.level(q)}, ${num(q.coins)} ścinków, ${when(q.saved)}` : 'Puste')),
        h('button.btn.sm.alt', { onclick: () => { const go = () => { if (this.store.saveSlot(p, i)) { this.tap('ready'); this.note('Gra zapisana'); } else this.note('Nie udało się zapisać.'); this.draw(); }; if (q) this.confirm('Nadpisać ten zapis?', `Miejsce ${i + 1} z ${when(q.saved)} zniknie.`, 'Nadpisz', go); else go(); } }, 'Zapisz'),
        q ? h('button.btn.sm', { onclick: () => this.confirm('Wczytać ten zapis?', 'Obecny stan konta zostanie nim zastąpiony.', 'Wczytaj', () => { this.act.loadSlot(i); this.tap('ready'); this.note('Gra wczytana'); this.draw(); }) }, 'Wczytaj') : null)),
      h('h5', 'Statystyki'), h('dl', facts.map(([k, v]) => h('div', h('dt', k), h('dd', typeof v === 'number' ? num(v) : v)))),
    ];
    return this.two(left, right, 'account');
  }
  ask(title, line, value, ok, done, cancel = true) {
    const inp = h('input', { type: 'text', maxlength: 14, value, autocomplete: 'off', spellcheck: 'false', 'aria-label': title });
    const go = () => { const v = P.cleanName(inp.value); if (!v) { inp.focus(); return; } this.shut(); done(v); };
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go(); };
    this.dialog(h('div', h('h4', title), line ? h('p', line) : null, inp, h('div.row', h('button.btn.sm', { onclick: go }, ok), cancel ? h('button.btn.sm.alt', { onclick: () => this.shut() }, 'Anuluj') : null)), { lock: !cancel });
    if (matchMedia('(hover:hover)').matches) setTimeout(() => inp.select(), 50);
  }
  newAccount(first = false) { this.ask(first ? 'Jak masz na imię?' : 'Nowe konto', first ? 'Na tym koncie zapiszą się postacie, bronie i nagrody. Znajomi zobaczą to imię na arenie.' : 'Każde konto ma własne postępy.', first ? 'Gracz' : '', first ? 'Zaczynamy' : 'Utwórz', v => { this.act.create(v); this.tap('ready'); if (this.screen) this.draw(); }, !first); }
  rename() { this.ask('Zmień imię', '', this.p.name, 'Zapisz', v => { this.p.name = v; this.save(); this.act.gear(); this.draw(); }); }
  removeAccount() {
    const p = this.p;
    this.confirm(`Usunąć konto ${p.name}?`, `Zniknie poziom ${P.level(p)}, ${Object.keys(p.heroes).length} postaci, ${Object.keys(p.weapons).length} broni i wszystkie zapisy tego konta. Tego nie da się cofnąć.`, 'Usuń konto', () => { this.act.remove(p.id); if (this.p) this.draw(); });
  }

  // ---------- gra ze znajomymi ----------
  draw_friends() {
    const n = this.act.net(), s = n.session, KIND = {
      wifi: ['wifi', 'Wi-Fi', 'Wszyscy w tej samej sieci albo podłączeni do hotspotu jednego z Was. Najpłynniej.'],
      direct: ['direct', 'Wi-Fi Direct', 'Telefony łączą się wprost, bez routera i internetu.'],
      bt: ['bt', 'Bluetooth', 'Gdy nie ma Wi-Fi. Najlepiej do 4 osób, blisko siebie.'],
      tab: ['tab', 'Drugie okno', 'Otwórz grę w drugim oknie przeglądarki, ustaw je obok tego i dołącz. Do wypróbowania bez telefonów.'],
    };
    if (!s) {
      if (!n.kinds.length) return h('div.sheet.mid', h('h4', 'Grajcie obok siebie w aplikacji'), h('p', 'Przeglądarka nie potrafi łączyć telefonów bez serwera. Aplikacja na Androida robi to przez Wi-Fi, Wi-Fi Direct i Bluetooth, a wersja na komputer przez Wi-Fi.'));
      const kind = n.kinds.includes(this.sel.kind) ? this.sel.kind : n.kinds[0];
      return h('div.scroll', h('p.lead', 'Jedna osoba zakłada grę, reszta dołącza. Internet nie jest potrzebny.'), h('div.kinds', n.kinds.map(k => h('button.card.kind' + (k === kind ? '.on' : ''), { style: { '--r': '#2b59f5' }, 'aria-pressed': k === kind, onclick: () => { this.sel.kind = k; this.tap(); this.draw(); } }, ic(KIND[k][0], 34), h('b', KIND[k][1]), h('small', KIND[k][2])))),
        h('div.row', h('button.btn', { onclick: () => { this.tap(); this.act.host(kind); } }, 'Załóż grę'), h('button.btn.alt', { onclick: () => { this.tap(); this.act.scan(kind); } }, 'Dołącz')),
        n.kinds.includes('tab') ? h('p.foot', 'Żeby grać z telefonami i innymi komputerami, użyj aplikacji na Androida, Windows albo Linuksa.') : null);
    }
    if (!s.isHost && !s.joined) {
      const manual = s.kind === 'wifi' || s.kind === 'direct', inp = h('input', { type: 'text', inputmode: 'decimal', placeholder: '192.168.1.5', 'aria-label': 'Adres gospodarza', value: this.sel.addr || '', autocomplete: 'off' });
      inp.oninput = () => { this.sel.addr = inp.value; }; inp.onkeydown = e => e.stopPropagation();
      return h('div.scroll', h('div.sheet.mid', h('h4', n.busy ? 'Łączę…' : n.found.length ? 'Znalezione gry' : 'Szukam gier w pobliżu…'), n.status ? h('p', n.status) : null, n.error ? h('p.bad', n.error) : null,
        h('div.list', n.found.map(g => h('button.line', { disabled: n.busy, onclick: () => { this.tap(); this.act.join(g.addr); } }, ic('user', 26), h('div', h('b', g.name || 'Gra')), h('span.go', 'Dołącz')))),
        !n.found.length ? h('p.hint', { wifi: 'Gospodarz musi mieć już otwarty pokój przez Wi-Fi w tej samej sieci.', direct: 'Gospodarz musi mieć już otwarty pokój przez Wi-Fi Direct. Szukanie trwa do pół minuty.', bt: 'Na liście pojawią się telefony w pobliżu. Wybierz ten, na którym jest otwarty pokój.', tab: 'Otwórz grę w drugim oknie przeglądarki i załóż tam pokój. Oba okna muszą być widoczne.' }[s.kind]) : null,
        manual && s.kind === 'wifi' ? h('div.addr', h('span', 'Nie ma na liście? Wpisz adres z ekranu gospodarza:'), inp, h('button.btn.sm.alt', { disabled: n.busy, onclick: () => { this.tap(); this.act.join(inp.value); } }, 'Połącz')) : null));
    }
    // poczekalnia
    const host = s.isHost, me = s.players.find(q => q.id === s.myId), others = s.players.filter(q => q.id), wait = others.filter(q => !q.ready).length;
    const row = q => h('div.line' + (q.id === s.myId ? '.on' : ''), this.img('h', q.build.hero, 52), h('div', h('b', q.name, q.badge ? h('span', { html: badgeSvg(q.badge, 22) }) : null), h('small', `${HERO[q.build.hero].name}, ${WEAPON[q.build.weapon].name.toLowerCase()}`)),
      s.mode === 'team' ? h('button.team.t' + q.team, { disabled: !(host || q.id === s.myId), onclick: () => { this.tap(); s.swapTeam(q.id); }, title: 'Zmień drużynę' }, q.team ? 'Drużyna 2' : 'Drużyna 1') : null, h('span.rdy', q.id === 0 ? 'Gospodarz' : q.ready ? 'Gotowe' : 'Wybiera'));
    const left = [h('h5', `W pokoju ${s.players.length} z ${MAX_PLAYERS[s.kind]}`), h('div.list', s.players.map(row)), host ? null : h('p.hint', 'Mecz zaczyna gospodarz, gdy wszyscy będą gotowi.'), s.players.length < 2 ? h('p.hint', 'Czekam na znajomych. Niech wybiorą „Ze znajomymi”, to samo połączenie i „Dołącz”.') : null,
      host && n.info ? h('p.hint', s.kind === 'bt' ? `Szukajcie telefonu: ${n.info}` : `Adres do wpisania ręcznie: ${n.info}`) : null, n.status ? h('p.hint', n.status) : null, n.error ? h('p.bad', n.error) : null];
    const right = [h('h5', 'Tryb'), Object.entries(MODES).map(([k, m]) => h('button.opt', { 'aria-pressed': s.mode === k, disabled: !host, onclick: () => { this.tap(); s.setMode(k); } }, ic(m.icon, 24), h('div', h('b', m.name), h('small', m.multi)))),
      h('button.opt', { disabled: !host, onclick: () => { this.tap(); this.levels(s.diff, i => { s.setDiff(i); this.draw(); }); } }, pips(s.diff), h('div', h('b', `Boty: ${DIFFS[s.diff].name}`), h('small', host ? 'Stuknij, żeby zmienić poziom trudności' : 'Poziom trudności wybiera gospodarz'))),
      h('button.opt', { 'aria-pressed': s.fair, disabled: !host, onclick: () => { this.tap(); s.setFair(!s.fair); } }, ic(s.fair ? 'check' : 'lock', 24), h('div', h('b', 'Równe szanse'), h('small', s.fair ? 'Poziomy postaci, broni i perków nie liczą się' : 'Każdy gra tym, co sobie rozwinął'))),
      h('div.row.l.acts', host ? h('button.btn', { disabled: s.players.length < 2 || s.playing, onclick: () => { this.tap(); this.act.begin(); } }, wait && others.length ? 'Start mimo to' : 'Start') : s.busy ? h('p.inuse', 'Trwa mecz. Wejdziesz do następnego') : h('button.btn', { onclick: () => { this.tap('ready'); s.ready(!me?.ready); } }, me?.ready ? 'Jeszcze nie' : 'Gotowe'),
        h('button.btn.sm.alt', { onclick: () => { this.tap(); this.fromRoom = true; this.open('heroes'); } }, 'Zmień postać'), h('button.btn.sm.alt', { onclick: () => { this.tap(); this.fromRoom = true; this.open('weapons'); } }, 'Zmień broń'))];
    return this.two(left, right, 'room');
  }

  // ---------- okna i dymki ----------
  dialog(content, { wide, lock, onshut } = {}) {
    const d = $('dlg'); d.firstElementChild.className = wide ? 'wide' : ''; d.firstElementChild.replaceChildren(content); d.hidden = false;
    this.onshut = onshut; this.dlgBack = lock ? null : () => this.shut();
    d.onclick = e => { if (e.target === d && !lock && !wide) this.shut(); };
  }
  shut() { const f = this.onshut; this.onshut = null; $('dlg').hidden = true; f?.(); }
  confirm(title, text, ok, done) { this.dialog(h('div', h('h4', title), h('p', text), h('div.row', h('button.btn.sm', { onclick: () => { this.shut(); done(); } }, ok), h('button.btn.sm.alt', { onclick: () => this.shut() }, 'Anuluj')))); }
  pause(multi, o) {
    this.dialog(h('div', h('h4', multi ? 'Gra ze znajomymi' : 'Pauza'), h('p', multi ? 'Mecz trwa dalej, gdy patrzysz na to okno.' : 'Mecz poczeka. Możesz też wrócić do niego później z menu.'), h('div.row', h('button.btn.sm', { onclick: () => this.shut() }, 'Gram dalej'), multi ? null : h('button.btn.sm.alt', { onclick: () => { this.onshut = null; this.shut(); o.save(); } }, 'Zapisz i wyjdź'), h('button.btn.sm.alt', { onclick: () => { this.onshut = null; this.shut(); o.quit(); } }, multi ? 'Wyjdź z gry' : 'Poddaj mecz'))), { onshut: o.resume });
  }
  note(text) { const n = $('note'); n.textContent = text; n.getAnimations().forEach(a => a.cancel()); n.animate([{ opacity: 0, transform: 'translate(-50%,-16px)' }, { opacity: 1, transform: 'translate(-50%,0)', offset: 0.08 }, { opacity: 1, transform: 'translate(-50%,0)', offset: 0.88 }, { opacity: 0, transform: 'translate(-50%,-8px)' }], 3200); }

  // ---------- koniec meczu ----------
  loot(r) {
    const p = this.p, a = P.accountProgress(p), hp = P.heroProgress(p, r.hero), low = innerHeight < 480, most = low ? 1 : 3; // na niskim ekranie krócej, żeby przyciski się zmieściły
    const extra = [r.levelUp ? h('p.big', ic('arrow', 20), `Konto na poziomie ${r.levelUp}`) : null, r.slot ? h('p.big', ic('sheet', 20), 'Nowe miejsce na perk') : null, r.heroUp ? h('p.big', ic('user', 20), `${HERO[r.hero].name} na poziomie ${r.heroUp}: masz punkt rozwoju`) : null,
      ...r.ach.slice(0, most).map(x => h('p', ic('crown', 18), `Osiągnięcie: ${x.name}`)), r.ach.length > most ? h('p', `i jeszcze ${r.ach.length - most}`) : null, ...r.badges.slice(0, low ? 1 : 2).map(b => h('p', h('span', { html: badgeSvg(`${b.badge.key}:${b.tier}`, 26) }), `Odznaka ${TIERS[b.tier].name}: ${b.badge.name}`))].filter(Boolean);
    $('loot').replaceChildren(h('div.gain', h('span', { title: 'Doświadczenie' }, ic('star', 20), `+${r.xp}`), coins(r.coins, 20), r.chests.map(c => h('span', { html: chestSvg(c, 44), title: CHEST[c].name })), r.pay !== 1 ? h('span.lvl', payText({ pay: r.pay })) : null),
      h('div.prog', h('span', `Konto ${a.lv}`), bar(a.xp, a.need), h('span', `${HERO[r.hero].name} ${hp.lv}`), bar(hp.xp, hp.need)), extra.length ? h('div.extra', extra) : '');
  }
}
