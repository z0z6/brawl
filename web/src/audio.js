// Cały dźwięk liczy syntezator w grze. Nie ma żadnych plików audio.
let ac = null, master, music, sfx, noiseBuf, muted = false, timer = 0, nextBar = 0, bar = 0, level = 0;

try { muted = localStorage.getItem('ab-mute') === '1'; } catch { /* brak pamięci: gramy z dźwiękiem */ }

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('ab-mute', m ? '1' : '0'); } catch { /* nic */ }
  if (ac) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.03);
}

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    setup(ac);
    timer = setInterval(schedule, 120);
    nextBar = ac.currentTime + 0.1;
  }
  if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {});
}
export function suspend() { if (ac) ac.suspend().catch(() => {}); }

export function setup(ctx) {
  ac = ctx;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(comp);
  music = ac.createGain(); music.gain.value = 0.24; music.connect(master);
  sfx = ac.createGain(); sfx.gain.value = 1.4; sfx.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function tone(out, type, f0, f1, t, len, vol, cut = 0) {
  const os = ac.createOscillator(), g = ac.createGain();
  os.type = type; os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  if (cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; os.connect(f).connect(g); } else os.connect(g);
  g.connect(out); os.start(t); os.stop(t + len + 0.02);
}
function noise(out, f0, f1, q, t, len, vol) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(vol * (out === sfx ? 2.8 : 1), t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
}

const last = {};
// near: 1 = tuż obok gracza, 0 = daleko
export function play(name, near = 1) {
  if (!ac || muted || near <= 0.04) return;
  const t = ac.currentTime, v = near * near;
  if (last[name] && t - last[name] < 0.035) return;
  last[name] = t;
  const p = 0.93 + Math.random() * 0.14;
  switch (name) {
    case 'shoot': noise(sfx, 2600 * p, 500, 0.9, t, 0.13, 0.5 * v); tone(sfx, 'triangle', 520 * p, 130, t, 0.12, 0.35 * v); break;
    case 'hit': noise(sfx, 1500 * p, 700, 1.6, t, 0.09, 0.6 * v); tone(sfx, 'square', 240 * p, 90, t, 0.08, 0.14 * v, 1400); break;
    case 'wall': noise(sfx, 4200 * p, 2400, 2, t, 0.05, 0.22 * v); break;
    case 'hurt': tone(sfx, 'sawtooth', 190 * p, 75, t, 0.17, 0.28, 900); noise(sfx, 900, 300, 1, t, 0.13, 0.4); break;
    case 'pickup': [0, 4, 7, 12].forEach((n, i) => tone(sfx, 'triangle', 587 * 2 ** (n / 12), 587 * 2 ** (n / 12), t + i * 0.055, 0.2, 0.24 * v)); break;
    case 'kill': for (let i = 0; i < 7; i++) noise(sfx, 3200 - i * 260, 900, 1.3, t + i * 0.035, 0.11, 0.42 * v); tone(sfx, 'sine', 300, 45, t, 0.4, 0.5 * v); break;
    case 'super': tone(sfx, 'sawtooth', 110, 880, t, 0.32, 0.22 * v, 2600); noise(sfx, 400, 5200, 0.7, t, 0.38, 0.5 * v); tone(sfx, 'sine', 130, 40, t + 0.05, 0.5, 0.6 * v); break;
    case 'ready': [0, 7, 12, 16].forEach((n, i) => tone(sfx, 'square', 440 * 2 ** (n / 12), 440 * 2 ** (n / 12), t + i * 0.06, 0.16, 0.1, 2600)); break;
    case 'twang': tone(sfx, 'triangle', 760 * p, 210, t, 0.16, 0.42 * v); tone(sfx, 'square', 380 * p, 190, t, 0.05, 0.1 * v, 1800); break;
    case 'rattle': for (let i = 0; i < 5; i++) noise(sfx, 3000 * p, 1400, 1.6, t + i * 0.055, 0.05, 0.4 * v); break;
    case 'boom': noise(sfx, 1500 * p, 260, 0.7, t, 0.2, 0.7 * v); tone(sfx, 'sine', 190 * p, 55, t, 0.18, 0.5 * v); break;
    case 'snap': noise(sfx, 5200, 900, 0.8, t, 0.09, 0.6 * v); tone(sfx, 'square', 1300 * p, 160, t, 0.12, 0.16 * v, 3200); break;
    case 'thump': tone(sfx, 'sine', 240 * p, 70, t, 0.22, 0.6 * v); noise(sfx, 700, 300, 1, t, 0.12, 0.35 * v); break;
    case 'spray': noise(sfx, 4600 * p, 2600, 0.6, t, 0.16, 0.34 * v); break;
    case 'clack': noise(sfx, 2300 * p, 1500, 3, t, 0.05, 0.6 * v); noise(sfx, 1500 * p, 900, 3, t + 0.05, 0.05, 0.5 * v); break;
    case 'whoosh': noise(sfx, 700 * p, 3200, 0.9, t, 0.2, 0.4 * v); tone(sfx, 'triangle', 660 * p, 990, t, 0.14, 0.18 * v); break;
    case 'buzz': tone(sfx, 'sawtooth', 210 * p, 270, t, 0.24, 0.2 * v, 1300); tone(sfx, 'sawtooth', 217 * p, 262, t, 0.24, 0.16 * v, 1300); break;
    case 'blast': noise(sfx, 900 * p, 130, 0.6, t, 0.34, 0.8 * v); tone(sfx, 'sine', 150, 38, t, 0.34, 0.65 * v); break;
    case 'zap': for (let i = 0; i < 4; i++) tone(sfx, 'square', (1500 - i * 260) * p, 420, t + i * 0.03, 0.04, 0.12 * v, 4200); break;
    case 'burn': noise(sfx, 1900 * p, 900, 1.2, t, 0.1, 0.22 * v); break;
    case 'crate': noise(sfx, 1400, 3800, 1, t, 0.16, 0.5 * v); [0, 5, 9, 12, 17].forEach((n, i) => tone(sfx, 'triangle', 440 * 2 ** (n / 12), 440 * 2 ** (n / 12), t + 0.05 + i * 0.05, 0.2, 0.24 * v)); break;
    case 'prank': [4, 3, 2, 1].forEach((n, i) => tone(sfx, 'sawtooth', 196 * 2 ** (n / 12), 185 * 2 ** (n / 12), t + i * 0.13, i === 3 ? 0.4 : 0.12, 0.2 * v, 1100)); break;
    case 'heal': [0, 7, 12].forEach((n, i) => tone(sfx, 'sine', 523 * 2 ** (n / 12), 523 * 2 ** (n / 12), t + i * 0.07, 0.26, 0.26 * v)); break;
    case 'frost': [24, 19, 15, 12].forEach((n, i) => tone(sfx, 'triangle', 392 * 2 ** (n / 12), 380 * 2 ** (n / 12), t + i * 0.04, 0.3, 0.2 * v)); noise(sfx, 6500, 2200, 1, t, 0.4, 0.4 * v); break;
    case 'ghost': noise(sfx, 3000, 400, 1.4, t, 0.4, 0.4 * v); tone(sfx, 'sine', 700, 230, t, 0.4, 0.22 * v); break;
    case 'shield': tone(sfx, 'square', 220, 330, t, 0.2, 0.14 * v, 1500); noise(sfx, 1200, 1800, 2, t, 0.14, 0.4 * v); break;
    case 'fire': noise(sfx, 500, 1900, 0.5, t, 0.5, 0.7 * v); tone(sfx, 'sawtooth', 90, 60, t, 0.45, 0.24 * v, 600); break;
    case 'boss': [0, 1, 0].forEach((n, i) => tone(sfx, 'sawtooth', 98 * 2 ** (n / 12), 92 * 2 ** (n / 12), t + i * 0.22, 0.32, 0.36, 900)); break;
    case 'coin': [0, 5].forEach((n, i) => tone(sfx, 'square', 880 * 2 ** (n / 12), 880 * 2 ** (n / 12), t + i * 0.06, 0.12, 0.08, 4000)); break;
    case 'card': noise(sfx, 2600 * p, 900, 1.2, t, 0.1, 0.5); break;
    case 'rare': [0, 4, 7, 11, 14, 19].forEach((n, i) => tone(sfx, 'triangle', 523 * 2 ** (n / 12), 523 * 2 ** (n / 12), t + i * 0.06, 0.34, 0.22)); break;
    case 'level': [0, 4, 7, 12].forEach((n, i) => { tone(sfx, 'triangle', 392 * 2 ** (n / 12), 392 * 2 ** (n / 12), t + i * 0.09, 0.4, 0.3); tone(sfx, 'square', 784 * 2 ** (n / 12), 784 * 2 ** (n / 12), t + i * 0.09, 0.14, 0.05, 3000); }); break;
    case 'empty': tone(sfx, 'square', 150, 110, t, 0.06, 0.12, 900); break;
    case 'tap': noise(sfx, 3000, 1800, 2, t, 0.05, 0.35); break;
    case 'goo': tone(sfx, 'sine', 170 * p, 330 * p, t, 0.12, 0.3); break;
    case 'won': [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone(sfx, 'triangle', 392 * 2 ** (n / 12), 392 * 2 ** (n / 12), t + i * 0.12, 0.42, 0.3)); break;
    case 'lost': [7, 4, 0, -5].forEach((n, i) => tone(sfx, 'triangle', 330 * 2 ** (n / 12), 320 * 2 ** (n / 12), t + i * 0.18, 0.42, 0.28)); break;
  }
}

// Własna melodia w rytmie oberka (3/8), skala G lidyjska. Każdy takt to trzy ósemki.
const G = 392, S = [0, 2, 4, 6, 7, 9, 11];
const deg = d => G * 2 ** ((S[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7)) / 12);
const A = [[0, 2, 4], [4, 3, 4], [5, 4, 2], [4, null, 4], [6, 5, 4], [3, 4, 5], [4, 2, 1], [0, null, null]];
const B = [[7, 7, 6], [5, 6, 7], [6, 4, 2], [4, null, 4], [5, 3, 5], [4, 2, 4], [3, 1, -1], [0, null, 0]];
const TUNE = [...A, ...A, ...B, ...B], CH = [0, 0, 3, 0, 4, 1, 4, 0];
export const BAR = 0.54;

export const setLevel = v => { level = v; }; // 0 menu, 1 mecz, 2 finał

export function barAt(i, t) {
  const e = BAR / 3, notes = TUNE[i % TUNE.length], root = CH[i % 8], rest = Math.floor(i / 32) % 3 === 2 && level === 1;
  if (!rest) notes.forEach((d, k) => {
    if (d === null) return;
    const f = deg(d), at = t + k * e + (k === 1 ? 0.012 : 0);
    tone(music, 'sawtooth', f, f, at, e * 1.25, 0.2, 2100); tone(music, 'square', f * 1.004, f * 1.004, at, e * 1.1, 0.07, 1700);
  });
  const bass = deg(root - 14);
  tone(music, 'triangle', bass, bass * 0.98, t, e * 1.4, 0.5);
  for (const k of [1, 2]) for (const c of [0, 2, 4]) tone(music, 'triangle', deg(root + c - 7), deg(root + c - 7), t + k * e, e * 0.6, 0.09);
  if (level > 0) { noise(music, 7000, 6000, 1.5, t + e, 0.05, 0.22); noise(music, 7000, 6000, 1.5, t + 2 * e, 0.04, 0.14); tone(music, 'sine', 120, 48, t, 0.14, 0.6); }
  if (level > 1) for (let k = 0; k < 6; k++) noise(music, 5200, 5200, 3, t + k * e / 2, 0.03, 0.14);
}

function schedule() {
  if (!ac || ac.state !== 'running') return;
  if (nextBar < ac.currentTime) nextBar = ac.currentTime + 0.05;
  while (nextBar < ac.currentTime + 0.35) { if (!muted) barAt(bar, nextBar); bar++; nextBar += BAR; }
}
