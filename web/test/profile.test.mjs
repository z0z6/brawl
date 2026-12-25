// Konta, nagrody, skrzynki, zapis i odczyt.
import assert from 'node:assert/strict';
import * as P from '../src/profile.js';
import { HEROES, WEAPONS, PERKS, CHESTS, ACHIEVEMENTS } from '../src/data.js';
import { emptyStats } from '../src/game.js';
import { rng } from './rng.mjs';

const mem = () => { const m = new Map(); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

// konta
const disk = mem(); let st = new P.Store(disk);
assert.equal(st.current(), null);
const ola = st.create('  Ola <b>  '), jan = st.create('Jan');
assert.equal(ola.name, 'Ola b'); assert.equal(st.current().name, 'Jan');
ola.coins = 777; st.save(ola); assert.equal(st.load(ola.id).coins, 777); assert.equal(st.load(jan.id).coins, 120);
st = new P.Store(disk); assert.deepEqual(st.list().map(p => p.name), ['Ola b', 'Jan']); assert.equal(st.current().id, jan.id);

// sloty
assert.ok(st.saveSlot(ola, 1)); ola.coins = 5; st.save(ola); const back = st.loadSlot(ola, 1); assert.equal(back.coins, 777); assert.equal(st.load(ola.id).coins, 777); assert.equal(st.slots(ola)[0], null);

// uszkodzony zapis wraca z kopii
ola.coins = 900; st.save(ola); ola.coins = 901; st.save(ola);
disk.setItem('ab-p-' + ola.id, disk.getItem('ab-p-' + ola.id).slice(0, -20)); assert.equal(st.load(ola.id).coins, 900);

// plik
const text = st.exportText(jan), other = new P.Store(mem()), got = other.importText(text);
assert.equal(got.name, 'Jan'); assert.equal(other.current().id, jan.id); assert.equal(other.importText(text) && other.list().length, 1);
for (const bad of ['', '{}', text.replace('"coins":120', '"coins":99999')]) assert.throws(() => other.importText(bad));
// bzdury w środku nie wywracają gry
const odd = P.sanitize({ ...jan, coins: -5, xp: 'x', hero: 'nikt', heroes: { kogut: { xp: 0, up: [9, 9, 9, 9], w: 'nic' }, __proto__x: 1 }, eq: ['karton', 'karton', 'zle'], stats: null, badge: 'zwyciezca' });
assert.deepEqual([odd.coins, odd.xp, odd.hero, odd.heroes.kogut.up, odd.heroes.kogut.w, odd.eq, odd.badge], [0, 0, 'kogut', [0, 0, 0, 0], 'tuba', ['karton', null, null], '']);
st.remove(jan.id); assert.equal(st.list().length, 1); assert.equal(st.current().id, ola.id);

// kariera: 400 meczów, wydawanie wszystkiego na bieżąco
const r = rng(4), p = st.create('Bot'); let first = 0, matchesToAll = 0;
for (let i = 1; i <= 400; i++) {
  const s = emptyStats(); s.kills = Math.floor(r() * 4); s.dmg = s.kills * 3600 + r() * 3000; s.cubes = Math.floor(r() * 4); s.crates = Math.floor(r() * 3); s.supers = Math.floor(r() * 3);
  const place = 1 + Math.floor(r() * 7), won = place === 1;
  const res = P.reward(p, { mode: 'ffa', won, place, of: 7, multi: i % 5 === 0, hpLeft: won ? r() : 0, time: 40, st: s });
  assert.ok(res.xp > 0 && res.coins > 0);
  for (const a of ACHIEVEMENTS) if (P.achState(p, a) === 'ready') assert.ok(P.claim(p, a.key));
  for (const c of CHESTS) while (p.chests[c.key]) { const got = P.openChest(p, c.key, r); assert.ok(got.length > c.cards); if (!first && got.some(x => x.isNew)) first = i; }
  for (const h of HEROES) if (!p.heroes[h.key] && p.coins > h.price + 300) assert.ok(P.buyHero(p, h.key));
  for (const k of ['weapons', 'perks']) for (const key of Object.keys(p[k])) P.upgrade(p, k, key);
  p.hero = Object.keys(p.heroes)[i % Object.keys(p.heroes).length];
  for (let t = 0; t < 4; t++) P.raise(p, p.hero, t);
  if (i === 5) assert.ok(P.level(p) >= 2);
  if (!matchesToAll && Object.keys(p.heroes).length === HEROES.length) matchesToAll = i;
  assert.ok(p.coins >= 0);
  assert.deepEqual(JSON.parse(JSON.stringify(P.sanitize(p))), JSON.parse(JSON.stringify(p)), 'zapis i odczyt zmieniają konto');
}
assert.equal(P.claim(p, 'first'), null);
assert.ok(P.equipPerk(p, 'krok') && p.eq.includes('krok')); assert.ok(P.equipPerk(p, 'krok') && !p.eq.includes('krok'));
const b = P.buildOf(p); assert.ok(P.botPower(b) >= 1); assert.deepEqual(P.cleanBuild({ hero: 'x', weapon: '__proto__', wl: 99, up: [99], perks: { karton: 77, zly: 1 } }), { hero: 'kogut', weapon: 'tuba', wl: 5, up: [5, 0, 0, 0], perks: { karton: 5 } });
console.log(`konta i zapis OK; po 400 meczach: poziom ${P.level(p)}, postacie ${Object.keys(p.heroes).length}/${HEROES.length} (komplet po ${matchesToAll || '>400'}), bronie ${Object.keys(p.weapons).length}/${WEAPONS.length}, perki ${Object.keys(p.perks).length}/${PERKS.length}, osiągnięcia ${Object.keys(p.ach).length}/${ACHIEVEMENTS.length}, ścinki ${p.coins}`);
