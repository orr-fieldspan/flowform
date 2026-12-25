// Flowform renderer: a parsed map -> SVG. Everything stands on one floor. The work goes along a road from the start to an end; whoever
// does something to it stands there on a numbered tile, and between two of them the work itself stands on the road, as what it is by
// then. All else is small and thin: what they read, whom they ask, what is sent back. What surrounds the picture is in page.js, what
// is on it in nodes.js and lines.js, and the way of the work in path.js.
const { parse, plain, byId, linkKey, facts, DATA } = require('./parse.js'), { run, against, fmt, mins, guess, pct, many } = require('./time.js'), { path, roads, each, takes: goes, conductors } = require('./path.js');
const { layout: place, drawn, turns, U, RIM, BEND } = require('./layout.js'), { outline } = require('./outline.js'), { hosts, panel, DOES } = require('./panel.js'), { routeAll, commons, placeTags, finish } = require('./route.js');
const { studio, n1, mix } = require('./solid.js'), { look, dress, track, road, streak, strip, crossings, broad, LIFT, LIE, gaps, redone, linkText, stack, put } = require('./lines.js'), { cards, PITCH } = require('./pieces.js');
const { header, gist, legend, describe, ST } = require('./page.js'), { timeBlock } = require('./rows.js'), { cast } = require('./cast.js'), { diff } = require('./diff.js'), { play, signal, drop } = require('./motion.js');
const { roomy } = require('./room.js'), { text, width, measure, wrap, esc } = require('./type.js'), { speak, spoken, tongue, rtl, back } = require('./tongue.js'), { FREE, actor, crew, hue, slab, stage, bead, beadW, plus, pill, pillW, takes, days, pause, show, THINGS, MARKED } = require('./nodes.js'), { IC } = require('./icons.js'), { JOBS } = require('./hats.js'), brands = require('./brands.js'), theme = require('./theme.js');

// The typeface, and what moves by itself: on paper and for readers who asked their system for less motion it stands still.
// Work that waits stands in a row in a still picture, and comes and goes in one that moves.
const STYLE = '.ff text{font-family:"Hanken Grotesk",ui-sans-serif,system-ui,-apple-system,"Segoe UI","Liberation Sans",Arial,sans-serif;unicode-bidi:plaintext}';
const moving = at => `@keyframes ff-float{to{transform:translateY(-3px)}}@keyframes ff-blink{0%,95%,100%{transform:scaleY(1)}97.5%{transform:scaleY(.08)}}${at} .ff-float{animation:ff-float 1.7s ease-in-out infinite alternate}${at} .ff-eye{animation:ff-blink 4.3s infinite;transform-box:fill-box;transform-origin:center}${at} .still{display:none}@media print,(prefers-reduced-motion:reduce){${at} .anim{display:none}${at} .still{display:inline}${at} .ff-float,${at} .ff-eye{animation:none}}`;
// the same map always gets the same ids, and two pictures on one page get different ones
const hash = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (4294967296 * (2097151 & (b ^ (a >>> 15))) + ((a ^ (b >>> 13)) >>> 0)).toString(36); };

