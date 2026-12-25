// Konta graczy, rozwój, nagrody, zapis i odczyt. Bez grafiki; pamięć podaje się z zewnątrz,
// dzięki czemu testy działają bez przeglądarki.
import { DIFFS, cleanDiff,
  HEROES, HERO, START_HEROES, WEAPONS, WEAPON, START_WEAPONS, PERKS, PERK, START_PERKS, CHESTS, CHEST, ACHIEVEMENTS, ACH, BADGES, BADGE,
  MAX_WEAPON_LV, MAX_PERK_LV, CARDS_FOR, COINS_FOR, PERK_SLOT_LEVELS, TRACKS, TRACK_MAX, MAX_HERO_LV, heroXpFor, accountXpFor, levelOf, perkValue, MODES,
} from './data.js';

export const SLOTS = 3;
const VERSION = 1;
const COUNTERS = ['matches', 'wins', 'kills', 'bestKills', 'dmg', 'cubes', 'crates', 'supers', 'pranks', 'waves', 'bestWave', 'teamWins', 'multi', 'multiWins', 'flawless', 'close', 'hardWins', 'pacifist', 'chests', 'upgrades', 'coinsEarned', 'seconds'];

const int = (v, lo, hi, d = lo) => { v = Math.floor(+v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
export const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);

export function newProfile(name, id) {
  const p = {
    v: VERSION, id, name: cleanName(name) || 'Gracz', created: Date.now(), xp: 0, coins: 120,
    heroes: {}, weapons: {}, perks: {}, hero: 'kogut', diff: 0, eq: [null, null, null], chests: { paper: 1, cut: 0, gold: 0, legend: 0 },
    stats: Object.fromEntries(COUNTERS.map(k => [k, 0])), wonWith: {}, ach: {}, badge: '', saved: 0,
  };
  for (const k of START_HEROES) p.heroes[k] = { xp: 0, up: [0, 0, 0, 0], w: 'tuba' };
  for (const k of START_WEAPONS) p.weapons[k] = { l: 1, c: 0 };
  for (const k of START_PERKS) p.perks[k] = { l: 1, c: 0 };
  p.eq[0] = 'karton';
  return p;
}

// Odczyt z pliku lub starego zapisu: przepisujemy tylko to, co znamy, i trzymamy liczby w granicach.
export function sanitize(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== VERSION || !raw.heroes) throw new Error('To nie jest zapis Arena Brawl.');
  const p = newProfile(raw.name, String(raw.id || '').replace(/[^\w-]/g, '').slice(0, 40) || 'p');
  p.created = int(raw.created, 0, 4e12, p.created); p.saved = int(raw.saved, 0, 4e12);
  p.xp = int(raw.xp, 0, 1e8); p.coins = int(raw.coins, 0, 1e8);
  for (const h of HEROES) {
    const r = raw.heroes?.[h.key];
    if (!r) continue;
    const xp = int(r.xp, 0, 1e7), pts = levelOf(xp, heroXpFor, MAX_HERO_LV).lv - 1;
    let up = TRACKS.map((_, i) => int(r.up?.[i], 0, TRACK_MAX, 0));
    if (up.reduce((a, b) => a + b, 0) > pts) up = [0, 0, 0, 0];
    p.heroes[h.key] = { xp, up, w: WEAPON[r.w] ? r.w : 'tuba' };
  }
  for (const [list, key, max] of [[WEAPONS, 'weapons', MAX_WEAPON_LV], [PERKS, 'perks', MAX_PERK_LV]]) {
    for (const x of list) { const r = raw[key]?.[x.key]; if (r) p[key][x.key] = { l: int(r.l, 1, max), c: int(r.c, 0, 999, 0) }; }
  }
  for (const h of Object.values(p.heroes)) if (!p.weapons[h.w]) h.w = 'tuba';
  p.diff = cleanDiff(raw.diff); // konta sprzed poziomów trudności grają dalej na zwykłym
  if (p.heroes[raw.hero]) p.hero = raw.hero;
  const lv = level(p);
  p.eq = [0, 1, 2].map(i => (p.perks[raw.eq?.[i]] && lv >= PERK_SLOT_LEVELS[i] ? raw.eq[i] : null));
  p.eq = p.eq.map((k, i) => (k && p.eq.indexOf(k) === i ? k : null));
  for (const c of CHESTS) p.chests[c.key] = int(raw.chests?.[c.key], 0, 9999, 0);
  for (const k of COUNTERS) p.stats[k] = int(raw.stats?.[k], 0, 1e12, 0);
  for (const h of HEROES) if (raw.wonWith?.[h.key]) p.wonWith[h.key] = 1;
  for (const a of ACHIEVEMENTS) if (raw.ach?.[a.key]) p.ach[a.key] = 1;
  if (BADGE[raw.badge] && badgeTier(p, BADGE[raw.badge]) >= 0) p.badge = raw.badge;
  return p;
}

