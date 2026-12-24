// Every way one run of a map can go. Follows the arrows from the start, splits at each choice, and lists the stretches of time
// that each way is made of, together with what every stretch has to wait for. time.js adds them up.
//
// - A gate is a choice: a run takes one of its ways.
// - Arrows out of a step or a trigger all go at the same time. What the step does itself (calls, asks, reads, writes) comes first.
// - A person, an agent or a system does one thing after another, in file order.
// - Where several arrows meet, the next step waits for all of them that are still on their way.
// - A `back` line sends the run to a step it has already passed. A run that came in further on, so that it has not been there,
//   goes on from that step like any other.
const { FLOW, DATA, facts, readTime, readShare, readCount, readMoney } = require('./parse.js');

const PEOPLE = ['person', 'role', 'external'], QUIET = ['trigger', 'gate', 'end'], THINGS = ['store', 'knowledge', 'item', 'queue'];
const WITHIN = ['calls', 'asks', ...DATA];
const LIMIT = 1024; // ways counted; the most common come first, so what is left out is rare
const isFlow = l => FLOW.includes(l.type), isData = l => DATA.includes(l.type);
const timed = l => !!(l.a.ct || l.a.wait);
const share = p => readShare(p).v ?? null;
const sum = l => l.reduce((t, x) => t + (x || 0), 0);

const starts = g => {
  const into = new Set(g.links.filter(isFlow).map(l => l.to)), out = new Set(g.links.filter(isFlow).map(l => l.from));
  const some = f => { const s = g.nodes.filter(n => out.has(n.id) && f(n)).map(n => n.id); return s.length && s; };
  // a trigger with an arrow into it is something that happens on the way, not a start
  return some(n => n.kind === 'trigger' && !into.has(n.id)) || some(n => !into.has(n.id)) || some(n => n.kind === 'trigger') || g.links.filter(isFlow).slice(0, 1).map(l => l.from);
};

// How the map hangs together: the arrows out of each node, and who can still be reached over arrows that are not used yet.
function wiring(g) {
  const by = Object.fromEntries(g.nodes.map(n => [n.id, n])), out = {}, into = {}, back = {};
  g.links.forEach((l, i) => {
    if (l.type === 'rework') (back[l.from] ??= []).push({ l, i });
    else if (isFlow(l) || (isData(l) && by[l.from].kind !== 'gate' && (timed(l) || l.a.cost || l.type === 'writes'))) (out[l.from] ??= []).push({ l, i });
    if (isFlow(l)) into[l.to] = (into[l.to] || 0) + 1;
  });
  const free = (id, used) => (out[id] || []).filter(e => !used || !used.has(e.i));
  const reach = (id, used, wall) => {
    const seen = new Set([id]), todo = [id];
    while (todo.length) for (const e of free(todo.pop(), used)) if (e.l.type !== 'reads' && e.l.to !== wall && !seen.has(e.l.to)) { seen.add(e.l.to); todo.push(e.l.to); }
    return seen;
  };
  const leads = (id, to, used) => free(id, used).some(e => e.l.type !== 'reads' && (e.l.to === to || reach(e.l.to, used, id).has(to)));
  // Triggers that lead to the same work, or that each reach an end, are different ways in: one of them starts the run.
  // Other starts belong to the same run and follow each other.
  const groups = [];
  for (const id of starts(g)) {
    const all = reach(id), trigger = by[id].kind === 'trigger', end = [...all].some(x => by[x].kind === 'end');
    const same = trigger && groups.find(q => q.trigger && ([...all].some(x => q.all.has(x)) || (end && q.end)));
    if (same) { same.ids.push(id); all.forEach(x => same.all.add(x)); } else groups.push({ ids: [id], all, trigger, end });
  }
  return { by, out, into, back, free, reach, leads, groups };
}

const NOBODY = { id: null, name: 'nobody', kind: 'system', a: {} };
const performer = (by, n) => (n.a.by === 'nobody' ? NOBODY : n.a.by ? by[n.a.by] : n);

