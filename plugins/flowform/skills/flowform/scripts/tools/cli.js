#!/usr/bin/env node
/* usage:
  flowform render in.flow out.svg [--security] [--changes]   draw a map; --security shows whose login each actor uses, --changes marks what differs from its baseline:
                  [--theme light|dark|auto] [--portrait]     auto follows the reader's screen; portrait draws one step under the other, for phones
                  [--still] [--no-font]                      without motion; without the typeface inside (30 KB)
  flowform check in.flow ... [--fix] [--json]                find mistakes and gaps, each with its line and what to write instead; - reads a map from standard input
                  --fix makes the repairs that leave no doubt; --json prints [{ file, line, level, text, fix }]
  flowform language                                          the whole text form on one page: a complete example, the rules, every kind, verb and key
  flowform read in.flow [--for translator] [--json]          the map in words or as data, for agents: who does what, what they share, times, ends; --for gives one of them its brief
  flowform mermaid in.flow|chart.mmd [out]                   a map as a Mermaid flowchart, for a README or a wiki, or the other way round: a flowchart as a map.
                                                             Where the map is there already, only what is new in the flowchart goes into it
                                                             (render, read, diff and book also take a flowchart as it is)
  flowform translate in.flow --to he [--with before.flow]    the map in another language, for somebody who does not read this one: prints its words for whoever
                                                             translates them, you or any AI. The baseline: or the map after --with comes along
  flowform translate in.flow answer.txt [outdir] --to he     puts the answer in and writes the maps to outdir, or to he/ beside them. Only the words change.
                                                             words.he.txt beside the map remembers them, so after a change only the new ones are asked for
  flowform model in.flow                                     the map as a document in the model of the spec (JSON, which is also YAML), to add bindings, policies and evals to
  flowform diff base.flow head.flow outdir                   before / after pictures and a summary for a pull request
                [--json]                                     the changes as data instead, each with its file and line, and the times of both; no outdir needed
  flowform play in.flow [out.html]                           the live page, where people and agents change a map together. With out.html it is one file to open or
                                                             send (only out.html: the editor with the examples). Without, it is served on this computer and linked
                                                             to the files: whoever changes one, a person on the page or an agent in the folder, the other sees it
  flowform play in.flow https://you.example/live.html        a link to such a page on a server, with the whole map in it; the server never sees the map
                [--with before.flow] [--since main]          compare with another file, or with the same file in git
                [--ask "Build this?"]                        wait until a person keeps or discards the change, then print the answer and their words as JSON
                [--open] [--port 4173]                       open the browser; use another port
  flowform book in.flow out.html [--notes notes.json]        one page with the maps inside it, and the proposal that names it as baseline (--with proposed.flow)
                [--repo https://github.com/you/repo/blob/main]  diff, book and play with out.html: where the folder you are in stands on the web, so that skill files become links */
const fs = require('fs'), path = require('path'), ff = require('./flowform.js');
const { load, baseline, notes, face: typeface } = require('./files.js'), { check, mend, due } = require('./check.js'), { marks } = require('./diff.js'), { against } = require('./time.js'), { numbers } = require('./page.js'), { shift } = require('./rows.js'), { parse, linkKey, facts, online, items, address, AGENTS } = require('./parse.js'), { using } = require('./words.js'), { asMaps, unpack } = require('./text.js'), { isFlowchart } = require('./mermaid.js'), N = require('./nest.js');
const argv = process.argv.slice(2), flag = n => argv.includes('--' + n), value = n => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const valued = ['notes', 'with', 'theme', 'for', 'repo', 'since', 'ask', 'port', 'to'].flatMap(n => (argv.includes('--' + n) ? [argv.indexOf('--' + n) + 1] : []));
const [cmd, ...a] = argv.filter((x, i) => !x.startsWith('--') && !valued.includes(i));

