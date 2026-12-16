const { Menu } = require('electron');

const separator = { type: 'separator' };

function viewMenu(host) {
  return {
    label: 'View',
    submenu: [
      { label: 'Back', click: () => host.back() },
      { label: 'Forward', click: () => host.forward() },
      { label: 'Home', accelerator: 'Cmd+Shift+H', click: () => host.home() },
      separator,
      { label: 'Reload', accelerator: 'Cmd+R', click: () => host.reload() },
      { label: 'Hard Reload', accelerator: 'Cmd+Shift+R', click: () => host.hardReload() },
      separator,
      { label: 'Copy Current URL', accelerator: 'Cmd+Shift+C', click: () => host.copyURL() },
      { label: 'Open in Default Browser', accelerator: 'Cmd+Shift+O', click: () => host.openInBrowser() },
      separator,
      { label: 'Actual Size', accelerator: 'Cmd+0', click: () => host.zoom(0) },
      { label: 'Zoom In', accelerator: 'Cmd+Plus', click: () => host.zoom(1) },
      { label: 'Zoom In', accelerator: 'Cmd+=', visible: false, acceleratorWorksWhenHidden: true, click: () => host.zoom(1) },
      { label: 'Zoom Out', accelerator: 'Cmd+-', click: () => host.zoom(-1) },
      separator,
      { label: 'Developer Tools', accelerator: 'Alt+Cmd+I', click: () => host.toggleDevTools() },
    ],
  };
}

function setMenu(name, host = null) {
  const template = [
    {
      label: name,
      submenu: [{ role: 'about' }, separator, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, separator, { role: 'quit' }],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        separator,
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        ...(host ? [separator, { label: 'Find…', accelerator: 'Cmd+F', click: () => host.showFind() }] : []),
      ],
    },
    ...(host ? [viewMenu(host)] : []),
    {
      role: 'window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(host
          ? [
              { label: 'Fill Screen', accelerator: 'Cmd+Shift+F', click: () => host.fill() },
              { label: 'Center', click: () => host.center() },
            ]
          : []),
        { role: 'togglefullscreen', accelerator: 'Ctrl+Cmd+F' },
        separator,
        { role: 'close', label: 'Close Window' },
        { role: 'front' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

module.exports = { setMenu };
