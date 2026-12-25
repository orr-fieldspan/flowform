// The way of the work: what is done to it, in which order, and what it is by then. Only facts, no drawing, so that the picture, the
// page and the time rows all count alike.
//
// A stop is a place where something is done to the work, and stops have the numbers 1, 2, 3. Every step is one. Somebody who stands
// on the way without a step is one too, as long as they do one thing there; if they do several, each of their arrows is a stop.
// An arrow of the way says what the work is by then. Behind a gate it says the answer, and the work is what it was before.
// A conductor does not touch the work. It has others do things, so the work goes from one of them to the next, and past the conductor.
// One of those can be a conductor too, with a team of its own: then the work goes past both of them.
const { linkKey, byId, readTime, AGENTS } = require('./parse.js'), { wiring, starts, timed, share, isFlow, isData, WITHIN, QUIET } = require('./walk.js'), { fmt } = require('./time.js');

const PASSED = ['hand', 'wait', 'escalate', 'money'], IN_CHARGE = ['runs', 'assigns', 'calls', 'asks'], THINGS = ['store', 'knowledge', 'trigger', 'end'], DOERS = ['step', 'person', 'role', 'external', ...AGENTS];
// everybody who runs others, and who is said to
const conductors = g => { const runs = new Set(g.links.filter(l => l.type === 'runs').map(l => l.from)); return g.nodes.filter(n => n.a.orchestrator === 'true' || runs.has(n.id)).map(n => n.id); };

// Whom a conductor has do something, in order: everybody it starts and stays in charge of, and whom those have do something in turn,
// everybody who reports back to it, and whoever the work passes in between, from one of them to the next or back to it.
function staff(g, id) {
  const by = byId(g.nodes), lead = new Set(conductors(g)), spread = (begin, next) => { const all = new Set(begin); for (const x of all) for (const y of next(x)) all.add(y); return all; };
  // Who runs it, or runs somebody who does, is above it. To ask one of them something is no order, and what they have others do is their affair
  const above = spread([id], x => g.links.filter(l => l.type === 'runs' && l.to === x && l.from !== id).map(l => l.from)); above.delete(id);
  const links = g.links.filter(l => isFlow(l) && l.from !== l.to && !(above.has(l.to) && l.type !== 'runs')), out = x => links.filter(l => l.from === x && l.to !== id).map(l => l.to);
  // a person who is asked something, or a program that is used, only helps, unless the work goes on from there
  const helps = l => WITHIN.includes(l.type) && !AGENTS.includes(by[l.to].kind) && !links.some(o => o.from === l.to), orders = x => links.filter(l => l.from === x && l.to !== id && IN_CHARGE.includes(l.type) && !helps(l)).map(l => l.to), charge = spread(orders(id), x => (lead.has(x) ? orders(x) : []));
  // who hands it the work in the first place, or hands work to somebody it is in charge of, is its client and not its staff
  const mine = x => x === id || charge.has(x), client = spread([...starts(g), ...above].filter(x => !mine(x)), x => out(x).filter(y => !mine(y)));
  const leads = spread([id, ...charge], x => links.filter(l => l.to === x && l.from !== id && !client.has(l.from)).map(l => l.from)), team = out(id).filter(x => charge.has(x) || (!client.has(x) && links.some(l => l.from === x && l.to === id)));
  const on = [], put = x => { if (on.includes(x) || THINGS.includes(by[x].kind)) return; on.push(x); out(x).filter(y => leads.has(y) && !client.has(y) && !team.includes(y)).forEach(put); }; team.forEach(put);
  return on;
}
// The stage of every conductor with two or more to conduct, the outer ones first: { id, on, runs, in }. on: everybody who stands there,
// runs: those of them whom nobody else there conducts, in: the conductor on whose stage this one stands. One who has a single helper
// needs a stage only when the work does not come by: it is run by somebody itself, or the helper gets the work from somebody else
function stagesOf(g) {
  const by = byId(g.nodes), into = id => g.links.filter(l => isFlow(l) && l.to === id && l.from !== id), aside = ({ id, on }) => {
    const from = into(id).filter(l => !on.includes(l.from)), one = on.find(x => DOERS.includes(by[x].kind)); return one && by[id].kind !== 'step' && from.every(l => l.type === 'runs') && (from.length || into(one).some(l => l.from !== id));
  };
  const all = conductors(g).map(id => ({ id, on: staff(g, id) })).filter(q => q.on.length > 1 || aside(q)), of = byId(all, q => q), deep = q => (q.in ? 1 + deep(of[q.in]) : 0);
  for (const q of all) q.in = (all.filter(o => o.on.includes(q.id) && !q.on.includes(o.id)).sort((a, b) => a.on.length - b.on.length)[0] || {}).id;
  all.sort((a, b) => deep(a) - deep(b));
  for (const q of all.slice().reverse()) if (q.in) of[q.in].on.push(...q.on.filter(id => !of[q.in].on.includes(id)));
  for (const q of all) q.runs = q.on.filter(id => !all.some(o => o.in === q.id && o.on.includes(id)));
  return all;
}

