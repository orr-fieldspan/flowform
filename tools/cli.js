#!/usr/bin/env node
/* usage:
  flowform render in.flow out.svg [--security] [--changes]   draw a map; --security shows whose login each actor uses, --changes marks what differs from its baseline:
  flowform check in.flow ... [--fix] [--json]                find mistakes and gaps, each with its line and what to write instead; - reads a map from standard input
                  --fix makes the repairs that leave no doubt; --json prints [{ file, line, level, text, fix }]
  flowform language                                          the whole text form on one page: a complete example, the rules, every kind, verb and key
  flowform read in.flow [--for translator] [--json]          the map in words or as data, for agents: who does what, what they share, times, ends; --for gives one of them its brief
  flowform model in.flow                                     the map as a document in the model of the spec (JSON, which is also YAML), to add bindings, policies and evals to
  flowform diff base.flow head.flow outdir                   before / after pictures and a summary for a pull request
  flowform book in.flow out.html [--notes notes.json]        one page with the maps inside it, and the proposal that names it as baseline (--with proposed.flow) */
const fs = require('fs'), path = require('path'), ff = require('./flowform.js');
const { load, baseline } = require('./files.js'), { check, mend } = require('./check.js'), { IC } = require('./lib.js'), { alike, labour } = require('./time.js'), { linkKey } = require('./parse.js');
const argv = process.argv.slice(2), flag = n => argv.includes('--' + n), value = n => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const valued = ['notes', 'with', 'for'].flatMap(n => (argv.includes('--' + n) ? [argv.indexOf('--' + n) + 1] : []));
const [cmd, ...a] = argv.filter((x, i) => !x.startsWith('--') && !valued.includes(i));
const FONT = '<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700;800&display=swap" rel="stylesheet">';

const one = (m, opt = {}) => ff.render(m.g, { order: m.R.order, children: m.children, ribbons: [{ R: m.R }], security: flag('security'), ...opt });
function compare(A, B, opt = {}) {
  const d = ff.diff(A.g, B.g), children = { ...A.children, ...B.children }, base = { children, status: d.status, security: true, ...opt };
  const hl = {}; for (const p of B.R.paths) for (const x of p.steps) { const s = x.key && d.status['l:' + x.key], n = d.status['n:' + x.to]; if (s === 'added' || n === 'added') hl[x.key] = ff.ST.added; else if (s || n) hl[x.key] = ff.ST.changed; }
  const L = ff.layout(d.union, base);
  return { ...d, L, base, hl, svg: ff.render(d.union, { ...base, layout: L, order: { ...B.R.order }, ribbons: [{ R: A.R, title: 'Before', seq: 1 }, { R: B.R, title: 'After', hl, seq: 2 }] }) };
}

// A map to draw: when a line cannot be read, say all of them and stop.
function open(file, opt) {
  const m = load(file, { ...opt, tolerant: true }), bad = Object.values(m.maps).concat(m).filter(x => x.errors.length); if (!bad.length) return m;
  throw new Error(bad.flatMap(x => x.errors.map(e => `${x.file} line ${e.line}: ${e.text}`)).join('\n'));
}
const name = (m, id) => `"${m.g.nodes.find(n => n.id === id).name}"`;
const look = m => {
  const out = check({ ...m, base: baseline(m, { tolerant: true }) }, { icons: Object.keys(IC) }), rep = {};
  if (m.errors.length || !m.g.nodes.length) return out; // the picture of half a map says nothing
  one(m, { report: rep });
  if (rep.crossings) out.push({ level: 'warn', text: 'a line crosses a node; give a node more room with at: column,row' });
  for (const l of m.g.links.filter(l => rep.covered.includes(linkKey(l)))) out.push({ level: 'warn', line: l.line, text: `the words on the arrow from ${name(m, l.from)} to ${name(m, l.to)} lie on top of something else on the picture; write fewer of them, or give both ends more room with at: column,row` });
  return out;
};

