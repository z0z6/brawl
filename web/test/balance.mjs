// Turniej botów: kto wygrywa za często, a kto za rzadko. Uruchom: npm run balance [liczba meczów]
import { Game, applyBuild } from '../src/game.js';
import { HEROES, WEAPONS, PERKS } from '../src/data.js';
import { rng } from './rng.mjs';

const N = +process.argv[2] || 4000;
const tab = { hero: {}, weapon: {}, perk: {} };
const put = (t, k, win, kills) => { const e = tab[t][k] ||= { n: 0, w: 0, k: 0 }; e.n++; e.w += win; e.k += kills; };
let time = 0, open = 0;
for (let i = 0; i < N; i++) {
  const r = rng(i + 1), g = new Game(r);
  g.start(); g.solo = false;
  const pick = a => a[Math.floor(r() * a.length)].key;
  const perks = g.brawlers.map(b => {
    b.ctrl = 'bot'; b.human = true; b.shield = 0; b.shieldT = 0;
    const p = r() < 0.5 ? pick(PERKS) : null;
    applyBuild(b, { hero: pick(HEROES), weapon: pick(WEAPONS), perks: p ? { [p]: 3 } : {} });
    return [b.baseWeapon, p];
  });
  for (let k = 0; k < 60 * 150 && !g.over; k++) { g.update(1 / 40); g.events.length = 0; }
  if (!g.over) open++;
  time += g.time;
  g.brawlers.forEach((b, j) => { const w = g.win === b.team ? 1 : 0; put('hero', b.hero, w, b.st.kills); put('weapon', perks[j][0], w, b.st.kills); put('perk', perks[j][1] || '(bez perka)', w, b.st.kills); });
}
console.log(`${N} meczów, średnio ${(time / N).toFixed(0)} s, bez rozstrzygnięcia ${open}. Równy udział = 14,3%`);
for (const [t, m] of Object.entries(tab)) {
  console.log('\n' + t);
  for (const [k, e] of Object.entries(m).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)) console.log(`  ${k.padEnd(14)} ${(100 * e.w / e.n).toFixed(1).padStart(5)}%  pokonani/mecz ${(e.k / e.n).toFixed(2)}  (n=${e.n})`);
}
