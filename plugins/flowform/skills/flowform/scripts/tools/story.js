// A map in plain words: how one piece of work moves from start to end, how long that takes, and what a new version changes. The
// page, the pull request and an agent all get their sentences here. Everything said is read off the map, and a guess stays one.
// Within speak() of tongue.js the sentences are in the language of the map: tr`…` finds the words for each, and without it they stay English.
const { share, guess, mins, volume, alike } = require('./time.js'), { path } = require('./path.js'), { linkKey, facts, readTime, readCount, items, points, address, same, plural, byId: index, FLOW, DATA } = require('./parse.js'), { performer, QUIET } = require('./walk.js'), { KIND, days, risky, unbound } = require('./nodes.js'), { tr, spoken, foreign, leftward, runs, listed } = require('./tongue.js');

// ---- numbers, the way people say them ----
const clock = m => {
  if (m > 0 && m < 1) return `${Math.round(m * 60)} sec`;
  if (m < 5 && Math.round(m * 60) % 60) return `${Math.floor(m)} min ${Math.round(m * 60) % 60} sec`;
  m = Math.round(m); if (m < 60) return `${m} min`;
  if (m < 1440) { const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} min` : `${h} hour${h > 1 ? 's' : ''}`; }
  const h = Math.round(m / 60), d = Math.floor(h / 24), r = d < 7 ? h % 24 : 0; return `${d} day${d > 1 ? 's' : ''}${r ? ` ${r} h` : ''}`;
};
const time = m => spoken(clock(m));
// work adds up in hours: nobody works "3 days 15 h"
const labour = m => (m < 1440 ? time(m < 1 ? m : Math.round(m)) : spoken(`${Math.round(m / 60)} hours`)), effort = m => spoken(m >= 90 ? `${Math.round(m / 60)} hours` : `${Math.round(m)} minutes`);
// a Hebrew or Arabic name inside an English sentence keeps its own direction, and the numbers after it stay where they belong; and so does an English one in Hebrew
const iso = s => ((leftward() ? /[a-z]/i : /[\u0590-\u08ff]/).test(s) ? `\u2068${s}\u2069` : String(s ?? ''));
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), rough = v => guess(v) || /^\s*~/.test(v); // "~75%" and "75%?" are both said as "about"
const unitOf = g => g.unit || runs()[0]; // what goes through the map, when it says so
const many = u => (u === runs()[0] ? runs()[1] : plural(u) || foreign() ? plural(u) || u : /[^s]s$/i.test(u) && !/(us|is|as)$/i.test(u) ? u : /[a-z]$/i.test(u) ? u.replace(/([^aeiou])y$/i, '$1ie').replace(/(s|x|ch|sh)$/i, '$1e') + 's' : u); // only English words in Latin letters get an s, and only when they have none
const hundredth = (p, about) => `${+(p * 100).toFixed(p < .1 && !(about && p > .0095) ? 1 : 0)}%`, percent = (p, about) => spoken(hundredth(p, about)), circa = (yes, t) => (yes ? tr`about ${t}` : t);
// a share as people say it: [7, 10] for "7 in 10", 'half', 'all', or '' when only a percentage says it; and that with what it is a share of
const odds = p => { const n = Math.round(p * 10), k = Math.round(p * 8); return Math.abs(p * 10 - n) < Math.min(.25, n * .12) && n > 0 && n < 10 ? (n === 5 ? 'half' : [n, 10]) : k % 2 && Math.abs(p * 8 - k) < .01 ? [k, 8] : p > .995 ? 'all' : ''; };
const often = p => { const o = odds(p); return o === 'half' ? tr`half` : o === 'all' ? tr`all` : o ? tr`${o[0]} in ${o[1]}` : percent(p); }, partly = (p, unit) => tr`${percent(p)} of ${iso(many(unit))}`;
const of = (p, unit) => { const o = odds(p), u = iso(many(unit)); return o === 'half' ? tr`half the ${u}` : o === 'all' ? tr`all ${u}` : o ? tr`${o[0]} in ${o[1]} ${u}` : partly(p, unit); };
// Shares that stand side by side are told in one kind of number, so that they can be compared: "37%, 30%, 33%", not "37%, 3 in 10, 33%"
function shares(ps, unit) {
  const known = ps.filter(p => p != null), base = known.map(p => { const o = odds(p); return Array.isArray(o) ? o[1] : o; }), plain = base.every(Boolean) && new Set(base.filter(b => b > 1)).size < 2, whole = known.every(p => p > .0095);
  return ps.map(p => (p == null ? '' : plain ? (unit ? of(p, unit) : often(p)) : unit ? tr`${percent(p, whole)} of ${iso(many(unit))}` : percent(p, whole)));
}
const list = l => listed(l.map(t => String(t ?? '')));

const HUMAN = ['person', 'role'], THINGS = ['store', 'knowledge', 'item', 'queue'], LEADS = ['runs', 'assigns'], byId = g => index(g.nodes);
const under = (pre, key) => (key.includes('|') ? key.split('|').map((x, i) => (i % 2 ? x : pre + x)).join('|') : pre + key), keyIn = (pre, l) => { const [a, t, b, nth] = linkKey(l).split('|'); return `${pre}${a}|${t}|${pre}${b}${nth ? '|' + nth : ''}`; };

// ---- one piece of work, from start to end ----
// The time on an arrow is the work of whoever sends it, unless they cannot work, or `runs` says that the receiver does it.
const sends = (l, by) => l.type === 'rework' || (l.type !== 'runs' && ![...QUIET, ...THINGS].includes(by[l.from].kind));
// the rows of a way, each with the place where its work is done
function placed(way, by) { const met = new Set(); return way.items.map(x => { const l = x.link, mine = !!(l && x.ct && mins(l.a.ct) && sends(l, by) && !met.has(x.key)); met.add(x.key); return { ...x, mine, place: mine ? l.from : x.to }; }); }

// The stops in the order the work meets them, along `way`. A stop: {
//   id, name, kind, role     the piece of the picture; the id carries the way to it when maps inside are opened ("manager/look")
//   no                       its number in the picture, such as 3b or, inside an opened map, 3b.2; '' when it has none
//   who, doer, by            who has the work there: name, id and kind. For a step, whoever is in its by:
//   runtime, model, limits   what holds for them
//   key, from, how, gets     the arrow that brought the work, and the words on it: what the work is when it gets here
//   gives                    the words on the arrow that takes it on: what the work is now
//   work, answer             what the work is when it gets here, also after a decision, and what was decided there
//   arrive, start, leave     minutes after the run began. It waits from arrive to start
//   wait, ct, est, estWait   minutes of waiting and of work, with the usual repeats in them; whether they are guesses
//   each                     { wait, ct } of one round, as whoever does it knows them
//   waitText, ctText         the map's own words for a time that is no number of minutes: "until Thursday", "unknown"
//   turns                    how many rounds one piece of work goes here on average
//   uses   [{ key, how, to, name, words, ct }]            what is read, stored, called or asked meanwhile
//   ways   [{ key, to, name, words, p, guess, taken, ends }]  at a decision. ends [{ id, name, status, p }]: where the runs that
//                                                         take this way end, the most common first; id is null when they do not
//   back   [{ key, to, name, words, p, guess, max, who, ct, wait }]  where work is sent back to from here. ct and wait: of one such
//                                                         round, when the map gives it a time of its own, and who works then
//   side   [{ key, id, name, who, words, ct, wait, p, n, then }]  what only happens in some runs (p) before the work goes on, n
//                                                         times on average, and the step it leads back to
//   meets  [{ key, from, name, words }]                   more than one when several arrows have to be in before it starts
//   split                    how many ways the work goes from here at the same time
//   leads                    [{ id, name }] whom a conductor has do something. It is met once, before the first of them. From then on
//                            the work goes from one of them to the next, and only what the conductor needs in between is told:
//   led                      [{ id, name, ct, wait, est }]
//   helpers                  [{ id, name }] whoever gets work from here and does it for the one who has this stop: a lead that keeps its
//                            own steps, and those it `runs` or `assigns`
//   aside                    it goes on beside the longest way, so it does not hold the run up
//   depth, opens             how many maps it lies inside; the map in it is open, and its stops follow
//   pass                     the start or the end of such an inner map, where nothing happens
// }
const paths = new WeakMap(), wayOf = level => paths.get(level) || (paths.set(level, path(level.g, level.R)), paths.get(level));
const raw = v => { const r = v ? readTime(v) : {}; return r.days || r.unknown ? plain(v) : ''; };
// a time as the map has it, in a person's words: "waits until Tue, Thu", "3 hours of work"
const until = t => spoken(days(t)), waits = v => (mins(v) || !raw(v) ? tr`waits ${until(raw(v)) || time(mins(v))}` : tr`nobody knows how long it waits`), works = v => (mins(v) || !raw(v) ? tr`${time(mins(v))} of work` : tr`nobody knows how long the work takes`);
function journey(level, way = level.R.main, { opened = new Set(), pre = '', depth = 0, num = '' } = {}) {
  const { g } = level, by = byId(g), F = facts(g), P = wayOf(level), staff = index(P.stages, q => q.on), taken = new Set(way.items.map(x => x.key)), out = [], here = index(), seen = new Set();
  const onward = id => g.links.some(l => l.from === id && FLOW.includes(l.type)), use = l => DATA.includes(l.type) || (['calls', 'asks'].includes(l.type) && !onward(l.to) && !['step', 'gate', 'end'].includes(by[l.to].kind));
  const say = l => ({ key: under(pre, linkKey(l)), how: l.type, to: pre + l.to, name: by[l.to].name, words: l.label });
  const ends = key => { const all = level.R.paths.filter(p => p.branches.some(b => linkKey(b) === key)), n = all.reduce((s, p) => s + p.mass, 0) || 1, out = index(); for (const p of all) (out[p.end ? p.end.id : ''] ??= { id: p.end ? pre + p.end.id : null, name: p.end ? p.end.name : '', status: p.end ? p.end.status : null, p: 0 }).p += p.mass / n; return Object.values(out).sort((a, b) => b.p - a.p); };
  const stop = id => {
    const n = by[id], p = performer(by, n), f = F[id] || {}, mine = g.links.filter(l => l.from === id), first = !seen.has(id); seen.add(id);
    const s = here[id] = {
      id: pre + id, no: num != null && P.at[id] ? num + P.at[id] : '', name: n.name, kind: n.kind, role: n.a.role || '', who: p.name, doer: p.id, by: p.kind, runtime: (f.runtime || {}).name, model: (f.model || {}).name, limits: f.limits, review: n.a.review,
      key: null, from: null, how: '', gets: '', gives: '', arrive: 0, start: 0, leave: 0, wait: 0, ct: 0, each: { wait: 0, ct: 0 }, est: false, estWait: false, waitText: raw(n.a.wait), ctText: raw(n.a.ct), turns: 1, aside: false, left: false,
      uses: first ? mine.filter(use).map(l => ({ ...say(l), ct: 0 })) : [], side: [], meets: [], led: [], split: 0, depth, opens: false,
      ways: n.kind === 'gate' ? mine.filter(l => FLOW.includes(l.type)).map(l => ({ ...say(l), p: share(l.a.p), guess: rough(l.a.p), taken: taken.has(linkKey(l)), ends: ends(linkKey(l)) })) : [],
      back: mine.filter(l => l.type === 'rework').map(l => ({ ...say(l), p: share(l.a.p ?? l.a.rework), guess: rough(l.a.p ?? l.a.rework), max: l.a.max })),
    };
    out.push(s); return s;
  };
  // a stop is aside when all its time runs while the run waits for something else
  const taking = P.along(way), over = new Set(taking.map(([x]) => x.key));
  const chain = (s, x) => { s[x.meanwhile ? 'off' : 'on'] = true; }, spend = (s, x) => { s.ct += x.ct; s.each.ct += x.ct / Math.max(1, x.times); s.est ||= x.est; s.turns = Math.max(s.turns, x.times); if (x.ct) chain(s, x); }, rest = (s, x) => { s.wait += x.wait; s.each.wait += x.wait / Math.max(1, x.turns); s.estWait ||= x.estWait; if (x.wait) chain(s, x); };
  for (const x of placed(way, by)) {
    const l = x.link; if (!l) { const s = here[x.to] || stop(x.to); rest(s, x); spend(s, x); s.turns = Math.max(1, x.times); s.start = Math.max(s.arrive, x.begin) + x.wait; s.leave = x.over; continue; }
    // the work came by on its own, so the order to do what is done by now is no second stop
    if (LEADS.includes(l.type) && staff[l.from] && !over.has(x.key) && here[x.to] && here[x.to].left && !x.wait && !x.ct) continue;
    const s = here[l.from] || stop(l.from), host = s.host || s; if (num != null && !s.host && !s.no && P.on[x.key]) s.no = num + P.on[x.key]; if (x.mine && !s.host) s.ctText ||= raw(l.a.ct);
    if (l.type === 'rework') { const b = host.back.find(b => b.key === under(pre, x.key)); if (b && x.times) Object.assign(b, { who: x.who, ct: x.ct / x.times, wait: x.wait / x.times }); continue; }
    if (use(l)) { const key = under(pre, x.key), u = host.uses.find(u => u.key === key); if (u) u.ct += x.ct; spend(host, x); host.leave = Math.max(host.leave, x.over); continue; }
    if (x.times < .999 && !taken.has(x.to)) { // only some runs come by here
      if (x.mine && s.host) { const o = host.side.find(o => o.id === s.id); if (o) o.ct += x.ct; } else if (x.mine) spend(s, x);
      const o = here[x.to] && here[x.to].host === host && host.side.find(o => o.id === pre + x.to);
      if (o) { o.ct += x.mine ? 0 : x.ct; o.wait += x.wait; } else if (!(here[x.to] && !here[x.to].host)) { host.side.push({ key: under(pre, x.key), id: pre + x.to, name: by[x.to].name, who: performer(by, by[x.to]).name, words: l.label, ct: x.mine ? 0 : x.ct, wait: x.wait, n: x.times, p: share(l.a.p) ?? x.times, then: (by[(g.links.find(q => q.type === 'rework' && q.from === x.to) || {}).to] || {}).name }); here[x.to] = { id: pre + x.to, host }; }
      continue;
    }
    if (x.mine) { spend(s, x); s.leave = Math.max(s.leave, x.begin + x.ct); }
    const met = here[x.to] && !here[x.to].host && !here[x.to].left ? here[x.to] : null, d = met || stop(x.to), at = x.mine ? x.begin + x.ct : x.begin, key = under(pre, x.key);
    if (!s.left || !s.gives) s.gives = l.label; if (!s.host && !d.meets.some(m => m.key === key)) { s.left = true; s.split++; d.meets.push({ key, from: s.id, name: s.name, words: l.label }); }
    if (!d.key || at > d.arrive) Object.assign(d, { key, from: s.id || pre + l.from, how: l.type, gets: l.label || (by[l.from].kind === 'trigger' ? by[l.from].name : ''), arrive: at, aside: x.meanwhile });
    rest(d, x); d.waitText ||= raw(l.a.wait); if (!x.mine && l.type === 'runs') d.ctText ||= raw(l.a.ct); if (!x.mine) spend(d, x); d.start = d.arrive + d.wait; d.leave = Math.max(d.leave, x.over);
  }
  // a decision leaves the work as it was: the words after it are the answer
  out.forEach((s, i) => { const f = s.from && out.slice(0, i).reverse().find(q => q.id === s.from), choice = f && f.kind === 'gate'; s.work = choice ? f.work : s.gets || (f ? f.work : s.name); s.answer = choice ? s.gets : ''; s.aside = s.off ? !s.on : !s.on && s.aside; s.leave = Math.max(s.leave, s.arrive); s.start = Math.min(Math.max(s.start, s.arrive), s.leave); });
  // Past a conductor: whoever it starts has the work from whoever had it last, or from several of them. brought: { arrow: the stretches
  // of the road that end with it on this way }
  const brought = index(); for (const [x, q] of taking) { const l = (brought[under(pre, x.key)] ??= []); if (!l.includes(q)) l.push(q); }
  const met = new Set(), stops = out.filter(s => {
    const id = s.id.slice(pre.length); if (!staff[id]) return true; const onward = out.some(d => d.meets.some(m => m.from === s.id) && out.indexOf(d) > out.indexOf(s)), first = !met.has(id); met.add(id); s.split = Math.min(1, s.split);
    if (first) s.leads = P.stages.find(q => q.id === id).runs.filter(i => by[i].kind !== 'gate').map(i => ({ id: pre + i, name: by[i].name })); else if (onward) { const next = out.slice(out.indexOf(s)).find(d => d.meets.some(m => m.from === s.id)); next.led.push(...s.led, ...(s.ct || s.wait ? [{ id: s.id, name: s.name, ct: s.ct, wait: s.wait, est: s.est || s.estWait }] : [])); return false; }
    return true;
  });
  for (const s of stops) if (!s.leads && s.meets.length) {
    const all = s.meets.map(m => {
      const own = brought[m.key] || [], lead = stops.find(x => x.id === m.from); if (!staff[m.from.slice(pre.length)]) return [m];
      // with the map of the conductor open, the work comes through that map the first time
      return own.map(q => (staff[q.from] || (opened.has(m.from) && lead && q.keys.some(k => under(pre, k) === lead.key)) ? m : { key: under(pre, q.key), from: pre + q.from, name: by[q.from].name, words: own.length > 1 ? q.name : m.words }));
    }), meets = all.flat(); if (!meets.length) continue;
    // where a conductor only tells them to start, the work itself comes from somebody else
    const at = s.meets.findIndex(m => m.key === s.key), last = at >= 0 && all[at].at(-1), m = last || meets.at(-1); if (at >= 0) { s.key = m.key; s.from = m.from; if (!last) s.gets = m.words || s.gets; } s.meets = meets;
  }
  const bare = s => s.id.slice(pre.length), given = (s, d) => g.links.some(l => LEADS.includes(l.type) && [s.doer, bare(s)].includes(l.from) && [d.doer, bare(d)].includes(l.to));
  for (const s of stops) s.helpers = s.leads ? [] : [...new Map(stops.filter(d => d.doer !== s.doer && d.meets.some(m => m.from === s.id) && given(s, d)).map(d => [d.doer, { id: d.id, name: d.who }])).values()];
  // the map inside an opened stop tells its part itself, on the clock of the map around it
  return stops.flatMap(s => {
    delete s.left; delete s.on; delete s.off; const m = level.inside[s.id.slice(pre.length)]; if (!m || !opened.has(s.id) || !m.g.nodes.length) return [s];
    const T = m.R.main.total, k = T ? (s.leave - s.arrive) / T : 0, on = t => s.arrive + t * k;
    const inner = journey(m, m.R.main, { opened, pre: s.id + '/', depth: depth + 1, num: s.no ? s.no + '.' : null }).map(q => ({ ...q, arrive: on(q.arrive), start: on(q.start), leave: on(q.leave), aside: q.aside || s.aside, pass: q.pass || (['trigger', 'end'].includes(q.kind) && !q.wait) }));
    return inner.length ? [{ ...s, opens: true }, ...inner] : [s];
  });
}
// The way that goes like `way` up to a choice and there takes the arrow `key`: the most common one, when there are several.
function turn(R, way, key) {
  const keys = p => p.branches.map(linkKey), mine = keys(way), at = mine.findIndex(k => k.split('|')[0] === key.split('|')[0]), most = l => l.reduce((a, b) => (!a || b.mass > a.mass ? b : a), null);
  return most(R.paths.filter(p => { const k = keys(p); return at >= 0 && k[at] === key && mine.slice(0, at).every((q, i) => k[i] === q); })) || most(R.paths.filter(p => keys(p).includes(key)));
}
// Where else it can end than at `id`: [{ way, share }], the most common first. Several ways can lead to one end, which is told once, and
// `way` is the one that most of them take there.
function elsewhere(R, id) {
  const out = new Map(); for (const w of R.paths) if (w.end && w.end.id !== id && w.share !== 0) { const e = out.get(w.end.id); if (!e) out.set(w.end.id, { way: w, share: w.share }); else { if (w.mass > e.way.mass) e.way = w; e.share = e.share == null || w.share == null ? null : e.share + w.share; } }
  return [...out.values()].sort((a, b) => (b.share ?? -1) - (a.share ?? -1));
}
// The journey through the later of two versions, with what each stop was before: mark is added, changed or removed. Stops that are
// gone stand where they used to be, with `gone` set. D: what compare() in nest.js returns.
function journeys(D, way, opt = {}) {
  const now = journey(D.to, way, opt), old = journey(D.from, alike(D.to.R, D.from.R), opt), nth = l => { const n = index(); return l.map(s => [`${s.id}#${(n[s.id] = (n[s.id] || 0) + 1)}`, s]); };
  const was = Object.fromEntries(nth(old)), is = new Set(now.map(s => s.id)), per = s => [s.each.ct, s.each.wait];
  const status = id => { const p = id.split('/'), lv = p.slice(0, -1).reduce((l, q) => l && l.inside && l.inside[q], D); return lv && lv.status ? lv.status['n:' + p[p.length - 1]] : null; };
  const out = nth(now).map(([k, s]) => {
    const o = was[k], st = status(s.id); if (!o) return { ...s, mark: st === 'added' ? 'added' : null };
    const other = o.doer !== s.doer && o.who !== s.who && o.who !== o.name, [work, rest] = per(s).map((v, i) => !QUIET.includes(s.kind) && Math.abs(v - per(o)[i]) > .05 + per(o)[i] * .02), longer = work || rest;
    return other || longer || o.name !== s.name || o.model !== s.model || o.runtime !== s.runtime ? { ...s, mark: 'changed', was: { name: o.name, who: o.who, ct: work ? o.each.ct : 0, wait: rest ? o.each.wait : 0, model: o.model, runtime: o.runtime, other, longer } } : { ...s, mark: null };
  });
  old.forEach((s, i) => {
    if (is.has(s.id) || status(s.id) !== 'removed') return; let k = i - 1, at = -1;
    while (k >= 0 && (at = out.findIndex(q => q.id === old[k].id)) < 0) k--;
    out.splice(at + 1, 0, { ...s, gone: true, mark: 'removed' });
  });
  return out;
}
const SENDS = {
  hand: x => tr`hands it to ${x}`, event: x => tr`starts ${x}`, runs: x => tr`starts ${x}`, calls: x => tr`uses ${x}`, assigns: x => tr`gives it to ${x}`, asks: x => tr`asks ${x}`, escalate: x => tr`escalates to ${x}`,
  reads: x => tr`reads ${x}`, writes: x => tr`writes to ${x}`, rework: x => tr`sends back to ${x}`, wait: x => tr`waits for ${x}`, money: x => tr`pays ${x}`, checks: x => tr`checks ${x}`,
};
const about = (m, est) => circa(est, time(m)), used = u => `${SENDS[u.how] ? SENDS[u.how](iso(u.name)) : `${u.how} ${iso(u.name)}`}${u.words ? `: ${iso(u.words)}` : ''}`;
// one stop in short sentences
function tell(s, unit = runs()[0]) {
  const out = [], n = Math.round(s.turns * 10) / 10, parts = shares(s.ways.map(w => w.p)), help = (s.helpers || []).map(x => iso(x.name)), once = s.split > 1 && s.split === help.length;
  if (s.meets.length > 1) out.push(tr`Starts when everything is in: ${list(s.meets.map(m => iso(m.words || m.name)))}`);
  if (s.leads) out.push(tr`Directs ${list(s.leads.map(x => iso(x.name)))}`);
  out.push(...s.led.map(q => tr`${iso(q.name)} needs ${about(q.ct + q.wait, q.est)} before that`));
  if (s.wait) out.push(s.waitText ? tr`Waits ${iso(until(s.waitText))}: ${time(s.each.wait)} on average` : tr`Waits ${about(s.each.wait, s.estWait)}`); else if (s.waitText) out.push(tr`Nobody knows how long it waits`);
  if (s.ctText && !s.ct) out.push(tr`Nobody knows how long the work takes`);
  if (s.uses.length) out.push(...s.uses.map(u => cap(used(u)) + (u.ct ? `, ${about(u.ct, s.est)}` : '')));
  if (s.ways.length > 1) out.push(...s.ways.map((w, i) => `${w.p == null ? tr`Nobody knows how often` : cap(circa(w.guess, parts[i]))}: ${iso(w.words || w.name)}${w.ends.length && w.ends[0].name && w.ends[0].id !== w.to ? `, ${w.ends[0].p > .995 ? tr`ends with ${iso(w.ends[0].name)}` : tr`mostly ends with ${iso(w.ends[0].name)}`}` : ''}`));
  out.push(...s.side.map(x => `${x.p < 1 ? tr`Only for ${often(x.p)}: ${iso(x.name)}` : tr`Only for some: ${iso(x.name)}`}${x.ct + x.wait ? `, ${time((x.ct + x.wait) / x.n)}` : ''}${x.then ? `, ${tr`then back to ${iso(x.then)}`}` : ''}`));
  out.push(...s.back.map(b => `${b.p == null ? tr`Some ${iso(many(unit))} go back to ${iso(b.name)}` : odds(b.p)[0] === 1 || (!odds(b.p) && hundredth(b.p) === '1%') ? tr`${cap(circa(b.guess, often(b.p)))} goes back to ${iso(b.name)}` : tr`${cap(circa(b.guess, often(b.p)))} go back to ${iso(b.name)}`}${b.words ? `: ${iso(b.words)}` : ''}${b.ct || b.wait ? `, ${tr`${time(b.ct + b.wait)} more each time`}` : ''}`));
  if (s.turns > 1.07 && !s.back.length && (s.ct || s.wait)) out.push(tr`${n} rounds on average`);
  if (help.length) out.push(cap(once ? tr`gives work to ${list(help)} at the same time` : tr`gives work to ${list(help)}`));
  if (s.split > 1 && !once && ['step', 'trigger'].includes(s.kind)) out.push(tr`Goes on in ${s.split} places at the same time`);
  return out;
}
// The whole way in words, one line for each stop, with the numbers of the picture: for an agent, a screen reader, a message
const HEAD = { trigger: 'Start: ', gate: 'Decision: ', end: 'End: ' }, dot = t => (/[.?!]$/.test(t) ? t : t + '.');
function itinerary(level, way, opt) {
  const unit = level.g.unit || 'run', stops = journey(level, way, opt).filter(s => !s.pass), tiles = stops.some(s => s.no); let n = 0;
  return stops.map(s => {
    const does = s.kind === 'trigger' ? s.role : s.kind === 'gate' ? '' : s.kind === 'end' ? (s.arrive ? `after ${about(s.leave, level.R.guessed)}` : '') : [s.who !== s.name && s.who, s.ct && about(s.each.ct, s.est)].filter(Boolean).join(', ');
    const got = s.meets.length > 1 ? '' : s.answer ? `${iso(s.work)} (${iso(s.answer)})` : s.meets.some(m => m.words) ? iso(s.gets) : '';
    return `${'  '.repeat(s.depth)}${tiles ? (s.no ? `${s.no}. ` : HEAD[s.kind] || '') : `${++n}. ${HEAD[s.kind] || ''}`}${s.aside ? 'Meanwhile: ' : ''}${[`${iso(s.name)}${does ? ` (${does})` : ''}`, ...(got ? [`Gets: ${got}`] : []), ...tell(s, unit)].map(dot).join(' ')}`;
  });
}

