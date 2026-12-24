#!/usr/bin/env node
/* usage:
  flowform render in.flow out.svg [--security] [--changes]   draw a map; --security shows whose login each actor uses, --changes marks what differs from its baseline:
                  [--theme light|dark|auto] [--portrait]     auto follows the reader's screen; portrait runs downwards with larger type, for phones
                  [--still] [--no-font]                      without motion; without the typeface inside (30 KB)
  flowform check in.flow ... [--fix] [--json]                find mistakes and gaps, each with its line and what to write instead; - reads a map from standard input
                  --fix makes the repairs that leave no doubt; --json prints [{ file, line, level, text, fix }]
  flowform language                                          the whole text form on one page: a complete example, the rules, every kind, verb and key
  flowform read in.flow [--for translator] [--json]          the map in words or as data, for agents: who does what, what they share, times, ends; --for gives one of them its brief
  flowform model in.flow                                     the map as a document in the model of the spec (JSON, which is also YAML), to add bindings, policies and evals to
  flowform diff base.flow head.flow outdir                   before / after pictures and a summary for a pull request
  flowform book in.flow out.html [--notes notes.json]        one page with the maps inside it, and the proposal that names it as baseline (--with proposed.flow)
                  --repo https://github.com/you/repo/blob/main   diff and book: where the folder you are in stands on the web, so that skill files become links */
const fs = require('fs'), path = require('path'), ff = require('./flowform.js');
const { load, baseline } = require('./files.js'), { check, mend } = require('./check.js'), { marks } = require('./diff.js'), { numbers, shift } = require('./page.js'), { linkKey, facts, online, AGENTS } = require('./parse.js'), { using } = require('./words.js');
const argv = process.argv.slice(2), flag = n => argv.includes('--' + n), value = n => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const valued = ['notes', 'with', 'theme', 'for', 'repo'].flatMap(n => (argv.includes('--' + n) ? [argv.indexOf('--' + n) + 1] : []));
const [cmd, ...a] = argv.filter((x, i) => !x.startsWith('--') && !valued.includes(i));

// where a map stands on the web, for links to the files that it names
const home = m => { const root = value('repo'), dir = path.relative('.', path.dirname(path.resolve(m.file))); return root && !dir.startsWith('..') ? { root, dir } : undefined; };
const stop = t => { throw new Error('flowform: ' + t); }, icons = ff.icons;
const theme = value('theme') || 'light', LOOK = { theme, portrait: flag('portrait'), motion: !flag('still') };
const one = (m, opt = {}) => ff.render(m.g, { children: m.children, ribbons: [{ R: m.R }], security: flag('security'), ...LOOK, ...opt });
// A file has to look right in programs that know neither CSS variables nor the typeface, so both go inside.
const face = () => (flag('no-font') ? '' : `@font-face{font-family:"Hanken Grotesk";font-weight:400 800;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'font/hanken-grotesk-latin.woff2'), 'base64')}) format("woff2")}`);
const file = svg => ff.flat(svg, theme).replace('<style>', '<style>' + face());
// What a change did, in one picture. It does not move: a reviewer compares, and nothing should catch the eye except the change.
function compare(A, B, opt = {}) {
  const d = ff.diff(A.g, B.g), base = { children: { ...A.children, ...B.children }, status: d.status, security: true, ...LOOK, ...opt, motion: false, ribbons: [{ R: A.R }, { R: B.R, hl: marks(A.R, B.R) }] }, L = ff.layout(d.union, base);
  return { ...d, L, base, svg: ff.render(d.union, { ...base, layout: L }) };
}

// A map to draw: when a line cannot be read, say all of them and stop.
function open(name, opt) {
  const m = load(name, { ...opt, tolerant: true }), bad = Object.values(m.maps).concat(m).filter(x => x.errors.length); if (!bad.length) return m;
  return stop(bad.flatMap(x => x.errors.map(e => `${x.file} line ${e.line}: ${e.text}`)).join('\n'));
}
const called = (m, id) => `"${m.g.nodes.find(n => n.id === id).name}"`;
const look = m => {
  const out = check({ ...m, base: baseline(m, { tolerant: true }) }, { icons }), rep = {};
  if (m.errors.length || !m.g.nodes.length) return out; // the picture of half a map says nothing
  one(m, { report: rep });
  // one at: turns the arranging off for the whole map, so it is no advice for a map without any
  const placed = m.g.nodes.some(n => n.a.at), how = placed ? ', or leave out at: on every line' : '';
  if (rep.crossings) out.push({ level: 'warn', text: `a line crosses a node${placed ? '; give a node more room with at: column,row, or leave out at: on every line' : ''}` });
  for (const l of m.g.links.filter(l => rep.covered.includes(linkKey(l)))) out.push({ level: 'warn', line: l.line, text: `the words on the arrow from ${called(m, l.from)} to ${called(m, l.to)} lie on top of something else on the picture; write fewer of them${how}` });
  return out;
};