// A stretch of time: `wait` and `ct` are minutes on the clock, `work` is minutes of work, `n` is how often it happens in one run,
// `after` lists the stretches that have to be over first.
function stretches(by, drills, known) {
  let id = 0;
  const cost = (x, m, o, work = x.work) => { const r = readMoney(m); if (!r.v) return; x.cost[r.currency] = (x.cost[r.currency] || 0) + (r.hourly ? r.v * work / 60 : r.v * o.times / o.batch); };
  const many = a => { const o = Object.fromEntries(['times', 'people', 'batch'].map(k => [k, readCount(a[k]).v || 1])); return { ...o, turns: a.parallel ? Math.ceil(o.times / readCount(a.parallel).v) : o.times }; };
  const empty = more => ({ id: ++id, wait: 0, ct: 0, work: 0, inside: 0, estWait: false, estWork: false, cost: {}, ...more });
  // adds the times written in `a` to a stretch; a day of a person's work is 8 hours, a machine works around the clock
  const put = (x, a, who) => {
    const c = readTime(a.ct), w = readTime(a.wait), o = many(a), ct = (c.v || 0) * o.turns, had = x.work;
    if (who === NOBODY) x.wait += ct;
    else { x.ct += ct; x.work += (PEOPLE.includes(who.kind) ? c.work || 0 : c.v || 0) * o.times * o.people / o.batch; }
    x.wait += (w.v || 0) * o.turns;
    x.estWait ||= w.guess || !!w.range; x.estWork ||= c.guess || !!c.range;
    cost(x, a.cost, o, x.work - had); // a rate counts for the hours it is written with
    return x;
  };
  // An hour of somebody's work costs what their own line says. An agent also costs what its model and its runtime cost.
  const payers = who => { const f = known[who.id] || {}; return [who.a.cost, ...[f.model, f.runtime].map(t => t && t.id && by[t.id].a.cost)].filter(Boolean); };
  const pay = (x, who) => { payers(who).filter(c => readMoney(c).hourly).forEach(c => cost(x, c)); return x; };
  // Time on an arrow is the sender's work and then the wait. The receiver does the work when the sender cannot (a gate, a
  // trigger, a store) or when `runs` says so.
  const senders = l => l.type !== 'runs' && ![...QUIET, ...THINGS].includes(by[l.from].kind);
  const onArrow = (l, more) => {
    const x = empty({ l, ...more }); if (!senders(l)) return put(x, { wait: l.a.wait, times: l.a.times, parallel: l.a.parallel }, NOBODY);
    const who = performer(by, by[l.from]); return pay(put(x, l.type === 'money' && who.kind === 'external' ? { ...l.a, cost: undefined } : l.a, who), who);
  };
  const onNode = (n, l, more) => {
    const x = empty({ at: n, ...more }), who = performer(by, n), child = drills[(known[n.id] || {}).drill];
    if (n.kind === 'step' && n.a.status === 'absent') return x;
    put(x, n.a, who);
    if (l && !isData(l) && !senders(l)) { const had = x.work; put(x, { ...l.a, wait: undefined }, who); if (readMoney(n.a.cost).hourly) cost(x, n.a.cost, null, x.work - had); }
    if (child) { // the map inside: its waiting always counts, its work unless this map states its own
      const o = many(n.a), e = child.expected, own = !!x.ct;
      x.inside = e.wait * o.turns; x.wait += x.inside; x.estWait ||= child.guesses.wait; x.estWork ||= !own && child.guesses.work; x.rolled = !own;
      if (!own) { x.ct = e.clock * o.turns; x.work = e.work * o.times * o.people / o.batch; }
      for (const k in e.cost) x.cost[k] = (x.cost[k] || 0) + e.cost[k] * o.times / o.batch;
    }
    if (x.rolled && Object.keys(child.expected.cost).length) return x; // the map inside says what its work costs
    // its own line is already in when the actor itself stands on the way
    for (const c of payers(who).slice(who === n && n.a.cost ? 1 : 0)) cost(x, c, many(n.a));
    return x;
  };
  // the whole extra round, written on the `back` line itself
  const onBack = (l, more) => { const who = performer(by, by[l.from]); return pay(put(empty({ l, ...more }), l.a, who), who); };
  return { empty, onArrow, onNode, onBack, senders };
}