// Two arrows between the same two places make one road: two answers that lead to the same step, two things that are handed over
// together, or a question and later an order. Such a road is called like the first of its `twins`, the stretches that it stands for, and has the arrows of all of them.
// flow(keys): how many of all runs come by on one of these arrows
const each = s => s.twins || [s], takes = (s, key) => each(s).some(t => t.key === key);
function roads(segments, flow = () => 0) {
  const out = new Map();
  for (const s of segments) {
    const at = JSON.stringify([s.from, s.to, s.l.a.via]), twins = out.has(at) ? [...each(out.get(at)), ...each(s)] : null;
    out.set(at, twins ? { ...twins[0], keys: twins.flatMap(t => t.keys), twins, flow: flow(twins.map(t => t.key)) } : s);
  }
  return [...out.values()];
}

// The last arrow of a stretch, with all the waiting on it: before a conductor looks at the work as well as before the next one has it
function arrival(via) {
  const l = via.at(-1), due = via.filter(x => x.a.wait), times = due.map(x => readTime(x.a.wait)); if (!due.some(x => x !== l)) return l;
  return { ...l, a: { ...l.a, wait: due.length < 2 ? due[0].a.wait : times.some(t => t.unknown) ? 'unknown' : `${fmt(times.reduce((sum, t) => sum + (t.v || 0), 0))}${times.some(t => t.guess || t.range) ? '?' : ''}` } };
}

