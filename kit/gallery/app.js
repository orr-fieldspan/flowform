// The gallery in the browser. BUSINESS lists every business in the order of the page; text.js, fetched when the first of them is
// opened, holds their texts as TEXT. All of it works from a web server, from a folder on the disk, and inside a closed frame.
const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };

// ---- what was said, and what it became: one line after the other, until the reader takes over ----
const said = [...document.querySelectorAll('#said button')], pictures = document.querySelectorAll('#map svg'); let turn = -1, clock = null;
function point(i) {
  turn = (i + said.length) % said.length; said.forEach((b, k) => b.parentNode.classList.toggle('on', k === turn));
  for (const n of document.querySelectorAll('#map .ff-node')) n.classList.toggle('lit', n.dataset.id === said[turn].dataset.on);
}
const play = on => { clearInterval(clock); clock = on ? setInterval(() => point(turn + 1), 3600) : null; pictures.forEach(s => (on ? s.unpauseAnimations() : s.pauseAnimations())); $('pause').textContent = on ? 'Pause' : 'Play'; $('pause').setAttribute('aria-pressed', !on); };
said.forEach((b, i) => { b.onclick = b.onmouseenter = b.onfocus = () => { clearInterval(clock); point(i); }; });
$('map').onclick = e => { const n = e.target.closest('.ff-node'), i = n ? said.findIndex(b => b.dataset.on === n.dataset.id) : -1; if (i >= 0) { clearInterval(clock); point(i); } };
$('pause').onclick = () => play(!clock); point(0); if (!calm) play(true);

// ---- finding a business: all the words, or else the ones that hold most of them ----
const cards = [...document.querySelectorAll('.card')], stops = [...document.querySelectorAll('.stop')], stem = w => (w.length > 3 ? w.replace(/(ing|es|s)$/, '') : w);
function find() {
  const words = $('search').value.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(stem), hits = cards.map(c => words.filter(w => c.dataset.words.includes(w)).length), best = Math.max(...hits);
  cards.forEach((c, i) => { c.hidden = words.length > 0 && (!hits[i] || hits[i] < best); }); $('none').hidden = !words.length || best > 0;
  // a row of two cards that would leave a hole begins with a wide one
  for (const s of stops) { const l = [...s.querySelectorAll('.card')], on = l.filter(c => !c.hidden); s.hidden = !on.length; s.classList.toggle('odd', on.length % 2 === 1); l.forEach(c => c.classList.toggle('first', c === on[0])); }
}
$('search').oninput = find; find();
// a map comes to life while somebody points at it
if (!calm) for (const c of cards) {
  const img = c.querySelector('img'), still = img.getAttribute('src'), moving = still.replace('.svg', '-moving.svg'); let here = false;
  c.onpointerenter = c.onfocus = () => { here = true; const next = new Image(); next.onload = () => { if (here) img.src = moving; }; next.src = moving; };
  c.onpointerleave = c.onblur = () => { here = false; img.src = still; };
}

// ---- something to copy ----
document.addEventListener('click', e => {
  const b = e.target.closest('.copy'); if (!b) return;
  const text = b.dataset.from ? $(b.dataset.from).textContent.trim() : b.dataset.copy, done = () => { b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1800); };
  // the old way, for a browser or a frame that does not let the page near the clipboard
  const old = () => { const t = el('textarea'); t.value = text; (view.open ? view : document.body).append(t); t.select(); if (document.execCommand('copy')) done(); t.remove(); };
  try { navigator.clipboard.writeText(text).then(done, old); } catch { old(); }
});

