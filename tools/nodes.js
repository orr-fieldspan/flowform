// One actor on the map: the tile it stands on, the piece, its words, and where lines may touch it. Everything is measured from
// the actor's place: x in the middle, y where the main line passes.
const { Q, contrast, n1 } = require('./solid.js'), { piece, coin, pile, FLAT, setsOff, C } = require('./pieces.js'), { width, measure, wrap, esc, text } = require('./type.js'), { speak, spoken, kept, back } = require('./tongue.js');
const { IC, SOLID, glyph } = require('./icons.js'), { jobOf, isHat, suit } = require('./hats.js'), { signOf } = require('./gear.js'), brands = require('./brands.js');
const { facts, byId, AGENTS: AI, readCount } = require('./parse.js'), { fmt, labour, guess } = require('./time.js');

const HALF = 84, TOP = 58, INNER = 148, LIP = 8, FEET = 16; // half a tile, how far it reaches above the road, room for words, thickness, where pieces stand
const FREE = ['trigger', 'gate', 'end'], PEOPLE = ['person', 'role'], OWN = ['agent', 'supervisor', 'model', 'system', 'store', 'knowledge'];
const KIND = { person: 'Person', role: 'Role', agent: 'AI agent', model: 'AI model', supervisor: 'AI supervisor', system: 'Software', store: 'Data store', knowledge: 'Knowledge', external: 'Outside party', item: 'Work item', resource: 'Limited capacity', queue: 'Queue', pool: 'Pool', trigger: 'Starts here', step: 'Step', gate: 'Decision', end: 'End' };
const ENDNAME = { done: 'Done', dropped: 'Dropped', aside: 'Not finished here' };
const REVIEW = { rule: ['Automatic check', 'check'], model: ['Checked by AI', 'eye'], human: ['Human sign-off', 'user'] };
// how the work of a node is checked; `step:` is an older way to say it
const checked = n => n.a.review || pick({ check: 'rule', judge: 'human' }, n.a.step);
// what became of something, in a picture of a change: its name, its sign and its colour
const MARKED = { added: '#15803d', changed: '#1f5fd0', same: '#8a90a3' };
const STATUS = { added: ['New', 'M-4.6,0H4.6M0,-4.6V4.6'], removed: ['Gone', 'M-4.6,0H4.6'], changed: ['Changed', 'M-4.7,4.7l.8,-3l5.9,-5.9l2.2,2.2l-5.9,5.9z'], risk: ['Risk', 'M0,-5.2V.8M0,4.9v.01'] };
// what diff() found to be riskier about somebody, in words
const risky = r => (r ? [r.review && 'human sign-off is gone', r.limits && `limit gone: “${r.limits}”`, r.as && `uses the login of ${r.as}`].filter(Boolean) : []);
// "none" and "unknown" are answers too when the question is what somebody may not do alone
const unbound = t => pick({ none: 'no limits', unknown: 'limits unknown' }, (t || '').trim().toLowerCase());
// a value from a map may be any word, also one that every object knows, such as "constructor"
const pick = (table, name) => (Object.hasOwn(table, name || '') ? table[name] : undefined);
const show = v => (guess(v) ? v.replace(/\?\s*$/, '') + ' est.' : v).replace(/\s*\.{2,3}\s*/, '–');
// Days of the week as one says them: "until Tue, Thu", three or more in a row by the first and the last, "until Mon–Thu, Sat", and the
// five that people work on, here or in a country where the week begins on Sunday, as "until a workday"
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], A_DAY = '(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*', LIST = new RegExp(`\\b${A_DAY}(?:(?:\\s*,\\s*(?:and |or )?|\\s+(?:and|or)\\s+|\\s+)${A_DAY}\\b)+`, 'gi');
const inRow = list => {
  const on = new Set(list.match(new RegExp(A_DAY, 'gi')).map(d => WEEK.findIndex(w => d.toLowerCase().startsWith(w.toLowerCase())))), has = i => on.has((i + 7) % 7), rows = [...on].sort((a, b) => a - b).filter(i => on.size === 7 || !has(i - 1)).map(i => { let n = 1; while (n < 7 && has(i + n)) n++; return [i, n]; });
  if (on.size > 6 || !rows.some(([, n]) => n > 2)) return null; if (on.size === 5 && rows.length < 2 && [0, 6].includes(rows[0][0])) return 'a workday';
  return rows.flatMap(([i, n]) => (n > 2 ? [`${WEEK[i]}–${WEEK[(i + n - 1) % 7]}`] : [...Array(n)].map((_, k) => WEEK[(i + k) % 7]))).join(', ');
};
const days = t => (/^until\b/i.test(t) ? t.replace(LIST, m => inRow(m) || m) : t).replace(/\b(mon|tue|wed|thu|fri|sat|sun)(?=\b|day|s?day)/g, d => d[0].toUpperCase() + d.slice(1));

// How long the work lies there: "waits 3h", "waits until a workday", or "wait unknown" when nobody can say it; over: not any more
const nobody = v => /^unknown\b/i.test(v || ''), pause = (v, over) => (nobody(v) ? (over ? 'no longer waits' : 'wait unknown') : `${over ? 'no longer ' : ''}waits ${days(show(v))}`);
const ago = (old, k) => (old ? `was ${days(old)}` : `no ${k} before`); // what a number was before a change, k: 'wait' or 'cost'

// How much work something is, in words that can be added up: "6 × 4m work, 3 at once". What it costs: "costs 0.30 USD each time".
const count = v => readCount(v).v || 1, together = a => Math.min(count(a.times), count(a.parallel)); // how many work at the same time
// each: the time of one of them stands with it
const often = (a, each) => { const n = k => count(a[k]), side = together(a); return [n('times') > 1 && side < n('times') && `${show(a.times)} times${each && a.ct ? ` ${show(a.ct)}` : ''}`, side > 1 && `${side} at once`, n('people') > 1 && `${show(a.people)} people`, n('batch') > 1 && `for ${show(a.batch)} together`].filter(Boolean); };
const effort = a => { const n = count(a.times), side = together(a); return a.ct ? [`${n > 1 ? `${show(a.times)} × ` : ''}${nobody(a.ct) ? 'work time unknown' : `${show(a.ct)} work`}`, side > 1 && `${side < n ? side : 'all'} at once`, ...often({ people: a.people, batch: a.batch })].filter(Boolean).join(', ') : ''; };
const price = a => (nobody(a.cost) ? 'cost unknown' : a.cost ? `costs ${show(a.cost).replace(/\s*\/\s*h\b/, ' an hour')}${/\/\s*h\b/.test(a.cost) || count(a.times) < 2 ? '' : ' each time'}` : '');

