// The numbers a consultant quotes, worked out from the map so that nobody does the sums by hand. The consultant reads them in English;
// on the page for the client the same rows stand in the language of the map, where speak() is around them.
const { tool } = require('./where.js'), { many, count, amount, kinds, all, about, labour, stop } = require('./words.js'), { tell, spoken, estimate, often: per_ } = tool('tongue.js');
const { fmt, share, guess, money, volume, run, against } = tool('time.js'), { called } = tool('rows.js');

// Every way one run can go, once for each way the unknown shares could fall: what is left at a gate goes to one of its unknown ways.
// Whatever is summed over the ways is lowest and highest at one of these.
function cases(m) {
  const P = m.R.paths, gates = new Map(); if (P.every(p => p.share != null)) return [P];
  for (const p of P) for (const l of p.branches) { if (!gates.has(l.from)) gates.set(l.from, new Set()); gates.get(l.from).add(l); }
  // several ways in are a question too: how often each of them?
  const ins = m.g.links.filter(l => l.type === 'event' && m.g.nodes.some(n => n.id === l.from && n.kind === 'trigger')); if (ins.length > 1) gates.set('', new Set(ins));
  let every = [new Map()];
  for (const ways of gates.values()) {
    const open = [...ways].filter(l => share(l.a.p) == null), left = Math.max(0, 1 - [...ways].reduce((t, l) => t + (share(l.a.p) || 0), 0));
    if (open.length && every.length * open.length <= 243) every = every.flatMap(c => open.map(o => new Map([...c, ...open.map(l => [l, l === o ? left : 0])])));
  }
  return every.map(c => run({ ...m.g, links: m.g.links.map(l => (c.has(l) ? { ...l, a: { ...l.a, p: `${100 * c.get(l)}%` } } : l)) }, m.children).paths);
}

const PEOPLE = ['person', 'role'], MACHINES = ['store', 'queue', 'knowledge', 'system', 'agent', 'model', 'supervisor'];
const status = p => (p.end ? p.end.status : 'done'), endOf = p => (p.end ? p.end.id : ''), guessed = p => p.steps.some(s => s.est || s.estWait);
// steps that nobody gave a time for; a machine needs none, and what an outsider sends back is a wait. A step where two ways meet
// has a row for each of them, and its time stands in one
const has = (p, x, k) => p.items.some(y => y.name === x.name && y[k]);
const open = p => p.items.filter(x => !x.quiet && !MACHINES.includes(x.kind) && !has(p, x, 'ct') && !(x.kind === 'external' && has(p, x, 'wait'))), bare = p => open(p).filter(x => !has(p, x, 'wait')), short = p => bare(p).length + p.unwaited.length > 0;
// why a time has a plus behind it: work without a time, and waits that the map calls unknown
const missing = (times, waits) => [times.length && `nobody gave a time for ${times.join('; ')}`, waits.length && `nobody knows how long the work waits before ${waits.join('; ')}`].filter(Boolean).join(', and ');
const own = p => p.steps.filter(s => PEOPLE.includes(s.kind)), add = (l, f) => l.reduce((t, x) => t + f(x), 0);

