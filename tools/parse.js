// Flowform text form: .flow -> { title, state, volume, unit, source, baseline, zones, nodes, links }
const KINDS = ['person', 'role', 'agent', 'model', 'supervisor', 'system', 'store', 'knowledge', 'external', 'item', 'resource', 'queue', 'pool', 'trigger', 'step', 'gate', 'end'];
// verb -> link type
const VERBS = {
  '->': 'hand', hands: 'hand', starts: 'event', waits: 'wait',
  runs: 'runs', calls: 'calls', assigns: 'assigns', asks: 'asks',
  escalates: 'escalate', pays: 'money', checks: 'checks',
  reads: 'reads', writes: 'writes', back: 'rework',
};
const HEADERS = ['title', 'state', 'volume', 'unit', 'source', 'baseline'];
// Link types that move the run forward. Reads and writes are data access; back is rework.
const FLOW = ['hand', 'event', 'wait', 'runs', 'calls', 'assigns', 'asks', 'escalate', 'money'];
const DATA = ['reads', 'writes'];

// ---- keys ----
// Every key the tools read: what it stands on, and what it says. The parser, the checks and the table in SPEC.md share this one
// list, and `flowform check` calls any other key an error, because nobody would see it.
// actor: anyone or anything that takes part. agent: an agent or a supervisor. node: all of them, with steps, gates, ends, triggers.
const ACTORS = ['person', 'role', 'agent', 'model', 'supervisor', 'system', 'store', 'knowledge', 'external', 'item', 'resource', 'queue', 'pool'], AGENTS = ['agent', 'supervisor'];
const KEYS = {
  // an agent is one job. What runs it and which model it uses are facts about it, so six agents can share both
  goal: ['agent', 'what is true when its job is done'],
  instructions: ['agent', 'the file or address where its instructions stand'],
  runtime: ['agent', 'what runs it, such as Claude Code: the name, or the short name of a system line'],
  model: ['agent system', 'the model it uses, such as Gemini 3 Pro: the name, or the short name of a model line. On a system it holds for every agent that system runs'],
  limits: ['actor step', 'what it may not do alone'],
  // who, where, how
  by: ['step gate', 'who does it: the short name of an actor, or nobody'],
  on: ['actor step', 'the zone it runs in'],
  as: ['actor step arrow', 'whose login it uses'],
  holders: ['role person', 'how many people fill the seat'],
  review: ['node arrow', 'how the work is checked: rule, model or human'],
  mode: ['system step gate model agent', 'how it decides: deterministic, reasoning or human'],
  status: ['end step', 'on an end: done, dropped or aside. On a step: live, partial, experiment or absent'],
  drill: ['actor step', 'a more detailed map of it, ./child.flow'],
  orchestrator: ['actor', 'true: it conducts the others, and stands in the middle of the picture'],
  via: ['arrow', 'who carries it: the short name of an actor'],
  channel: ['step arrow', 'how it travels, such as email'],
  api: ['system external', 'none: only a person or a screen robot can use it'],
  form: ['external', 'system: it is software of somebody else'],
  // numbers
  ct: ['node arrow', 'time somebody or something works on it: 15m, 3h, 2d'],
  wait: ['node arrow', 'time it lies there before that'],
  p: ['arrow', 'share of the runs that take this arrow: 40%, 12/40 or unknown. On a back line, the share that is sent back'],
  max: ['back', 'most rounds before the run goes on'],
  times: ['node arrow', 'how often it is done in one run, such as 4 for four photos'],
  parallel: ['node arrow', 'how many of these times run side by side'],
  people: ['node arrow', 'how many people do it together'],
  batch: ['node arrow', 'how many units are done in one go; work and cost are shared between them'],
  cost: ['node arrow', 'what it costs each time, 0.30 USD, or 90 ILS/h for an hour of its work'],
  source: ['zone node arrow', 'where a number or a fact comes from'],
  // the picture
  role: ['node', 'a few words under the name: what it does here'],
  icon: ['node', 'badge: the name of an icon'], initials: ['node', 'badge: one to three letters'], image: ['node', 'badge: the address of a picture'], tint: ['node', 'badge colour'], fg: ['node', 'colour on the badge'],
  at: ['node', 'place on the picture: column,row'], scale: ['node', 'size, 1 is normal'], mark: ['node', 'a milestone, shown with the time it is reached'],
  load: ['resource', 'how much of it is in use'], capacity: ['resource', 'how much of it there is'],
  kind: ['zone', 'local, cloud, vendor or customer'],
  // older spellings, still read
  rework: ['back', 'the same as p: on a back line'], step: ['step arrow', 'write review: instead'],
};
// The groups that something belongs to, for the first column above.
const groups = x => (x.type ? (x.type === 'rework' ? ['arrow', 'back'] : ['arrow']) : !x.kind || !KINDS.includes(x.kind) ? ['zone'] : [x.kind, 'node', ...(ACTORS.includes(x.kind) ? ['actor'] : []), ...(AGENTS.includes(x.kind) ? ['agent'] : [])]);
const fits = (key, x) => KEYS[key][0].split(' ').some(w => groups(x).includes(w));
// keys that take one of a few words. `status` says how a way ends (end) or whether a step is really done (step).
const VALUES = {
  state: ['as-is', 'proposed'], review: ['rule', 'model', 'human'], mode: ['deterministic', 'reasoning', 'human'], api: ['none'], form: ['system'], orchestrator: ['true'],
  status: { end: ['done', 'dropped', 'aside'], step: ['live', 'partial', 'experiment', 'absent'] }, kind: ['local', 'cloud', 'vendor', 'customer'], step: ['check', 'judge'],
};

