// A call that turns into its map, as a film: on top what somebody says, below it the part of the map that these words became, line by
// line. It stands upright, for a phone, a meeting or a post. The lines come from film.json beside the map:
//   { "title": "A call with a dental practice",
//     "lines": [ { "who": "Delroy, practice manager", "says": "Most of them get filled." },                             the first picture, in large letters
//                { "who": "Aoife, receptionist", "says": "And I ring them. One after another", "shows": "ring" }, … ],   an id of the map, or several
//     "found": "\"Most of them get filled.\" It was 13 of 35.", "because": "The manager only sees the ones where someone turns up.",
//     "end": ["Want to see yours?", "Acme Consulting, acme.example"], "corner": "Invented example" }                    these two only if wanted
// Words that nobody said, words said in confidence and things that are not on the map stop it.
const { tool } = require('./where.js'), { quotes } = require('./read.js'), { turns, missed, flat, words } = require('./call.js'), { lost } = require('./numbers.js');
const ff = tool('flowform.js'), { face } = tool('files.js'), { text, wrap, measure, esc } = tool('type.js'), { speak, speaking, tongue, tell, tr, rtl } = tool('tongue.js'), { ACTORS } = tool('parse.js');

const W = 540, H = 675, TOP = 184, EDGE = 24, BLUE = '#4f46e5', GREY = '#4a5062', CREDIT = ['Drawn with Flowform', 'github.com/orr-fieldspan/flowform'], LONG = 24, MANY = 11;
const n = v => +v.toFixed(2), uniq = l => l.filter((t, i) => l.indexOf(t) === i), list = x => [].concat(x ?? []), cuts = t => t.split(/\.\.\.|…/).map(flat).filter(p => p.trim());

// how far the picture is moved up, so that the first thing a line shows stands in the middle below the words
const seat = ({ at, hit }, [id]) => { const [, a, , b] = hit(id); return Math.max(Math.min(TOP + 4, TOP + (H - TOP) * .66 - (a + b) / 2, H - 44 - b), H - 26 - at.h); };

// ---- the call: who says what, and what is not to be repeated
function hear(call, m) {
  const { talk, host } = turns(call), rows = call.split('\n'), parts = [], names = {}, { secrets = [] } = missed([m], call);
  for (const t of talk) { const b = parts[parts.length - 1]; if (b && b.who === t.who) b.text += ' ' + t.text; else parts.push({ no: t.no, who: t.who, text: t.text }); }
  // a name the way it is written, with the job that stands behind it somewhere
  for (const who of uniq(talk.map(t => t.who)).filter(Boolean)) {
    const at = new RegExp(`^[^\\p{L}]*(${who.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?!\\p{L})\\s*(?:\\(([^)]*)\\))?`, 'iu'), all = rows.map(r => r.match(at)).filter(Boolean);
    names[who] = { name: all.length ? all[0][1] : who, job: (all.find(x => x[2]) || [])[2] || '' };
  }
  const find = t => { const p = cuts(t), b = p.length && parts.find(x => p.every(y => flat(x.text).includes(y))); return b ? { ...(names[b.who] || { name: '', job: '' }), host: !!host && b.who === host, no: b.no } : null; };
  // the words with the mark that ends their sentence in the call, which a quote on a map often leaves out
  const ended = t => { const w = words(t).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]")).join("[^\\p{L}\\d]+"), at = /[.!?…]$/.test(t) ? null : call.match(new RegExp(`(?<![\\p{L}\\d])${w}([.!?…]?)`, 'iu')); return at ? t + at[1] : t; };
  // four words in a row out of something said in confidence are enough to give it away
  const runs = t => { const w = words(t); return w.length < 3 ? [] : w.length < 4 ? [w.join(' ')] : w.slice(3).map((_, i) => w.slice(i, i + 4).join(' ')); };
  return { talk, host, find, ended, says: t => { const f = find(t); return f ? [f.name, f.job].filter(Boolean).join(', ') : ''; }, secret: t => cuts(t).flatMap(runs).some(r => secrets.some(s => flat(s.text).includes(` ${r} `))) };
}

