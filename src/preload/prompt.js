const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pwage', {
  onShow: (listener) => ipcRenderer.on('prompt:show', (_event, payload) => listener(payload)),
  done: (answer) => ipcRenderer.send('prompt:done', answer),
});
