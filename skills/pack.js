#!/usr/bin/env node
/* Keeps the skill self-contained, so that it works wherever only its own folder is copied.
   node skills/pack.js                     copies the tools and the example maps into skills/flowform/scripts, and renews
                                           what docs/any-chat.md and examples/README.md take from the tools and the library,
                                           the pictures and the film in docs/quickstart.md and README.md, and the notation sheet
                                           with its two pictures
   node skills/pack.js --check             fails if those copies are out of date (part of npm test)
   node skills/pack.js --zip out/x.zip     also makes the file to upload in the Claude app */
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), skill = path.join(__dirname, 'flowform'), argv = process.argv.slice(2);
const want = {};

// every tool that the command line needs, found by following its requires
const follow = f => { if (want['scripts/tools/' + f]) return; const s = fs.readFileSync(path.join(root, 'tools', f), 'utf8'); want['scripts/tools/' + f] = s; for (const m of s.matchAll(/require\('\.\/([\w.-]+)'\)/g)) follow(m[1].endsWith('.js') ? m[1] : m[1] + '.js'); };
follow('cli.js');
// and what they read from disk, such as a typeface
const walkDir = (d, base = '') => fs.readdirSync(path.join(d, base), { withFileTypes: true }).flatMap(x => (x.isDirectory() ? walkDir(d, path.posix.join(base, x.name)) : [path.posix.join(base, x.name)]));
for (const x of fs.readdirSync(path.join(root, 'tools'), { withFileTypes: true })) if (x.isDirectory()) for (const f of walkDir(path.join(root, 'tools'), x.name)) want['scripts/tools/' + f] = fs.readFileSync(path.join(root, 'tools', f));
// the live page, and a package file: a project that calls every script of its own a module must not do so to these
for (const f of walkDir(path.join(root, 'play'))) want['scripts/play/' + f] = fs.readFileSync(path.join(root, 'play', f));
const { version, license } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
want['scripts/package.json'] = JSON.stringify({ name: 'flowform-skill', version, license, private: true, type: 'commonjs' }, null, 2) + '\n';

// the example maps in one file, without the calls and the folders they came from
const list = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'library.json'), 'utf8'));
const lib = list.map(e => {
  const dir = path.join(root, 'examples', e.name), text = {}, add = f => {
    f = path.posix.normalize(f); if (text[f]) return;
    text[f] = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of text[f].matchAll(/\bdrill:\s*"?(\.\/[\w./-]+\.flow)|\binstructions:\s*"?(drafts\/[\w./-]+)/g)) add(path.posix.join(path.posix.dirname(f), m[1] || m[2]));
  };
  Object.entries(e.files).forEach(([k, f]) => { if (!['call', 'setup', 'drafts'].includes(k)) add(f); });
  const { files, ...about } = e;
  return { ...about, text };
});
want['scripts/library.json'] = JSON.stringify(lib, null, 1) + '\n';

// two pages for readers without the skill: the text to paste into any chat holds the example map of the skill and the sheet of the
// language, and the list of examples holds one row for each entry of the library
const doc = f => fs.readFileSync(path.join(root, f), 'utf8');
const between = (f, text, from, to, body) => { const i = text.indexOf(from), j = text.indexOf(to, i + from.length); if (i < 0 || j < 0) throw new Error(`${f} has lost its line "${(i < 0 ? from : to).trim()}"`); return text.slice(0, i + from.length) + body.trim() + '\n' + text.slice(j); };
const example = doc('skills/flowform/SKILL.md').match(/^```\n(title:[\s\S]*?)^```$/m)[1], chat = 'docs/any-chat.md', shelf = 'examples/README.md';
const row = e => `| **${e.industry[0].toUpperCase()}${e.industry.slice(1).replace(', AI agents', '')}** | ${e.title} | ${e.summary} | ${['today', 'proposed', 'message', 'call', 'setup', 'drafts'].filter(k => e.files[k]).map(k => `[${{ today: 'today', proposed: 'proposal', message: 'message', call: 'call', setup: 'their files', drafts: 'our drafts' }[k]}](${path.posix.normalize(`${e.name}/${e.files[k]}`)})`).join(' · ')} |`;
const rows = ai => ['| Business | What goes through | What the map shows | Read |', '|---|---|---|---|', ...list.filter(e => /AI agents/.test(e.industry) === ai).sort((a, b) => a.industry.localeCompare(b.industry)).map(row)].join('\n');
// maps of this repository as pictures for its pages
const drawn = (how, ...maps) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), to = path.join(dir, `${how}.svg`); try { execFileSync(process.execPath, [path.join(root, 'tools/cli.js'), how, ...maps.map(f => path.join(root, f)), how === 'diff' ? dir : to]); return fs.readFileSync(to, 'utf8'); } finally { fs.rmSync(dir, { recursive: true, force: true }); } };
const notation = require('../tools/notation.js');
const pages = {
  'docs/img/quickstart.svg': drawn('render', 'docs/quickstart.flow'), 'docs/img/diff.svg': drawn('diff', 'examples/dubbing/base.flow', 'examples/dubbing/head.flow'),
  'docs/img/call-to-map.svg': require('./film.js').film(), 'docs/notation.html': notation.sheet(), 'docs/img/read.svg': notation.picture('read'), 'docs/img/signs.svg': notation.picture('signs'),
  [chat]: between(chat, between(chat, doc(chat), '\n## A whole map\n', '\n## Rules\n', example), '\n## The language\n', '````', require('../tools/language.js').sheet()),
  [shelf]: between(shelf, between(shelf, doc(shelf), '<!-- people -->\n', '<!-- /people -->', rows(false)), '<!-- agents -->\n', '<!-- /agents -->', rows(true)),
};

const same = f => { try { return fs.readFileSync(path.join(skill, f)).equals(Buffer.from(want[f])); } catch { return false; } };
const extra = ['tools', 'play'].filter(d => fs.existsSync(path.join(skill, 'scripts', d))).flatMap(d => walkDir(path.join(skill, 'scripts', d)).map(f => `scripts/${d}/${f}`)).filter(f => !want[f]);
const stale = Object.keys(want).filter(f => !same(f)).concat(extra), old = Object.keys(pages).filter(f => !fs.existsSync(path.join(root, f)) || pages[f] !== doc(f));
if (argv.includes('--check')) {
  if (stale.length || old.length) { console.error(`Out of date: ${stale.map(f => 'skills/flowform/' + f).concat(old).join(', ')}\nRun: npm run pack`); process.exit(1); }
  console.log(`The skill holds the current tools and ${lib.length} example maps`);
} else {
  for (const f of extra) fs.rmSync(path.join(skill, f));
  for (const f of stale) if (want[f]) { fs.mkdirSync(path.dirname(path.join(skill, f)), { recursive: true }); fs.writeFileSync(path.join(skill, f), want[f]); }
  for (const f of old) fs.writeFileSync(path.join(root, f), pages[f]);
  console.log([stale.length && `Updated ${stale.length} file${stale.length > 1 ? 's' : ''} in skills/flowform/scripts`, ...old.map(f => `Renewed ${f}`)].filter(Boolean).join('\n') || 'Nothing to update');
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