// ---- what has to be put right before anybody sees it: [{ level: 'fix' | 'look', text }]
function check(m, script, call) {
  const out = [], say = (level, t) => out.push({ level, text: t }), { lines = [] } = script, heard = call ? hear(call, m) : null, there = lines.some(l => l.shows) && stage(m); let before = 0;
  if (!lines.some(l => l.shows)) say('fix', 'No line shows anything: "shows" takes the id of a step, an end or a list on the map.');
  lines.forEach((l, i) => {
    const nr = `Line ${i + 1}`, t = String(l.says || ''), f = heard && heard.find(t), long = words(t).length;
    if (!t.trim()) return say('fix', `${nr} has no words: "says" is missing.`);
    if (heard && heard.secret(t)) say('fix', `${nr} was said in confidence. Take it out: "${t}"`);
    if (heard && !f) say('fix', `${nr}: nobody says it like that in the call. Take the words as they fell, with … where you leave some out: "${t}"`);
    if (f && f.host) say('look', `${nr} is what you said yourself. The film is about their words: "${t}"`);
    if (f && f.name && l.who && ![f.name, f.job].some(x => x && flat(l.who).includes(flat(x)))) say('fix', `${nr}: that was ${f.name}${f.job ? ` (${f.job})` : ''}, not ${l.who}.`);
    if (!l.who && f && f.name) say('look', `${nr} does not say who speaks. "who" is "${heard.says(t)}", or only the job.`);
    if (long > LONG) say('look', `${nr} has ${long} words, more than one reads in passing. Cut it, with … where you leave some out.`);
    if (i && !l.shows) say('look', `${nr} shows nothing on the map, so nothing happens while it is spoken.`);
    const ids = there ? list(l.shows) : [], none = ids.filter(id => !there.hit(id, true)), up = ids.length > 1 && !none.length && seat(there, ids);
    for (const id of none) say('fix', `${nr}: "${id}" is not in the picture. There is ${Object.keys(there.spots).join(', ')}.`);
    if (up !== false) for (const id of ids) { const [, a, , b] = there.hit(id); if (a + up < TOP - 20 || b + up > H) say('look', `${nr}: "${id}" is too far down the road from "${ids[0]}" to be in one picture with it. Give it a line of its own.`); }
    if (ids.length && !none.length) { const y = there.hit(ids[0])[1]; if (y < before - 300 && !m.g.nodes.some(x => x.id === ids[0] && x.kind === 'end')) say('look', `${nr} goes back up the road, to "${ids[0]}". People follow better when the lines come in the order in which the work moves.`); before = y; }
  });
  if (lines[0] && lines[0].shows) say('look', 'There is no first picture: begin with a line that has no "shows", what somebody believes about this work or cannot forget. It stands there in large letters.');
  if (lines.length > MANY + 1) say('look', `${lines.length} lines are ${Math.round(clock(script).last)} seconds. Seven to ten keep people watching.`);
  if (!script.found) say('look', 'What did the map show? "found" is one short sentence for the last picture, with a number if there is one.');
  return out;
}