// ---- values ----
// Any number can end in ? (a guess by whoever drew the map), start with ~ (the source said "about") or be a range such as
// 10m..15m, which counts as its middle. `bad` says how to write a value that cannot be read.
const guess = v => /\?\s*$/.test(v || '');
const NUM = '\\d+(?:\\.\\d+)?', ONLY_NUM = new RegExp(`^${NUM}$`);
function value(v, one, wrong) {
  const s = String(v ?? '').trim(), t = s.replace(/^~\s*/, '').replace(/\s*\?$/, '').trim(), out = { guess: guess(s) };
  if (/^unknown$/i.test(t)) return { ...out, unknown: true };
  if (/\d,\d{1,2}(?!\d)/.test(t)) return { bad: `write ${t.replace(/(\d),(\d)/, '$1.$2')}, with a point` };
  const parts = t.split(/\s*\.\.\s*/);
  if (parts.length > 2) return { bad: wrong(t) };
  const b = one(parts[parts.length - 1]), a = parts.length < 2 ? b : one(parts[0], b);
  if (!a || !b) return { bad: wrong(t) };
  if (parts.length < 2) return { ...out, ...b };
  if (a.v > b.v) return { bad: 'a range goes from the smaller to the larger' };
  return { ...out, ...b, v: (a.v + b.v) / 2, ...(b.work == null ? {} : { work: (a.work + b.work) / 2 }), range: [a.v, b.v] };
}
// Minutes on the clock (v) and minutes of a person's work (work): a day of waiting is 24 hours, a day of work is 8.
const UNIT = {}, unit = (names, v, work) => names.split(' ').forEach(n => { UNIT[n] = { v, work }; });
unit('s sec secs second seconds', 1 / 60, 1 / 60); unit('m min mins minute minutes', 1, 1); unit('h hr hrs hour hours', 60, 60);
unit('d day days', 1440, 480); unit('w wk wks week weeks', 10080, 2400); unit('mo mos month months', 43200, 10080); unit('y yr yrs year years', 525600, 120960);
const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const span = (t, next) => {
  t = t.toLowerCase();
  if (ONLY_NUM.test(t) && next && next.unit) t += next.unit; // 10..15m
  if (/^0+$/.test(t)) return { v: 0, work: 0 };
  let v = 0, work = 0, last; const rest = t.replace(new RegExp(`(${NUM})\\s*([a-z]+)\\s*`, 'g'), (m, n, u) => { const q = Object.hasOwn(UNIT, u) && UNIT[u]; if (!q) return m; v += n * q.v; work += n * q.work; last = u; return ''; });
  return rest || !last ? null : { v, work, unit: last };
};
// "until tue, thu": the average wait for the next of these days, when cases come in evenly over the week
const slot = t => {
  const m = t.toLowerCase().match(/^until\s+(.+)$/); if (!m) return null;
  const on = m[1].split(/\s*(?:,|\band\b|\bor\b|\s)\s*/).filter(Boolean).map(w => WEEK.findIndex(d => w.startsWith(d) && 'sunday monday tuesday wednesday thursday friday saturday'.split(' ')[WEEK.indexOf(d)].startsWith(w)));
  if (!on.length || on.includes(-1)) return null;
  const days = [...new Set(on)].sort((a, b) => a - b), v = days.reduce((s, d, i) => s + (((days[i + 1] ?? days[0] + 7) - d) ** 2), 0) / 14 * 1440;
  return { v, work: v, days };
};
const readTime = v => value(v, (t, next) => slot(t) || span(t, next), t =>
  ONLY_NUM.test(t) ? `add a unit: ${t}m, ${t}h or ${t}d` : /^p(t|\d)/i.test(t) ? 'write 2d, 3h, 15m or 40s' : /\d[a-z\s]*(-|–|to)\s*\d/i.test(t) ? `write a range with two points: ${t.replace(/\s*(-|–|to)\s*(?=\d)/i, '..')}`
    : /^until/i.test(t) ? 'name days of the week: until tue, thu' : 'write it as 2d, 3h 30m, 15m or 40s');
