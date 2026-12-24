// A map, or the change from one version to the next, in plain words: for the walk-through on the page, for the list of changes
// and for a pull request. Everything said here is read off the map; nothing is made up, and a guess stays a guess.
const { run, share, guess, mins } = require('./time.js'), { linkKey, FLOW, DATA } = require('./parse.js'), { KIND } = require('./nodes.js');

// ---- numbers, the way people say them ----
const time = m => {
  if (m > 0 && m < 1) return `${Math.round(m * 60)} sec`;
  if (m < 5 && Math.round(m * 60) % 60) return `${Math.floor(m)} min ${Math.round(m * 60) % 60} sec`;
  m = Math.round(m); if (m < 60) return `${m} min`;
  if (m < 1440) { const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} min` : `${h} hour${h > 1 ? 's' : ''}`; }
  const h = Math.round(m / 60), d = Math.floor(h / 24), r = d < 7 ? h % 24 : 0; return `${d} day${d > 1 ? 's' : ''}${r ? ` ${r} h` : ''}`;
};
// a Hebrew or Arabic name inside an English sentence keeps its own direction, and the numbers after it stay where they belong
const iso = s => (/[\u0590-\u08ff]/.test(s) ? `\u2068${s}\u2069` : String(s ?? ''));
// work adds up in hours: nobody works "3 days 15 h"
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const effort = m => (m >= 90 ? `${Math.round(m / 60)} hours` : `${Math.round(m)} minutes`);
const many = u => (/[^s]s$/i.test(u) && !/(us|is|as)$/i.test(u) ? u : /[a-z]$/i.test(u) ? u.replace(/([^aeiou])y$/i, '$1ie').replace(/(s|x|ch|sh)$/i, '$1e') + 's' : u); // only words in Latin letters get an s, and only when they have none
const often = p => { const n = Math.round(p * 10); return Math.abs(p * 10 - n) < .25 && n > 0 && n < 10 ? `${n} in 10` : p > .995 ? 'all' : `${+(p * 100).toFixed(p < .1 ? 1 : 0)}%`; };
const of = (p, unit) => { const s = often(p); return s + (s.endsWith('%') ? ' of ' : ' ') + iso(many(unit)); };
// "~400 bills a month" -> { n: 400, a: 400 } where `a` is how many that makes in a month
const MONTH = { 'working day': 21, day: 30, week: 4.33, month: 1, quarter: 1 / 3, year: 1 / 12 };
function volume(text) {
  const m = String(text || '').match(/(\d[\d,]*(?:\.\d+)?)\s*(k\b)?\s*([^\d,.;:]{0,40}?)\b(?:an?|per|each|every)\s+(working day|day|week|month|quarter|year)\b/i); if (!m) return null;
  const n = +m[1].replace(/,/g, '') * (m[2] ? 1000 : 1); return n ? { n, per: m[4].toLowerCase(), month: n * MONTH[m[4].toLowerCase()] } : null;
}

// ---- who spends how long ----
const HUMAN = ['person', 'role'], all = R => R.paths.reduce((s, p) => s + p.mass, 0) || 1;
const doer = (g, x) => { const by = id => g.nodes.find(n => n.id === id), l = x.link, own = l && l.a.ct && by(l.from).kind !== 'gate' && l.type !== 'runs' && by(x.to).kind !== 'step', n = by(own ? l.from : x.to); return (n && n.a.by && by(n.a.by)) || n; };
// minutes of people's work in one average run, the maps inside included
function people(level) {
  const part = level.R.paths.reduce((s, p) => s + p.mass * p.steps.reduce((t, x) => { const m = x.rolled && level.inside[x.to]; return t + (m ? (m.R.expected.work ? x.ct * people(m) / m.R.expected.work : 0) : HUMAN.includes(x.kind) ? x.ct : 0); }, 0), 0);
  return part / all(level.R);
}
// { id: minutes } a participant works each time the run comes past
function minutes(level) {
  const out = {}; for (const p of level.R.paths) { const here = {}; for (const x of p.steps) { const d = doer(level.g, x); if (d) here[d.id] = (here[d.id] || 0) + x.ct; } for (const id in here) { const o = (out[id] ??= { m: 0, s: 0 }); o.m += p.mass; o.s += p.mass * here[id]; } }
  return Object.fromEntries(Object.entries(out).map(([id, o]) => [id, o.s / o.m]));
}

// The message on top: how long one run takes, for how many of them, and what that makes in a month.
function headline(level, before) {
  const unit = level.g.unit || 'run', R = level.R, m = R.main, was = before && before.R.main, out = { unit, now: m.total ? time(m.total) : '', was: was && was.total ? time(was.total) : '', better: was ? was.total - m.total : 0, guessed: R.guessed || !!(before && before.R.guessed), about: '', gain: '' };
  const done = R.paths.filter(p => !p.end || p.end.status === 'done'), rest = done.filter(p => p !== m && p.share), others = rest.reduce((s, p) => s + p.share, 0), mean = others ? rest.reduce((s, p) => s + p.total * p.share, 0) / others : 0;
  if (R.paths.length > 1 && m.share != null) out.about = `for ${of(m.share, unit)}` + (mean > m.total * 1.5 && others > .02 ? `, the others take about ${time(mean)}` : ''); else out.about = m.work && m.wait ? `per ${iso(unit)}, ${time(m.work)} of it work` : m.total ? `per ${iso(unit)}, ${m.wait ? 'all of it waiting' : 'no waiting'}` : '';
  if (before && (m.work || was.work)) {
    const a = people(before), b = people(level), v = volume(level.g.volume || before.g.volume), d = a - b, on = v ? d * v.month : d;
    if (Math.abs(d) > .5) { const t = v ? `about ${effort(Math.abs(on))}` : time(Math.abs(d)); out.gain = `${d > 0 ? `Frees ${t}` : `Takes ${v ? t.replace(/(\w+)$/, 'more $1') : t + ' more'}`} of people's work ${v ? 'a month' : `per ${iso(unit)}`}`; out.month = v ? { n: v.month, before: a * v.month, after: b * v.month } : null; }
  }
  return out;
}

