#!/usr/bin/env node
/* Keeps the skill self-contained, so that it works wherever only its own folder is copied.
   node skills/pack.js                     copies the tools and the example maps into skills/flowform/scripts
   node skills/pack.js --check             fails if those copies are out of date (part of npm test)
   node skills/pack.js --zip out/x.zip     also makes the file to upload in the Claude app */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const root = path.join(__dirname, '..'), skill = path.join(__dirname, 'flowform'), argv = process.argv.slice(2);
const want = {};

// every tool that the command line needs, found by following its requires
const follow = f => { if (want['scripts/tools/' + f]) return; const s = fs.readFileSync(path.join(root, 'tools', f), 'utf8'); want['scripts/tools/' + f] = s; for (const m of s.matchAll(/require\('\.\/([\w.-]+)'\)/g)) follow(m[1].endsWith('.js') ? m[1] : m[1] + '.js'); };
follow('cli.js');
// and what they read from disk, such as a typeface
const walkDir = (d, base = '') => fs.readdirSync(path.join(d, base), { withFileTypes: true }).flatMap(x => (x.isDirectory() ? walkDir(d, path.posix.join(base, x.name)) : [path.posix.join(base, x.name)]));
for (const x of fs.readdirSync(path.join(root, 'tools'), { withFileTypes: true })) if (x.isDirectory()) for (const f of walkDir(path.join(root, 'tools'), x.name)) want['scripts/tools/' + f] = fs.readFileSync(path.join(root, 'tools', f));

// the example maps in one file, without the calls and the folders they came from
const list = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'library.json'), 'utf8'));
const lib = list.map(e => {
  const dir = path.join(root, 'examples', e.name), text = {}, add = f => {
    f = path.posix.normalize(f); if (text[f]) return;
    text[f] = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of text[f].matchAll(/\bdrill:\s*"?(\.\/[\w./-]+\.flow)/g)) add(path.posix.join(path.posix.dirname(f), m[1]));
  };
  Object.entries(e.files).forEach(([k, f]) => { if (!['call', 'setup'].includes(k)) add(f); });
  const { files, ...about } = e;
  return { ...about, text };
});
want['scripts/library.json'] = JSON.stringify(lib, null, 1) + '\n';

const same = f => { try { return fs.readFileSync(path.join(skill, f)).equals(Buffer.from(want[f])); } catch { return false; } };
const toolDir = path.join(skill, 'scripts', 'tools'), extra = fs.existsSync(toolDir) ? walkDir(toolDir).map(f => 'scripts/tools/' + f).filter(f => !want[f]) : [];
const stale = Object.keys(want).filter(f => !same(f)).concat(extra);
if (argv.includes('--check')) {
  if (stale.length) { console.error(`The skill's copies are out of date: ${stale.join(', ')}\nRun: npm run pack`); process.exit(1); }
  console.log(`The skill holds the current tools and ${lib.length} example maps`);
} else {
  for (const f of extra) fs.rmSync(path.join(skill, f));
  for (const f of stale) if (want[f]) { fs.mkdirSync(path.dirname(path.join(skill, f)), { recursive: true }); fs.writeFileSync(path.join(skill, f), want[f]); }
  console.log(stale.length ? `Updated ${stale.length} file${stale.length > 1 ? 's' : ''} in skills/flowform/scripts` : 'Nothing to update');
}

const out = argv.includes('--zip') && argv[argv.indexOf('--zip') + 1];
if (out) {
  const files = []; const walk = d => fs.readdirSync(path.join(skill, d), { withFileTypes: true }).forEach(x => { const f = path.posix.join(d, x.name); if (x.isDirectory()) { if (f !== 'evals') walk(f); } else if (!x.name.startsWith('.')) files.push(f); }); walk('.');
  files.push('LICENSE.txt');
  const parts = [], dir = []; let at = 0;
  for (const f of files.sort((a, b) => (b === 'SKILL.md') - (a === 'SKILL.md') || a.localeCompare(b))) {
    const name = Buffer.from('flowform/' + f), raw = fs.readFileSync(f === 'LICENSE.txt' ? path.join(root, 'LICENSE') : path.join(skill, f)), body = zlib.deflateRawSync(raw, { level: 9 }), crc = zlib.crc32 ? zlib.crc32(raw) : crc32(raw);
    const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(8, 8); head.writeUInt16LE(0x5c21, 12); head.writeUInt32LE(crc >>> 0, 14); head.writeUInt32LE(body.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(0x0314, 4); head.copy(c, 6, 4, 30); c.writeUInt32LE((0o100644 << 16) >>> 0, 38); c.writeUInt32LE(at, 42);
    parts.push(head, name, body); dir.push(c, name); at += head.length + name.length + body.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(d.length, 12); end.writeUInt32LE(at, 16);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, Buffer.concat([...parts, d, end]));
  console.log(`${out}: ${files.length} files, ${Math.round(fs.statSync(out).size / 1024)} KB`);
}
function crc32(b) { let c = ~0; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c; }