// where a map stands on the web, for links to the files that it names
const home = m => { const root = value('repo'), dir = path.relative('.', path.dirname(path.resolve(m.file))); return root && !dir.startsWith('..') ? { root, dir } : undefined; };
const stop = t => { throw new Error('flowform: ' + t); }, icons = ff.icons;
const theme = value('theme') || 'light', LOOK = { theme, portrait: flag('portrait'), motion: !flag('still') };
const one = (m, opt = {}) => ff.render(m.g, { children: m.children, ribbons: [{ R: m.R }], security: flag('security'), ...LOOK, ...opt });
// A file has to look right in programs that know neither CSS variables nor the typeface, so both go inside.
const face = () => (flag('no-font') ? '' : typeface());
const file = svg => ff.flat(svg, theme).replace('<style>', '<style>' + face());
// a map that was read, with every map inside it, as nest.js wants it. It is not read again: a pipe can be read only once
const level = m => {
  const files = {}, main = path.basename(m.file), add = (q, f) => { files[f] = q.text; for (const [d, x] of Object.entries(q.maps)) add(x, N.join(f.replace(/[^/]*$/, ''), d)); }; add(m, main);
  return N.load(f => (Object.hasOwn(files, f) ? files[f] : null), main, { errors: [] });
};
// What a change did, in one picture. It does not move: a reviewer compares, and nothing should catch the eye except the change.
// A map inside a step stands open when something changed in it, such as the way an agent does its job.
function compare(A, B, opt = {}) {
  const d = ff.diff(A.g, B.g), base = { children: { ...A.children, ...B.children }, status: d.status, security: true, ...LOOK, ...opt, motion: false, ribbons: [{ R: A.R }, { R: B.R, hl: marks(A.R, B.R) }] }, D = N.compare(level(A), level(B)), opened = N.changedInside(D);
  if (opened.length) {
    const { children, status, ...look } = base, both = N.draw(D, { ...look, opened }); if (opt.report) Object.assign(opt.report, both.report); const side = lv => N.draw(lv, { ...look, ribbons: [{ R: lv.R }], opened: opened.filter(p => N.openable(lv).includes(p)), like: both.opened }).svg;
    return { ...d, risks: N.risks(D), wide: both.opened.layout.W, svg: both.svg, before: side(D.from), after: side(D.to), changes: D.changes.map(c => [c.mark, [...c.path, c.text].join(' \u203a ')]) };
  }
  const own = m => ({ children: m.children, ribbons: [{ R: m.R }] }), L = ff.layout(d.union, { ...base, versions: [A, B].map(m => ({ g: m.g, ...own(m) })) }), side = (m, i) => ff.render(m.g, { ...base, ...own(m), status: undefined, layout: { ...L, ...(L.versions || [])[i] } });
  return { ...d, risks: N.risks(D), wide: L.W, svg: ff.render(d.union, { ...base, layout: L }), get before() { return side(A, 0); }, get after() { return side(B, 1); } };
}

