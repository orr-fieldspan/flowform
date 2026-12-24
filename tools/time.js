// Time for one run. Walks the map from its start, splits at every gate, and returns one path per outcome.
// Rules: a gate is an exclusive choice, so its branches are never added together; everything else happens in file order;
// a `back` link repeats the work between its two ends, so that work counts 1 / (1 - rework) times.
const { FLOW, DATA } = require('./parse.js');

const UNIT = { d: 1440, h: 60, m: 1, s: 1 / 60 };
const mins = t => { let m = 0; for (const x of String(t || '').matchAll(/(\d+(?:\.\d+)?)\s*(d|h|m|s)/g)) m += +x[1] * UNIT[x[2]]; return m; };
const fmt = m => {
  if (m > 0 && m < 1) return Math.round(m * 60) + 's';
  if (m < 5 && Math.round(m * 60) % 60) return `${Math.floor(Math.round(m * 60) / 60)}m ${Math.round(m * 60) % 60}s`;
  m = Math.round(m);
  if (m < 60) return m + 'm';
  if (m < 1440) return Math.floor(m / 60) + 'h' + (m % 60 ? ` ${m % 60}m` : '');
  const h = Math.round(m / 60), d = Math.floor(h / 24);
  return d + 'd' + (d < 7 && h % 24 ? ` ${h % 24}h` : '');
};
// Work is counted in hours, however much it is: "2d 6h of work" would leave the reader to guess how long a working day is.
const labour = m => (m < 600 ? fmt(m) : `${+(m / 60).toFixed(1)}h`);
// a value that ends in ? is a guess by whoever drew the map, not something the source said
const guess = v => /\?\s*$/.test(v || '');
// "~40%" -> 0.4; "unknown" or missing -> null
const share = p => { const m = String(p ?? '').match(/(\d+(?:\.\d+)?)\s*%/); return m ? +m[1] / 100 : null; };
// Whole percents, because more would look measured. Close to nothing and close to everything the first decimal is what counts,
// and a map whose own shares have decimals (digits) keeps them.
const pct = (p, digits = 0) => { const v = p * 100; return v > 0 && v < .05 ? 'under 0.1%' : v > 99.95 && v < 100 - 1e-9 ? 'over 99.9%' : +v.toFixed(v < 1 || (v > 99 && v < 100) ? 1 : digits) + '%'; };

const many = u => (/[^aeiou]y$/i.test(u) ? u.slice(0, -1) + 'ies' : /(s|x|z|ch|sh)$/i.test(u) ? u + 'es' : u + 's');
// ("2 crews. ~40 new requests a month", "request") -> { month: 40, about: true }; null unless the words say how many of the unit
// come in a time, because "180 clients at $20 a month" is no such number
const PER = { day: 21, week: 52 / 12, month: 1, quarter: 1 / 3, year: 1 / 12 }, EVERY = { daily: 'day', weekly: 'week', monthly: 'month', quarterly: 'quarter', yearly: 'year', annually: 'year' };
function volume(text, unit) {
  if (!unit) return null;
  const safe = s => s.replace(/[^\w\s]/g, '\\$&'), num = '(~|about |around |roughly |some )?(\\d[\\d,]*(?:\\.\\d+)?)(k)?(?:\\s*(?:-|–|to)\\s*(\\d[\\d,]*))?\\s+(?:(?!per\\b)[\\w\'-]+\\s+){0,2}?';
  const m = String(text || '').match(new RegExp(`${num}(?:${safe(many(unit))}|${safe(unit)})\\s*(?:(?:a|an|per|each|every|/)\\s*(day|week|month|quarter|year)|(daily|weekly|monthly|quarterly|yearly|annually))\\b`, 'i')); if (!m) return null;
  const val = x => +x.replace(/,/g, ''), n = val(m[2]) * (m[3] ? 1000 : 1), per = (m[5] || m[6]).toLowerCase();
  return { month: (m[4] ? (n + val(m[4])) / 2 : n) * PER[EVERY[per] || per], about: !!m[1] || !!m[4] };
}
// minutes of work that your own people do for one run, on average over every way it can end; null when a share is unknown
const people = R => (R.paths.length && R.paths.every(p => p.share != null) ? R.paths.reduce((t, p) => t + p.share * p.steps.reduce((a, s) => a + (['person', 'role'].includes(s.kind) ? s.ct : 0), 0), 0) : null);

const isFlow = l => FLOW.includes(l.type);
const timed = l => !!(l.a.ct || l.a.wait);
const starts = g => {
  const into = new Set(g.links.filter(isFlow).map(l => l.to)), out = new Set(g.links.filter(isFlow).map(l => l.from));
  const s = g.nodes.filter(n => n.kind === 'trigger' && out.has(n.id));
  const t = s.length ? s : g.nodes.filter(n => out.has(n.id) && !into.has(n.id));
  if (t.length) return t.map(n => n.id);
  const first = g.links.find(isFlow);
  return first ? [first.from] : [];
};

