#!/usr/bin/env node
/* Checks the kit itself: every example map is clean, and every snippet in the instructions can be read.
   node skills/test.js */
const fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(__dirname, '..'), kit = path.join(__dirname, 'flowform', 'scripts', 'kit');
const { lint } = require(path.join(kit, 'lint.js')), { parse } = require('../tools/parse.js');
const bad = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-'));

// the example library: nothing to fix, in any map
const list = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'library.json'), 'utf8'));
let maps = 0;
for (const e of list) {
  const dir = path.join(root, 'examples', e.name);
  for (const [k, f] of Object.entries(e.files)) if (!fs.existsSync(path.join(dir, f))) bad.push(`examples/${e.name}: ${k} file ${f} is not there`);
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => x.endsWith('.flow')) : []) {
    maps++;
    for (const x of lint(path.join(dir, f)).out) if (x.level === 'fix') bad.push(`examples/${e.name}/${f}${x.line ? ':' + x.line : ''}: ${x.text}`);
  }
}

// the instructions: a whole map has to be clean, a snippet has to be readable
let snippets = 0;
const docs = ['SKILL.md', ...fs.readdirSync(path.join(__dirname, 'flowform', 'references')).map(f => 'references/' + f)];
for (const d of docs) {
  const text = fs.readFileSync(path.join(__dirname, 'flowform', d), 'utf8');
  for (const [, body] of text.matchAll(/^```\n([\s\S]*?)^```$/gm)) {
    if (!/^\s*(step|gate|agent|zone|trigger|\w+ (->|reads|back))\b/m.test(body)) continue;
    snippets++;
    if (/^title:/m.test(body)) {
      const f = path.join(tmp, 'map.flow'); fs.writeFileSync(f, body);
      for (const x of lint(f).out) if (x.level !== 'note') bad.push(`${d}, the map "${body.match(/^title:\s*(.*)$/m)[1]}": ${x.text}`);
      continue;
    }
    // a snippet leaves out what it does not talk about, so add whoever it only mentions
    const known = new Set([...body.matchAll(/^\s*(?:step|gate|end|agent|role|system|store|knowledge|external|trigger|zone)\s+(\w+)/gm)].map(m => m[1]));
    const used = [...body.matchAll(/^(\w+)\s+(?:->|starts|reads|writes|back|asks|runs)\s+(\w+)/gm)].flatMap(m => [m[1], m[2]]).concat([...body.matchAll(/\b(?:by|as): (\w+)/g)].map(m => m[1]));
    try { parse([...new Set(used)].filter(x => !known.has(x)).map(x => `role ${x} "${x}"\n`).join('') + body); } catch (e) { bad.push(`${d}: ${e.message.replace('flowform: ', '')} in the snippet that starts "${body.trim().split('\n')[0]}"`); }
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`${maps} example maps have nothing to fix, ${snippets} snippets in the instructions can be read`);