function main() {
if (cmd === 'render' && a.length === 2) {
  const m = open(a[0]);
  let svg;
  if (flag('changes')) {
    const from = baseline(m); if (!from) throw new Error(from === null ? `--changes needs a baseline: line in ${a[0]}` : `there is no map at ${m.g.baseline}, the baseline: of ${a[0]}`);
    svg = compare(from, m).svg;
  } else svg = one(m);
  fs.mkdirSync(path.dirname(path.resolve(a[1])), { recursive: true });
  fs.writeFileSync(a[1], svg);
} else if (cmd === 'check' && a.length) {
  const all = [];
  for (const f of a) {
    let m, out, made = [];
    try { m = load(f, { tolerant: true }); out = look(m); } catch (e) { out = [{ level: 'error', text: e.message.replace(/^flowform: /, '') }]; }
    // one repair can bring up the next, such as a name that can be found once its own line can be read
    for (let i = 0; m && f !== '-' && flag('fix') && i < 99 && out.some(x => x.fix); i++) {
      const text = mend(m.text, out); if (text === m.text) break;
      for (const x of out) if (x.fix && !made.some(y => JSON.stringify(y.fix) === JSON.stringify(x.fix))) made.push(x);
      fs.writeFileSync(f, text); m = load(f, { tolerant: true }); out = look(m);
    }
    all.push(...out.map(({ level, line, text, fix }) => ({ file: f, line, level, text, fix })));
    if (flag('json')) continue;
    console.log(`${out.some(x => x.level === 'error') ? 'FAIL' : 'ok  '} ${f}`);
    made.forEach(({ fix: x }) => console.log(`     repaired line ${x.line || x.after + 1}: ${x.old ? `${x.old.trim()}   =>   ` : ''}${x.new || (x.old ? '(left out)' : '')}`));
    out.forEach(x => console.log(`     ${x.level}${x.line ? ` line ${x.line}` : ''}: ${x.text}`));
  }
  if (flag('json')) console.log(JSON.stringify(all, null, 1));
  process.exitCode = all.some(x => x.level === 'error') ? 1 : 0;
} else if (cmd === 'model' && a.length === 1) {
  console.log(JSON.stringify(require('./model.js').model(open(a[0]).g), null, 2));
} else if (cmd === 'language' && !a.length) {
  console.log(require('./language.js').sheet());
} else if (cmd === 'read' && a.length === 1) {
  const { read, tell, brief } = require('./read.js'), o = read(open(a[0])), me = value('for') && brief(o, value('for'));
  if (flag('json')) { if (me) delete me.text; console.log(JSON.stringify(me || o, null, 1)); } else console.log(me ? me.text : tell(o));
} else if (cmd === 'book' && a.length === 2) {
  const { book } = require('./book.js'), m = open(a[0]), w = value('with'), n = value('notes');
  const p = w && open(w);
  fs.writeFileSync(a[1], book({ main: m, proposed: p, changes: p && compare(m, p, { security: false }).svg, notes: n ? JSON.parse(fs.readFileSync(n, 'utf8')) : {}, draw: one, font: FONT }));
} else if (cmd === 'diff' && a.length === 3) {
  // a map that is new has nothing on the other side, and one with a mistake in it is still worth a picture
  const A = load(a[0], { tolerant: true, optional: true }), B = load(a[1], { tolerant: true, optional: true }), out = a[2], d = compare(A, B);
  fs.mkdirSync(out, { recursive: true });
  const side = (m, title) => ff.render(m.g, { children: d.base.children, security: true, layout: d.L, order: m.R.order, ribbons: [{ R: m.R, title }] });
  const before = side(A, 'Before'), after = side(B, 'After');
  const size = s => s.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).join(' ');
  const was = alike(B.R, A.R), line = m => `${ff.fmt(m.total)} (${labour(m.work)} work, ${ff.fmt(m.wait)} waiting)`, dl = B.R.main.total - was.total;
  const way = B.R.paths.length > 1 || A.R.paths.length > 1 ? 'Time on the main way' : 'Time for one run';
  const timeLine = was.total || B.R.main.total ? `**${way}:** ${line(was)} → ${line(B.R.main)}, ${Math.abs(dl) < .5 ? 'no change' : (dl < 0 ? '−' : '+') + ff.fmt(Math.abs(dl))}\n\n` : '';
  for (const [n, s] of [['before', before], ['after', after], ['diff', d.svg]]) {
    fs.writeFileSync(path.join(out, n + '.svg'), s);
    fs.writeFileSync(path.join(out, n + '-pic.html'), `<!DOCTYPE html><html><head><meta charset="utf-8">${FONT}<style>body{margin:0}svg{display:block}</style></head><body>${s}</body></html>`);
    fs.writeFileSync(path.join(out, `size-${n}.txt`), size(s));
  }
  const col = { '+': ff.ST.added, '−': ff.ST.removed, '~': ff.ST.changed }, width = +size(d.svg).split(' ')[0];
  const list = d.changes.map(([k, t]) => `<li><b style="background:${col[k]}">${k}</b>${ff.esc(t)}</li>`).join('') || '<li>No change to the process map.</li>';
  fs.writeFileSync(path.join(out, 'diff.html'), `<!DOCTYPE html><html><head><meta charset="utf-8">${FONT}<style>body{margin:0;background:#f6f6f3;font:15px/1.5 "Hanken Grotesk",system-ui,sans-serif;color:#151514;padding:22px;max-width:${width}px}h1{font-size:22px;margin:0 0 10px}.f{background:#fff;border:1px solid #e3e2dd;border-radius:18px;overflow:hidden;margin-bottom:14px}.f svg{display:block;width:100%;height:auto}ul{list-style:none;padding:0;margin:0 0 14px;columns:2}li{margin:0 0 6px;break-inside:avoid}li b{display:inline-block;width:20px;height:20px;border-radius:10px;color:#fff;text-align:center;line-height:20px;margin-right:8px}</style></head><body><h1>${ff.esc(B.g.title || 'Process map')}: what this PR changes</h1><ul>${list}</ul><div class="f">${d.svg}</div></body></html>`);
  const cnt = k => d.changes.filter(c => c[0] === k).length, lst = d.changes.map(([k, t]) => `- **${k}** ${t}`).join('\n'), head = `**${cnt('+')} added · ${cnt('−')} removed · ${cnt('~')} changed**`;
  const found = B.text ? check({ ...B, base: null }, { icons: Object.keys(IC) }) : [], wrong = found.filter(x => x.level === 'error').length, notes = found.length ? `\n\n<details${wrong ? ' open' : ''}><summary>Map check: ${wrong ? `${wrong} mistake${wrong > 1 ? 's' : ''}, ` : ''}${found.length} to look at</summary>\n\n${found.map(x => `- ${x.line ? `line ${x.line}: ` : ''}${x.text}`).join('\n')}\n</details>` : '';
  fs.writeFileSync(path.join(out, 'summary.md'), timeLine + (!d.changes.length ? '_No change to the process map._' : d.changes.length > 10 ? `${head}\n\n<details><summary>All changes</summary>\n\n${lst}\n</details>` : `${head}\n\n${lst}`) + notes);
  console.log(d.changes.length + ' changes');
} else {
  console.error(fs.readFileSync(__filename, 'utf8').match(/\/\* ([\s\S]*?) \*\//)[1]); process.exitCode = 2;
}
}
try { main(); } catch (e) { if (!/^flowform: |^[^\n]* line \d+: |^--changes|^there is no map/.test(e.message)) throw e; console.error('flowform: ' + e.message.replace(/^flowform: /, '')); process.exitCode = 1; }