// ---- a first cut, from the quotes that stand behind the lines of the map
const draft = (m, call) => speak(m.g, () => {
  const heard = hear(call, m), { hit, real } = stage(m), best = {}, fits = t => Math.abs(words(t).length - 9);
  for (const [key, row] of Object.entries(m.at)) {
    const id = real(key.includes('|') ? key.split('|')[2] : key); if (key.endsWith(':') || !hit(id, true)) continue;
    for (const q of quotes(row.said)) { const f = heard.find(q); if (f && !f.host && !heard.secret(q) && words(q).length > 2 && words(q).length <= LONG && (!best[id] || fits(q) < fits(best[id]))) best[id] = q; }
  }
  const all = Object.entries(best).sort((a, b) => fits(a[1]) - fits(b[1])).slice(0, 9).sort((a, b) => hit(a[0])[1] - hit(b[0])[1]), used = Object.values(best).map(flat);
  // the first picture is a guess: a short sentence of theirs in which somebody believes or regrets something
  const FEELS = /\b(i swear|i think|i reckon|i'd (say|have said)|feels?|honestly|nobody|always|never|most of|should|everybody|easy)\b/gi, open = heard.talk.filter(t => !heard.host || t.who !== heard.host).flatMap(t => t.text.replace(/\*\*/g, '').split(/(?<=[.!?…])\s+/)).filter(s => words(s).length > 3 && words(s).length < 17 && !/\?/.test(s) && !heard.secret(s) && heard.find(s) && !used.some(u => u.includes(flat(s)) || flat(s).includes(u))).map(s => [s, (s.replace(/’/g, "'").match(FEELS) || []).length]).sort((a, b) => b[1] - a[1])[0];
  const gone = lost(m)[0], line = (t, id) => ({ who: heard.says(t), says: heard.ended(t), ...(id ? { shows: id } : {}) });
  return { title: m.g.title || '', lines: [...(open && open[1] ? [line(open[0])] : []), ...all.map(([id, t]) => line(t, id))], found: gone ? tell('{} end as "{}"', gone.often, gone.end).replace(/^\p{L}/u, c => c.toUpperCase()).replace(/[^.]$/, '$&.') : '', because: '' };
});

// ---- the picture for a phone, and where everything stands on it
function stage(m) {
  return speak(m.g, () => {
    const at = {}, drawn = ff.render(m.g, { children: m.children, bare: true, mirror: true, portrait: true, theme: 'light', uid: 'film', report: at }), spots = {};
    // What is drawn on a card, such as a list that a step reads, has its words beside it. A list that two steps use is drawn twice, and the
    // drawing knows the place of the last one only: so these are measured by their words
    const told = {}; for (const x of drawn.matchAll(/class="ff-words" data-key="[^"]*"><g transform="(translate\(([\d.-]+),([\d.-]+)\))">([\s\S]*?)<\/g><\/g>/g)) { const rows = [...x[4].matchAll(/ x="-?([\d.]+)" y="([\d.-]+)" font-size="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g)]; if (rows.length) told[x[1]] = [+x[2], +x[3], ...rows.reduce(([w, h], r) => [Math.max(w, +r[1] + measure(r[4].replace(/<[^>]*>/g, '').replace(/&\w+;/g, '&'), +r[3])), Math.max(h, +r[2] + 6)], [0, 46])]; }
    for (const x of drawn.matchAll(/class="ff-node" data-id="([^"]+)"[^>]*><g transform="([^"]*)">[\s\S]*?class="ff-hit" x="([\d.-]+)" y="([\d.-]+)" width="([\d.-]+)" height="([\d.-]+)"/g)) { const [x0, y0, w, h] = x.slice(3).map(Number), t = told[x[2]]; (spots[x[1]] ||= []).push(t ? [t[0] + 66, t[1] - 2, t[0] + t[2] + 4, t[1] + t[3] + 2] : [x0, y0, x0 + w, y0 + h]); }
    for (const l of Object.values(spots)) l.sort((a, b) => a[1] - b[1]);
    // where the card of a step begins: whoever does it stands out above it
    const card = {}; for (const x of drawn.matchAll(/<g class="ff-tile" data-id="([^"]+)"[^>]*transform="translate\([\d.-]+,([\d.-]+)\)">([\s\S]*?)<\/g>/g)) { const y = [...x[3].matchAll(/<rect x="-?[\d.]+" y="(-?[\d.]+)" width="([\d.]+)"/g)].filter(r => +r[2] > 300).map(r => +r[1]); if (y.length) card[x[1]] = +x[2] + Math.min(...y); }
    // the words that stand between the things: on the roads, and the question at a fork
    const row = (t, dx = 0, dy = 0) => { const [, x, y, size] = t.match(/ x="-?([\d.]+)" y="(-?[\d.]+)" font-size="([\d.]+)"/).map(Number), w = measure(t.replace(/<[^>]*>/g, '').replace(/&\w+;/g, '&'), size, 700), a = /"middle"/.test(t) ? .5 : +(/"end"/.test(t) !== /scale\(-1/.test(t)); return [dx + x - w * a, dy + y - size * .8, dx + x + w * (1 - a), dy + y + size * .26]; };
    const rows = (t, ...by) => (t.match(/<text[\s\S]*?<\/text>/g) || []).map(x => row(x, ...by)), words = [...drawn.matchAll(/class="ff-words" data-key="[^"]*">(?:<g class="ff-work[^>]*>(?:<use[^>]*>)*<\/g>)?((?:<text[\s\S]*?<\/text>)+)/g)].flatMap(x => rows(x[1]));
    for (const x of drawn.matchAll(/data-kind="gate"><g transform="translate\(([\d.-]+),([\d.-]+)\)">([\s\S]*?)class="ff-hit"/g)) words.push(...rows(x[3], +x[1], +x[2]));
    // a drawing with many lanes is wider than the film: all of it gets smaller, so that nothing stands outside
    const fit = Math.min(1, W / at.w), less = b => b.forEach((v, i) => { b[i] = v * fit; });
    if (fit < 1) { at.h *= fit; for (const l of [words, ...Object.values(spots), ...Object.values(at.said)]) l.forEach(less); for (const id of Object.keys(card)) card[id] *= fit; }
    // a person or an agent stands on their first step; "price -> send" is what is written on that part of the road
    const { nodes } = m.g, real = id => (!spots[id] && nodes.some(x => x.id === id && ACTORS.includes(x.kind)) && (nodes.find(x => x.kind === 'step' && x.a.by === id) || {}).id) || id;
    const hit = (id, ask) => { const [a, b] = id.split(/\s*-?>\s*/), box = spots[real(id)] ? spots[real(id)][0] : b ? (at.said[`${a}|hand|${b}`] || [])[0] : null; if (!box && !ask) throw new Error(`"${id}" is not in the picture.`); return box; };
    return { at, drawn, spots, hit, card, real, words, fit };
  });
}

// ---- how long: each line long enough to read it and to look at what it became
function clock({ lines }) {
  const count = l => String(l.says).split(/\s+/).length, first = lines[0] && !lines[0].shows ? lines[0] : null, said = first ? lines.slice(1) : lines, open = first ? Math.max(2.6, 1.3 + .18 * count(first)) : 2.6;
  const long = said.map(l => 1.55 + .175 * count(l)), start = long.map((_, i) => open + long.slice(0, i).reduce((a, b) => a + b, 0)), last = open + long.reduce((a, b) => a + b, 0) + .4;
  return { first, said, open, start, last, T: n(last + 8), until: i => start[i + 1] ?? last };
}

