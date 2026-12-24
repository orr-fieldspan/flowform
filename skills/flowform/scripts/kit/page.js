// What stands below the picture on the client's page. Under today: what the picture leaves out, our estimates and the open
// questions. Under the proposal: what it should bring, next to today. Under both: how each AI job is done. All of it comes out of
// the maps, so the page never says anything else.
// Mail and chat apps on a phone show an attached page, but run no script in it. For them the pictures also stand in the page
// itself, today with its text and then the proposal with its text. Where scripts do run, the first thing they do is take these out.
const { parts } = require('./confirm.js'), { story } = require('./story.js'), { sheet } = require('./numbers.js'), { count, stop } = require('./words.js'), { tool } = require('./where.js');
const { AGENTS, online } = tool('parse.js');
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), cap = t => t.charAt(0).toUpperCase() + t.slice(1);

// a note says which step it is about; one behind an arrow is about the step that the arrow leaves
const about = (m, key) => (key && (m.byId[key] || (key.includes('|') && m.byId[key.split('|')[0]]))) || {};
// the numbers that the steps have on the picture
function numbers(m) {
  const no = {}; (function walk(v) { if (!v || typeof v !== 'object') return; if (v.id && v.no) no[v.id] ??= v.no; Object.values(v).forEach(walk); })(story(m)); return no;
}
function notes(m) {
  const by = new Map(), no = numbers(m), add = (n, t) => by.set(n.id, [...(by.get(n.id) || []), stop(cap(t))]);
  // what a person goes through to do a step; the AI jobs have a part of their own
  for (const n of m.g.nodes) if (n.kind === 'step' && n.a.how && !AGENTS.includes((m.byId[n.a.by] || {}).kind)) add(n, m.facts[n.id].way.map(p => stop(cap(p.text))).join(' '));
  for (const n of m.notes) add(about(m, n.key), n.text);
  // what holds for the whole comes first, then step by step
  return [...by].sort((a, b) => !!a[0] - !!b[0]).flatMap(([k, l]) => (k ? [`<b>${no[k] ? `${no[k]} ` : ''}${esc(m.byId[k].name)}${/[?.!]$/.test(m.byId[k].name) ? '' : '.'}</b> ${esc(l.join(' '))}`] : l.map(esc)));
}
const part = (title, l, tag = 'ul', cls = '') => (l.length ? `<div${cls && ` class="${cls}"`}><h2>${title}</h2><${tag}>${l.map(x => `<li>${x}</li>`).join('')}</${tag}></div>` : '');

// The first thing anybody asks in front of an AI on a map: how does it do that? What it goes through, what it can open, and where that
// is written down. home: where the map stands on the web, so that a skill file becomes a link.
const open = u => u.all.map(t => { const more = [t.note, (t.how || []).includes('writes') && (t.how.includes('reads') ? 'reads and writes' : 'writes')].filter(Boolean).join(', '); return t.name + (more ? ` (${more})` : ''); }).concat(u.said === 'unknown' ? ['nobody knows yet what else'] : []).join(', ') || 'nothing';
function jobs(m, home) {
  const all = m.g.nodes.filter(n => AGENTS.includes(n.kind)).map(n => {
    const own = [n.id, ...m.g.nodes.filter(s => s.kind === 'step' && s.a.by === n.id).map(s => s.id)].map(id => m.facts[id]), { uses } = own[0], way = own.map(f => f.way).find(Boolean);
    const links = [...new Map(own.flatMap(f => f.links || []).map(l => [l.name, online(l, home)])).values()].map(l => (l.href ? `<a href="${esc(l.href)}" target="_blank" rel="noopener noreferrer">${esc(l.name)}</a>` : esc(l.file || l.name)));
    if (!uses && !way && !links.length) return '';
    const rows = [n.a.goal && ['Goal', esc(cap(n.a.goal))], uses && ['Can open', esc(cap(uses.said === 'unknown' && !uses.all.length ? 'nobody knows yet' : open(uses)))], n.a.limits && ['Limits', esc(cap(n.a.limits))], links.length && ['Written in', links.join(', ')]].filter(Boolean);
    return `<article><h3>${esc(n.name)}</h3>${way ? (way.length > 1 ? `<ol>${way.map(p => `<li>${esc(cap(p.text))}</li>`).join('')}</ol>` : `<p>${esc(cap(way[0].text))}</p>`) : ''}<dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></article>`;
  }).filter(Boolean);
  return all.length ? `<h2>How ${all.length > 1 ? 'each AI job' : 'the AI job'} is done</h2>${all.join('')}` : '';
}

