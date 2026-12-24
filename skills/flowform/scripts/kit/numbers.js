// The numbers a consultant quotes, worked out from the map so that nobody does the sums by hand.
const { tool } = require('./where.js'), { an, many, all, labour } = require('./words.js');
const { fmt, share } = tool('time.js');

const PER = { day: 21, week: 52 / 12, month: 1, quarter: 1 / 3, year: 1 / 12 };
const EVERY = { daily: 'day', weekly: 'week', monthly: 'month', quarterly: 'quarter', yearly: 'year', annually: 'year' };
// "Landscaper, 2 crews. ~40 requests a month" -> { n: 40, per: 'month', month: 40, about: true }
function volume(text) {
  const t = String(text || ''), num = '(~|about |around |roughly |some )?(\\d[\\d,]*(?:\\.\\d+)?)(k)?(?:\\s*(?:-|–|to)\\s*(\\d[\\d,]*))?';
  const m = [...t.matchAll(new RegExp(`${num}\\s+(?:[\\w'-]+\\s+){0,4}?(?:a|an|per|each|every|/)\\s*(day|week|month|quarter|year)\\b`, 'gi'))].pop() || [...t.matchAll(new RegExp(`${num}\\s+(?:[\\w'-]+\\s+){0,4}?(daily|weekly|monthly|quarterly|yearly|annually)\\b`, 'gi'))].pop();
  if (!m) return null;
  const val = x => +x.replace(/,/g, ''), lo = val(m[2]) * (m[3] ? 1000 : 1), n = m[4] ? (lo + val(m[4])) / 2 : lo, per = EVERY[m[5].toLowerCase()] || m[5].toLowerCase();
  return { n, per, month: n * PER[per], about: !!m[1] || !!m[4], range: m[4] ? [lo, val(m[4])] : null };
}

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

