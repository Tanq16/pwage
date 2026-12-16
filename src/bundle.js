const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const registry = require('./registry');

const exec = promisify(execFile);
const INVALID_NAME = /[/:\\?%*|"<>]/g;
const INSTALL_ROOTS = ['/Applications', path.join(os.homedir(), 'Applications')];

async function run(cmd, args) {
  try {
    return (await exec(cmd, args)).stdout;
  } catch (err) {
    throw new Error(`${path.basename(cmd)} failed: ${(err.stderr || err.message).trim()}`);
  }
}

const managerBundle = () => path.resolve(process.execPath, '..', '..', '..');

function installBlocker() {
  const parent = path.dirname(fs.realpathSync(managerBundle()));
  if (INSTALL_ROOTS.some((root) => sameFile(root, parent))) return null;
  return 'Move PWAge to the Applications folder and open it from there to install apps.';
}

function sanitizeBundleName(name) {
  return name.replace(INVALID_NAME, ' ').trim() || 'WebApp';
}

const fileKey = (name) => name.normalize('NFC').toLowerCase();

function uniqueBundleName(name, excludingId = null) {
  const base = sanitizeBundleName(name);
  const taken = new Set(registry.loadAll().filter((app) => app.id !== excludingId).map((app) => fileKey(app.bundleName)));
  if (!taken.has(fileKey(base))) return base;
  let n = 2;
  while (taken.has(fileKey(`${base} ${n}`))) n++;
  return `${base} ${n}`;
}

async function isRunning(app) {
  return (await run('/usr/bin/lsappinfo', ['find', `bundleid=${registry.bundleId(app)}`])).trim() !== '';
}

const iconFile = (bundle) => path.join(bundle, 'Contents', 'Resources', 'AppIcon.icns');

const iconCache = new Map();

async function iconDataURL(app) {
  const icns = iconFile(registry.bundlePath(app));
  let stat;
  try {
    stat = fs.statSync(icns);
  } catch {
    return null;
  }
  const version = `${stat.ino}:${stat.mtimeMs}`;
  const cached = iconCache.get(icns);
  if (cached?.version === version) return cached.url;
  const png = path.join(os.tmpdir(), `pwage-icon-${crypto.randomUUID()}.png`);
  try {
    await run('/usr/bin/sips', ['-s', 'format', 'png', '-Z', '128', icns, '--out', png]);
    const url = `data:image/png;base64,${fs.readFileSync(png).toString('base64')}`;
    iconCache.set(icns, { version, url });
    return url;
  } catch {
    return null;
  } finally {
    fs.rmSync(png, { force: true });
  }
}

function existingIcon(app, previousBundle = null) {
  for (const bundle of [previousBundle, registry.bundlePath(app)]) {
    if (!bundle) continue;
    try {
      return fs.readFileSync(iconFile(bundle));
    } catch {}
  }
  return null;
}

function sameFile(a, b) {
  try {
    const [x, y] = [fs.statSync(a), fs.statSync(b)];
    return x.dev === y.dev && x.ino === y.ino;
  } catch {
    return false;
  }
}

async function build(app, icns, previousBundle = null) {
  const dest = registry.bundlePath(app);
  const staging = path.join(registry.appsDir, `.${app.bundleName}-${crypto.randomUUID()}.app`);
  fs.mkdirSync(registry.appsDir, { recursive: true });
  try {
    await run('/bin/cp', ['-c', '-R', managerBundle(), staging]);
    await run('/usr/bin/xattr', ['-dr', 'com.apple.quarantine', staging]);
    const plist = path.join(staging, 'Contents', 'Info.plist');
    for (const [key, value] of [
      ['CFBundleIdentifier', registry.bundleId(app)],
      ['CFBundleName', app.name],
      ['CFBundleDisplayName', app.name],
      ['CFBundleIconFile', 'AppIcon'],
    ]) {
      await run('/usr/bin/plutil', ['-replace', key, '-string', value, plist]);
    }
    const resources = path.join(staging, 'Contents', 'Resources');
    fs.writeFileSync(path.join(resources, 'app.json'), `${JSON.stringify(app, null, 2)}\n`);
    fs.writeFileSync(path.join(resources, 'AppIcon.icns'), icns);
    await run('/usr/bin/codesign', ['--force', '--sign', '-', staging]);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.renameSync(staging, dest);
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
  if (previousBundle && !sameFile(previousBundle, dest)) fs.rmSync(previousBundle, { recursive: true, force: true });
  const now = new Date();
  fs.utimesSync(dest, now, now);
}

function remove(app) {
  fs.rmSync(registry.bundlePath(app), { recursive: true, force: true });
  fs.rmSync(registry.dataDir(app.id), { recursive: true, force: true });
}

module.exports = { installBlocker, uniqueBundleName, isRunning, iconDataURL, existingIcon, build, remove };
