// Rozgrywa setki meczów bez grafiki i sprawdza, czy zasady trzymają się kupy.
import assert from 'node:assert/strict';
import { Game, PLAY, WON, LOST, DRAW, WORLD, MAXB, applyBuild } from '../src/game.js';
import { HEROES, WEAPONS, PERKS, SUPERS, BOOSTS, ACHIEVEMENTS, BADGES, CHESTS, HERO, WEAPON } from '../src/data.js';
import { rng } from './rng.mjs';

const pick = (r, a) => a[Math.floor(r() * a.length)];
const drive = (g, i, r) => {
  const p = g.player, c = p.in;
  if (i % 40 === 0) { const a = r() * 6.283; c.mx = Math.cos(a); c.my = Math.sin(a); if (g.time > 12 && g.mode === 'ffa') { const d = Math.hypot(900 - p.x, 900 - p.y) || 1; c.mx = (900 - p.x) / d; c.my = (900 - p.y) / d; } }
  if (i % 25 === 0) { c.fire = true; c.auto = true; }
  c.sup = p.superCharge >= 1;
};
const sane = (g, tag) => {
  for (const b of g.brawlers) if (b.alive) {
    assert.ok(Number.isFinite(b.x + b.y + b.hp + b.ammo + b.shield), `NaN, ${tag}`);
    assert.ok(b.x > 0 && b.x < WORLD && b.y > 0 && b.y < WORLD, `poza areną, ${tag}`);
    assert.ok(b.hp <= b.maxHp + 1e-6 && b.hp > 0, `życie ${b.hp}/${b.maxHp}, ${tag}`);
    assert.equal(b.maxHp, b.baseHp + 360 * b.cubes, tag);
    assert.ok(b.ammo <= b.mag + 1e-6 && b.superCharge <= 1);
  }
  assert.ok(g.bullets.length < 400, `za dużo pocisków: ${g.bullets.length}, ${tag}`);
};

// 1. spójność katalogu
{
  const uniq = l => assert.equal(new Set(l.map(x => x.key)).size, l.length);
  [HEROES, WEAPONS, PERKS, BOOSTS, ACHIEVEMENTS, BADGES, CHESTS].forEach(uniq);
  for (const h of HEROES) { assert.ok(WEAPON[h.fav], h.key); assert.ok(SUPERS[h.sup], h.key); }
  for (const c of CHESTS) assert.equal(c.odds.reduce((a, b) => a + b), 100);
  for (const s of Object.keys(SUPERS)) assert.ok(HEROES.some(h => h.sup === s), `nikt nie ma supermocy ${s}`);
}

// 2. pełne mecze w trzech trybach
for (const mode of ['ffa', 'team', 'waves']) {
  const n = mode === 'ffa' ? 150 : 40, s = { won: 0, lost: 0, draw: 0, open: 0, time: 0 };
  for (let seed = 1; seed <= n; seed++) {
    const r = rng(seed), g = new Game(r), hero = pick(r, HEROES).key, weapon = pick(r, WEAPONS).key;
    const perks = Object.fromEntries([0, 1, 2].map(() => [pick(r, PERKS).key, 1 + Math.floor(r() * 5)]));
    g.start({ mode, build: { hero, weapon, wl: 1 + Math.floor(r() * 5), up: [2, 2, 2, 2], perks } });
    assert.equal(g.brawlers.length, { ffa: 7, team: 8, waves: MAXB }[mode]);
    for (let i = 0; i < 60 * 400 && g.state === PLAY; i++) { drive(g, i, r); g.update(1 / 60); g.events.length = 0; sane(g, `${mode} seed ${seed} ${hero}/${weapon}`); }
    if (g.state === WON) s.won++; else if (g.state === LOST) s.lost++; else if (g.state === DRAW) s.draw++; else s.open++;
    if (mode === 'ffa' && g.state === LOST) assert.ok(g.placement >= 2 && g.placement <= 7);
    s.time += g.time;
  }
  assert.ok(s.lost > 0, mode); if (mode !== 'waves') assert.ok(s.won > 0, mode);
  assert.ok(s.open <= n * 0.05, `${mode}: ${s.open} meczów bez końca`);
  console.log(`${mode}: ${n} meczów, wygrane ${s.won}, przegrane ${s.lost}, remisy ${s.draw}, bez końca ${s.open}, średnio ${(s.time / n).toFixed(0)} s`);
}

