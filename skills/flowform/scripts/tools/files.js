// Reads a map from disk together with the maps inside it (`drill: ./child.flow`).
const fs = require('fs'), path = require('path');
const { parse } = require('./parse.js'), { run } = require('./time.js');
function load(file, seen = []) {
  const full = path.resolve(file);
  if (seen.includes(full)) throw new Error('flowform: drill loop: ' + [...seen, full].map(f => path.basename(f)).join(' > '));
  const text = fs.existsSync(file) && !fs.statSync(file).isDirectory() ? fs.readFileSync(file, 'utf8') : '';
  const g = parse(text), children = {}, maps = {}, missing = [];
  for (const n of g.nodes) if (n.a.drill) {
    const f = path.join(path.dirname(file), n.a.drill);
    if (!fs.existsSync(f)) { missing.push(n.a.drill); continue; }
    maps[n.a.drill] = load(f, [...seen, full]); children[n.a.drill] = maps[n.a.drill].R;
  }
  return { file, g, R: run(g, children), children, maps, missing };
}
module.exports = { load };
