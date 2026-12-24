#!/usr/bin/env node
/* usage:
  flowform render in.flow out.svg [--security] [--changes]   draw a map; --security shows whose login each actor uses, --changes marks what differs from its baseline:
                  [--theme light|dark|auto] [--portrait]     auto follows the reader's screen; portrait runs downwards with larger type, for phones
                  [--still] [--no-font]                      without motion; without the typeface inside (46 KB)
  flowform check in.flow ...                                 find gaps: shares that miss 100%, lost time, dead ends, child maps that disagree
  flowform diff base.flow head.flow outdir                   before / after pictures and a summary for a pull request
                [--json]                                     the changes as JSON instead, with file, line and the times of both; no outdir needed
  flowform play in.flow [out.html]                           the live page, where a map is changed by hand, in text or by an agent. With out.html it is
                                                             one file to open or send (only out.html: the editor with the examples). Without, it is
                                                             served on this computer and linked to the files:
                                                             whoever changes one, a person on the page or an agent in the folder, the other sees it
                [--with before.flow] [--since main]          compare with another file, or with the same file in git
                [--ask "Build this?"]                        wait until a person keeps or discards the change, then print the answer as JSON
                [--open] [--port 4173]                       open the browser; use another port
  flowform book in.flow out.html [--notes notes.json]        one page with the maps inside it, and the proposal that names it as baseline (--with proposed.flow) */
const fs = require('fs'), path = require('path'), ff = require('./flowform.js');
const { load, face } = require('./files.js'), { check } = require('./check.js'), { marks } = require('./diff.js');
const argv = process.argv.slice(2), flag = n => argv.includes('--' + n), value = n => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const valued = ['notes', 'with', 'theme', 'since', 'ask', 'port'].flatMap(n => (argv.includes('--' + n) ? [argv.indexOf('--' + n) + 1] : []));
const [cmd, ...a] = argv.filter((x, i) => !x.startsWith('--') && !valued.includes(i));
const FONT = '<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700;800&display=swap" rel="stylesheet">';

const theme = value('theme') || 'light'; if (!['light', 'dark', 'auto'].includes(theme)) { console.error('flowform: --theme is light, dark or auto'); process.exit(2); }
const LOOK = { theme, portrait: flag('portrait'), motion: !flag('still') };
const one = (m, opt = {}) => ff.render(m.g, { order: m.R.order, children: m.children, ribbons: [{ R: m.R }], security: flag('security'), ...LOOK, ...opt });
// A file has to look right in programs that know neither CSS variables nor the typeface, so both go inside.
const file = svg => ff.flat(svg, theme).replace('<style>', '<style>' + (flag('no-font') ? '' : face()));
// What a change did, in one picture. It does not move: a reviewer compares, and nothing should catch the eye except the change.
function compare(A, B, opt = {}) {
  const d = ff.diff(A.g, B.g), base = { children: { ...A.children, ...B.children }, status: d.status, security: true, ...LOOK, ...opt, motion: false }, L = ff.layout(d.union, base);
  return { ...d, L, base, svg: ff.render(d.union, { ...base, layout: L, order: B.R.order, ribbons: [{ R: A.R }, { R: B.R, hl: marks(A.R, B.R) }] }) };
}