// Returns {
//   segments: [{ key, keys, l, first, via, from, to, name, done, flow }]   the stretches of the way. `via` are its arrows in order, more
//                              than one where the work passes conductors: `l` is the last one with the waiting of all of them, `first` the
//                              one that comes to the conductor, and `keys` has also those that say the same once more. `name` is what the work is there, `done` the stops it
//                              has behind it, `flow` the share of all runs that come by
//   roads: [segments]                                          the same with one for each pair of places, see roads()
//   along(p): [[item, segment]]                                the stretches that run p takes, in its order, each with the item that ends it
//   inTurn(s, o)                                               two segments from the same place part at a conductor, who has them done one after the other
//   flow([keys])                                               the share of all runs that come by on one of these segments or ways back
//   at: { node: number }, on: { arrow: number }                the numbers of the stops, on tiles and on arrows
//   stops: [{ no, id or key }]                                 in the order of a run
//   stages: [{ id, on, runs, in }]                             every conductor with two or more to conduct, see stagesOf()
//   told: [arrows]                                             a conductor tells somebody to start who has the work from somebody else, at least on some runs
//   backs: [segments]                                          the ways on which work is sent back, as it is by then
//   again: [arrows]                                            a step is sent back to itself, so there is no way to draw
// }
// known: { stages, told: [keys] }, for a picture with maps opened in it, where only whoever put it together can tell who leads whom
function path(g, R, known = {}) {
  const by = byId(g.nodes), w = wiring(g), stages = known.stages || stagesOf(g), only = new Set(known.told), stage = byId(stages, q => q.on), hubs = new Set(stages.map(q => q.id));
  const onward = id => g.links.some(l => isFlow(l) && l.from === id);
  // asking somebody or calling a tool is part of what a step does, unless the work goes on from there; so is filing something away
  const moves = l => (isFlow(l) && !(WITHIN.includes(l.type) && !onward(l.to))) || (l.type === 'writes' && onward(l.to));
  const way = g.links.filter(l => moves(l) && l.from !== l.to && !only.has(linkKey(l)));

  // ---- stops ----
  const acts = id => g.links.filter(l => l.from === id && l.type !== 'rework' && l.type !== 'checks' && ((moves(l) && PASSED.includes(l.type)) || (timed(l) && l.type !== 'runs')));
  const stands = n => !QUIET.includes(n.kind) && !hubs.has(n.id) && way.some(l => l.from === n.id || l.to === n.id);
  const tile = new Set(g.nodes.filter(n => stands(n) && (n.kind === 'step' || acts(n.id).length === 1 || (!acts(n.id).length && (timed(n) || n.a.drill || g.links.some(l => l.type === 'runs' && l.to === n.id))))).map(n => n.id));
  const arrow = new Set(g.nodes.filter(n => n.kind !== 'step' && !QUIET.includes(n.kind) && !tile.has(n.id)).flatMap(n => acts(n.id)).filter(l => !hubs.has(l.from) || l.a.ct));
  const { at, on } = count(g, w, tile, arrow), stops = [...Object.entries(at).map(([id, no]) => ({ no, id })), ...Object.entries(on).map(([key, no]) => ({ no, key }))].sort((a, b) => a.no.localeCompare(b.no, 'en', { numeric: true }));

  // ---- stretches: past the conductors, from where the work last was ----
  // Every run tells its own: who hands something back, and where the work is when a conductor gives the next order, is not the same
  // on every way through the gates.
  const touches = l => hubs.has(l.from) || hubs.has(l.to), under = (id, hub) => !!stage[hub] && stage[hub].includes(id), passed = new Set(stages.flatMap(q => q.on)), came = t => t.via.length > 0 && t.via[0].from === t.from, start = from => ({ from, via: [], keys: [] }), again = t => ({ ...t, via: t.via.slice(), keys: t.keys.slice(), spare: t.via.length });
  const plain = byId(), segments = way.filter(l => !touches(l)).map(l => (plain[linkKey(l)] = { from: l.from, via: [l], keys: [linkKey(l)], key: linkKey(l), to: l.to })), told = new Set(g.links.filter(l => only.has(linkKey(l))));
  // when: the arrows of one run, each with its turn. Returns its stretches past conductors, and the arrows that only tell somebody to start
  function follow(when) {
    const here = way.filter(l => when.has(l)), list = [], quiet = [];
    // held: what each conductor has got and not handed on yet, own: what it had in hand before that, last: whom each gave something
    // last, begun: what went from one to another first
    const held = byId(stages, () => []), own = byId(), last = byId(), begun = {};
    // where the work has come to rest by then, when it went on from `id` without a conductor. What waits for more is under way
    const rest = (id, now) => { const out = [], seen = new Set(), go = (x, trail) => { if (seen.has(x)) return; seen.add(x); if (hubs.has(x)) { if (last[x]) go(last[x], trail); return; } const next = here.filter(l => l.from === x && !hubs.has(l.to) && !trail.includes(l.to) && (by[l.to].kind !== 'end' || passed.has(l.to))); if (!next.length) out.push(x); for (const l of next) if (when.get(l) < now) go(l.to, [...trail, x]); }; go(id, []); return out; };
    for (const l of here.filter(touches).sort((a, b) => when.get(a) - when.get(b))) {
      const { from, to } = l, pair = JSON.stringify([from, to]), gives = hubs.has(from) && !under(from, to), before = last[from]; if (gives) last[from] = to;
      // a second arrow to the same one belongs to the first, and knows better what the work is
      const same = gives && begun[pair]; if (same) { for (const t of same.all) { t.keys.push(linkKey(l)); if (l.type !== 'runs' && l.label) t.via[t.via.indexOf(same.l)] = l; } if (l.type !== 'runs' && l.label) same.l = l; continue; }
      // somebody else brings the work, so this one only says when. What it gets, the next one can get as well
      const brings = here.filter(o => o.to === to && !hubs.has(o.from) && !under(o.from, to)); if (gives && brings.length) { quiet.push(l); own[from] ??= brings.map(o => start(o.from)); continue; }
      let some = [start(from)];
      if (hubs.has(from)) {
        // What was handed in goes on, all of it. When nobody has handed in anything, the work is where it came to rest, and when it is
        // on its way to somebody who waits for more, the next one gets what the conductor had in hand
        const fits = [t => came(t) && t.spare == null, came, () => true].find(f => held[from].some(f)) || came, got = held[from].filter(fits), places = got.length || !before ? [] : rest(before, when.get(l)); held[from] = held[from].filter(t => !got.includes(t));
        if (got.length) { some = got; own[from] = got.map(again); } else if (places.length) some = places.map(start); else if (before && own[from]) some = own[from].map(again);
      }
      const all = []; for (const t of some) {
        if (t.from === to && !hubs.has(to)) { if (came(t)) continue; t.from = t.via.length ? t.via[0].from : from; }
        t.via.push(l); t.keys.push(linkKey(l)); all.push(t); (hubs.has(to) ? held[to] : list).push(t);
      }
      if (gives && all.length) begun[pair] = { all, l };
    }
    // Nothing follows on the rest. An order that nobody waited for is no way of the work
    for (const id in held) for (const t of held[id]) if (t.spare != null || hubs.has(t.from) || (!came(t) && !under(t.via.at(-1).from, id))) quiet.push(...t.via.slice(t.spare)); else list.push(t);
    return { list, quiet };
  }
  const turns = p => { const at = new Map(); p.items.forEach((x, i) => { if (x.key && x.times > 0 && !at.has(x.key)) at.set(x.key, i); }); return new Map(way.filter(l => at.has(linkKey(l))).map(l => [l, at.get(linkKey(l))])); };
  const runs = hubs.size ? [...new Set([R.main, ...R.paths])].map(p => [p, turns(p)]) : [], seen = new Set(runs.flatMap(([, when]) => [...when.keys()])), missed = way.filter(l => touches(l) && !seen.has(l)), found = new Map(), ran = new Map();
  if (missed.length) runs.push([null, new Map(way.map(l => [l, (seen.has(l) ? 0 : 1e6) + g.links.indexOf(l)]))]); // what no run comes by is drawn as well
  for (const [p, when] of runs) {
    const { list, quiet } = follow(when), news = l => p || missed.includes(l), mine = new Map(); quiet.filter(news).forEach(l => told.add(l));
    for (const t of list) if (t.via.some(news)) {
      const id = JSON.stringify([t.from, came(t) && linkKey(t.via[0]), t.via.map(l => l.to)]), s = found.get(id) || t, end = linkKey(t.via.at(-1)); if (s !== t) s.keys.push(...t.keys.filter(k => !s.keys.includes(k))); else found.set(id, t);
      mine.set(end, [...(mine.get(end) || []), s]);
    }
    ran.set(p, mine);
  }
  // They have the name of their last arrow. When another one ends with the same order, it has that of the first, by which the work came
  // back to the conductor, whether the map has such an arrow or not
  const names = new Set(g.links.map(linkKey)), used = new Set(segments.map(s => s.key));
  for (const s of found.values()) { const [a, z] = [s.via[0], s.via.at(-1)], own = [linkKey(z), came(s) && linkKey(a)].find(k => k && !used.has(k)); let k = own, n = 1; if (!k) for (k = `${s.from}|hand|${a.from}`; used.has(k) || names.has(k); k = `${s.from}|hand|${a.from}|${n}`) n++; used.add(s.key = k); s.to = z.to; }
  const turn = new Map(); for (const [, when] of runs) for (const l of when.keys()) if (!turn.has(l)) turn.set(l, turn.size);
  segments.push(...[...found.values()].map(s => [s, hubs.has(s.to) ? 1 : 0, turn.get(s.via.at(-1))]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(q => q[0]));
  for (const s of segments) { s.l = arrival(s.via); s.first = s.via.length > 1 && came(s) ? s.via[0] : undefined; }
  // the stretches that one run takes, in its order, each with the item of the run that ends it
  const trips = new Map(), along = p => { if (!trips.has(p)) trips.set(p, p.items.filter(x => x.key && x.times > 0).flatMap(x => ((ran.get(p) || none).get(x.key) || (plain[x.key] ? [plain[x.key]] : [])).map(s => [x, s]))); return trips.get(p); }, none = new Map();

  // ---- what the work is on each stretch, and what has been done to it ----
  const ways = R.paths.slice().sort((a, b) => b.mass - a.mass), shares = [], named = s => (s.via.slice().reverse().find(l => l.label && by[l.from].kind !== 'gate') || {}).label || '';
  for (const p of ways) {
    const has = byId(), name = byId(), often = new Map();
    for (const [x, s] of along(p)) {
      const before = new Set(has[s.from] || []); if (at[s.from]) before.add(s.from); for (const k of s.keys) if (on[k]) before.add(k);
      const is = by[s.from].kind === 'gate' ? name[s.from] || '' : named(s);
      if (!s.done) { s.done = stops.filter(o => before.has(o.id || o.key)); s.name = is; }
      has[s.to] = new Set([...(has[s.to] || []), ...before]); name[s.to] ??= is;
      often.set(s.key, Math.max(often.get(s.key) || 0, Math.min(1, x.times))); // a stretch that only happens in extra rounds counts as often as it happens
    }
    shares.push([p.mass, often]);
  }
  const whole = ways.reduce((t, p) => t + p.mass, 0) || 1, flow = keys => shares.reduce((t, [mass, often]) => t + mass * Math.max(...keys.map(k => often.get(k) || 0)), 0) / whole;
  for (const s of segments) { s.done ??= []; s.name ??= by[s.from].kind === 'gate' ? '' : named(s); s.flow = flow([s.key]); }
  const backs = g.links.filter(l => l.type === 'rework' && l.from !== l.to).map(l => {
    const into = segments.filter(s => s.to === l.from).sort((a, b) => b.flow - a.flow), key = linkKey(l);
    return { key, keys: [key], l, from: l.from, to: l.to, name: '', done: stops.filter(o => o.id === l.from || (into[0] && into[0].done.includes(o))), flow: Math.min(1, into.reduce((t, s) => t + s.flow, 0) || 1) * (share(l.a.p ?? l.a.rework) ?? .2), back: true };
  });
  return { segments, roads: roads(segments, flow), along, inTurn: (s, o) => { const l = s.via.find((l, i) => l !== o.via[i]); return !!l && hubs.has(l.from); }, flow: keys => Math.max(flow(keys), ...backs.filter(s => keys.includes(s.key)).map(s => s.flow)), at, on, stops, stages, told: [...told], backs, again: g.links.filter(l => l.type === 'rework' && l.from === l.to) };
}

// The numbers. They climb in the order of a run. Where it splits, at a gate or because a step hands work to several at once, the
// ways get letters (4a, 4b, and b1, b2 after another split on way b); where they meet again the plain numbers go on.
function count(g, { by, free, leads, groups }, tile, arrow) {
  const at = byId(), on = {}, used = new Set(), here = id => tile.has(id) && !(id in at);
  const flows = id => free(id, used).filter(e => isFlow(e.l) || arrow.has(e.l) || (isData(e.l) && e.l.type === 'writes' && free(e.l.to).some(x => isFlow(x.l)))), onward = e => e.l.type !== 'reads';
  const reach = (id, wall, seen = new Set()) => { if (id !== wall && !seen.has(id)) { seen.add(id); flows(id).filter(onward).forEach(e => reach(e.l.to, wall, seen)); } return seen; };
  const shared = (es, from) => { const sets = es.map(e => reach(e.l.to, from)); return new Set([...new Set(sets.flatMap(s => [...s]))].filter(x => sets.filter(s => s.has(x)).length > 1 && !(from && leads(x, from, used)))); };
  const split = (es, n, suf, stop, met, from) => {
    const meet = shared(es, from), found = new Set(), walls = new Set([...stop, ...meet]); let top = n;
    // a way on which nothing is done needs no letter
    const busy = es.filter(e => arrow.has(e.l) || (!walls.has(e.l.to) && [...reach(e.l.to, from)].some(x => !walls.has(x) && (here(x) || flows(x).some(y => arrow.has(y.l))))));
    es.forEach(e => used.add(e.i));
    es.forEach(e => {
      const k = busy.indexOf(e), s = busy.length < 2 || k < 0 ? suf : !suf || /\d$/.test(suf) ? suf + String.fromCharCode(97 + k) : suf + (k + 1), own = arrow.has(e.l); if (own) on[linkKey(e.l)] = `${n + 1}${s}`;
      top = Math.max(top, n + own, go(e.l.to, n + own, s, walls, found));
    });
    for (const m of found) top = go(m, top, suf, stop, met);
    return top;
  };
  // walks on from `id`; stops at nodes in `stop` and reports them, so that the split around it can carry on from there
  const go = (id, n, suf, stop, met) => {
    if (stop.has(id)) { met.add(id); return n; }
    if (here(id)) at[id] = `${++n}${suf}`;
    const es = flows(id), kind = by[id].kind, away = ['step', 'trigger'].includes(kind) ? es.filter(e => !WITHIN.includes(e.l.type)) : [];
    if (kind === 'gate') return split(es, n, suf, stop, met, id);
    const line = away.length > 1 ? es.filter(e => !away.includes(e)) : es, meet = line.length > 1 && !away.length ? shared(line, id) : new Set(), found = new Set(), wall = new Set([...stop, ...meet]);
    for (const e of line) {
      if (used.has(e.i)) continue;
      used.add(e.i); if (arrow.has(e.l)) on[linkKey(e.l)] = `${++n}${suf}`;
      if (onward(e)) n = go(e.l.to, n, suf, wall, found);
    }
    for (const m of found) { if (stop.has(m)) met.add(m); else n = go(m, n, suf, stop, met); }
    return away.length > 1 ? split(away.filter(e => !used.has(e.i)), n, suf, stop, met, id) : n;
  };
  let n = 0;
  for (const q of groups) n = q.ids.length > 1 ? split(q.ids.flatMap(id => flows(id)), n, '', new Set(), new Set()) : go(q.ids[0], n, '', new Set(), new Set());
  return { at, on };
}
module.exports = { path, roads, each, takes, conductors };
