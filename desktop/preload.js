// Gra widzi komputer tak samo jak telefon: przez AndroidLan (sieć) i AndroidApp (pliki kont).
const { contextBridge, ipcRenderer } = require('electron');
const call = name => (...a) => ipcRenderer.send('lan', name, ...a);
contextBridge.exposeInMainWorld('AndroidLan', {
  kinds: () => '["wifi"]',
  host: call('host'), scan: call('scan'), join: call('join'), send: call('send'), kick: call('kick'), close: call('close'),
});
contextBridge.exposeInMainWorld('AndroidApp', {
  saveFile: (name, text) => ipcRenderer.send('file', 'save', name, text),
  openFile: () => ipcRenderer.send('file', 'open'),
  leave: () => {},
});