// ---- who spends how long ----
// minutes of people's work in these stretches of a way, the maps inside included: all of it, or with 'ct' how long the run takes for it
const byPeople = (level, items, k = 'work') => items.reduce((t, x) => { const m = x.rolled && level.inside[x.to]; return t + (m ? (m.R.expected.work ? x[k] * people(m) / m.R.expected.work : 0) : HUMAN.includes(x.kind) ? x[k] : 0); }, 0);
// the same in one average run; where nobody knows the shares, in one run on the main way
function people(level) {
  const ways = level.R.weighed === false ? [level.R.main] : level.R.paths, part = ways.reduce((s, p) => s + p.mass * byPeople(level, p.steps), 0);
  return part / (ways.reduce((s, p) => s + p.mass, 0) || 1);
}
// The time that a way is worked on: { all, people }, in minutes. What goes on meanwhile takes none of its own.
function hands(level, way = level.R.main) { const on = way.items.filter(x => !x.meanwhile && x.ct), all = on.reduce((s, x) => s + x.ct, 0); return { all, people: Math.min(all, byPeople(level, on, 'ct')) }; }
// { id: minutes } that a participant works in one run it has a part in, and that a step takes each time it is done
function minutes(level) {
  const by = byId(level.g), out = index(), add = (o, id, m) => { if (id) o[id] = (o[id] || 0) + m; };
  for (const p of level.R.paths) {
    const here = index(), turns = index(); for (const x of placed(p, by)) { add(here, x.place, x.ct); if (x.doer !== x.place) add(here, x.doer, x.ct); if (by[x.to].kind === 'step') add(turns, x.to, x.turns); }
    for (const id in here) { const o = (out[id] ??= { m: 0, s: 0 }); o.m += p.mass * (turns[id] || 1); o.s += p.mass * here[id]; }
  }
  for (const id in out) out[id] = out[id].s / out[id].m; return out;
}