// ---- a line of the map, said by the one whose story it is ----
const VERB = { hand: 'hands work to', event: 'starts', runs: 'runs', calls: 'uses', assigns: 'gives work to', asks: 'asks', escalate: 'escalates to', reads: 'reads', writes: 'writes to', rework: 'sends back to', wait: 'waits for', money: 'pays', checks: 'checks' };
const plain = v => String(v).replace(/\s*\?\s*$/, ''), spell = v => (guess(v) ? 'about ' : '') + (/^\s*[\d.]+\s*[dhms]/.test(v) ? time(mins(v)) : plain(v));
const cost = l => [l.a.ct && spell(l.a.ct), l.a.wait && `${l.a.ct ? 'then ' : ''}waits ${spell(l.a.wait)}`].filter(Boolean).join(', ');
function act(l, by) {
  const to = iso(by[l.to].name); if (!l.label) return ['gate', 'end'].includes(by[l.to].kind) && l.type === 'hand' ? 'passes it on' : `${VERB[l.type] || l.type} ${to}`;
  return DATA.includes(l.type) || ['calls', 'asks', 'assigns', 'escalate'].includes(l.type) ? `${iso(l.label)} (${to})` : iso(l.label);
}
const does = (l, by) => act(l, by) + (cost(l) ? `, ${cost(l)}` : '');
const got = (l, by) => iso((by[l.from].kind !== 'trigger' && l.label) || by[l.from].name), part = (l, unit) => { const p = share(l.a.p); return p == null ? '' : (guess(l.a.p) ? 'about ' : '') + of(p, unit); };
const gets = (l, by, unit) => got(l, by) + (by[l.from].kind !== 'trigger' && part(l, unit) ? ` (${part(l, unit)})` : '');
// a trigger or a split does no work, so what it sends out belongs to whoever gets it
const owner = (l, by) => (['trigger', 'gate'].includes(by[l.from].kind) && l.type !== 'rework' ? l.to : l.from);
const byId = g => Object.fromEntries(g.nodes.map(n => [n.id, n]));

