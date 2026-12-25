// What stands below the picture on the client's page. Under today: what the picture leaves out, our estimates and the open
// questions. Under the proposal: what it should bring, next to today. All of it comes out of the maps, so the page never says anything
// else, and it is in the language of the map. The page has a place for it below each picture: there it also stands on paper, and where
// no script runs, as in the preview of a mail on a phone.
const { parts } = require('./confirm.js'), { story } = require('./story.js'), { sheet } = require('./numbers.js'), { about: roundly, amount, stop } = require('./words.js'), { tool } = require('./where.js');
const { speak, tell, spoken, listed, estimate } = tool('tongue.js');
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), cap = t => t.replace(/^[¿¡]*\p{L}/u, w => w.toUpperCase());

// a note says which step it is about; one behind an arrow is about the step that the arrow leaves
const about = (m, key) => (key && (m.byId[key] || (key.includes('|') && m.byId[key.split('|')[0]]))) || {};
// the numbers that the steps have on the picture
function numbers(m) {
  const no = {}; (function walk(v) { if (!v || typeof v !== 'object') return; if (v.id && v.no) no[v.id] ??= v.no; Object.values(v).forEach(walk); })(story(m)); return no;
}
function notes(m) {
  const by = new Map(), no = numbers(m); for (const n of m.notes) { const { id } = about(m, n.key); by.set(id, [...(by.get(id) || []), stop(cap(n.text))]); }
  // what holds for the whole comes first, then step by step
  return [...by].sort((a, b) => !!a[0] - !!b[0]).flatMap(([k, l]) => (k ? [`<b>${no[k] ? `${no[k]} ` : ''}${esc(m.byId[k].name)}${/[?.!]$/.test(m.byId[k].name) ? '' : '.'}</b> ${esc(l.join(' '))}`] : l.map(esc)));
}
const part = (title, l, tag = 'ul', cls = '') => (l.length ? `<div${cls && ` class="${cls}"`}><h2>${esc(tell(title))}</h2><${tag}>${l.map(x => `<li>${x}</li>`).join('')}</${tag}></div>` : '');

function gains(today, next) {
  const { rows, v, two, twice } = sheet(today, next), mark = esc(estimate()), cell = t => esc(t.replace(/ \+/g, '\u00a0+').replace(/(?<=[^\d\s])\u00a0(?=(?:ו־)?\d)/g, ' ')).split(mark).join(`${mark[0]}<i>${mark.slice(1)}</i>`);
  // on a narrow page a time takes two lines, "8 Tage" and "14 Std.", so that the names have room
  // how the hours fall on each person is for the consultant to tell, face to face
  const body = rows.slice(1).filter(r => !/^ {4}/.test(r[0])).map(r => (r.length === 1 ? `<tr><th colspan="3" scope="rowgroup">${esc(r[0])}</th></tr>` : `<tr><td>${esc(cap(r[0].trim()))}</td><td>${cell(r[1])}</td><td>${cell(r[2])}</td></tr>`)).join('');
  const has = t => rows.some(r => r.slice(1).some(c => c.includes(t))), gone = k => [...new Set(two.flatMap(a => a[k]))], missing = gone('untimed'), waits = gone('unwaited'), month = v && amount(+v.month.toFixed(1), today.g);
  const small = [has(estimate()) && tell('est. = rests on an estimate. New numbers are targets until somebody has measured them.'), twice && tell('The usual way is the time at the top of the picture; the average counts the slow ways too.'), v && tell('A month = {}.', v.about ? roundly(month) : month), has(' +') && missing.length && tell('+ = there is more to it: nobody has timed {} yet.', missing.join('; ')),
    has(' +') && waits.length && `${missing.length ? '' : '+ = '}${stop(cap(spoken(`nobody knows how long the work waits before ${listed(waits)}`)))}`].filter(Boolean).join(' ');
  return `<div class="sums"><h2>${esc(tell('What it should bring'))}</h2><table><thead><tr><td></td><th scope="col">${esc(rows[0][1])}</th><th scope="col">${esc(rows[0][2])}</th></tr></thead><tbody>${body}</tbody></table><p>${esc(small)}</p></div>`;
}

const CSS = `.more{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:28px 52px;padding:18px 32px 56px;max-width:1280px}
.more h2{font-size:18px;line-height:1.3;margin:0 0 8px}.more ul,.more ol{margin:0;padding:0;padding-inline-start:19px}.more li{margin:0 0 7px;padding-inline-start:3px}.more li::marker{color:var(--mute,#6b7080)}.more p{color:var(--mute,#6b7080);font-size:13.5px;margin:10px 0 0;max-width:62ch}
.more div>div+div{margin-top:28px}.more li{break-inside:avoid}
@media(min-width:1160px){.more .wide{grid-column:span 2}.more .wide ul{columns:2;column-gap:52px}}
.more .sums{overflow-x:auto}.more table{border-collapse:collapse;width:100%}.more td,.more th{text-align:start;vertical-align:baseline;padding:5px 0;padding-inline-end:28px;border-bottom:1px solid var(--line,#dfe2ea)}.more th[colspan]{padding-top:16px;font-weight:700}.more thead th{font-weight:700}.more td+td{font-variant-numeric:tabular-nums;white-space:nowrap}.more i{font-style:normal;color:var(--mute,#6b7080)}
@media(max-width:700px){.more{padding:12px 16px 40px}.more td,.more th{padding-inline-end:14px}.more td:first-child{width:42%}.more td+td{white-space:normal}}
@media print{.more{padding:14px 0 0;max-width:none;font-size:12.5px}.more td:first-child{width:42%}.more td+td{white-space:normal}.more h2{font-size:15px;break-after:avoid}.more div,.more tr,.more li{break-inside:avoid}}`;

// html: the page that the tools made
const dress = (html, today, next) => speak(today.g, () => fill(html, today, next), true);
function fill(html, today, next) {
  const p = parts(today), left = m => { const l = notes(m); return part(m === today ? 'Not on the picture' : 'Good to know', l, 'ul', l.length > 7 ? 'wide' : ''); }, stack = t => (t ? `<div>${t}</div>` : '');
  const now = left(today) + stack(part('Our estimates. Are they right?', p.guesses.map(esc)) + part('What we still need to know', p.questions.map(esc), 'ol')), row = t => (t ? `<section class="more">${t}</section>` : '');
  const below = { main: row(now), proposed: next ? row(gains(today, next) + left(next)) : '' };
  // a page without these places gets the text at its end
  return Object.entries(below).reduce((page, [k, text]) => { const at = `<!-- below ${k} -->`; return page.replace(page.includes(at) ? at : '</main>', x => (x === at ? text : text + x)); }, html.replace('</style>', () => `${CSS}\n</style>`));
}
module.exports = { dress };