// One run on average over every way it can end. Every number is [lowest, highest]; the two differ when a share is unknown.
function average(m) {
  const P = m.R.paths, C = cases(m);
  const span = f => { const v = C.map(f).filter(x => x != null && isFinite(x)); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
  const mean = (f, keep = () => true) => span(W => { let t = 0, s = 0; for (const p of W) if (keep(p)) { t += f(p) * (p.share ?? 0); s += p.share ?? 0; } return !s ? null : Math.abs(s - 1) < 1e-9 ? t : t / s; }), part = keep => mean(p => +keep(p));
  const who = [...new Set(P.flatMap(p => own(p).filter(s => s.work).map(s => s.who)))], names = f => [...new Set(P.flatMap(p => f(p).map(x => x.name)))];
  // the usual way to a place: the one with the time at the top of the picture, or else the most common of those that get there
  const usual = (here, at) => { const p = here.includes(m.R.main) ? m.R.main : here.reduce((a, b) => ((b.share ?? 0) > (a.share ?? 0) ? b : a)); return { total: at(p), guessed: guessed(p), open: short(p) }; };
  const ends = [...new Map(P.map(p => [endOf(p), p.end || { id: '', name: 'no end', status: 'done' }])).values()], roughly = P.some(p => p.branches.some(l => guess(l.a.p))), says = called(m.R);
  return {
    known: P.every(p => p.share != null), untimed: names(bare), unwaited: [...new Set(P.flatMap(p => p.unwaited))], unworked: names(p => open(p).filter(x => PEOPLE.includes(x.kind))),
    guessed: roughly || P.some(p => own(p).some(s => s.est)), people: mean(p => add(own(p), s => s.work)), outside: mean(p => add(p.steps.filter(s => s.kind === 'external'), s => s.work)),
    dropped: part(p => status(p) === 'dropped'),
    ends: ends.map(e => { const at = p => endOf(p) === e.id, here = P.filter(at); return { ...e, share: part(at), roughly: here.some(p => p.branches.some(l => guess(l.a.p))), total: mean(p => p.total, at), guessed: here.some(guessed), open: here.some(short), usual: usual(here, p => p.total) }; }),
    // what a step's mark: says is reached on the way, such as "Patient has them", long before the last check
    marks: [...new Set(P.flatMap(p => p.marks.map(k => k.name)))].map(name => { const at = p => (p.marks.find(k => k.name === name) || {}).at, here = P.filter(p => at(p) != null); return { name, total: mean(at, p => at(p) != null), guessed: here.some(guessed), usual: usual(here, at) }; }),
    each: who.map(w => [w, mean(p => add(own(p).filter(s => s.who === w), s => s.work))]),
    ...Object.fromEntries(['cost', 'income'].map(m => [m, [...new Set(P.flatMap(p => Object.keys(p[m])))].map(k => [k, mean(p => p[m][k] || 0)])])),
    ways: P.map(p => ({ name: [p.end ? p.end.name : 'no end', says.get(p).length && `(${says.get(p).join(', ')})`].filter(Boolean).join(' '), share: p.share, total: p.total, work: add(own(p), s => s.work), status: p.end ? p.end.status : 'no end', guessed: guessed(p), open: short(p) })),
  };
}

const per = x => (x == null ? tell('unknown') : x > 0 && x < .01 ? tell('under {}', spoken('1%')) : spoken(`${+(x * 100).toFixed(x < .1 && x > 0 ? 1 : 0)}%`));
const dur = x => (x == null ? tell('unknown') : spoken(x < .01 ? '0m' : fmt(x)));
// "2d 3h", "2d 3h +" when part of it has no time, "not known" when nothing has
const time = x => (!x.total || (x.open && x.total[0] < .01) ? tell('not known') : range(x.total, dur) + (x.open ? ' +' : '') + (x.guessed ? estimate() : ''));
const pad = (s, n) => String(s) + ' '.repeat(Math.max(1, n - String(s).length));
// a month's work: whole hours are as sure as these numbers get
const hours = m => { const h = m / 60; return spoken(h < .05 ? '0h' : h < 10 ? `${+h.toFixed(1)}h` : `${Math.round(h)}h`); };
const range = (v, f) => (!v ? tell('unknown') : f(v[0]) === f(v[1]) ? f(v[0]) : tell('{} to {}', f(v[0]), f(v[1])));
const part = v => (!v ? tell('unknown') : per(v[0]) === per(v[1]) ? per(v[0]) : v[0] > .001 ? tell('{} to {}', per(v[0]), per(v[1])) : v[1] > .999 ? tell('nobody knows') : tell('up to {}', per(v[1])));

// a share of the month as a number of cases: 18 a month, up to 26 a month, 4 a year
const cases_ = (s, v) => { if (!s || s[1] * v.month * 12 < 1) return null; const [a, b] = s.map(x => x * v.month), y = b < 1; return { n: [a, b].map(x => Math.round(y ? x * 12 : x)), per: y ? 'year' : 'month' }; };
const often = (s, v) => { const c = cases_(s, v); return c ? `, ${c.n[0] === c.n[1] ? c.n[1] : c.n[0] ? tell('{} to {}', ...c.n) : tell('up to {}', c.n[1])} ${per_(c.per)}` : ''; };

// the share of all runs that get to one place on the map, or null while that depends on a share that nobody knows
function reach(m, id) {
  const v = cases(m).map(P => P.filter(p => p.items.some(x => x.to === id)).reduce((t, p) => t + (p.share ?? 0), 0));
  return v.length && Math.max(...v) - Math.min(...v) < 1e-6 ? v[0] : null;
}

// what gets lost, as a number of cases, where the shares are known: [{ end: 'Nobody follows up', often: 'about 18 requests a month', share: .45 }]
function lost(m, status = 'dropped') {
  const v = volume(m.g.volume, m.g.unit), known = s => s && s[0] > 0 && per(s[0]) === per(s[1]);
  return v ? average(m).ends.filter(e => e.status === status && known(e.share)).map(e => { const c = cases_(e.share, v), n = c && amount(c.n[1], m.g, 'case'); return c && { end: e.name, share: e.share[0], per: c.per, count: `${e.roughly || v.about ? about(spoken(String(c.n[1]))) : spoken(String(c.n[1]))}`, often: `${e.roughly || v.about ? about(n) : n} ${per_(c.per)}` }; }).filter(Boolean) : [];
}

// everything as plain data: times in minutes of the clock, work in minutes, every number as [lowest, highest]
function data(today, next) {
  const v = volume(today.g.volume, today.g.unit), w = next && (volume(next.g.volume, next.g.unit) || v), one = m => { const { known, ways, each, cost, income, ...a } = average(m); return { all_shares_known: known, ...a, each: Object.fromEntries(each), cost: Object.fromEntries(cost), income: Object.fromEntries(income), ways: ways.map(({ name, status, share, total, work, guessed, open }) => ({ name, status, share, total, work, guessed, time_missing: open })) }; };
  return { unit: today.g.unit || 'run', per_month: v && +v.month.toFixed(1), today: one(today), ...(next ? { proposed_per_month: w && +w.month.toFixed(1), proposed: one(next) } : {}) };
}

// Today against the proposal as rows: [heading] or [name, today, proposed]. The names are set in by two for each level. As on the
// picture of the change, the usual way today is the one that goes like the usual one of the proposal
function sheet(today, next) {
  const A = average(next ? { ...today, R: against(today.R, next.R) } : today), v = volume(today.g.volume, today.g.unit), B = next && average(next), w = next && (volume(next.g.volume, next.g.unit) || v), [unit, units] = kinds(today.g), two = [A, B].filter(Boolean), open = ['unknown', 'not known', 'nobody knows'].map(t => tell(t));
  const rows = [['', tell(!B && today.g.state === 'proposed' ? 'Proposed' : 'Today'), ...(B ? [tell('Proposed')] : [])]], head = t => rows.push([t]), row = (n, f) => rows.push([n, f(A, v), ...(B ? [f(B, w)] : [])]), est = (s, yes) => s + (yes && !open.includes(s) ? estimate() : ''), mean = '  ' + tell('one {}, on average', unit), monthly = '  ' + tell('a month'); let twice = false;
  const month = (x, vol) => x && x.map(y => y * vol.month), hand = x => (x == null ? tell('unknown') : spoken(x < .01 ? '0m' : labour(x))), at = (a, id) => a.ends.find(e => e.id === id), none = a => !a.each.length && a.unworked.length;
  // the same end on both sides, today's first; an end that is called something else in the proposal shows both names
  const ends = [...new Map(two.flatMap(a => a.ends.map(e => [e.id, e]))).values()].map(e => at(A, e.id) || e);
  const NOTE = { dropped: 'dropped', aside: 'set aside' }, tag = e => e.name + (NOTE[e.status] ? `, ${tell(NOTE[e.status])}` : ''), label = (e, f) => { const x = at(A, e.id), y = B && at(B, e.id); return `  ${x && y && f(x) !== f(y) ? `${f(x)} / ${f(y)}` : f(e)}`; };
  if (ends.length > 1) { head(tell('Where {} end', units)); for (const e of ends) row(label(e, tag), (a, x) => { const y = at(a, e.id); return y ? est(part(y.share), y.roughly) + (x && e.status === 'dropped' ? often(y.share, x) : '') : '-'; }); }
  const goals = ends.filter(e => two.some(a => (at(a, e.id) || {}).status === 'done'));
  const marks = [...new Set(two.flatMap(a => a.marks.map(k => k.name)))], mark = (a, n) => a.marks.find(k => k.name === n);
  if (goals.length || marks.length) head(tell('Time from the start until'));
  // two times where they differ: the usual way, as at the top of the picture, and the average, which has the slow ways in it as well
  const until = (name, of) => { const avg = a => (of(a) ? time(of(a)) : '-'), top = a => (of(a) ? time({ ...of(a).usual, total: [of(a).usual.total, of(a).usual.total] }) : '-'); if (two.every(a => avg(a) === top(a))) row(name, avg); else { twice = true; row(tell('{}, the usual way', name), top); row(tell('{}, on average', name), avg); } };
  for (const n of marks) until(`  ${n}`, a => mark(a, n));
  for (const e of goals.slice(0, 4)) until(label(e, x => x.name), a => at(a, e.id));
  head(tell('Work of your own people'));
  row(mean, a => (none(a) ? tell('not known') : est(range(a.people, hand), a.guessed)));
  if (v) {
    row(monthly, (a, x) => (none(a) ? tell('not known') : est(range(month(a.people, x), hours), a.guessed)));
    const who = [...new Set(two.flatMap(a => a.each.map(e => e[0])))];
    if (who.length > 1) for (const n of who) row(`    ${n}`, (a, x) => { const e = a.each.find(y => y[0] === n); return range(month(e ? e[1] : [0, 0], x), hours); });
  }
  if (two.some(a => a.outside && a.outside[1])) { head(tell('Work of others')); row(mean, a => est(range(a.outside, hand), a.guessed)); }
  for (const [m, title] of [['income', 'What it brings in'], ['cost', 'What the map says it costs']]) if (two.some(a => a[m].length)) {
    const sums = (a, n) => a[m].map(([k, c]) => range(c && c.map(y => y * n), y => spoken(money({ [k]: y }) || '0'))).join(' + ') || '-';
    head(tell(title)); row(mean, a => est(sums(a, 1), a.guessed)); if (v) row(monthly, (a, x) => est(sums(a, x.month), a.guessed));
  }
  return { rows, unit, A, B, v, w, two, goals, twice };
}

function table(today, next) {
  const { rows, unit, A, B, v, w, two, goals, twice } = sheet(today, next);
  const width = Math.max(...rows.map(r => r[0].length)) + 2, wide = Math.max(14, ...rows.map(r => (r[1] || '').length)) + 2, notes = [];
  const out = rows.map((r, i) => (i && r.length === 1 ? '\n' : '') + (pad(r[0], width) + r.slice(1).map(c => pad(c, wide)).join('')).trimEnd());
  if (v) notes.push(`A month = the work on one ${unit}, averaged over every way it can end, times ${v.about ? 'about ' : ''}${count(+v.month.toFixed(1), unit)}${v.per === 'month' ? '' : ` (${v.n} a ${v.per}${v.per === 'day' ? ', 21 working days' : ''})`}.`);
  else notes.push(`No work a month, because the volume: line does not say how many. Use the word of the unit: line, and a day, a week, a month or a year: volume: ~40 ${many(unit)} a month`);
  if (twice) notes.push(`The usual way is the most common one, and its time is the one at the top of the picture. The average has every way in it that gets there, the slow ones too. Tell the client one of the two, and the same one each time.`);
  if (two.some(a => !a.known)) notes.push(`Nobody knows some of the shares${two.every(a => !a.known) ? '' : A.known ? ' in the proposal' : ' today'}. A number with "to" in it is the lowest and the highest it can be: ask for the shares before you quote it.`);
  for (const [n, a] of [['today', A], ['in the proposal', B]]) if (a && a.unworked.length) notes.push(stop(`Nobody said how much work these are ${n}, so the real total is higher: ${a.unworked.join('; ')}`));
  const late = two.filter(a => a.ends.some(e => goals.some(g => g.id === e.id) && e.open)), of = k => [...new Set(late.flatMap(a => a[k]))], why = missing(of('untimed'), of('unwaited'));
  if (why && rows.some(r => r.slice(1).some(c => c.includes(' +')))) notes.push(stop(`+ = not all of it, because ${why}`));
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
  const gain = [sooner && 'less waiting', kept > .005 && 'work that no longer just stops'].filter(Boolean), saved = kept > .005 && v ? kept * v.month : 0, many = saved < 1 ? `${count(Math.max(1, Math.round(saved * 12)), unit)} a year` : `${count(Math.round(saved), unit)} a month`, one = /^1 /.test(many);
  if (d != null) notes.push(Math.abs(d) < 30 ? `People spend about the same time. ${gain.length ? `The gain is elsewhere: ${all(gain)}.` : 'Nothing gets faster here and nothing stops less often, so say in words what gets better.'}` : d > 0 ? `Difference: about ${hours(d)} of people's work a month less.` : `Difference: about ${hours(-d)} of people's work a month more. Say what it buys.`);
  if (saved && ((d != null && d < -30) || later)) notes.push(`${d < -30 ? (later ? 'Work and time go up' : 'The work goes up') : 'The time goes up'} because about ${many} that just stopped ${one ? 'is' : 'are'} now carried to an end, the slow ones too. Say that first, or the numbers look like a step back.`);
  else if (saved) notes.push(`About ${many} no longer just stop${one ? 's' : ''}. What ${one ? 'it turns' : 'they turn'} into is a target, not a saving.`);
  if (kept > .005 && B.dropped[1] < .005) notes.push('The proposal says that nothing gets lost any more. That holds only where a rule or a program does the remembering. Where a person has to, keep a small share that still gets lost, such as p: 5%?');
  if (late.length) notes.push(`${has(late)} a work time in the proposal and none today, so today looks lighter than it is.`);
  if (gone.length) notes.push(`${has(gone)} a work time today and none in the proposal, so the proposal looks lighter than it is. Find that time before you quote a difference.`);
  if (slow.length) notes.push(`${has(slow)} a wait in the proposal and none today. If ${slow.length > 1 ? 'they lie' : 'it lies'} there today as well, nobody said how long, so do not say that the proposal is faster or slower until you know.`);
  if (d != null && (A.guessed || B.guessed)) notes.push('There are estimates in this, so say "about" and show the page.');
  notes.push(`Set-up time${B.cost.length ? '' : ', running cost'} and the price of a mistake are not on the map. Add them before you promise a saving.`);
  return notes;
}
module.exports = { table, sheet, data, average, lost, reach, missing, per, dur, time, range, pad };
