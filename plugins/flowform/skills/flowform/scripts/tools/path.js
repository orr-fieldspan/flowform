// The way of the work: what is done to it, in which order, and what it is by then. Only facts, no drawing, so that the picture, the
// page and the time rows all count alike.
//
// A stop is a place where something is done to the work, and stops have the numbers 1, 2, 3. Every step is one. Somebody who stands
// on the way without a step is one too, as long as they do one thing there; if they do several, each of their arrows is a stop.
// An arrow of the way says what the work is by then. Behind a gate it says the answer, and the work is what it was before.
// A conductor does not touch the work. It has others do things, so the work goes from one of them to the next, and past the conductor.
const { linkKey, byId, AGENTS } = require('./parse.js'), { wiring, starts, timed, share, isFlow, isData, WITHIN, QUIET } = require('./walk.js');

const PASSED = ['hand', 'wait', 'escalate', 'money'], IN_CHARGE = ['runs', 'assigns', 'calls', 'asks'], THINGS = ['store', 'knowledge', 'trigger', 'end'];
// everybody who runs others, and who is said to
const conductors = g => { const runs = new Set(g.links.filter(l => l.type === 'runs').map(l => l.from)); return g.nodes.filter(n => n.a.orchestrator === 'true' || runs.has(n.id)).map(n => n.id); };