const context = (g, opt) => {
  const by = byId(g.nodes), rows = opt.ribbons || [], S = opt.status || {}, R = opt.run || (rows.length && rows[rows.length - 1].R) || run(g, opt.children || {}), all = many(g.unit || 'run');
  // A picture of a change shows the new way. Stretches that only the old one had are drawn too, as something that is gone
  const only = not => { const stays = id => by[id] && S['n:' + id] !== not; return { ...g, nodes: g.nodes.filter(n => stays(n.id)), links: g.links.filter(l => S['l:' + linkKey(l)] !== not && stays(l.from) && stays(l.to)) }; }, later = opt.status ? only('removed') : g, known = Object.assign(facts(g), later === g ? {} : facts(later)), now = path(later, R, opt.led), old = opt.status ? path(only('added'), opt.earlier || (rows.length > 1 ? rows[0].R : R), opt.led && opt.led.was) : null, same = (s, w) => w.segments.some(o => o.from === s.from && o.to === s.to);
  // an old way whose place a new one took by way of new steps only is not worth a line of its own
  const fresh = id => S['n:' + id] === 'added', swapped = s => { const seen = new Set(), go = id => now.segments.some(o => o.from === id && (o.to === s.to ? id !== s.from : fresh(o.to) && !seen.has(o.to) && seen.add(o.to) && go(o.to))); return go(s.from); }, lost = old ? old.segments.filter(s => !same(s, now) && !(now.stages.some(q => q.id === s.from) && s.keys.every(k => S['l:' + k] !== 'removed'))) : []; // a conductor that no longer begins the work itself still has them do it
  // One whose place another way out took, of the same step or with the same answer, is told beside that one: { key: the old one }
  const out = (w, id) => w.segments.filter(s => s.from === id), answer = s => ((s.first || s.l).label || '').trim().toLowerCase(), stays = id => by[id] && S['n:' + id] !== 'removed', moved = byId();
  for (const s of lost) if (!swapped(s) && stays(s.from) && stays(s.to)) { const all = out(now, s.from).filter(o => !same(o, old)), one = by[s.from].kind === 'gate' ? all.find(o => answer(o) && answer(o) === answer(s)) : out(now, s.from).length === 1 && out(old, s.from).length === 1 && all[0]; if (one) moved[one.key] = s; }
  const told = [...lost.filter(swapped), ...Object.values(moved)], way = { ...now, ...opt.numbers, told: [...now.told, ...(old ? old.told.filter(l => S['n:' + l.to] === 'removed') : [])], gone: roads(lost.filter(s => !told.includes(s))), swapped: told.flatMap(s => s.keys), moved, fresh: s => !!old && !same(s, old) }, onway = new Set([...way.segments, ...way.gone].flatMap(s => [s.from, s.to, s.l.a.via])), heads = byId(way.stages);
  // how often each end is reached, and where work waits and for how long; a picture of what changes leaves this and the piles out
  const ends = byId(), rest = byId();
  for (const p of R.paths) if (p.end) { const e = (ends[p.end.id] ??= { s: 0, known: true }); e.s += p.share || 0; if (p.share == null) e.known = false; }
  for (const p of R.paths) for (const x of p.items) if (x.wait && !(x.link && DATA.includes(x.link.type))) for (const at of [x.to, x.key || `:${x.to}`]) rest[at] = Math.max(rest[at] || 0, x.wait / x.turns);
  // A time that the map has on an arrow belongs to whoever works at its one end, or to the wait at the other. It stands there, unless
  // they have several of them
  const time = byId(), said = {}, tell = (id, what, l) => { (time[id] ??= {})[what] = { ...l.a, ...by[id].a }; (said[linkKey(l)] ??= {})[what === 'act' ? 'work' : 'wait'] = true; };
  for (const id in way.at) {
    const own = g.links.filter(l => l.a.ct && l.type !== 'rework' && (l.type === 'runs' ? l.to : l.from) === id), into = way.segments.filter(s => s.to === id);
    if (!by[id].a.ct && own.length === 1) tell(id, 'act', own[0]); if (!by[id].a.wait && into.length === 1 && into[0].l.a.wait) tell(id, 'due', into[0].l);
  }
  // How long work waits at the end of a stretch of the way, in minutes and in words: { long, own, say }. Where several ways lead to a
  // step, what one of their arrows says holds for that way alone
  const hold = s => {
    const key = linkKey(s.l), own = !s.twins && !!s.l.a.wait && !(said[key] && said[key].wait), into = by[s.to], step = takes(into, { opt, known, time }).wait, long = opt.status || s.back ? 0 : Math.max(s.twins ? 0 : s.via.reduce((t, l) => t + (rest[linkKey(l)] || 0), 0), rest[`:${s.to}`] || 0);
    return { long, own, say: !own ? step || fmt(long) : step ? `${fmt(long)}${guess(s.l.a.wait) || guess(into.a.wait) ? ' est.' : ''}` : days(show(s.l.a.wait)) };
  };
  // Of several good ends, the one that the whole thing is for: where the money comes in, or else where the main way leads
  const goods = g.nodes.filter(n => n.kind === 'end' && (n.a.status || 'done') === 'done'), paid = goods.filter(n => n.a.income), aims = paid.length ? paid : [goods.find(n => R.main.end && R.main.end.id === n.id) || goods[0]], quiet = id => goods.some(n => n.id === id) && !aims.some(n => n.id === id);
  const team = crew(g, conductors(g)); if (opt.status) for (const id in team) if (team[id].hat) team[id] = { ...team[id], hat: { ...team[id].hat, c: MARKED[S['n:' + id]] || MARKED.same } }; // colour says what is new here, and not who is who
  // what is done again at one step, which no road can show: { step: [[words, their look]] }
  const redo = byId(), became = { added: ['new: ', { c: 'var(--added)', w: 700 }], removed: ['', { c: 'var(--removed)', strike: true }], changed: ['', { c: 'var(--changed)', w: 700 }] };
  for (const l of g.links) if (l.type === 'rework' && l.from === l.to) { const [k, what] = ['l:', 'w:'].map(q => S[q + linkKey(l)]), [lead, look] = became[k] || ['', {}]; (redo[l.from] ??= []).push([`${lead}${redone(l)}${what ? `, ${what}` : ''}`, look]); }
  const doer = n => (n.kind === 'step' && by[n.a.by]) || n, link = Object.fromEntries(g.links.map(l => [linkKey(l), l]));
  // the colour of a stop: of whoever does it; in a picture of a change green for what is new
  const tint = o => { const l = o.key && link[o.key], n = by[o.id || (l.type === 'runs' ? l.to : l.from)], p = doer(n); return opt.status ? MARKED[S['n:' + n.id] || (o.key && S['l:' + o.key])] || MARKED.same : p.kind === 'step' ? '#4a5062' : hue(p, team[n.id]); };
  const places = new Set(drawn(g).filter(n => known[n.id].on || ['agent', 'supervisor', 'system', 'model', 'store'].includes(doer(n).kind)).map(n => g.zones.find(q => q.id === known[n.id].on)));
  // What is drawn has one road for each pair of places. In a picture of a change it also says which of the answers on it is gone. What is
  // sent back is told on the cards of a phone, one by one
  const off = old ? old.segments.filter(s => s.keys.every(k => S['l:' + k] === 'removed') && same(s, now)).map(s => ({ ...s, lost: true })) : [];
  way.roads = roads([...way.segments, ...off], way.flow); way.returns = opt.portrait ? way.backs : roads(way.backs, keys => Math.min(1, way.backs.reduce((t, s) => t + (keys.includes(s.key) ? s.flow : 0), 0)));
  // the lines on the work: the last one is what has just been done, so it is the brightest
  const lines = s => s.done.map((o, i, all) => (opt.status || i === all.length - 1 ? tint(o) : mix(tint(o), '#ffffff', .42)));
  // where the work goes to several at the same time, and where the next one needs the work of all of them: [{ fork, keys, say }].
  // A conductor has them do it one after the other
  const nth = id => parseInt(way.at[id], 10) || 0, all_ = n => (n === 2 ? 'both' : `all ${n}`), most = l => R.paths.map(p => l.filter(s => way.along(p).some(([, o]) => goes(s, o.key)))).reduce((a, b) => (b.length > a.length ? b : a), []), apart = g.nodes.flatMap(({ id, kind }) => {
    if (kind === 'gate') return []; const out = most(way.roads.filter(s => s.from === id && nth(s.to) > nth(id))).filter((s, i, all) => !all.slice(0, i).some(o => way.inTurn(s, o))), met = most(way.roads.filter(s => s.to === id && nth(s.from) && nth(s.from) < nth(id)));
    return [out.length > 1 && { id, fork: true, nos: out.map(s => way.at[s.to]), keys: out.map(s => s.key), say: `${all_(out.length)} at the same time` }, met.length > 1 && { id, nos: met.map(s => way.at[s.from]), keys: met.map(s => s.key), say: `waits for ${all_(met.length)}` }].filter(Boolean);
  });
  const was = opt.status && opt.before && plain(opt.before);
  return { before: was && { by: byId(was.nodes), f: facts(was) }, g, by, opt, R, way, old, lines, apart, hold, quiet, at: way.at, on: way.on, heads, known, crew: team, unit: g.unit, time, redo, said, tint, stops: Math.max(1, ...way.along(R.main).map(([, s]) => s.done.length)), place: places.size > 1 ? byId(g.nodes, n => g.zones.find(q => q.id === known[n.id].on)) : byId(), beside: n => THINGS.includes(n.kind) && !onway.has(n.id) && !way.at[n.id],
    rest: n => { const into = opt.status ? [] : way.segments.filter(s => s.to === n.id && by[s.from]); return into.length ? Math.max(rest[n.id] || 0, ...into.map(s => hold(s).long)) : 0; }, sheets: n => (!opt.status && R.paths.length > 1 && ends[n.id] && ends[n.id].known ? Math.max(1, Math.round(24 * ends[n.id].s)) : 0), z: opt.portrait ? 1.3 : 1, status: S, share: n => (n.kind === 'end' && R.paths.length > 1 && ends[n.id] && ends[n.id].known ? `${pct(ends[n.id].s, R.digits)} of ${all}` : '') };
};
// Where the words of a gate stand: below it like those of every sign (2), above it when a way goes down from there (0), and beside it
// when others go up as well, on the side away from where most of the work goes next (1 or -1). What ended at an end lies on the other
// side of it than the road. pos: { id: [x, y] }; turn: where the road turns round; leans: what is known better already
function leaning(g, way, pos, by, turn, leans) {
  const out = byId(), side = (id, end) => { const s = way.roads.filter(s => s[end === 'to' ? 'from' : 'to'] === id && pos[s[end]] && Math.abs(pos[s[end]][1] - pos[id][1]) < .5).sort((a, b) => b.flow - a.flow)[0]; return s ? Math.sign(pos[s[end]][0] - pos[id][0]) : 0; };
  const off = (id, d) => [...way.roads.filter(s => !turn[s.key]), ...(way.gone || [])].some(s => (s.from === id || s.to === id) && pos[s.from] && pos[s.to] && (pos[s.from === id ? s.to : s.from][1] - pos[id][1]) * d > .5);
  for (const id in pos) if (by[id].kind === 'gate') out[id] = !off(id, 1) ? 2 : !off(id, -1) && !g.links.some(l => l.type === 'rework' && l.from === id && pos[l.to]) ? 0 : -side(id, 'to') || 1;
    else if (by[id].kind === 'end') out[id] = side(id, 'from') > 0 ? -1 : 1;
  return Object.assign(out, leans);
}
// What stands on a stretch of the road: the work as it is by then, and its name. Behind a gate it is the answer and then the work,
// because there nothing has been done to it. Where the work waits before a step it stands in a row, the longer the more, and a sign
// over the row says how long.
const BRIEF = [96, 80, 66], SIZE = z => (z > 1 ? 1.5 : 1.36), line = m => (!m ? 1 : m <= 60 ? 2 : m <= 1440 ? 4 : 6);
const called = (id, { at, by }) => (at[id] ? `step ${at[id]}` : by[id].name);
function onRoad(s, ctx) {
  // what comes in has its name from here where the map gives it none, so that name is no news
  const { by, z, status: S, said, on, lines, stops, way, unit, tint } = ctx, gate = by[s.from].kind === 'gate', w = broad(s.flow), size = SIZE(z) * (s.back ? .82 : 1), due = ctx.hold(s), n = !due.own && way.roads.some(o => o.to === s.to && o.flow > s.flow) ? 1 : Math.min(ctx.few && ctx.few(s) ? 2 : 9, line(due.long)), long = n > 1 ? pause(due.say) : '';
  const narrow = ctx.across ? ctx.across(s.from, s.to) : 0, told = ctx.wide && (s.back || ((ctx.wide[s.from] || {}).on || []).includes(s.key)), nos = s.keys.filter(k => on[k]), no = !s.twins || nos.length < 2 ? on[nos[0]] || '' : told ? nos.map(k => on[k]).join(', ') : '';
  const work = { size, rise: 38 * (SIZE(z) - size), n, fills: lines(s), all: stops, half: [w * LIE / 2 + LIFT, w / 2], no, late: n > 1, sign: long && [long, pillW(long, z * 1.16, 'clock'), 26 * z], right: !!ctx.wide }, none = { t: [], w: 0, h: 0 };
  // on a phone there is room beside the road, and a card says itself what leaves it at its left
  const slim = s.keys.some(k => (ctx.brief || {})[k]), room = ctx.wide ? Math.min(slim ? BRIEF[0] : 999, narrow || (ctx.wide[s.to] ? Math.min(250, ctx.wide[s.to].r - 60) : 180)) : slim ? BRIEF[1] : undefined;
  const no_ = key => key && [on[key], ctx.opt.status ? 'var(--ink)' : tint({ key })], says = q => {
    const l = gate && q.first ? { ...q.first, a: { ...q.first.a, wait: q.l.a.wait } } : q.l, named = gate || q.back || !!q.name, one = s.twins && q.keys.map(k => S['l:' + k]).find(Boolean); // one of several arrows on this road says itself what became of it
    return linkText(l, z, { room, st: q.lost ? 'removed' : named ? q.keys.map(k => S['l:' + k]).find(v => v === 'added') : undefined, what: q.keys.map(k => S['w:' + k]).filter(Boolean).join(', '), old: S['p:' + q.keys.find(k => S['w:' + k])], risk: q.keys.map(k => S['r:' + k]).find(Boolean), calm: ctx.opt.status && !one && (q.back ? !S['l:' + q.key] : !named || !way.fresh(q)), was: way.moved[q.key] && called(way.moved[q.key].to, ctx), way: q.back && !gate ? null : { card: !gate, name: q.name || (by[q.from].kind === 'trigger' ? `one ${unit || 'run'}` : '') }, said: { ...said[linkKey(l)], ...said[linkKey(q.l)], ...(due.own && n > 1 && q === s ? { wait: true } : {}) }, no: nos.length > 1 && no_(q.keys.find(k => on[k])) });
  }, t = told ? { head: none, meta: none } : s.twins ? stack(s.twins.map(q => [q.key, says(q)]), z) : says(s);
  // how much room a card or a row of them takes, across the page and along it
  const wide = [29 * size, 38 * size], card = Object.assign(no ? [wide[0] + 26 * z, wide[1] + 8 * z] : wide, { row: [(n - 1) * PITCH[0] * size, (n - 1) * PITCH[1] * size] });
  if (gate && !(ctx.wide && (s.back || ctx.wide[s.to]))) return [{ ...t, ...work, n: 0, card: null, sign: null, early: true, late: false }, { head: none, meta: none, ...work, card, spare: n < 2 }];
  // on a long road the answer stands near its question, and what waits right before the next step
  if (gate && (narrow || (ctx.round && ctx.round(s.from, s.to)))) return [{ ...t, ...work, n: 1, card: Object.assign([...card], { row: [0, 0] }), sign: null, early: true, late: false }, ...(n > 1 ? [{ head: none, meta: none, ...work, card }] : [])];
  return [{ ...t, ...work, card }];
}
// On a phone one stands under the other, and every card is as wide as the screen. maps: [{ id, on: [ids], staff: [ids] }], the maps that
// are opened in place, the outer ones first, and whom the owner of the map conducts. Where the sheet of each lies is in rects, as
// { id: { x0, y0, x1, y1, sign } }, sign: where its name begins; and so are the stages, under the id of the conductor
const stageOf = id => `stage ${id}`;
// Before and after are drawn on the places of what changes, and have more to say about what stays: everybody gets the room that they
// need in any of the three
const drawings = ctx => [ctx, ...(ctx.opt.versions || []).map(({ g, ...own }) => context(plain(g), { ...ctx.opt, status: undefined, versions: undefined, ...own }))];
// What a conductor has to do with the road is told on the cards of a phone: what somebody hands to it, and whom it has do something,
// unless the road begins there
const offroad = (c, leads) => { const { way, heads } = c, ends = s => heads[s.to] || (heads[s.from] && !leads[s.from]); way.roads = way.roads.filter(s => !ends(s)); way.gone = way.gone.filter(s => !heads[s.to] && !heads[s.from]); };
const most = (list, f) => list.map(f).reduce((a, b) => Object.fromEntries(Object.entries({ ...b, ...a }).map(([k, v]) => [k, typeof b[k] === 'number' && typeof a[k] === 'number' ? Math.max(a[k], b[k]) : v])));
function column(g, all, maps = []) {
  const [ctx] = all, { way, by, R } = ctx, sign = id => FREE.includes(by[id].kind);
  // A conductor that begins the work itself stands on the road, before whom it has do something first, as long as nobody hands the work
  // in there in any of these versions: { id: the road }
  const leads = byId(way.stages.filter(({ on }) => all.every(c => !c.way.roads.some(s => !c.heads[s.from] && on.includes(s.to) && !on.includes(s.from)))).flatMap(({ id }) => all.map(c => c.way.roads.filter(s => s.from === id)).filter(r => r.length === 1).slice(0, 1).map(([s]) => ({ id, s }))), q => q.s);
  for (const c of all) { offroad(c, leads); Object.assign(c, hosts(c.g, c), { wide: byId(), lean: byId(), seen: new Set() }); }
  const { seats, more } = ctx, here = new Set(seats), both = s => here.has(s.from) && here.has(s.to) && s.from !== s.to;
  const sizes = byId(), size = (id, wides = []) => sizes[id] ??= most(all.filter(c => c.by[id]), c => { const w = wides[all.indexOf(c)]; if (w) { if (!c.wide[id]) Object.assign(c.wide, w); return panel(c.by[id], c); } c.lean[id] = 1; return panel(c.by[id], c.heads[id] ? { ...c, seen: new Set() } : c); });
  const room = (s, across) => most(all.flatMap(c => { const o = c.way.roads.includes(s) ? s : c.way.roads.find(o => o.from === s.from && o.to === s.to); return o ? [[o, c]] : []; }), ([s, c]) => { c.across = () => across; const tags = onRoad(s, c), high = t => Math.max(t.head.h + t.meta.h, t.card ? t.card[1] + t.card.row[1] + (t.sign ? t.sign[2] : 0) + (across && t.meta.w > across ? t.meta.h + 6 : 0) : 0); return { h: tags.reduce((v, t) => v + high(t) + 10, 28), first: tags.length > 1 ? high(tags[0]) + 40 : 60, last: tags.length > 1 ? high(tags[1]) + 24 : 0 }; });
  // what lies under them, the outer ones first: a stage has the whole map of whoever stands on it, and a map everything inside
  const whole = on => [...new Set(on.flatMap(id => [id, ...maps.filter(m => m.on.includes(id) && !on.every(i => m.on.includes(i))).flatMap(m => m.on)]))], stage = q => ({ ...q, stage: true, top: RIM, bottom: RIM });
  const plates = [...maps.map(({ id, on }) => ({ id, on, top: 46, bottom: 26, over: 24 })), ...maps.filter(m => m.staff.length).map(m => stage({ id: stageOf(m.id), on: [...m.on, ...m.staff] })), ...way.stages.filter(q => !maps.some(m => m.id === q.id)).map(({ id, on }) => stage({ id, on: whole(on), road: leads[id], head: room => { for (const c of all) (c.span ??= byId())[id] = room; return size(id); } }))].sort((a, b) => b.on.length - a.on.length || !!b.stage - !!a.stage);
  // how far each one reaches beyond the cards on it, and so how much room there has to be beside them
  const pad = p => Math.max(p.stage ? RIM : 9, ...plates.slice(plates.indexOf(p) + 1).filter(q => q.on.every(id => p.on.includes(id))).map(q => pad(q) + (p.stage ? 12 : 5)));
  const known = (s, c) => { const tags = c && onRoad(s, c), [t] = tags || []; return { from: s.from, to: s.to, flow: s.flow || 0, key: s.key, ...(c ? { s, word: Math.max(...tags.map(t => t.word || 0)), look: tags.length > 1 || t.n > 1 || t.no || t.sign ? '' : JSON.stringify([t.head.t, t.meta.t, t.fills]) } : {}) }; };
  const stays = id => ctx.status['n:' + id] !== 'removed', drawn_ = [...way.roads, ...way.gone].filter(both), stand = longer => outline({ longer, ids: seats, more, backs: way.backs.filter(both), first: way.along(R.main).map(([, s]) => s.from).find(id => here.has(id)) || seats[0], ends: id => by[id].kind === 'end' && !drawn_.some(s => s.from === id), card: id => !sign(id), asks: id => by[id].kind === 'gate', aim: id => !!R.main.end && R.main.end.id === id, size, room,
    ways: drawn_.map(s => ({ ...known(s, !way.gone.includes(s) && ctx), lost: way.gone.includes(s) && stays(s.from) && stays(s.to) })), plates, edge: Math.max(20, ...plates.map(p => pad(p) + 4)),
    versions: all.slice(1).map(c => ({ ways: c.way.roads.filter(both).map(s => known(s, c)), backs: c.way.backs.filter(both), has: id => !!c.by[id] })) });
  const sheets = ({ L, views }) => byId(plates, p => {
    const [y0, y1] = L.plates[p.id] || [0, 0], all = p.stage ? Object.keys(L.P).filter(id => L.P[id][1] > y0 && L.P[id][1] < y1) : p.on.filter(id => L.P[id]), back = [...way.backs, ...way.roads].some(s => p.on.includes(s.from) && p.on.includes(s.to) && views[0].around[s.key]); // what goes back inside does so on the sheet
    return { x0: (back ? L.edge : Math.min(...all.map(id => L.P[id][0] - L.S[id].l))) - pad(p), y0, x1: Math.max(...all.map(id => L.P[id][0] + L.S[id].r)) + pad(p), y1, sign: Math.min(...all.map(id => L.P[id][0])) + 24 };
  });
  return longer => { const { views, ...L } = stand(longer); return { ...L, ...views[0], leads: byId(Object.keys(leads).map(id => ({ id })), () => true), rects: sheets({ L, views }), versions: views.slice(1) }; };
}
// On a wide page everybody stands on a lattice, as layout.js finds it
function grid(g, all) {
  const [ctx] = all, none = { w: 0, h: 0 }, wide = t => Math.max(t.head.w, t.meta.w); for (const c of all) Object.assign(c, { link: byId(c.g.links.map(l => ({ id: linkKey(l), l })), q => q.l), mine: new Set([...c.way.roads, ...c.way.gone].flatMap(s => s.keys)) });
  // what one of these drawings needs for a stretch of its road, round: where that turns, or for a thin line
  const stretch = (s, c, round) => {
    // behind a gate there can be a row of cards besides the answer; and the sign over them ends before the number of the next step
    const { by, way } = c, meets = way.roads.filter(o => o.to === s.to).length > 1, parts = by[s.from].kind !== 'gate' && way.roads.filter(o => o.from === s.from).length > 1;
    const [t, more] = onRoad(s, c), w = wide(t), h = t.head.h + t.meta.h, q = more || t, long = i => q.card[i] + q.card.row[i] + (i && q.sign ? q.sign[2] : 0);
    return { w: Math.max(long(0) + 76, Math.min(136, w + 22) + (more ? long(0) + 14 : 0), q.sign ? q.sign[1] + 32 : 0) + (meets ? 40 : 0) + (parts ? 72 : 0), h: round ? h + 24 : more ? h + 54 + long(1) : Math.max(long(1) + 44, h + 30) };
  };
  const thin = (l, c) => {
    const k = linkKey(l), o = c.link[k]; if (!o || c.mine.has(k)) return none;
    const t = linkText(o, c.z, { st: c.status['l:' + k], what: c.status['w:' + k], old: c.status['p:' + k] }), w = wide(t); return { w: w ? Math.min(136, w + 30) : 60, h: t.head.h + t.meta.h + 26 };
  };
  return longer => ({ ...place(g, { ...ctx.opt, longer, run: ctx.R, way: ctx.way, back: 60, views: all.slice(1),
    size: (n, C) => most(all.filter(c => c.by[n.id]), c => { if (!c.lean) { const pos = byId(c.g.nodes.filter(n => C[n.id]), n => C[n.id]); c.lean = leaning(c.g, c.way, pos, c.by, turns(c.g, c.way, pos), c.leans); } const a = actor(c.by[n.id], c); return { ...a, foot: a.card && a.card[3] }; }),
    head: q => { const one = all.filter(c => c.heads[q.id]).map(c => actor(c.by[q.id], c).head), top = Math.max(...one.map(a => a.h + a.up)), a = most(one, a => a); return { ...a, up: top - a.h }; },
    room: (l, round) => most(all, c => { if (!l.keys) return thin(l, c); const s = c.way.roads.find(s => (c === ctx ? s === l : s.from === l.from && s.to === l.to)); return s ? stretch(s, c, round(c, s)) : none; }) }), versions: all.slice(1).map(() => ({})) });
}
// The places of a map, where every word stands free as far as there is a way (see room.js). What a try finds out about the picture stays
// with its places, for each version its own: leans, which words of a question stand at its side, spare and wider, that the page got more
// room at its edges, [left, right], and laid, all roads and where their words stand
const layout = (g, opt = {}) => {
  g = plain(g); const ctx = context(g, opt), all = drawings(ctx), slim = !!opt.portrait, stand = slim ? column(g, all, opt.maps) : grid(g, all); for (const c of all) c.leans = c.opt.leans;
  const look = L => {
    const bad = []; let again = false, work = 0;
    all.forEach((c, i) => {
      const own = Object.assign(i ? L.versions[i - 1] : L, { leans: c.leans, spare: undefined, wider: undefined, laid: undefined }), { leans, spots, ...seen } = render(c.g, { ...c.opt, leans: undefined, versions: undefined, before: undefined, store: studio(), trial: true, layout: { ...L, ...own }, frames: (c.opt.frames || []).map(f => ({ ...f, ...(L.rects || {})[f.id] })) });
      work += seen.laid.routes.work; if (leans) { c.leans = leans; c.lean = null; again = true; } else { Object.assign(own, seen); bad.push(...spots); }
    });
    return { bad: again ? null : bad, work };
  };
  return roomy({ look, ways: slim ? ['y'] : ['x', 'y'], size: ctx.way.roads.length / (slim ? 2 : 1), build: ({ brief, longer }) => { for (const c of all) c.brief = brief; return { ...stand(longer), brief }; } });
};