// The message on top: how long one run takes, for how many of them, and what that makes in a month.
// While a step has no time yet, or nobody knows how long a wait is, a sum is the least that it can be, and says so: "3 h 49 min+"
const quoted = names => list(names.map(n => tr`“${iso(n)}”`)); // names of the map in a sentence
const lies = way => (way.unwaited || []).length > 0, slack = way => (way.untimed || []).length > 0, least = way => (way.total ? time(way.total) + (slack(way) || lies(way) ? '+' : '') : '');
const gaps = way => [slack(way) && tr`Plus the time for ${quoted(way.untimed)}, which is not on the map yet`, lies(way) && tr`Nobody knows how long the work waits before ${quoted(way.unwaited)}`].filter(Boolean).join('. ');
const lacks = (way, s) => !s.ct && !s.ctText && s.kind === 'step' && slack(way) && way.untimed.includes(s.name);
// The people's steps without a time on any way, { id: name }. A step that lacks it in both versions counts for nothing between them; one that lacks
// it in only one of them makes that sum too small, so what is won or lost is "at least" or "up to", and with both kinds nobody can say.
function open(level) {
  const out = {}, id = name => (level.g.nodes.find(n => n.name === name) || { id: name }).id;
  for (const p of level.R.paths) if (p.share !== 0) { for (const n of p.untimed || []) out[id(n)] = n; for (const x of p.steps) if (x.rolled && level.inside[x.to]) for (const [i, n] of Object.entries(open(level.inside[x.to]))) out[`${x.to}/${i}`] = n; }
  return out;
}
const roughly = way => way.branches.some(b => rough(b.a && b.a.p)); // is a share on this way a rough one?
// How much of the work just stops on the way, and at which ends: { share, names, about }. The share is null while the map does not say how often.
function dropped(level) {
  const ways = level.R.paths.filter(p => p.end && p.end.status === 'dropped' && p.share !== 0);
  return { share: level.R.finishes == null ? null : ways.length ? 1 - level.R.finishes : 0, names: [...new Set(ways.map(p => p.end.name))], about: ways.some(roughly) };
}
// "55% of requests end as “Nobody rings them”"
function lost(level, unit) {
  const { share: s, names, about } = dropped(level); if (!names.length || (s != null && s < .005)) return '';
  const as = names.length > 2 ? tr`dropped, never finished` : names.length > 1 ? tr`${quoted([names[0]])} or ${quoted([names[1]])}` : quoted(names); return s == null ? tr`Nobody knows how many end as ${as}` : cap(tr`${circa(about, percent(s, about))} of ${iso(many(unit))} end as ${as}`);
}
// How many end somewhere, before and after: "“Nobody rings them”: 55% of requests → none"
function turned(name, a, b, unit) {
  // a rough share needs no decimals, as long as the two can be told apart without them
  const near = a.share && b.share && percent(a.share, a.about) === percent(b.share, b.about), how = x => (x.share == null ? tr`nobody knows how often` : x.share ? circa(x.about, percent(x.share, x.about && !near)) : tr`none`), first = x => (x.share ? tr`${how(x)} of ${iso(many(unit))}` : how(x));
  return { text: `${name}: ${a.share ? tr`${first(a)} → ${how(b)}` : tr`${how(a)} → ${first(b)}`}`, how };
}
// What a change does about work that gets lost. With several such ends in play they share one name.
function rescued(level, before, unit) {
  const [a, b] = [before, level].map(dropped), names = [...new Set([...a.names, ...b.names])]; if (a.share === b.share || (a.share != null && b.share != null && Math.abs(a.share - b.share) < .005)) return { text: '', short: '', points: 0 };
  const { text, how } = turned(names.length === 1 ? quoted(names) : tr`Never finished`, a, b, unit); return { text, short: a.share == null || b.share == null ? '' : tr`${a.share ? tr`${how(a)} lost` : tr`none lost`} → ${how(b)}`, points: a.share == null ? (b.share === 0 ? 1 : 0) : b.share == null ? 0 : a.share - b.share };
}
// Where 100 of them end, before and after, in whole numbers that add up to 100. Nothing as long as a map does not say how often each way is taken.
function outcomes(level, before) {
  const RANK = { done: 0, aside: 1, dropped: 2 }, ends = lv => {
    const all = lv.R.paths, sum = all.reduce((s, p) => s + (p.share || 0), 0), out = {}; if (!all.length || all.some(p => p.share == null) || lv.R.ways > all.length || Math.abs(sum - 1) > .01) return null;
    for (const p of all) { const e = p.end || { id: '', name: tr`Runs on without an end`, status: 'aside' }; const x = (out[e.id] ??= { name: e.name, status: e.status || 'done', n: 0, share: 0, about: false }); x.n += p.share / sum * 100; x.share += p.share; x.about ||= roughly(p); }
    const list = Object.values(out).sort((x, y) => y.n % 1 - x.n % 1), short = 100 - list.reduce((s, x) => s + Math.floor(x.n), 0); list.forEach((x, i) => { x.n = Math.floor(x.n) + (i < short ? 1 : 0); }); return out;
  };
  const b = ends(level), a = before && ends(before); if (!a || !b) return [];
  const rows = [...new Set([...Object.keys(b), ...Object.keys(a)])].map(id => { const x = Object.hasOwn(a, id) ? a[id] : null, y = Object.hasOwn(b, id) ? b[id] : null, z = y || x; return { id, name: z.name, was: x && y && x.name !== y.name ? x.name : '', before: x ? x.n : 0, after: y ? y.n : 0, status: z.status, old: (x || z).status, mark: !x ? 'added' : !y ? 'removed' : '', from: x || { share: 0 }, to: y || { share: 0 } }; });
  return rows.length > 1 && rows.some(r => r.before !== r.after || r.old !== r.status) ? rows.sort((x, y) => RANK[x.status] - RANK[y.status] || y.after - x.after || y.before - x.before) : [];
}
const plus = (s, yes) => (yes ? s.replace(/(\d)(?=\D*$)/, '$1+') : s);
function headline(level, before) {
  const unit = unitOf(level.g), R = level.R, m = R.main, was = before && alike(R, before.R), busy = m.total - m.wait, out = { unit, now: least(m), was: was ? least(was) : '', gaps: gaps(m), better: was ? was.total - m.total : 0, guessed: R.guessed || !!(before && before.R.guessed), about: '', gain: '', kept: '', first: '', short: '', lost: lost(level, unit) };
  const done = R.paths.filter(p => !p.end || p.end.status === 'done'), rest = done.filter(p => p !== m && p.share), others = rest.reduce((s, p) => s + p.share, 0), mean = others ? rest.reduce((s, p) => s + p.total * p.share, 0) / others : 0;
  if (R.weighed === false) out.about = tr`for one of ${R.paths.length} ways; nobody knows how often each is taken`;
  else if (R.paths.length > 1 && m.share != null) out.about = tr`for ${of(m.share, unit)}` + (mean > m.total * 1.5 && others > .02 ? `, ${tr`the others take about ${time(mean)}`}` : ''); else out.about = busy > .001 && (m.wait || lies(m)) ? tr`per ${iso(unit)}, ${time(busy)} of it work` : m.total ? (m.wait ? tr`per ${iso(unit)}, all of it waiting` : tr`per ${iso(unit)}, no waiting`) : '';
  let hours = ''; if (before && (m.work || was.work)) {
    const a = people(before), b = people(level), v = [R, before.R].every(r => r.weighed !== false) && volume(level.g.volume || before.g.volume, unit), d = a - b, on = v ? d * v.month : d;
    const x = open(before), y = open(level), only = (p, q) => Object.keys(p).filter(i => !Object.hasOwn(q, i)), low = only(x, y).length > 0, high = only(y, x).length > 0, bound = t => (low !== high ? (low === (d > 0) ? tr`at least ${t}` : tr`up to ${t}`) : circa(v, t));
    if (Math.abs(d) > .5 && !(low && high)) {
      const t = bound((v ? effort : labour)(Math.abs(on))), more = foreign() ? t : t.replace(/(\w+)$/, 'more $1'); // "about 38 more hours": in English only, the other languages say it in the sentence
      hours = d < 0 ? '' : v ? tr`Frees ${t} a month` : tr`Frees ${t}`; const mean = !v && [before.R, R].some(r => r.weighed !== false && r.paths.length > 1); // over all ways, while the numbers on top are those of the usual one
      out.gain = d > 0 ? (v ? tr`Frees ${t} of people's work a month` : mean ? tr`Frees ${t} of people's work per ${iso(unit)} on average` : tr`Frees ${t} of people's work per ${iso(unit)}`) : v ? tr`Takes ${more} of people's work a month` : mean ? tr`Takes ${t} more of people's work per ${iso(unit)} on average` : tr`Takes ${t} more of people's work per ${iso(unit)}`; out.month = v ? { n: v.month, before: plus(effort(a * v.month), Object.keys(x).length), after: plus(effort(b * v.month), Object.keys(y).length) } : null; out.odd = quoted(only(x, y).map(i => x[i])); }
  }
  // work that no longer gets lost comes before hours that are freed: it is often why there is more to do
  if (before) {
    const { text, short, points } = rescued(level, before, unit), lead = !!text && (Math.abs(points) >= .05 || !out.gain); out.kept = text; out.first = lead ? text : out.gain;
    // with nothing saved and no hours freed, the end that more or fewer of them come to is the news
    if (!out.first) { const by = r => Math.abs(r.after - r.before), top = outcomes(level, before).filter(r => by(r) >= 5).sort((x, y) => by(y) - by(x))[0]; if (top) out.first = turned(quoted([top.name]), top.from, top.to, unit).text; }
    // a few words for a card in a list, and none when nothing gets better: what gets lost, else the time when it is clearly shorter, else the hours
    out.short = lead && points < 0 ? '' : lead && short ? short : m.total && out.better > was.total * .02 ? tr`${out.was} → ${out.now}` : hours;
  }
  return out;
}

