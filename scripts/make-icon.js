const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app } = require('electron');
const { makeIcns } = require('../src/icon');

const [svg, out] = process.argv.slice(-2);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pwage-make-icon-'));

app.commandLine.appendSwitch('use-mock-keychain');
app.setPath('userData', profile);
app.dock?.hide();
app.on('window-all-closed', () => {});

app.whenReady()
  .then(() => makeIcns([`data:image/svg+xml;base64,${fs.readFileSync(svg).toString('base64')}`], 'PWAge'))
  .then((icns) => {
    fs.writeFileSync(out, icns);
    app.quit();
  })
  .catch((err) => {
    console.error(err.message);
    app.exit(1);
  });

app.on('quit', () => fs.rmSync(profile, { recursive: true, force: true }));