// "40%", "12/40" or "unknown"
const readShare = v => {
  const r = value(v, (t, next) => {
    const m = t.match(new RegExp(`^(${NUM})\\s*%$`)), f = t.match(/^(\d+)\s*\/\s*(\d+)$/), x = m ? m[1] / 100 : f && +f[2] ? f[1] / f[2] : next && ONLY_NUM.test(t) ? t / 100 : null;
    return x == null ? null : { v: x };
  }, t => (/^0?\.\d+$/.test(t) || (ONLY_NUM.test(t) && t < 1 && t > 0) ? `write ${+(t * 100).toFixed(2)}%` : ONLY_NUM.test(t) ? `write ${t}%` : /\d\s*%?\s*(-|–|to)\s*\d/.test(t) ? `write a range with two points: ${t.replace(/\s*(-|–|to)\s*(?=\d)/, '..')}` : 'write a share such as 40%, 12/40 or unknown'));
  return r.v > 1.00001 ? { bad: 'a share is at most 100%' } : r;
};
const readCount = v => { const r = value(v, t => (ONLY_NUM.test(t) ? { v: +t } : null), () => 'write a number such as 4, ~4 or 3..5'); return r.v === 0 ? { bad: 'write a number above 0' } : r; };
// "0.30 USD" each time, or "90 ILS/h" for every hour of work
const SIGN = { $: 'USD', '€': 'EUR', '£': 'GBP', '₪': 'ILS', nis: 'ILS' };
const readMoney = v => {
  const plain = String(v ?? '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  return value(plain, (t, next) => {
    const h = /\s*(?:\/|\ban?\b|\bper\b)\s*h(?:(?:ou)?rs?)?$/i, m = t.replace(h, '').trim().match(new RegExp(`^([$€£₪])?\\s*(${NUM})\\s*([$€£₪]|[a-z]{3})?$`, 'i'));
    const c = m && (m[1] || m[3]); if (!m || (!c && !next)) return null;
    return { v: +m[2], currency: c ? SIGN[c.toLowerCase()] || c.toUpperCase() : next.currency, hourly: h.test(t) || !!(next && next.hourly) };
  }, () => 'write an amount and a currency: 0.30 USD each time, or 90 ILS/h for an hour of work');
};
const READ = { ct: v => { const r = readTime(v); return r.days ? { bad: 'days of the week belong on wait:' } : r; }, wait: readTime, p: readShare, rework: readShare, times: readCount, parallel: readCount, people: readCount, batch: readCount, max: readCount, holders: readCount, cost: readMoney };

