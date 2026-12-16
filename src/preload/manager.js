const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pwage', {
  list: () => ipcRenderer.invoke('apps:list'),
  install: (url) => ipcRenderer.invoke('apps:install', url),
  open: (id) => ipcRenderer.invoke('apps:open', id),
  save: (id, fields) => ipcRenderer.invoke('apps:save', id, fields),
  reinstall: (id) => ipcRenderer.invoke('apps:reinstall', id),
  uninstall: (id) => ipcRenderer.invoke('apps:uninstall', id),
  openFolder: () => ipcRenderer.invoke('apps:folder'),
});
