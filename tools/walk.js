// Every way one run of a map can go. Follows the arrows from the start, splits at each choice, and lists the stretches of time
// that each way is made of, together with what every stretch has to wait for. time.js adds them up.
//
// - A gate is a choice: a run takes one of its ways.
// - Arrows out of a step or a trigger all go at the same time. What the step does itself (calls, asks, reads, writes) comes first.
// - A person, an agent or a system does one thing after another, in file order.
// - Where several arrows meet, the next step waits for all of them that are still on their way.
// - Whoever runs others can order something that is done with the work of somebody else. When a run takes another way at a gate, so
//   that this work never comes, the order comes to nothing.
// - A `back` line sends the run to a step it has already passed. What goes on at the same time because of that step is still done,
//   up to the place where it would wait for the branch that was sent back. A run that came in further on, so that it has not been
//   at that step, goes on from there like any other.
const { FLOW, DATA, byId, facts, endsAs, readTime, readShare, readCount, readMoney } = require('./parse.js');

const PEOPLE = ['person', 'role', 'external'], QUIET = ['trigger', 'gate', 'end'], THINGS = ['store', 'knowledge', 'item', 'queue'];
const WITHIN = ['calls', 'asks', ...DATA], ORDERS = ['runs', 'assigns'];
// A map with more ways than this is walked again, and choices that fewer runs than that take are counted with the most common one
// beside them, until the ways can be counted. The last time only the most common ones are left.
const LIMIT = 1024, RARE = [0, 1 / 64, 1 / 16, 1 / 4, 1];
const isFlow = l => FLOW.includes(l.type), isData = l => DATA.includes(l.type), isOrder = l => ORDERS.includes(l.type);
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
  const by = byId(g.nodes), out = byId(), into = byId(), brings = byId(), back = byId();
  g.links.forEach((l, i) => {
    if (l.type === 'rework') (back[l.from] ??= []).push({ l, i });
    else if (isFlow(l) || (isData(l) && by[l.from].kind !== 'gate' && (timed(l) || l.a.cost || l.type === 'writes'))) (out[l.from] ??= []).push({ l, i });
    if (isFlow(l)) into[l.to] = (into[l.to] || 0) + 1;
  });
  for (const e of Object.values(out).flat()) if (e.l.type !== 'reads') (brings[e.l.to] ??= []).push(e);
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
  return { by, out, into, brings, back, free, reach, leads, groups };
}

// everything that depends on the stretch `start`, itself included
const since = (items, start) => { const s = new Set([start]); for (const i of items) if (i.after.some(a => s.has(a))) s.add(i); return s; };

const NOBODY = { id: null, name: 'nobody', kind: 'system', a: {} };
const performer = (by, n) => (n.a.by === 'nobody' ? NOBODY : n.a.by ? by[n.a.by] : n);