// ---- lines ----
// key: value pairs. A value is "quoted" or runs until the next key.
function attrs(s, raw, soft = e => { throw e; }) {
  const o = {};
  s = (s || '').trim();
  while (s) {
    const k = s.match(/^([A-Za-z][\w.-]*):\s*/);
    if (!k) throw new Error(Object.keys(o).length && /"\s*$/.test(raw.slice(0, raw.lastIndexOf(s)))
      ? `flowform: "${s.replace(/\s+[A-Za-z][\w.-]*:.*$/, '')}" stands outside the quotes; put all of the value inside them, in: ${raw.trim()}` : `flowform: cannot read "${s}" in: ${raw.trim()}`);
    s = s.slice(k[0].length);
    const v = s.match(/^"([^"]*)"\s*/) || s.match(/^(.*?)(?:\s+(?=[A-Za-z][\w.-]*:(?:\s|$))|$)/);
    if (!v[1].trim()) throw new Error(`flowform: "${k[1]}:" has no value (quote values that contain a colon) in: ${raw.trim()}`);
    if (Object.hasOwn(o, k[1])) soft(new Error(`flowform: "${k[1]}:" is written twice in: ${raw.trim()}`)); else o[k[1]] = v[1].trim();
    s = s.slice(v[0].length).trim();
  }
  return o;
}

