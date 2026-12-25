// Reads a map from disk together with the maps inside it (`drill: ./child.flow`). The file name - reads it from standard input.
// Strict by default: a missing file, or a line that cannot be read, stops it. With `tolerant` it goes on and lists what it could
// not read in `errors`, and with `optional` a map that is not there is an empty one (one side of a diff). `as` can make a map of a text
// in another language.
const fs = require('fs'), path = require('path');
const { parse, address, items } = require('./parse.js'), { gershayim } = require('./words.js'), { run } = require('./time.js');

const there = f => { try { return !fs.statSync(f).isDirectory(); } catch { return false; } };
const folder = f => { try { return fs.statSync(f).isDirectory(); } catch { return false; } };
// A map can come from a stranger, and an error message quotes the line it cannot read. So only .flow files are opened.
const isMap = f => /\.flow$/i.test(f) && /\.flow$/i.test(fs.realpathSync(f));

function load(file, opt = {}, seen = [], known = new Map(), outer = []) {
  const full = file === '-' ? file : path.resolve(file), name = path.basename(file); if (known.has(full)) return known.get(full);
  if (file !== '-' && !there(file) && !opt.optional) throw new Error(`flowform: there is no map at ${file}`);
  const text = gershayim((opt.as || String)(file === '-' ? fs.readFileSync(0, 'utf8') : there(file) ? fs.readFileSync(file, 'utf8') : '')), errors = [], g = Object.assign(parse(text, errors), { outer });
  if (errors.length && !opt.tolerant) throw new Error(`flowform: ${name} line ${errors[0].line}: ${errors[0].text}`);
  const m = { file, text, g, errors, children: {}, maps: {}, missing: [], lost: [] }, dir = file === '-' ? '.' : path.dirname(file);
  const stop = t => { if (!opt.tolerant) throw new Error('flowform: ' + t); };
  for (const n of g.nodes) {
    const d = n.a.drill, f = d && path.join(dir, d), at = { line: n.line, key: 'drill', name: d };
    for (const l of items(n.a.instructions).map(address)) if (l.file && !there(path.join(dir, l.file)) && !folder(path.join(dir, l.file))) m.lost.push({ line: n.line, key: 'instructions', name: l.file });
    if (!d || m.maps[d]) continue;
    if (!there(f)) m.missing.push(d);
    else if (!isMap(f)) { stop(`drill: ${d} is not a .flow file`); m.lost.push({ ...at, why: 'is not a .flow file' }); }
    else if ([...seen, full].includes(path.resolve(f))) { const round = [...seen, full, path.resolve(f)].map(x => path.basename(x)).join(' > '); stop(`drill loop: ${round}`); m.lost.push({ ...at, why: `contains this map itself: ${round}` }); }
    else { m.maps[d] = load(f, { tolerant: opt.tolerant }, [...seen, full], known, [...g.nodes.filter(x => ['system', 'model'].includes(x.kind)), ...outer]); m.children[d] = m.maps[d].R; }
  }
  m.R = run(g, m.children); known.set(full, m); return m;
}
// The map this one is compared with, `baseline: ./today.flow`: null when there is none, and false when the file is not there.
const baseline = (m, opt) => { if (!m.g.baseline) return null; const f = path.join(path.dirname(m.file), m.g.baseline); return there(f) && isMap(f) ? load(f, opt) : false; };
// What people have to know at a step, for the panel of a page, from a JSON file: { main: { <id>: { k, loop, knows, lives, learns } } }
function notes(file) {
  const LIKE = 'It looks like this: { "main": { "price": { "k": "head", "loop": "broken", "knows": "What such a job costs" } } }'; let n;
  if (!there(file)) throw new Error(`flowform: there is no file with notes at ${file}. A page needs none: leave --notes out. ${LIKE}`);
  try { n = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Error(`flowform: the notes in ${path.basename(file)} are not JSON that can be read (${e.message.replace(/\s+/g, ' ')}). ${LIKE}`); }
  if (!n || typeof n !== 'object' || Array.isArray(n)) throw new Error(`flowform: the notes in ${path.basename(file)} have to name the map first, and then the step. ${LIKE}`);
  return n;
}
// the typeface as a CSS rule with the font inside it, for a file that has to look right anywhere
const face = () => `@font-face{font-family:"Hanken Grotesk";font-weight:400 800;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'font/hanken-grotesk-latin.woff2'), 'base64')}) format("woff2")}`;
module.exports = { load, baseline, notes, face };
