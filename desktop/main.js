// Arena Brawl na komputer: okno z tą samą grą co na telefonie, plus gra przez Wi-Fi i pliki kont.
const { app, BrowserWindow, Menu, ipcMain, dialog } = require('electron');
const fs = require('node:fs'), path = require('node:path');
const { Lan } = require('./lan.js');

// Przenośny EXE trzyma konta w folderze obok siebie, więc całość można nosić na pendrivie.
const home = process.env.PORTABLE_EXECUTABLE_DIR;
if (process.env.ARENA_DATA) app.setPath('userData', process.env.ARENA_DATA);
else if (home) try {
  const d = path.join(home, 'ArenaBrawl-dane');
  fs.mkdirSync(d, { recursive: true }); fs.accessSync(d, fs.constants.W_OK);
  app.setPath('userData', d);
} catch { /* folder tylko do odczytu: zostaje zwykłe miejsce w profilu użytkownika */ }
app.commandLine.appendSwitch('lang', 'pl');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('disable-component-update'); // gra nie łączy się z internetem

const page = app.isPackaged ? path.join(__dirname, 'game', 'index.html') : path.join(__dirname, '../app/src/main/assets/index.html');
let win = null, lan = null;
const js = code => { if (win && !win.isDestroyed()) win.webContents.executeJavaScript(code).catch(() => {}); };

function create() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 640, minHeight: 360, show: false, backgroundColor: '#f3cf6b', title: 'Arena Brawl',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type !== 'keyDown') return;
    if (k.key === 'F11' || (k.key === 'Enter' && k.alt)) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  win.loadFile(page);
  if (process.env.ARENA_SMOKE) smoke(process.env.ARENA_SMOKE);
}

// Próba uruchomienia w GitHub Actions: czy gra wstała i rysuje. Wynik i zrzut ekranu trafiają do podanego folderu.
async function smoke(dir) {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let out = { ok: false };
  for (let i = 0; i < 60 && !out.ok; i++) {
    await wait(1000);
    out = await win.webContents.executeJavaScript(`(()=>{const a=window.arena;if(!a)return{ok:false,screen:document.body.dataset.s};if(!a.game.on){document.querySelector('#dlg .btn')?.click();a.start()}return{ok:a.game.on&&a.game.time>.2,time:a.game.time,brawlers:a.game.brawlers.length,lan:AndroidLan.kinds()}})()`).catch(e => ({ ok: false, error: String(e) }));
  }
  fs.writeFileSync(path.join(dir, 'start.png'), (await win.webContents.capturePage()).toPNG());
  fs.writeFileSync(path.join(dir, 'start.json'), JSON.stringify({ ...out, data: app.getPath('userData') }));
  app.exit(out.ok ? 0 : 1);
}

// ---------- sieć ----------
const batch = [];
function toGame(type, data) {
  if (batch.push([type, data]) > 1) return;
  setImmediate(() => { const b = JSON.stringify(batch.splice(0)); js(`window.__lan&&window.__lan(${b})`); });
}
const fresh = () => { lan?.close(); batch.length = 0; const l = lan = new Lan((t, d) => { if (lan === l) toGame(t, d); }); return l; };
ipcMain.on('lan', (e, name, ...a) => {
  if (!win || e.sender !== win.webContents) return;
  if (name === 'host') fresh().host(a[1]);
  else if (name === 'scan') fresh().scan();
  else if (name === 'join') lan?.join(a[1]);
  else if (name === 'send') lan?.send(a[0], String(a[1]), !!a[2]);
  else if (name === 'kick') lan?.kick(a[0]);
  else if (name === 'close') { lan?.close(); lan = null; }
});

// ---------- pliki kont ----------
const filters = [{ name: 'Konto Arena Brawl', extensions: ['json'] }];
ipcMain.on('file', async (e, what, name, text) => {
  if (!win || e.sender !== win.webContents) return;
  const reply = (ok, t = '') => js(`window.__file&&window.__file(${JSON.stringify(what)},${ok},${JSON.stringify(t)})`);
  try {
    if (what === 'save') {
      const r = await dialog.showSaveDialog(win, { title: 'Zapisz konto', defaultPath: path.join(home || app.getPath('documents'), path.basename(String(name))), filters });
      if (!r.canceled) { fs.writeFileSync(r.filePath, String(text)); reply(true); }
    } else {
      const r = await dialog.showOpenDialog(win, { title: 'Wczytaj konto', properties: ['openFile'], filters });
      if (r.canceled) return;
      if (fs.statSync(r.filePaths[0]).size > 2e6) throw new Error('za duży plik');
      reply(true, fs.readFileSync(r.filePaths[0], 'utf8'));
    }
  } catch { reply(false); }
});

// dwa okna na tych samych kontach nadpisywałyby sobie zapisy
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(create);
  app.on('window-all-closed', () => { lan?.close(); setTimeout(() => app.quit(), lan ? 300 : 0); });
}
