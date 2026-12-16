const fs = require('node:fs');
const path = require('node:path');
const { app, screen } = require('electron');

const file = () => path.join(app.getPath('userData'), 'window.json');

function visible(bounds) {
  return screen.getAllDisplays().some(({ workArea: a }) =>
    bounds.x < a.x + a.width && bounds.x + bounds.width > a.x && bounds.y < a.y + a.height && bounds.y + bounds.height > a.y);
}

function load(defaults) {
  try {
    const saved = JSON.parse(fs.readFileSync(file(), 'utf8'));
    if (['x', 'y', 'width', 'height'].every((k) => Number.isFinite(saved[k])) && visible(saved)) {
      return { ...defaults, ...saved };
    }
  } catch {}
  return defaults;
}

function track(win) {
  win.on('close', () => {
    try {
      fs.writeFileSync(file(), JSON.stringify(win.getNormalBounds()));
    } catch {}
  });
}

module.exports = { load, track };
