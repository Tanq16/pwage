const { contextBridge, ipcRenderer } = require('electron');

addEventListener('click', (event) => {
  const link = event.composedPath().find((node) => node instanceof HTMLAnchorElement || node instanceof HTMLAreaElement);
  if (event.isTrusted && link?.href) ipcRenderer.send('page:click', link.href);
}, true);

contextBridge.executeInMainWorld({
  func: (ask) => {
    window.prompt = function prompt(message, value) {
      return ask(message === undefined ? '' : String(message), value === undefined ? '' : String(value));
    };
  },
  args: [(message, value) => ipcRenderer.sendSync('page:prompt', message, value)],
});
