// Puts the tools into a web page. engine() is one plain script that defines FF(name): FF('flowform').render(...), FF('nest').load(...).
// page() is the live editor in play/ with everything inside one file.
const fs = require('fs'), path = require('path'), { createHash } = require('crypto'), { LIGHT, DARK, css } = require('./theme.js'), { face } = require('./files.js');
// These tools are also copied into other projects, as a folder of another name. The parts of the page lie next to that folder or in it.
const root = path.join(__dirname, '..'), find = f => [__dirname, root].map(d => path.join(d, f)).find(f => fs.existsSync(f));
const text = f => { const p = find(f); if (!p) throw new Error(`flowform: the live page needs ${f}, which is not here; copy the folder play/ into the folder of cli.js`); return fs.readFileSync(p, 'utf8'); };
const inScript = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'), inJson = o => JSON.stringify(o).replace(/</g, '\\u003c');

function engine(entries = ['flowform', 'nest', 'check', 'text', 'story', 'api', 'team', 'jobs', 'read', 'language', 'link', 'translate']) {
  const src = {}, visit = n => {
    if (n in src) return;
    src[n] = text(`${n}.js`).replace(/^#!.*\n/, '');
    for (const m of src[n].matchAll(/require\('([^']+)'\)/g)) {
      if (!m[1].startsWith('./')) throw new Error(`flowform: tools/${n}.js needs "${m[1]}", which a browser does not have`);
      visit(m[1].slice(2).replace(/\.js$/, ''));
    }
  };
  entries.forEach(visit);
  return `const FF = (() => { const C = {}, M = {\n${Object.entries(src).map(([n, s]) => `${JSON.stringify(n)}(module, exports, require) {\n${s}\n}`).join(',\n')}\n};\nconst need = n => { n = n.replace(/^\\.\\//, '').replace(/\\.js$/, ''); if (!C[n]) { C[n] = { exports: {} }; M[n](C[n], C[n].exports, need); } return C[n].exports; }; return need; })();\n`;
}

// a map with every map inside it, as { files: { name: text }, main }
function gather(file) {
  const { load } = require('./files.js'), dir = path.dirname(file), files = {};
  const add = m => { files[path.relative(dir, m.file)] = fs.readFileSync(m.file, 'utf8'); Object.values(m.maps).forEach(add); };
  add(load(file)); return { files, main: path.relative(dir, file) };
}
const HOME = 'https://github.com/orr-fieldspan/flowform/blob/main';
function example(id, dir, after, before, more) {
  const N = require('./nest.js'), Story = require('./story.js'), e = { id, ...more, home: { root: HOME, dir: `examples/${dir === '.' ? '' : dir}` }, after: gather(path.join(root, 'examples', dir, after)), before: before ? gather(path.join(root, 'examples', dir, before)) : null };
  const [a, b] = [e.after, e.before].map(m => m && N.load(f => m.files[f], m.main)), h = Story.headline(a, b), rows = spoken(path.join(root, 'examples', dir), [e.after, e.before].filter(Boolean)); return { ...e, now: h.now, short: h.short, ...(rows.length && { rows }) };
}
// The words of an example in other languages, where a file such as words.de.txt beside it has them
function spoken(dir, versions) {
  const X = require('./translate.js'), from = X.languageOf(versions[0]), rows = [], files = fs.readdirSync(dir).map(f => f.match(/^words\.(\w\w)\.txt$/)).filter(Boolean); if (!files.length) return rows;
  const all = X.list(versions); for (const [f, to] of files) { const { words } = X.read(fs.readFileSync(path.join(dir, f), 'utf8'), all); for (const m of versions) X.learn(rows, m, X.put(m, words, to), words, from, to); }
  return rows;
}
// the examples of this repository, or none where only the tools were copied to
function examples() {
  const at = f => path.join(root, 'examples', f); if (!['supplier-bills/today.flow', 'dubbing/head.flow', 'returns.flow'].every(f => fs.existsSync(at(f)))) return [];
  const list = [
    example('newsletter', 'newsletter', 'newsletter.flow', 'today.flow', { title: 'Send a weekly newsletter', industry: 'Media', summary: 'Six AI jobs in one Claude Code. The fact checker gets a browser, so the editor no longer opens every link.' }),
    example('supplier-bills', 'supplier-bills', 'proposed.flow', 'today.flow', { title: 'Pay a supplier bill', industry: 'Bakery chain', summary: 'A bookkeeper types in 400 bills a month. An AI reader takes over the typing.' }),
    example('dubbing', 'dubbing', 'head.flow', 'base.flow', { title: 'Dub an episode', industry: 'Media', summary: 'An AI dubbing line gets a dashboard, so the owner reviews only flagged lines.' }),
    example('returns', '.', 'returns.flow', null, { title: 'Resolve a return', industry: 'Online shop', summary: 'A returns agent with a guard, a spending limit and a person to hand over to.' }),
  ];
  const lib = at('library.json');
  if (fs.existsSync(lib)) for (const e of [].concat(JSON.parse(fs.readFileSync(lib, 'utf8')).examples || JSON.parse(fs.readFileSync(lib, 'utf8')))) {
    const f = e.files || {}; if (list.some(x => x.id === e.name)) continue;
    list.push(example(e.name, e.name, f.proposed || f.today, f.proposed && f.today, { title: e.title, industry: e.industry, summary: e.summary }));
  }
  return list;
}

// the parts of the page, in the order they need each other
const PARTS = ['kit', 'moves', 'stage', 'editor', 'ask', 'talk', 'agents', 'panels', 'flow', 'team', 'how', 'form', 'gaps', 'trip', 'run', 'tour', 'maps', 'tongues', 'live', 'app'];
// the map keeps its own colours whatever the page around it does; a few of them are lent to the panels as --p-*
const LENT = ['person', 'agent', 'model', 'store', 'outside', 'system', 'added', 'removed', 'changed', 'floor', 'floor2', 'floor3', 'glow'], lend = t => LENT.map(k => `--p-${k}:${t[k]}`).join(';');
const style = () => `${face()}\n:root{${lend(LIGHT)}}\n.dark{${lend(DARK)}}\n${text('play/style.css')}\n${css('light', '.pic,.gl')}\n${css('dark', '.dark .pic,.dark .gl')}`;

// What a reader sees where no script runs, as in the previews of mail programs and chats on a phone: the map as still pictures. Where
// scripts run, the first one turns all of this into a comment, so it is not even read. A browser too old for the page keeps it: the drawing
// code looks back in texts, which Safari can since 16.4.
function still({ after, before }) {
  const N = require('./nest.js'), [a, b] = [after, before].map(m => m && N.load(f => (Object.hasOwn(m.files, f) ? m.files[f] : null), m.main, { errors: [] })), nodes = m => (m ? m.g.nodes.length : 0);
  const draw = (m, uid) => N.draw(m, { portrait: true, motion: false, theme: 'page', uid }).svg, pictures = !nodes(a) || nodes(a) + nodes(b) > 200 ? [] : [draw(a, 's1'), ...(nodes(b) ? [draw(N.compare(b, a), 's2')] : [])];
  const { speak, tr, rtl } = require('./tongue.js'), [say, dir] = speak(a ? a.g : {}, () => [pictures.length ? tr`This is a still copy. Open the file in an up-to-date browser to follow the work and to change it.` : tr`This page cannot run here. Open it in an up-to-date browser to see its maps.`, rtl() ? ' dir="rtl"' : '']);
  const look = `${css('auto', '#still')}#app,.toast{display:none}html,body{height:auto;overflow:auto}#still{background:var(--floor);color:var(--ink);min-height:100vh}#still p{margin:0;padding:14px 20px;background:var(--floor3);text-align:center}#still svg{display:block;width:100%;max-width:640px;height:auto;margin:0 auto 24px}`;
  return `<script>try{new RegExp('(?<!a)b');document.write('<!--')}catch(e){}</script>\n<main id="still"><style>${look}</style><p${dir}>${say}</p>\n${pictures.join('\n')}</main>\n`.replace(/--(!?)>/g, '--$1&gt;') + '<!-- -->';
}

// start: a map to open with, { title, after, before }. live: { main, ask } when the page is served and linked to files (see play.js).
function page({ title, start, live } = {}) {
  const data = { examples: start || live ? [] : examples(), start: start ? { id: 'f' + createHash('sha256').update(JSON.stringify(start)).digest('hex').slice(0, 12), ...start } : null, live: live || null };
  const put = { STILL: () => (live ? '' : still(start || {})), STYLE: () => `<style>\n${style()}\n</style>`, DATA: () => `<script type="application/json" id="data">${inJson(data)}</script>`, ENGINE: () => `<script id="engine">\n${inScript(engine())}</script>`, APP: () => PARTS.map(n => `<script>\n${inScript(text(`play/${n}.js`))}</script>`).join('\n') };
  const html = text('play/index.html').replace(/<!--(STILL|STYLE|DATA|ENGINE|APP)-->/g, (_, k) => put[k]()); return title ? html.replace(/<title>[^<]*/, () => `<title>${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}`) : html;
}
module.exports = { engine, gather, examples, page };
