// A map with its line numbers and the words behind each line. In a .flow file the comment at the end of a line
// is where the author keeps the evidence, a question to the client, and what the client should read below the picture:
//   step visit "Visit the garden" by: owner ct: 90m   # "an hour and a half on site"  ask: is that with the drive?
//   step price "Price the job"    by: owner           # note: a job for a neighbour of an old customer goes first
//   # note: right below a line it is about that line too; after an empty line, or below the last arrow, it is about the whole
// Somebody who writes the map in the client's language writes "# nota:" and "# pregunta:", which mean the same.
const fs = require('fs'), path = require('path');
const { tool } = require('./where.js');
const { load } = tool('files.js'), { KINDS, VERBS, uncomment, facts } = tool('parse.js'), { MARKS } = tool('tongue.js');

const verbs = Object.keys(VERBS).join('|');
const BEGINS = new RegExp(`(?:^|\\s+)(${MARKS.ask}|${MARKS.note})\\s?:\\s*`, 'i'), ASKS = new RegExp(`^(?:${MARKS.ask})$`, 'i');
const quotes = s => [...String(s || '').matchAll(/["“]([^"”]+)["”]/g)].map(m => m[1].trim().replace(/[.,;]$/, ''));

function lines(text) {
  const at = {}, all = [], asks = [], notes = [], seen = {}, rows = text.split('\n'), last = rows.reduce((t, raw, i) => (uncomment(raw) ? i : t), -1); let above;
  rows.forEach((raw, i) => {
    const code = uncomment(raw), rest = (code ? raw.trim().slice(code.length) : raw).replace(/^\s*#\s?/, '').trim(), [said, ...more] = rest.split(BEGINS);
    const keep = key => { for (let k = 0; k < more.length; k += 2) if (more[k + 1].trim()) (ASKS.test(more[k]) ? asks : notes).push({ text: more[k + 1].trim(), key, no: i + 1 }); };
    if (!raw.trim()) above = undefined;
    if (!code) return keep(i > last && above && isLink(above) ? undefined : above);
    const row = { no: i + 1, raw, code, said: said.trim() };
    let m;
    if ((m = code.match(/^(\w+)\s+(\w+)\s+"/)) && (KINDS.includes(m[1]) || m[1] === 'zone')) row.key = m[2];
    else if ((m = code.match(new RegExp(`^(\\w+)\\s+(${verbs})\\s+(\\w+)`)))) { const k = `${m[1]}|${VERBS[m[2]]}|${m[3]}`, n = seen[k] = (seen[k] || 0) + 1; row.key = n > 1 ? `${k}|${n}` : k; } // linkKey() in tools/parse.js
    else if ((m = code.match(/^(\w+):/))) row.key = m[1] + ':';
    if (row.key) at[row.key] ??= row;
    above = row.key; keep(row.key); all.push(row);
  });
  // some write the place behind the note: "(step price)"
  for (const x of [...asks, ...notes]) { const m = x.text.match(/\s*\((?:step|gate|end|trigger) "?(\w+)"?\)\.?$/); if (m && at[m[1]]) Object.assign(x, { key: m[1], text: x.text.slice(0, m.index) }); }
  return { at, all, asks, notes };
}

// Lines that cannot be read stop it, all of them at once; with `tolerant` they are only listed in `errors`.
function read(file, opt = {}) {
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) throw new Error(`There is no map at ${path.resolve(file)}`);
  const m = load(file, { tolerant: true }), bad = Object.values(m.maps).concat(m).filter(x => x.errors.length);
  if (bad.length && !opt.tolerant) throw new Error(bad.flatMap(x => x.errors.map(e => `${x.file} line ${e.line}: ${e.text}`)).join('\n'));
  return { ...m, ...lines(m.text), byId: Object.fromEntries(m.g.nodes.map(n => [n.id, n])), facts: facts(m.g) };
}

const isLink = k => k.includes('|');
module.exports = { read, quotes, isLink };