function walk(g, drills = {}) {
  const w = wiring(g), { by, into, back, free, leads, reach } = w, { empty, onArrow, onNode, onBack, senders } = stretches(by, drills, facts(g));
  const reached = new Set(), seen = new Set(), ways = [], todo = [];
  const odd = { again: [], astray: [], unsure: [], starts: null }, note = (list, l) => { if (!list.includes(l)) list.push(l); };

  // One run on its way. `tokens` is work that is about to arrive somewhere, `holds` are people with more to do once the branch
  // they sent off has come to rest, `first` is the first stretch at each node, `route` the choices made so far.
  const fresh = { place: [], tokens: [], holds: [], used: new Set(), first: new Map(), items: [], visits: [], route: [], ends: [], branches: [], later: [], rest: [], anew: [], p: 1, mass: 1, unknown: false };
  const copy = s => ({ ...s, tokens: s.tokens.map(t => ({ ...t })), holds: s.holds.map(h => ({ ...h, rest: h.rest.slice() })), used: new Set(s.used), first: new Map(s.first), ...Object.fromEntries(['items', 'visits', 'route', 'ends', 'branches', 'later', 'rest', 'anew'].map(k => [k, s[k].slice()])) });
  // the run splits here: `p` is the share that takes this way, null when the map does not say, `mass` the same with a fair guess for null
  const split = (s, k, p, mass, l) => { const c = copy(s); c.place = [...s.place, k]; if (p == null) c.unknown = true; else c.p *= p; c.mass *= mass; if (l) c.branches.push(l); return c; };
  const add = (s, x) => { s.items.push(x); return x; };
  const rest = (s, hold, after) => { (hold < 0 ? s.rest : s.holds[hold].rest).push(...after); return false; };
  const open = s => s.holds.filter(h => !h.done);

  // Two branches that use the same system do not wait for each other there: a call, a question or a look at data is no meeting point.
  const aside = t => !!t.x && WITHIN.includes(t.x.l.type), together = (s, t) => (aside(t) ? [t] : s.tokens.filter(o => o.at === t.at && !aside(o)));
  const waits = (s, t) => !aside(t) && (into[t.at] || 0) > 1 && [...s.tokens.map(o => o.at), ...open(s).map(h => h.id), ...s.later.flat()].some(id => id !== t.at && leads(id, t.at, s.used) && !leads(t.at, id, s.used));
  // `often` is less than 1 on a side arrow that only some runs take, such as "every second customer rings"
  const send = (s, e, { after, n, hold, prev, often = 1 }) => {
    s.used.add(e.i); reached.add(e.i);
    const x = add(s, onArrow(e.l, { after, n: n * often, prev })); s.tokens.push({ at: e.l.to, x, hold, n: x.n });
    return x;
  };
  // The functions below return true when the run has split and others carry on in its place.
  function leave(s, n, c) {
    const es = free(n.id, s.used), fork = ['step', 'trigger'].includes(n.kind), line = fork ? es.filter(e => WITHIN.includes(e.l.type)) : es, next = line[0];
    const due = (back[n.id] || []).filter(b => !s.used.has(b.i) && (!next || (!fork && line.length < 2) || b.i < next.i));
    if (due.length) return decide(s, n, due, c);
    const often = e => (es.length > 1 ? share(e.l.a.p) ?? 1 : 1);
    if (next) {
      if (es.length > 1) c = { ...c, hold: s.holds.push({ ...c, id: n.id, parent: c.hold, rest: [] }) - 1 };
      send(s, next, { ...c, often: often(next) });
    } else if (es.length) es.reduce((prev, e) => send(s, e, { ...c, prev, often: often(e) }), null);
    else rest(s, c.hold, c.after);
    return false;
  }
  // a gate, or a step that sends some of its work back
  function decide(s, n, due, c) {
    const gate = n.kind === 'gate', out = gate ? free(n.id, s.used) : [], D = add(s, empty({ after: c.after, n: c.n, split: true }));
    c = { ...c, after: [D] }; s.route.push(D);
    const been = b => timed(b.l) || s.first.has(b.l.to), before = b => leads(b.l.to, n.id), late = b => !been(b) && before(b) && s.anew.filter(i => i === b.i).length < 3;
    due.forEach(b => { s.used.add(b.i); reached.add(b.i); if (!been(b) && !before(b)) note(odd.astray, b.l); });
    const backs = due.filter(b => been(b) || late(b));
    // "all of it, three rounds at most" gets through after the third round
    const said = backs.map(b => { const p = share(b.l.a.p ?? b.l.a.rework); return p === 1 && b.l.a.max ? 1 - 1e-6 : p; });
    if (gate && !out.length && !backs.length) return rest(s, c.hold, c.after);
    const more = gate ? out.length > 0 : free(n.id, s.used).length > 0 || s.tokens.length > 0 || s.later.length > 0 || open(s).some(h => free(h.id, s.used).length > 0);
    // no share: all of it goes back when there is nowhere else to go, otherwise nobody knows how much
    const r = said.map(x => x ?? (more ? 0 : Math.max(0, 1 - sum(said)) / said.filter(y => y == null).length)), B = Math.min(1, sum(r));
    if (more) said.forEach((x, k) => { if (x == null) note(odd.unsure, backs[k].l); });
    if (gate) {
      // what cannot be sent back goes on, so that the shares still add up
      const gone = Math.min(.999, sum(due.filter(b => !backs.includes(b)).map(b => share(b.l.a.p ?? b.l.a.rework)))), p = out.length === 1 && due.length ? [1 - B] : out.map(e => { const v = share(e.l.a.p); return v == null ? null : v / (1 - gone); }), scale = B && sum(p) + B > 1.005 ? 1 - B : 1, left = Math.max(0, 1 - sum(p) * scale - B) / (p.filter(x => x == null).length || 1);
      out.forEach((e, k) => { const q = split(s, k, p[k] == null ? null : p[k] * scale, p[k] == null ? left : p[k] * scale, e.l); send(q, e, c); todo.push(q); });
    } else if (more || B < 1) { const q = split(s, 0, 1 - B, 1 - B); if (!leave(q, n, c)) todo.push(q); }
    backs.forEach((b, k) => {
      if (!r[k]) return;
      if (!been(b)) { const q = split(s, out.length + 1 + k, r[k], r[k], gate ? b.l : null); anew(q, b, D, c); todo.push(q); return; }
      const q = split(s, out.length + 1 + k, r[k], r[k], gate ? b.l : null), own = timed(b.l) && add(q, onBack(b.l, { after: [D], n: c.n }));
      if (own) q.visits.push({ node: by[b.l.to], xs: [own], again: true });
      ways.push({ ...q, back: { l: b.l, at: D, from: own ? D : s.first.get(b.l.to), end: own || D, max: readCount(b.l.a.max).v } });
    });
    return true;
  }
  // the run goes on from a step it has not passed yet, and whatever comes after that step is done from there
  function anew(s, b, D, c) {
    const ahead = reach(b.l.to), up = h => { while (h >= 0 && ahead.has(s.holds[h].id)) h = s.holds[h].parent; return h; };
    s.anew.push(b.i); s.used = new Set([...s.used].filter(i => !ahead.has(g.links[i].from))); s.first = new Map([...s.first].filter(([id]) => !ahead.has(id)));
    const hold = up(c.hold); s.tokens = s.tokens.filter(t => !ahead.has(t.at)).map(t => ({ ...t, hold: up(t.hold) })); s.holds.forEach(h => { if (ahead.has(h.id)) h.done = true; });
    s.tokens.push({ at: b.l.to, x: null, after: [D], hold, n: c.n });
  }
  function arrive(s, t) {
    const at = t.at, node = by[at], here = together(s, t), xs = here.map(t => t.x).filter(Boolean), l = xs.length ? xs[0].l : null, max = k => Math.max(...here.map(o => o[k]));
    const c = { after: xs.length ? xs : here[0].after, n: max('n'), hold: max('hold') };
    s.tokens = s.tokens.filter(o => !here.includes(o)); seen.add(at);
    if (xs.length && xs.every(x => isData(x.l))) { s.visits.push({ node, xs, data: true }); return l.type === 'reads' ? rest(s, c.hold, xs) : leave(s, node, c); }
    if (s.first.has(at) && ['step', 'gate', 'end'].includes(node.kind)) {
      // an answer that comes back to a step that is still busy is fine; anything else leads back to what is already over
      if (node.kind !== 'end' && !open(s).some(h => h.id === at)) xs.forEach(x => note(odd.again, x.l));
      s.visits.push({ node, xs, again: true }); return rest(s, c.hold, xs);
    }
    const N = add(s, onNode(node, l, { after: c.after, n: c.n }));
    c.after = [N]; if (!s.first.has(at)) s.first.set(at, N);
    s.visits.push({ node, xs, N });
    if (node.kind === 'end') { s.ends.push({ node, N }); return rest(s, c.hold, [N]); }
    return node.kind === 'gate' ? decide(s, node, (back[at] || []).filter(b => !s.used.has(b.i)), c) : leave(s, node, c);
  }
  // somebody goes on with the next thing on their list, after everything the last one set off has come to rest
  function resume(s, h) {
    const mine = s.tokens.filter(t => t.hold === s.holds.indexOf(h)), after = [...new Set([...h.rest, ...mine.map(t => t.x)])];
    h.done = true; mine.forEach(t => { t.hold = h.parent; });
    return leave(s, by[h.id], { after: after.length ? after : h.after, n: h.n, hold: h.parent });
  }
  const begin = (s, ids, after) => ids.forEach(id => s.tokens.push({ at: id, x: null, after, hold: -1, n: 1 }));
  function follow(s) {
    for (;;) {
      const t = s.tokens.find(x => !waits(s, x)), h = open(s).pop();
      if (t || (!h && s.tokens.length)) { if (arrive(s, t || s.tokens[0])) return; } else if (h) { if (resume(s, h)) return; } else if (s.later.length) begin(s, s.later.shift(), s.rest.splice(0));
      else { ways.push(s); return; }
    }
  }

  // ---- where a run begins ----
  // ways in that lead to the same place in the same way count as one
  const alike = id => JSON.stringify([by[id].a, ...free(id).map(e => [e.l.to, e.l.type, { ...e.l.a, p: '' }])]);
  const enter = (s, k) => {
    const q = w.groups[k]; if (!q) return s.later.length && todo.push(s);
    const kinds = Object.values(Object.groupBy ? Object.groupBy(q.ids, alike) : q.ids.reduce((o, id) => ((o[alike(id)] ??= []).push(id), o), {}));
    kinds.forEach(ids => ids.slice(1).forEach(id => { seen.add(id); free(id).forEach(e => reached.add(e.i)); }));
    if (kinds.length < 2) { const c = copy(s); c.later.push([kinds[0][0]]); return enter(c, k + 1); }
    const p = kinds.map(ids => { const x = ids.map(id => free(id).map(e => share(e.l.a.p)).find(v => v != null)); return x.some(v => v == null) ? null : sum(x); }), left = Math.max(0, 1 - sum(p)) / (p.filter(x => x == null).length || 1);
    // shares of the ways in that are missing or miss 100%
    if (p.some(x => x == null) || Math.abs(sum(p) - 1) > .005) odd.starts = { ids: kinds.map(ids => ids[0]), known: p.every(x => x != null), sum: sum(p) };
    kinds.forEach(([id], i) => { const c = split(s, i, p[i], p[i] ?? left, { ...free(id)[0].l, label: '' }); c.later.push([id]); enter(c, k + 1); });
  };
  // steps with nothing before them start together
  if (w.groups.length > 1 && w.groups.every(q => by[q.ids[0]].kind === 'step')) todo.push({ ...copy(fresh), later: [w.groups.map(q => q.ids[0])] }); else enter(fresh, 0);

  while (todo.length && ways.length < LIMIT) follow(todo.splice(todo.reduce((k, s, i) => (s.mass > todo[k].mass ? i : k), 0), 1)[0]);
  const order = (a, b) => { for (let i = 0; i < a.length && i < b.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };
  return { ways: ways.sort((a, b) => order(a.place, b.place)), cut: todo.length > 0, odd, reached, seen, w, senders };
}

module.exports = { walk, wiring, starts, performer, timed, isFlow, isData, share, sum, WITHIN, QUIET };