// Drop a # comment, but not a # inside quotes or a colour such as #0f766e.
const uncomment = line => line.replace(/^\s*#.*$/, '').replace(/^((?:[^"]|"[^"]*")*?)\s#(\s.*)?$/, '$1').trim();

// Strict by default: the first thing it cannot read stops it. An editor passes an `errors` array instead; lines that
// cannot be read are then skipped, a value that cannot be read is left out, and both are listed as { line, text }.
// Every zone, node and link carries the `line` it came from.
function parse(text, errors) {
  const g = { title: '', zones: [], nodes: [], links: [] };
  const verbs = Object.keys(VERBS).join('|');
  const fail = (line, e) => { const t = e.message.replace(/^flowform: /, ''); if (!errors) throw new Error(`flowform: line ${line}: ${t}`); errors.push({ line, text: t }); };
  const read = (raw, no) => {
    const line = uncomment(raw), soft = e => { if (!errors) throw e; fail(no, e); };
    // numbers are read once here, so that a wrong one is found on the line it stands on and never counts as zero
    const keys = s => { const a = attrs(s, raw, soft); for (const k in a) if (Object.hasOwn(READ, k)) { const r = READ[k](a[k]); if (r.bad) { soft(new Error(`flowform: "${k}: ${a[k]}" cannot be read; ${r.bad}`)); delete a[k]; } } return a; };
    if (!line) return;
    let m;
    if ((m = line.match(/^(\w+):\s*(.+)$/)) && HEADERS.includes(m[1])) { if (g[m[1]]) soft(new Error(`flowform: "${m[1]}:" is written twice`)); g[m[1]] = m[2].replace(/^"(.*)"$/, '$1'); return; }
    if ((m = line.match(/^zone\s+(\w+)\s+"([^"]+)"\s*(.*)$/))) { g.zones.push({ id: m[1], name: m[2], ...attrs(m[3], raw, soft), line: no }); return; }
    if ((m = line.match(/^(\w+)\s+(\w+)\s+"([^"]+)"\s*(.*)$/)) && KINDS.includes(m[1])) {
      const a = keys(m[4]);
      if (a.at && !(/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(a.at) && a.at.split(',').every(v => Math.abs(v) <= 60))) throw new Error(`flowform: "at: ${a.at}" is not a place; write column,row such as at: 2,0`);
      if (g.nodes.some(n => n.id === m[2])) throw new Error(`flowform: "${m[2]}" is declared twice`);
      g.nodes.push({ id: m[2], kind: m[1], name: m[3], a, line: no }); return;
    }
    if ((m = line.match(new RegExp(`^(\\w+)\\s+(${verbs})\\s+(\\w+)\\s*(?:"([^"]*)")?\\s*(.*)$`)))) {
      const l = { from: m[1], type: VERBS[m[2]], to: m[3], label: m[4] || '', a: keys(m[5]), line: no }, nth = g.links.filter(x => x.from === l.from && x.type === l.type && x.to === l.to).length + 1;
      g.links.push(nth > 1 ? { ...l, nth } : l);
      return;
    }
    throw new Error('flowform: cannot read line: ' + raw.trim() + (/^\w+\s+[\w-]*-[\w-]*\s+"/.test(line) || /^[\w-]*\w-\w[\w-]*\s/.test(line) ? ' (a short name is letters, digits and _, without a hyphen)' : ''));
  };
  (text || '').split('\n').forEach((raw, i) => { try { read(raw, i + 1); } catch (e) { fail(i + 1, e); } });
  const ids = new Set(g.nodes.map(n => n.id));
  const known = (id, what, line) => { if (!id || ids.has(id)) return true; fail(line, new Error(`flowform: ${what} names unknown actor "${id}"`)); return false; };
  g.links = g.links.filter(l => [known(l.from, 'link', l.line), known(l.to, 'link', l.line), known(l.a.via, 'via:', l.line)].every(Boolean));
  for (const n of g.nodes) if (n.a.by !== 'nobody' && !known(n.a.by, `by: on "${n.id}"`, n.line)) delete n.a.by;
  return g;
}

// What holds for each node, its own line first: an agent stands where its runtime stands and takes its login and its model from
// it, and a step takes everything from the actor that does it.
// { translator: { who: 'translator', runtime: { id: 'claude_code', name: 'Claude Code' }, model: { name: 'Gemini 3 Pro' }, on: 'laptop', as: 'owner', limits, drill } }
// A runtime or a model without a line of its own has a name and no id.
const same = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
function facts(g) {
  const by = Object.fromEntries(g.nodes.map(n => [n.id, n])), out = {}, work = {};
  const named = (v, kinds) => { if (!v) return undefined; const n = by[v] || g.nodes.find(x => kinds.includes(x.kind) && same(x.name) === same(v)); return n ? { id: n.id, name: n.name } : { name: v }; };
  for (const n of g.nodes) if (n.kind === 'step' && by[n.a.by]) (work[n.a.by] ??= []).push(n.id);
  const pick = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
  const own = n => { const r = AGENTS.includes(n.kind) ? named(n.a.runtime, ['system']) : undefined, up = r && r.id ? by[r.id].a : {}; return pick({ who: n.id, runtime: r, model: named(n.a.model ?? up.model, ['model']), on: n.a.on ?? up.on, as: n.a.as ?? up.as, limits: n.a.limits, drill: n.a.drill, cost: n.a.cost }); };
  for (const n of g.nodes) if (n.kind !== 'step') out[n.id] = own(n);
  // the map of an agent that does one step is the map of that step
  for (const n of g.nodes) if (n.kind === 'step') { const w = by[n.a.by], o = w ? out[w.id] : {}; out[n.id] = pick({ ...o, on: n.a.on ?? o.on, as: n.a.as ?? o.as, limits: n.a.limits ?? o.limits, drill: n.a.drill ?? (w && work[w.id].length < 2 ? o.drill : undefined) }); }
  return out;
}
// Which agents share a runtime or a model: { runtime: [{ id, name, agents: ['lead', 'translator'] }], model: [...] }
function shared(g, f = facts(g)) {
  const list = k => { const out = {}; for (const n of g.nodes) if (AGENTS.includes(n.kind) && f[n.id][k]) { const t = f[n.id][k]; (out[t.id || same(t.name)] ??= { ...t, agents: [] }).agents.push(n.id); } return Object.values(out); };
  return { runtime: list('runtime'), model: list('model') };
}

// Two arrows can join the same two things (two answers of one gate that lead to one step); the second one gets a number.
const linkKey = l => `${l.from}|${l.type}|${l.to}${l.nth > 1 ? '|' + l.nth : ''}`;
module.exports = { parse, attrs, uncomment, linkKey, facts, shared, same, fits, guess, readTime, readShare, readCount, readMoney, KINDS, ACTORS, AGENTS, VERBS, HEADERS, FLOW, DATA, KEYS, VALUES };
