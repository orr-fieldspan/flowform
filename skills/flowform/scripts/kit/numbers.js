// The numbers a consultant quotes, worked out from the map so that nobody does the sums by hand.
const { tool } = require('./where.js'), { an, many, count, all, labour } = require('./words.js');
const { fmt, share, guess, money, volume } = tool('time.js');

// The share of each path, once for every way the unknown shares could fall: what is left at a gate goes to one of its unknown ways.
// Whatever is summed over the paths is lowest and highest at one of these.
function cases(P) {
  const gates = new Map();
  for (const p of P) for (const l of p.branches) { if (!gates.has(l.from)) gates.set(l.from, new Set()); gates.get(l.from).add(l); }
  let every = [new Map()];
  for (const ways of gates.values()) {
    const open = [...ways].filter(l => share(l.a.p) == null), left = Math.max(0, 1 - [...ways].reduce((t, l) => t + (share(l.a.p) || 0), 0));
    if (open.length && every.length * open.length <= 243) every = every.flatMap(c => open.map(o => new Map([...c, ...open.map(l => [l, l === o ? left : 0])])));
  }
  return every.map(c => P.map(p => p.branches.reduce((t, l) => t * (c.has(l) ? c.get(l) : share(l.a.p) ?? 0), 1)));
}

const PEOPLE = ['person', 'role'], MACHINES = ['store', 'knowledge', 'system', 'agent', 'model', 'supervisor'];
const status = p => (p.end ? p.end.status : 'done'), endOf = p => (p.end ? p.end.id : ''), guessed = p => p.steps.some(s => s.est || s.estWait);
// steps that nobody gave a time for; a machine needs none, and what an outsider sends back is a wait
const open = p => p.items.filter(x => !x.quiet && !MACHINES.includes(x.kind) && !x.ct && !(x.kind === 'external' && x.wait));
const own = p => p.steps.filter(s => PEOPLE.includes(s.kind)), add = (l, f) => l.reduce((t, x) => t + f(x), 0);