// Whom a conductor has do something, in order: everybody it starts and stays in charge of, everybody who reports back to it, and
// whoever the work passes in between, from one of them to the next or back to it.
function staff(g, id) {
  const by = byId(g.nodes), links = g.links.filter(l => isFlow(l) && l.from !== l.to), calls = links.filter(l => l.from === id);
  // a person who is asked something, or a program that is used, only helps, unless the work goes on from there
  const helps = l => WITHIN.includes(l.type) && !AGENTS.includes(by[l.to].kind) && !links.some(o => o.from === l.to), charge = calls.filter(l => IN_CHARGE.includes(l.type) && !helps(l)).map(l => l.to);
  const out = x => links.filter(l => l.from === x && l.to !== id).map(l => l.to), spread = (begin, next) => { const all = new Set(begin); for (const x of all) for (const y of next(x)) all.add(y); return all; };
  // who hands it the work in the first place, or hands work to somebody it is in charge of, is its client and not its staff
  const mine = x => x === id || charge.includes(x), client = spread(starts(g).filter(x => !mine(x)), x => out(x).filter(y => !mine(y)));
  const leads = spread([id, ...charge], x => links.filter(l => l.to === x && l.from !== id && !client.has(l.from)).map(l => l.from)), team = calls.map(l => l.to).filter(x => charge.includes(x) || (!client.has(x) && links.some(l => l.from === x && l.to === id)));
  const on = [], put = x => { if (on.includes(x) || THINGS.includes(by[x].kind)) return; on.push(x); out(x).filter(y => leads.has(y) && !client.has(y) && !team.includes(y)).forEach(put); }; team.forEach(put);
  return on;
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

// Returns {
//   segments: [{ key, keys, l, from, to, name, done, flow }]   the stretches of the way. `keys` are its arrows, more than one where the
//                              work passes a conductor, `name` is what the work is there, `done` the stops it has behind it, `flow` the
//                              share of all runs that come by
//   roads: [segments]                                          the same with one for each pair of places, see roads()
//   at: { node: number }, on: { arrow: number }                the numbers of the stops, on tiles and on arrows
//   stops: [{ no, id or key }]                                 in the order of a run
//   stages: [{ id, on: [nodes] }]                              every conductor with two or more to conduct, and whom it conducts
//   told: [arrows]                                             a conductor tells somebody to start who already has the work
//   backs: [segments]                                          the ways on which work is sent back, as it is by then
//   again: [arrows]                                            a step is sent back to itself, so there is no way to draw
// }
function path(g, R) {
  const by = byId(g.nodes), w = wiring(g), teams = conductors(g).map(id => ({ id, on: staff(g, id) })).filter(t => t.on.length > 1), stages = teams.filter(t => !teams.some(o => o !== t && o.on.includes(t.id) && !t.on.includes(o.id))), hubs = new Set(stages.map(t => t.id));
  const onward = id => g.links.some(l => isFlow(l) && l.from === id);
  // asking somebody or calling a tool is part of what a step does, unless the work goes on from there; so is filing something away
  const moves = l => (isFlow(l) && !(WITHIN.includes(l.type) && !onward(l.to))) || (l.type === 'writes' && onward(l.to));
  const way = g.links.filter(l => moves(l) && l.from !== l.to);

  // ---- stops ----
  const acts = id => g.links.filter(l => l.from === id && l.type !== 'rework' && l.type !== 'checks' && ((moves(l) && PASSED.includes(l.type)) || (timed(l) && l.type !== 'runs')));
  const stands = n => !QUIET.includes(n.kind) && !hubs.has(n.id) && way.some(l => l.from === n.id || l.to === n.id);
  const tile = new Set(g.nodes.filter(n => stands(n) && (n.kind === 'step' || acts(n.id).length === 1 || (!acts(n.id).length && (timed(n) || n.a.drill || g.links.some(l => l.type === 'runs' && l.to === n.id))))).map(n => n.id));
  const arrow = new Set(g.nodes.filter(n => n.kind !== 'step' && !QUIET.includes(n.kind) && !tile.has(n.id)).flatMap(n => acts(n.id)).filter(l => !hubs.has(l.from) || timed(l)));
  const { at, on } = count(g, w, tile, arrow), stops = [...Object.entries(at).map(([id, no]) => ({ no, id })), ...Object.entries(on).map(([key, no]) => ({ no, key }))].sort((a, b) => a.no.localeCompare(b.no, 'en', { numeric: true }));

  // ---- stretches: past a conductor, from where the work last was ----
  const segments = [], told = [], seg = (from, l, first) => segments[segments.push({ key: linkKey(l), keys: [...(first ? [linkKey(first)] : []), linkKey(l)], l, first, from, to: l.to }) - 1];
  way.forEach(l => { if (!hubs.has(l.from) && !hubs.has(l.to)) seg(l.from, l); });
  const turn = new Map(); for (const p of [R.main, ...R.paths]) for (const x of p.items) if (x.key && !turn.has(x.key)) turn.set(x.key, turn.size);
  const early = l => turn.get(linkKey(l)) ?? 1e6 + g.links.indexOf(l);
  for (const { id: hub } of stages) {
    // where the work comes to rest when it goes on from `id` without the conductor
    const rest = id => { const seen = new Set(); for (let x = id; ;) { seen.add(x); const next = way.find(l => l.from === x && !hubs.has(l.to) && !seen.has(l.to)); if (!next || by[next.to].kind === 'end') return x; x = next.to; } };
    const reports = [], begun = byId(); let last = null;
    for (const l of way.filter(l => l.from === hub || l.to === hub).sort((a, b) => early(a) - early(b))) {
      if (l.to === hub) { reports.push(l); continue; }
      // a second arrow to the same one belongs to the first, and knows better what the work is
      const same = begun[l.to]; if (same) { same.keys.push(linkKey(l)); if (l.type !== 'runs' && l.label) same.l = l; continue; }
      if (way.some(o => o.to === l.to && !hubs.has(o.from))) { told.push(l); last = l.to; continue; }
      const i = reports.shift(), from = i ? i.from : last && rest(last); last = l.to;
      if (from && from !== l.to) begun[l.to] = seg(from, l, i); else if (!i) begun[l.to] = seg(hub, l);
    }
    reports.forEach(l => seg(l.from, l)); // nothing follows on these
  }

  // ---- what the work is on each stretch, and what has been done to it ----
  const mine = key => segments.find(s => s.keys.includes(key)), ways = R.paths.slice().sort((a, b) => b.mass - a.mass), came = [];
  for (const p of ways) {
    const has = byId(), name = byId(), often = new Map();
    for (const x of p.items) {
      const s = x.key && mine(x.key); if (!s || s.key !== x.key) continue;
      const before = new Set(has[s.from] || []); if (at[s.from]) before.add(s.from); if (on[s.key]) before.add(s.key);
      const gate = by[s.from].kind === 'gate', label = s.l.label || (s.first && by[s.first.from].kind !== 'gate' && s.first.label) || '', is = gate ? name[s.from] || '' : label;
      if (!s.done) { s.done = stops.filter(o => before.has(o.id || o.key)); s.name = is; }
      has[s.to] = new Set([...(has[s.to] || []), ...before]); name[s.to] ??= is;
      often.set(s.key, Math.max(often.get(s.key) || 0, Math.min(1, x.times))); // a stretch that only happens in extra rounds counts as often as it happens
    }
    came.push([p.mass, often]);
  }
  const whole = ways.reduce((t, p) => t + p.mass, 0) || 1, flow = keys => came.reduce((t, [mass, often]) => t + mass * Math.max(...keys.map(k => often.get(k) || 0)), 0) / whole;
  for (const s of segments) { s.done ??= []; s.name ??= by[s.from].kind === 'gate' ? '' : s.l.label || ''; s.flow = flow([s.key]); }
  const backs = g.links.filter(l => l.type === 'rework' && l.from !== l.to).map(l => {
    const into = segments.filter(s => s.to === l.from).sort((a, b) => b.flow - a.flow), key = linkKey(l);
    return { key, keys: [key], l, from: l.from, to: l.to, name: '', done: stops.filter(o => o.id === l.from || (into[0] && into[0].done.includes(o))), flow: Math.min(1, into.reduce((t, s) => t + s.flow, 0) || 1) * (share(l.a.p ?? l.a.rework) ?? .2), back: true };
  });
  return { segments, roads: roads(segments, flow), at, on, stops, stages, told, backs, again: g.links.filter(l => l.type === 'rework' && l.from === l.to) };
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