const PEOPLE = ['person', 'role'], status = p => (p.end ? p.end.status : 'done');
// One run on average over every way it can end. Every number is [lowest, highest]; the two differ when a share is unknown.
function average(R) {
  const P = R.paths, C = P.length > 1 ? cases(P) : [[1]];
  const span = f => { const v = C.map(f).filter(x => x != null && isFinite(x)); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
  const mean = (f, keep = () => true) => span(c => { let t = 0, s = 0; P.forEach((p, i) => { if (keep(p)) { t += f(p) * c[i]; s += c[i]; } }); return s ? t / s : null; });
  const by = kinds => p => p.steps.filter(s => kinds.includes(s.kind)).reduce((t, s) => t + s.ct, 0), part = keep => mean(p => +keep(p));
  const who = [...new Set(P.flatMap(p => p.steps.filter(s => PEOPLE.includes(s.kind) && s.ct).map(s => s.who)))];
  const open = p => p.items.filter(x => !x.quiet && ![...DATA, 'system', 'agent', 'model'].includes(x.kind) && !x.ct && !(x.kind === 'external' && x.wait)), names = f => [...new Set(P.flatMap(p => f(p).map(x => x.name)))];
  const ends = [...new Map(P.map(p => [p.end ? p.end.id : '', p.end || { id: '', name: 'no end', status: 'done' }])).values()];
  return {
    known: P.every(p => p.share != null), guessed: R.guessed, untimed: names(p => open(p).filter(x => !x.wait)), unworked: names(p => open(p).filter(x => PEOPLE.includes(x.kind))),
    people: mean(by(PEOPLE)), outside: mean(by(['external'])),
    dropped: part(p => status(p) === 'dropped'),
    ends: ends.map(e => { const here = p => (p.end ? p.end.id : '') === e.id; return { ...e, share: part(here), total: mean(p => p.total, here), guessed: P.some(p => here(p) && p.steps.some(s => s.est)) }; }),
    each: who.map(w => [w, mean(p => p.steps.filter(s => s.who === w).reduce((t, s) => t + s.ct, 0))]),
    ways: P.map(p => ({ name: way(p, P), share: p.share, total: p.total, work: p.work, status: p.end ? p.end.status : 'no end', guessed: p.steps.some(s => s.est), open: open(p).some(x => !x.wait) })),
  };
}
const DATA = ['store', 'knowledge'];
const way = (p, P) => { const e = p.end ? p.end.name : 'no end'; return P.filter(q => q.end && p.end && q.end.id === p.end.id).length > 1 && p.branches.length ? `${e} (${p.branches.map(b => b.label || 'no words').join(', ')})` : e; };

const per = x => (x == null ? 'unknown' : x > 0 && x < .01 ? 'under 1%' : `${+(x * 100).toFixed(x < .1 && x > 0 ? 1 : 0)}%`);
const dur = x => (x == null ? 'unknown' : x < .01 ? '0m' : fmt(x));
const pad = (s, n) => String(s) + ' '.repeat(Math.max(1, n - String(s).length));
// a month's work: whole hours are as sure as these numbers get
const hours = m => { const h = m / 60; return h < .05 ? '0h' : h < 10 ? `${+h.toFixed(1)}h` : `${Math.round(h)}h`; };
const range = (v, f) => (!v ? 'unknown' : f(v[0]) === f(v[1]) ? f(v[0]) : `${f(v[0])} to ${f(v[1])}`);
const part = v => (!v ? 'unknown' : per(v[0]) === per(v[1]) ? per(v[0]) : v[0] > .001 ? `${per(v[0])} to ${per(v[1])}` : v[1] > .999 ? 'nobody knows' : `up to ${per(v[1])}`);

// everything as plain data: times in minutes, every number as [lowest, highest]
function data(today, next) {
  const v = volume(today.g.volume), w = next && (volume(next.g.volume) || v), one = m => { const { known, ways, ...a } = average(m.R); return { all_shares_known: known, ...a, ways: ways.map(({ name, status, share, total, work, guessed, open }) => ({ name, status, share, total, work, guessed, time_missing: open })) }; };
  return { unit: today.g.unit || 'run', per_month: v && +v.month.toFixed(1), today: one(today), ...(next ? { proposed_per_month: w && +w.month.toFixed(1), proposed: one(next) } : {}) };
}

function table(today, next) {
  const A = average(today.R), v = volume(today.g.volume), B = next && average(next.R), w = next && (volume(next.g.volume) || v), unit = today.g.unit || 'run', two = [A, B].filter(Boolean);
  const rows = [['', 'Today', ...(B ? ['Proposed'] : [])]], head = t => rows.push([t]), add = (n, f) => rows.push([n, f(A, v), ...(B ? [f(B, w)] : [])]), est = (s, yes) => s + (yes && !/unknown|nobody/.test(s) ? ' est.' : '');
  const month = (x, vol) => x && x.map(y => y * vol.month), hand = x => (x == null ? 'unknown' : x < .01 ? '0m' : labour(x)), at = (a, id) => a.ends.find(e => e.id === id);
  // the same end on both sides, today's first
  const ends = [...new Map(two.flatMap(a => a.ends.map(e => [e.id, e]))).values()].map(e => at(A, e.id) || e);
  const NOTE = { dropped: ', dropped', aside: ', set aside' }, tag = e => e.name + (NOTE[e.status] || ''), label = e => { const x = at(A, e.id), y = B && at(B, e.id); return `  ${x && y && tag(x) !== tag(y) ? `${tag(x)} / ${tag(y)}` : tag(e)}`; };
  if (ends.length > 1) { head(`Where ${many(unit)} end`); for (const e of ends) add(label(e), a => (at(a, e.id) ? part(at(a, e.id).share) : '-')); }
  const goals = ends.filter(e => two.some(a => (at(a, e.id) || {}).status === 'done'));
  if (goals.length) { head(`Time from the start until`); for (const e of goals.slice(0, 4)) add(`  ${e.name}`, a => { const x = at(a, e.id); return x ? est(range(x.total, dur), x.guessed) : '-'; }); }
  head('Work of your own people');
  add(`  one ${unit}, on average`, a => est(range(a.people, hand), a.guessed));
  if (v) {
    add('  a month', (a, x) => est(range(month(a.people, x), hours), a.guessed));
    const who = [...new Set(two.flatMap(a => a.each.map(e => e[0])))];
    if (who.length > 1) for (const n of who) add(`    ${n}`, (a, x) => { const e = a.each.find(y => y[0] === n); return range(month(e ? e[1] : [0, 0], x), hours); });
  }
  if (two.some(a => a.outside && a.outside[1])) { head('Work of others'); add(`  one ${unit}, on average`, a => est(range(a.outside, hand), a.guessed)); }
  const width = Math.max(...rows.map(r => r[0].length)) + 2, wide = Math.max(14, ...rows.map(r => (r[1] || '').length)) + 2, notes = [];
  const out = rows.map((r, i) => (i && r.length === 1 ? '\n' : '') + (pad(r[0], width) + r.slice(1).map(c => pad(c, wide)).join('')).trimEnd());
  if (v) notes.push(`A month = the work on one ${unit}, averaged over every way it can end, times ${v.about ? 'about ' : ''}${+v.month.toFixed(1)} ${many(unit)}${v.per === 'month' ? '' : ` (${v.n} a ${v.per}${v.per === 'day' ? ', 21 working days' : ''})`}.`);
  else notes.push(`No work a month: the volume: line has no number like "40 ${many(unit)} a month".`);
  if (two.some(a => !a.known)) notes.push(`Nobody knows some of the shares${two.every(a => !a.known) ? '' : A.known ? ' in the proposal' : ' today'}. A number with "to" in it is the lowest and the highest it can be: ask for the shares before you quote it.`);
  for (const [n, a] of [['today', A], ['in the proposal', B]]) if (a && a.unworked.length) notes.push(`Nobody said how much work these are ${n}, so the real total is higher: ${a.unworked.join('; ')}.`);
  if (B) {
    // a step that has a time on one side only makes the two sides look further apart, or closer, than they are
    const time = m => Object.fromEntries(m.R.paths.flatMap(p => p.items.filter(x => !x.quiet).map(x => [x.to, x]))), a = time(today), b = time(next), mine = x => PEOPLE.includes(x.kind);
    const only = (x, y, k, f) => Object.keys(x).filter(i => f(x[i]) && x[i][k] && y[i] && !y[i][k]).map(i => x[i]), names = l => all(l.map(x => `"${x.name}"`)), has = l => `${names(l)} ${l.length > 1 ? 'have' : 'has'}`;
    const late = only(b, a, 'ct', mine), gone = only(a, b, 'ct', mine);
    // a wait that stands on another step than today has moved, it is not new
    const freed = Object.keys(a).filter(i => a[i].wait && !(b[i] && b[i].wait)).map(i => a[i].wait), slow = only(b, a, 'wait', () => true).filter(x => !freed.some(w => Math.abs(w - x.wait) <= .1 * w));
    const x = v && month(A.people, v), y = w && month(B.people, w), d = x && y && A.known && B.known ? x[0] - y[0] : null, kept = A.known && B.known ? A.dropped[0] - B.dropped[0] : 0;
    const sooner = goals.some(e => { const p = at(A, e.id), q = at(B, e.id); return p && q && p.total && q.total && q.total[1] < .98 * p.total[0]; });
    const gain = [sooner && 'less waiting', kept > .005 && 'work that no longer just stops'].filter(Boolean);
    if (d != null) notes.push(Math.abs(d) < 30 ? `People spend about the same time. ${gain.length ? `The gain is elsewhere: ${all(gain)}.` : 'Nothing gets faster here and nothing stops less often, so say in words what gets better.'}` : d > 0 ? `Difference: about ${hours(d)} of people's work a month less.` : `Difference: about ${hours(-d)} of people's work a month more. Say what it buys.`);
    if (late.length) notes.push(`${has(late)} a work time in the proposal and none today, so today looks lighter than it is.`);
    if (gone.length) notes.push(`${has(gone)} a work time today and none in the proposal, so the proposal looks lighter than it is. Find that time before you quote a difference.`);
    if (slow.length) notes.push(`${has(slow)} a wait in the proposal and none today. If ${slow.length > 1 ? 'they lie' : 'it lies'} there today as well, nobody said how long, so do not say that the proposal is faster or slower until you know.`);
    if (d != null && (A.guessed || B.guessed)) notes.push('There are estimates in this, so say "about" and show the page.');
    if (v && kept > .005) notes.push(`About ${Math.round(kept * v.month)} ${many(unit)} a month no longer just stop. What they turn into is a target, not a saving.`);
    notes.push('Set-up time, running cost and the price of a mistake are not on the map. Add them before you promise a saving.');
  }
  return [...out, '', ...notes].join('\n');
}
module.exports = { table, data, average, volume, per, dur, pad };
