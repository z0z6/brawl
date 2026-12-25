import './main.js';
import './komiks.css';
import { LOOKS } from './ink.js';

// przełącznik odmian komiksu, tylko w podglądzie
const a = window.arena;
if (a) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'look'; b.title = 'Zmień styl komiksu';
  let i = 0;
  const key = () => LOOKS.findIndex(l => l.key === location.hash.slice(1));
  const set = k => { i = (k + LOOKS.length) % LOOKS.length; b.textContent = `Styl: ${a.view.setLook(i).name}`; if (a.profile) a.ui.top(); };
  b.onclick = () => { set(i + 1); b.blur(); };
  addEventListener('keydown', e => { if (e.code === 'KeyK' && e.target.tagName !== 'INPUT') set(i + 1); });
  addEventListener('hashchange', () => key() >= 0 && set(key()));
  document.body.append(b); set(key() >= 0 ? key() : LOOKS.findIndex(l => l.key === 'kreska'));
  a.look = set;
}