// What was found when a picture was tried, for the same picture under a heading: roads and words stand so much lower there
function lower({ routes, spots }, y) {
  const at = p => p && [p[0], p[1] + y, ...p.slice(2)], box = b => b && [b[0], b[1] + y, b[2], b[3] + y], line = r => r && { ...r, ...finish(r.pts.map(at)) };
  return { routes: routes.map(r => ({ ...line(r), raw: r.raw && r.raw.map(at), own: line(r.own), stem: line(r.stem) })), spots: spots.map(s => ({ ...s, card: at(s.card), top: s.top + y, line: box(s.line), head: at(s.head), meta: at(s.meta), boxes: s.boxes.map(box) })) };
}

// the first part of a line, so long
const begin = (pts, long) => { const out = [pts[0]]; for (let i = 1; i < pts.length && long > 0; i++) { const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), f = Math.min(1, long / (L || 1)); out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); long -= L; } return out; };
const bounds = list => list.reduce((r, b) => [Math.min(r[0], b[0]), Math.min(r[1], b[1]), Math.max(r[2], b[2]), Math.max(r[3], b[3])], [1e9, 1e9, -1e9, -1e9]);
// The floor under a conductor and everybody it conducts, as bands from top to bottom: one for each row of tiles, and between two of
// them as much as both have in common. What stands beside most of an opened map is in one row with it. inner: the floors that lie on it, as this returns them, { rows: [{ y, b }], bands }
function floorOf(head, on, inner = []) {
  const rows = [], lie = [...on.map(a => ({ y: a.y, b: [a.x - a.l - (a.bend < 0 ? BEND + 8 : 0), a.y - a.t, a.x + a.r + (a.bend > 0 ? BEND + 8 : 0), a.y + a.b] })), ...inner.flatMap(f => f.rows)];
  for (const { y, b: [x0, y0, x1, y1] } of lie.sort((p, q) => p.y - q.y)) { const last = rows[rows.length - 1], b = [x0 - RIM, y0 - RIM, x1 + RIM, y1 + RIM]; if (last && (Math.abs(last.y - y) < 30 || Math.min(last.b[3], y1 + RIM) - b[1] > Math.min(last.b[3] - last.b[1], b[3] - b[1]) / 2)) last.b = bounds([last.b, b]); else rows.push({ y, b }); }
  rows[0].b = bounds([rows[0].b, [head.x - head.l, head.y - head.t, head.x + head.r, head.y + head.b]]);
  // edges that nearly meet are one
  for (const e of [0, 2]) for (const [i, r] of rows.entries()) { const n = rows[i + 1]; if (n && Math.abs(n.b[e] - r.b[e]) < 14) n.b[e] = r.b[e] = e ? Math.max(n.b[e], r.b[e]) : Math.min(n.b[e], r.b[e]); }
  const bands = rows.flatMap(({ b }, i) => {
    const n = rows[i + 1]; if (!n) return [b]; const x0 = Math.max(b[0], n.b[0]), x1 = Math.min(b[2], n.b[2]), [l, r] = x1 - x0 < 60 ? [Math.min(b[0], n.b[0]), Math.max(b[2], n.b[2])] : [x0, x1], held = inner.flatMap(f => f.bands).filter(q => q[1] < n.b[1] && q[3] > b[3]);
    return [b, [Math.min(l, ...held.map(q => q[0] - RIM)), b[3], Math.max(r, ...held.map(q => q[2] + RIM)), n.b[1]]];
  }).map((b, i, all) => { const n = all[i + 1]; return n && n[1] < b[3] ? [b[0], b[1], b[2], n[1]] : b; });
  // what lies on it can go on to the side of everybody in the next row
  for (const [i, b] of bands.entries()) if (i % 2) { const low = Math.max(b[3], ...inner.flatMap(f => f.bands).filter(q => q[1] < b[3] && q[3] > b[1] && (q[0] < bands[i + 1][0] || q[2] > bands[i + 1][2])).map(q => q[3] + RIM)); if (low > b[3] && low < bands[i + 1][3]) bands[i + 1][1] = b[3] = low; }
  return { rows, bands };
}

