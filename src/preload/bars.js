const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pwage', {
  back: () => ipcRenderer.send('outside:back'),
  openInBrowser: () => ipcRenderer.send('outside:browser'),
  returnToApp: () => ipcRenderer.send('outside:return'),
  onURL: (listener) => ipcRenderer.on('outside:url', (_event, payload) => listener(payload)),
});