// what changed about a participant itself; how it looks and where it stands is not news
function facts(o, n, zones) {
  const out = [], a = o.a, b = n.a, zone = id => iso((zones.find(z => z.id === id) || {}).name || id);
  if (o.name !== n.name) out.push(`Was called ${iso(o.name)}`);
  if (o.kind !== n.kind) out.push(`Was ${KIND[o.kind].toLowerCase()}, now ${KIND[n.kind]}`);
  if (a.role !== b.role && b.role) out.push(cap(b.role));
  if (a.review !== b.review) out.push({ human: 'A person signs off', model: 'An AI check was added', rule: 'An automatic check was added' }[b.review] || 'Is no longer checked');
  if (a.limits !== b.limits) out.push(b.limits ? `Limits: ${iso(b.limits)}` : 'Has no limits any more');
  if (a.by !== b.by) out.push('Somebody else does it');
  for (const [k, w] of [['ct', 'Work'], ['wait', 'Waiting']]) if (a[k] !== b[k]) out.push(`${w}: ${a[k] ? spell(a[k]) : 'none'} → ${b[k] ? spell(b[k]) : 'none'}`);
  if (a.on !== b.on) out.push(b.on ? `Runs in ${zone(b.on)}` : 'Where it runs is not said any more');
  if (a.holders !== b.holders) out.push(`People: ${a.holders || 1} → ${b.holders || 1}`);
  if (a.as !== b.as) out.push(`Logs in as ${b.as || 'itself'}`);
  if (a.api !== b.api) out.push(b.api === 'none' ? 'Has no way in for software' : 'Software can now talk to it');
  if (a.status !== b.status) out.push(`Ends as ${b.status || 'done'}`);
  if (a.drill !== b.drill) out.push(b.drill ? (a.drill ? 'Has another map inside' : 'Has a map inside now') : 'The map inside is gone');
  return out;
}
// ids in the order the run meets them; someone who is gone stands where they used to
function order(A, B) {
  const seq = lv => [...new Set([...lv.R.paths.flatMap(p => p.items.flatMap(x => [x.from, x.to])), ...lv.g.nodes.map(n => n.id)])].filter(Boolean), out = seq(B), old = seq(A);
  old.forEach((id, i) => { if (out.includes(id)) return; let k = i - 1; while (k >= 0 && !out.includes(old[k])) k--; out.splice(k < 0 ? 0 : out.indexOf(old[k]) + 1, 0, id); });
  return out;
}

// The change from D.from to D.to (see compare() in nest.js) as beats, one for everybody whose part in the work changes.
// A beat: { id, name, kind, mark, effect, lines, nodes, links, inside }. Ids and link keys are those of the picture with every map closed.
function change(D, pre = '', inside = []) {
  const { from: A, to: B, status } = D, a = byId(A.g), b = byId(B.g), by = { ...a, ...b }, unit = B.g.unit || 'run', beats = {}, zones = [...B.g.zones, ...A.g.zones], ma = minutes(A), mb = minutes(B), up = id => pre + id;
  const at = id => (beats[id] ??= { id: up(id), name: by[id].name, kind: by[id].kind, mark: status['n:' + id] || 'changed', effect: '', lines: [], nodes: [up(id)], links: [], inside, now: [], gone: [], got: [], lost: [], more: [] });
  for (const n of D.g.nodes) if (status['n:' + n.id] && !(status['n:' + n.id] === 'changed' && !facts(a[n.id], b[n.id], zones).length && D.inside[n.id] && D.inside[n.id].changes && D.inside[n.id].changes.length)) at(n.id);
  const al = Object.fromEntries(A.g.links.map(l => [linkKey(l), l]));
  for (const l of D.g.links) {
    const st = status['l:' + linkKey(l)]; if (!st) continue;
    const id = owner(l, by), t = at(id), say = x => (id === l.to ? gets(x, by, unit) : does(x, by)), other = id === l.to ? l.from : l.to;
    if (st === 'added') t[id === l.to ? 'got' : 'now'].push(say(l)); else if (st === 'removed') t[id === l.to ? 'lost' : 'gone'].push(say(l)); else {
      // the same work at another price is one short line, other work is told in full
      const o = al[linkKey(l)], x = say(o), y = say(l), get = id === l.to, same = (get ? got : act)(o, by) === (get ? got : act)(l, by), n = q => (get ? part(q, unit) || 'nobody knows how often' : cost(q) || 'no time set');
      if (x !== y) t.more.push(same && n(o) !== n(l) ? `${get ? got(l, by) : cap(act(l, by))}: ${n(o)} → ${n(l)}` : `${get ? 'Gets' : 'Does'}: ${x} → ${y}`);
    }
    t.links.push(`${up(l.from)}|${l.type}|${up(l.to)}`); if (st !== 'removed' || t.mark === 'removed') t.nodes.push(up(other));
  }
  const out = [];
  for (const id of order(A, B)) {
    const t = beats[id], n = by[id];
    if (t) {
      const { now, gone, got, lost, more } = t, line = (w, list) => (list.length ? [`${w}: ${list.join('; ')}`] : []); for (const k of ['now', 'gone', 'got', 'lost', 'more']) delete t[k]; t.nodes = [...new Set(t.nodes)];
      if (t.mark === 'added') t.lines.push([KIND[n.kind], n.a.role && iso(n.a.role)].filter(Boolean).join(': '), ...line('Gets', got), ...line('Does', now), ...(n.a.limits ? [`Limits: ${iso(n.a.limits)}`] : []));
      else if (t.mark === 'removed') { const left = n.kind === 'end' && A.R.paths.filter(p => p.end && p.end.id === id && p.share).reduce((s, p) => s + p.share, 0); if (left) t.lines.push(cap(`${of(left, unit)} ended here`)); else t.lines.push(...line('Did', gone)); }
      else {
        t.lines.push(...facts(a[id], b[id], zones), ...line('Now', now), ...line('No longer', gone), ...line('Now gets', got), ...line('No longer gets', lost), ...more);
        if (ma[id] && Math.abs((mb[id] || 0) - ma[id]) > ma[id] * .1) t.effect = `${time(ma[id])} → ${mb[id] ? time(mb[id]) : 'none'}`; else if (!ma[id] && mb[id]) t.effect = `${time(mb[id])} of work`;
      }
      if (t.lines.length || t.mark !== 'changed') out.push(t);
    }
    const c = D.inside[id]; if (c && c.changes && c.changes.length) out.push(...change(c, up(id) + '/', [...inside, n.name]));
  }
  return out;
}