// drills: { "bot.flow": run } for nodes with `drill:`; their work time comes from the child map unless the map states one,
// and waiting inside the child is added to any wait before it starts.
function run(g, drills = {}) {
  const by = Object.fromEntries(g.nodes.map(n => [n.id, n]));
  const out = {};
  g.links.forEach((l, i) => { if (isFlow(l) || (DATA.includes(l.type) && (timed(l) || l.type === 'writes'))) (out[l.from] ??= []).push({ l, i }); });
  const performer = n => (n.a.by ? by[n.a.by] : n);
  const child = n => n.a.drill && drills[n.a.drill];
  const reached = new Set(), paths = [];
  const visitNode = (n, wait, l) => {
    const inner = l && DATA.includes(l.type) ? null : child(n), c = !n.a.ct && !(l && l.a.ct) ? inner : null;
    const viaEdge = l && l.a.ct && by[l.from].kind !== 'gate';
    // time on a link is the sender's work, except `runs`, where the one being run does it
    const src = viaEdge && l.type !== 'runs' && n.kind !== 'step' ? by[l.from] : n;
    return {
      from: l && l.from, to: n.id, key: l && `${l.from}|${l.type}|${l.to}`, link: l,
      name: n.kind === 'step' ? n.name : viaEdge && l.label ? l.label : src.name,
      who: performer(src).name, kind: performer(src).kind, doer: performer(src).id, mark: n.a.mark,
      wait: (wait || mins(n.a.wait)) + (inner ? inner.expected.wait : 0), inside: inner ? inner.expected.wait : 0, ct: c ? c.expected.work : mins((l && l.a.ct) || n.a.ct), rolled: !!c, times: 1,
      est: [l && l.a.ct, n.a.ct].some(guess) || !!(c && c.guesses.work), estWait: [l && l.a.wait, n.a.wait].some(guess) || !!(inner && inner.guesses.wait),
      quiet: ['trigger', 'gate', 'end'].includes(n.kind) || !!(l && toolCall(g, l)),
    };
  };
  // state: pending = nodes whose outgoing links still have to run (last one first)
  // mass = share, with the unknown ways of a gate splitting what is left; it lets rounded shares (99.9%) still add up
  const walk = (pending, used, items, p, unknown, branches, mass) => {
    while (pending.length) {
      const id = pending[pending.length - 1], n = by[id];
      const next = (out[id] || []).filter(e => !used.has(e.i));
      if (n.kind === 'end') return finish(items, p, unknown, branches, n, mass);
      if (!next.length) { pending = pending.slice(0, -1); continue; }
      const step = (e, rest, q, u, br) => {
        reached.add(e.i);
        const t = by[e.l.to], data = DATA.includes(e.l.type);
        const its = data && !timed(e.l) ? items : [...items, data ? { ...visitNode({ ...t, a: {} }, mins(e.l.a.wait), e.l), quiet: false } : visitNode(t, mins(e.l.a.wait), e.l)];
        return [[...rest, ...(e.l.type === 'reads' ? [] : [e.l.to])], new Set([...used, e.i]), its, q, u, br];
      };
      if (n.kind === 'gate') {
        const known = next.map(e => share(e.l.a.p)), left = Math.max(0, 1 - known.reduce((t, x) => t + (x || 0), 0)) / (known.filter(x => x == null).length || 1);
        for (const e of next) {
          const s = share(e.l.a.p);
          if (paths.length < 64) walk(...step(e, pending.slice(0, -1), s == null ? p : p * s, unknown || s == null, [...branches, e.l]), mass * (s ?? left));
        }
        return;
      }
      [pending, used, items, p, unknown, branches] = step(next[0], pending, p, unknown, branches);
    }
    finish(items, p, unknown, branches, null, mass);
  };
  const finish = (items, p, unknown, branches, end, mass) => {
    items = items.map(x => ({ ...x }));
    for (const b of g.links.filter(l => l.type === 'rework')) {
      const r = share(b.a.rework);
      if (!r || r >= 1) continue;
      let j = -1;
      items.forEach((x, k) => { if (x.to === b.from) j = k; });
      let i = items.findIndex(x => x.to === b.to), ownWait = i;
      if (i < 0) { i = items.findIndex(x => x.from === b.to); ownWait = -1; }
      if (i < 0 || j < i) continue;
      for (let k = i; k <= j; k++) { items[k].ct /= 1 - r; items[k].times /= 1 - r; if (k !== ownWait) { items[k].wait /= 1 - r; items[k].turns = (items[k].turns || 1) / (1 - r); } else items[k].wait += items[k].inside * r / (1 - r); items[k].inside /= 1 - r; }
    }
    const steps = items.filter(x => x.wait || x.ct);
    const work = steps.reduce((s, x) => s + x.ct, 0), wait = steps.reduce((s, x) => s + x.wait, 0);
    let acc = 0; const marks = [];
    for (const x of items) { acc += x.wait + x.ct; if (x.mark) marks.push({ name: x.mark, at: acc }); }
    paths.push({ end: end && { id: end.id, name: end.name, status: end.a.status || 'done' }, items, steps, marks, work, wait, total: work + wait, share: unknown ? null : p, atMost: p, mass, branches,
      untimed: items.filter(x => !x.quiet && !x.wait && !x.ct && !(x.name === x.who && steps.some(y => y.who === x.who && y.ct))).map(x => x.name) });
  };
  const s = starts(g);
  if (s.length) {
    const first = s.map(i => visitNode(by[i], 0, null)).filter(x => !x.quiet);
    walk(s.slice().reverse(), new Set(), first, 1, false, [], 1);
  }
  const done = paths.filter(x => !x.end || x.end.status === 'done');
  const main = done.slice().sort((a, b) => (b.share ?? -1) - (a.share ?? -1))[0] || paths[0] || { steps: [], items: [], marks: [], work: 0, wait: 0, total: 0, share: 1, untimed: [], branches: [] };
  const known = done.length && done.every(x => x.share != null), sum = done.reduce((t, x) => t + (x.share || 0), 0);
  const mean = f => (known && sum ? done.reduce((t, x) => t + f(x) * x.share, 0) / sum : null);
  const all = paths.length && paths.every(x => x.share != null), again = g.links.some(l => l.type === 'rework' && guess(l.a.rework)), guesses = { work: again || paths.some(x => x.steps.some(y => y.est)), wait: again || paths.some(x => x.steps.some(y => y.estWait)) };
  return {
    guesses, guessed: guesses.work || guesses.wait, digits: g.links.some(l => /\d\.\d/.test(l.a.p || '')) ? 1 : 0,
    paths, main, finishes: done.length && done.length === paths.length ? 1 : known ? sum / paths.reduce((t, x) => t + x.mass, 0) : null, dropped: paths.some(x => x.end && x.end.status === 'dropped'),
    average: known && done.length > 1 ? { total: mean(x => x.total), work: mean(x => x.work) } : null,
    // what a parent map takes from this one: work per run over every outcome, or the main path when shares are unknown
    expected: Object.fromEntries(['work', 'wait'].map(k => [k, all ? paths.reduce((t, x) => t + x[k] * x.share, 0) : main[k]])),
    rework: g.links.filter(l => l.type === 'rework' && l.a.rework),
    missed: g.links.filter((l, i) => timed(l) && !reached.has(i) && l.type !== 'rework'),
    order: number(g, by, out),
    names: Object.fromEntries(g.nodes.map(n => [n.id, n.name])),
  };
}

