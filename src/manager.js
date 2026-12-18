const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { BrowserWindow, nativeTheme, shell } = require('electron');
const registry = require('./registry');
const bundle = require('./bundle');
const manifest = require('./manifest');
const { makeIcns } = require('./icon');
const contextMenu = require('./context-menu');
const { isInScope, parse } = require('./scope');
const windowState = require('./window-state');

const BEHAVIORS = new Set(['bar', 'browser']);

const sorted = () => registry.loadAll().sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

async function list() {
  return Promise.all(sorted().map(async (record) => ({ ...record, icon: await bundle.iconDataURL(record) })));
}

function lookup(id) {
  const record = registry.find(id);
  if (!record) throw new Error('That app is no longer in the registry.');
  return record;
}

async function rebuild(record, { previousBundle = null } = {}) {
  const blocker = bundle.installBlocker();
  if (blocker) throw new Error(blocker);
  const icon = bundle.existingIcon(record, previousBundle) ?? (await makeIcns([], record.name));
  await bundle.build(record, icon, previousBundle);
}

async function refuseWhileRunning(record, verb) {
  if (await bundle.isRunning(record)) throw new Error(`Quit ${record.name} before ${verb} it.`);
}

async function install(raw) {
  const blocker = bundle.installBlocker();
  if (blocker) throw new Error(blocker);
  const meta = await manifest.fetchMetadata(raw);
  const record = {
    id: crypto.randomUUID(),
    name: meta.name,
    startURL: meta.startURL,
    scopeURL: meta.scopeURL,
    allowedHosts: [],
    outOfScopeBehavior: 'bar',
    bundleName: bundle.uniqueBundleName(meta.name),
    createdAt: new Date().toISOString(),
  };
  const icns = await makeIcns(await manifest.fetchImages(meta.iconURLs), record.name);
  await bundle.build(record, icns);
  registry.upsert(record);
  return { id: record.id, message: `Installed ${record.name} at ${registry.bundlePath(record)}` };
}

async function open(id) {
  const record = lookup(id);
  if (!fs.existsSync(registry.bundlePath(record))) await rebuild(record);
  const failure = await shell.openPath(registry.bundlePath(record));
  if (failure) throw new Error(failure);
  return {};
}

function hostEntry(raw) {
  const dot = raw.startsWith('.') ? '.' : '';
  const rest = raw.slice(dot.length);
  const url = parse(/^[a-z][a-z\d+.-]*:\/\//i.test(rest) ? rest : `https://${rest}`);
  return url?.hostname ? `${dot}${url.hostname}` : null;
}

function validate(fields) {
  const name = String(fields.name ?? '').trim();
  if (!name) return { field: 'name', message: 'Name cannot be empty.' };
  const startURL = manifest.normalizeInputURL(fields.startURL);
  if (!startURL) return { field: 'startURL', message: 'Start URL must be a valid http or https URL.' };
  const scopeURL = manifest.normalizeInputURL(fields.scopeURL);
  if (!scopeURL) return { field: 'scopeURL', message: 'Scope URL must be a valid http or https URL.' };
  const entries = String(fields.allowedHosts ?? '').split(',').map((h) => h.trim()).filter(Boolean);
  const allowedHosts = entries.map(hostEntry);
  const bad = entries.find((_, i) => !allowedHosts[i]);
  if (bad) return { field: 'allowedHosts', message: `${bad} is not a host name.` };
  if (!isInScope({ scopeURL, allowedHosts }, startURL)) return { field: 'scopeURL', message: 'Scope URL must include the Start URL.' };
  const outOfScopeBehavior = BEHAVIORS.has(fields.outOfScopeBehavior) ? fields.outOfScopeBehavior : 'bar';
  return { values: { name, startURL, scopeURL, allowedHosts, outOfScopeBehavior } };
}

async function save(id, fields) {
  const record = lookup(id);
  const checked = validate(fields);
  if (!checked.values) return { invalid: checked };
  await refuseWhileRunning(record, 'editing');
  const updated = { ...record, ...checked.values };
  if (updated.name !== record.name) updated.bundleName = bundle.uniqueBundleName(updated.name, record.id);
  await rebuild(updated, { previousBundle: registry.bundlePath(record) });
  registry.upsert(updated);
  return { message: `Updated ${updated.name}` };
}

async function reinstall(id) {
  const record = lookup(id);
  await refuseWhileRunning(record, 'reinstalling');
  await rebuild(record);
  return { message: `Reinstalled ${record.name}` };
}

async function reinstallAll() {
  const blocker = bundle.installBlocker();
  if (blocker) throw new Error(blocker);
  const records = sorted();
  const running = [];
  const failed = [];
  for (const record of records) {
    try {
      if (await bundle.isRunning(record)) running.push(record.name);
      else await rebuild(record);
    } catch (err) {
      failed.push(`${record.name} failed: ${err.message}`);
    }
  }
  const done = records.length - running.length - failed.length;
  const apps = (n) => `${n} app${n === 1 ? '' : 's'}`;
  if (!running.length && !failed.length) return { message: `Reinstalled ${apps(done)}` };
  const notes = [`Reinstalled ${done} of ${apps(records.length)}.`];
  if (running.length) notes.push(`Quit ${running.join(', ')} to reinstall ${running.length === 1 ? 'it' : 'them'}.`);
  notes.push(...failed.map((f) => `${f}.`));
  throw new Error(notes.join(' '));
}

async function uninstall(id) {
  const record = lookup(id);
  await refuseWhileRunning(record, 'uninstalling');
  bundle.remove(record);
  registry.remove(record.id);
  return { message: `Removed ${record.name}` };
}

async function openFolder() {
  fs.mkdirSync(registry.appsDir, { recursive: true });
  await shell.openPath(registry.appsDir);
  return {};
}

function handle(ipc, channel, fn) {
  ipc.handle(channel, async (_event, ...args) => {
    try {
      return { ok: true, ...(await fn(...args)) };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  });
}

function openManager() {
  nativeTheme.themeSource = 'dark';
  const bounds = windowState.load({ width: 900, height: 600 });
  const win = new BrowserWindow({
    ...bounds,
    center: bounds.x === undefined,
    minWidth: 560,
    minHeight: 400,
    title: 'PWAge',
    backgroundColor: '#11111b',
    webPreferences: { preload: path.join(__dirname, 'preload', 'manager.js'), sandbox: true, contextIsolation: true },
  });
  windowState.track(win);

  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (event) => event.preventDefault());
  contextMenu.attach(wc);

  handle(wc.ipc, 'apps:list', async () => ({ apps: await list() }));
  handle(wc.ipc, 'apps:install', install);
  handle(wc.ipc, 'apps:open', open);
  handle(wc.ipc, 'apps:save', save);
  handle(wc.ipc, 'apps:reinstall', reinstall);
  handle(wc.ipc, 'apps:reinstall-all', reinstallAll);
  handle(wc.ipc, 'apps:uninstall', uninstall);
  handle(wc.ipc, 'apps:folder', openFolder);

  wc.loadFile(path.join(__dirname, 'ui', 'manager', 'index.html'));
  return { window: win };
}

module.exports = { openManager };