// One run as beats, in the order it happens: who does what on the usual way, then the other ways out.
function walk(level) {
  const { g, R } = level, by = byId(g), unit = g.unit || 'run', out = [], seen = new Set(), key = x => x.link && linkKey(x.link);
  const follow = (items, list) => {
    let t = null;
    for (const x of items) {
      const l = x.link, n = by[x.to]; if (!l) { if (n.kind !== 'trigger') list.push(t = { id: n.id, name: n.name, kind: n.kind, lines: n.a.role ? [n.a.role] : [], nodes: [n.id], links: [], work: x.ct }); continue; }
      const from = by[l.from]; if (seen.has(key(x))) continue; seen.add(key(x));
      if (from.kind === 'trigger' && !list.length) list.push(t = { id: from.id, name: from.name, kind: from.kind, lines: [from.a.role || 'This starts it'], nodes: [from.id], links: [], work: 0 });
      if (['trigger', 'gate'].includes(from.kind)) { if (t) { t.links.push(key(x)); t.nodes.push(l.to); } if (x.wait && t) t.lines.push(`waits ${time(x.wait)}`); continue; }
      if (!t || t.id !== from.id) list.push(t = { id: from.id, name: from.name, kind: from.kind, lines: from.a.role ? [from.a.role] : [], nodes: [from.id], links: [], work: 0 });
      t.lines.push(does(l, by)); t.links.push(key(x)); t.nodes.push(l.to); t.work += mins(l.a.ct);
      if (from.a.drill && level.inside[from.id]) t.drill = true;
      if (n.kind === 'gate') { const ways = g.links.filter(q => q.from === n.id && FLOW.includes(q.type)); list.push(t = { id: n.id, name: n.name, kind: 'gate', lines: ways.map(q => `${share(q.a.p) == null ? 'Not known how often' : often(share(q.a.p))}: ${iso(q.label || by[q.to].name)}`), nodes: [n.id, ...ways.map(q => q.to)], links: ways.map(linkKey), work: 0 }); }
    }
  };
  follow(R.main.items, out);
  if (R.main.end) out.push({ id: R.main.end.id, name: R.main.end.name, kind: 'end', lines: [R.main.total ? `After ${time(R.main.total)}${R.main.share != null && R.paths.length > 1 ? `, for ${of(R.main.share, unit)}` : ''}` : 'This is where it ends'], nodes: [R.main.end.id], links: [], work: 0 });
  for (const p of R.paths) if (p !== R.main && p.end) {
    const rest = p.items.filter(x => x.link && !seen.has(key(x))), last = p.branches[p.branches.length - 1], ids = [...new Set(rest.flatMap(x => [x.from, x.to]))];
    out.push({ id: p.end.id, name: p.end.name, kind: 'end', other: true, lines: [`${p.share == null ? `Some ${many(unit)}` : of(p.share, unit)}${last && last.label ? `: ${iso(last.label)}` : ''}`, ...rest.filter(x => !['trigger', 'gate'].includes(by[x.from].kind)).map(x => `${iso(by[x.from].name)}: ${does(x.link, by)}`), ...(p.total ? [`Takes ${time(p.total)}`] : [])], nodes: ids.length ? ids : [p.end.id], links: rest.map(key), work: 0 }); rest.forEach(x => seen.add(key(x)));
  }
  return out.map(t => ({ ...t, nodes: [...new Set(t.nodes)], effect: t.work ? time(t.work) : '' }));
}
module.exports = { iso, time, effort, often, of, many, volume, people, minutes, headline, change, walk, does };
