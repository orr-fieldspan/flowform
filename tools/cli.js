#!/usr/bin/env node
/* usage:
  flowform render in.flow out.svg [--security] [--changes]   draw a map; --security shows whose login each actor uses, --changes marks what differs from its baseline:
                  [--theme light|dark|auto] [--portrait]     auto follows the reader's screen; portrait runs downwards with larger type, for phones
                  [--still] [--no-font]                      without motion; without the typeface inside (30 KB)
  flowform check in.flow ...                                 find gaps: shares that miss 100%, lost time, dead ends, child maps that disagree
  flowform diff base.flow head.flow outdir                   before / after pictures and a summary for a pull request
  flowform book in.flow out.html [--notes notes.json]        one page with the maps inside it, and the proposal that names it as baseline (--with proposed.flow) */
const fs = require('fs'), path = require('path'), ff = require('./flowform.js');
const { load } = require('./files.js'), { check } = require('./check.js'), { marks } = require('./diff.js'), { numbers, shift } = require('./page.js');
const argv = process.argv.slice(2), flag = n => argv.includes('--' + n), value = n => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const valued = ['notes', 'with', 'theme'].flatMap(n => (argv.includes('--' + n) ? [argv.indexOf('--' + n) + 1] : []));
const [cmd, ...a] = argv.filter((x, i) => !x.startsWith('--') && !valued.includes(i));

const theme = value('theme') || 'light'; if (!['light', 'dark', 'auto'].includes(theme)) { console.error('flowform: --theme is light, dark or auto'); process.exit(2); }
const LOOK = { theme, portrait: flag('portrait'), motion: !flag('still') };
const one = (m, opt = {}) => ff.render(m.g, { order: m.R.order, children: m.children, ribbons: [{ R: m.R }], security: flag('security'), ...LOOK, ...opt });
// A file has to look right in programs that know neither CSS variables nor the typeface, so both go inside.
const face = () => (flag('no-font') ? '' : `@font-face{font-family:"Hanken Grotesk";font-weight:400 800;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'font/hanken-grotesk-latin.woff2'), 'base64')}) format("woff2")}`);
const file = svg => ff.flat(svg, theme).replace('<style>', '<style>' + face());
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
  fs.writeFileSync(a[1], book({ main: m, proposed: p, changes: p && (o => compare(m, p, { security: false, ...o }).svg), notes: n ? JSON.parse(fs.readFileSync(n, 'utf8')) : {}, draw: one, face: face(), theme }));
} else if (cmd === 'diff' && a.length === 3) {
  // where there was no map yet, everything would be new, so the first one is shown as it is
  const A = load(a[0]), B = load(a[1]), out = a[2], first = !A.g.nodes.length, d = compare(A, B); if (first) d.svg = one(B, { security: true, motion: false });
  fs.mkdirSync(out, { recursive: true });
  const side = m => ff.render(m.g, { ...d.base, status: undefined, layout: d.L, order: m.R.order, ribbons: [{ R: m.R }] }), title = `${B.g.title || A.g.title || 'Process map'}: what changes`;
  const page = (style, body) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${ff.esc(title)}</title><style>${face()}${ff.css(theme, ':root')}${style}</style></head><body>${body}</body></html>`;
  for (const [n, s] of [['before', side(A)], ['after', side(B)], ['diff', d.svg]]) {
    fs.writeFileSync(path.join(out, n + '.svg'), file(s));
    fs.writeFileSync(path.join(out, n + '-pic.html'), page('body{margin:0}svg{display:block}', s));
    fs.writeFileSync(path.join(out, `size-${n}.txt`), s.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).join(' '));
  }
  // the same words as on the picture, and what it says on top
  const WORD = { '+': ['New', 'added'], '~': ['Changed', 'changed'], '−': ['Removed', 'removed'] }, same = 'No change to the process map.', count = Object.entries(WORD).map(([k, [w]]) => [d.changes.filter(c => c[0] === k).length, w.toLowerCase()]).filter(c => c[0]).map(c => c.join(' ')).join(' · ');
  const said = numbers(B.g, B.R, first ? null : A.R), why = first ? 'The first map of this process' : shift(B.R, A.R, B.g.unit || 'run'), list = d.changes.map(([k, t]) => `<li><b class="${WORD[k][1]}">${WORD[k][0]}</b> ${ff.esc(t)}</li>`).join('') || `<li>${same}</li>`;
  fs.writeFileSync(path.join(out, 'diff.html'), page(`body{margin:0;background:var(--floor2);font:15px/1.5 "Hanken Grotesk",system-ui,sans-serif;color:var(--ink)}main{max-width:${d.L.W + 200}px;margin:auto;padding:24px}h1{font-size:23px;margin:0 0 2px}p{margin:0 0 14px;color:var(--mute)}svg{display:block;width:100%;height:auto;border-radius:18px;border:1px solid var(--line)}ul{list-style:none;padding:0;margin:0 0 18px;columns:2 420px;column-gap:32px}li{margin:0 0 7px;break-inside:avoid}li b{display:inline-block;font-size:12.5px;color:var(--card);background:var(--changed);border-radius:99px;padding:1px 9px;margin-right:4px}li .removed{color:var(--removed);background:none;box-shadow:inset 0 0 0 1.2px var(--removed)}`,
    `<main><h1>${ff.esc(title)}</h1><p>${ff.esc([!first && count, why].filter(Boolean).join('. ') || same)}</p><ul>${list}</ul>${d.svg}</main>`));
  const found = check(B), more = (head, lines) => `<details><summary>${head}</summary>\n\n${lines.map(t => `- ${t}`).join('\n')}\n</details>`, lines = d.changes.map(([k, t]) => `**${WORD[k][0]}** ${t}`);
  fs.writeFileSync(path.join(out, 'summary.md'), [said.map(([v, l]) => `**${v}** ${l}`).join(' · '), why, count && !first && `**${count}**`, !lines.length ? `_${same}_` : lines.length > 10 ? more('All changes', lines) : lines.map(t => `- ${t}`).join('\n'), found.length ? more(`Map check: ${found.length} to look at`, found.map(x => x.text)) : ''].filter(Boolean).join('\n\n') + '\n');
  console.log(d.changes.length + ' changes');
} else {
  console.error(fs.readFileSync(__filename, 'utf8').match(/\/\* ([\s\S]*?) \*\//)[1]); process.exit(2);
}