function gains(today, next) {
  const { rows, unit, v, two } = sheet(today, next), cell = t => esc(t).replace(/ est\./g, ' <i>est.</i>');
  // how the hours fall on each person is for the consultant to tell, face to face
  const body = rows.slice(1).filter(r => !/^ {4}/.test(r[0])).map(r => (r.length === 1 ? `<tr><th colspan="3" scope="rowgroup">${esc(r[0])}</th></tr>` : `<tr><td>${esc(cap(r[0].trim()))}</td><td>${cell(r[1])}</td><td>${cell(r[2])}</td></tr>`)).join('');
  const all = rows.map(r => r.join(' ')).join(' '), missing = [...new Set(two.flatMap(a => a.untimed))];
  const small = [/ est\./.test(all) && 'est. = rests on an estimate. New numbers are targets until somebody has measured them.', / the usual way /.test(all) && 'The usual way is the time at the top of the picture; the average counts the slow ways too.', v && `A month = ${v.about ? 'about ' : ''}${count(+v.month.toFixed(1), unit)}.`, / \+/.test(all) && missing.length && `+ = there is more to it: nobody has timed ${missing.join('; ')} yet.`].filter(Boolean).join(' ');
  return `<div class="sums"><h2>What it should bring</h2><table><thead><tr><td></td><th scope="col">Today</th><th scope="col">Proposed</th></tr></thead><tbody>${body}</tbody></table><p>${esc(small)}</p></div>`;
}

const CSS = `.more{display:none;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:28px 52px;padding:18px 32px 56px;max-width:1280px}
.more h2{font-size:18px;line-height:1.3;margin:0 0 8px}.more ul,.more ol{margin:0;padding:0 0 0 19px}.more li{margin:0 0 7px;padding-left:3px}.more li::marker{color:var(--mute,#6b7080)}.more p{color:var(--mute,#6b7080);font-size:13.5px;margin:10px 0 0;max-width:62ch}
.more div>div+div{margin-top:28px}.more li{break-inside:avoid}
@media(min-width:1160px){.more .wide{grid-column:span 2}.more .wide ul{columns:2;column-gap:52px}}
.more .sums{overflow-x:auto}.more table{border-collapse:collapse;width:100%}.more td,.more th{text-align:left;vertical-align:baseline;padding:5px 28px 5px 0;border-bottom:1px solid var(--line,#dfe2ea)}.more th[colspan]{padding-top:16px;font-weight:700}.more thead th{font-weight:700}.more td+td{font-variant-numeric:tabular-nums;white-space:nowrap}.more i{font-style:normal;color:var(--mute,#6b7080)}
.jobs.more{grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:26px 52px}.jobs h2{grid-column:1/-1;margin:0 0 -10px}
.jobs h3{font-size:15px;font-weight:700;line-height:1.35;color:inherit;margin:0 0 6px}.jobs li{margin:0 0 4px}.jobs.more p{color:inherit;font-size:inherit;margin:0}.more dl{margin:10px 0 0;font-size:14px}.more dl div{display:grid;grid-template-columns:86px 1fr;gap:0 10px;padding:4px 0;border-top:1px solid var(--line,#dfe2ea)}.more dt{color:var(--mute,#6b7080)}.more dd{margin:0;overflow-wrap:anywhere}.more dd a{color:var(--drill,#4f46e5);font-weight:700}
body:not(:has(#tabs)) .more.now,body:has(#tabs [data-v="main"].on) .more.now,body:has(#tabs [data-v="proposed"].on) .more.next,body:has(#tabs [data-v="changes"].on) .more.next{display:grid}
@media(max-width:700px){.more{padding:12px 16px 40px}.more td,.more th{padding-right:16px}.more td+td{white-space:normal}}
.js .copy{display:none}.copy svg{display:block;width:100%;height:auto;max-width:620px;margin:0 auto}.copy p{margin:0;padding:12px 16px;color:var(--mute,#6b7080);font-size:14px;text-align:center}
html:not(.js) header,.know[hidden]{display:none}html:not(.js) .more{display:grid;grid-template-columns:minmax(0,1fr);max-width:620px;margin:0 auto}html:not(.js) .more .wide{grid-column:auto}html:not(.js) .more .wide ul{columns:auto}`;
const JS = `<script>document.documentElement.classList.add('js')</script>`, CLEAR = `<script>document.querySelectorAll('.copy').forEach(e=>e.remove())</script>`;