// ---- a map can come from anyone, so nothing in it may reach the page as markup, and nothing in it may call home ----
const colour = c => (/^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%/deg]+\))$/i.test(c || '') ? c : undefined);
const picture = u => (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(u || '') ? u : undefined);
// What identifies an actor. A picture comes first, then the mark of a tool it names, then an icon, then initials.
function emblem(n) {
  const a = n.a, image = picture(a.image); if (image) return { image };
  const tint = [a.tint, a.fg].map(colour).find(c => c && contrast(c, '#ffffff') > 1.6), letters = a.initials && { text: esc([...a.initials].slice(0, 4).join('')), c: tint };
  if (a.icon === 'none') return letters || null;
  const tool = OWN.includes(n.kind) || (n.kind === 'external' && a.form === 'system'), b = brands.find(a.icon) || (tool ? brands.find(n.name) : null);
  if (b) return { d: b.d, c: b.c, id: b.id };
  return pick(IC, a.icon) && !(letters && PEOPLE.includes(n.kind)) ? { icon: a.icon, c: tint } : letters || null;
}

// ---- who an agent is ----
// Its job comes first and gives it a hat. What runs it and which model it uses are facts about it, and show as small marks.
const mark = ({ id, name }, by) => {
  const n = by[id], image = n && picture(n.a.image), b = brands.find(n && n.a.icon) || brands.find(name);
  return image ? { image } : b ? { d: b.d, c: b.c, id: b.id } : { text: esc((name.match(/[\p{L}\p{N}]+/gu) || ['?']).slice(0, 2).map(w => [...w][0].toUpperCase()).join('')) };
};
// For every agent, and for every step that an agent does: { hat: { job, c }, runs, model, host }.
// runs and model are { id, name, mark }; host is the one of them on its coin. c is the colour of the hat, one of its own for everybody.
const crew = (g, heads = []) => speak(g, () => {
  const by = byId(g.nodes), known = facts(g), out = byId(), worn = byId(), others = [...new Set(g.nodes.map(n => (n.kind === 'step' && by[n.a.by] || {}).kind))].filter(k => ['model', 'system'].includes(k)).map(kind => hue({ kind })), set = n => (isHat(n.a.icon) ? n.a.icon : null);
  // two chats of one program, or two models of one maker, have the same mark: each of them gets a coin of its own
  const kin = new Map(), chip = q => { if (!q) return null; const m = mark(q, by), key = m.image || m.d || m.text, all = kin.get(key) || kin.set(key, []).get(key), me = q.id || q.name; if (!all.includes(me)) all.push(me); const turn = all.indexOf(me); return { ...q, mark: turn ? { ...m, turn } : m }; };
  for (const n of g.nodes) {
    const p = n.kind === 'step' ? by[n.a.by] : n; if (!p || !AI.includes(p.kind)) continue;
    // Its line says which hat, or its name does. "Claude Code" names a product and no job, so there each step tells what it takes.
    const named = brands.rest(p.name), task = !named && n !== p ? set(n) || jobOf(n.name, true) : null, does = () => g.nodes.filter(s => s.kind === 'step' && s.a.by === p.id).map(s => jobOf(s.name, true)).find(Boolean);
    const job = set(p) || task || (heads.includes(p.id) ? 'captain' : jobOf(named) || jobOf(p.a.role, true) || jobOf(p.a.goal, true) || (named && does()) || (p.kind === 'supervisor' ? 'shield' : null));
    const as = `${p.id} ${job}`; if (job) worn[as] ??= suit(job, [...others, ...Object.values(worn)]);
    const { runtime, model } = known[p.id], runs = chip(runtime), thinks = chip(model), own = brands.find(p.name) && { name: p.name, mark: mark(p, by) };
    out[n.id] = { hat: job && { job, c: worn[as] }, runs, model: thinks, host: runs || own || thinks };
  }
  return out;
});
// The colour of whoever does a step: an agent's is that of its hat. The number of the step and its line on the work have it too.
const HUE = { person: ['person', 2], role: ['person', 2], agent: ['agent', 2], supervisor: ['agent', 2], model: ['model', 2], system: ['system', 1], store: ['store', 2], knowledge: ['book', 2], external: ['outside', 2] };
const hue = (p, who) => { if (who && who.hat) return who.hat.c; const [c, i] = pick(HUE, p && p.kind) || HUE.system; return C[c][i]; };
// what a piece shows of its actor; `who` is its entry in crew()
function face(n, who) {
  if (!AI.includes(n.kind)) return emblem(n);
  const own = emblem(n) || {}; return { ...(own.image || own.text ? own : who && who.host ? who.host.mark : {}), hat: who && who.hat };
}

// What somebody works with, as [{ as, name, note, sign }]: the model behind an agent when its coin shows something else, where it works
// when not all are at one place, every tool that no arrow shows, and a book for written instructions.
function gear(n, ctx) {
  const f = ctx.known[n.id], who = ctx.crew && ctx.crew[n.id], p = (n.kind === 'step' && ctx.by[n.a.by]) || n, own = p.name.toLowerCase(), out = [];
  const at = ctx.place && ctx.place[n.id]; if (at && ctx.at[n.id]) out.push({ as: 'place', name: at.name, kind: at.kind });
  if (who && who.model && who.host !== who.model && !own.includes(who.model.name.toLowerCase())) out.push({ as: 'model', name: who.model.name, sign: who.model.mark, id: who.model.id });
  for (const { id, name, note, how } of (f.uses && f.uses.all) || []) if (!how) out.push({ as: 'tool', name, note, sign: (id && ctx.by[id] && emblem(ctx.by[id])) || signOf(name, id && ctx.by[id] && ctx.by[id].kind) });
  if (f.links) out.push({ as: 'skill', name: f.links.map(l => l.name).join(', '), sign: { icon: 'book' } });
  return out;
}
const alike = (a, b) => (a.icon || a.id || a.image || a.text) === (b.icon || b.id || b.image || b.text);
// one such sign with its middle at (x, y)
const token = (k, { as, sign, kind }, x, y, r = 10) => (as === 'place' ? placeTag(x, y, kind, r / 11) : as === 'model' ? `<g class="ff-model">${coin(k, sign, x, y - .5, r * .92)}</g>` : `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="var(--chip)"/>` + (sign.icon && IC[sign.icon] ? glyph(sign.icon, x, y, r * 1.22, 'var(--mute)', 1.8) : sign.d ? `<path d="${sign.d}" transform="translate(${n1(x)},${n1(y)})${back()} scale(${n1(r * 5.2) / 100}) translate(-12,-12)" fill="var(--mute)"/>` : coin(k, sign, x, y, r * .8)));

