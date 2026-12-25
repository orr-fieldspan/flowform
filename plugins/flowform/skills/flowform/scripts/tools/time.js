// Time, work and cost of one run. walk.js lists every way a run can go; this file adds each way up.
// - Work adds up. Time on the clock is the longest chain: branches that run side by side count once.
// - A `back` line starts again at the step it leads to, with the same odds. With 30% sent back that is 0.3 + 0.09 + ... = 0.43
//   more rounds, and everything done since that step is done again.
// - The time on top is the time to the first finished end in the file, the way most runs get there.
const { linkKey, guess, readTime, endsAs, byId, plural } = require('./parse.js'), { RATES } = require('./tongue.js');
const { walk, starts, since, performer, timed, isFlow, isData, share, sum, WITHIN, QUIET } = require('./walk.js');

const mins = t => readTime(t).v || 0;
const fmt = m => {
  if (m > 0 && m < 1) return Math.round(m * 60) + 's';
  if (m < 5 && Math.round(m * 60) % 60) return `${Math.floor(Math.round(m * 60) / 60)}m ${Math.round(m * 60) % 60}s`;
  m = Math.round(m);
  if (m < 60) return m + 'm';
  if (m < 1440) return Math.floor(m / 60) + 'h' + (m % 60 ? ` ${m % 60}m` : '');
  const h = Math.round(m / 60), d = Math.floor(h / 24);
  return d < 14 ? d + 'd' + (h % 24 ? ` ${h % 24}h` : '') : Math.round(h / 24) + 'd';
};
// Work is counted in hours, however much it is: a day of work is 8 of them, a day on the clock 24.
const labour = m => (m < 600 ? fmt(m) : `${(+(m / 60).toFixed(m < 6000 ? 1 : 0)).toLocaleString('en-US')}h`);
// Whole percents, because more would look measured. Close to nothing and close to everything the first decimal is what counts,
// and a map whose own shares have decimals (digits) keeps them.
const pct = (p, digits = 0) => { const v = p * 100; return v > 0 && v < .05 ? 'under 0.1%' : v > 99.95 && v < 100 - 1e-9 ? 'over 99.9%' : +v.toFixed(v < 1 || (v > 99 && v < 100) ? 1 : digits) + '%'; };
// { ILS: 1234.5, USD: 0.3 } -> "1,235 ILS + 0.30 USD"
const money = cost => Object.entries(cost || {}).map(([k, v]) => `${v.toLocaleString('en-US', { minimumFractionDigits: v % 1 && v < 100 ? 2 : 0, maximumFractionDigits: v < 100 ? 2 : 0 })} ${k}`).join(' + ');
// what a day, a week or a month adds up to, in words
const sums = t => [t.staff && `${labour(t.staff)} of people's work`, money(t.cost) && `${money(t.cost)} of costs`, money(t.income) && `${money(t.income)} of income`].filter(Boolean);
const many = u => plural(u) || (/[^aeiou]y$/i.test(u) ? u.slice(0, -1) + 'ies' : /(s|x|z|ch|sh)$/i.test(u) ? u + 'es' : u + 's');
// ("2 crews. ~40 new requests a month", "request") -> { n: 40, per: 'month', month: 40, about: true }; null unless the words say
// how many of the unit come in a time, because "180 clients at $20 a month" is no such number
const PER = { day: 21, week: 52 / 12, month: 1, quarter: 1 / 3, year: 1 / 12 }, EVERY = { daily: 'day', weekly: 'week', monthly: 'month', quarterly: 'quarter', yearly: 'year', annually: 'year' };
function volume(text, unit) {
  if (!unit) return null;
  const safe = s => s.replace(/[^\w\s]/g, '\\$&'), num = '(~|about |around |roughly |some )?(\\d[\\d,]*(?:\\.\\d+)?)(k)?(?:\\s*(?:-|–|to|\\.\\.)\\s*(\\d[\\d,]*))?\\s+(?:(?!per\\b)[\\w\'-]+\\s+){0,2}?';
  const m = String(text || '').match(new RegExp(`${num}(?:${safe(many(unit))}|${safe(unit)})\\s*(?:(?:a|an|per|each|every|/)\\s*(?:working\\s+)?(day|week|month|quarter|year)|(daily|weekly|monthly|quarterly|yearly|annually))\\b`, 'i')); if (!m) return RATES.reduce((v, r) => v || rate(String(text || ''), [many(unit), unit].map(s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|'), r), null);
  const val = x => +x.replace(/^\d{1,3}(\.\d{3})+$/, t => t.replace(/\./g, '')).replace(/,/g, ''), n = m[4] ? (val(m[2]) + val(m[4])) / 2 : val(m[2]) * (m[3] ? 1000 : 1), per = EVERY[(m[6] || '').toLowerCase()] || m[5].toLowerCase();
  return { n, per, month: n * PER[per], about: !!m[1] || !!m[4] };
}
// the same in another language, "unas 1.200 solicitudes al mes"
function rate(text, units, { about, group, point, to, ...words }) {
  const mark = group === ',' ? ',' : '[. \\u00a0\\u202f]', num = `\\d{1,3}(?:${mark}\\d{3})+(?!\\d)|\\d+(?:[${point}]\\d+)?`, all = Object.keys(PER);
  const m = text.match(new RegExp(`(?<![\\p{L}\\d])(~\\s?|(?:${about})\\s?)?(${num})(?:\\s?(?:-|–|\\.\\.|${to})\\s?(${num}))?\\s+(?:[\\p{L}'’-]+\\s+){0,2}?(?:${units})(?:\\s+[\\p{L}'’-]+){0,2}?[\\s,]*(?:${all.map(k => `(${words[k]})`).join('|')})(?![\\p{L}\\d])`, 'iu')); if (!m) return null;
  const val = x => +(new RegExp(`${mark}\\d{3}(?!\\d)`).test(x) ? x.replace(new RegExp(mark, 'g'), '') : x.replace(point, '.')), n = m[3] ? (val(m[2]) + val(m[3])) / 2 : val(m[2]), per = all.find((k, i) => m[4 + i]);
  return { n, per, month: n * PER[per], about: !!m[1] || !!m[3] };
}
// minutes of work that your own people do for one run, on average over every way it can end; null when a share is unknown
const people = R => (R.paths.length && R.paths.every(p => p.share != null) ? R.expected.staff : null);
const SHOWN = 64; // ways listed one by one; every way counts in the shares and averages

// drills: { "bot.flow": run } for steps with `drill:`
function run(g, drills = {}) {
  const { ways, cut, odd, reached, seen, w, worker } = walk(g, drills), by = w.by;
  const paths = loops(ways, odd, w.reach).map(x => total(x));

  // ---- what one way adds up to ----
  function total(x) {
    const t = schedule(x), { over } = t, n = i => x.n.get(i), rank = e => ['aside', 'done', 'dropped'].indexOf(endsAs(e.node));
    // a run is over when it has reached the last of its ends. An end that only some runs reach does not hold up the rest, and
    // neither does work that goes on elsewhere, on a branch that ends `aside`
    const sure = x.ends.filter(e => e.N.n >= 1), here = sure.filter(e => rank(e)), ends = [here, sure, x.ends].find(l => l.length) || [], late = (a, b) => (over.get(b) > over.get(a) ? b : a);
    const last = ends.length ? ends.map(e => e.N).reduce(late) : x.items.length ? x.items.reduce(late) : null, end = ends.reduce((a, b) => (!a || rank(b) > rank(a) || (rank(b) === rank(a) && over.get(b.N) > over.get(a.N)) ? b : a), null);
    const { chain, busy } = longest(x, last, t), all = last ? over.get(last) : 0, again = new Map();
    for (const [f, rows] of x.extra) for (const [key, e] of rows) { const on = e.on && chain.has(f), have = again.get(key); if (have) { e.n.forEach((k, i) => { have.n[i] += k; }); have.on ||= on; } else again.set(key, { ...e, n: e.n.slice(), on }); }
    const stretches = [...x.items.map(i => [i, n(i)]), ...[...again.values()].flatMap(e => parts(e.v).map((i, k) => [i, e.n[k]]))], adds = m => { const out = {}; for (const [i, k] of stretches) for (const c in i[m]) out[c] = (out[c] || 0) + i[m][c] * k; return out; };
    const open = k => [...new Set(stretches.filter(([i, n]) => i[k] && n).map(([i]) => (i.at || by[i.l.to]).name))];
    const clock = new Map(x.items.map(i => [i.id, [t.begun.get(i), over.get(i)]]));
    const items = listed(x, chain, i => clock.get(i.id), again), staff = items.filter(i => ['person', 'role'].includes(i.kind));
    return {
      end: end && { id: end.node.id, name: end.node.name, status: endsAs(end.node) }, items, steps: items.filter(i => i.wait || i.ct),
      marks: x.visits.filter(v => v.N && v.node.a.mark).map(v => ({ name: v.node.a.mark, at: over.get(v.N) })).sort((a, b) => a.at - b.at),
      work: sum(stretches.map(([i, k]) => i.work * k)), staff: sum(staff.map(i => i.work)), wait: Math.max(0, all - busy), total: all, cost: adds('cost'), income: adds('income'),
      share: x.unknown ? null : x.p, atMost: Math.min(1, x.p), mass: x.mass, branches: x.branches, untimed: untimed(x, items),
      // what the map calls unknown: before whom the work waits for nobody knows how long, and whose work costs nobody knows what
      unwaited: open('openWait'), unpriced: open('openCost'),
    };
  }
  // The time table in run order. Extra rounds are added to the row they repeat; a step that only happens in extra rounds gets a
  // row of its own, after the choice that sends runs back.
  function listed(x, chain, when, again) {
    const list = x.visits.flatMap(v => rows(v, i => x.n.get(i), i => chain.has(i), when).map(r => ({ r, at: (v.N || v.xs[v.xs.length - 1]).id }))), same = new Map(list.map(q => [`${q.r.key} ${q.r.name}`, q.r]));
    for (const e of again.values()) for (const r of rows(e.v, i => e.n[parts(e.v).indexOf(i)], () => e.on, () => when(e.at))) {
      const have = same.get(`${r.key} ${r.name}`);
      if (!have) { same.set(`${r.key} ${r.name}`, r); list.push({ r, at: e.at.id + .5 }); } else for (const k of ['wait', 'inside', 'ct', 'work', 'times', 'turns']) have[k] += r[k];
    }
    return list.sort((a, b) => a.at - b.at).map(q => q.r);
  }
  // The rows for one arrival: two when the sender and the receiver both have work there.
  function rows({ node, xs, N, data }, n, on, when) {
    const who = performer(by, node), link = x => x && x.l;
    const row = (parts, l, more) => {
      const add = k => sum(parts.map(i => i[k] * n(i))), w = parts.find(i => i.ct) || parts[parts.length - 1], from = w.l && w.ct ? worker(w.l) : null, p = from ? performer(by, from) : who, ct = add('ct'), wait = add('wait');
      return {
        from: l ? l.from : null, to: node.id, key: l ? linkKey(l) : null, link: l || null, name: !from ? node.name : l.type === 'rework' ? `${from.name} again` : from.kind === 'step' ? from.name : l.label || from.name, who: p.name, kind: p.kind, doer: p.id, mark: node.a.mark,
        begin: Math.min(...parts.map(i => when(i)[0])), over: Math.max(...parts.map(i => when(i)[1])), // on the clock, minutes after the start
        wait, inside: add('inside'), ct, work: add('work'), rolled: parts.some(i => i.rolled), times: n(w), turns: n(parts.find(i => i.wait) || w),
        est: parts.some(i => i.ct && i.estWork), estWait: parts.some(i => i.wait && i.estWait), // marked as a guess: the work, the wait
        waitAfter: !!(from && ct && wait), meanwhile: parts.some(i => i.wait || i.ct) && !parts.some(i => (i.wait || i.ct) && on(i)), quiet: QUIET.includes(node.kind) || !!(l && toolCall(g, l)), ...more,
      };
    };
    if (data) return xs.filter(x => timed(x.l)).map(x => row([x], x.l, { quiet: false }));
    if (!xs.length) return QUIET.includes(node.kind) && !(N.wait || N.ct) ? [] : [row([N], null)];
    if (!N) return xs.map(x => row([x], x.l));
    if (xs.length === 1 && !(xs[0].ct && N.ct)) return [row([xs[0], N], link(xs[0]))];
    // the sender's work, then the wait and the receiver's work
    if (xs.length === 1) return [row([{ ...xs[0], wait: 0, estWait: false }], xs[0].l, { times: n(xs[0]), turns: 1, ct: xs[0].ct * n(xs[0]), work: xs[0].work * n(xs[0]), meanwhile: !on(xs[0]), over: when(xs[0])[0] + xs[0].ct * n(xs[0]) }), row([N], xs[0].l, { begin: when(xs[0])[0] + xs[0].ct * n(xs[0]), wait: N.wait * n(N) + xs[0].wait * n(xs[0]), estWait: (!!N.wait && N.estWait) || (!!xs[0].wait && xs[0].estWait), turns: n(xs[0].wait ? xs[0] : N) })];
    return [...xs.map(x => row([x], x.l)), ...(N.wait || N.ct ? [row([N], null)] : [])];
  }
  // People whose work has no time on the map. Machines are left out, and so are people who are only asked something.
  function untimed(x, items) {
    const names = x.visits.filter(({ node: n, N, data, xs }) => {
      const who = performer(by, n); if (data || !N || QUIET.includes(n.kind) || !['person', 'role'].includes(who.kind) || n.a.status === 'absent') return false;
      const has = N.ct || n.a.ct || x.items.some(i => i.l && i.l.a.ct && worker(i.l) === n);
      const asked = xs.length && xs.every(i => i.l.type === 'asks'), elsewhere = n.kind !== 'step' && items.some(i => i.who === who.name && i.ct);
      return readTime(n.a.ct).unknown || !(has || asked || elsewhere);
    });
    return [...new Set(names.map(v => v.node.name))];
  }

  // ---- all ways together ----
  const done = paths.filter(x => !x.end || x.end.status === 'done'), often = l => l.reduce((a, b) => (!a || b.mass > a.mass ? b : a), null);
  const main = often(g.nodes.map(n => done.filter(p => p.end && p.end.id === n.id)).find(p => p.length) || done) || often(paths) || { steps: [], items: [], marks: [], work: 0, staff: 0, wait: 0, total: 0, cost: {}, income: {}, share: 1, atMost: 1, mass: 1, untimed: [], unwaited: [], unpriced: [], branches: [] };
  const known = l => l.every(x => x.share != null), whole = sum(paths.map(x => x.mass)) || 1, mean = (l, f) => sum(l.map(x => f(x) * x.share)) / (sum(l.map(x => x.share)) || 1);
  const part = status => { const l = paths.filter(x => x.end && x.end.status === status); return known(l) ? sum(l.map(x => x.share)) / whole : null; };
  const kinds = m => [...new Set(paths.flatMap(x => Object.keys(x[m])))], dropped = part('dropped');
  // without all the shares there is an average only when every way takes the same
  const weighed = known(paths) || [x => x.work, x => x.staff, x => x.wait, x => x.total, ...['cost', 'income'].flatMap(m => kinds(m).map(k => x => x[m][k] || 0))].every(f => paths.every(x => Math.abs(f(x) - f(paths[0])) < 1e-9));
  const expect = f => (known(paths) ? mean(paths, f) : f(main));
  const each = (m, f) => Object.fromEntries(kinds(m).map(k => [k, f(k)])), expected = { work: expect(x => x.work), staff: expect(x => x.staff), wait: expect(x => x.wait), clock: expect(x => x.total - x.wait), cost: each('cost', k => expect(x => x.cost[k] || 0)), income: each('income', k => expect(x => x.income[k] || 0)) };
  const load = volume(g.volume, g.unit), top = paths.length > SHOWN ? new Set(paths.slice().sort((a, b) => b.mass - a.mass).slice(0, SHOWN)) : null;
  const again = g.links.some(l => l.type === 'rework' && guess(l.a.rework ?? l.a.p)), guesses = { work: again || paths.some(x => x.steps.some(y => y.est)), wait: again || paths.some(x => x.steps.some(y => y.estWait)) };
  return {
    guesses, guessed: guesses.work || guesses.wait, digits: g.links.some(l => /\d\.\d/.test(l.a.p || '')) ? 1 : 0,
    paths: top ? paths.filter(x => top.has(x)) : paths, ways: paths.length, cut, main,
    // shares of all runs; null when the map does not say
    finishes: dropped == null ? null : 1 - dropped, aside: part('aside'), dropped: paths.some(x => x.end && x.end.status === 'dropped'), endless: paths.some(x => !x.end),
    average: done.length > 1 && known(done) ? { total: mean(done, x => x.total), work: mean(done, x => x.work), wait: mean(done, x => x.wait) } : null,
    // what a parent map takes from this one: per run over every outcome, or the main way when there is no average (`weighed` is false)
    expected, weighed,
    // what all runs of a day, a week or a month add up to, when `volume:` says how many there are and there is an average
    per: load && load.per, load: load && weighed ? { ...load, work: expected.work * load.n, staff: expected.staff * load.n, cost: each('cost', k => expected.cost[k] * load.n), income: each('income', k => expected.income[k] * load.n) } : null,
    rework: g.links.filter(l => l.type === 'rework' && (l.a.rework || l.a.p)),
    missed: g.links.filter((l, i) => (timed(l) || l.a.cost || l.a.income) && !reached.has(i) && l.type !== 'rework'), unseen: g.nodes.filter(n => !seen.has(n.id)), odd, reached: g.links.filter((l, i) => reached.has(i)),
    order: number(g, w), names: byId(g.nodes, n => n.name),
  };
}

// The way of another version, B, that goes like the main way of A: to the same end, and as far as there is one from the same start and
// by the same answers. Before and after are compared like with like, also when a change makes another way the most common one.
function alike(A, B) {
  const { end, branches } = A.main, start = (o, l) => o.starts.some(id => l.starts.includes(id)), answer = (o, l) => o.to === l.to || (!!o.label && o.label === l.label);
  const like = p => sum(p.branches.flatMap(l => branches.map(o => (o.starts && l.starts ? (start(o, l) ? 1 : -1) : o.starts || l.starts || o.from !== l.from ? 0 : answer(o, l) ? 1 : -1))));
  const near = B.paths.filter(p => end && p.end && p.end.id === end.id).map(p => [p, like(p)]).sort(([p, a], [q, b]) => b - a || q.mass - p.mass)[0]; return near ? near[0] : B.main;
}
// The run from before a change, with the way on top that goes like the main one of now
const against = (was, now) => was && { ...was, main: alike(now, was) };

// ---- when each stretch begins and is over ----
// `delay` is the time of the extra rounds that come before a stretch, `body` leaves out whatever was over before
function schedule(x, body) {
  const begun = new Map(), over = new Map();
  for (const i of x.items) {
    if (body && !body.has(i)) continue;
    // several arrows out of one step leave at the same time, but their sender does the work on them one by one
    const ready = Math.max(0, ...i.after.map(a => over.get(a) || 0)), queue = i.prev ? begun.get(i.prev) + i.prev.ct * i.prev.n : 0;
    begun.set(i, Math.max(ready, queue)); over.set(i, begun.get(i) + (x.delay.get(i) || 0) + (x.moot.includes(i) ? 0 : (i.wait + i.ct) * i.n));
  }
  return { begun, over };
}
// The chain of stretches that decides when the run is over, and how much of it is work. Everything else happens meanwhile.
function longest(x, last, { begun, over }) {
  const chain = new Set(), is = (a, b) => Math.abs(a - b) < 1e-9; let busy = 0;
  for (let i = last, part = false; i; ) {
    chain.add(i); busy += i.ct * i.n; if (!part) busy += x.busy.get(i) || 0;
    const pre = i.after.find(a => over.has(a) && is(over.get(a), begun.get(i)));
    part = !pre && !!i.prev && begun.get(i) > 0; i = part ? i.prev : pre;
  }
  return { chain, busy };
}

// ---- loops ----
// A run that is sent back starts again at `from` with the same odds, so whoever gets through has been round r / (1 - r) times on
// average, or r + r² + ... up to `max` rounds. The extra rounds are over before the last one begins. The loop that begins last is
// settled first, and of several that begin at the same place the one that is decided first, so a loop inside another one is already
// counted when the outer one repeats it.
function loops(ways, odd, reach) {
  odd.endless = []; odd.idle = []; // sent back every time; sent back to do nothing that has a time
  let live = ways.map(x => ({ ...x, has: new Set(x.items), n: new Map(x.items.map(i => [i, x.moot.includes(i) ? 0 : i.n])), delay: new Map(), busy: new Map(), extra: new Map() }));
  const known = byId(), ahead = id => (known[id] ??= reach(id));
  // one loop for each `back` line and each time a run gets to its first step, whatever was chosen on the way from there
  const todo = []; for (const { back: q } of live) if (q) { const t = todo.find(t => t.l === q.l && t.from === q.from); if (t) { t.at.add(q.at); t.no = Math.min(t.no, q.at.id); } else todo.push({ ...q, at: new Set([q.at]), no: q.at.id }); }
  for (const { from, at, l, max } of todo.sort((a, b) => b.from.id - a.from.id || a.no - b.no)) {
    // a run that broke off before it came to this decision, because another branch was sent back, says nothing about it
    const sent = live.filter(x => x.back && x.back.from === from && x.back.l === l), passed = x => x.route.some(d => at.has(d)), brokeOff = x => { const s = x.left.length && !passed(x) && since(x.items, from); return s && x.left.some(t => ahead(t.at).has(l.from) && t.xs.some(i => s.has(i))); };
    const on = live.filter(x => x.has.has(from) && !sent.includes(x) && !brokeOff(x)), lost = sum(sent.map(x => x.mass)), all = lost + sum(on.map(x => x.mass));
    live = live.filter(x => !sent.includes(x));
    if (all - lost < 1e-9) { if (!odd.endless.includes(l)) odd.endless.push(l); if (!live.length) live.push({ ...sent[0], back: null }); continue; }
    const r = lost / all, past = sum(on.filter(passed).map(x => x.mass)) / all, one = round(sent, lost, from); let runs = 1, rounds = 0;
    if (max) for (let k = 1, q = r; k <= max && q > 1e-12; k++, q *= r) { runs += q; rounds += k * q; }
    if (one.idle && !odd.idle.includes(l)) odd.idle.push(l);
    for (const x of on) {
      // how much more often a run takes this way, and how many rounds it has done by then; after the last round nobody is sent back
      const forced = max && past && passed(x) ? r ** (max + 1) / past : 0, f = max ? runs + forced : 1 / (1 - r), c = max ? (rounds + max * forced) / f : r / (1 - r);
      repeat(x, one, from, c);
      x.mass *= f; x.p *= f;
    }
  }
  return live;
}
// One round of a loop, on average over the ways that are sent back: how long it takes, how much of that is work, and everything that
// is done in it. The same thing done on two ways is one row, told apart by where the run was and how it got there.
const numbers = new WeakMap(); let last = 0;
const num = o => { if (!numbers.has(o)) numbers.set(o, ++last); return numbers.get(o); };
const parts = v => (v.N ? [...v.xs, v.N] : v.xs), same = v => `${num(v.node)}:${v.xs.map(x => num(x.l))}${v.N ? '' : ' no'}${v.data ? ' data' : ''}`;
function round(sent, lost, from) {
  const one = { time: 0, busy: 0, idle: false, rows: new Map(), own: new Map() };
  const row = (key, v, q) => { if (!one.rows.has(key)) one.rows.set(key, { v, q, n: parts(v).map(() => 0), on: false }); return one.rows.get(key); };
  for (const q of sent) {
    // a time on the `back` line is the whole extra round; otherwise everything done since `from` is done again
    const w = q.mass / lost, end = q.back.end, body = from.split ? new Set([from, end]) : since(q.items, from), t = schedule(q, body), { chain, busy } = longest(q, end, t);
    one.time += w * t.over.get(end); one.busy += w * busy; if (![...body].some(i => i.wait || i.ct || i.work)) one.idle = true;
    for (const v of q.visits) parts(v).forEach((i, k) => {
      if (!body.has(i)) return; const key = same(v), e = row(key, v, q), n = w * q.n.get(i);
      e.n[k] += n; if (chain.has(i)) e.on = true;
      if (!one.own.has(i)) one.own.set(i, []); one.own.get(i).push({ key, k, n });
    });
    for (const [f, rows] of q.extra) if (body.has(f)) for (const [key, x] of rows) { const e = row(key, x.v, q); x.n.forEach((n, k) => { e.n[k] += w * n; }); if (x.on && chain.has(f)) e.on = true; }
  }
  return one;
}
// Adds `c` such rounds to a way. What it shares with the ways that were sent back is simply done more often; the rest gets rows of
// its own, behind the choice where they went another way.
function repeat(x, one, from, c) {
  const mine = new Map(), all = x.extra.get(from) || new Map(), fork = q => q.route.filter(d => x.has.has(d)).pop();
  for (const i of x.items) for (const { key, k, n } of one.own.get(i) || []) { x.n.set(i, x.n.get(i) + c * n); mine.set(`${key} ${k}`, (mine.get(`${key} ${k}`) || 0) + n); }
  for (const [key, e] of one.rows) {
    const n = e.n.map((n, k) => { const left = n - (mine.get(`${key} ${k}`) || 0); return left > 1e-9 * n ? c * left : 0; }); if (!n.some(Boolean)) continue;
    const have = all.get(key); if (have) { n.forEach((v, k) => { have.n[k] += v; }); have.on ||= e.on; } else all.set(key, { v: e.v, at: fork(e.q), n, on: e.on });
  }
  x.extra.set(from, all);
  for (const [k, v] of [['delay', one.time], ['busy', one.busy]]) x[k].set(from, (x[k].get(from) || 0) + c * v);
}

// ---- step numbers ----
// 1, 2, 3, then a and b after a split (4a, 4b), b1 and b2 after a split inside branch b. A split is a gate, a step whose arrows
// go at the same time, or several ways in. Where the branches meet again the plain numbers resume.
// Everything that takes time has a number, and so has every hand-over; fetching data, filing it or calling a tool without a time
// of its own is part of the step that does it.
const toolCall = (g, l) => l.type === 'calls' && !timed(l) && !g.links.some(x => isFlow(x) && x.from === l.to);
function number(g, { by, free, leads, groups }) {
  const num = {}, used = new Set();
  const flows = id => free(id, used).filter(e => (isFlow(e.l) && !toolCall(g, e.l)) || (e.l.type === 'writes' && free(e.l.to).some(x => isFlow(x.l))) || (isData(e.l) && timed(e.l)));
  const onward = e => e.l.type !== 'reads'; // whoever is only read from does nothing next
  const reach = (id, wall, seen = new Set()) => { if (id !== wall && !seen.has(id)) { seen.add(id); flows(id).filter(onward).forEach(e => reach(e.l.to, wall, seen)); } return seen; };
  const shared = (es, from) => { const sets = es.map(e => reach(e.l.to, from)); return new Set([...new Set(sets.flatMap(s => [...s]))].filter(x => sets.filter(s => s.has(x)).length > 1 && !(from && leads(x, from, used)))); };
  const split = (es, n, suf, stop, met, from) => {
    const meet = shared(es, from), here = new Set(); let top = n;
    es.forEach(e => used.add(e.i));
    es.forEach((e, k) => {
      const s = es.length < 2 ? suf : !suf || /\d$/.test(suf) ? suf + String.fromCharCode(97 + k) : suf + (k + 1);
      num[e.i] = `${n + 1}${s}`;
      top = Math.max(top, go(e.l.to, n + 1, s, new Set([...stop, ...meet]), here));
    });
    for (const m of here) top = go(m, top, suf, stop, met);
    return top;
  };
  // walks on from `id`; stops at nodes in `stop` and reports them, so the enclosing split can carry on from there
  const go = (id, n, suf, stop, met) => {
    if (stop.has(id)) { met.add(id); return n; }
    const es = flows(id), kind = by[id].kind, away = ['step', 'trigger'].includes(kind) ? es.filter(e => !WITHIN.includes(e.l.type)) : [];
    if (kind === 'gate') return split(es, n, suf, stop, met, id);
    const line = away.length > 1 ? es.filter(e => !away.includes(e)) : es, meet = line.length > 1 && !away.length ? shared(line, id) : new Set(), here = new Set(), wall = new Set([...stop, ...meet]);
    for (const e of line) {
      if (used.has(e.i)) continue;
      used.add(e.i);
      if (by[e.l.to].kind === 'gate' && !e.l.label && !timed(e.l)) { n = go(e.l.to, n, suf, wall, here); continue; }
      num[e.i] = `${++n}${suf}`;
      if (onward(e)) n = go(e.l.to, n, suf, wall, here);
    }
    for (const m of here) { if (stop.has(m)) met.add(m); else n = go(m, n, suf, stop, met); }
    return away.length > 1 ? split(away.filter(e => !used.has(e.i)), n, suf, stop, met, id) : n;
  };
  let n = 0;
  for (const q of groups) n = q.ids.length > 1 ? split(q.ids.flatMap(id => flows(id)), n, '', new Set(), new Set()) : go(q.ids[0], n, '', new Set(), new Set());
  return Object.fromEntries(Object.entries(num).map(([i, v]) => [linkKey(g.links[i]), v]));
}

module.exports = { guess, run, alike, against, mins, fmt, labour, money, sums, share, pct, many, volume, people, starts };