// On paper, and saved as a PDF, the page lays out all it has: every picture on a sheet of its own, followed by its text.
const SHEETS = `.paper{display:none}
@media print{@page{margin:10mm}body{background:#fff}body>:not(.paper){display:none!important}.paper{display:block;font-size:12.5px}.paper>section+section{break-before:page}.paper>section>svg{display:block;width:100%;height:auto;max-height:250mm}
.paper .anim{display:none}.paper .more{display:grid;padding:14px 0 0;max-width:none}.paper .more h2{font-size:15px;break-after:avoid}.paper .more,.paper .more div,.paper article,.paper tr,.paper li{break-inside:avoid}}`;
const PAPER = `<script>(()=>{const get=i=>document.getElementById(i),stage=get('stage');let kept=null;
addEventListener('beforeprint',()=>{if(kept)return;const {pages}=JSON.parse(get('data').textContent),paper=document.createElement('div');paper.className='paper';
  for(const [k,text] of [['main','now'],['proposed'],['changes','next']])if(pages[k]){const s=document.createElement('section');s.innerHTML=pages[k].svg[0];if(text)document.querySelectorAll('.more.'+text).forEach(e=>s.append(e.cloneNode(true)));paper.append(s)}
  // the drawing on the screen steps aside, since both go by the same names inside
  kept=[...stage.childNodes];stage.replaceChildren();document.body.append(paper)});
addEventListener('afterprint',()=>{if(!kept)return;document.querySelector('.paper').remove();stage.replaceChildren(...kept);kept=null})})()</script>`;

// the upright pictures out of the page's own data, by the name of the map
function copies(html) {
  const d = html.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/), pages = d ? JSON.parse(d[1]).pages : {};
  return (k, line = '') => (pages[k] ? `<div class="copy">${line && `<p>${line}</p>`}${pages[k].svg[1]}</div>` : '');
}

// html: the page that the tools made; home(m): where a map stands on the web, if the reader said so
function dress(html, today, next, home = () => undefined) {
  const p = parts(today), left = m => { const l = notes(m); return part(m === today ? 'Not on the picture' : 'Good to know', l, 'ul', l.length > 7 ? 'wide' : ''); }, stack = t => (t ? `<div>${t}</div>` : '');
  const now = left(today) + stack(part('Our estimates. Are they right?', p.guesses.map(esc)) + part('What we still need to know', p.questions.map(esc), 'ol'));
  const then = next ? gains(today, next) + left(next) : '', row = (cls, t) => (t ? `<section class="${cls}">${t}</section>` : '');
  const copy = copies(html), line = `This is a still copy. Opened in a browser, ${next ? 'the page also shows what changes, and ' : ''}every step can be tapped.`;
  const more = copy('main', line) + row('more now jobs', jobs(today, home(today))) + row('more now', now) + (next ? copy('proposed') : '') + row('more next', then) + (next ? row('more next jobs', jobs(next, home(next))) : '');
  return html.replace('</style>', () => `${CSS}\n${SHEETS}\n</style>${JS}`).replace('</main>', () => `${more}</main>${CLEAR}`).replace('</body>', () => `${PAPER}</body>`);
}
module.exports = { dress };