// A stretch of time: `wait` and `ct` are minutes on the clock, `work` is minutes of work, `n` is how often it happens in one run,
// `after` lists the stretches that have to be over first.
function stretches(by, drills, known) {
  let id = 0;
  const cost = (x, m, o, work = x.work, sum = x.cost) => { const r = readMoney(m); if (r.unknown && sum === x.cost) x.openCost = true; const v = (r.v || 0) * (r.hourly ? work / 60 : o && o.times / o.batch); if (v) sum[r.currency] = (sum[r.currency] || 0) + v; };
  const many = a => { const o = Object.fromEntries(['times', 'people', 'batch'].map(k => [k, readCount(a[k]).v || 1])); return { ...o, turns: a.parallel ? Math.ceil(o.times / readCount(a.parallel).v) : o.times }; };
  const empty = more => ({ id: ++id, wait: 0, ct: 0, work: 0, inside: 0, estWait: false, estWork: false, openWait: false, openCost: false, cost: {}, income: {}, ...more }); // open: nobody knows it
  // adds the times written in `a` to a stretch; a day of a person's work is 8 hours, a machine works around the clock
  const put = (x, a, who) => {
    const c = readTime(a.ct), w = readTime(a.wait), o = many(a), ct = (c.v || 0) * o.turns, had = x.work;
    if (who === NOBODY) x.wait += ct;
    else { x.ct += ct; x.work += (PEOPLE.includes(who.kind) ? c.work || 0 : c.v || 0) * o.times * o.people / o.batch; }
    x.wait += (w.v || 0) * o.turns;
    x.estWait ||= w.guess || !!w.range; x.estWork ||= c.guess || !!c.range; x.openWait ||= !!w.unknown;
    cost(x, a.cost, o, x.work - had); // a rate counts for the hours it is written with
    cost(x, a.income, o, x.work - had, x.income);
    return x;
  };
  // An hour of somebody's work costs what their own line says. An agent also costs what its model and its runtime cost.
  const payers = who => { const f = known[who.id] || {}; return [who.a.cost, ...[f.model, f.runtime].map(t => t && t.id && by[t.id].a.cost)].filter(Boolean); };
  const pay = (x, who) => { payers(who).filter(c => readMoney(c).hourly).forEach(c => cost(x, c)); return x; };
  // Time on an arrow is the sender's work and then the wait. The receiver does the work when the sender cannot (a gate, a
  // trigger, a store) or when `runs` says so.
  const idle = n => [...QUIET, ...THINGS].includes(n.kind), senders = l => l.type !== 'runs' && !idle(by[l.from]);
  // Who that is, as a node. The time on a `back` line belongs to whoever does the work again.
  const worker = l => (l.type === 'rework' ? [l.to, l.from].map(id => by[id]).find(n => !idle(performer(by, n))) || by[l.to] : by[senders(l) ? l.from : l.to]);
  const onArrow = (l, more) => {
    const x = empty({ l, ...more }); if (!senders(l)) return put(x, { wait: l.a.wait, times: l.a.times, parallel: l.a.parallel }, NOBODY);
    const who = performer(by, by[l.from]); return pay(put(x, l.type === 'money' && who.kind === 'external' ? { ...l.a, cost: undefined } : l.a, who), who);
  };
  // What stands on the arrows that bring the work counts as if it stood on the line of the node
  const onNode = (n, ls, more) => {
    const x = empty({ at: n, ...more }), who = performer(by, n), child = drills[(known[n.id] || {}).drill];
    if (n.kind === 'step' && n.a.status === 'absent') return x;
    put(x, n.a, who);
    for (const l of ls) if (!isData(l) && !senders(l)) { const had = x.work; put(x, { ...l.a, wait: undefined }, who); if (readMoney(n.a.cost).hourly) cost(x, n.a.cost, null, x.work - had); }
    if (child) { // the map inside: its waiting always counts, its work unless this map states its own
      const o = many(n.a), e = child.expected, own = !!x.ct;
      x.inside = e.wait * o.turns; x.wait += x.inside; x.estWait ||= child.guesses.wait; x.estWork ||= !own && child.guesses.work; x.rolled = !own;
      if (!own) { x.ct = e.clock * o.turns; x.work = e.work * o.times * o.people / o.batch; }
      for (const m of ['cost', 'income']) for (const k in e[m]) x[m][k] = (x[m][k] || 0) + e[m][k] * o.times / o.batch;
    }
    if (x.rolled && Object.keys(child.expected.cost).length) return x; // the map inside says what its work costs
    // its own line is already in when the actor itself stands on the way
    for (const c of payers(who).slice(who === n && n.a.cost ? 1 : 0)) cost(x, c, many(n.a));
    return x;
  };
  // the whole extra round, written on the `back` line itself
  const onBack = (l, more) => { const who = performer(by, worker(l)), x = empty({ l, ...more }); return idle(who) ? put(x, l.a, NOBODY) : pay(put(x, l.a, who), who); };
  return { empty, onArrow, onNode, onBack, worker };
}

