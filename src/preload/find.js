const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pwage', {
  find: (query) => ipcRenderer.send('find:query', query),
  step: (query, backwards) => ipcRenderer.send('find:step', query, backwards),
  close: () => ipcRenderer.send('find:close'),
  onFocus: (listener) => ipcRenderer.on('find:focus', () => listener()),
  onResult: (listener) => ipcRenderer.on('find:result', (_event, payload) => listener(payload)),
});
