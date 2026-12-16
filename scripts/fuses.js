const fs = require('node:fs');

const SENTINEL = Buffer.from('dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX');
const SCHEMA_VERSION = 1;
const OFF = 0x30;
const DISABLED = { runAsNode: 0, nodeOptions: 2, nodeCliInspect: 3 };

const file = process.argv[2];
const bytes = fs.readFileSync(file);
const at = bytes.indexOf(SENTINEL);
if (at < 0 || bytes.indexOf(SENTINEL, at + 1) >= 0) throw new Error(`expected one fuse wire in ${file}`);
const version = bytes[at + SENTINEL.length];
if (version !== SCHEMA_VERSION) throw new Error(`unsupported fuse schema version ${version}`);
const length = bytes[at + SENTINEL.length + 1];
const wire = at + SENTINEL.length + 2;
for (const index of Object.values(DISABLED)) {
  if (index >= length) throw new Error(`fuse ${index} is outside the wire`);
  bytes[wire + index] = OFF;
}
fs.writeFileSync(file, bytes);