// Step numbers: 1, 2, 3, then a and b after a split (4a, 4b), b1 and b2 after a split inside branch b.
// Where the branches meet again the plain numbers resume. Everything that takes time has a number, and so has every hand-over;
// fetching data, filing it or calling a tool without a time of its own is part of the step that does it.
const toolCall = (g, l) => l.type === 'calls' && !timed(l) && !g.links.some(x => isFlow(x) && x.from === l.to);
function number(g, by, out) {
  const num = {}, used = new Set();
  const flows = id => (out[id] || []).filter(e => (isFlow(e.l) && !toolCall(g, e.l)) || (e.l.type === 'writes' && (out[e.l.to] || []).some(x => isFlow(x.l))) || (DATA.includes(e.l.type) && timed(e.l)));
  const onward = e => e.l.type !== 'reads'; // whoever is only read from does nothing next
  const reach = (id, seen = new Set()) => { if (!seen.has(id)) { seen.add(id); flows(id).filter(onward).forEach(e => reach(e.l.to, seen)); } return seen; };
  // walks on from `id`; stops at nodes in `stop` and reports them, so the enclosing split can carry on from there
  const go = (id, n, suf, stop, met) => {
    if (stop.has(id)) { met.add(id); return n; }
    const es = flows(id).filter(e => !used.has(e.i));
    if (by[id].kind === 'gate') {
      es.forEach(e => used.add(e.i));
      const sets = es.map(e => reach(e.l.to)), shared = new Set([...new Set(sets.flatMap(s => [...s]))].filter(x => sets.filter(s => s.has(x)).length > 1)), here = new Set();
      let top = n;
      es.forEach((e, k) => {
        const s = es.length < 2 ? suf : !suf || /\d$/.test(suf) ? suf + String.fromCharCode(97 + k) : suf + (k + 1);
        num[e.i] = `${n + 1}${s}`;
        top = Math.max(top, go(e.l.to, n + 1, s, new Set([...stop, ...shared]), here));
      });
      for (const m of here) top = go(m, top, suf, stop, met);
      return top;
    }
    for (const e of es) {
      if (used.has(e.i)) continue;
      used.add(e.i);
      if (by[e.l.to].kind === 'gate' && !e.l.label && !timed(e.l)) { n = go(e.l.to, n, suf, stop, met); continue; }
      num[e.i] = `${++n}${suf}`;
      if (onward(e)) n = go(e.l.to, n, suf, stop, met);
    }
    return n;
  };
  let n = 0;
  for (const s of starts(g)) n = go(s, n, '', new Set(), new Set());
  return Object.fromEntries(Object.entries(num).map(([i, v]) => { const l = g.links[i]; return [`${l.from}|${l.type}|${l.to}`, v]; }));
}

module.exports = { guess, run, mins, fmt, labour, share, pct, many, volume, people, starts };