// a minute more or less in a process of weeks is no difference
const even = (a, b) => Math.abs(a - b) < Math.max(.5, Math.max(a, b) / 100);

// ---- the change as a short tour ----
// The stops are the people, agents, steps and decisions whose work changes. What they need for it (lists, data, programs) is told in one go, and so
// are the ends. What changes only in passing is counted, unless there is nothing else to tell. A risk is always a stop.
const DOES = ['person', 'role', 'agent', 'supervisor', 'external', 'trigger', 'step', 'gate'], MARKS = ['added', 'changed', 'removed'];
function chapters(beats) {
  const out = { stops: [], needs: [], ends: [], minor: [] };
  for (const b of beats) out[b.risk || (DOES.includes(b.kind) && !b.minor) ? 'stops' : b.kind === 'end' ? 'ends' : DOES.includes(b.kind) ? 'minor' : 'needs'].push(b);
  if (!out.stops.length && !out.needs.length && !out.ends.length) [out.stops, out.minor] = [out.minor, []];
  out.needs.sort((x, y) => MARKS.indexOf(x.mark) - MARKS.indexOf(y.mark)); return out;
}

// ---- a line of the map, said by the one whose story it is ----
const VERB = { ...SENDS, hand: x => tr`hands work to ${x}`, assigns: x => tr`gives work to ${x}`, runs: x => tr`runs ${x}` };
const plain = v => String(v).replace(/\s*\?\s*$/, ''), spell = v => circa(rough(v), /^\s*~?\s*[\d.]+\s*[dhmsw]/i.test(v) && !/\.\./.test(v) ? time(mins(v)) : until(plain(v).replace(/^\s*~\s*/, '')));
const blank = v => !!v && !!readTime(v).unknown; // the map says that nobody knows
const cost = l => [l.a.ct && (blank(l.a.ct) ? works(l.a.ct) : spell(l.a.ct)), l.a.wait && (blank(l.a.wait) ? waits(l.a.wait) : l.a.ct ? tr`then waits ${spell(l.a.wait)}` : tr`waits ${spell(l.a.wait)}`)].filter(Boolean).join(', ');
function act(l, by) {
  const to = iso(by[l.to].name); if (!l.label) return ['gate', 'end'].includes(by[l.to].kind) && l.type === 'hand' ? tr`passes it on` : VERB[l.type] ? VERB[l.type](to) : `${l.type} ${to}`;
  return DATA.includes(l.type) || ['calls', 'asks', 'assigns', 'escalate'].includes(l.type) ? `${iso(l.label)} (${to})` : iso(l.label);
}
// how often, as it is written on a line: p: 30%? is "about 3 in 10 requests", and nothing where nobody knows
const back = l => l.a.p ?? l.a.rework, counts = (v, unit) => (share(v) == null ? '' : circa(rough(v), unit ? of(share(v), unit) : often(share(v)))), sure = v => [share(v), guess(v), rough(v)].join();
// The same share before and after, in one kind of number: "75% → about 70% of requests", not "75% → about 7 in 10"
function shift(p, q, unit) {
  const [a, b] = [p, q].map(share); if (a == null || b == null) { const [x, y] = [p, q].map(v => counts(v, unit) || tr`nobody knows how often`); return tr`${x} → ${y}`; }
  const equal = percent(a) === percent(b), last = unit ? of(b, unit) : often(b); if (equal && guess(p) !== guess(q)) return guess(q) ? tr`${last}, now an estimate` : tr`${last}, no longer an estimate`;
  const base = v => (Array.isArray(odds(v)) ? odds(v)[1] : odds(v)), words = (equal || often(a) !== often(b)) && base(a) === base(b); return tr`${circa(rough(p), words ? often(a) : percent(a))} → ${circa(rough(q), words ? last : unit ? partly(b, unit) : percent(b))}`;
}
const does = (l, by) => [act(l, by), l.type === 'rework' && counts(back(l)), cost(l)].filter(Boolean).join(', ');
const got = (l, by) => iso((by[l.from].kind !== 'trigger' && l.label) || by[l.from].name), part = (l, unit) => counts(l.a.p, unit);
const gets = (l, by, unit) => got(l, by) + (by[l.from].kind !== 'trigger' && part(l, unit) ? ` (${part(l, unit)})` : '');