// how far each piece reaches from its foot: half its width, up, down, and how large it is drawn on a tile
function reach({ kind, a }, copies = 1) {
  switch (kind) {
    case 'agent': case 'supervisor': return copies > 1 ? [50, 90, 13, 1.06] : [33, 90, 13, 1.14];
    case 'person': return [26, 68, 14, 1.28]; case 'role': return a.holders > 1 ? [46, 68, 14, 1.2] : [26, 68, 14, 1.28];
    case 'external': return a.form === 'system' ? [39, 76, 14, 1.14] : [26, 68, 14, 1.28];
    case 'system': return [39, 76, 14, 1.14]; case 'store': return [28, 63, 16, 1.1]; case 'model': return [49, 39, 30, 1.04]; case 'knowledge': return [38, 57, 22, 1.04];
    case 'item': return [25, 78, 9, 1.08]; case 'queue': return [52, 28, 13, 1.1]; case 'pool': return [47, 42, 18, 1.1];
    case 'resource': { const n = Math.max(1, Math.min(8, +a.capacity || 4)); return [Math.ceil(n / (n > 4 ? 2 : 1)) * 10.5 + 8, 44, n > 4 ? 19 : 12, 1.1]; }
    default: return [30, 46, 17, 1.14];
  }
}

// ---- small labels with a round end ----
// look: ink on white, white on ink, or white on the colour of a change; the pattern says that nothing happens here
const pillW = (t, z = 1, icon) => width(t, 11 * z) + 18 * z + (icon ? 13.5 * z : 0);
function pill(x, y, t, { icon, fill = 'var(--card)', ink = 'var(--ink)', line = ink, over, strike, z = 1 } = {}) {
  const w = pillW(t, z, icon), h = 19 * z, l = x - w / 2, r = f => `<rect x="${n1(l)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(h / 2)}" ${f}/>`;
  const mark = !icon ? '' : icon[0] === 'M' ? `<path d="${icon}" transform="translate(${n1(l + 13 * z)},${n1(y + h / 2)}) scale(${n1(8.4 * z) / 10})" fill="none" stroke="${ink}" stroke-width="2.3" stroke-linecap="round"/>` : glyph(icon, l + 13 * z, y + h / 2, 11 * z, ink);
  return r(`fill="${fill}"`) + (over ? r(`fill="${over}"`) : '') + r(`fill="none" stroke="${line}" stroke-width="1.2"`) + mark + text(l + (icon ? 20.5 : 9) * z, y + 13.3 * z, t, n1(11 * z), { w: 700, c: ink, strike });
}
const waits = (k, t, z) => ({ t, o: { icon: 'clock', line: 'var(--wait)', over: hatch(k), z } });
const hatch = k => `url(#${k.keep('hatch', i => `<pattern id="${i}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0V6" stroke="var(--wait)" stroke-opacity=".34" stroke-width="2"/></pattern>`)})`;

// What a stop costs, in words: { work, price, wait }. A time that the map has on an arrow belongs to whoever works, or waits, here;
// a step with a map inside takes as long as that map does.
function takes(n, { opt, known, time }) {
  const c = opt.children && opt.children[known[n.id].drill], { act = n.a, due = n.a } = (time && time[n.id]) || {}, about = (t, what) => t + (c.guesses[what] ? ' est.' : '');
  return { work: effort(act) || (c && c.expected.work ? `${about(labour(c.expected.work), 'work')} work` : ''), price: price(act), wait: due.wait ? days(show(due.wait)) : c && c.expected.wait ? about(fmt(c.expected.wait), 'wait') : '' };
}

