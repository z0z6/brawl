import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { DIFFS } from '../src/data.js';
import * as P from '../src/profile.js';
import { run } from './difficulty.mjs';
import { rng } from './rng.mjs';

assert.deepEqual(DIFFS.map(d => d.name), ['Łatwizna', 'Ciut trudniej', 'Trochę trzeba się napocić', 'Jest ciężko']);
// ten sam gracz radzi sobie coraz gorzej
const place = DIFFS.map((d, i) => run('ffa', i, 60).place), wave = [0, 3].map(i => run('waves', i, 12).wave);
for (let i = 1; i < 4; i++) assert.ok(place[i] > place[i - 1], `poziom ${i + 1} nie jest trudniejszy: ${place}`);
assert.ok(wave[0] > wave[1] + 1, `fale: ${wave}`);
// zapisany mecz pamięta poziom, stary zapis dostaje zwykły
const g = new Game(rng(5)); g.start({ mode: 'team', diff: 3 });
const s = JSON.parse(JSON.stringify(g.serialize())), b = new Game(rng(5)); b.restore(s); assert.equal(b.diff, 3);
delete s.diff; b.restore(s); assert.equal(b.diff, 1);
const foe = g.brawlers.find(q => q.team !== g.player.team), pal = g.brawlers.find(q => !q.human && q.team === g.player.team);
assert.equal(g.skill(foe), DIFFS[3]); assert.equal(g.skill(pal), DIFFS[2]);
g.start({ mode: 'ffa', diff: '__proto__' }); assert.equal(g.diff, 1);
// konto: nowe zaczyna od łatwizny, stare od zwykłego, śmieci odpadają
const p = P.newProfile('Ola', 'a'); assert.equal(p.diff, 0);
assert.equal(P.sanitize({ ...p, diff: 3 }).diff, 3); assert.equal(P.sanitize({ ...p, diff: undefined }).diff, 1); assert.equal(P.sanitize({ ...p, diff: 'x' }).diff, 1);
// nagrody rosną z poziomem, a wygrana na najwyższym liczy się do osiągnięcia
const st = { kills: 5, dmg: 100, cubes: 0, crates: 0, supers: 0, pranks: 0, waves: 0 }, pay = [0, 1, 2, 3].map(diff => { const q = P.newProfile('Ola', 'a'), r = P.reward(q, { hero: 'kogut', mode: 'ffa', won: true, place: 1, of: 8, multi: false, hpLeft: 0.5, time: 60, st, diff }); return [r.coins, q.stats.hardWins]; });
for (let i = 1; i < 4; i++) assert.ok(pay[i][0] > pay[i - 1][0]);
assert.deepEqual(pay.map(x => x[1]), [0, 0, 0, 1]);
console.log('trudność ok, średnie miejsca:', place.map(x => x.toFixed(1)).join(' '));