// 3. każda broń i każda supermoc naprawdę rani albo działa
const duel = (hero, weapon, perks = {}) => {
  const g = new Game(rng(3)); g.start({ build: { hero, weapon, perks } });
  g.walls.length = 4; g.bushes.length = 0; g.crates.length = 0; g.crateT = 1e9;
  g.brawlers.length = 2; g.solo = false;
  const [a, b] = g.brawlers; b.ctrl = 'net'; b.human = true;
  Object.assign(a, { x: 800, y: 900 }); Object.assign(b, { x: 930, y: 900, maxHp: 1e6, hp: 1e6, baseHp: 1e6, shield: 0 });
  return { g, a, b };
};
for (const w of WEAPONS) {
  const { g, a, b } = duel('kogut', w.key);
  let hits = 0;
  for (let i = 0; i < 60 * 6; i++) { if (i % 30 === 0) { a.in.fire = true; a.in.auto = true; } b.x = 930; b.y = 900; b.kx = b.ky = 0; g.update(1 / 60); hits += g.events.filter(e => e.type === 'hit').length; g.events.length = 0; }
  assert.ok(hits > 2 && b.hp < 1e6 - 1500, `${w.key} nie rani: ${1e6 - b.hp}`);
}
for (const h of HEROES) {
  const { g, a, b } = duel(h.key, 'tuba');
  a.superCharge = 1; a.hp = 1000; a.in.sup = true;
  let ev = null;
  for (let i = 0; i < 60 * 2; i++) { g.update(1 / 60); ev ||= g.events.find(e => e.type === 'super'); g.events.length = 0; }
  assert.equal(ev?.kind, h.sup);
  const ok = { shield: a.shield > 0, heal: a.hp > 1000, ghost: a.ghost > 0, rage: a.rage > 0 }[h.sup] ?? b.hp < 1e6 - 400;
  assert.ok(ok, `supermoc ${h.sup} (${h.key}) nic nie zrobiła`);
}
// 4. niespodzianki, perki z hakami
for (const bo of BOOSTS) { const { g, a } = duel('kogut', 'tuba'); a.hp = 500; g.giveBoost(a, bo.key); assert.ok(g.events.some(e => e.type === 'crate' && e.label)); for (let i = 0; i < 60 * 20; i++) g.update(1 / 60); assert.equal(a.weapon, 'tuba'); assert.equal(Object.keys(a.boosts).length, 0, bo.key); }
{ const { g, a, b } = duel('kogut', 'tuba', { kopia: 1 }); g.damage(a, 99999, b, { x: 0, y: 0 }); assert.ok(a.alive && a.revived); a.safe = 0; g.damage(a, 99999, b, { x: 0, y: 0 }); assert.ok(!a.alive); }
{ const { g, a, b } = duel('kogut', 'tuba', { kolce: 5 }); b.mods.kolce = 20; const hp = a.hp; g.damage(b, 1000, a, { x: 0, y: 0 }); assert.ok(a.hp < hp, 'kolce'); }

// 5. przerwany mecz wraca z JSON-a i gra dalej tak samo
for (const mode of ['ffa', 'team', 'waves']) {
  const g = new Game(rng(11)); g.start({ mode });
  for (let i = 0; i < 600; i++) { drive(g, i, rng(i)); g.update(1 / 60); g.events.length = 0; }
  const h = new Game(rng(5)); h.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.equal(h.brawlers.length, g.brawlers.length); assert.equal(h.player.hp, g.player.hp); assert.equal(h.bullets.length, g.bullets.length);
  g.player.in = { ...h.player.in }; const a = rng(9), b = rng(9); g.rnd = a; h.rnd = b; g.fields.clear();
  for (let i = 0; i < 300; i++) { g.update(1 / 60); h.update(1 / 60); g.events.length = h.events.length = 0; }
  g.brawlers.forEach((x, i) => { assert.ok(Math.abs(x.x - h.brawlers[i].x) < 1e-6 && Math.abs(x.hp - h.brawlers[i].hp) < 1e-6, `rozjazd po wczytaniu: ${mode} ${i}`); });
}
void applyBuild; void HERO;
console.log(`${WEAPONS.length} broni, ${HEROES.length} postaci, ${PERKS.length} perków, ${BOOSTS.length} niespodzianek, zapis meczu: OK`);