// several steps by their numbers: "step 3", "steps 2 and 3", "steps 1 to 5". of: the numbers of all steps, for from one to another is
// only true when nobody in between is left out
function span(nos, of = nos) {
  const all = [...new Set(nos)].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), whole = q => parseInt(q, 10), [v, w] = [all[0], all.at(-1)].map(whole), row = new Set(all.map(whole)).size > w - v && of.every(q => whole(q) < v || whole(q) > w || all.some(n => q === n || q.startsWith(`${n}.`)));
  return all.length < 2 ? `step ${all[0]}` : all.length > 2 && row && v !== w ? `steps ${v} to ${w}` : all.length > 6 ? `${all.length} steps` : `steps ${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;
}
// What a conductor has others do: the steps by their numbers, and by their names those who conduct a team themselves. Only what it has
// them do itself, and not what they hand on to somebody
function runs(n, { g, by, at, heads }) {
  const all = heads[n.id].runs, his = all.filter(id => g.links.some(l => l.from === n.id && (l.to === id || l.to.startsWith(`${id}/`)) && l.type !== 'rework')), mine = his.length ? his : all, nos = mine.map(id => at[id]).filter(Boolean), leads = mine.filter(id => heads[id]).map(id => by[id].name);
  return `runs ${[nos.length && span(nos, Object.values(at)), leads.length > 3 ? `${leads.length} teams` : leads.join(', ').replace(/, (?=[^,]*$)/, ' and ')].filter(Boolean).join(' and ') || 'the steps on this stage'}`;
}
// what is written under a piece; z enlarges the type, for phones. lead: it runs others. On a card that says what is used there: verb,
// what is done with it, [words, colour], what: the words of its arrow, state: what became of that arrow, and again: another card has introduced it already
function words(n, ctx, { room, big = 15, side = 'middle', lead, verb, what, state, again } = {}) {
  const { by, opt, z = 1 } = ctx, S = again ? { ['n:' + n.id]: ctx.status['n:' + n.id] } : ctx.status, a = again ? {} : n.a, p = a.by && by[a.by], cost = again ? { work: '', price: '', wait: '' } : takes(n, ctx), rows = [], cut = [], free = FREE.includes(n.kind), st = S['n:' + n.id], gone = (state || st) === 'removed', space = room || (free ? 160 : INNER);
  // in a picture of a change what stays as it was is told in a low voice, and only what one needs to follow the work
  const calm = opt.status && !(state || st), loud = calm || gone ? 'var(--mute)' : 'var(--ink)', was = S['o:' + n.id] || {}, blue = { c: 'var(--changed)', w: 700 }, risk = S['r:' + n.id] || {}, red = { c: 'var(--lost)', w: 700 };
  // a page of its own has a list on top that tells everything, so there a tile keeps to what one needs to see at this place. So does the
  // narrow column beside a conductor on a phone
  const brief = opt.status && (!opt.bare || (lead && space < INNER)), told = (S['d:' + n.id] || '').split('\n').filter(Boolean), full = !calm && !again && (!brief || st === 'added'), shown = Object.keys(was).length || S['r:' + n.id];
  const line = (t, size, o = {}, most = 9) => { const mark = o.icon ? 16 * z : 0, all = t ? wrap(t, size * z, space - mark, o.w, most) : []; if (t && all.at(-1).endsWith('…') && !t.trim().endsWith('…')) cut.push(o.icon === 'shield' ? 'limits' : 'words'); for (const [i, s] of all.entries()) rows.push({ t: s, size: size * z, h: (size * .82 + 5.5) * z, w: width(s, size * z, o.w) + mark, mark, o: { ...o, icon: i ? null : o.icon } }); };
  const small = (t, o, most) => line(t, 12, { c: 'var(--mute)', ...o }, most), pills = [];
  // the old value follows the new one, in the same line where it fits
  const and = (t, o, k, what) => { const old = k in was && ago(was[k], what), tail = old && `, ${old}`, w = width(t, 12 * z, o.w) + width(tail || '', 12 * z, 700); if (tail && w <= space) rows.push({ t, size: 12 * z, h: 15.34 * z, w, o: { ...o, tail: [tail, blue.c] } }); else { small(t, o); if (old) small(old, blue, 3); } };
  if (st && !again) pills.push({ first: 1, t: STATUS[st][0], o: gone ? { icon: STATUS[st][1], fill: 'var(--card)', ink: 'var(--removed)' } : { icon: STATUS[st][1], fill: `var(--${st})`, ink: 'var(--card)', line: `var(--${st})` } });
  const own = { w: 700, c: gone ? 'var(--removed)' : loud, strike: gone }, from = rows.length, does = verb ? spoken(verb[0]) : ''; line(verb ? kept(`${does} ${n.name}`) : n.name, big, own, lead && space < INNER ? 7 : 4); const last = rows.at(-1);
  if (verb) { const r = rows[from]; r.o = { ...own, w: 600, c: gone || calm ? own.c : verb[1], tail: [kept(r.t.slice(does.length)), own.c] }; r.t = kept(does); }
  if (what) small(what[0], { w: 600, ...what[1] }, 4);
  if (was.name) small(`was “${was.name}”`, blue, 3);
  if (p && !free) { small(p.name + (a.channel ? `, by ${a.channel}` : ''), { w: 600 }); if (was.who) small(`was ${was.who}`, blue, 2); }
  // the piece already says person or role; what it cannot say is how many, or that a system belongs to somebody else
  const over = n.kind === 'end' && a.status === 'dropped' && ENDNAME.dropped, kind = n.kind === 'end' ? (over && !n.name.toLowerCase().includes(over.toLowerCase()) ? over : '') : n.kind === 'trigger' ? (n.id.includes('/') || ctx.way.segments.some(s => s.to === n.id) ? '' : KIND.trigger) : free || (n.kind === 'step' && p) || PEOPLE.includes(n.kind) ? '' : n.kind === 'external' && a.form === 'system' ? 'Outside software' : verb ? '' : KIND[n.kind];
  small([lead ? runs(n, ctx) : kind, +a.holders > 1 ? `${a.holders} people` : '', n.kind === 'resource' && a.capacity ? `${a.load ?? 0} of ${a.capacity} in use` : ''].filter(Boolean).join(' · '), a.status === 'dropped' && !gone ? { c: 'var(--lost)', w: 700 } : {});
  // where this line is the news itself it stands below, in the colour of a change, and not here as well
  if (full && !told.includes(a.role ? `now “${a.role}”` : `new goal “${a.goal}”`)) small(a.role || (a.goal && `Goal: ${a.goal}`), {}, brief ? 2 : 4);
  if (free && p) { small(`decided by ${p.name}`); if (was.who) small(`was ${was.who}`, blue, 2); }
  const share = ctx.share && ctx.share(n);
  small(share, { c: loud, w: 700 });
  for (const t of brief ? (shown ? [] : told.slice(0, 1)) : told) small(t, { ...blue, c: `var(--${st || 'changed'})` }, brief ? 3 : 4);
  // time and money share a line where they fit into one; "6 × 4m work, 3 at once" breaks after the work. Where an agent does now what
  // somebody had to spend time on, there is only an old time
  const says = { c: loud, w: 600 }, fits = t => width(t, 12 * z, 600) <= space, both = [cost.work, cost.price.replace(/^costs /, '')].join(' · '), [work, more] = fits(cost.work) ? [cost.work] : cost.work.split(/, (.*)/);
  if (cost.work && cost.price && !('work' in was) && !('price' in was) && fits(both)) small(both, says);
  else { if (more) small(`${work},`, says); if (work) and(more || work, says, 'work', 'time'); else if ('work' in was) small(`was ${was.work}`, blue, 3); if (cost.price) and(cost.price, says, 'price', 'cost'); }
  if (!again && ctx.redo) for (const [t, o] of ctx.redo[n.id] || []) small(t, { icon: 'again', ...o }, 4);
  // on a phone a card says who goes on at the same time, and for whom it waits
  if (ctx.wide && !again) for (const t of ctx.apart.slice().reverse()) if (t.id === n.id) { const to = span(t.nos, Object.values(ctx.at)); small(t.fork ? `goes to ${to} at the same time` : `waits for ${to}`, { c: loud, w: 600 }); }
  const { limits } = ctx.known[n.id], none = unbound(limits); if (full || was.limits != null) small(none || limits, { ...(none ? {} : { icon: 'shield' }), c: 'var(--flow2)', ...(was.limits != null ? blue : {}) }, 5);
  if (was.limits) small(`was “${was.limits}”`, blue, 3);
  if (risk.limits) small(risk.limits, { ...red, icon: 'shield', strike: true }, 4);
  // what it works with, as a quiet row of signs; a wide card has room for their names
  const named = room > 200 && !lead, kit = lead || free || !full ? [] : gear(n, ctx).filter((q, i, all) => named || q.as !== 'tool' || all.findIndex(o => o.as === 'tool' && alike(o.sign, q.sign)) === i).map(q => { const t = named ? wrap(q.name + (q.note ? ` (${q.note})` : ''), 11.6 * z, space - 24 * z, 500, 1)[0] : ''; return { ...q, t, w: 20 * z + (named ? 5 * z + width(t, 11.6 * z, 500) : 0) }; });
  for (const q of kit) { const r = rows.at(-1), gap = (named ? 12 : 4) * z; if (r.kit && r.w + gap + q.w <= Math.max(space, 0) + .01) { r.w += gap + q.w; r.kit.push(q); } else rows.push({ kit: [q], h: (r.kit ? 24 : 27) * z, w: q.w }); }
  const rv = again ? '' : checked(n), low = { ink: 'var(--mute)' };
  if (cost.wait && !(ctx.rest && ctx.rest(n))) { pills.push({ wait: pause(cost.wait), calm }); if ('wait' in was) pills.push({ say: ago(was.wait, 'wait') }); } // else it stands on the road, where the work waits
  else if (was.wait && !cost.wait) pills.push({ say: pause(was.wait, true) });
  if (risk.review) pills.push({ t: REVIEW.human[0], o: { icon: REVIEW.human[1], ink: 'var(--lost)', strike: true } });
  if (pick(REVIEW, rv) && (!calm || rv === 'human')) pills.push({ t: REVIEW[rv][0], o: calm ? { icon: REVIEW[rv][1], ...low } : rv === 'human' ? { icon: REVIEW[rv][1], fill: 'var(--ink)', ink: 'var(--card)', line: 'var(--ink)' } : { icon: REVIEW[rv][1] } });
  if (a.api === 'none' && full) pills.push({ t: 'By hand, no API', o: low });
  if (a.mode === 'deterministic' && full) pills.push({ t: 'Fixed rules, no AI', o: low });
  // no tag is wider than its card, so somebody with a long name is called by the first part of it: "login of Noa" for "Noa, owner of the
  // bakery". A name without such a part stands there as words, in as many lines as it takes
  const login = risk.as || (opt.security && !opt.status && ctx.known[n.id].as), whose = login && (by[login] ? by[login].name : login), tag = login && [whose, whose.split(/\s*[,(]/)[0]].filter(Boolean).find(t => pillW(`login of ${kept(t)}`, z, 'key') <= Math.max(INNER + 8, room || 0));
  if (tag) pills.push({ t: `login of ${tag}`, o: { icon: 'key', ...(risk.as ? { ink: 'var(--lost)' } : low) } }); else if (login) small(`login of ${whose}`, { icon: 'key', ...(risk.as ? red : {}) }, 4);
  // pills share a row while they fit
  const size = q => (q.say ? width(q.say, 12 * z, 700) : pillW(q.wait || q.t, z, q.wait || q.o.icon)), group = list => { const out = []; for (const q of list) { const r = out[out.length - 1], w = size(q); if (r && r.w + 5 + w <= Math.max(INNER, room || 0)) { r.w += 5 + w; r.q.push(q); } else out.push({ w, q: [q], h: q.say ? 16.5 * z : 19 * z + 5 }); } return out; };
  const all = [...group(pills.filter(q => q.first)), ...rows, ...group(pills.filter(q => !q.first))];
  // x is their middle, or where they all begin or end. name: where the name ends, and the middle of its last line
  return { cut, name: last && [last.w, all.slice(0, all.indexOf(last) + 1).reduce((s, r) => s + r.h, 0) - 4.4 * z - last.size * .34], h: all.reduce((s, r) => s + r.h, 0) + (all.some(r => r.q && !r.q[0].first) ? 3 : 0), w: Math.max(0, ...all.map(r => r.w)), draw(k, x, y) {
    const from = r => (side === 'start' ? x : side === 'end' ? x - r.w : x - r.w / 2); let s = '', yy = y, low = 0;
    for (const r of all) {
      if (r.q) { if (!r.q[0].first && !low) { low = 1; yy += 4; } let l = from(r); for (const q of r.q) { const w = size(q), v = q.wait ? waits(k, q.wait, z) : q; s += q.say ? text(l, yy + (r.h < 18 * z ? 10.4 : 13.6) * z, q.say, n1(12 * z), blue) : pill(l + w / 2, n1(yy), v.t, { ...v.o, ...(q.calm ? { ink: 'var(--mute)' } : {}), z }); l += w + 5; } yy += r.h; continue; }
      if (r.kit) { yy += r.h; let l = from(r); for (const q of r.kit) { s += token(k, q, l + 10 * z, yy - 12.5 * z, 10 * z) + (q.t ? text(l + 25 * z, yy - 8.4 * z, q.t, n1(11.6 * z), { c: 'var(--mute)' }) : ''); l += q.w + (q.t ? 12 : 4) * z; } continue; }
      yy += r.h; const l = from(r), sign = r.mark || 0, t = side !== 'middle' ? text(side === 'end' ? x : l + sign, yy - 4.4 * z, r.t, n1(r.size), { ...r.o, a: side === 'end' ? 'end' : '' }) : text(x + sign / 2, yy - 4.4 * z, r.t, n1(r.size), { ...r.o, a: 'middle' });
      if (r.o.icon) s += glyph(r.o.icon, l + 6 * z, yy - 8.2 * z, 12.5 * z, r.o.strike || r.o.icon === 'key' ? r.o.c : 'var(--mute)');
      s += t;
    }
    return s;
  } };
}

// ---- plates on the floor ----
const plank = (x, y, w, h, r, more) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(r)}" ry="${n1(r * Q)}" ${more}/>`;
// Raised: a soft shadow, a side, a face. Its corners are quarter circles seen from the same angle as everything else.
function slab(k, x, y, w, h, o = {}) {
  const t = o.lip ?? LIP, r = o.r ?? 16;
  return k.cast(x, y + t, w, h, 12, o.shade ?? .2) + plank(x, y + (h > 40 ? h - 40 : 0), w, t + Math.min(h, 40), r, `fill="${o.side || k.linear([[0, 'var(--side)'], [1, 'var(--side2)']], 0, 0, 1, .2)}"`) +
    plank(x, y, w, h, r, `fill="${o.face || k.linear([[0, 'var(--card)'], [.5, 'var(--card)'], [1, 'var(--card2)']], 0, 0, .7, 1)}"${o.cls ? ` class="${o.cls}"` : ''}`) + plank(x + .4, y + .4, w - .8, h - .8, r - .4, `fill="none" stroke="${o.line || 'var(--edge)'}" stroke-opacity="${o.line ? 1 : .8}" stroke-width="${o.wide || .8}"`);
}