// ---------- wartości wyliczane ----------
export const level = p => levelOf(p.xp, accountXpFor).lv;
export const accountProgress = p => levelOf(p.xp, accountXpFor);
export const heroProgress = (p, key) => levelOf(p.heroes[key]?.xp || 0, heroXpFor, MAX_HERO_LV);
export const freePoints = (p, key) => heroProgress(p, key).lv - 1 - p.heroes[key].up.reduce((a, b) => a + b, 0);
export function stat(p, key) {
  switch (key) {
    case 'heroCount': return Object.keys(p.heroes).length;
    case 'weaponCount': return Object.keys(p.weapons).length;
    case 'perkCount': return Object.keys(p.perks).length;
    case 'maxWeapon': return Math.max(...Object.values(p.weapons).map(w => w.l));
    case 'maxHero': return Math.max(...Object.keys(p.heroes).map(k => heroProgress(p, k).lv));
    case 'heroWins': return Object.keys(p.wonWith).length;
    case 'level': return level(p);
    default: return p.stats[key] || 0;
  }
}
export const badgeTier = (p, b) => b.goals.filter(g => stat(p, b.stat) >= g).length - 1;
export const badgeCode = p => (p.badge && BADGE[p.badge] ? `${p.badge}:${Math.max(0, badgeTier(p, BADGE[p.badge]))}` : '');
export const achState = (p, a) => (p.ach[a.key] ? 'done' : stat(p, a.stat) >= a.goal ? 'ready' : 'open');
export const readyAch = p => ACHIEVEMENTS.filter(a => achState(p, a) === 'ready').length;
export const chestCount = p => CHESTS.reduce((s, c) => s + p.chests[c.key], 0);
export const slotOpen = (p, i) => level(p) >= PERK_SLOT_LEVELS[i];

// to, z czym postać wchodzi na arenę
export function buildOf(p, hero = p.hero) {
  const h = p.heroes[hero];
  return { hero, weapon: h.w, wl: p.weapons[h.w].l, up: h.up.slice(), perks: Object.fromEntries(p.eq.filter((k, i) => k && slotOpen(p, i)).map(k => [k, p.perks[k].l])) };
}
// równe szanse: zostaje wybór postaci, broni i perków, znikają poziomy
export const fairBuild = b => ({ hero: b.hero, weapon: b.weapon, wl: 1, up: [0, 0, 0, 0], perks: Object.fromEntries(Object.keys(b.perks || {}).map(k => [k, 1])) });
// dane od znajomego przez sieć: tylko znane klucze i dozwolone poziomy
export function cleanBuild(b) {
  const perks = {};
  for (const k of Object.keys(b?.perks || {})) if (PERK[k] && Object.keys(perks).length < 3) perks[k] = int(b.perks[k], 1, MAX_PERK_LV);
  return { hero: HERO[b?.hero] ? b.hero : 'kogut', weapon: WEAPON[b?.weapon] ? b.weapon : 'tuba', wl: int(b?.wl, 1, MAX_WEAPON_LV), up: [0, 1, 2, 3].map(i => int(b?.up?.[i], 0, TRACK_MAX, 0)), perks };
}
// rozwinięta postać spotyka trochę silniejsze boty, ale rozwój i tak się opłaca
// Pierwsze mecze na nowym koncie są łagodniejsze.
export function botPower(b) {
  const extra = b.up[0] * 0.04 + b.up[1] * 0.04 + (b.wl - 1) * 0.06 + Object.values(b.perks).reduce((s, l) => s + 0.02 + 0.01 * l, 0);
  return 1 + extra * 0.4;
}