function walk(g, drills = {}) {
  const w = wiring(g), s = stretches(w.by, drills, facts(g));
  for (const rare of RARE) { const all = every(g, w, s, rare); if (all) return { ...all, cut: rare > 0, w, worker: s.worker }; }
}
function every(g, w, { empty, onArrow, onNode, onBack }, rare) {
  const { by, into, brings, back, free, leads, reach } = w;
  const reached = new Set(), seen = new Set(), ways = [], todo = [];
  const odd = { again: [], twice: [], astray: [], unsure: [], partly: [], followed: new Set(), starts: null }, note = (list, l) => { if (!list.includes(l)) list.push(l); };

  // One run on its way. `tokens` is work that is about to arrive somewhere, one branch after the other in the order of the file, and
  // `slot` the place in that list where the branch at hand goes on; `holds` are people with more to do once the branch
  // they sent off has come to rest, `first` is the first stretch at each node, `route` the choices made so far. A run that was sent
  // back has `back`, where and by which line, `behind`, the nodes that would wait for that branch, and `left`, what it broke off and where.
  // `moot` are the orders that came to nothing.
  const fresh = { place: [], tokens: [], slot: 0, holds: [], used: new Set(), first: new Map(), items: [], visits: [], route: [], ends: [], branches: [], later: [], rest: [], anew: [], left: [], moot: [], back: null, behind: null, p: 1, mass: 1, unknown: false };
  const copy = s => ({ ...s, tokens: s.tokens.map(t => ({ ...t })), holds: s.holds.map(h => ({ ...h, rest: h.rest.slice() })), used: new Set(s.used), first: new Map(s.first), ...Object.fromEntries(['items', 'visits', 'route', 'ends', 'branches', 'later', 'rest', 'anew', 'left', 'moot'].map(k => [k, s[k].slice()])) });
  // the run splits here: `p` is the share that takes this way, null when the map does not say, `mass` the same with a fair guess for null
  const split = (s, k, p, mass, l) => { const c = copy(s); c.place = [...s.place, k]; if (p == null) c.unknown = true; else c.p *= p; c.mass *= mass; if (l) c.branches.push(l); return c; };
  const add = (s, x) => { s.items.push(x); return x; };
  const rest = (s, hold, after) => { (hold < 0 ? s.rest : s.holds[hold].rest).push(...after); return false; };
  const open = s => s.holds.filter(h => !h.done);

  // Two branches that use the same system do not wait for each other there: a call, a question or a look at data is no meeting point.
  const aside = t => !!t.x && WITHIN.includes(t.x.l.type), together = (s, t) => (aside(t) ? [t] : s.tokens.filter(o => o.at === t.at && !aside(o)));
  const waits = (s, t) => !aside(t) && (into[t.at] || 0) > 1 && [...s.tokens.map(o => o.at), ...open(s).map(h => h.id), ...s.later.flat()].some(id => id !== t.at && leads(id, t.at, s.used) && !leads(t.at, id, s.used));
  // `often` is less than 1 on a side arrow that only some runs take, such as "every second customer rings", and `side` is that arrow
  const send = (s, e, { after, n, hold, prev, side, often = 1 }) => {
    s.used.add(e.i); reached.add(e.i);
    const x = add(s, onArrow(e.l, { after, n: n * often, prev })); s.tokens.splice(s.slot++, 0, { at: e.l.to, x, hold, n: x.n, side: often < 1 ? e.l : side });
    return x;
  };
  // The functions below return true when the run has split and others carry on in its place.
  function leave(s, n, c) {
    const es = free(n.id, s.used), fork = ['step', 'trigger'].includes(n.kind), line = fork ? es.filter(e => WITHIN.includes(e.l.type)) : es, next = line[0];
    const due = (back[n.id] || []).filter(b => !s.used.has(b.i) && (!next || (!fork && line.length < 2) || b.i < next.i));
    if (due.length) return decide(s, n, due, c);
    const often = e => (es.length > 1 ? share(e.l.a.p) ?? 1 : 1);
    if (next) {
      if (es.length > 1) c = { ...c, hold: s.holds.push({ ...c, id: n.id, parent: c.hold, rest: [], sent: c.n * often(next) }) - 1 };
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
    due.forEach(b => { s.used.add(b.i); reached.add(b.i); if (been(b) || before(b)) odd.followed.add(b.l); else note(odd.astray, b.l); });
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
      const each = out.map((e, k) => ({ e, k, p: p[k] == null ? null : p[k] * scale, mass: p[k] == null ? left : p[k] * scale })), most = each.reduce((a, b) => (a && a.mass >= b.mass ? a : b), null);
      const few = x => x !== most && x.mass * s.mass < rare; each.filter(few).forEach(x => { most.p = most.p == null || x.p == null ? null : most.p + x.p; most.mass += x.mass; });
      each.filter(x => !few(x)).forEach(x => { const q = split(s, x.k, x.p, x.mass, x.e.l); send(q, x.e, c); todo.push(q); });
    } else if (more || B < 1) { const q = split(s, 0, 1 - B, 1 - B); if (!leave(q, n, c)) todo.push(q); }
    backs.forEach((b, k) => {
      if (!r[k]) return;
      if (!been(b)) { const q = split(s, out.length + 1 + k, r[k], r[k], gate ? b.l : null); anew(q, b, D, c); todo.push(q); return; }
      const q = split(s, out.length + 1 + k, r[k], r[k], gate ? b.l : null), own = timed(b.l) && add(q, onBack(b.l, { after: [D], n: c.n }));
      if (own) q.visits.push({ node: by[b.l.to], xs: [own], again: true });
      // a run that is already on its way back to somewhere before this branch needs no second reason
      if (s.back && !own && reach(b.l.to).has(s.back.l.from)) { rest(q, c.hold, c.after); todo.push(q); } else goBack(q, { l: b.l, at: D, from: own ? D : s.first.get(b.l.to), end: own || D, max: readCount(b.l.a.max).v }, c.hold);
    });
    return true;
  }
  const before = t => (t.x ? [t.x] : t.after);
  function goBack(s, back, hold) {
    const again = since(s.items, back.from), goesOn = xs => xs.some(x => again.has(x));
    s.back = back; s.behind = new Set([...(s.behind || []), ...reach(back.l.from)]); s.later = [];
    while (hold >= 0) { s.holds[hold].done = true; hold = s.holds[hold].parent; } // comes after this branch, not beside it
    s.tokens = s.tokens.filter(t => goesOn(before(t)) || (s.left.push({ xs: before(t), at: t.at }), false));
    for (const h of open(s)) if (!goesOn([...h.after, ...h.rest])) { h.done = true; s.left.push({ xs: [...h.after, ...h.rest], at: h.id }); }
    if (s.tokens.length || open(s).length) todo.push(s); else ways.push(s);
  }
  // work that comes to a place where it has to wait for the branch that was sent back
  const stuck = (s, t) => { if (aside(t) || !s.behind.has(t.at)) return false; s.left.push({ xs: before(t), at: t.at }); if (t.x) { s.visits.push({ node: by[t.at], xs: [t.x] }); } return true; };
  // the run goes on from a step it has not passed yet, and whatever comes after that step is done from there
  function anew(s, b, D, c) {
    const ahead = reach(b.l.to), up = h => { while (h >= 0 && ahead.has(s.holds[h].id)) h = s.holds[h].parent; return h; };
    s.anew.push(b.i); s.used = new Set([...s.used].filter(i => !ahead.has(g.links[i].from))); s.first = new Map([...s.first].filter(([id]) => !ahead.has(id)));
    const hold = up(c.hold), stays = t => !ahead.has(t.at), slot = s.tokens.slice(0, s.slot).filter(stays).length; s.tokens = s.tokens.filter(stays).map(t => ({ ...t, hold: up(t.hold) })); s.holds.forEach(h => { if (ahead.has(h.id)) h.done = true; });
    s.tokens.splice(slot, 0, { at: b.l.to, x: null, after: [D], hold, n: c.n });
  }
  // Where the work was last handed to whoever gives an order, or to whoever gave them theirs
  const given = (s, id) => { for (let k = s.visits.length; k--;) { const { node, xs, N } = s.visits[k]; if (node.id !== id || !N) continue; if (!xs.length || !xs.every(x => isOrder(x.l))) return N; id = xs[0].l.from; } };
  // The work was to come to `at` by a way that this run has not taken at a gate, since `boss` got it to give orders
  function moot(s, at, boss) {
    const from = given(s, boss), run = from && since(s.items, from), seen = new Set([at]), other = e => !s.used.has(e.i) && !(e.l.to === at && isOrder(e.l));
    const missed = id => brings[id] && brings[id].filter(other).some(({ l: { from: f } }) => (by[f].kind === 'gate' && run.has(s.first.get(f))) || (!seen.has(f) && !!seen.add(f) && missed(f)));
    return !!run && missed(at);
  }
  function arrive(s, t) {
    const at = t.at, node = by[at], here = together(s, t), xs = here.map(t => t.x).filter(Boolean), l = xs.length ? xs[0].l : null, max = k => Math.max(...here.map(o => o[k]));
    const c = { after: xs.length ? xs : here[0].after, n: max('n'), hold: max('hold') }, some = here.filter(o => o.side && o.n < c.n - 1e-9);
    if (some.length) some.forEach(o => note(odd.partly, o.side)); else c.side = here[0].side;
    s.slot = s.tokens.indexOf(here[0]); s.tokens = s.tokens.filter(o => !here.includes(o)); seen.add(at);
    if (xs.length && xs.every(x => isData(x.l))) { s.visits.push({ node, xs, data: true }); return l.type === 'reads' ? rest(s, c.hold, xs) : leave(s, node, c); }
    if (xs.length && xs.every(x => isOrder(x.l)) && !s.first.has(at) && moot(s, at, l.from)) { s.moot.push(...xs); return rest(s, c.hold, xs); }
    if (s.first.has(at) && ['step', 'gate', 'end'].includes(node.kind)) {
      // an answer that comes back to a step that is still busy is fine; anything else leads back to what is already over
      if (node.kind !== 'end' && !open(s).some(h => h.id === at)) xs.forEach(x => note(leads(at, x.l.from) ? odd.again : odd.twice, x.l));
      s.visits.push({ node, xs, again: true }); return rest(s, c.hold, xs);
    }
    const N = add(s, onNode(node, xs.map(x => x.l), { after: c.after, n: c.n }));
    c.after = [N]; if (!s.first.has(at)) s.first.set(at, N);
    s.visits.push({ node, xs, N });
    if (node.kind === 'end') { N.away = endsAs(node) === 'aside'; s.ends.push({ node, N }); return rest(s, c.hold, [N]); }
    return node.kind === 'gate' ? decide(s, node, (back[at] || []).filter(b => !s.used.has(b.i)), c) : leave(s, node, c);
  }
  // What has to be over before the run goes on: not a side thing that only some runs need, and not work that goes on elsewhere,
  // unless there is nothing else.
  const settled = (xs, n) => { const sure = xs.filter(x => x.n > n - 1e-9); return [sure.filter(x => !x.away), sure, xs].find(l => l.length) || []; };
  // Somebody goes on with the next thing on their list, after everything the last one set off has come to rest.
  function resume(s, h) {
    const mine = s.tokens.filter(t => t.hold === s.holds.indexOf(h)), after = settled([...new Set([...h.rest, ...mine.map(t => t.x)])], h.sent);
    h.done = true; s.slot = s.tokens.length; mine.forEach(t => { t.hold = h.parent; });
    // on this way the work has ended, and only another answer would have brought it back to them
    if (!mine.length && after.length && after.every(N => s.ends.some(e => e.N === N)) && moot(s, h.id, h.id)) return rest(s, h.parent, after);
    return leave(s, by[h.id], { after: after.length ? after : h.after, n: h.n, hold: h.parent });
  }
  const begin = (s, ids, after) => ids.forEach(id => s.tokens.push({ at: id, x: null, after, hold: -1, n: 1 }));
  function follow(s) {
    for (;;) {
      if (s.back) s.tokens = s.tokens.filter(t => !stuck(s, t));
      const t = s.tokens.find(x => !waits(s, x)), h = open(s).pop();
      if (t || (!h && s.tokens.length)) { if (arrive(s, t || s.tokens[0])) return; } else if (h) { if (resume(s, h)) return; } else if (s.later.length) begin(s, s.later.shift(), settled(s.rest.splice(0), 1));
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
    kinds.forEach(([id], i) => { const c = split(s, i, p[i], p[i] ?? left, { ...free(id)[0].l, label: '', starts: kinds[i] }); c.later.push([id]); enter(c, k + 1); });
  };
  // steps with nothing before them start together
  if (w.groups.length > 1 && w.groups.every(q => by[q.ids[0]].kind === 'step')) todo.push({ ...copy(fresh), later: [w.groups.map(q => q.ids[0])] }); else enter(fresh, 0);

  while (todo.length) { if (ways.length + todo.length > LIMIT && rare < 1) return null; follow(todo.pop()); }
  // what nobody walked is still on the map
  if (rare) for (let n = -1; n < reached.size; ) { n = reached.size; for (const id of [...starts(g), ...seen]) reach(id).forEach(x => seen.add(x)); g.links.forEach((l, i) => { if (seen.has(l.from)) { reached.add(i); seen.add(l.to); } }); }
  const order = (a, b) => { for (let i = 0; i < a.length && i < b.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };
  return { ways: ways.sort((a, b) => order(a.place, b.place)), odd, reached, seen };
}

module.exports = { walk, wiring, starts, since, performer, timed, isFlow, isData, share, sum, WITHIN, QUIET };
