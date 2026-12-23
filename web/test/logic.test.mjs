// Rozgrywa 200 meczów bez grafiki i sprawdza, czy zasady trzymają się kupy.
import assert from 'node:assert/strict';
import { Game, PLAY, WON, LOST, WORLD } from '../src/game.js';

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const stats = { won: 0, lost: 0, time: 0, open: 0 };
for (let seed = 1; seed <= 200; seed++) {
  const r = rng(seed), g = new Game(r);
  g.start();
  assert.equal(g.brawlers.length, 7);
  for (let i = 0; i < 60 * 240 && g.state === PLAY; i++) {
    if (i % 40 === 0) { const a = r() * 6.283; g.moveX = Math.cos(a); g.moveY = Math.sin(a);
      if (g.time > 12) { const d = Math.hypot(900 - g.player.x, 900 - g.player.y) || 1; g.moveX = (900 - g.player.x) / d; g.moveY = (900 - g.player.y) / d; } }
    if (i % 25 === 0) { g.fireRequested = true; g.fireAuto = true; }
    g.superRequested = g.player.superCharge >= 1;
    g.update(1 / 60);
    for (const b of g.brawlers) if (b.alive) {
      assert.ok(Number.isFinite(b.x + b.y + b.hp));
      assert.ok(b.x > 0 && b.x < WORLD && b.y > 0 && b.y < WORLD, `poza areną, seed ${seed}`);
      assert.ok(b.hp <= b.maxHp && b.hp > 0);
      assert.equal(b.maxHp, 3600 + 360 * b.cubes);
    }
  }
  if (g.state === WON) { stats.won++; assert.equal(g.aliveCount(), 1); }
  else if (g.state === LOST) { stats.lost++; assert.ok(g.placement >= 1 && g.placement <= 7); }
  else stats.open++;
  stats.time += g.time;
}
assert.ok(stats.won > 0 && stats.lost > 0);
console.log(`200 meczów OK: wygrane ${stats.won}, przegrane ${stats.lost}, bez końca po 4 min ${stats.open}, średnio ${(stats.time / 200).toFixed(0)} s`);