const film = (m, script) => speak(m.g, () => {
  const { at, drawn, spots, hit, card, real, words: between, fit } = stage(m), { first, said, open, start, last, T, until } = clock(script), shows = said.map(l => list(l.shows).map(real)), wide = {}, whole = ff.render(m.g, { children: m.children, bare: true, mirror: true, theme: 'light', uid: 'all', report: wide });
  const inside = s => s.replace(/^[\s\S]*?<\/style>/, '').replace(/<\/svg>\s*$/, ''), flip = (s, w = W) => (rtl() ? `<g transform="translate(${w},0) scale(-1,1)">${s}</g>` : s), put = (x, y, t, size, o) => text(x, y, t, size, { ...o, is: true }), fold = (t, size, w, weight) => wrap(t, size, w, weight);
  let scene = inside(drawn);

  // words out of a call the way a printed page has them, with dots where they were cut, and quotes inside quotes
  const [qa, qb] = tongue(speaking()).quotes || ['“', '”'], bent = t => t.replace(/'/g, '’').replace(/"([^"]*)"/g, '‘$1’'), quoted = t => { const s = bent(t.trim().replace(/^"([^"]*)"$/, '$1')); return `${qa}${/^\p{Ll}/u.test(s) ? '… ' : ''}${s}${/[.?!…’]$/.test(s) ? '' : ' …'}${qb}`; }, plain = t => bent(String(t || '').replace(/"([^"]*)"/g, `${qa}$1${qb}`));
  // whoever says most is blue, the others are grey
  const voices = said.map(l => l.who || ''), most = voices.slice().sort((a, b) => voices.filter(x => x === b).length - voices.filter(x => x === a).length)[0], hue = who => ((who || '') === most ? BLUE : GREY);

  const moves = [], busy = [], pc = t => `${n(100 * t / T)}%`;
  const rule = (sel, name, steps, ease = 'linear') => {
    const all = steps.flatMap(([t, css]) => uniq(list(t)).map(x => [x, css])); all.slice(1).forEach(([t, css], i) => { if (css !== all[i][1]) busy.push([all[i][0], t]); });
    moves.push(`@keyframes ${name}{${steps.map(([t, css]) => `${uniq(list(t).map(pc)).join()}{${css}}`).join('')}}${sel}{animation:${name} ${T}s ${ease} infinite}`);
  };
  const seen = (sel, name, from, to, rise = '', fade = .4) => rule(sel, name, [...(from > 0 ? [[[0, from], `opacity:0${rise && `;translate:0 ${rise}`}`]] : []), [[from > 0 ? from + fade : 0, Math.min(to, T) - .3], `opacity:1${rise && ';translate:0 0'}`], [uniq([Math.min(to, T), T]), `opacity:${to > T ? 1 : 0}${rise && ';translate:0 0'}`]]);

  // ---- when each thing appears: what a line names waits for that line, and everything else comes when the road has grown that far
  const top = Object.entries(spots).sort((a, b) => a[1][0][1] - b[1][0][1])[0][0], begin = (m.g.nodes.find(x => x.kind === 'trigger' && spots[x.id]) || { id: top }).id, when = {};
  shows.forEach((ids, i) => ids.filter(id => spots[id] && id !== begin).forEach(id => { when[id] ??= i; }));
  // How far the road is there with each line: down to the thing and to what the work is after it, unless the work lies there and waits. That
  // is for the next line to tell. Nothing that stands beside it is cut in two
  const limit = [], after = id => m.g.links.filter(l => l.from === id).flatMap(l => (at.said[`${id}|hand|${l.to}`] || []).filter(b => b[3] - b[1] < 80 && b[1] - hit(id)[3] < 40).map(b => b[3]));
  shows.forEach((ids, i) => {
    let y = Math.max(limit[i - 1] || 0, hit(begin)[3], ...ids.map(x => Math.max(hit(x)[3], ...after(x))));
    for (const [id, l] of Object.entries(spots)) if (!(when[id] > i)) for (const b of l) if (b[1] < y - 4 && b[3] > y) y = b[3];
    limit.push(y + 5);
  });
  // a step appears no later than what stands on its card
  for (const id of Object.keys(when)) for (const s of m.g.nodes.filter(x => x.kind === 'step' && when[x.id] > when[id])) { const [, a, , b] = hit(s.id), [, y] = hit(id); if (y > a && y < b) when[s.id] = when[id]; }
  const later = {}, wait = (i, sel) => { if (i >= 0) (later[i] ||= []).push(sel); }, keys = uniq([...scene.matchAll(/class="ff-link" data-key="([^"]+)"/g)].map(x => x[1])), due = k => { const [a, , b] = k.split('|'); return Math.max(when[a] ?? -1, when[b] ?? -1); };
  // a share is not told before the line that somebody counted it in
  const counted = k => { const l = m.g.nodes.some(x => x.kind === 'gate' && x.id === k.split('|')[0]) ? quotes((m.at[k] || {}).said).map(flat) : []; return l.length ? said.findIndex(x => cuts(x.says).some(p => l.some(q => q.includes(p) || p.includes(q)))) : -1; };
  for (const [id, i] of Object.entries(when)) wait(i, `.film .ff-node[data-id="${id}"],.film .ff-tile[data-id="${id}"]`);
  keys.forEach((k, j) => {
    const i = due(k); wait(Math.max(i, i < 0 ? -1 : counted(k)), `.film .ff-words[data-key="${k}"]`); if (i < 0) return; wait(i, `.film .ff-link[data-key="${k}"]`);
    // the shadow under all roads is drawn in one go: this part of it gets a name of its own
    const d = (scene.match(new RegExp(`data-key="${k.replace(/\|/g, '\\|')}"><path d="([^"]+)" fill="none" stroke="none"/><g transform="scale\\(1,0.78\\)" fill="none" stroke-linecap="round"><g transform="translate\\(0,5.1\\)"><path d="([^"]+)"`)) || [])[2];
    if (d && scene.includes(`<path d="${d}" stroke="var(--shade)"`)) { scene = scene.split(`<path d="${d}" stroke="var(--shade)"`).join(`<path class="shade${j}" d="${d}" stroke="var(--shade)"`); wait(i, `.film .shade${j}`); }
  });
  for (const k of uniq([...scene.matchAll(/class="ff-shared" data-keys="([^"]+)"/g)].map(x => x[1]))) wait(Math.min(...k.split(' ').map(due)), `.film .ff-shared[data-keys="${k}"]`);
  for (const [i, sel] of Object.entries(later)) seen(sel.join(), `f-n${i}`, start[i] + .45, T + 1);

  // ---- the camera goes down the road with what is said, and a cover in the colour of the floor goes down before it
  const place = (y, z = 1, x = 0) => `transform:translate(${n(x)}px,${n(y)}px) scale(${n(z)})`, down = y => `transform:translateY(${n(y)}px)`, bottom = H - 128, all = Math.min(.42, (H - 60) / at.h), far = place(30, all, (W - W * all) / 2);
  const goal = []; shows.forEach((ids, i) => { if (!ids.length) return goal.push(goal[i - 1] ?? bottom); goal.push(seat({ at, hit }, ids)); });
  const cam = [[uniq([0, open - .25]), place(bottom)]], cover = [[uniq([0, open - .25]), down(hit(begin)[3] + 6)]];
  said.forEach((_, i) => { cam.push([[start[i] + .65, until(i) - .05], place(goal[i])]); cover.push([[start[i] + .8, until(i) - .05], down(limit[i])]); });
  cam.push([[last + 1.1, T], far]); cover.push([[last + .7, T], down(at.h + 60)]);
  rule('.cam', 'f-cam', cam, 'cubic-bezier(.45,0,.2,1)'); rule('.cover', 'f-cov', cover, 'cubic-bezier(.45,0,.2,1)'); rule('.map', 'f-map', [[[0, last + .5], 'opacity:1'], [[last + .9, T], 'opacity:0']]);

  // ---- what is said, in a bubble, and a ring round what it became
  const bubble = (y, w, h, r, c) => `<path d="M${EDGE} ${n(y + h)}V${n(y + r)}a${r} ${r} 0 0 1 ${r}-${r}h${n(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${n(h - 2 * r)}a${r} ${r} 0 0 1-${r} ${r}z" fill="${c}"/>`, corner = plain(script.corner), small = (t, size, room, w) => { while (size > 9 && measure(t, size, w) > room) size -= .5; return size; };
  let says = '', rings = '', under = '';
  said.forEach((l, i) => {
    const line = quoted(l.says), room = W - 2 * EDGE - 40, size = [24, 22, 20, 18.5].find(z => fold(line, z, room, 600).length <= (z > 21 ? 3 : 4)) || 17, rows = fold(line, size, room, 600), lh = size * 1.24, h = n(rows.length * lh + 24), w = n(Math.max(...rows.map(r => measure(r, size, 600))) + 40), who = plain(l.who);
    says += `<g class="say s${i}">${put(EDGE + 2, 33, who, small(who, 14.5, W - 2 * EDGE - 20 - measure(corner, 13), 600), { w: 600, c: 'var(--mute)' })}${bubble(44, w, h, 14, hue(l.who))}${rows.map((r, k) => put(EDGE + 20, 44 + 12 + lh * k + size * .95, r, size, { w: 600, c: '#fff' })).join('')}</g>`;
    seen(`.s${i}`, `f-s${i}`, start[i], until(i) + .02, '6px', .25);
    if (!shows[i].length) return;
    const id = shows[i][0], [x, , r, b] = hit(id), y = card[id] ?? hit(id)[1], round = o => `x="${n(x - o)}" y="${n(y - o)}" width="${n(r - x + 2 * o)}" height="${n(b - y + 2 * o)}"`;
    // the ring stops where it would run through somebody else's words
    const cut = between.filter(([a, c, d, e]) => a < r + 7 && d > x - 7 && c < b + 7 && e > y - 7 && !(a > x - 3 && d < r + 3 && c > y - 3 && e < b + 3)), gap = cut.length ? `<mask id="f-m${i}" maskUnits="userSpaceOnUse" ${round(9)}><rect ${round(9)} fill="#fff"/>${cut.map(([a, c, d, e]) => `<rect x="${n(a - 5)}" y="${n(c - 2)}" width="${n(d - a + 10)}" height="${n(e - c + 4)}"/>`).join('')}</mask>` : '';
    const ring = `${gap}<rect class="ring g${i}" ${round(5)} rx="16"${gap && ` mask="url(#f-m${i})"`}/>`; if (m.g.nodes.some(x => x.id === id && ['step', 'gate', 'end', 'trigger'].includes(x.kind))) under += ring; else rings += ring;
    seen(`.g${i}`, `f-g${i}`, start[i] + .75, until(i) + .05);
  });
  seen('.head', 'f-h', open - .2, last + 1.2);

  // ---- the first picture: what somebody believes, or cannot forget, in large letters above the start of the road
  const title = plain(script.title), big = first ? quoted(first.says) : title, room = W - 2 * EDGE - 56, z = [43, 39, 35, 32, 29, 26].find(s => fold(big, s, room, 750).length <= (s > 36 ? 4 : 5)) || 24, rows = fold(big, z, room, 750), lh = z * 1.17, tall = n(rows.length * lh + 48), y0 = Math.max(96, 268 - tall / 2), over = plain(first && first.who);
  const intro = `<g class="call">${first ? put(EDGE + 2, y0 - 20, title, small(title, 20, W - 2 * EDGE, 700), { w: 700 }) + bubble(y0, W - 2 * EDGE, tall, 24, hue(first.who)) : ''}${rows.map((r, k) => put(first ? EDGE + 28 : EDGE + 2, y0 + 24 + lh * k + z * .92, r, z, { w: 750, ...(first ? { c: '#fff' } : {}) })).join('')}${over ? put(EDGE + 2, y0 + tall + 28, over, small(over, 17, W - 2 * EDGE, 600), { w: 600, c: 'var(--mute)' }) : ''}</g>`;
  seen('.call', 'f-c', 0, open);

  // ---- the last one: what the map showed, the whole of it, and whatever is wanted below it
  const found = plain(script.found || script.title), head = fold(found, 36, W - 2 * EDGE, 780), sub = script.because ? fold(plain(script.because), 18, W - 2 * EDGE, 500) : [], y1 = 44 + 36 * .9, y2 = y1 + (head.length - 1) * 41 + (sub.length ? 32 : 9), credit = list(script.credit ?? CREDIT).map(plain).filter(Boolean), end = list(script.end).map(plain).filter(Boolean);
  const box = y2 + Math.max(0, sub.length - 1) * 23 + 20, foot = H - 20 - (credit.length ? 29 : 5) - (end.length > 1 ? 23 : 0) - (end.length ? 32 : 0), k = Math.min((W - 2 * EDGE - 20) / wide.w, (foot - box - 20) / wide.h), high = Math.max(Math.min(230, foot - box), wide.h * k + 20), up = box + (foot - box - high) / 2;
  // an address is blue, wherever it stands, and opens with a click where the film is a page
  const address = t => (t.match(/(?:https:\/\/)?((?:[\p{L}\d-]+\.)+\p{L}{2,}(?:\/\S*)?)$/u) || [])[1], pale = { c: 'var(--mute)' }, low = (x, y, t, size, w, o) => { const to = address(t), row = put(x, y, t, small(t, size, o.room ?? W - 2 * EDGE, to ? 700 : w), { ...o, w: to ? 700 : w, ...(to ? { c: BLUE } : {}) }); return to ? `<a href="https://${esc(to)}" target="_blank" rel="noopener">${row}</a>` : row; };
  const [one, two] = end, [left, right] = credit, half = right ? Math.min(300, measure(right, 14, address(right) ? 700 : 500)) : -20;
  const below = [one && low(EDGE, foot + 32, one, 19.5, 720, {}), two && low(EDGE, foot + 55, two, 14, 500, pale), left && low(EDGE, H - 21, left, address(left) ? 16.5 : 14, 500, { ...pale, room: W - 2 * EDGE - 20 - half }), right && low(W - EDGE, H - 21, right, 14, 500, { ...pale, a: 'end', room: 300 })].filter(Boolean).join('');
  const close = `<g class="end">${flip(`${head.map((r, i) => put(EDGE, y1 + i * 41, r, 36, { w: 780 })).join('')}${sub.map((r, i) => put(EDGE, y2 + i * 23, r, 18, { c: 'var(--mute)' })).join('')}`)}<g class="all"><rect x="${EDGE}" y="${n(up)}" width="${W - 2 * EDGE}" height="${n(high)}" rx="18" fill="var(--card)" stroke="var(--edge)"/><g transform="translate(${n((W - wide.w * k) / 2)},${n(up + (high - wide.h * k) / 2)}) scale(${k.toFixed(4)})">${flip(inside(whole), wide.w)}</g></g><g class="foot">${flip(below)}</g></g>`;
  seen('.end', 'f-e', last + .85, T + 1); seen('.all', 'f-a', last + 1.05, T + 1, '26px', .6); seen('.foot', 'f-f', last + 2, T + 1);

  const style = drawn.match(/<style>([\s\S]*?)<\/style>/)[1], look = drawn.match(/class="ff ([\w-]+)"/)[1], still = '.say,.ring,.call,.map,.head{opacity:0}.ring{fill:none;stroke:#4f46e5;stroke-width:3}.map .anim,.map .ff-light{display:none}', fade = (id, from, to) => `<linearGradient id="${id}" x1="0" y1="${from}" x2="0" y2="${to}"><stop stop-color="var(--floor2)"/><stop offset="1" stop-color="var(--floor2)" stop-opacity="0"/></linearGradient>`;
  // the ring round a step lies under the road, and on the stage of a lead, if there is one
  const [, ground, road] = scene.match(/^((?:<g class="ff-stage"[^>]*>(?:<path[^>]*\/>)*<\/g>)*)([\s\S]*)$/), sized = s => (fit < 1 && s ? `<g transform="scale(${fit.toFixed(4)})">${s}</g>` : s);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="ff ${look} film" role="img" lang="${speaking()}" aria-label="${esc([title, found].filter(Boolean).join(': '))}"><style>${face()}${style}${still}@media screen and (prefers-reduced-motion:no-preference){${moves.join('')}}</style><rect width="${W}" height="${H}" fill="var(--floor2)"/>${fade('f-up', 1, 0)}${fade('f-dn', 0, 1)}`
    + `<g class="map"><g class="cam">${flip(sized(ground) + under + sized(road))}<g class="cover"><rect x="-20" y="0" width="${W + 40}" height="14" fill="url(#f-up)"/><rect x="-20" y="13.5" width="${W + 40}" height="${at.h + 400}" fill="var(--floor2)"/></g>${flip(rings)}</g></g><g class="head"><rect width="${W}" height="${TOP - 14}" fill="var(--floor2)"/><rect y="${TOP - 14.5}" width="${W}" height="22" fill="url(#f-dn)"/><rect y="${H - 26}" width="${W}" height="26" fill="url(#f-up)"/></g>${flip(intro + says)}${close}${corner ? flip(put(W - EDGE, 33, corner, 13, { c: 'var(--mute)', a: 'end' })) : ''}</svg>\n`;
  // the stretches in which nothing moves, from one picture to the next. In the last picture work goes round all the time
  const rests = []; let free = 0; for (const [a, b] of busy.sort((x, y) => x[0] - y[0])) { if (a > last) break; if (a - free > .1) rests.push([free + .04, a - .04]); free = Math.max(free, b); }
  // one moment for each picture worth looking at: the first, every line once all of it is there, and the last. And where on the picture
  // the thing stands that a line shows, from its top to its foot
  return { svg, T, open, start, last, rests, stops: [open - .35, ...said.map((_, i) => until(i) - .35), T - .5], places: shows.map((ids, i) => ids.map(id => [card[id] ?? hit(id)[1], hit(id)[3]].map(y => n(y + goal[i])))) };
});

// ---- the film in a page of its own: it plays by itself, and in a meeting one key goes from line to line
function page(m, script, f = film(m, script)) {
  return speak(m.g, () => {
    const icon = d => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${d}" fill="currentColor"/></svg>`, BACK = 'M15.5 5 8.5 12l7 7z', NEXT = 'M8.5 5l7 7-7 7z', PLAY = 'M7 4.5v15l12-7.5z', PAUSE = 'M6.5 5h4v14h-4zM13.5 5h4v14h-4z', [back, next] = rtl() ? [NEXT, BACK] : [BACK, NEXT], on = rtl() ? 'ArrowLeft' : 'ArrowRight', off = rtl() ? 'ArrowRight' : 'ArrowLeft';
    return `<!DOCTYPE html><html lang="${speaking()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(script.title || m.g.title || 'Flowform')}</title><style>
html,body{margin:0;height:100%;background:#e4e6ea}body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-family:"Hanken Grotesk",system-ui,sans-serif;color:#1d2230}
.art{height:min(calc(100vh - 78px),calc((100vw - 16px)*${H / W}));height:min(calc(100dvh - 78px),calc((100vw - 16px)*${H / W}));aspect-ratio:${W}/${H};border-radius:18px;overflow:hidden;box-shadow:0 10px 34px rgba(29,34,48,.16)}.art>svg{display:block;width:100%;height:100%;overflow:hidden}
.bar{display:flex;align-items:center;gap:6px}.bar[hidden]{display:none}.bar button{all:unset;box-sizing:border-box;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;cursor:pointer}.bar button:hover{background:#d6d9e0}.bar button:focus-visible{outline:3px solid ${BLUE}}
.dots{display:flex;gap:5px;padding:0 6px}.dots i{width:7px;height:7px;border-radius:4px;background:#b3b8c4;transition:width .2s}.dots i.on{background:${BLUE};width:18px}
@media print{html,body{background:none}.bar{display:none}.art{height:auto;width:100%;box-shadow:none}}</style></head><body><div class="art">${f.svg.trim()}</div><div class="bar" dir="${rtl() ? 'rtl' : 'ltr'}" hidden><button id="back" aria-label="${esc(tr('Back'))}">${icon(back)}</button><button id="go"></button><button id="next" aria-label="${esc(tr('Next'))}">${icon(next)}</button><span class="dots">${f.stops.map(() => '<i></i>').join('')}</span></div>
<script>(()=>{const STOPS=${JSON.stringify(f.stops.map(n))},BEGIN=${JSON.stringify([0, ...f.start.map(n), n(f.last)])},svg=document.querySelector('.art>svg'),st=svg.querySelector('style'),$=i=>document.getElementById(i),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
st.textContent=st.textContent.replace('@media screen and (prefers-reduced-motion:no-preference)','@media screen');
const all=svg.getAnimations({subtree:true}),now=()=>all[0].currentTime/1000,at=t=>{all.forEach(a=>a.currentTime=t*1000);svg.setCurrentTime(t)},stop=()=>{all.forEach(a=>a.pause());if(now()<BEGIN[BEGIN.length-1])svg.pauseAnimations();show()},run=()=>{all.forEach(a=>a.play());svg.unpauseAnimations();show()};
let until=STOPS[STOPS.length-1],on=false;const line=t=>{let i=0;while(i+1<BEGIN.length&&BEGIN[i+1]<=t+.01)i++;return i},icons={play:${JSON.stringify(icon(PLAY))},pause:${JSON.stringify(icon(PAUSE))}},SAY=${JSON.stringify({ play: tr('Play'), pause: tr('Pause') })};
function show(){const i=line(now());document.querySelectorAll('.dots i').forEach((d,k)=>d.classList.toggle('on',k===i));const k=on?'pause':'play';if($('go').dataset.is!==k){$('go').dataset.is=k;$('go').innerHTML=icons[k];$('go').setAttribute('aria-label',SAY[k])}}
function tick(){if(!on)return;if(now()>=until){on=false;at(until);stop();return}show();requestAnimationFrame(tick)}
function play(to){until=to;on=true;run();requestAnimationFrame(tick)}
function to(i){i=Math.max(0,Math.min(STOPS.length-1,i));if(calm){on=false;at(STOPS[i]);stop()}else{on=false;at(BEGIN[i]);play(STOPS[i])}}
const next=()=>{const i=line(now());if(i<STOPS.length-1)to(i+1);else if(now()<STOPS[i]){on=false;at(STOPS[i]);stop()}},back=()=>to(line(now())-1),toggle=()=>{if(on){on=false;stop()}else{if(now()>=STOPS[STOPS.length-1]-.05)at(0);play(STOPS[STOPS.length-1])}};
$('next').onclick=next;$('back').onclick=back;$('go').onclick=toggle;document.querySelector('.art').onclick=e=>{if(!e.target.closest('a'))next()};
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key;if(['${on}','ArrowDown','PageDown','Enter'].includes(k)&&!(k==='Enter'&&document.activeElement.tagName==='BUTTON'))next();else if(['${off}','ArrowUp','PageUp'].includes(k))back();else if(k===' '&&document.activeElement.tagName!=='BUTTON')toggle();else if(k==='Home')to(0);else return;e.preventDefault()});
document.querySelector('.bar').hidden=false;if(calm)to(0);else{at(0);play(STOPS[STOPS.length-1])}})()</script></body></html>\n`;
  });
}

// film.json, with one line for each line of the call, the way somebody edits it by hand
const own = x => (Array.isArray(x) ? `[${x.map(own).join(', ')}]` : x && typeof x === 'object' ? `{ ${Object.entries(x).map(([k, v]) => `${JSON.stringify(k)}: ${own(v)}`).join(', ')} }` : JSON.stringify(x));
const write = script => `{\n${Object.entries(script).map(([k, v]) => `  ${JSON.stringify(k)}: ${k === 'lines' ? `[\n${v.map(l => `    ${own(l)}`).join(',\n')}\n  ]` : own(v)}`).join(',\n')}\n}\n`;
module.exports = { film, page, draft, check, write, clock };
