const fs = require('node:fs');
const path = require('node:path');
const { app } = require('electron');
const registry = require('./registry');
const { setMenu } = require('./menu');

function readBundledRecord() {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.resourcesPath, 'app.json'), 'utf8'));
  } catch {
    return null;
  }
}

function resolveRecord() {
  const flag = process.argv.indexOf('--app-id');
  if (flag >= 0 && process.argv[flag + 1]) {
    const found = registry.find(process.argv[flag + 1]);
    if (found) return found;
  }
  const bundled = readBundledRecord();
  return bundled && (registry.find(bundled.id) ?? bundled);
}

const record = resolveRecord();

app.commandLine.appendSwitch('use-mock-keychain');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.userAgentFallback = app.userAgentFallback
  .replace(/ Electron\/\S+/, '')
  .replace(/\(KHTML, like Gecko\) .*? Chrome\//, '(KHTML, like Gecko) Chrome/');
app.setPath('userData', record ? registry.dataDir(record.id) : registry.managerDataDir());
if (record) app.setName(record.name);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let controller = null;
  const focus = () => {
    const win = controller?.window;
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  };

  app.on('second-instance', focus);
  app.on('activate', focus);
  app.on('window-all-closed', () => app.quit());

  app.whenReady().then(() => {
    if (record) {
      controller = require('./host').openHost(record);
      setMenu(record.name, controller);
    } else {
      controller = require('./manager').openManager();
      setMenu(app.getName());
    }
  });
}