function render(g, opt = {}) {
  if (g.before && !opt.before) opt = { ...opt, before: g.before }; g = plain(g); // before: in a picture of a change, the whole map as it was
  const ctx = context(g, opt), { by, R, way, status: S, z, known } = ctx, L = opt.layout || layout(g, opt), P = L.P, brief = ctx.brief = L.brief || {}, leans = opt.leans || L.leans, spot = byId(g.nodes.filter(n => P[n.id]), n => P[n.id]), slim = !!L.wide, turn = slim ? byId() : { ...turns(g, way, spot, [60, 60]), ...L.turn }, lean = ctx.lean = slim ? byId(g.nodes, n => (L.wide[n.id] ? 0 : 1)) : leaning(g, way, spot, by, turn, leans), all = drawn(g), nodes = slim ? all.filter(n => P[n.id]).sort((a, b) => P[a.id][1] - P[b.id][1]) : all.filter(n => P[n.id]), rows = opt.ribbons || [], whole = opt.run && rows.length ? rows[rows.length - 1].R : R, was = rows.length > 1 ? against(rows[0].R, whole) : null; // whole: also with maps opened in it the numbers are those of the map
  const k = opt.store || studio(`f${opt.uid ?? hash(JSON.stringify([g, S, P, way.at, way.on, opt.theme, opt.portrait, opt.bare, opt.motion, opt.security, rows.length]))}-`);
  ctx.tall = L.tall; if (slim) offroad(ctx, L.leads); if (slim) Object.assign(ctx, hosts(g, ctx), { wide: L.wide, span: L.span, across: L.across, round: L.round, seen: new Set(), few: s => !L.wide[s.to] }); // few: on a phone a road to the side is short
  const snap = v => Math.round(v / U) * U, spare = opt.spare ?? L.spare ?? 0, W = Math.max(L.W + spare, opt.minW ?? (opt.portrait ? 540 : 1120)), dx = snap((W - L.W - spare) / 2), big = opt.portrait ? 1.35 : 1, page = W / big, header_ = opt.bare || opt.trial ? { svg: '', h: 0 } : header(g, whole, page, was, opt.status && gist(g, drawn(g), ctx)), top = Math.ceil(header_.h * big / U) * U, H = L.H;
  // ---- who stands where ----
  const art = byId(), box = byId();
  for (const n of nodes) {
    const x = snap(P[n.id][0] + dx), y = snap(P[n.id][1] + top), a = slim ? panel(n, ctx) : actor(n, ctx), at = b => [b[0] + x, b[1] + y, b[2] + x, b[3] + y, ...b.slice(4)];
    art[n.id] = { ...a, x, y, hit: a.hit.map(at), ports: a.ports.map(p => ({ ...p, x: p.x + x, y: p.y + y })), centre: [a.centre[0] + x, a.centre[1] + y] };
    const out = bounds(a.hit); box[n.id] = { cx: x, glyph: at(a.card ? out : a.piece), text: at(a.text), all: at(out) };
  }
  for (const s of way.roads) if (turn[s.key]) for (const id of [s.from, s.to]) if (art[id]) art[id].bend = turn[s.key];
  // what is told on the cards of a phone. A thing is there where it is told first
  const told = nodes.flatMap(n => (art[n.id].rows || []).map(t => ({ ...t, on: n.id, x: art[n.id].x, y: art[n.id].y + t.y }))), told_ = byId(told.filter(t => t.id), t => t);
  for (const { id, x, y, glyph, text } of told) if (id) { const at = b => [b[0] + x, b[1] + y, b[2] + x, b[3] + y]; box[id] = { cx: x + (glyph[0] + glyph[2]) / 2, glyph: at(glyph), text: at(text), all: at(bounds([glyph, text])), hue: ctx.tint({ id }) }; }
  // ---- stages and opened maps, the outer ones below the inner ones. A line may cross their rims, but not run along them ----
  const soft = [], rims = [], buttons = [], edges = r => [[r[0] - 5, r[1], r[0] + 5, r[3], 5], [r[2] - 5, r[1], r[2] + 5, r[3], 5], [r[0], r[1] - 5, r[2], r[1] + 5, 5], [r[0], r[3] - 5, r[2], r[3] + 9, 5]], rim = r => { rims.push(...edges(r)); soft.push(...edges(r)); };
  const plates = [], level = id => id.split('/').length; let signs = '';
  // A map that is opened stands in for whoever has it: the sheet of a conductor at the head of the stage, that of a step on it
  const sheets = byId(opt.frames || [], f => [f.x0 + dx, f.y0 + top, f.x1 + dx, f.y1 + top]), lies = id => { const r = L.rects[sheets[id] ? stageOf(id) : id]; return r ? [[r.x0 + dx, r.y0 + top, r.x1 + dx, r.y1 + top]] : []; };
  const floors = byId(), head = id => { const r = sheets[id]; return r ? { x: r[0], y: r[1], l: RIM, t: RIM, r: r[2] - r[0] + RIM, b: r[3] - r[1] + RIM } : art[id]; }, flat = r => ({ rows: [{ y: r[1], b: r }], bands: [r] });
  for (const { id, runs } of slim ? [] : way.stages.slice().reverse()) { const inner = runs.filter(i => floors[i] || sheets[i]), tiles = runs.filter(i => art[i] && !floors[i]); if (head(id) && inner.length + tiles.length) floors[id] = floorOf(head(id), tiles.map(i => art[i]), inner.map(i => floors[i] || flat(sheets[i]))); }
  const upon = byId(way.stages, q => q.in), deep = id => (upon[id] ? 1 + deep(upon[id]) : 0); // the stage that it lies on, and how many there are below it
  for (const { id, on } of way.stages) { const b = slim ? head(id) && on.some(i => art[i]) && lies(id) : (floors[id] || {}).bands; if (!b) continue; plates.push([level(id), `<g class="ff-stage" data-id="${esc(id)}">${stage(k, b, deep(id))}</g>`]); b.forEach(rim); }
  // A map opened in place lies on a sheet of its own. Its name stands on the upper rim, over the road, on a sign that closes it again.
  for (const f of opt.frames || []) {
    const x = f.x0 + dx, y = f.y0 + top, w = f.x1 - f.x0, h = f.y1 - f.y0, c = f.status ? `var(--${f.status})` : 'var(--drill)', no = f.no ? measure(f.no, 13 * z, 800) + 7 * z : 0, l = f.sign ? f.sign + dx : x + 14, nm = wrap(f.name, 13 * z, x + w - l - 58 * z - no, 700, 1)[0], tall = 28 * z, long = 46 * z + no + width(nm, 13 * z, 700), t = y - tall * .55, mid = t + tall / 2;
    plates.push([level(f.id) + .5, `<g class="ff-frame" data-id="${esc(f.id)}">${slab(k, x, y, w, h, { lip: 7, r: 24, line: c, wide: 1.6, side: c, face: 'var(--sheet)', cls: 'ff-rim', shade: .14 })}</g>`]);
    signs += `<g class="ff-minus" data-id="${esc(f.id)}" data-name="${esc(f.name)}"><rect x="${n1(l - 6)}" y="${n1(t - 7)}" width="${n1(long + 12)}" height="${n1(tall + 14)}" fill="none" pointer-events="all"/><rect x="${n1(l)}" y="${n1(t + 2.5)}" width="${n1(long)}" height="${n1(tall)}" rx="${n1(tall / 2)}" fill="var(--shade)" fill-opacity=".25"/><rect x="${n1(l)}" y="${n1(t)}" width="${n1(long)}" height="${n1(tall)}" rx="${n1(tall / 2)}" fill="${c}"/>` +
      `<circle cx="${n1(l + tall / 2)}" cy="${n1(mid)}" r="${n1(9 * z)}" fill="var(--card)"/><path d="M${n1(l + tall / 2 - 4.4 * z)},${n1(mid)}h${n1(8.8 * z)}" stroke="${c}" stroke-width="${n1(2.4 * z)}" stroke-linecap="round"/>${no ? text(l + 32 * z, mid + 4.7 * z, f.no, n1(13 * z), { w: 800, c: 'var(--card)', is: 1 }) : ''}${text(l + 32 * z + no, mid + 4.7 * z, nm, n1(13 * z), { w: 700, c: 'var(--card)' })}</g>`;
    buttons.push([l, t, l + long, t + tall + 3]); rim([x, y, x + w, y + h]);
  }
  const ground = plates.sort((p, q) => p[0] - q[0]).map(p => p[1]).join('');
  // ---- the road: ways that leave a gate or a fork together share its beginning ----
  const main = new Set(way.along(R.main).map(([, s]) => s.key)), links = [], fork = id => by[id].kind !== 'gate' && way.roads.filter(s => s.from === id && art[s.to]).length > 1, via = (b, l, from, to) => { if (l.a.via && art[l.a.via]) links.push({ ...b, from, to: l.a.via, join: null }, { ...b, from: l.a.via, to, quiet: 1, trunk: null }); else links.push({ ...b, from, to }); };
  const falls = s => art[s.to] && Math.abs(art[s.from].y - art[s.to].y) > 30;
  // On a phone it is clear beforehand at which side they leave and come in. Only a way that the later version has no more is not in
  // the places that before and after share
  const at_ = (s, side) => (side === 'left' && art[s.from].ports.some(p => p.as === s.key) ? s.key : side), exits = s => { const [a, b] = !slim ? [] : L.ends[s.key] || (falls(s) ? (art[s.to].y > art[s.from].y ? ['down', 'top'] : ['left', 'left']) : ['right', 'left']); return a && [at_(s, a), b]; }, parts = s => (slim ? way.roads.filter(o => o.from === s.from && art[o.to] && exits(o)[0] === exits(s)[0]).length > 1 : fork(s.from) || (by[s.from].kind === 'gate' && (s.rank || falls(s))));
  // a road is new when everything on it is
  const fresh = s => each(s).every(q => q.lost || q.keys.some(x => S['l:' + x] === 'added')) && 'added';
  for (const s of way.roads) {
    if (!art[s.from] || !art[s.to] || s.from === s.to) continue;
    const rank = each(s).some(q => main.has(q.key)) ? 0 : 1; via({ l: s.l, ends: exits(s), key: s.key, s, road: true, w: broad(s.flow), flow: s.flow, rank, turn: turn[s.key], st: way.fresh(s) ? 'added' : fresh(s) || undefined, trunk: parts({ ...s, rank }) ? s.from : null, join: way.roads.filter(o => o.to === s.to && art[o.from]).length > 1 ? s.to : null }, s.l, s.from, s.to);
  }
  // what is sent back goes on a road of its own, over the heads of the others
  for (const s of way.returns) if (art[s.from] && art[s.to] && S['l:' + s.key] !== 'removed') via({ l: s.l, ends: slim ? [at_(s, 'left'), 'left'] : undefined, key: s.key, s, road: true, w: broad(s.flow), flow: s.flow, rank: 3, st: fresh(s) || undefined, trunk: null, join: slim && way.returns.filter(o => o.to === s.to).length > 1 ? `back ${s.to}` : null }, s.l, s.from, s.to);
  // ---- everything else is a thin line. Data flows the way the arrow points, so a read runs from the store to its reader ----
  const mine = new Set([...way.roads, ...way.gone].flatMap(s => s.keys)), quiet = way.told.map(linkKey);
  // of what is gone between two who stay only the beginning is drawn, and on a phone the card tells it
  const stub = l => S['n:' + l.from] !== 'removed' && S['n:' + l.to] !== 'removed';
  for (const s of way.gone) if (art[s.from] && art[s.to] && s.from !== s.to && !(slim && stub(s) && L.wide[s.from])) links.push({ l: s.l, key: s.keys.find(x => S['l:' + x] === 'removed') || s.key, twins: s.twins, from: s.from, to: s.to, st: 'removed', went: true, stub: stub(s), v: dress(s.l.type, 'removed', stub(s)), rank: 4, faint: true, flow: 0, short: slim && !stub(s) && exits(s).join() === 'down,left', way: slim && by[s.from].kind === 'gate' ? { name: '' } : undefined });
  if (!slim) for (const l of g.links) {
    const key = linkKey(l); if (!art[l.from] || !art[l.to] || l.from === l.to || mine.has(key) || way.swapped.includes(key) || quiet.includes(key) || (l.type === 'rework' && S['l:' + key] !== 'removed')) continue;
    const st = S['l:' + key], off = st === 'removed' && stub(l), v = dress(l.type, st || (opt.status && 'same'), off), ends = l.type === 'reads' ? [l.to, l.from] : [l.from, l.to];
    via({ l, key, st, v, flow: 0, rank: st === 'removed' ? 4 : ['rework', 'checks'].includes(l.type) ? 3 : 2, faint: st === 'removed', stub: off }, l, ...ends);
  }
  // ---- the road, what stands on it (the work and its name, answers), then the lines, which keep clear of that, and their words ----
  const edge = opt.portrait ? 18 : 12, frame = [edge, top + 2, W - edge, top + H - 4], inside = [4, frame[1], W - 4, frame[3]], none = { t: [], w: 0, h: 0 }, hits = [...Object.values(art).flatMap(a => a.hit), ...buttons];
  // the names of what stands on the road without a tile. Beside them the name of the work would read on in the same line
  const names = Object.keys(art).filter(id => !art[id].card && by[id].kind === 'gate').map(id => box[id].text);
  // of what is gone between two who stay a stump is left, with where it led to or what it did
  const left = q => { const to = called(q.to, ctx), does = !q.went && DOES[q.l.type]; return !q.stub ? {} : does ? { did: [does[q.l.type === 'reads' ? 1 : 0], to] } : { led: to }; };
  const thin_ = (q, l = q.l, key = q.key) => linkText(l, z, { room: brief[key] ? BRIEF[2] : undefined, st: q.st, what: S['w:' + key], old: S['p:' + key], risk: S['r:' + key], said: ctx.said[key], calm: opt.status && !q.st, ...left(q), way: q.way, ...(q.short ? { room: 200 } : {}) });
  // on a phone the work stands before a stage and not on it, beside what its conductor does with others
  const enters = s => (slim ? way.stages.filter(({ id, on }) => on.includes(s.to) && !on.includes(s.from) && id !== s.from).flatMap(({ id }) => lies(id)).map(r => r[1] - 6).filter(y => y > art[s.from].y).sort((a, b) => a - b)[0] : undefined);
  const words = links.flatMap((q, i) => (q.quiet ? [{ i, head: none, meta: none, half: q.road ? [q.w * LIE / 2 + LIFT, q.w / 2] : null }] : q.road ? onRoad(q.s, ctx).map(t => ({ i, ...t, above: enters(q.s) })) : [{ i, ...(q.twins ? stack(q.twins.map(s => [s.key, thin_(q, s.l, s.key)]), z) : thin_(q)) }])).filter(t => t.head.t.length || t.meta.t.length || t.card || t.half);
  for (const t of words) if (t.card && t.n > 1) links[t.i].row = true;
  // on a phone the same for several stands once, before their roads part (see outline.js)
  for (const t of words) { const all = slim && links[t.i].road && (L.once || {})[links[t.i].key]; if (all) t.with = all.map(key => links.findIndex(q => q.road && q.key === key)); }
  // Lines may not touch the work. Its name may still move to its other side, so they only try to keep off it
  const own = words.filter(t => t.half), rest = words.filter(t => !t.half), firm = s => s.boxes.map((b, i) => (i >= s.boxes.length - s.firm ? b : [...b, 34]));
  // what has been tried before it is drawn (see room.js) has its roads already, and knows where their words stand
  const up = b => [b[0], n1(b[1] - top), b[2], n1(b[3] - top), ...b.slice(4)], plan = L.laid || opt.trial ? JSON.stringify([W, H, soft.map(up), buttons.map(up), Object.values(art).map(a => [a.x, a.y - top, a.hit.map(up), a.ports.map(p => ({ ...p, y: n1(p.y - top) })), a.bend]), links.map(q => [q.from, q.to, q.key, q.road, q.quiet, q.ends, q.w, q.flow, q.rank, q.turn, q.trunk, q.join, q.faint, q.stub, q.short]), words.map(t => [t.i, t.head.w, t.head.h, t.meta.w, t.meta.h, t.meta.t.every(q => q.pill), t.half, t.card, t.card && t.card.row, t.sign, t.rise, t.early, t.late, t.spare, t.right, t.with, t.above && n1(t.above - top)])]) : '', laid = L.laid && L.laid.plan === plan ? lower(L.laid, top) : null;
  const routes = laid ? laid.routes : routeAll(links, art, frame, [...buttons, ...soft], [...(opt.frames || []).map(f => ({ b: [f.x0 + dx - 4, f.y0 + top - 4, f.x1 + dx + 4, f.y1 + top + 8], has: id => id.startsWith(f.id + '/') })), ...(slim ? [{ b: [0, top, L.margin + dx - 4, top + H], has: (id, l) => !l.s || ((l.s.back || l.ends[1] === 'left') && !L.inner[l.key]) }, ...L.shut.map(([key, x0, y0, x1, y1]) => ({ b: [x0 + dx, y0 + top, x1 + dx, y1 + top], has: (id, l) => l.key !== key }))] : [])], laid => placeTags(own, laid, hits, inside, rims, own, names).flatMap(firm));
  // a road that reaches or leaves a question from above would run through its words when they stand there, so those move aside
  const through = links.flatMap((q, i) => (q.road ? [[q.from, routes[i].a], [q.to, routes[i].b]] : [])).filter(([id, port]) => by[id].kind === 'gate' && lean[id] === 0 && port != null && art[id].ports[port].dy < 0);
  if (through.length && !slim && !leans) { const goes = id => way.roads.filter(s => s.from === id && box[s.to]).sort((a, b) => b.flow - a.flow).map(s => Math.sign(art[s.to].x - art[id].x)).find(Boolean), leans = byId(through.map(([id]) => ({ id })), ({ id }) => -goes(id) || 1); return opt.trial ? { leans, laid: { routes } } : render(g, { ...opt, leans }); }
  // on a phone what is gone went off to the side right where its end stands
  if (!laid) links.forEach((q, i) => { if (q.short) { const { x, y, ports } = art[q.to], w = Math.max(0, ...links.filter(o => o.road && o.from === q.from).map(o => o.w)); routes[i] = { ...routes[i], ...finish([[art[q.from].x + w / 2 + 4, y], [ports.find(p => p.dx < 0).x, y]]), tuck: 0, hits: 0 }; } });
  if (!laid) links.forEach((q, i) => { if (q.stub) routes[i] = { ...routes[i], ...finish(begin(routes[i].pts, (routes[i].tuck || 0) + 58)), hits: 0 }; }); for (const t of rest) if (links[t.i].stub) t.half = [6, 6];
  const spots = new Map(), found = (list, more) => placeTags(list, routes, [...hits, ...more], inside, rims, words, names).forEach((s, n) => spots.set(list[n], s)); if (laid) words.forEach((t, n) => spots.set(t, laid.spots[n])); else found(own, []);
  // words that find no room of their own beside a road at the right edge get a wider page
  const tight = own.filter(t => { const { hit, over } = spots.get(t); return (hit > 100 || over) && routes[t.i].seg.some(([x1, , x2, , long]) => x1 === x2 && x1 > W - 100 && long > 60); }); if (!laid && tight.length && !spare && !opt.portrait) return render(g, { ...opt, spare: Math.ceil(Math.max(...tight.map(t => Math.max(t.head.w, t.meta.w)))) + 30 });
  if (!laid) found(rest, [...spots.values()].flatMap(s => s.boxes));
  // Where the work goes to several at once, and where the next one needs all of it, a few words say so beside the road
  const asides = []; if (!slim) for (const t of ctx.apart) {
    const mine = links.map((q, i) => i).filter(i => links[i].road && links[i].s && t.keys.includes(links[i].s.key) && routes[i][t.fork ? 'kin' : 'into'] != null), head = linkText({ type: 'hand', label: t.say, a: {} }, z).head, full = [...spots.values()].flatMap(s => s.boxes).concat(asides.flatMap(a => a.boxes));
    for (const i of mine) { const r = routes[i].own, ways = [...routes, { ...finish(t.fork ? r.pts.slice(0, 2) : r.pts.slice(-2)), tuck: 26, under: 26 }], [s] = placeTags([{ i: routes.length, head, meta: none, half: [links[i].w * LIE / 2 + LIFT, links[i].w / 2], spare: true }], ways, [...hits, ...full], inside, rims, words); if (!s.left && !s.over) { asides.push({ ...s, words: head }); break; } }
  }
  // work that comes from the right waits on the right, and work from above or below on the side away from where it goes next
  const mostly = (end, id) => links.map((q, i) => ({ q, r: routes[i] })).filter(({ q }) => q.road && q[end] === id).sort((a, b) => b.q.flow - a.q.flow).map(({ r }) => (end === 'to' ? r.e : r.s)[0] - art[id].x)[0] || 0;
  for (const id in art) { const a = mostly('to', id), b = mostly('from', id); art[id].side = !slim && (a > 40 || (a > -40 && b < -40)) ? -1 : 1; }
  // for a page that moves the work itself: where it lies while somebody has it, where it waits before that, and the colour of the line
  // that it gets there
  const before = (r, off) => { for (let i = r.seg.length - 1; ; i--) { const [x1, y1, x2, y2, len] = r.seg[i]; if (off <= len || !i) { const f = Math.min(1, off / (len || 1)); return [x2 + (x1 - x2) * f, y2 + (y1 - y2) * f]; } off -= len; } };
  for (const id in art) {
    const a = art[id], r = routes[links.map((q, i) => i).filter(i => links[i].road && links[i].to === id).sort((p, q) => links[q].flow - links[p].flow)[0]], [, y1, , y2] = r ? r.seg.at(-1) : [];
    box[id].hue = ctx.tint({ id }); const hand = a.desk || (slim && [-a.half - 12, 8]); if (hand) box[id].work = [a.x + hand[0] * a.side, a.y + hand[1]]; if (hand && !a.desk) box[id].all[0] = Math.min(box[id].all[0], box[id].work[0] - 24); if (r && (a.desk || by[id].kind === 'gate')) box[id].rest = before(r, (r.under || 0) + (!a.desk ? 18 : y1 === y2 ? 19 : y2 > y1 ? 8 : 42) * SIZE(z));
  }
  // Work that moves leaves light behind it. Where it stands or has just been, the road needs no arrows
  const lights = [], taken = [];
  for (const t of own) {
    const s = spots.get(t); if (!s.card || s.left) continue;
    const [x1, y1, x2, y2] = s.line, dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1), w = 29 * t.size / 2, h = 38 * t.size, [rx, ry] = t.card.row, x = s.card[0], foot = s.card[1], mid = foot - t.card[1] * .42, long = Math.min(104, s.at - s.open - 4), on = [dy ? x - 12 : x - w - rx / 2, dy ? mid - h * .58 - ry / 2 : y1 - 12, dy ? x + 12 : x + w + rx / 2, dy ? foot + ry / 2 : y1 + 12];
    if (t.n === 1 && long > (dy < 0 ? h * .6 : 26)) { const a = dy ? [x1, mid - dy * long] : [x - dx * long, y1], b = dy ? [x1, dy > 0 ? mid : foot - 4] : [x - dx * w * .6, y1]; lights.push(streak(k, a, b, links[t.i].w, t.fills.at(-1) || 'var(--road-mark)')); taken.push([Math.min(on[0], a[0] - (dy ? 12 : 0)), Math.min(on[1], a[1] - (dy ? 0 : 12)), Math.max(on[2], a[0] + (dy ? 12 : 0)), Math.max(on[3], a[1] + (dy ? 0 : 12))]); }
    else taken.push(on);
  }
  // words and roads that come close to the edge of the picture get more room: the same drawing once more, on a wider sheet
  const boxes = [...[...spots.values()], ...asides].flatMap(s => s.boxes), far = opt.portrait ? 4 : 16, sides = [...boxes, ...links.flatMap((q, i) => (q.road ? (routes[i].own || routes[i]).pts.map(([x]) => [x - q.w / 2 - 2, 0, x + q.w / 2 + 2]) : []))], out = [far - Math.min(far, ...sides.map(b => b[0])), Math.max(W - far, ...sides.map(b => b[2])) - W + far].map(v => Math.ceil(v / U) * U);
  if ((out[0] || out[1]) && !L.wider) {
    // the map stands in the middle of its page, so all of it has to have room there
    const [l, r] = [far - Math.min(far, ...sides.map(b => b[0] - dx)), Math.max(0, ...sides.map(b => b[2] - dx + far - L.W))].map(v => Math.ceil(v / U) * U);
    const each_ = (o, f) => byId(Object.entries(o).map(([id, v]) => ({ id, v })), q => f(q.v)), aside = f => ({ ...f, x0: f.x0 + l, x1: f.x1 + l, ...(f.sign ? { sign: f.sign + l } : {}) });
    return render(g, { ...opt, layout: { ...L, wider: [l, r], W: L.W + l + r, P: each_(P, p => [p[0] + l, p[1]]), ...(slim ? { margin: L.margin + l, rects: each_(L.rects, aside), shut: L.shut.map(([key, x0, y0, x1, y1]) => [key, x0 + l, y0, x1 + l, y1]) } : {}) }, frames: (opt.frames || []).map(aside) });
  }
  if (opt.trial) return { spare, ...(L.wider ? { wider: L.wider, W: L.W, P, margin: L.margin, rects: L.rects, shut: L.shut } : {}), laid: { plan, routes, spots: words.map(t => spots.get(t)) }, spots: words.filter(t => spots.get(t).hit > 0 || spots.get(t).over).map(t => { const { from, to, key, s } = links[t.i]; return { from, to, key, keys: s ? s.keys : [key], last: words.find(o => o.i === t.i) !== t || (slim && !t.early && !t.with && routes[t.i].fork > 0), down: routes[t.i].seg.reduce((v, [x1, , x2, , long]) => v + (x1 === x2 ? long : -long), 0) > 0, long: Math.max(t.head.w, t.meta.w) > BRIEF[slim ? 0 : s ? 1 : 2] }; }) };
  // the smallest box around all of it, for a page that has no room to spare
  const ink = bounds([...hits, ...soft, ...boxes, ...routes.flatMap((r, i) => (r.own || r).pts.map(([x, y]) => { const e = (links[i].w || 2) / 2 + LIFT; return [x - e, y - e, x + e, y + e]; }))]).map(Math.round);
  // what a card tells has its line on the card itself
  const roads_ = links.length; for (const { q, v, line, on, x, y, again, id } of told) if (line) { links.push({ l: q.l, key: q.key, v, told: true, from: line[1][0] < line[0][0] ? q.o.id : on, to: line[1][0] < line[0][0] ? on : q.o.id }); routes.push(finish(line.map(p => [p[0] + x, p[1] + y]))); }
  const M = opt.motion === false ? null : play({ g, R, way: ctx.way, links, routes, art: { ...byId(Object.keys(told_).map(id => ({ id })), ({ id }) => ({ x: told_[id].x, y: told_[id].y, mid: [0, 0], piece: told_[id].glyph })), ...art }, k, words: boxes, fills: q => ctx.lines(q.s), all: ctx.stops, size: SIZE(z) });
  // ---- draw: thin lines first, then the road on top of them. The way most of the work takes comes last, so that others go off from under it ----
  const under = gaps(routes, links.map(q => (q.road || q.told ? null : q.v))), order = links.map((q, i) => i), group = (key, body) => `<g class="ff-link" data-key="${esc(key)}">${body}</g>`;
  const thin = list => list.filter(i => !links[i].road).sort((a, b) => (links[a].v.gone ? 0 : 1) - (links[b].v.gone ? 0 : 1) || links[a].v.w - links[b].v.w).map(i => group(links[i].key, track(routes[i], links[i].v, under[i]))).join(''), lines = thin(order.slice(0, roads_)), inner = thin(order.slice(roads_));
  // roads that touch are one drawing. Where several run as one, it is as wide as the share of all runs that come by there
  const team = links.map((q, i) => i), boss = i => (team[i] === i ? i : (team[i] = boss(team[i]))); routes.forEach((r, i) => [r.kin, r.into].forEach(j => { if (j != null) team[boss(i)] = boss(j); }));
  const met = byId(); links.forEach((q, i) => { if (q.road) for (const id of [q.from, q.to]) if (by[id].kind === 'gate') { met[id] ??= i; team[boss(i)] = boss(met[id]); } }); // under a question they meet
  const over = crossings(routes, order.filter(i => links[i].road)).map(o => ({ ...o, w: links[o.a].w, under: links[o.b].w, st: links[o.a].st })); for (const { a, b } of over) team[boss(a)] = boss(b);
  const shared = commons(routes), sets = {}; order.filter(i => links[i].road).sort((a, b) => (links[a].st ? 0 : 1) - (links[b].st ? 0 : 1) || links[a].w - links[b].w).forEach(i => (sets[boss(i)] ??= []).push(i));
  const roads = Object.values(sets).sort((a, b) => Math.max(...a.map(i => links[i].w)) - Math.max(...b.map(i => links[i].w))).map(set => road(set.map(i => { const { s, st, w } = links[i], r = routes[i]; return { q: r, own: r.own, w, st, from: r.stem ? 56 : r.tuck || 0, to: r.into != null ? 44 : r.under || 0, wrap: t => group(s.key, t) }; }),
    shared.filter(c => set.includes(c.ways[0])).map(q => ({ q, w: broad(way.flow(q.ways.map(i => links[i].key))), st: q.ways.every(i => links[i].st) ? links[q.ways[0]].st : undefined, wrap: t => `<g class="ff-shared" data-keys="${esc([...new Set(q.ways.flatMap(i => links[i].s.keys))].join(' '))}">${t}</g>` })), over.filter(o => set.includes(o.a)), taken, opt.status ? 'road-low' : 'road')).join('') + (lights.length ? `<g class="ff-light${M ? ' still' : ''}">${lights.join('')}</g>` : '') +
    order.filter(i => links[i].road).flatMap(i => links[i].s.keys.filter(x => x !== links[i].key).map(x => group(x, `<path d="${routes[i].d}" fill="none" stroke="none"/>`))).join('') + quiet.map(x => group(x, '')).join('');
  const arrows = t => { const all = [...new Set(t.head.t.map(q => q.of).filter(Boolean))]; return all.length ? all : null; };
  let said = '';
  for (const t of words) {
    const s = spots.get(t), q = links[t.i]; if (s.left) continue;
    const plain = s.over ? s.boxes.slice(0, s.boxes.length - s.firm).map(b => `<rect x="${n1(b[0] - 3)}" y="${n1(b[1])}" width="${n1(b[2] - b[0] + 6)}" height="${n1(b[3] - b[1] + 1)}" rx="5" fill="var(--bed)" fill-opacity=".94"/>`).join('') : '';
    const it = !s.card ? '' : `<g class="ff-work${M ? ' still' : ''}">${cards(k, t.fills, t.all, t.n, s.flat, s.card[0], s.card[1], t.size)}</g>${t.no ? bead(s.card[0] - 15 * t.size, s.card[1] - 37 * t.size, t.no, opt.status ? 'var(--ink)' : ctx.tint({ key: q.s.keys.find(x => ctx.on[x]) }), z * .86) : ''}${t.sign ? pill(s.sign, s.top, t.sign[0], { icon: 'clock', fill: 'var(--ink)', ink: 'var(--card)', line: 'var(--ink)', z: z * 1.16 }) : ''}`;
    const own = arrows(t); if (it || plain || s.head || s.meta) said += own ? own.map((of, i) => `<g class="ff-words" data-key="${esc(of)}">${i ? '' : plain + it}${put(k, t.head, s.head, z, of)}</g>`).join('') : `<g class="ff-words" data-key="${esc(q.key)}"${t.with ? ` data-keys="${esc(t.with.flatMap(i => links[i].s.keys).join(' '))}"` : ''}>${plain}${it}${put(k, t.head, s.head, z)}${put(k, t.meta, s.meta, z)}</g>`;
  }
  for (const a of asides) said += `<g class="ff-aside">${put(k, { ...a.words, t: a.words.t.map(q => ({ ...q, w: 600, c: 'var(--mute)' })) }, a.head, z)}</g>`;
  // where the road goes over a tile
  const feet = byId(); links.forEach((q, i) => { if (q.road) for (const [id, e] of [[q.from, 'a'], [q.to, 'b']]) { const a = art[id], p = a.ports[routes[i][e]], y = p && p.y - a.y; if (a.card && p) ((feet[id] ??= {})[[p.x, p.y]] ??= []).push({ q, x: p.x - a.x, y: a.wide ? Math.max(a.card[1], Math.min(a.card[3] - 8, y)) : y, dx: p.dx, dy: p.dy }); } });
  const over_ = id => strip(Object.values(feet[id] || {}).map(all => ({ ...all[0], w: all.length > 1 ? broad(way.flow(all.map(o => o.q.key))) : all[0].q.w, st: all.every(o => o.q.st) ? all[0].q.st : '' })), art[id].wide);
  const sortedNodes = nodes.slice().sort((a, b) => art[a.id].y - art[b.id].y);
  let tiles = '', body = '';
  for (const n of sortedNodes) {
    const a = art[n.id], b = box[n.id].all, at = `transform="translate(${a.x},${a.y})"`, tile = a.tile(k, M && M.busy[n.id] && a.st !== 'removed' ? signal(M.busy[n.id], M.loop) : '', over_(n.id));
    // who runs an agent, which model it uses and what its job is, for pages and programs that read the picture
    const { drill } = known[n.id], c = ctx.crew[n.id], says = c ? Object.entries({ job: c.hat && c.hat.job, runtime: c.runs && (c.runs.id || c.runs.name), model: c.model && (c.model.id || c.model.name) }).map(([q, v]) => (v ? ` data-${q}="${esc(v)}"` : '')).join('') : '';
    if (tile) tiles += `<g class="ff-tile" data-id="${n.id}"${says} ${at}>${tile}</g>`;
    body += `<g class="ff-node" data-id="${n.id}" data-name="${esc(n.name)}" data-kind="${n.kind}"${ctx.at[n.id] ? ` data-no="${ctx.at[n.id]}"` : ''}${says}${drill ? ` data-drill="${esc(drill)}"` : ''}><g ${at}>${a.draw(k, a.side)}${M && a.top && M.land[n.id] ? drop(k, a.top, M.land[n.id], M.loop, n.a.status) : ''}${drill ? plus(...(a.wide ? a.corner : a.card ? [a.side * (a.card[2] - 15), a.card[1] + 14] : a.sign || [a.half - 4, 24])) : ''}</g>` +
      `<rect class="ff-hit" x="${b[0] - 2}" y="${b[1] - 2}" width="${b[2] - b[0] + 4}" height="${b[3] - b[1] + 4}" rx="16" fill="none" pointer-events="all"/></g>`;
  }
  // what is told on the cards, each with what it is about
  for (const { q, id, x, y, art: picture, say } of told) {
    const b = id && box[id].all, { o } = q; body += id ? `<g class="ff-node" data-id="${id}" data-name="${esc(o.name)}" data-kind="${o.kind}"><g transform="translate(${x},${n1(y)})">${picture(k, 0)}</g><rect class="ff-hit" x="${n1(b[0] - 2)}" y="${n1(b[1] - 2)}" width="${n1(b[2] - b[0] + 4)}" height="${n1(b[3] - b[1] + 4)}" rx="16" fill="none" pointer-events="all"/></g>` : `<g class="ff-echo" data-id="${o.id}" transform="translate(${x},${n1(y)})">${picture(k, 0)}</g>`;
    said += `<g class="ff-words" data-key="${esc(q.key)}"><g transform="translate(${x},${n1(y)})">${say(k, 0)}</g></g>`;
  }
  const w = Math.ceil(W), id = `ff${opt.store ? `${opt.uid}-` : k.id}`, report = { w, ink, crossings: routes.reduce((s, q) => s + (q.hits ? 1 : 0), 0), bridges: over.length, covered: words.filter(t => spots.get(t).hit > 0).map(t => links[t.i].key), over: words.filter(t => spots.get(t).over).map(t => links[t.i].key), cut: nodes.filter(n => art[n.id].cut.length).map(n => [n.id, [...new Set(art[n.id].cut)]]), box, loop: M ? M.loop : 0,
    // for a page that puts something on the picture: where the words and the work of every way stand, and everything that is taken
    said: words.reduce((o, t) => { const s = spots.get(t), own = !s.left && s.head && arrows(t), [x0, , x1] = own ? s.boxes[0] : []; let y = own ? s.head[1] : 0; if (own) for (const of of own) { const from = y; for (const q of t.head.t) if (q.of === of) y += q.h; (o[of] ??= []).push([x0, from, x1, y]); y += t.head.t.find(q => q.gap).h; } else if (!s.left) (o[links[t.i].key] ??= []).push(bounds(s.boxes)); return o; }, {}), full: [...hits, ...boxes, ...links.flatMap((q, i) => (q.road ? (routes[i].own || routes[i]).seg.map(([x1, y1, x2, y2]) => [Math.min(x1, x2) - q.w / 2, Math.min(y1, y2) - q.w / 2, Math.max(x1, x2) + q.w / 2, Math.max(y1, y2) + q.w / 2]) : []))] };
  const own_ = tongue(g.language), said_ = own_ && own_.code !== 'en' ? ` lang="${own_.code}"` : '', open = h => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="ff ${id}" role="img" aria-labelledby="${id}t" aria-describedby="${id}d"${said_}><title id="${id}t">${esc(spoken(g.title || 'Process map'))}</title><desc id="${id}d">${esc(describe(g, all, ctx))}</desc><style>${opt.theme === 'page' ? '' : theme.css(opt.theme || 'light', '.' + id)}${STYLE}${M ? moving('.' + id) : ''}</style>`;
  const others = slim && L.line != null ? text(L.margin + dx + 4, top + L.line, 'Also involved', n1(15 * z), { w: 700 }) : '';
  const scene = `${ground}${lines}${roads}${signs}${others}${tiles}${inner}${M ? `<g class="anim" aria-hidden="true">${M.parcels}</g>` : ''}${body}<g pointer-events="none">${said}</g>`;
  // two runs are the same map before and after: one block that sets them side by side
  const times = wide => (was ? [timeBlock(k, rows[rows.length - 1], wide, g.unit, ctx, was)] : rows.map(r => timeBlock(k, r, wide, g.unit, ctx)));
  // Only the picture: for a page that shows the title and the legend itself. foot: how wide it wants the time rows and the agents one by
  // one. store: a studio that several pictures of one page share, so that the page writes down once what they have in common
  if (opt.bare) {
    const h = Math.ceil(top + H);
    if (opt.report) Object.assign(opt.report, report, { h, mirror: rtl(), legend: legend(g, all, links, ctx, opt.legendW || W, k, { said: slim ? 9 : asides.length, signs: true }) }, opt.foot && { times: times(opt.foot), cast: cast(k, all, ctx, opt.foot) });
    return `${open(h)}${scene}${opt.store ? '' : k.defs()}</svg>`;
  }
  let y = top + H, foot = ''; const zoom = big === 1 ? '' : ` scale(${big})`, add = t => { foot += `<g transform="translate(0,${n1(y)})${zoom}">${t.svg}</g>`; y += t.h * big; };
  add(legend(g, all, links, ctx, page, k, { said: slim ? 9 : asides.length }));
  times(page).forEach(add);
  if (!opt.status || ctx.before) add(cast(k, all, ctx, page));
  if (g.source) { const t = wrap('Source: ' + g.source, 12, page - 64, 500, 3); add({ svg: t.map((s, i) => text(32, 8 + i * 16, s, 12, { c: 'var(--mute)' })).join(''), h: 6 + t.length * 16 }); }
  const h = Math.ceil(y + 8), floor = `<rect width="${w}" height="${h}" fill="${k.linear([[0, 'var(--floor)'], [.55, 'var(--floor2)'], [1, 'var(--floor3)']], 0, 0, .8, 1)}"/><rect width="${w}" height="${h}" fill="${k.radial([[0, 'var(--glow)', .95], [1, 'var(--glow)', 0]], .4, .22, .6)}"/>`;
  if (opt.report) Object.assign(opt.report, report, { h, map: Math.round(top + H) }); // how far down the map goes, before what is told below it
  const all_ = `${floor}${zoom ? `<g transform="${zoom.slice(1)}">${header_.svg}</g>` : header_.svg}${scene}${foot}`;
  return `${open(h)}${rtl() ? `<g transform="translate(${w},0)${back()}">${all_}</g>` : all_}${k.defs()}</svg>`;
}
// Whatever they measure or write is in the language of the map. The bare picture is for a page that works with its places, so that one
// always runs from left to right. mirror: the page can show it in a mirror itself, so for a language that is read from the right its
// words and signs are turned back; whether they are stands in the report.
const voiced = draw => (g, opt) => speak(g, () => draw(g, opt), !!(opt && opt.bare && !opt.mirror));
module.exports = { parse, layout: voiced(layout), render: voiced(render), path, conductors, diff, run, fmt, pct, many, mins, ST, esc, css: theme.css, flat: theme.flat, icons: [...new Set([...Object.keys(JOBS), ...Object.keys(IC), 'none', ...brands.names])] };