// ---------- zakupy i rozwój ----------
export function buyHero(p, key) {
  const h = HERO[key];
  if (!h || p.heroes[key] || p.coins < h.price) return false;
  p.coins -= h.price; p.heroes[key] = { xp: 0, up: [0, 0, 0, 0], w: 'tuba' };
  return true;
}
export function raise(p, hero, track) {
  const h = p.heroes[hero];
  if (!h || freePoints(p, hero) < 1 || h.up[track] >= TRACK_MAX) return false;
  h.up[track]++; p.stats.upgrades++;
  return true;
}
export function resetPoints(p, hero) { p.heroes[hero].up = [0, 0, 0, 0]; }

export const upgradeCost = l => ({ cards: CARDS_FOR[l], coins: COINS_FOR[l] });
export function canUpgrade(p, kind, key) {
  const x = p[kind][key];
  if (!x || x.l >= 5) return false;
  const c = upgradeCost(x.l);
  return x.c >= c.cards && p.coins >= c.coins;
}
export function upgrade(p, kind, key) {
  if (!canUpgrade(p, kind, key)) return false;
  const x = p[kind][key], c = upgradeCost(x.l);
  x.c -= c.cards; p.coins -= c.coins; x.l++; p.stats.upgrades++;
  return true;
}
export function equipPerk(p, key) {
  const at = p.eq.indexOf(key);
  if (at >= 0) { p.eq[at] = null; return true; }
  if (!p.perks[key]) return false;
  const free = p.eq.findIndex((k, i) => !k && slotOpen(p, i));
  if (free < 0) return false;
  p.eq[free] = key;
  return true;
}

// ---------- skrzynki z nagrodami ----------
export function buyChest(p, key) {
  const c = CHEST[key];
  if (!c || p.coins < c.price) return false;
  p.coins -= c.price; p.chests[key]++;
  return true;
}
const needed = (x) => { let n = 0; for (let l = x.l; l < 5; l++) n += CARDS_FOR[l]; return n - x.c; };

export function openChest(p, key, rnd = Math.random) {
  const c = CHEST[key];
  if (!c || p.chests[key] < 1) return null;
  p.chests[key]--; p.stats.chests++;
  const out = [], pick = a => a[Math.floor(rnd() * a.length)];
  const coins = c.coins[0] + Math.floor(rnd() * (c.coins[1] - c.coins[0] + 1));
  p.coins += coins; p.stats.coinsEarned += coins;
  out.push({ kind: 'coins', n: coins });
  const locked = HEROES.filter(h => !p.heroes[h.key]);
  if (locked.length && rnd() < c.hero) {
    // im droższa postać, tym rzadziej wypada
    const w = locked.map(h => 1 / h.price), sum = w.reduce((a, b) => a + b, 0);
    let q = rnd() * sum, h = locked[0];
    for (let i = 0; i < locked.length; i++) { q -= w[i]; if (q <= 0) { h = locked[i]; break; } }
    p.heroes[h.key] = { xp: 0, up: [0, 0, 0, 0], w: 'tuba' };
    out.push({ kind: 'hero', key: h.key, isNew: true });
  }
  for (let i = 0; i < c.cards; i++) {
    let q = rnd() * 100, rar = 0;
    for (let r = 0; r < 4; r++) { q -= c.odds[r]; if (q <= 0) { rar = r; break; } }
    const kind = rnd() < 0.55 ? 'weapons' : 'perks';
    const pool = (kind === 'weapons' ? WEAPONS : PERKS).filter(x => x.rar === rar);
    // pierwsza karta w skrzynce zawsze się na coś przyda
    const useful = pool.filter(x => !p[kind][x.key] || needed(p[kind][x.key]) > 0);
    const x = pick(i === 0 && useful.length ? useful : pool), own = p[kind][x.key], n = rar === 3 ? 1 : rar === 2 ? 1 + (rnd() < 0.4) : 1 + Math.floor(rnd() * 3);
    if (!own) { p[kind][x.key] = { l: 1, c: n - 1 }; out.push({ kind, key: x.key, n, isNew: true }); }
    else if (needed(own) <= 0) { const v = [10, 20, 45, 120][rar] * n; p.coins += v; p.stats.coinsEarned += v; out.push({ kind, key: x.key, n, sold: v }); }
    else { own.c += n; out.push({ kind, key: x.key, n }); }
  }
  return out;
}

