const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const home = os.homedir();
const supportDir = path.join(home, 'Library', 'Application Support', 'PWAge');
const registryFile = path.join(supportDir, 'apps.json');
const appsDir = path.join(home, 'Applications', 'PWAgeApps');

function loadAll() {
  let data;
  try {
    data = fs.readFileSync(registryFile, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  return JSON.parse(data);
}

function saveAll(apps) {
  fs.mkdirSync(supportDir, { recursive: true });
  const tmp = `${registryFile}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(apps, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(tmp, registryFile);
}

function find(id) {
  return loadAll().find((app) => app.id === id) ?? null;
}

function upsert(app) {
  const apps = loadAll();
  const at = apps.findIndex((a) => a.id === app.id);
  if (at >= 0) apps[at] = app;
  else apps.push(app);
  saveAll(apps);
}

function remove(id) {
  saveAll(loadAll().filter((app) => app.id !== id));
}

const bundlePath = (app) => path.join(appsDir, `${app.bundleName}.app`);
const bundleId = (app) => `com.pwage.app.${app.id}`;
const dataDir = (id) => path.join(supportDir, 'Apps', id);
const managerDataDir = () => path.join(supportDir, 'Manager');

module.exports = { appsDir, loadAll, find, upsert, remove, bundlePath, bundleId, dataDir, managerDataDir };