// One run on average over every way it can end. Every number is [lowest, highest]; the two differ when a share is unknown.
function average(R) {
  const P = R.paths, C = P.length > 1 ? cases(P) : [[1]];
  const span = f => { const v = C.map(f).filter(x => x != null && isFinite(x)); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
  const mean = (f, keep = () => true) => span(c => { let t = 0, s = 0; P.forEach((p, i) => { if (keep(p)) { t += f(p) * c[i]; s += c[i]; } }); return s ? t / s : null; }), part = keep => mean(p => +keep(p));
  const who = [...new Set(P.flatMap(p => own(p).filter(s => s.work).map(s => s.who)))], names = f => [...new Set(P.flatMap(p => f(p).map(x => x.name)))];
  const ends = [...new Map(P.map(p => [endOf(p), p.end || { id: '', name: 'no end', status: 'done' }])).values()], roughly = P.some(p => p.branches.some(l => guess(l.a.p)));
  return {
    known: P.every(p => p.share != null), untimed: names(p => open(p).filter(x => !x.wait)), unworked: names(p => open(p).filter(x => PEOPLE.includes(x.kind))),
    guessed: roughly || P.some(p => own(p).some(s => s.est)), people: mean(p => add(own(p), s => s.work)), outside: mean(p => add(p.steps.filter(s => s.kind === 'external'), s => s.work)),
    dropped: part(p => status(p) === 'dropped'),
    ends: ends.map(e => { const here = P.filter(p => endOf(p) === e.id), at = p => here.includes(p); return { ...e, share: part(at), roughly: here.some(p => p.branches.some(l => guess(l.a.p))), total: mean(p => p.total, at), guessed: here.some(guessed), open: here.some(p => open(p).some(x => !x.wait)) }; }),
    each: who.map(w => [w, mean(p => add(own(p).filter(s => s.who === w), s => s.work))]),
    cost: [...new Set(P.flatMap(p => Object.keys(p.cost)))].map(k => [k, mean(p => p.cost[k] || 0)]),
    ways: P.map(p => ({ name: way(p, P), share: p.share, total: p.total, work: add(own(p), s => s.work), status: p.end ? p.end.status : 'no end', guessed: guessed(p), open: open(p).some(x => !x.wait) })),
  };
}
const way = (p, P) => { const e = p.end ? p.end.name : 'no end'; return P.filter(q => q.end && p.end && q.end.id === p.end.id).length > 1 && p.branches.length ? `${e} (${p.branches.map(b => b.label || 'no words').join(', ')})` : e; };

const per = x => (x == null ? 'unknown' : x > 0 && x < .01 ? 'under 1%' : `${+(x * 100).toFixed(x < .1 && x > 0 ? 1 : 0)}%`);
const dur = x => (x == null ? 'unknown' : x < .01 ? '0m' : fmt(x));
// "2d 3h", "2d 3h +" when part of it has no time, "not known" when nothing has
const time = x => (x.open ? (x.total[0] < .01 ? 'not known' : range(x.total, dur) + ' +') : range(x.total, dur)) + (x.guessed ? ' est.' : '');
const pad = (s, n) => String(s) + ' '.repeat(Math.max(1, n - String(s).length));
// a month's work: whole hours are as sure as these numbers get
const hours = m => { const h = m / 60; return h < .05 ? '0h' : h < 10 ? `${+h.toFixed(1)}h` : `${Math.round(h)}h`; };
const range = (v, f) => (!v ? 'unknown' : f(v[0]) === f(v[1]) ? f(v[0]) : `${f(v[0])} to ${f(v[1])}`);
const part = v => (!v ? 'unknown' : per(v[0]) === per(v[1]) ? per(v[0]) : v[0] > .001 ? `${per(v[0])} to ${per(v[1])}` : v[1] > .999 ? 'nobody knows' : `up to ${per(v[1])}`);

// everything as plain data: times in minutes of the clock, work in minutes, every number as [lowest, highest]
function data(today, next) {
  const v = volume(today.g.volume, today.g.unit), w = next && (volume(next.g.volume, next.g.unit) || v), one = m => { const { known, ways, each, cost, ...a } = average(m.R); return { all_shares_known: known, ...a, each: Object.fromEntries(each), cost: Object.fromEntries(cost), ways: ways.map(({ name, status, share, total, work, guessed, open }) => ({ name, status, share, total, work, guessed, time_missing: open })) }; };
  return { unit: today.g.unit || 'run', per_month: v && +v.month.toFixed(1), today: one(today), ...(next ? { proposed_per_month: w && +w.month.toFixed(1), proposed: one(next) } : {}) };
}

function table(today, next) {
  const A = average(today.R), v = volume(today.g.volume, today.g.unit), B = next && average(next.R), w = next && (volume(next.g.volume, next.g.unit) || v), unit = today.g.unit || 'run', two = [A, B].filter(Boolean);
  const rows = [['', 'Today', ...(B ? ['Proposed'] : [])]], head = t => rows.push([t]), row = (n, f) => rows.push([n, f(A, v), ...(B ? [f(B, w)] : [])]), est = (s, yes) => s + (yes && !/known|nobody/.test(s) ? ' est.' : '');
  const month = (x, vol) => x && x.map(y => y * vol.month), hand = x => (x == null ? 'unknown' : x < .01 ? '0m' : labour(x)), at = (a, id) => a.ends.find(e => e.id === id), none = a => !a.each.length && a.unworked.length;
  // the same end on both sides, today's first; an end that is called something else in the proposal shows both names
  const ends = [...new Map(two.flatMap(a => a.ends.map(e => [e.id, e]))).values()].map(e => at(A, e.id) || e);
  const NOTE = { dropped: ', dropped', aside: ', set aside' }, tag = e => e.name + (NOTE[e.status] || ''), label = (e, f) => { const x = at(A, e.id), y = B && at(B, e.id); return `  ${x && y && f(x) !== f(y) ? `${f(x)} / ${f(y)}` : f(e)}`; };
  if (ends.length > 1) { head(`Where ${many(unit)} end`); for (const e of ends) row(label(e, tag), a => (at(a, e.id) ? est(part(at(a, e.id).share), at(a, e.id).roughly) : '-')); }
  const goals = ends.filter(e => two.some(a => (at(a, e.id) || {}).status === 'done'));
  if (goals.length) { head('Time from the start until'); for (const e of goals.slice(0, 4)) row(label(e, x => x.name), a => (at(a, e.id) ? time(at(a, e.id)) : '-')); }
  head('Work of your own people');
  row(`  one ${unit}, on average`, a => (none(a) ? 'not known' : est(range(a.people, hand), a.guessed)));
  if (v) {
    row('  a month', (a, x) => (none(a) ? 'not known' : est(range(month(a.people, x), hours), a.guessed)));
    const who = [...new Set(two.flatMap(a => a.each.map(e => e[0])))];
    if (who.length > 1) for (const n of who) row(`    ${n}`, (a, x) => { const e = a.each.find(y => y[0] === n); return range(month(e ? e[1] : [0, 0], x), hours); });
  }
  if (two.some(a => a.outside && a.outside[1])) { head('Work of others'); row(`  one ${unit}, on average`, a => est(range(a.outside, hand), a.guessed)); }
  if (two.some(a => a.cost.length)) {
    const sums = (a, n) => a.cost.map(([k, c]) => range(c.map(y => y * n), y => money({ [k]: y }))).join(' + ') || '-';
    head('What the map says it costs'); row(`  one ${unit}, on average`, a => sums(a, 1)); if (v) row('  a month', (a, x) => sums(a, x.month));
  }
  const width = Math.max(...rows.map(r => r[0].length)) + 2, wide = Math.max(14, ...rows.map(r => (r[1] || '').length)) + 2, notes = [];
  const out = rows.map((r, i) => (i && r.length === 1 ? '\n' : '') + (pad(r[0], width) + r.slice(1).map(c => pad(c, wide)).join('')).trimEnd());
  if (v) notes.push(`A month = the work on one ${unit}, averaged over every way it can end, times ${v.about ? 'about ' : ''}${count(+v.month.toFixed(1), unit)}${v.per === 'month' ? '' : ` (${v.n} a ${v.per}${v.per === 'day' ? ', 21 working days' : ''})`}.`);
  else notes.push(`No work a month: the volume: line has no number like "40 ${many(unit)} a month".`);
  if (two.some(a => !a.known)) notes.push(`Nobody knows some of the shares${two.every(a => !a.known) ? '' : A.known ? ' in the proposal' : ' today'}. A number with "to" in it is the lowest and the highest it can be: ask for the shares before you quote it.`);
  for (const [n, a] of [['today', A], ['in the proposal', B]]) if (a && a.unworked.length) notes.push(`Nobody said how much work these are ${n}, so the real total is higher: ${a.unworked.join('; ')}.`);
  const plus = [...new Set(two.filter(a => a.ends.some(e => goals.some(g => g.id === e.id) && e.open)).flatMap(a => a.untimed))];
  if (plus.length) notes.push(`+ = not all of it, because nobody gave a time for ${plus.join('; ')}.`);
  if (B) notes.push(...compare(today, next, A, B, v, w, goals, unit));
  return [...out, '', ...notes].join('\n');
}

// What may be said about the difference, and what makes the two sides look further apart, or closer, than they are.
function compare(today, next, A, B, v, w, goals, unit) {
  const notes = [], timed = m => Object.fromEntries(m.R.paths.flatMap(p => p.items.filter(x => !x.quiet).map(x => [x.to, x]))), a = timed(today), b = timed(next), mine = x => PEOPLE.includes(x.kind), at = (y, id) => y.ends.find(e => e.id === id);
  const only = (x, y, k, f) => Object.keys(x).filter(i => f(x[i]) && x[i][k] && y[i] && !y[i][k]).map(i => x[i]), names = l => all(l.map(x => `"${x.name}"`)), has = l => `${names(l)} ${l.length > 1 ? 'have' : 'has'}`;
  const late = only(b, a, 'ct', mine), gone = only(a, b, 'ct', mine);
  // a wait that stands on another step than today has moved, it is not new
  const freed = Object.keys(a).filter(i => a[i].wait && !(b[i] && b[i].wait)).map(i => a[i].wait), slow = only(b, a, 'wait', () => true).filter(x => !freed.some(t => Math.abs(t - x.wait) <= .1 * t));
  const month = (x, vol) => x && vol && x[0] * vol.month, sure = A.known && B.known, d = sure && v && w ? month(A.people, v) - month(B.people, w) : null, kept = sure ? A.dropped[0] - B.dropped[0] : 0;
  const both = goals.map(e => [at(A, e.id), at(B, e.id)]).filter(([p, q]) => p && q && p.total && q.total && !p.open && !q.open), sooner = both.some(([p, q]) => q.total[1] < .98 * p.total[0]), later = both.some(([p, q]) => q.total[0] > 1.02 * p.total[1]);
  const gain = [sooner && 'less waiting', kept > .005 && 'work that no longer just stops'].filter(Boolean), saved = kept > .005 && v ? Math.max(1, Math.round(kept * v.month)) : 0;
  if (d != null) notes.push(Math.abs(d) < 30 ? `People spend about the same time. ${gain.length ? `The gain is elsewhere: ${all(gain)}.` : 'Nothing gets faster here and nothing stops less often, so say in words what gets better.'}` : d > 0 ? `Difference: about ${hours(d)} of people's work a month less.` : `Difference: about ${hours(-d)} of people's work a month more. Say what it buys.`);
  if (saved && ((d != null && d < -30) || later)) notes.push(`Work and time go up because about ${count(saved, unit)} a month that just stopped are now carried to an end, the slow ones too. Say that first, or the numbers look like a step back.`);
  else if (saved) notes.push(`About ${count(saved, unit)} a month no longer just stop${saved > 1 ? '' : 's'}. What they turn into is a target, not a saving.`);
  if (late.length) notes.push(`${has(late)} a work time in the proposal and none today, so today looks lighter than it is.`);
  if (gone.length) notes.push(`${has(gone)} a work time today and none in the proposal, so the proposal looks lighter than it is. Find that time before you quote a difference.`);
  if (slow.length) notes.push(`${has(slow)} a wait in the proposal and none today. If ${slow.length > 1 ? 'they lie' : 'it lies'} there today as well, nobody said how long, so do not say that the proposal is faster or slower until you know.`);
  if (d != null && (A.guessed || B.guessed)) notes.push('There are estimates in this, so say "about" and show the page.');
  notes.push(`Set-up time${B.cost.length ? '' : ', running cost'} and the price of a mistake are not on the map. Add them before you promise a saving.`);
  return notes;
}
module.exports = { table, data, average, per, dur, time, range, pad };