// A platform under several tiles, as an outline of bands [x0, y0, x1, y1] that lie on each other from top to bottom
function outline(bands, r = 20) {
  const p = [...bands.flatMap(b => [[b[2], b[1]], [b[2], b[3]]]), ...bands.slice().reverse().flatMap(b => [[b[0], b[3]], [b[0], b[1]]])].filter((q, i, l) => { const a = l[(i + l.length - 1) % l.length]; return Math.abs(a[0] - q[0]) + Math.abs(a[1] - q[1]) > .5; }).filter((q, i, l) => { const a = l[(i + l.length - 1) % l.length], z = l[(i + 1) % l.length]; return !((a[0] === q[0] && q[0] === z[0]) || (a[1] === q[1] && q[1] === z[1])); });
  return p.map((q, i) => {
    const a = p[(i + p.length - 1) % p.length], z = p[(i + 1) % p.length], L = Math.abs(q[0] - a[0]) + Math.abs(q[1] - a[1]), M = Math.abs(z[0] - q[0]) + Math.abs(z[1] - q[1]), f = Math.min(1, L / 2 / r, M / 2 / r), ry = r * f * Q, rx = r * f, to = (o, dx, dy) => [q[0] + Math.sign(o[0] - q[0]) * dx, q[1] + Math.sign(o[1] - q[1]) * dy];
    const s = to(a, rx, ry), e = to(z, rx, ry), turn = (q[0] - a[0]) * (z[1] - q[1]) - (q[1] - a[1]) * (z[0] - q[0]);
    return `${i ? 'L' : 'M'}${n1(s[0])},${n1(s[1])}A${n1(rx)},${n1(ry)} 0 0 ${turn > 0 ? 1 : 0} ${n1(e[0])},${n1(e[1])}`;
  }).join('') + 'Z';
}
// deep: how many others it stands on
function stage(k, bands, deep = 0) {
  const d = outline(bands), t = 6;
  return `<path d="${d}" fill="var(--shade)" fill-opacity=".05" transform="translate(7,${t + 9})"/><path d="${d}" fill="var(--shade)" fill-opacity=".07" transform="translate(3,${t + 4})"/><path d="${d}" fill="var(--stage-side)" transform="translate(0,${t})"/><path d="${d}" fill="var(--stage${deep % 2 ? 2 : ''})" stroke="var(--stage-line)" stroke-width="1.2"/>`;
}

