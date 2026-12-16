const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { BrowserWindow } = require('electron');

const run = promisify(execFile);

const ICONSET = [
  ['icon_16x16.png', 16],
  ['icon_16x16@2x.png', 32],
  ['icon_32x32.png', 32],
  ['icon_32x32@2x.png', 64],
  ['icon_128x128.png', 128],
  ['icon_128x128@2x.png', 256],
  ['icon_256x256.png', 256],
  ['icon_256x256@2x.png', 512],
  ['icon_512x512.png', 512],
  ['icon_512x512@2x.png', 1024],
];

async function render(sources, name) {
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
  try {
    await win.loadFile(path.join(__dirname, 'ui', 'icon', 'index.html'));
    const sizes = [...new Set(ICONSET.map(([, px]) => px))];
    const args = JSON.stringify([sources, name, sizes]);
    return await win.webContents.executeJavaScript(`renderIcon(...${args})`);
  } finally {
    win.destroy();
  }
}

async function makeIcns(sources, name) {
  const pngs = await render(sources, name);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pwage-icon-'));
  try {
    const iconset = path.join(dir, 'AppIcon.iconset');
    fs.mkdirSync(iconset);
    for (const [file, px] of ICONSET) {
      fs.writeFileSync(path.join(iconset, file), Buffer.from(pngs[px].split(',')[1], 'base64'));
    }
    const out = path.join(dir, 'AppIcon.icns');
    await run('/usr/bin/iconutil', ['-c', 'icns', iconset, '-o', out]);
    return fs.readFileSync(out);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

module.exports = { makeIcns };