// ---- how somebody does the job ----
const COUNTS = v => !!v && !/^\s*(none|unknown)\s*$/i.test(v), toolsOf = v => (COUNTS(v) ? items(v).map(t => { const [, name, note = ''] = t.match(/^(.*?)\s*(?:\(([^()]*)\))?$/); return { name: name || t, note }; }) : []);
const calledTool = t => iso(t.name) + (t.note ? ` (${iso(t.note)})` : ''), asks = l => l.every(t => /[?\u061f\uff1f]$/.test(t));
// points in one line, as `how:` has them
const inOne = l => l.reduce((s, p) => (s ? `${s}${asks([s]) ? ' ' : '; '}${p}` : p), '');
// what is new about it from one set of keys to the next; from nothing it is an introduction, which stops after a few points
function manner(a, b) {
  const out = [];
  if (a.tools !== b.tools) {
    const x = toolsOf(a.tools), y = toolsOf(b.tools), at = (l, t) => l.find(s => same(s.name) === same(t.name)), plus = y.filter(t => !at(x, t)), minus = x.filter(t => !at(y, t));
    if (plus.length) out.push(COUNTS(a.tools) || /none/i.test(a.tools || '') ? tr`Can now use ${list(plus.map(calledTool))}` : tr`Can use ${list(plus.map(calledTool))}`);
    if (!y.length) out.push(!b.tools ? tr`What it can use is not said any more` : /none/i.test(b.tools) ? tr`Works only with what it gets` : tr`Nobody knows what it can use`); else if (minus.length) out.push(tr`Can no longer use ${list(minus.map(calledTool))}`);
    for (const t of y) { const o = at(x, t); if (o && o.note !== t.note) out.push(`${cap(iso(t.name))}: ${tr`${o.note ? iso(o.note) : tr`everything`} → ${t.note ? iso(t.note) : tr`everything`}`}`); }
  }
  if (a.how !== b.how) {
    const x = points(a.how).map(p => p.text), y = points(b.how).map(p => p.text), plus = y.filter(t => !x.includes(t)), minus = x.filter(t => !y.includes(t)), few = iso(inOne(y.slice(0, y.length > 4 ? 3 : 4))), left = y.length - 3, one = l => iso(inOne(l));
    if (!y.length) out.push(tr`How it is done is not said any more`); else if (!x.length) out.push(asks(y) ? (y.length > 4 ? tr`Asks: ${few} and ${left} more` : tr`Asks: ${few}`) : y.length > 4 ? tr`Goes through: ${few} and ${left} more` : tr`Goes through: ${few}`);
    else { if (plus.length) out.push(asks(plus) ? tr`Now also asks: ${one(plus)}` : tr`Now also: ${one(plus)}`); if (minus.length) out.push(asks(minus) ? tr`No longer asks: ${one(minus)}` : tr`No longer: ${one(minus)}`); if (!plus.length && !minus.length) out.push(tr`Goes through it in another order`); }
  }
  if (a.instructions !== b.instructions) {
    const x = items(a.instructions), y = items(b.instructions), plus = y.filter(t => !x.includes(t)), minus = x.filter(t => !y.includes(t)), called = t => { const p = address(t), rest = plus.includes(t) ? minus : plus; return rest.some(q => address(q).name === p.name) ? p.file || p.href || p.name : p.name; }, what = l => { const all = list(l.map(t => iso(called(t)))); return !l.every(t => address(t).skill) ? tr`the instructions ${all}` : l.length > 1 ? tr`the skills ${all}` : tr`the skill ${all}`; };
    if (plus.length) out.push(minus.length ? tr`Follows ${what(plus)}, not ${what(minus)}` : tr`Follows ${what(plus)}`); else if (minus.length) out.push(tr`No longer follows ${what(minus)}`);
  }
  return out;
}

