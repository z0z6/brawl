// Ten sam symulowany gracz na czterech poziomach trudności. Uruchom: node test/difficulty.mjs [mecze]
import { Game, PLAY, WON } from '../src/game.js';
import { DIFFS } from '../src/data.js';
import { rng } from './rng.mjs';

// gracz średni: trzyma dystans, trochę zwleka ze strzałem i czasem się gubi
export function human(g, i, r) {
  const p = g.player, c = p.in, tg = g.nearestVisible(p);
  if (!p.alive) return;
  if (i % 12 === 0) {
    let x = 0, y = 0;
    if (g.mode === 'ffa' && Math.hypot(p.x - 900, p.y - 900) > g.zoneR - 130) { x = 900 - p.x; y = 900 - p.y; }
    else if (tg) {
      const d = Math.hypot(tg.x - p.x, tg.y - p.y), a = Math.atan2(tg.y - p.y, tg.x - p.x) + (d > p.def.r * 0.8 ? 0.35 : d < p.def.r * 0.45 ? 2.5 : 1.5) * (Math.floor(g.time / 2.2) % 2 ? 1 : -1);
      x = Math.cos(a); y = Math.sin(a);
      if (g.mode !== 'ffa' && d > p.def.r) [x, y] = g.steer(p, tg);
    } else { const f = g.crates[0] || g.nearestFoe(p) || { x: 900, y: 900 }; [x, y] = g.steer(p, { id: 99, ...f, x: f.x, y: f.y }); }
    const l = Math.hypot(x, y) || 1; c.mx = x / l; c.my = y / l;
  }
  if (tg && i % 24 === 0 && Math.hypot(tg.x - p.x, tg.y - p.y) < p.def.r && r() < 0.8) { c.fire = true; c.auto = true; }
  c.sup = p.superCharge >= 1 && !!tg;
}
export function run(mode, diff, n, step = 1 / 40) {
  const s = { win: 0, place: 0, kills: 0, wave: 0, time: 0 };
  for (let k = 1; k <= n; k++) {
    const r = rng(k * 31 + 7), g = new Game(r);
    g.start({ mode, diff });
    for (let i = 0; i < 40 * 420 && g.state === PLAY; i++) { human(g, i, r); g.update(step); g.events.length = 0; }
    s.win += g.state === WON; s.place += g.player.place || 1; s.kills += g.player.st.kills; s.wave += g.player.st.waves; s.time += g.time;
  }
  for (const q in s) s[q] /= n;
  return s;
}
if (process.argv[1].endsWith('difficulty.mjs')) {
  const n = +process.argv[2] || 200;
  for (const mode of ['ffa', 'team', 'waves']) for (const [i, d] of DIFFS.entries()) {
    const s = run(mode, i, mode === 'ffa' ? n : Math.ceil(n / 4));
    console.log(`${mode.padEnd(6)}${d.name.padEnd(27)} wygrane ${(s.win * 100).toFixed(0).padStart(3)}%  ${mode === 'ffa' ? `miejsce ${s.place.toFixed(1)}` : mode === 'waves' ? `fale ${s.wave.toFixed(1)}` : ''}  pokonani ${s.kills.toFixed(1)}  czas ${s.time.toFixed(0)} s`);
  }
}
