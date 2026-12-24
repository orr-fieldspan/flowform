// What stands below the picture on the client's page. Under today: what the picture leaves out, our estimates and the open
// questions. Under the proposal: what it should bring, next to today. All of it comes out of the maps, so the page never says anything else.
const { parts } = require('./confirm.js'), { sheet } = require('./numbers.js'), { count } = require('./words.js');
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), cap = t => t.charAt(0).toUpperCase() + t.slice(1), stop = t => (/[.?!…]$/.test(t) ? t : t + '.');

// a note says which step it is about; one behind an arrow is about the step that the arrow leaves
const about = (m, key) => (key && (m.byId[key] || (key.includes('|') && m.byId[key.split('|')[0]])) || {}).name || '';
function notes(m) {
  const by = new Map(); for (const n of m.notes) { const k = about(m, n.key); by.set(k, [...(by.get(k) || []), stop(cap(n.text))]); }
  return [...by].sort((a, b) => !!a[0] - !!b[0]).flatMap(([k, l]) => (k ? [`<b>${esc(k)}.</b> ${esc(l.join(' '))}`] : l.map(esc)));
}
const part = (title, l, tag = 'ul') => (l.length ? `<div><h2>${title}</h2><${tag}>${l.map(x => `<li>${x}</li>`).join('')}</${tag}></div>` : '');

function gains(today, next) {
  const { rows, unit, v, two } = sheet(today, next), cell = t => esc(t).replace(/ est\./g, ' <i>est.</i>');
  // how the hours fall on each person is for the consultant to tell, face to face
  const body = rows.slice(1).filter(r => !/^ {4}/.test(r[0])).map(r => (r.length === 1 ? `<tr><th colspan="3" scope="rowgroup">${esc(r[0])}</th></tr>` : `<tr><td>${esc(cap(r[0].trim()))}</td><td>${cell(r[1])}</td><td>${cell(r[2])}</td></tr>`)).join('');
  const all = rows.map(r => r.join(' ')).join(' '), missing = [...new Set(two.flatMap(a => a.untimed))];
  const small = [/ est\./.test(all) && 'est. = rests on an estimate. New numbers are targets until somebody has measured them.', v && `A month = ${v.about ? 'about ' : ''}${count(+v.month.toFixed(1), unit)}.`, / \+/.test(all) && missing.length && `+ = there is more to it: nobody has timed ${missing.join('; ')} yet.`].filter(Boolean).join(' ');
  return `<div class="sums"><h2>What it should bring</h2><table><thead><tr><td></td><th scope="col">Today</th><th scope="col">Proposed</th></tr></thead><tbody>${body}</tbody></table><p>${esc(small)}</p></div>`;
}

const CSS = `.more{display:none;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:28px 52px;padding:18px 32px 56px;max-width:1280px}
.more h2{font-size:18px;line-height:1.3;margin:0 0 8px}.more ul,.more ol{margin:0;padding:0 0 0 19px}.more li{margin:0 0 7px;padding-left:3px}.more li::marker{color:var(--mute,#6b7080)}.more p{color:var(--mute,#6b7080);font-size:13.5px;margin:10px 0 0;max-width:62ch}
.more .sums{overflow-x:auto}.more table{border-collapse:collapse;width:100%}.more td,.more th{text-align:left;vertical-align:baseline;padding:5px 28px 5px 0;border-bottom:1px solid var(--line,#dfe2ea)}.more th[colspan]{padding-top:16px;font-weight:700}.more thead th{font-weight:700}.more td+td{font-variant-numeric:tabular-nums;white-space:nowrap}.more i{font-style:normal;color:var(--mute,#6b7080)}
body:not(:has(#tabs)) .more.now,body:has(#tabs [data-v="main"].on) .more.now,body:has(#tabs [data-v="proposed"].on) .more.next,body:has(#tabs [data-v="changes"].on) .more.next{display:grid}
@media(max-width:700px){.more{padding:12px 16px 40px}.more td,.more th{padding-right:16px}.more td+td{white-space:normal}}`;

// html: the page that the tools made
function dress(html, today, next) {
  const p = parts(today), now = part('Not on the picture', notes(today)) + part('Our estimates. Are they right?', p.guesses.map(esc)) + part('What we still need to know', p.questions.map(esc), 'ol');
  const then = next ? gains(today, next) + part('Good to know', notes(next)) : '', more = [now && `<section class="more now">${now}</section>`, then && `<section class="more next">${then}</section>`].filter(Boolean).join('');
  return more ? html.replace('</style>', () => `${CSS}\n</style>`).replace('</main>', () => `${more}</main>`) : html;
}
module.exports = { dress };