// "read only" says more about a tool than the arrow that it reads
const toolNote = t => t.note || (t.how || []).filter(h => h !== 'uses').join(', ');
// The way of working beside that of an earlier version, as one list with what is gone where it stood: [[entry, 'added' | 'removed' | '']].
// now and was hold what facts() in parse.js says, { uses, way, links }, and k is one of these. What an earlier map did not say is no
// news, but a job that was described without a skill had none.
function beside(now, was, k) {
  const of = f => (k === 'uses' ? (f.uses ? f.uses.all : []) : f[k] || []), key = x => (k === 'uses' ? `${same(x.name)} ${toolNote(x)}` : k === 'way' ? x.text : x.file || x.href || x.name), said = f => !!(f.uses || (f.way || []).length);
  const y = of(now), x = was && (k === 'links' || (k === 'uses' ? now.uses : y.length)) ? of(was) : [], none = !!was && (k === 'uses' ? !!was.uses && was.uses.said === 'none' : k === 'links' && said(was)), old = x.map(key), cur = y.map(key);
  const out = y.map(e => [e, (old.length || none) && !old.includes(key(e)) ? 'added' : '']);
  old.forEach((q, i) => { if (cur.includes(q)) return; let at = out.length; while (at && !(old.indexOf(key(out[at - 1][0])) > -1 && old.indexOf(key(out[at - 1][0])) < i)) at--; out.splice(at, 0, [x[i], 'removed']); });
  // a file that moved keeps its name, so both say where they stand
  return k !== 'links' ? out : out.map(([l, m]) => [m && out.some(([o, s]) => s && s !== m && o.name === l.name) ? { ...l, name: l.file || l.href } : l, m]);
}

// What somebody may not do alone, as a sentence. "none" and "unknown" are answers too.
const bounds = (t, as = iso) => (unbound(t) ? cap(spoken(unbound(t))) : tr`Limits: ${as(t)}`);

// ---- what a new version changes ----
const LOAD = ['ct', 'times', 'parallel', 'people', 'batch'];
// how much work a step is, with how often it is done, how many at once and for how many together: "60 × 3 min, 4 at once"
function load(a, bare) {
  const n = k => readCount(a[k]).v || 1, t = v => (bare ? spell(sober(v)) : spell(v)), side = Math.min(n('times'), n('parallel')), more = [side > 1 && `${side} at once`, n('people') > 1 && `${n('people')} people`, n('batch') > 1 && `for ${n('batch')} together`].filter(Boolean).map(spoken);
  return [a.ct ? (n('times') > 1 ? `${n('times')} × ${t(a.ct)}` : t(a.ct)) : n('times') > 1 ? spoken(`${n('times')} times`) : '', ...more].filter(Boolean).join(', ');
}
// Two values of the same thing: "10 min → about 5 min". The same number twice is no news, unless only one of the two is a guess
const sober = v => plain(v).replace(/^\s*~\s*/, ''), lasts = (v, bare) => (v ? spell(bare ? sober(v) : v) : ''), pays = (v, bare) => (v ? circa(!bare && rough(v), spoken(sober(v))) : '');
function moved(x, y, say, guessed, none) {
  const [p, q] = [x, y].map(v => say(v, true)); if (p !== q) return tr`${say(x) || none} → ${say(y) || none}`;
  return !p || guessed(x) === guessed(y) ? '' : guessed(y) ? tr`${q}, now an estimate` : tr`${q}, no longer an estimate`;
}
const NUM = [['wait', 'Waiting', lasts], ['cost', 'Cost', pays], ['income', 'Income', pays]];
// What comes of the work that ends somewhere, when that counts for something else than before
const counted = (was, now) => (now === 'dropped' ? 'now counts as lost' : now === 'done' ? 'now counts as done' : was === 'dropped' ? 'no longer counts as lost' : 'no longer counts as done');
// What changed about a participant itself; how it looks and where it stands is not news. o and n are { n: node, f: facts }.
function news(o, n, by, intro = () => []) {
  const out = [], a = o.n.a, b = n.n.a, name = t => (t ? iso(t.name) : ''), who = id => (id === 'nobody' ? tr`nobody` : iso((by[id] || { name: id }).name)), kind = k => spoken(KIND[k].replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()));
  if (o.n.name !== n.n.name) out.push(tr`Was called ${iso(o.n.name)}`);
  if (o.n.kind !== n.n.kind) out.push(tr`Was ${kind(o.n.kind)}, now ${kind(n.n.kind)}`);
  if (a.by !== b.by) out.push(!b.by ? tr`Nobody is named for it any more` : a.by ? tr`${cap(who(b.by))} does it now, not ${who(a.by)}` : tr`${cap(who(b.by))} does it now`, ...(b.by ? intro(b.by) : []));
  if (a.role !== b.role && b.role) out.push(cap(iso(b.role)));
  if (a.goal !== b.goal && b.goal) out.push(tr`Goal: ${iso(b.goal)}`);
  if (a.review !== b.review) out.push({ human: tr`A person signs off`, model: tr`An AI check was added`, rule: tr`An automatic check was added` }[b.review] || tr`Is no longer checked`);
  if (a.limits !== b.limits) { const had = a.limits && !unbound(a.limits); if (had && (!b.limits || unbound(b.limits) === 'no limits')) out.push(tr`Has no limits any more`); else if (b.limits) out.push(bounds(b.limits)); }
  out.push(...manner(a, b));
  if (a.by === b.by) {
    const [r, s, m, t] = ['runtime', 'model'].flatMap(k => [name(o.f[k]), name(n.f[k])]);
    if (r !== s) out.push(!s ? tr`No longer runs on ${r}` : r ? tr`Runs on ${s}, not ${r}` : tr`Runs on ${s}`); if (m !== t) out.push(!t ? tr`No longer thinks with ${m}` : m ? tr`Thinks with ${t}, not ${m}` : tr`Thinks with ${t}`);
  }
  const none = spoken('none'), note = (w, t) => { if (t) out.push(`${spoken(w)}: ${t}`); };
  if (LOAD.some(k => a[k] !== b[k])) note('Work', moved(a, b, load, z => guess(z.ct), a.ct || b.ct ? none : spoken('done once')));
  for (const [k, w, say] of NUM) if (a[k] !== b[k]) note(w, moved(a[k], b[k], say, guess, none));
  if (a.on !== b.on) out.push(b.on ? tr`Runs in ${iso((n.zones.find(z => z.id === b.on) || { name: b.on }).name)}` : tr`Where it runs is not said any more`);
  if (a.holders !== b.holders) out.push(tr`People: ${tr`${a.holders || 1} → ${b.holders || 1}`}`);
  if (a.as !== b.as) out.push(b.as ? tr`Logs in as ${who(b.as)}` : tr`Logs in as itself`);
  if (a.api !== b.api) out.push(b.api === 'none' ? tr`Has no way in for software` : tr`Software can now talk to it`);
  if (a.status !== b.status) out.push(n.n.kind === 'end' ? cap(spoken(counted(a.status || 'done', b.status || 'done'))) : tr`Is ${spoken(b.status || 'live')} now`);
  if (a.data !== b.data) out.push(b.data ? tr`Holds ${iso(spoken(b.data))} data` : tr`Holds no ${iso(spoken(a.data))} data any more`);
  if (a.drill !== b.drill) out.push(b.drill ? (a.drill ? tr`Has another map inside` : tr`Has a map inside now`) : tr`The map inside is gone`);
  return out;
}
// ids in the order the run meets them; someone who is gone stands where they used to
function order(A, B) {
  const seq = lv => [...new Set([...lv.R.paths.flatMap(p => p.items.flatMap(x => [x.from, x.to])), ...lv.g.nodes.map(n => n.id)])].filter(Boolean), out = seq(B), old = seq(A);
  old.forEach((id, i) => { if (out.includes(id)) return; let k = i - 1; while (k >= 0 && !out.includes(old[k])) k--; out.splice(k < 0 ? 0 : out.indexOf(old[k]) + 1, 0, id); });
  return out;
}