if (cmd === 'render' && a.length === 2) {
  const m = load(a[0]);
  let svg;
  if (flag('changes')) {
    if (!m.g.baseline) { console.error('flowform: --changes needs a baseline: line in ' + a[0]); process.exit(2); }
    svg = compare(load(path.join(path.dirname(a[0]), m.g.baseline)), m).svg;
  } else svg = one(m);
  fs.mkdirSync(path.dirname(path.resolve(a[1])), { recursive: true });
  fs.writeFileSync(a[1], file(svg));
} else if (cmd === 'check' && a.length) {
  let bad = 0;
  for (const f of a) {
    const m = load(f), out = check(m), rep = {};
    one(m, { report: rep });
    if (rep.crossings) out.push({ level: 'warn', text: 'a line crosses a node; give a node more room with at: column,row' });
    if (rep.covered.length) out.push({ level: 'warn', text: 'words overlap at: ' + rep.covered.join(', ') });
    const e = out.filter(x => x.level === 'error').length; bad += e;
    console.log(`${e ? 'FAIL' : 'ok  '} ${f}`); out.forEach(x => console.log(`     ${x.level}: ${x.text}`));
  }
  process.exitCode = bad ? 1 : 0;
} else if (cmd === 'book' && a.length === 2) {
  const { book } = require('./book.js'), m = load(a[0]), w = value('with'), n = value('notes');
  const p = w && load(w);
  fs.writeFileSync(a[1], book({ main: m, proposed: p, changes: p && compare(m, p, { security: false }).svg, notes: n ? JSON.parse(fs.readFileSync(n, 'utf8')) : {}, draw: one, font: FONT }));
} else if (cmd === 'play' && (a.length === 1 || a.length === 2)) {
  const { write, serve } = require('./play.js'), opt = { before: value('with'), since: value('since') }, fail = e => { console.error(e.message.replace(/^(?!flowform: )/, 'flowform: ')); process.exit(2); };
  if (/\.html?$/i.test(a[a.length - 1])) try { write(a.length > 1 ? a[0] : null, a[a.length - 1], opt); console.log(`Wrote ${a[a.length - 1]}`); } catch (e) { fail(e); }
  else {
    const ask = flag('ask') ? value('ask') || 'Keep this change?' : null, say = ask == null ? console.log : console.error; let s; // with --ask only the answer goes to the output
    try { s = serve(a[0], { ...opt, ask, port: +value('port') || undefined, log: (t, more) => say(flag('json') ? JSON.stringify(more) : t) }); } catch (e) { fail(e); }
    s.ready.then(url => {
      say(`Live page: ${url}\n${ask == null ? `Linked to ${s.files.join(', ')}. Change a file and the map follows. Ctrl+C stops it.` : 'Waiting for a person to keep or discard the change.'}`);
      if (flag('open')) { const [c, ...x] = { darwin: ['open'], win32: ['cmd', '/c', 'start', ''] }[process.platform] || ['xdg-open']; require('child_process').spawn(c, [...x, url], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); }
    }, fail);
    s.answer.then(r => { console.log(JSON.stringify(r)); process.exitCode = r.answer === 'kept' ? 0 : 1; });
  }
} else if (cmd === 'diff' && flag('json') && (a.length === 2 || a.length === 3)) {
  const { versions } = require('./play.js'), [A, B] = a.map(f => versions(f).after), api = require('./api.js'); console.log(JSON.stringify({ ...api.changes(A, B), check: api.findings(B) }, null, 2));
} else if (cmd === 'diff' && a.length === 3) {
  const A = load(a[0]), B = load(a[1]), out = a[2], d = compare(A, B);
  fs.mkdirSync(out, { recursive: true });
  const side = (m, title) => ff.render(m.g, { children: d.base.children, security: true, ...LOOK, layout: d.L, order: m.R.order, ribbons: [{ R: m.R, title }] });
  const before = side(A, 'Before'), after = side(B, 'After');
  const size = s => s.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).join(' ');
  const line = R => { const m = R.main; return `${ff.fmt(m.total)} (${ff.fmt(m.work)} work, ${ff.fmt(m.wait)} waiting)`; }, dl = B.R.main.total - A.R.main.total;
  const way = B.R.paths.length > 1 || A.R.paths.length > 1 ? 'Time on the main way' : 'Time for one run';
  const timeLine = A.R.main.total || B.R.main.total ? `**${way}:** ${line(A.R)} → ${line(B.R)}, ${Math.abs(dl) < .5 ? 'no change' : (dl < 0 ? '−' : '+') + ff.fmt(Math.abs(dl))}\n\n` : '';
  for (const [n, s] of [['before', before], ['after', after], ['diff', d.svg]]) {
    fs.writeFileSync(path.join(out, n + '.svg'), file(s));
    fs.writeFileSync(path.join(out, n + '-pic.html'), `<!DOCTYPE html><html><head><meta charset="utf-8">${FONT}<style>body{margin:0}svg{display:block}</style></head><body>${s}</body></html>`);
    fs.writeFileSync(path.join(out, `size-${n}.txt`), size(s));
  }
  const col = { '+': ff.ST.added, '−': ff.ST.removed, '~': ff.ST.changed }, width = +size(d.svg).split(' ')[0];
  const list = d.changes.map(([k, t]) => `<li><b style="background:${col[k]}">${k}</b>${ff.esc(t)}</li>`).join('') || '<li>No change to the process map.</li>';
  fs.writeFileSync(path.join(out, 'diff.html'), `<!DOCTYPE html><html><head><meta charset="utf-8">${FONT}<style>body{margin:0;background:#f6f6f3;font:15px/1.5 "Hanken Grotesk",system-ui,sans-serif;color:#151514;padding:22px;max-width:${width}px}h1{font-size:22px;margin:0 0 10px}.f{background:#fff;border:1px solid #e3e2dd;border-radius:18px;overflow:hidden;margin-bottom:14px}.f svg{display:block;width:100%;height:auto}ul{list-style:none;padding:0;margin:0 0 14px;columns:2}li{margin:0 0 6px;break-inside:avoid}li b{display:inline-block;width:20px;height:20px;border-radius:10px;color:#fff;text-align:center;line-height:20px;margin-right:8px}</style></head><body><h1>${ff.esc(B.g.title || 'Process map')}: what this PR changes</h1><ul>${list}</ul><div class="f">${d.svg}</div></body></html>`);
  const cnt = k => d.changes.filter(c => c[0] === k).length, lst = d.changes.map(([k, t]) => `- **${k}** ${t}`).join('\n'), head = `**${cnt('+')} added · ${cnt('−')} removed · ${cnt('~')} changed**`;
  const found = check(B), notes = found.length ? `\n\n<details><summary>Map check: ${found.length} to look at</summary>\n\n${found.map(x => `- ${x.text}`).join('\n')}\n</details>` : '';
  fs.writeFileSync(path.join(out, 'summary.md'), timeLine + (!d.changes.length ? '_No change to the process map._' : d.changes.length > 10 ? `${head}\n\n<details><summary>All changes</summary>\n\n${lst}\n</details>` : `${head}\n\n${lst}`) + notes);
  console.log(d.changes.length + ' changes');
} else {
  console.error(fs.readFileSync(__filename, 'utf8').match(/\/\* ([\s\S]*?) \*\//)[1]); process.exit(2);
}