// Reads flowcharts in Mermaid as maps, one version after the other: a box that only says something else in the next one stays the same box.
const charts = () => { let was = ''; return t => { const m = asMaps([was, t])[1]; was = t; return m; }; };
// A map to draw: when a line cannot be read, say all of them and stop.
function open(name, opt) {
  const m = load(name, { as: charts(), ...opt, tolerant: true }), bad = Object.values(m.maps).concat(m).filter(x => x.errors.length); if (!bad.length) return m;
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
  for (const [id, what] of rep.cut) out.push({ level: 'warn', line: m.g.nodes.find(n => n.id === id).line, text: `the ${what.includes('limits') ? 'limits' : 'words'} on ${called(m, id)} are too long for the picture, which ends them with “…”; say it in fewer words` });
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
        const now = due(m.text, out), text = mend(m.text, now); if (text === m.text) break;
        for (const x of now) if (!made.some(y => JSON.stringify(y.fix) === JSON.stringify(x.fix))) made.push(x);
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
  mermaid: [[1, 2], (f, to) => {
    const m = load(f, { tolerant: true }), u = unpack(m.text), e = !u.charts && m.errors[0]; if (e) stop(`${path.basename(f)} line ${e.line}: ${e.text}`);
    const old = u.charts && to && fs.existsSync(to) ? fs.readFileSync(to, 'utf8') : '';
    if (old.trim()) { // the map is there already: only what the flowchart says differently goes into it
      const next = require('./redraw.js').redraw(old, m.text), list = next == null ? stop(`${to} is another map; choose a new name for this one`) : ff.diff(parse(old, []), parse(next, [])).changes;
      if (next !== old) fs.writeFileSync(to, next); console.log([`${list.length || 'No'} change${list.length === 1 ? '' : 's'} in ${to}`, ...list.map(c => `  ${c[0]} ${c[1]}`)].join('\n')); return;
    }
    const out = u.charts ? u.files[u.main] : require('./mermaid.js').toMermaid(m.g);
    if (to) { fs.writeFileSync(to, out); console.log(`Wrote ${to}`); } else console.log(out.trimEnd());
    if (u.charts) console.error(`A flowchart seldom says who does a step and how long it takes. This lists what is missing: flowform check ${to || 'map.flow'}`);
  }],
  translate: [[1, 2, 3], (f, said, out) => {
    const X = require('./translate.js'), T = require('./text.js'), { versions } = require('./play.js'), to = value('to'), L = X.ALL.find(l => l.code === to) || stop(`--to needs a language: ${X.ALL.map(l => `${l.code} for ${l.name}`).join(', ')}`);
    const { after, before, dir } = versions(f, { before: value('with') }), maps = [after, before].filter(Boolean), from = X.languageOf(after), all = X.list(maps); if (from === to) stop(`${f} is in ${L.name} already`);
    // what was translated before stands beside the map, a line for each text: Check the invoice | לבדוק את החשבונית
    const book = path.join(dir, `words.${to}.txt`), kept = (fs.existsSync(book) ? fs.readFileSync(book, 'utf8') : '').split('\n').filter(l => l.trim() && !/^\s*\d+\s*\|/.test(l)), { words } = X.read(kept.join('\n'), all);
    // when no words are missing, a folder can come right after the map
    if (said && said !== '-' && (!fs.existsSync(said) || fs.statSync(said).isDirectory())) { if (out || /\.\w+$/.test(said)) stop(`there is no file ${said} with the answer`); [said, out] = [null, said]; }
    // a number stands for a text that was asked for. Words that are known already are changed by name only, so that a wrong number does no harm
    const answer = said ? X.pairs(fs.readFileSync(said === '-' ? 0 : said, 'utf8')) : [], took = how => X.read(answer.filter(([n]) => /^\d+$/.test(n) === how), all), named = took(false), told = took(true), stay = all.filter(x => words.has(x.key) && told.words.has(x.key) && !named.words.has(x.key) && told.words.get(x.key) !== words.get(x.key));
    const got = new Map([...told.words, ...named.words]), odd = [...named.odd, ...told.odd], news = all.filter(x => got.has(x.key) && got.get(x.key) !== words.get(x.key) && !stay.includes(x)), again = new Set(news.map(x => x.text));
    if (stay.length) console.error(`These have words in ${path.relative('.', book)} already and keep them. To change one, write its text in place of the number:\n${stay.map(x => `  ${all.indexOf(x) + 1} | ${x.text}`).join('\n')}`);
    for (const x of news) words.set(x.key, got.get(x.key)); if (news.length) fs.writeFileSync(book, [...kept.filter(l => !again.has(l.split(' | ')[0])), ...news.map(x => `${x.text} | ${words.get(x.key)}`), ''].join('\n'));
    const left = all.filter(x => !words.has(x.key)); if (left.length && !said) return console.log(X.request(left, to, { from, among: all, title: parse(after.files[after.main], []).title }));
    if (left.length) stop(`${left.length} of its ${all.length} texts ${left.length > 1 ? 'have' : 'has'} no words yet, so no map was written:\n${left.map(x => `  ${all.indexOf(x) + 1} | ${x.text}${(o => (o ? `   "${o.said}" ${o.why}` : ''))(odd.find(o => o.key === x.key))}`).join('\n')}`);
    // the maps keep their places to one another, and what they name beside them, such as a skill, stays where it is
    const made = Object.assign({}, ...maps.map(m => Object.fromEntries(Object.entries(X.put(m, words, to).files).map(([k, t]) => [path.resolve(dir, k), t])))), names = Object.keys(made), root = names.map(p => path.dirname(p)).reduce((a, b) => { while (path.relative(a, b).startsWith('..')) a = path.dirname(a); return a; }), goal = path.resolve(out || path.join(root, to));
    const moved = (raw, was, now) => { const s = T.scan(raw), a = ['node', 'link'].includes(s.type) && s.attrs.find(a => a.key === 'instructions'); return a ? T.setAttr(raw, 'instructions', items(a.value).map(x => { const w = address(x); return w.file ? path.relative(path.dirname(now), path.resolve(path.dirname(was), w.file)).split(path.sep).join('/').replace(/^(?!\.)/, './') : x; }).join(', ')) : raw; };
    const put = names.map(p => [p, path.join(goal, path.relative(root, p))]); for (const [, q] of put) if (fs.existsSync(q) && X.languageOf({ files: { q: fs.readFileSync(q, 'utf8') }, main: 'q' }) !== to) stop(`${path.relative('.', q)} is there already and not in ${L.name}; name another folder`);
    for (const [p, q] of put) { fs.mkdirSync(path.dirname(q), { recursive: true }); fs.writeFileSync(q, made[p].split('\n').map(l => moved(l, p, q)).join('\n')); } console.log(`Wrote ${put.map(([, q]) => path.relative('.', q)).join(', ')}${news.length ? `, and the words to ${path.relative('.', book)} for the next time` : ''}`);
  }],
  model: [1, f => console.log(JSON.stringify(require('./model.js').model(open(f).g), null, 2))],
  language: [0, () => console.log(require('./language.js').sheet())],
  book: [2, (from, to) => {
    const { book } = require('./book.js'), m = open(from), w = value('with'), n = value('notes'), p = w && open(w);
    fs.writeFileSync(to, book({ main: m, proposed: p, changes: p && (o => compare(m, p, { security: false, ...o }).svg), notes: n ? notes(n) : {}, home, draw: (m, o) => one(m, { home: home(m), ...o }), face: face(), theme }));
  }],
  play: [[1, 2], (...files) => {
    const { write, link, serve } = require('./play.js'), opt = { before: value('with'), since: value('since') }, last = files[files.length - 1], to = /^https?:\/\//i.test(last) && files.pop(), out = !to && /\.html?$/i.test(last) && files.pop();
    if (files[0] && isFlowchart(load(files[0], { tolerant: true, optional: true }).text)) stop(`${path.basename(files[0])} is a Mermaid flowchart, and the page changes maps. Make a map of it first: flowform mermaid ${files[0]} ${files[0].replace(/\.\w+$/, '')}.flow`);
    if (to) { if (!files[0]) stop('play needs a map before the address of the page'); link(files[0], to, opt).then(url => { console.log(url); if (url.length > 2000) console.error(`${url.length} characters. A chat takes that; some mail programs cut links of more than 2000, and then the page says so`); }); return; }
    if (out) { write(files[0], out, { ...opt, home: files[0] && home({ file: files[0] }) }); console.log(`Wrote ${out}`); return; } if (files.length > 1) stop('play takes one map, and out.html as the second name; to compare two maps write --with before.flow');
    const ask = flag('ask') ? value('ask') || 'Keep this change?' : null, say = ask == null ? console.log : console.error; // with --ask only the answer goes to the output
    const s = serve(files[0], { ...opt, ask, port: +value('port') || undefined, log: (t, more) => say(flag('json') ? JSON.stringify(more) : t) });
    s.ready.then(url => {
      say(`Live page: ${url}\n${ask == null ? `Linked to ${s.files.join(', ')}. Change a file and the map follows. Ctrl+C stops it.` : 'Waiting for a person to keep or discard the change.'}`);
      if (flag('open')) { const [c, ...x] = { darwin: ['open'], win32: ['cmd', '/c', 'start', ''] }[process.platform] || ['xdg-open']; require('child_process').spawn(c, [...x, url], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); }
    }, e => { console.error(`flowform: ${e.message}`); process.exitCode = 1; });
    s.answer.then(r => { console.log(JSON.stringify(r)); process.exitCode = r.answer === 'kept' ? 0 : 3; });
  }],
  diff: [flag('json') ? [2, 3] : 3, (base, head, out) => {
    if (flag('json')) { const { versions } = require('./play.js'), [A, B] = [base, head].map(f => versions(f, { optional: true }).after), as = charts(), api = require('./api.js'); for (const v of [A, B]) v.files[v.main] = as(v.files[v.main]); console.log(JSON.stringify({ ...api.changes(A, B), check: api.findings(B) }, null, 1)); return; }
    // A map that is new has nothing on the other side, and one with a mistake in it is still worth a picture. Where there was no
    // map yet, everything would be new, so the first one is shown as it is.
    const how = { tolerant: true, optional: true, as: charts() }, A = load(base, how), B = load(head, how), first = !A.g.nodes.length, d = compare(A, B); if (first) d.svg = one(B, { security: true, motion: false });
    fs.mkdirSync(out, { recursive: true });
    const title = `${B.g.title || A.g.title || 'Process map'}: what changes`;
    const page = (style, body) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${ff.esc(title)}</title><style>${face()}${ff.css(theme, ':root')}${style}</style></head><body>${body}</body></html>`;
    for (const [n, s] of [['before', d.before], ['after', d.after], ['diff', d.svg]]) {
      fs.writeFileSync(path.join(out, n + '.svg'), file(s));
      fs.writeFileSync(path.join(out, n + '-pic.html'), page('body{margin:0}svg{display:block}', s));
      fs.writeFileSync(path.join(out, `size-${n}.txt`), s.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).join(' '));
    }
    // the same words as on the picture, and what it says on top
    const WORD = { '+': ['New', 'added'], '~': ['Changed', 'changed'], '−': ['Gone', 'removed'] }, same = 'No change to the process map.', count = Object.entries(WORD).map(([k, [w]]) => [d.changes.filter(c => c[0] === k).length, w.toLowerCase()]).filter(c => c[0]).map(c => c.join(' ')).join(' · ');
    const said = numbers(B.g, B.R, first ? null : against(A.R, B.R)), why = first ? 'The first map of this process' : shift(B.R, A.R, B.g.unit || 'run'), risks = first ? [] : d.risks, list = [...risks.map(t => `<li><b class="risk">Risk</b> ${ff.esc(t)}</li>`), ...d.changes.map(([k, t]) => `<li><b class="${WORD[k][1]}">${WORD[k][0]}</b> ${ff.esc(t)}</li>`)].join('') || `<li>${same}</li>`;
    fs.writeFileSync(path.join(out, 'diff.html'), page(`body{margin:0;background:var(--floor2);font:15px/1.5 "Hanken Grotesk",system-ui,sans-serif;color:var(--ink)}main{max-width:${d.wide + 200}px;margin:auto;padding:24px}h1{font-size:23px;margin:0 0 2px}p{margin:0 0 14px;color:var(--mute)}svg{display:block;width:100%;height:auto;border-radius:18px;border:1px solid var(--line)}ul{list-style:none;padding:0;margin:0 0 18px;columns:2 420px;column-gap:32px}li{margin:0 0 7px;break-inside:avoid}li b{display:inline-block;font-size:12.5px;color:var(--card);background:var(--changed);border-radius:99px;padding:1px 9px;margin-right:4px}li .removed{color:var(--removed);background:none;box-shadow:inset 0 0 0 1.2px var(--removed)}li .added{background:var(--added)}li .risk{background:var(--lost)}`,
      `<main><h1>${ff.esc(title)}</h1><p>${ff.esc([!first && count, why].filter(Boolean).join('. ') || same)}</p><ul>${list}</ul>${d.svg}</main>`));
    const found = B.text ? check({ ...B, base: null }, { icons }) : [], wrong = found.filter(x => x.level === 'error').length, lines = d.changes.map(([k, t]) => `**${WORD[k][0]}** ${t}`), more = (head, rows, open) => `<details${open ? ' open' : ''}><summary>${head}</summary>\n\n${rows.map(t => `- ${t}`).join('\n')}\n</details>`;
    // a still picture cannot be tapped, so what stands behind each agent is told here
    const plain = t => t.replace(/[\\`*_[\]<>|~]/g, '\\$&'), F = facts(B.g), at = home(B), ways = B.g.nodes.filter(n => AGENTS.includes(n.kind)).map(n => {
      const f = F[n.id], own = [n, ...B.g.nodes.filter(s => s.kind === 'step' && s.a.by === n.id)], way = own.map(x => F[x.id].way).find(Boolean), links = own.flatMap(x => F[x.id].links || []).filter((l, i, all) => all.findIndex(o => o.name === l.name && o.file === l.file && o.href === l.href) === i);
      const say = [f.uses && `can use ${plain(using(f.uses).join(', '))}`, way && way.map((p, i) => `${way.length > 1 ? `${i + 1}. ` : ''}${plain(p.text)}`).join(' '), links.length && links.map(l => online(l, at)).map(l => `${l.skill ? 'skill' : 'instructions'} ${l.href ? `[${plain(l.name)}](${l.href.replace(/[()]/g, c => (c === '(' ? '%28' : '%29'))})` : plain(l.file || l.name)}`).join(', ')].filter(Boolean);
      return say.length && `**${plain(n.name)}**: ${say.join('<br>')}`;
    }).filter(Boolean);
    fs.writeFileSync(path.join(out, 'summary.md'), [said.map(([v, l]) => `**${v}** ${l}`).join(' · '), why, risks.length && `**Risk:** ${risks.map(plain).join(' · ')}`, count && !first && `**${count}**`, !lines.length ? `_${same}_` : lines.length > 10 ? more('All changes', lines) : lines.map(t => `- ${t}`).join('\n'),
      ways.length ? more('How the agents do their jobs', ways) : '',
      found.length ? more(`Map check: ${wrong ? `${wrong} mistake${wrong > 1 ? 's' : ''}, ` : ''}${found.length} to look at`, found.map(x => `${x.line ? `line ${x.line}: ` : ''}${x.text}`), wrong) : ''].filter(Boolean).join('\n\n') + '\n');
    console.log(d.changes.length + ' changes');
  }],
};

const [takes, act] = (Object.hasOwn(DO, cmd || '') && DO[cmd]) || [], fits = takes === Infinity ? a.length : [].concat(takes).includes(a.length);
if (!act || !fits) { console.error(fs.readFileSync(__filename, 'utf8').match(/\/\* ([\s\S]*?) \*\//)[1]); process.exitCode = 2; }
else try { if (!['light', 'dark', 'auto'].includes(theme)) stop('--theme is light, dark or auto'); act(...a); } catch (e) { if (!/^flowform: /.test(e.message)) throw e; console.error(e.message); process.exitCode = 1; }