// ---------- osiągnięcia i odznaki ----------
export function claim(p, key) {
  const a = ACH[key];
  if (!a || achState(p, a) !== 'ready') return null;
  p.ach[key] = 1;
  if (a.coins) { p.coins += a.coins; p.stats.coinsEarned += a.coins; }
  if (a.chest) p.chests[a.chest]++;
  return a;
}
export function wearBadge(p, key) {
  if (!key || !BADGE[key] || badgeTier(p, BADGE[key]) < 0) { p.badge = ''; return !key; }
  p.badge = p.badge === key ? '' : key;
  return true;
}

// ---------- nagroda za mecz ----------
// r = { hero, mode, won, draw, place, of, multi, humans, wave, hpLeft, time, st }
export function reward(p, r) {
  const hero = p.heroes[r.hero] ? r.hero : p.hero;
  const s = p.stats, before = { lv: level(p), hero: heroProgress(p, hero).lv };
  const ready = new Set(ACHIEVEMENTS.filter(a => achState(p, a) !== 'open').map(a => a.key));
  const tiers = Object.fromEntries(BADGES.map(b => [b.key, badgeTier(p, b)]));
  const st = r.st;
  s.matches++; s.kills += st.kills; s.bestKills = Math.max(s.bestKills, st.kills); s.dmg += Math.round(st.dmg);
  s.cubes += st.cubes; s.crates += st.crates; s.supers += st.supers; s.pranks += st.pranks || 0; s.seconds += Math.round(r.time);
  if (r.mode === 'waves') { s.waves += st.waves; s.bestWave = Math.max(s.bestWave, st.waves); }
  if (r.multi) s.multi++;
  if (r.won) {
    s.wins++; p.wonWith[hero] = 1;
    if (r.mode === 'team') s.teamWins++;
    if (r.multi) s.multiWins++;
    if (r.diff === DIFFS.length - 1) s.hardWins++;
    if (r.hpLeft > 0.9) s.flawless++;
    if (r.hpLeft > 0 && r.hpLeft < 0.1) s.close++;
  }
  if (r.mode === 'ffa' && r.place <= 3 && !st.kills) s.pacifist++;

  const placePts = r.mode === 'ffa' ? Math.round(45 * (r.of - r.place) / Math.max(1, r.of - 1)) : r.mode === 'waves' ? st.waves * 9 : r.won ? 45 : 18;
  let xp = 12 + placePts + Math.min(st.kills, 25) * 6 + (r.won ? 20 : 0), coins = 12 + Math.round(placePts * 0.9) + Math.min(st.kills, 25) * 6 + (r.won ? 20 : 0);
  if (r.multi) { xp = Math.round(xp * 1.2); coins = Math.round(coins * 1.2); }
  const pay = DIFFS[cleanDiff(r.diff)].pay;
  xp = Math.round(xp * pay); coins = Math.round(coins * pay);
  const perk = k => (p.eq.includes(k) && slotOpen(p, p.eq.indexOf(k)) ? perkValue(k, p.perks[k].l) : 0);
  xp = Math.round(xp * (1 + perk('nauka') / 100)); coins = Math.round(coins * (1 + perk('szczescie') / 100));
  p.xp += xp; p.heroes[hero].xp += xp; p.coins += coins; s.coinsEarned += coins;

  const chests = [];
  if (r.mode === 'waves' ? st.waves >= 10 : r.won) chests.push(r.mode === 'waves' ? 'cut' : 'paper');
  else if (r.mode === 'waves' ? st.waves >= 5 : r.mode === 'ffa' && r.place === 2) chests.push('paper');
  const after = { lv: level(p), hero: heroProgress(p, hero).lv };
  for (let l = before.lv + 1; l <= after.lv; l++) chests.push(l % 10 === 0 ? 'legend' : l % 5 === 0 ? 'gold' : l % 2 === 0 ? 'cut' : 'paper');
  for (const c of chests) p.chests[c]++;
  return {
    xp, coins, pay, chests, hero, levelUp: after.lv > before.lv ? after.lv : 0, heroUp: after.hero > before.hero ? after.hero : 0,
    slot: PERK_SLOT_LEVELS.findIndex(l => l > before.lv && l <= after.lv) + 1,
    ach: ACHIEVEMENTS.filter(a => !ready.has(a.key) && achState(p, a) === 'ready'),
    badges: BADGES.filter(b => badgeTier(p, b) > tiers[b.key]).map(b => ({ badge: b, tier: badgeTier(p, b) })),
  };
}