// The change from D.from to D.to (see compare() in nest.js) as beats, one for everybody whose part in the work changes.
// A beat: { key, id, name, kind, mark, effect, lines, nodes, links, inside }. `id` is the piece of the picture to point at; ids and
// link keys are those of the picture with every map closed. An agent that only stands on its steps is told at the one it does, or
// gets a beat of its own that points at all of them.
function change(D, pre = '', inside = []) {
  const { from: A, to: B, status } = D, a = byId(A.g), b = byId(B.g), by = { ...a, ...b }, unit = unitOf(B.g), zones = [...B.g.zones, ...A.g.zones], fa = facts(A.g), fb = facts(B.g), ma = minutes(A), mb = minutes(B), up = id => pre + id, hidden = new Set(D.g.hidden || []);
  const st = id => status['n:' + id], human = (map, id) => !!map[id] && HUMAN.includes((performer(map, map[id]) || {}).kind), beats = index(), tasks = id => D.g.nodes.filter(s => s.kind === 'step' && [a[s.id], b[s.id]].some(s => s && s.a.by === id)).map(s => s.id), told = new Set();
  const at = (id, spot = id) => (beats[id] ??= { key: up(id), id: up(spot), name: by[id].name, kind: by[id].kind, mark: st(id) || 'changed', effect: '', lines: [], nodes: [up(spot)], links: [], inside, now: [], gone: [], got: [], lost: [], more: [], own: [], odds: [], after: [] });
  const fresh = (id, intro) => (a[id] && b[id] ? news({ n: a[id], f: fa[id] || {} }, { n: b[id], f: fb[id] || {}, zones }, by, intro) : []);
  // an agent that is new with its steps is introduced at the first of them
  const intro = id => { const n = b[id], f = fb[id] || {}; if (!n || told.has(id) || a[id]) return []; told.add(id); const run = [f.runtime && tr`runs on ${iso(f.runtime.name)}`, f.model && tr`thinks with ${iso(f.model.name)}`].filter(Boolean).join(', '); return [[spoken(KIND[n.kind]), run].filter(Boolean).join(', '), n.a.goal && tr`Goal: ${iso(n.a.goal)}`, n.a.limits && bounds(n.a.limits), ...manner({}, n.a)].filter(Boolean); };
  for (const n of D.g.nodes) {
    if (!st(n.id)) continue;
    if (hidden.has(n.id)) {
      const mine = tasks(n.id), lines = st(n.id) === 'changed' ? fresh(n.id) : []; if (!mine.length || !lines.length) continue; // what runs an agent is told by the agent
      if (mine.length === 1) at(mine[0]).own.push(...lines); else { const t = at(n.id, mine[0]); t.own.push(...lines); t.nodes = mine.map(up); }
      continue;
    }
    const c = D.inside[n.id], own = fresh(n.id); if (st(n.id) === 'changed' && !own.length) { if (n.kind === 'step' && hidden.has(n.a.by)) continue; if (c && c.changes && c.changes.length) continue; }
    at(n.id);
  }
  const al = Object.fromEntries(A.g.links.map(l => [linkKey(l), l])), L = D.g.links.map(l => ({ l, k: linkKey(l), s: status['l:' + linkKey(l)] })).filter(x => x.s), hop = l => l.type === 'hand' || l.type === 'event', calm = id => !['added', 'removed'].includes(st(id));
  // A lead that has a step done gives work to whoever does it. That is told by name, as long as they had none from it in the other version
  const helper = (l, map) => (LEADS.includes(l.type) && map[l.to] && map[l.to].kind === 'step' && map[map[l.to].a.by] ? map[l.to].a.by : ''), hires = (l, map, other, g) => { const who = helper(l, map); return who && who !== l.from && !g.links.some(x => x.from === l.from && LEADS.includes(x.type) && [x.to, helper(x, other)].includes(who)) ? tr`gives work to ${iso(map[who].name)}` : ''; };
  for (const { l, k, s } of L) {
    const step = by[l.from].kind === 'step' && hop(l), quiet = ['trigger', 'gate'].includes(by[l.from].kind) && l.type !== 'rework';
    // between two steps that stay, an arrow says where the work goes next; an arrow to or from a step that is new or gone belongs to that step
    const id = step || (quiet && hop(l)) ? (!calm(l.to) ? l.to : !calm(l.from) ? l.from : quiet ? l.to : l.from) : quiet ? l.to : l.from, mine = id === l.from, other = mine ? l.to : l.from, say = x => (mine ? does(x, by) : gets(x, by, unit));
    if (hop(l) && (step || quiet) && s !== 'changed' && calm(l.from) && calm(l.to)) {
      // the way now goes through a step that is new, or no longer through one that is gone: those steps tell it
      const want = s === 'removed' ? 'added' : 'removed', pass = L.some(x => x.s === want && x.l.from === l.from && hop(x.l) && !calm(x.l.to)) && L.some(x => x.s === want && x.l.to === l.to && !calm(x.l.from));
      if (pass) continue;
    }
    // how often each answer comes out of a decision is news about the decision, not about the step behind it
    if (quiet && s === 'changed' && by[l.from].kind === 'gate' && calm(l.from) && act(al[k], by) === act(l, by) && cost(al[k]) === cost(l)) {
      if (sure(al[k].a.p) === sure(l.a.p)) continue; const t = at(l.from), [p, q] = [al[k].a.p, l.a.p], line = `${cap(iso(l.label || by[l.to].name))}: ${shift(p, q, unit)}`; t.more.push(line); t.links.push(keyIn(pre, l)); t.nodes.push(up(l.to));
      const [x, y] = [p, q].map(share).sort((x, y) => x - y); if (x != null && y != null && y - x < .095 && y < x * 2) t.odds.push(line); continue;
    }
    if (step && s !== 'changed' && calm(l.from) && calm(l.to)) {
      const t = at(id); t.more.push(s === 'added' ? tr`Then: ${iso(by[l.to].name)}` : tr`No longer goes on to ${iso(by[l.to].name)}`); t.links.push(keyIn(pre, l)); if (s === 'added') t.nodes.push(up(other)); continue;
    }
    const t = at(id);
    if (s === 'added' && !mine && by[l.from].kind === 'trigger') t.after.push(tr`Comes right after “${iso(by[l.from].name)}”`);
    else if (s === 'added') t[mine ? 'now' : 'got'].push(step && mine ? null : (mine && hires(l, b, a, A.g)) || say(l)); else if (s === 'removed') t[mine ? 'gone' : 'lost'].push(step && mine ? null : (mine && hires(l, a, b, B.g)) || say(l)); else {
      // the same work at another price, or less often, is one short line with what differs; other work is told in full
      const o = al[k], x = say(o), y = say(l), same = (mine ? act : got)(o, by) === (mine ? act : got)(l, by), [p, q] = [o, l].map(z => (mine ? back(z) : z.a.p)), rarer = sure(p) !== sure(q) && (!mine || l.type === 'rework'), dearer = mine && cost(o) !== cost(l);
      const full = z => [counts(back(z)), cost(z)].filter(Boolean).join(', ') || tr`no time set`, price = z => cost(z) || tr`no time set`, news = rarer && dearer ? tr`${full(o)} → ${full(l)}` : rarer ? shift(p, q, mine ? '' : unit) : tr`${price(o)} → ${price(l)}`;
      if (x !== y) t.more.push(same && (rarer || dearer) ? `${cap(mine ? act(l, by) : got(l, by))}: ${news}` : mine ? tr`Does: ${tr`${x} → ${y}`}` : tr`Gets: ${tr`${x} → ${y}`}`);
    }
    t.links.push(keyIn(pre, l)); if (s !== 'removed' || t.mark === 'removed') t.nodes.push(up(other));
  }
  // what to look at twice stands with whoever it is about
  const twice = (t, k) => { const r = risky(status['r:' + k]).map(spoken); if (t && r.length) t.risk = [...new Set([...(t.risk || []), ...r])]; };
  for (const n of D.g.nodes) twice(beats[n.id] || beats[tasks(n.id)[0]], n.id); for (const { l, k } of L) twice(Object.values(beats).find(t => t.links.includes(keyIn(pre, l))), k);
  // the answers of a decision that is new, each with how often it comes, once the map says so for all of them
  const answers = id => { const l = by[id].kind === 'gate' ? D.g.links.filter(l => l.from === id && (hop(l) || l.type === 'rework') && status['l:' + linkKey(l)] !== 'removed') : [], p = l.map(l => share(back(l))), said = shares(p, unit).map((t, i) => t && circa(rough(back(l[i])), t)); return l.length && said.every(Boolean) ? l.map((l, i) => `${cap(iso(l.label || by[l.to].name))}: ${said[i]}`) : null; };
  // how long somebody is at a new step, and how long it lies there before
  const spent = a => { const work = a.ct && !blank(a.ct) && tr`${load(a)} of work`, rest = a.wait && !blank(a.wait) && (work ? tr`after waiting ${spell(a.wait)}` : cap(tr`waits ${spell(a.wait)}`)); return [work ? tr`Takes: ${[work, rest].filter(Boolean).join(', ')}` : rest, a.ct && blank(a.ct) && cap(works(a.ct)), a.wait && blank(a.wait) && cap(waits(a.wait))].filter(Boolean); };
  const doer = (name, role) => (!role ? tr`Done by ${iso(name)}` : /:/.test(role) ? `${tr`Done by ${iso(name)}`} (${iso(role)})` : `${tr`Done by ${iso(name)}`}: ${iso(role)}`);
  const out = [], line = (say, l) => { l = [...new Set(l.filter(Boolean))]; return l.length ? [say(l.join('; '))] : []; }, work = `${spoken('Work')}: `, called = id => a[id] && b[id] && tr`Was called ${iso(a[id].name)}`;
  const place = id => { const i = seq.indexOf(id); return i < 0 ? 1e9 : i; }, seq = order(A, B), rank = id => { const own = tasks(id).map(place); return own.length ? Math.min(...own) - .5 : place(id); }; // whoever does steps comes before the first of them
  for (const id of [...new Set([...seq, ...Object.keys(beats)])].sort((x, y) => rank(x) - rank(y))) {
    const t = beats[id], n = by[id];
    if (t) {
      const { now, gone, got: more1, lost, more, own, odds, after } = t, who = n.kind === 'step' && by[n.a.by]; for (const k of ['now', 'gone', 'got', 'lost', 'more', 'own', 'odds', 'after']) delete t[k]; t.nodes = [...new Set(t.nodes)];
      if (t.mark === 'added') t.lines.push(who ? doer(who.name, n.a.role) : [spoken(KIND[n.kind]), n.a.role && iso(n.a.role)].filter(Boolean).join(': '), ...(who ? intro(who.id) : []), ...after, ...line(x => tr`Gets: ${x}`, more1), ...(answers(id) || line(n.kind === 'gate' ? x => tr`Answers: ${x}` : x => tr`Does: ${x}`, now)), ...spent(n.a), ...(n.a.limits ? [bounds(n.a.limits)] : []));
      else if (t.mark === 'removed') { const left = n.kind === 'end' && A.R.paths.filter(p => p.end && p.end.id === id && p.share).reduce((s, p) => s + p.share, 0); if (left) t.lines.push(cap(tr`${of(left, unit)} ended here`)); else if (n.kind === 'end') t.lines.push(...(A.R.paths.some(p => p.end && p.end.id === id && p.share == null) ? [tr`Nobody knows how many ended here`] : [])); else t.lines.push(...(who ? [tr`Was done by ${iso(who.name)}`] : []), ...line(x => tr`Did: ${x}`, gone)); }
      else {
        t.lines.push(...(hidden.has(id) ? [] : fresh(id, intro)), ...own, ...line(x => tr`Now: ${x}`, now), ...line(x => tr`No longer: ${x}`, gone), ...after, ...line(x => tr`Now gets: ${x}`, more1), ...line(x => tr`No longer gets: ${x}`, lost), ...more);
        if (ma[id] && Math.abs((mb[id] || 0) - ma[id]) > ma[id] * .1) t.effect = mb[id] ? tr`${time(ma[id])} → ${time(mb[id])}` : human(b, id) ? tr`${time(ma[id])} → ${tr`no time given`}` : human(a, id) ? tr`${time(ma[id])} of people's work → none` : ''; else if (!ma[id] && mb[id]) t.effect = tr`${time(mb[id])} of work`;
        const often = a[id] && b[id] && LOAD.slice(1).some(k => a[id].a[k] !== b[id].a[k]); t.lines = [...new Set(t.lines)].filter(l => !t.effect || often || !l.startsWith(work)); // the time on top says it all, unless it is done more or less often
        // a new name, or an answer that comes a little more or less often, is a change in passing
        t.minor = !t.effect && !t.risk && t.lines.every(l => odds.includes(l) || l === called(id));
      }
      // a list or a program lights up together with whoever works with it
      if (!DOES.includes(n.kind) && n.kind !== 'end') for (const l of D.g.links) if (l.from === id || l.to === id) { t.links.push(keyIn(pre, l)); t.nodes.push(up(l.from === id ? l.to : l.from)); }
      if (t.lines.length || t.effect || t.mark !== 'changed') out.push(t);
    }
    const c = D.inside[id]; if (c && c.changes && c.changes.length) out.push(...change(c, up(id) + '/', [...inside, n.name]));
  }
  return out;
}
// ---- what the check finds, for a person ----
// The check speaks to whoever writes the map. This is for somebody who does not: without the keys, and in the language of the map. What is
// rare stays as the check puts it.
const FOUND = [
  [/^"([^"]*)" takes no part in anything on this map/, a => tr`“${a}” takes no part in anything on this map`],
  [/^agent "([^"]*)" has no limits:/, a => tr`Agent “${a}” has no limits. Say what it may not do alone`],
  [/^agent "([^"]*)" is named after a product/, a => tr`Agent “${a}” is named after a product, which does not say what it does. An agent is one job`],
  [/^agent "([^"]*)" has a name that fits any agent/, a => tr`Agent “${a}” has a name that fits any agent, which does not say what it does. An agent is one job`],
  [/^"([^"]*)" checks its own work: it does "([^"]*)" and then "([^"]*)"/, (a, b, c) => tr`“${a}” checks its own work: it does “${b}” and then “${c}”. Give the checking to somebody else, best with another model`],
  [/^step "([^"]*)" has no performer/, a => tr`Step “${a}” has nobody doing it`],
  [/^gate "([^"]*)" needs at least two ways out/, a => tr`Decision “${a}” needs at least two ways out`],
  [/^gate "([^"]*)": shares add to (\S+%)/, (a, n) => tr`Decision “${a}”: shares add to ${spoken(n)}, not 100%`],
  [/^gate "([^"]*)": way to "([^"]*)" has no share/, (a, b) => tr`Decision “${a}”: way to “${b}” has no share`],
  [/^gate "([^"]*)": the other ways already make up 100%, so nothing is left for the way to "([^"]*)"/, (a, b) => tr`Decision “${a}”: the other ways already make up 100%, so nothing is left for the way to “${b}”`],
  [/^every arrow out of "([^"]*)" has a share, but they/, a => tr`Every arrow out of “${a}” has a share, but nobody chooses there. Put a decision behind it`],
  [/^end "([^"]*)" has work after it/, a => tr`“${a}” is an end, but work goes on after it`],
  [/^nothing says what sets a run off/, () => tr`Nothing says what sets a run off`],
  [/^a run can stop after (".*") without an end/, l => tr`A run can stop after ${quoted([...l.matchAll(/"([^"]*)"/g)].map(m => m[1]))} without an end`],
  [/^the map does not say how often work goes back from "([^"]*)" to "([^"]*)"/, (a, b) => tr`The map does not say how often work goes back from “${a}” to “${b}”`],
  [/^drill map not found: (.+)/, f => tr`The map inside is missing: ${f}`],
  [/^unit: (.+) needs its plural behind it/, a => tr`“${a}” needs its plural behind it, as in “${'Rechnung / Rechnungen'}”`],
  [/^nothing leads to "([^"]*)", so it never happens/, a => tr`Nothing leads to “${a}”, so it never happens`],
];
const found = t => { for (const [re, say] of FOUND) { const m = t.match(re); if (m) return say(...m.slice(1).map(w => (w[0] === '"' ? w : iso(w)))); } return cap(t); };

module.exports = { iso, circa, unitOf, until, time, labour, effort, often, of, shares, many, people, byPeople, hands, minutes, headline, change, does, about, used, journey, journeys, turn, elsewhere, tell, itinerary, manner, bounds, beside, toolNote, inOne, waits, works, least, gaps, slack, lies, lacks, dropped, counted, outcomes, chapters, even, found };
