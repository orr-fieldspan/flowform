#!/usr/bin/env node
/* The library as a website: every invented business with its map, to search, open and copy from.
   node kit/gallery/build.js [folder] [--repo https://github.com/you/repo/blob/main]     npm run gallery writes out/gallery
                                         [--site https://you.github.io/repo/]               where it will stand, for the preview of a link to it
   node kit/gallery/build.js --check     only looks whether the library still holds what the page says about it (part of npm test)
   Open index.html in that folder, or put the folder on any web server. .github/workflows/site.yml puts it on GitHub Pages.

   index.html         the call of one business beside its map, then all of them
   pages/<name>.html  the page that this client would get
   films/<name>.html  the call as a film, where the example has one
   maps/<name>.svg    the picture of it in the list, and <name>-moving.svg the same with its work on the way
   text.js            the call, the message and the maps of every business as text
   live.html          the live page with the whole library in it
   notation.html      how to read a map, sign by sign
   llms.txt           where an AI agent finds the text of everything
   share.png          what a chat shows of a link, only with --site; the other pages and the films have such a picture too
   sitemap.xml        every page for a search engine, only with --site */
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const root = path.join(__dirname, '..', '..'), kit = path.join(root, 'plugins/flowform/skills/flowform/scripts/kit'), tools = path.join(root, 'tools'), cli = path.join(tools, 'cli.js');
const ff = require(path.join(tools, 'flowform.js')), { load, face } = require(path.join(tools, 'files.js')), { LIGHT, DARK } = require(path.join(tools, 'theme.js'));
const { read } = require(path.join(kit, 'read.js')), { dress } = require(path.join(kit, 'page.js')), { view } = require(path.join(kit, 'picture.js')), { open, sheet } = require(path.join(kit, 'camera.js')), { checked } = require('../film.js');
const argv = process.argv.slice(2).filter(x => x !== '--check'), value = (n, other) => { const i = argv.indexOf(n); return i < 0 ? other : argv.splice(i, 2)[1]; };
const repo = value('--repo', 'https://github.com/orr-fieldspan/flowform/blob/main'), site = value('--site', '').replace(/\/*$/, '/'), out = path.resolve(argv[0] || path.join(root, 'out/gallery'));

const own = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), text = f => fs.readFileSync(path.join(root, f), 'utf8');
const put = (f, t) => { const to = path.join(out, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, t); };
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), cap = t => t.charAt(0).toUpperCase() + t.slice(1), id = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const node = (...a) => new Promise((ok, no) => { const p = spawn(process.execPath, a, { cwd: root, stdio: ['ignore', 'ignore', 'pipe'] }); let e = ''; p.stderr.on('data', d => { e += d; }); p.on('close', c => (c ? no(new Error(e.trim() || a.join(' '))) : ok())); });

// the sectors in the order of the page; every business of the library belongs to one of them
const SECTORS = ['Teams of AI agents', 'Trades and repairs', 'Health and care', 'Shops, makers and transport', 'Guests, courses and members', 'Offices and services'];
const list = JSON.parse(text('examples/library.json')), lost = list.filter(e => !SECTORS.includes(e.sector));
if (lost.length) throw new Error(`No sector on the page for ${lost.map(e => e.name).join(', ')}. In examples/library.json, "sector" is one of: ${SECTORS.join(', ')}`);
const trade = e => cap(e.industry.replace(', AI agents', ''));
// The page may stand on a public address, so every map on it has to say in its source: line that it is invented.
const invented = text => /^source:.*\b(invented|made-up) example\b/m.test(text);
for (const e of list) for (const k of ['today', 'proposed']) if (!invented(text(`examples/${e.name}/${e.files[k]}`))) throw new Error(`examples/${e.name}/${e.files[k]}: its source: line has to say "invented example" before the map can go on the page`);

// The first thing on the page: what was said on a call, beside what it became on the map. The words have to be in the call, and
// the things on the map, so that the page cannot promise what the library does not hold.
const ABC = 'abcdefghij', SHOW = { name: 'dental-cancellations', who: 'Aoife, at the desk of a dental practice', said: [
  ['Phone mostly. Or the answering machine, people love cancelling at seven in the morning.', 'cancel'],
  ['It\'s a pad beside the phone, with people who want to come in sooner.', 'pad'],
  ['And I ring them. One after another until somebody says yes.', 'ring'],
  ['Some of it. Mostly I just know.', 'memory'],
  ['Then I change it in the booking system, and I cross out their note on the pad.', 'rebook'],
  ['Thirty-five cancelled. I filled thirteen.', 'filled'],
  ['Twenty-two stayed empty. It\'s on the back of the pad if you want it.', 'empty'],
], ask: 'Of the 25 minutes per gap, how much is actual dialling and talking?' };
function show() {
  const m = checked(SHOW.name, SHOW.said);
  if (!text(`examples/${SHOW.name}/message.md`).includes(SHOW.ask)) throw new Error(`Not in the message of ${SHOW.name}: ${SHOW.ask}`);
  // the letter of a line stands at the corner of the thing it became
  const mark = svg => svg.replace(/<\/svg>\s*$/, () => SHOW.said.map(([, on], i) => { const [, x, y, w] = svg.slice(svg.indexOf(`class="ff-node" data-id="${on}"`)).match(/class="ff-hit" x="([\d.-]+)" y="([\d.-]+)" width="([\d.-]+)"/).map(Number); return `<g class="tag" transform="translate(${(x + w - 8).toFixed(1)},${(y + 10).toFixed(1)})"><circle r="12"/><text y="4.5">${ABC[i]}</text></g>`; }).join('') + '</svg>');
  const draw = portrait => mark(ff.render(m.g, { children: m.children, bare: true, theme: 'page', portrait, uid: portrait ? 'show-tall' : 'show' }));
  return { SAID: SHOW.said.map(([t, on], i) => `<li><button data-on="${on}"><b>${ABC[i]}</b> ${esc(t)}</button></li>`).join('\n'), WHO: esc(SHOW.who), ASK: esc(SHOW.ask), NAME: SHOW.name, MAP: `<div class="wide">${draw(false)}</div><div class="tall">${draw(true)}</div>` };
}

// a card on the page, and everything behind it
const words = e => esc([e.title, e.industry, e.sector, e.summary, e.shape, e.words].join(' ').toLowerCase());
const card = (e, [w, h]) => `<a class="card" href="pages/${e.name}.html" data-words="${words(e)}"><span class="pic"><img src="maps/${e.name}.svg" width="${w}" height="${h}" alt="Map: ${esc(e.title)}" loading="lazy" decoding="async"></span><span class="about"><b>${esc(trade(e))}</b><strong>${esc(e.title)}</strong><span>${esc(e.summary)}</span></span></a>`;
const walk = (dir, base = '') => (fs.existsSync(path.join(dir, base)) ? fs.readdirSync(path.join(dir, base), { withFileTypes: true }).flatMap(x => (x.isDirectory() ? walk(dir, path.posix.join(base, x.name)) : [path.posix.join(base, x.name)])).sort() : []);
function texts(e) {
  const dir = path.join(root, 'examples', e.name), get = f => fs.readFileSync(path.join(dir, f), 'utf8'), maps = {};
  const add = m => { const f = path.relative(dir, m.file).split(path.sep).join('/'); if (!maps[f]) { maps[f] = m.text; Object.values(m.maps).forEach(add); } };
  ['today', 'proposed'].forEach(k => add(load(path.join(dir, e.files[k]))));
  const folder = d => (d ? Object.fromEntries(walk(path.join(dir, d)).map(f => [`${d}/${f}`, get(`${d}/${f}`)])) : {});
  return { call: e.files.call ? get(e.files.call) : '', message: get(e.files.message), maps, setup: folder(e.files.setup), drafts: folder(e.files.drafts), film: fs.existsSync(path.join(dir, 'film.json')) };
}
// A picture in the list has no room to spare: cut away what is empty around the things and the roads.
// mirror: a map that is read from the right has its words turned back already, and is turned as a whole here
function trim(svg, mirror) {
  const [W, H] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number), x = [], y = [];
  for (const m of svg.matchAll(/class="ff-hit" x="([\d.-]+)" y="([\d.-]+)" width="([\d.-]+)" height="([\d.-]+)"/g)) { const [a, b, w, h] = m.slice(1).map(Number); x.push(a, a + w); y.push(b, b + h); }
  for (const l of svg.matchAll(/<g class="ff-link"[^>]*><path d="([^"]+)"/g)) for (const m of l[1].matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)) { x.push(+m[1]); y.push(+m[2]); }
  const box = (v, max) => [Math.max(0, Math.floor(Math.min(...v) - 22)), Math.min(max, Math.ceil(Math.max(...v) + 22))], [l, r] = box(x, W), [t, b] = box(y, H);
  const cut = svg.replace(/viewBox="[^"]+" width="[^"]+" height="[^"]+"/, `viewBox="${l} ${t} ${r - l} ${b - t}" width="${r - l}" height="${b - t}"`);
  return { svg: mirror ? cut.replace(/^([\s\S]*?<\/style>)([\s\S]*)(<\/svg>)\s*$/, (m, head, all, end) => `${head}<g transform="translate(${l + r},0) scale(-1,1)">${all}</g>${end}`) : cut, size: [r - l, b - t] };
}
function pictures(e) {
  const m = load(path.join(root, 'examples', e.name, e.files.today)), report = {}, draw = motion => trim(ff.flat(ff.render(m.g, { children: m.children, bare: true, mirror: true, motion, theme: 'auto', report }), 'auto').replace('<style>', () => `<style>${face()}`), report.mirror);
  const still = draw(false); put(`maps/${e.name}.svg`, still.svg); put(`maps/${e.name}-moving.svg`, draw(true).svg);
  return still.size;
}
async function page(e) {
  const f = k => path.join('examples', e.name, e.files[k]), to = path.join(out, 'pages', e.name + '.html');
  await node(cli, 'book', f('today'), to, '--with', f('proposed'), ...(e.files.notes ? ['--notes', f('notes')] : []), '--repo', repo);
  fs.writeFileSync(to, dress(fs.readFileSync(to, 'utf8'), read(path.join(root, f('today'))), read(path.join(root, f('proposed')))));
}

// a page without the picture of its link is better than no page
const tried = f => f().catch(e => { console.error(`No picture for a link: ${e.message}`); return null; });

// the call as a film, in a page of its own. A link to it shows its first picture beside its last
async function filmed(e) {
  const f = path.join(root, 'examples', e.name, 'film.json'); if (!fs.existsSync(f)) return;
  const { film, page } = require(path.join(kit, 'film.js')), m = read(path.join(root, 'examples', e.name, e.files.today)), script = JSON.parse(fs.readFileSync(f, 'utf8')), made = film(m, script), to = `films/${e.name}`; put(to + '.html', page(m, script, made));
  if (site !== '/') preview(to + '.html', `${script.title}, and the map it became`, `${script.found} ${script.because} The call is invented.`, await tried(() => sheet(made.svg, [made.stops[0], made.T - 2], path.join(out, to + '.jpg'), { wide: 2, across: 1032, gap: 40, frame: [1200, 630, '#fff'] })) && to + '.jpg');
}

// the live page, with those of its examples that say the same
async function live() {
  const to = path.join(out, 'live.html'); await node(cli, 'play', to);
  put('live.html', fs.readFileSync(to, 'utf8').replace(/(<script type="application\/json" id="data">)([^<]*)/, (m, tag, json) => { const d = JSON.parse(json); return tag + JSON.stringify({ ...d, examples: d.examples.filter(x => invented(x.after.files[x.after.main])) }).replace(/</g, '\\u003c'); }));
  if (site === '/') return;
  // the page draws itself after it has opened, so its picture is taken a second later
  const pic = await tried(async () => { const p = await open(fs.readFileSync(path.join(out, 'live.html'), 'utf8'), 1200, 630, 1, true); if (!p) return null; try { await p.run('new Promise(r => setTimeout(r, 1500))'); put('live-share.jpg', await p.shot()); return 'live-share.jpg'; } finally { await p.close(); } });
  preview('live.html', 'Flowform live editor', 'Follow one piece of work through a business, change the map with a tap, and see what that does to the time. Nothing to install.', pic);
}
// A link to the page of a business shows its trade, what the map found, and the map: beside the words, or below them where it is wide
async function shares(size) {
  const made = new Set(), vars = Object.entries(LIGHT).map(([k, v]) => `--${k}:${v}`).join(';'), html = `<!DOCTYPE html><meta charset="utf-8"><style>${face()}:root{${vars}}body{margin:0;height:630px;box-sizing:border-box;padding:48px 52px;display:grid;grid-template:minmax(0,1fr)/344px minmax(0,1fr);gap:44px;align-items:center;background:linear-gradient(165deg,var(--floor),var(--floor2) 45%,var(--floor3));font-family:"Hanken Grotesk",sans-serif;color:var(--ink)}b{font-size:23px;color:var(--mute)}h1{font-size:46px;line-height:1.12;letter-spacing:-.02em;margin:4px 0 16px;text-wrap:balance}p{font-size:24px;line-height:1.38;margin:0}svg{display:block;width:100%;height:100%}figure{margin:0;height:100%;min-height:0}
    .wide{grid-template:auto minmax(0,1fr)/1fr;gap:24px}.wide h1{margin:2px 0 8px}.wide p{color:var(--mute)}</style><header><b></b><h1></h1><p></p></header><figure></figure>`;
  await tried(async () => {
    const p = await open(html, 1200, 630, 1, true); if (!p) return;
    try { for (const e of list) {
      const [w, h] = size[e.name], put_ = (q, k, t) => `document.querySelector('${q}').${k}=${JSON.stringify(t)};`;
      await p.run(put_('body', 'className', w / h > 1.9 ? 'wide' : '') + put_('b', 'textContent', trade(e)) + put_('h1', 'textContent', e.title) + put_('p', 'textContent', e.summary) + put_('figure', 'innerHTML', fs.readFileSync(path.join(out, `maps/${e.name}.svg`), 'utf8')) + 'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      put(`pages/${e.name}.jpg`, await p.shot()); made.add(e.name);
    } } finally { await p.close(); }
  });
  for (const e of list) preview(`pages/${e.name}.html`, `${trade(e)}: ${e.title}`, `${e.summary} An invented example.`, made.has(e.name) && `pages/${e.name}.jpg`);
}
// What a chat or a mail shows of a link to one of the pages: its title, one sentence, and a picture, which is how the page starts if there is no better one
function preview(file, title, about, pic) {
  const at = path.join(out, file), page = fs.readFileSync(at, 'utf8'), url = site + (file === 'index.html' ? '' : file), own = file === 'index.html' ? 'share.png' : file.replace(/\.html$/, '-share.png');
  pic ||= view(at, path.join(out, own), 1200, 630) && own;
  const tags = [...(page.includes('name="description"') ? [] : [['name="description"', about]]), ['property="og:type"', 'website'], ['property="og:url"', url], ['property="og:title"', title], ['property="og:description"', about], ...(pic ? [['property="og:image"', site + pic], ['property="og:image:width"', 1200], ['property="og:image:height"', 630], ['name="twitter:card"', 'summary_large_image']] : [])];
  put(file, page.replace('</title>', () => `</title>\n<link rel="canonical" href="${esc(url)}">\n${tags.map(([k, v]) => `<meta ${k} content="${esc(v)}">`).join('\n')}`));
}

(async () => {
  const first = show(), all = Object.fromEntries(list.map(e => [e.name, texts(e)])); if (process.argv.includes('--check')) return console.log(`The gallery can show all ${list.length} businesses`);
  fs.mkdirSync(path.join(out, 'pages'), { recursive: true }); put('text.js', `const TEXT = ${JSON.stringify(all, null, 1).replace(/</g, '\\u003c')};\n`);
  const size = Object.fromEntries(list.map(e => [e.name, pictures(e)]));
  const rows = SECTORS.map(s => { const l = list.filter(e => e.sector === s); return `<section class="stop" id="${id(s)}"><h2>${esc(s)}</h2><div class="cards">\n${l.map(e => card(e, size[e.name])).join('\n')}\n</div></section>`; }).join('\n');
  const vars = t => Object.entries(t).map(([k, v]) => `--${k}:${v}`).join(';'), chat = text('docs/any-chat.md').match(/^````text\n([\s\S]*?)^````$/m)[1]; if (/<\/script|<!--/i.test(chat)) throw new Error('docs/any-chat.md holds a tag that would end the page');
  const fill = { ...first, COUNT: list.length, STOPS: SECTORS.map(s => `<a href="#${id(s)}">${esc(s)}</a>`).join('\n'), LIST: rows, CHAT: chat, REPO: esc(repo.replace(/\/blob\/.*$/, '')),
    STYLE: `<style>\n${face()}\n:root{${vars(LIGHT)}}\n@media(prefers-color-scheme:dark){:root:not([data-theme=light]){${vars(DARK)}}}\n:root[data-theme=dark]{${vars(DARK)}}\n${own('style.css')}</style>`,
    SCRIPT: `<script>\nconst BUSINESS = ${JSON.stringify(SECTORS.flatMap(s => list.filter(e => e.sector === s)).map(e => ({ name: e.name, title: e.title, trade: trade(e) })))};\n${own('app.js')}</script>` };
  put('index.html', own('index.html').replace(/<!--([A-Z]+)-->/g, (m, k) => (k in fill ? fill[k] : m)));
  put('notation.html', require(path.join(tools, 'notation.js')).sheet({ live: 'live.html', repo: fill.REPO })); put('llms.txt', text('llms.txt'));
  if (site !== '/') { preview('index.html', `How ${list.length} small businesses work`, 'From a client call to a map of how the work moves. Find your client’s trade, then map your own call with your AI agent.'); preview('notation.html', 'How to read a Flowform map', 'Every sign on a process map beside the words that draw it, along one road with twelve stops.'); }
  const jobs = [live, ...list.map(e => () => filmed(e)), ...list.map(e => () => page(e))];
  await Promise.all([1, 2, 3, 4].map(async () => { while (jobs.length) await jobs.shift()(); }));
  if (site !== '/') { await shares(size); put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${walk(out).filter(f => f.endsWith('.html')).map(f => `<url><loc>${esc(site + f.split(path.sep).join('/').replace(/^index\.html$/, ''))}</loc></url>`).join('\n')}\n</urlset>\n`); }
  const made = walk(out), mb = made.reduce((s, f) => s + fs.statSync(path.join(out, f)).size, 0) / 1e6;
  console.log(`${path.join(out, 'index.html')}: ${list.length} businesses, ${made.length} files, ${mb.toFixed(1)} MB`);
})().catch(e => { console.error(e.message); process.exit(1); });