// ---- one business: its page, its call, its message, its maps ----
const view = $('view'), body = $('body'); let open = null;
let texts = null; const loaded = () => (texts ??= new Promise((ok, no) => { const s = el('script'); s.src = 'text.js'; s.onload = () => ok(TEXT); s.onerror = no; document.head.append(s); }));
// a new frame each time: a frame that goes somewhere else would add a step to the Back button
const frame = (src, title) => { const f = el('iframe'); f.src = src; f.title = title; body.replaceChildren(f); };
const copy = (text, say) => { const b = el('button', 'copy'); b.dataset.copy = text; b.dataset.say = say; return b; };
// which way a text runs: a call in Hebrew from right to left, with the consultant on the other side
const way = t => (/^[^\p{L}]*[\u0590-\u07ff]/u.test(t) ? 'rtl' : 'ltr');
const plain = t => t.replace(/\*\*|`/g, '').replace(/^\s*[-*] /gm, '• ');
function talk(t) {
  const [head, ...rest] = t.trim().split(/\n\s*\n/), out = [el('h3', '', head.split('\n')[0].replace(/^#+ */, '')), el('p', 'small', plain(head.split('\n').slice(1).join('\n')))];
  for (const p of rest) { const m = p.match(/^\*\*([^*]+?):?\*\*:?\s*([\s\S]*)$/); out.push(m ? el('div', /^(consult|יועצ)/i.test(m[1]) ? 'line me' : 'line', el('b', '', m[1].replace(/:$/, '')), plain(m[2])) : /^#/.test(p) ? el('h3', '', p.replace(/^#+ */, '')) : el('p', '', plain(p))); }
  return out;
}
const sheet = (name, t, flow) => {
  const pre = el('pre', flow ? '' : 'prose'); if (!flow) pre.append(t.trim());
  else for (const line of t.trim().split('\n')) { const m = line.match(/^(\s*)([\w-]+:?)((?:"[^"]*"|(?!\s#).)*)(\s#.*)?$/s); if (m && !/^\s*#/.test(line)) pre.append(m[1], el('b', '', m[2]), m[3], el('i', '', m[4] || ''), '\n'); else pre.append(el('i', '', line), '\n'); }
  return [el('h3', '', name), copy(t, 'Copy'), pre];
};
const files = (o, flow) => Object.entries(o).flatMap(([f, t]) => sheet(f, t, flow));
const TABS = [
  ['The page', () => true, b => frame(`pages/${b.name}.html`, `${b.title}: the page that the client gets`)],
  ['The film', t => t.film, b => frame(`films/${b.name}.html`, `${b.title}: the call as a film, line by line`)],
  ['Change it yourself', () => true, b => frame(`live.html#${b.name}`, `${b.title}: the live page, to follow the work and to change the map`)],
  ['The call', t => t.call, (b, t) => read(talk(t.call), way(t.call))],
  ['Their files', t => Object.keys(t.setup).length, (b, t) => read(files(t.setup))],
  ['The message', t => t.message, (b, t) => read([el('h3', '', 'What the client gets with the picture, the same day'), copy(t.message, 'Copy'), ...t.message.trim().split(/\n\s*\n/).map(p => { const e = el('p', '', p); e.dir = way(p); return e; })])],
  ['The maps as text', () => true, (b, t) => read(files(t.maps, true))],
  ['New skills', t => Object.keys(t.drafts).length, (b, t) => read(files(t.drafts))],
];
const read = (parts, dir = 'ltr') => { const d = el('div', 'read', ...parts); d.dir = dir; body.replaceChildren(d); body.scrollTop = 0; };
async function show(b) {
  open = b; $('view-title').replaceChildren(b.title, el('small', '', b.trade || '')); $('tabs').replaceChildren(); document.querySelector('.next').hidden = !b.trade;
  if (!view.open) { view.showModal(); view.focus(); }
  if (b.page) return frame(b.page, b.title);
  TABS[0][2](b); let t; try { t = (await loaded())[b.name]; } catch { return; } if (open !== b) return;
  const tabs = TABS.filter(x => x[1](t)).map(([name, , fill]) => { const q = el('button', '', name); q.onclick = () => { tabs.forEach(y => y.setAttribute('aria-pressed', y === q)); fill(b, t); }; return q; });
  tabs.forEach((q, i) => q.setAttribute('aria-pressed', !i)); $('tabs').replaceChildren(...tabs);
}
// the address says what is open, so that a business can be sent as a link; "all" is no place on the page, so nothing scrolls
const PAGES = [{ name: 'live', title: 'Live editor', page: 'live.html' }, { name: 'notation', title: 'How to read a map', page: 'notation.html' }], named = n => [...PAGES, ...BUSINESS].find(x => x.name === n), route = () => { const b = named(location.hash.slice(1)); if (b && !view.showModal) location.replace(b.page || `pages/${b.name}.html`); else if (b) show(b); else if (view.open) view.close(); };
// Behind every card and link stands an ordinary page: for a search engine, for a new tab, and for a browser that cannot open one on top of another. A plain click opens it here.
if (view.showModal) document.addEventListener('click', e => { const a = e.target.closest('a'), m = a && a.getAttribute('href').match(/^(?:pages\/)?([\w-]+)\.html$/), b = m && named(m[1]); if (!b || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); location.hash = b.name; });
const step = d => { const i = BUSINESS.indexOf(open); if (i >= 0) location.hash = BUSINESS[(i + d + BUSINESS.length) % BUSINESS.length].name; };
view.onclose = () => { body.replaceChildren(); open = null; if (location.hash.length > 1) location.hash = 'all'; };
$('back').onclick = () => view.close(); $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
view.onkeydown = e => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); };
addEventListener('hashchange', route); route();