const DO = {
  render: [2, (from, to) => {
    const m = open(from), was = flag('changes') ? baseline(m) : null; if (flag('changes') && !was) stop(was === null ? `--changes needs a baseline: line in ${from}` : `there is no map at ${m.g.baseline}, the baseline: of ${from}`);
    fs.mkdirSync(path.dirname(path.resolve(to)), { recursive: true });
    fs.writeFileSync(to, file(was ? compare(was, m).svg : one(m)));
  }],
  check: [Infinity, (...files) => {
    const all = [];
    for (const f of files) {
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
  }],
  read: [1, f => {
    const { read, tell, brief } = require('./read.js'), o = read(open(f)), me = value('for') && brief(o, value('for'));
    if (flag('json')) { if (me) delete me.text; console.log(JSON.stringify(me || o, null, 1)); } else console.log(me ? me.text : tell(o));
  }],
  model: [1, f => console.log(JSON.stringify(require('./model.js').model(open(f).g), null, 2))],
  language: [0, () => console.log(require('./language.js').sheet())],
  book: [2, (from, to) => {
    const { book } = require('./book.js'), m = open(from), w = value('with'), n = value('notes'), p = w && open(w);
    fs.writeFileSync(to, book({ main: m, proposed: p, changes: p && (o => compare(m, p, { security: false, ...o }).svg), notes: n ? JSON.parse(fs.readFileSync(n, 'utf8')) : {}, home, draw: one, face: face(), theme }));
  }],
  diff: [3, (base, head, out) => {
    // A map that is new has nothing on the other side, and one with a mistake in it is still worth a picture. Where there was no
    // map yet, everything would be new, so the first one is shown as it is.
    const A = load(base, { tolerant: true, optional: true }), B = load(head, { tolerant: true, optional: true }), first = !A.g.nodes.length, d = compare(A, B); if (first) d.svg = one(B, { security: true, motion: false });
    fs.mkdirSync(out, { recursive: true });
    const side = m => ff.render(m.g, { ...d.base, status: undefined, layout: d.L, ribbons: [{ R: m.R }] }), title = `${B.g.title || A.g.title || 'Process map'}: what changes`;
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
    const found = B.text ? check({ ...B, base: null }, { icons }) : [], wrong = found.filter(x => x.level === 'error').length, lines = d.changes.map(([k, t]) => `**${WORD[k][0]}** ${t}`), more = (head, rows, open) => `<details${open ? ' open' : ''}><summary>${head}</summary>\n\n${rows.map(t => `- ${t}`).join('\n')}\n</details>`;
    // a still picture cannot be tapped, so what stands behind each agent is told here
    const plain = t => t.replace(/[\\`*_[\]<>|~]/g, '\\$&'), F = facts(B.g), at = home(B), ways = B.g.nodes.filter(n => AGENTS.includes(n.kind)).map(n => {
      const f = F[n.id], own = [n, ...B.g.nodes.filter(s => s.kind === 'step' && s.a.by === n.id)], way = own.map(x => F[x.id].way).find(Boolean), links = own.flatMap(x => F[x.id].links || []).filter((l, i, all) => all.findIndex(o => o.name === l.name && o.file === l.file && o.href === l.href) === i);
      const say = [f.uses && `can use ${plain(using(f.uses).join(', '))}`, way && way.map((p, i) => `${way.length > 1 ? `${i + 1}. ` : ''}${plain(p.text)}`).join(' '), links.length && links.map(l => online(l, at)).map(l => `${l.skill ? 'skill' : 'instructions'} ${l.href ? `[${plain(l.name)}](${l.href.replace(/[()]/g, c => (c === '(' ? '%28' : '%29'))})` : plain(l.file || l.name)}`).join(', ')].filter(Boolean);
      return say.length && `**${plain(n.name)}**: ${say.join('<br>')}`;
    }).filter(Boolean);
    fs.writeFileSync(path.join(out, 'summary.md'), [said.map(([v, l]) => `**${v}** ${l}`).join(' · '), why, count && !first && `**${count}**`, !lines.length ? `_${same}_` : lines.length > 10 ? more('All changes', lines) : lines.map(t => `- ${t}`).join('\n'),
      ways.length ? more('How the agents do their jobs', ways) : '',
      found.length ? more(`Map check: ${wrong ? `${wrong} mistake${wrong > 1 ? 's' : ''}, ` : ''}${found.length} to look at`, found.map(x => `${x.line ? `line ${x.line}: ` : ''}${x.text}`), wrong) : ''].filter(Boolean).join('\n\n') + '\n');
    console.log(d.changes.length + ' changes');
  }],
};

const [takes, act] = (Object.hasOwn(DO, cmd || '') && DO[cmd]) || [], fits = takes === Infinity ? a.length : takes === a.length;
if (!act || !fits) { console.error(fs.readFileSync(__filename, 'utf8').match(/\/\* ([\s\S]*?) \*\//)[1]); process.exitCode = 2; }
else try { if (!['light', 'dark', 'auto'].includes(theme)) stop('--theme is light, dark or auto'); act(...a); } catch (e) { if (!/^flowform: /.test(e.message)) throw e; console.error(e.message); process.exitCode = 1; }