// ---- small signs on a tile ----
// the number of a step, in the colour of whoever does it
const beadW = (no, z = 1) => Math.max(13 * z, measure(no, 14 * z, 800) / 2 + 6 * z);
function bead(x, y, no, c, z = 1) {
  const w = beadW(no, z), h = 13 * z, ink = c.startsWith('var(') ? 'var(--card)' : contrast(c, '#ffffff') > 2.9 ? '#ffffff' : '#16171d', r = (d, f) => `<rect x="${n1(x - w - d)}" y="${n1(y - h - d)}" width="${n1(2 * (w + d))}" height="${n1(2 * (h + d))}" rx="${n1(h + d)}" ${f}/>`;
  return `<g transform="translate(1,2.4)">${r(1.5, 'fill="var(--shade)" fill-opacity=".2"')}</g>` + r(2, 'fill="var(--card)"') + r(0, `fill="${c}"`) + text(x, y + 5 * z, no, n1(14 * z), { w: 800, c: ink, a: 'middle', is: 1 });
}
// where somebody works: in the cloud, on a machine in the house, at somebody else's
const PLACE = { cloud: ['cloud', 'cloud'], local: ['local', 'laptop'], vendor: ['theirs', 'building'], customer: ['theirs', 'user'] };
const placeOf = kind => pick(PLACE, kind) || PLACE.local;
const placeTag = (x, y, kind, z = 1) => { const [c, icon] = placeOf(kind), r = 11 * z; return `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="var(--${c})" stroke="var(--card)" stroke-width="1.6"/>${glyph(icon, x, y, 13 * z, `var(--${c}-ink)`)}`; };

// how the signs on the way stand on it: how far down their foot is, half width, up, down
const SIGN = { gate: [6, 35, 66, 12], done: [6, 28, 48, 9], dropped: [6, 27, 47, 9], aside: [6, 31, 43, 9], trigger: [4, 29, 58, 22] };
// Where the work stands on a tile while it is worked on: beside the piece, on the side that it came from. `wide` is half the piece; for
// work that comes from the left.
const desk = wide => [-Math.max(58, Math.min(66, wide + 16)), 12];
const PILE = [44, 4]; // where the pile of an outcome stands, seen from its sign
// What nobody hands the work to stands beside the way, without a tile: files, tools and knowledge that a step uses
const THINGS = ['store', 'knowledge', 'system', 'model', 'external', 'item', 'resource', 'queue', 'pool'];

// A veil over a piece that stays as it was while others change: it steps back, and still nothing shows through it
const veil = k => `url(#${k.keep('veil', i => `<filter id="${i}" color-interpolation-filters="sRGB"><feFlood flood-color="var(--card)" flood-opacity=".52"/><feComposite in2="SourceAlpha" operator="in" result="v"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="v"/></feMerge></filter>`)})`;

