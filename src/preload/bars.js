const { contextBridge, ipcRenderer } = require('electron');

const CHANNELS = new Set(['bars:state', 'find:focus', 'find:result', 'outside:url']);

contextBridge.exposeInMainWorld('pwage', {
  find: (query) => ipcRenderer.send('find:query', query),
  step: (query, backwards) => ipcRenderer.send('find:step', query, backwards),
  closeFind: () => ipcRenderer.send('find:close'),
  back: () => ipcRenderer.send('outside:back'),
  openInBrowser: () => ipcRenderer.send('outside:browser'),
  returnToApp: () => ipcRenderer.send('outside:return'),
  on(channel, listener) {
    if (CHANNELS.has(channel)) ipcRenderer.on(channel, (_event, payload) => listener(payload));
  },
});