// ---------- pamięć: konta, sloty, przerwany mecz, plik ----------
const sum = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };

export class Store {
  // storage: coś z getItem/setItem/removeItem (localStorage albo Map w testach)
  constructor(storage) { this.s = storage; this.ok = true; this.index = this.read('ab-accounts') || { cur: null, ids: [] }; }

  read(key) {
    for (const k of [key, key + '.bak']) {
      try {
        const raw = this.s.getItem(k);
        if (!raw) continue;
        const i = raw.indexOf('|'), body = raw.slice(i + 1);
        if (sum(body) === raw.slice(0, i)) return JSON.parse(body);
      } catch { /* uszkodzony wpis: próbujemy kopii */ }
    }
    return null;
  }
  write(key, v, backup = false) {
    try {
      if (backup) { const old = this.s.getItem(key); if (old) this.s.setItem(key + '.bak', old); }
      const body = JSON.stringify(v);
      this.s.setItem(key, sum(body) + '|' + body);
      this.ok = true;
    } catch { this.ok = false; }
    return this.ok;
  }
  // drugie okno gry mogło w międzyczasie dodać konto
  sync() { this.index = this.read('ab-accounts') || this.index; }
  drop(key) { try { this.s.removeItem(key); this.s.removeItem(key + '.bak'); } catch { /* nic */ } }

  list() { return this.index.ids.map(id => this.load(id)).filter(Boolean); }
  load(id) { const r = this.read('ab-p-' + id); if (!r) return null; try { return sanitize(r); } catch { return null; } }
  current() { return this.index.cur ? this.load(this.index.cur) : null; }
  use(id) { this.sync(); if (!this.index.ids.includes(id)) return null; this.index.cur = id; this.write('ab-accounts', this.index, true); return this.load(id); }
  create(name) {
    const id = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), p = newProfile(name, id);
    this.sync(); this.save(p); this.index.ids.push(id); this.write('ab-accounts', this.index, true); this.use(id);
    return p;
  }
  save(p) { p.saved = Date.now(); return this.write('ab-p-' + p.id, p, true); }
  remove(id) {
    this.sync();
    this.drop('ab-p-' + id); this.drop('ab-m-' + id);
    for (let i = 0; i < SLOTS; i++) this.drop(`ab-s-${id}-${i}`);
    this.index.ids = this.index.ids.filter(x => x !== id);
    if (this.index.cur === id) this.index.cur = this.index.ids[0] || null;
    this.write('ab-accounts', this.index, true);
  }

  // ręczne zapisy: trzy miejsca na konto
  slots(p) { return Array.from({ length: SLOTS }, (_, i) => { const r = this.read(`ab-s-${p.id}-${i}`); if (!r) return null; try { return sanitize(r); } catch { return null; } }); }
  saveSlot(p, i) { return this.write(`ab-s-${p.id}-${i}`, { ...p, saved: Date.now() }); }
  loadSlot(p, i) { const q = this.slots(p)[i]; if (!q) return null; q.id = p.id; this.save(q); return q; }

  // przerwany mecz
  saveMatch(p, m) { return m ? this.write('ab-m-' + p.id, m) : this.drop('ab-m-' + p.id); }
  match(p) { const m = this.read('ab-m-' + p.id); return m && m.v === 1 && MODES[m.mode] ? m : null; }

  // plik: przeniesienie konta na inny telefon
  exportText(p) { const body = JSON.stringify(p); return JSON.stringify({ game: 'arena-brawl', sum: sum(body), profile: p }); }
  importText(text) {
    let o;
    try { o = JSON.parse(text); } catch { throw new Error('Nie udało się odczytać pliku.'); }
    if (o?.game !== 'arena-brawl' || !o.profile) throw new Error('To nie jest zapis Arena Brawl.');
    if (sum(JSON.stringify(o.profile)) !== o.sum) throw new Error('Plik zapisu jest uszkodzony.');
    const p = sanitize(o.profile);
    // to samo konto na tym telefonie nadpisujemy, obce dodajemy obok
    this.sync();
    if (!this.index.ids.includes(p.id)) { this.index.ids.push(p.id); this.write('ab-accounts', this.index, true); }
    this.save(p); this.use(p.id);
    return p;
  }
}