// Who or what stands at a place, p, what a change did to it, st, its colour, tint, and stand(kind, a, x, y, s), which draws its piece
function being(n, ctx) {
  const p = (n.kind === 'step' && n.a.by && ctx.by[n.a.by]) || n, who = ctx.crew && ctx.crew[n.id], m = face(p, who), st = ctx.status['n:' + n.id], gone = st === 'removed';
  const stand = (kind, a, x, y, s) => k => `<g class="ff-piece"${gone ? ' opacity=".38"' : ctx.opt.status && !st ? ` filter="${veil(k)}"` : ''} transform="translate(${n1(x)},${n1(y)})${s === 1 ? '' : ` scale(${n1(s * 100) / 100})`}">${piece(k, kind, m, a)}</g>`;
  return { p, st, gone, stand, tint: gone ? 'var(--removed)' : ctx.opt.status ? (st ? `var(--${st})` : 'var(--same)') : p.kind === 'step' ? 'var(--ink)' : hue(p, who) };
}
// Geometry and drawing of one actor, still at the origin. A port is where lines may touch it: they come in from outside along
// (dx, dy), a thin one goes `tuck` further so that no gap shows, and the way itself goes on by `deep`, below the tile or the sign.
// At a question one that arrives ends a little earlier (`short`), so that it does not stick out behind the one that goes on.
function actor(n, ctx) {
  const { p, st, gone, stand, tint } = being(n, ctx), z = ctx.z || 1, sides = (x, y = 0) => [{ x, y, dx: 1, dy: 0 }, { x: -x, y, dx: -1, dy: 0 }], at = ctx.place && ctx.place[n.id], drill = !!ctx.known[n.id].drill, no = ctx.at && ctx.at[n.id];
  if (ctx.heads && ctx.heads[n.id]) return head(n, ctx, { p, st, stand, tint });
  if (FREE.includes(n.kind)) {
    // seat: where the words of a gate stand, above it (0), below (2) or on one side; on which side of an end the pile of what ended here lies
    const seat = (ctx.lean && ctx.lean[n.id]) || 0, gate = n.kind === 'gate', lean = gate && seat === 2 ? 0 : seat, aside = gate && lean, w = words(n, ctx, aside ? { room: 116 * z, side: lean > 0 ? 'start' : 'end' } : {}), above = gate && !seat, [dy, half, high, low] = pick(SIGN, n.kind === 'end' ? n.a.status || 'done' : n.kind) || SIGN.done, a = n.kind === 'trigger' ? { ...n.a, sign: setsOff(n) } : { ...n.a, quiet: !!ctx.quiet && ctx.quiet(n.id) };
    const ty = above ? -high - 7 - w.h : aside ? -high + 6 - w.h : low + 8, tx = aside ? lean * 24 : 0, x0 = aside ? Math.min(tx, tx + lean * w.w) : -w.w / 2, hit = [[-half, -high, half, low], [x0 - 3, ty, x0 + w.w + 3, ty + w.h + 2]];
    // everything that ended here lies beside the sign, out of the way of the lines
    const sheets = n.kind === 'end' && ctx.sheets ? ctx.sheets(n) : 0, on = lean || 1, px = on * PILE[0], ends = [-half, half]; if (sheets) { ends[on > 0 ? 1 : 0] = px + on * 12; hit[0][0] = ends[0]; hit[0][2] = ends[1]; }
    const ports = [{ x: ends[1] - 1, y: 0, dx: 1, dy: 0, tuck: 14, deep: ends[1] - 1, cost: sheets && on > 0 ? 120 : 0 }, { x: ends[0] + 1, y: 0, dx: -1, dy: 0, tuck: 14, deep: -1 - ends[0], cost: sheets && on < 0 ? 120 : 0 },
      { x: 0, y: above ? ty - 2 : -high - 1, dx: 0, dy: -1, in: above ? 60 : 4, out: above ? 150 : 18, deep: above ? 2 - ty : high + 1 },
      gate && seat !== 2 ? { x: 0, y: low, dx: 0, dy: 1, in: 12, tuck: 8, deep: low } : { x: 0, y: ty + w.h + 9, dx: 0, dy: 1, cost: 200 }].map(q => (gate ? { ...q, short: q.dx ? 6 : 4 } : q));
    const draw = stand(p.kind, a, 0, dy, 1);
    return { cut: w.cut, l: 2 - Math.min(ends[0], x0), r: 2 + Math.max(ends[1], x0 + w.w), t: Math.max(high, -ty), b: Math.max(low, ty + w.h), hit, ports, centre: [0, 0], half, piece: [-half, -high, half, low], text: hit[1], card: null, st, tint, mid: [0, 0], top: sheets ? [px, PILE[1] - sheets * FLAT] : null,
      tile: () => '', draw: k => (sheets ? `<g transform="translate(${px},${PILE[1]})">${pile(k, sheets, n.a.status)}</g>` : '') + draw(k) + w.draw(k, tx, ty) };
  }
  const copies = AI.includes(p.kind) ? together(n.a) : 1, [pw, ph, pd, s0] = reach(p, copies), draw = stand(p.kind, { ...p.a, copies }, 0, 0, 1);
  if (ctx.beside && ctx.beside(n)) {
    const s = s0 * .84, foot = 16, w = words(n, ctx, { room: 140 * Math.sqrt(z), big: 13.5 }), wide = pw * s, rise = foot - ph * s, low = foot + pd * s, ty = low + 5, half = Math.max(wide, w.w / 2) + 2, tags = (at ? 1 : 0) + (drill ? 1 : 0), body = stand(p.kind, { ...p.a, copies }, 0, foot, s);
    return { cut: w.cut, l: half, r: half, t: -rise, b: ty + w.h, mid: [0, n1((rise + low) / 2)], desk: [-wide - 16, 10], hit: [[-wide - 2, rise, wide + 2, low], [-w.w / 2 - 3, ty, w.w / 2 + 3, ty + w.h + 2]], centre: [0, 0], half: wide, piece: [-wide, rise, wide, low], text: [-w.w / 2 - 2, ty, w.w / 2 + 2, ty + w.h], card: null, st, tint,
      ports: [...sides(wide + 1).map(q => ({ ...q, tuck: 8 })), { x: 0, y: rise - 2, dx: 0, dy: -1, in: 2, tuck: 6 }, { x: 0, y: ty + w.h + 2, dx: 0, dy: 1, cost: 40 }], corner: tags ? [wide + 6, rise + 8] : null,
      tile: () => '', draw: k => body(k) + w.draw(k, 0, ty) + (at ? placeTag(wide + 6, rise + 8, at.kind, z) : '') };
  }
  const s = s0, w = words(n, ctx), foot = FEET - pd * s, rise = foot - ph * s, ty = FEET + 5, b = Math.max(ty + w.h + 10, ((ctx.tall && ctx.tall[n.id]) || 0) - LIP), h = TOP + b, wide = pw * s; // as high as its neighbours
  const tall = Math.min(rise, -TOP), base = b + LIP + (drill ? 6 : 0), body = stand(p.kind, { ...p.a, copies }, 0, foot, s);
  const flanks = [0, 24, -24, 48, 72].filter(y => y > -TOP + 14 && y < b - 12), feet = [0, 60, -60, 24, -24];
  // the road goes in at one side and out at the other, past the feet of whoever stands there; other places cost it extra (road)
  const ports = [...flanks.flatMap(y => [{ x: HALF, y, dx: 1, dy: 0, cost: Math.abs(y) * .6, road: y ? 260 : 0, deep: 24 }, { x: -HALF, y, dx: -1, dy: 0, cost: Math.abs(y) * .6, road: y ? 260 : 0, deep: 24 }]),
    ...feet.map(x => ({ x, y: base, dx: 0, dy: 1, cost: Math.abs(x) * .4, in: 12, road: 150, tuck: 14, deep: 30 })),
    { x: 0, y: tall - 3, dx: 0, dy: -1, in: 4, out: 30, road: 130, tuck: -TOP + 10 - tall, deep: -TOP + 24 - tall }, ...(wide < 47 ? [60, -60].map(x => ({ x, y: -TOP, dx: 0, dy: -1, cost: x > 0 ? 22 : 34, tuck: 8, deep: 20 })) : [])];
  const mark = no ? beadW(no, z) : 0;
  return { cut: w.cut, l: HALF + (no ? Math.max(0, mark - 12) : 0), r: HALF, t: Math.max(-tall, no ? TOP + 8 * z : 0), b: base, desk: desk(wide), mid: [0, n1((rise + FEET) / 2)], hit: [[-HALF, -TOP, HALF, base], ...(tall < -TOP ? [[-wide, tall, wide, -TOP]] : [])], ports, centre: [0, 8], half: HALF, piece: [-wide, rise, wide, FEET], text: [-HALF + 6, ty, HALF - 6, b], card: [-HALF, -TOP, HALF, b + LIP], st, tint,
    tile(k, beat, strip = '') {
      const green = st === 'added' ? 'var(--added)' : '';
      if (gone) return plank(-HALF + .5, -TOP + .5, 2 * HALF - 1, h - 1, 15.5, 'fill="var(--card)" fill-opacity=".45" stroke="var(--removed)" stroke-width="1.2" stroke-dasharray="6 5"');
      // a map inside shows as a second tile underneath
      const under = drill ? slab(k, -HALF + 7, -TOP + 14, 2 * HALF - 14, h - 8, { lip: 6, shade: .16 }) : '';
      return under + slab(k, -HALF, -TOP, 2 * HALF, h, { side: green, line: green, wide: green ? 1.8 : 0 }) + strip + (beat ? glow(beat, plank(-HALF - 2, -TOP - 2, 2 * HALF + 4, h + LIP + 3, 18, `fill="${tint}" fill-opacity=".07" stroke="${tint}" stroke-width="2"`)) : '');
    },
    // the number stands where the work comes in, so in a row that runs back it is on the right
    draw: (k, side = 1) => body(k) + w.draw(k, 0, ty) + (no ? bead(side * (9 - HALF), -TOP + 8, no, tint, z) : '') };
}
// Only the figure of a node, without tile and words, for a page that shows who is who: its extent around the foot, and the drawing.
// who: its entry in crew()
function figure(n, who) {
  const m = face(n, who), sign = FREE.includes(n.kind), a = n.kind === 'trigger' ? { ...n.a, sign: n.a.sign || setsOff(n) } : n.a, copies = AI.includes(n.kind) ? together(n.a) : 1, [dy, half, high, low] = sign ? pick(SIGN, n.kind === 'end' ? n.a.status || 'done' : n.kind) || SIGN.done : [0, ...reach(n, copies)];
  return { box: [-half, -high, half, low], draw: k => `<g transform="translate(0,${dy})">${piece(k, n.kind, m, { ...a, copies })}</g>` };
}
// A conductor stands at the head of its stage, larger than those it conducts and above its edge, with its words beside it
const HEAD = { x: 54, y: 14, words: 52, up: 30 }; // where it stands, seen from the left end and the lower edge of the head; how far it reaches over the edge
function head(n, ctx, { p, st, stand, tint }) {
  // on a phone its words end where the cards below it end
  const span = (ctx.span || {})[n.id], more = ctx.known[n.id].drill ? 26 : 0, w = words(n, ctx, { room: (span ? Math.min(300, span - HEAD.words - 4) : 300) - more, big: 16, side: 'start', lead: 1 }), [pw, ph, pd, s0] = reach(p, 1), s = s0 * 1.08, h = Math.max(ph * s + HEAD.y - HEAD.up, w.h + 26), high = HEAD.y - h + (h - w.h) / 2 + 1, wide = HEAD.x + HEAD.words + Math.max(w.w, more && w.name[0] + more) + 16, top = HEAD.y - h, x1 = wide - HEAD.x, body = stand(p.kind, p.a, 0, 0, s);
  return { cut: w.cut, l: HEAD.x, r: x1, t: -top, b: HEAD.y, head: { w: wide, h, x: HEAD.x, y: HEAD.y, up: Math.max(0, ph * s + HEAD.y - h) }, mid: [0, n1(-ph * s / 2)], hit: [[-HEAD.x, top, x1, HEAD.y], [-pw * s, -ph * s, pw * s, top]], centre: [0, 0], half: HEAD.x, piece: [-pw * s, -ph * s, pw * s, pd * s], text: [HEAD.words - 2, top + 8, x1, HEAD.y], card: null, st, tint, sign: [HEAD.words + w.name[0] + 19, high + w.name[1]],
    ports: [{ x: 0, y: -ph * s - 1, dx: 0, dy: -1, tuck: 4 }, { x: 60, y: top - 1, dx: 0, dy: -1, tuck: 4 }, { x: 120, y: top - 1, dx: 0, dy: -1, tuck: 4 }, { x: -HEAD.x, y: -24, dx: -1, dy: 0, tuck: 8 }, { x: x1, y: -24, dx: 1, dy: 0, tuck: 8, cost: 20 }],
    tile: () => '', draw: k => body(k) + w.draw(k, HEAD.words, high) };
}
// lights up while a parcel is worked on
const glow = (beat, shape) => `<g class="anim" opacity="0"><animate attributeName="opacity" repeatCount="indefinite" ${beat}/>${shape}</g>`;
const badge = (x, y, st, r = 11) => `<g transform="translate(${n1(x)},${n1(y)}) scale(${+(r / 11).toFixed(3)})"><circle r="11" fill="var(--${st === 'risk' ? 'lost' : st})" stroke="var(--card)" stroke-width="2"/><path d="${STATUS[st][1]}" fill="none" stroke="var(--card)" stroke-width="2.6" stroke-linecap="round"/></g>`;
// opens the map inside
const plus = (x, y) => `<g class="ff-plus" transform="translate(${n1(x)},${n1(y)})"><circle r="11" fill="var(--drill)" stroke="var(--card)" stroke-width="2"/>${glyph('search', .3, .3, 11.5, 'var(--card)', 2.6)}</g>`;
module.exports = { FREE, SIGN, PILE, FEET, LIP, actor, being, reach, together, glow, figure, words, gear, token, takes, days, pause, ago, effort, price, emblem, face, crew, hue, slab, stage, bead, beadW, placeTag, placeOf, THINGS, plank, pill, pillW, glyph, hatch, badge, plus, show, pick, KIND, ENDNAME, REVIEW, STATUS, MARKED, PEOPLE, checked, risky, unbound, often, span };
