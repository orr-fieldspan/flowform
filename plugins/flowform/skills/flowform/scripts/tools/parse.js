// Flowform text form: .flow -> { title, state, volume, unit, units, language, source, baseline, zones, nodes, links }
const W = require('./words.js');
const KINDS = ['person', 'role', 'agent', 'model', 'supervisor', 'system', 'store', 'knowledge', 'external', 'item', 'resource', 'queue', 'pool', 'trigger', 'step', 'gate', 'end'];
// verb -> link type
const VERBS = {
  '->': 'hand', hands: 'hand', starts: 'event', waits: 'wait',
  runs: 'runs', calls: 'calls', assigns: 'assigns', asks: 'asks',
  escalates: 'escalate', pays: 'money', checks: 'checks',
  reads: 'reads', writes: 'writes', back: 'rework',
};
const HEADERS = ['title', 'state', 'volume', 'unit', 'language', 'source', 'baseline'];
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
  how: ['agent step', 'what it goes through to do the job, in order: "Is there a source? Does it say this?". A question mark or a semicolon ends each point'],
  tools: ['agent', 'everything it can open or use, such as "web browser, mail (read only)"; none, or unknown. What it reads, writes or calls by arrow counts as well'],
  instructions: ['agent step', 'where its instructions or its skill stand: a file or an https address, or several with commas between them'],
  runtime: ['agent', 'what runs it, such as Claude Code: the name, or the short name of a system line'],
  model: ['agent system', 'the model it uses, such as Gemini 3 Pro: the name, or the short name of a model line. On a system it holds for every agent that system runs'],
  limits: ['actor step', 'what it may not do alone'],
  // who, where, how
  by: ['step gate', 'who does it: the short name of an actor, or nobody'],
  on: ['actor step', 'the zone it runs in'],
  as: ['actor step arrow', 'the person whose login it uses'],
  holders: ['role', 'how many people fill the seat'],
  review: ['node arrow', 'how the work is checked: rule, model or human'],
  mode: ['system step gate model agent', 'how it decides: deterministic, reasoning or human'],
  status: ['end step', 'on an end: done, dropped or aside. On a step: live, partial, experiment or absent'],
  drill: ['actor step', 'a more detailed map of it, ./child.flow'],
  orchestrator: ['actor', 'true: it conducts the others, and stands at the head of their stage in the picture'],
  via: ['arrow', 'who carries it: the short name of an actor'],
  channel: ['step arrow', 'how it travels, such as email'],
  data: ['system external store knowledge item arrow', 'what kind of data it holds or carries: personal, health, payment, secret, or a word of your own'],
  api: ['system external', 'none: only a person or a screen robot can use it'],
  form: ['external', 'system: it is software of somebody else'],
  // numbers
  ct: ['node arrow', 'time somebody or something works on it: 15m, 3h, 2d. On a back line, the work of a whole extra round, instead of the steps it repeats'],
  wait: ['node arrow', 'time it lies there before that'],
  p: ['arrow', 'share of the runs that take this arrow: 40%, 12/40 or unknown. On a back line, the share that is sent back'],
  max: ['back', 'most rounds before the run goes on'],
  times: ['node arrow', 'how often it is done in one run, such as 4 for four photos'],
  parallel: ['node arrow', 'how many of these times run side by side'],
  people: ['node arrow', 'how many people do it together'],
  batch: ['node arrow', 'how many units are done in one go; work and cost are shared between them'],
  cost: ['node arrow', 'what it costs you each time, 0.30 USD, or 90 ILS/h for an hour of its work'],
  income: ['step end arrow', 'what comes in each time, written like a cost'],
  source: ['zone node arrow', 'where a number or a fact comes from'],
  // the picture
  role: ['node', 'a few words under the name: what it does here'],
  icon: ['node', 'badge: the name of an icon'], initials: ['node', 'badge: one to three letters'], image: ['node', 'badge: the address of a picture'], tint: ['node', 'badge colour'], fg: ['node', 'colour on the badge'],
  at: ['node', 'place on the picture: column,row'], scale: ['node', 'size, 1 is normal'], mark: ['node', 'a milestone, shown with the time it is reached'],
  load: ['resource', 'how much of it is in use'], capacity: ['resource', 'how much of it there is'],
  kind: ['zone', 'local, cloud, vendor or customer'],
  region: ['zone', 'where it stands: a country, or EU'],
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
// 10m..15m, which counts as its middle. `bad` says how to write a value that cannot be read, `to` is that value when it is clear.
const guess = v => /\?\s*$/.test(v || '');
const NUM = '\\d+(?:\\.\\d+)?', ONLY_NUM = new RegExp(`^${NUM}$`);
function value(v, one, wrong) {
  const s = String(v ?? '').trim(), t = s.replace(/^~\s*/, '').replace(/\s*\?$/, '').trim(), out = { guess: guess(s) };
  if (/^unknown$/i.test(t)) return { ...out, unknown: true };
  const no = hint => (/^(~?\d|unknown$)/.test(hint) ? { bad: `write ${hint}`, to: s.replace(t, hint) } : { bad: hint }); // the value itself, or a sentence
  if (/\d,\d{1,2}(?!\d)/.test(t)) return no(t.replace(/(\d),(\d)/, '$1.$2'));
  const parts = t.split(/\s*\.\.\s*/);
  if (parts.length > 2) return no(wrong(t));
  const b = one(parts[parts.length - 1]), a = parts.length < 2 ? b : one(parts[0], b);
  if (!a || !b) return no(wrong(t));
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
  ONLY_NUM.test(t) ? `add a unit: ${t}m, ${t}h or ${t}d` : /^p(t|\d)/i.test(t) ? iso(t) || 'write it as 2d, 3h 30m, 15m or 40s' : /\d[a-z\s]*(-|–|to)\s*\d/i.test(t) ? t.replace(/\s*(-|–|to)\s*(?=\d)/i, '..')
    : /^until/i.test(t) ? 'name days of the week: until tue, thu' : W.told(t, W.duration) || 'write it as 2d, 3h 30m, 15m or 40s');
// PT1H30M -> 1h 30m
const iso = t => { const m = t.match(/^p(?:(\d+)w)?(?:(\d+)d)?(?:t(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?)?$/i); return m && ['w', 'd', 'h', 'm', 's'].map((u, i) => m[i + 1] && m[i + 1] + u).filter(Boolean).join(' '); };
// "40%", "12/40" or "unknown"
const readShare = v => {
  const r = value(v, (t, next) => {
    const m = t.match(new RegExp(`^(${NUM})\\s*%$`)), f = t.match(/^(\d+)\s*\/\s*(\d+)$/), x = m ? m[1] / 100 : f && +f[2] ? f[1] / f[2] : next && ONLY_NUM.test(t) ? t / 100 : null;
    return x == null ? null : { v: x };
  }, t => (/^0?\.\d+$/.test(t) || (ONLY_NUM.test(t) && t < 1 && t > 0) ? `${+(t * 100).toFixed(2)}%` : ONLY_NUM.test(t) ? `${t}%` : /\d\s*%?\s*(-|–|to)\s*\d/.test(t) ? t.replace(/\s*(-|–|to)\s*(?=\d)/, '..') : W.told(t, W.portion) || 'write a share such as 40%, 12/40 or unknown'));
  return r.v > 1.00001 ? { bad: 'a share is at most 100%' } : r;
};
const readCount = v => { const r = value(v, t => (ONLY_NUM.test(t) ? { v: +t } : null), t => (t.match(/^(\d+)\s*(?:x|times|people|persons|rounds)$/i) || [])[1] || 'write a number such as 4, ~4 or 3..5'); return r.v === 0 ? { bad: 'write a number above 0' } : r; };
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
const READ = { ct: v => { const r = readTime(v); return r.days ? { bad: 'days of the week belong on wait:' } : r; }, wait: readTime, p: readShare, rework: readShare, times: readCount, parallel: readCount, people: readCount, batch: readCount, max: readCount, holders: readCount, cost: readMoney, income: readMoney };

// ---- lines ----
// An error about one line. `fix` is the edit that repairs it, `rest` says that the line is lost.
const oops = (text, more) => Object.assign(new Error('flowform: ' + text), more);
// an edit of `raw`, as long as the text to replace stands there once
const edit = (raw, old, to) => (old && raw.indexOf(old) >= 0 && raw.indexOf(old) === raw.lastIndexOf(old) ? { old, new: to } : undefined);
// an edit of the text at raw[i]: as much of the line as it takes to stand there only once
const spot = (raw, i, old, to) => { let a = i, b = i + old.length; const twice = () => raw.indexOf(raw.slice(a, b)) !== raw.lastIndexOf(raw.slice(a, b)); while (a > 0 && twice()) a--; while (b < raw.length && twice()) b++; return { old: raw.slice(a, b), new: raw.slice(a, i) + to + raw.slice(i + old.length, b) }; };
const TEXTS = ['goal', 'how', 'tools', 'limits', 'role', 'source', 'instructions']; // values that are sentences
// key: value pairs. A value is "quoted" or runs until the next key.
function attrs(s, raw, soft = e => { throw e; }) {
  const o = {};
  s = (s || '').trim();
  while (s) {
    const k = s.match(/^([A-Za-z][\w.-]*):\s*/);
    if (!k) throw oops(Object.keys(o).length && /"\s*$/.test(raw.slice(0, raw.lastIndexOf(s)))
      ? `"${s.replace(/\s+[A-Za-z][\w.-]*:.*$/, '')}" stands outside the quotes; put all of the value inside them, in: ${raw.trim()}` : `cannot read "${s}" in: ${raw.trim()}`, { rest: true });
    s = s.slice(k[0].length);
    const next = s.match(/^([A-Za-z]\w*):(?:\s|$)/), v = s.match(/^"([^"]*)"\s*/) || (next && (Object.hasOwn(READ, next[1]) || ['by', 'on'].includes(next[1])) ? ['', ''] : s.match(/^(.*?)(?:\s+(?=[A-Za-z][\w.-]*:(?:\s|$))|$)/)); let t = v[1].trim();
    if (!t) { soft(oops(`"${k[1]}:" has no value (quote values that contain a colon) in: ${raw.trim()}`)); s = s.slice(v[0].length).trim(); continue; }
    if (!v[0].startsWith('"')) {
      if (/^\[.*\]$/.test(t)) { const to = W.joined(k[1], t.slice(1, -1)); soft(oops(`"${k[1]}: ${t}" stands in square brackets; write ${k[1]}: ${to}`, { fix: edit(raw, t, to) })); t = to.replace(/^"(.*)"$/, '$1'); }
      if (/[,;]$/.test(t)) { const to = t.replace(/[\s,;]+$/, ''); soft(oops(`"${k[1]}: ${t}" ends in a ${t.endsWith(',') ? 'comma' : 'semicolon'}; keys are separated by spaces`, { fix: edit(raw, `${k[0]}${t}`, `${k[1]}: ${to}`) })); t = to; }
      const open = t.match(/\s(ct|wait|p|max|times|parallel|people|batch|cost|income)\s+(?=[~$€£₪]?\d)/); if (open && !TEXTS.includes(k[1])) { const to = t.replace(open[0], ` ${open[1]}: `); soft(oops(`"${open[1]}" needs a colon after it; now it is part of ${k[1]}:, in: ${raw.trim()}`, { fix: edit(raw, t, to) })); s = `${k[1]}: ${to} ${s.slice(v[0].length)}`.trim(); continue; }
      const glued = t.match(/\s([A-Za-z]\w*):(?=[^\s/])/); if (glued && Object.hasOwn(KEYS, glued[1])) soft(oops(`"${glued[1]}:" needs a space after it; now it is part of ${k[1]}:, in: ${raw.trim()}`, { fix: edit(raw, `${glued[1]}:`, `${glued[1]}: `) }));
    }
    if (Object.hasOwn(o, k[1])) soft(oops(`"${k[1]}:" is written twice in: ${raw.trim()}`)); else o[k[1]] = t;
    s = s.slice(v[0].length).trim();
  }
  return o;
}

// Drop a # comment, but not a # inside quotes or a colour such as #0f766e.
const uncomment = line => line.replace(/^\s*#.*$/, '').replace(/^((?:[^"]|"[^"]*")*?)\s#(\s.*)?$/, '$1').trim();

// Strict by default: something it cannot read stops it. An editor or `flowform check` passes an `errors` array instead; a line
// that cannot be read is then skipped, a value that cannot be read is left out, and both are listed as { line, text, fix }, with
// `lost` for a line that is not on the map now. fix is an edit of that line, when one repair stands out: { line, old, new }.
// Every zone, node and link carries its `line`.
const verbs = Object.keys(VERBS), title = id => id.replace(/_+/g, ' ').replace(/^./, c => c.toUpperCase());
const HEAD = /^(\w+):\s*(.+)$/, ZONE = /^zone\s+(\w+)\s+"([^"]+)"\s*(.*)$/, NODE = /^(\w+)\s+(\w+)\s+"([^"]+)"\s*(.*)$/, LINK = new RegExp(`^(\\w+)\\s+(${verbs.join('|')})\\s+(\\w+)\\s*(?:"([^"]*)")?\\s*(.*)$`);
const CHART = /^\s*(?:flowchart|graph)(?:-elk)?\s+(?:TB|TD|BT|RL|LR)\b/;
const PLACE = /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/;
// Can this line be read, whatever its values are worth?
const reads = s => { const n = s.match(NODE), m = s.match(ZONE) || (n && KINDS.includes(n[1]) && n) || s.match(LINK); if (!m) { const h = s.match(HEAD); return !!h && HEADERS.includes(h[1]); } try { const a = attrs(m[m.length - 1], s, () => {}); return !ZONE.test(s) || Object.keys(a).every(k => !Object.hasOwn(KEYS, k) || fits(k, {})); } catch { return false; } };
// Keys on lines of their own, in the way of YAML: `by: dana` under `step decide "Decide"`, or `tools:` with a list below it. They
// belong to the thing above them. For each row of such a block: { from, to, one }, where `one` says all of it on one line.
function blocks(rows, { repair, thing, kind }) {
  const out = [], deep = i => rows[i].search(/\S/), bare = i => uncomment(rows[i] || '').replace(/^(?:[-*•]|\d+[.)])\s+(?!>)/, ''), all = Object.keys(KEYS), known = v => v.split(/\s*(?:,|&|\band\b)\s*/).every(x => thing(x.replace(/^"(.*)"$/, '$1')));
  const isItem = i => /^\s*(?:[-*•]|\d+[.)])\s+\S/.test(rows[i] || '') && !reads(bare(i));
  // the value as it stands on one line: quotes around words, and one text for a list
  const worth = (key, v) => {
    const k = W.near(key, all, W.KEY) || key, t = v.replace(/[,;]$/, '').trim(); if (/^\[.*\]$/.test(t)) return W.joined(k, t.slice(1, -1));
    return !/^"[^"]*"$/.test(t) && /\s/.test(t) && (TEXTS.includes(k) || ['runtime', 'model'].includes(k) || /:\s|"/.test(t)) ? `"${t.replace(/^'(.*)'$/, '$1').replace(/"/g, "'")}"` : t;
  };
  for (let i = 0; i < rows.length; i++) {
    const head = bare(i).replace(/\s*[{:=]+$/, ''); if (!head || HEAD.test(head) || !(rows[i + 1] || '').trim()) continue;
    const is = head.match(/^(\w+)\s+(\w+)\b/), gate = is && (is[1] === 'gate' || kind(is[2]) === 'gate'), parts = [], notes = []; let j = i + 1;
    for (; j < rows.length; j++) {
      const t = bare(j); if (/^[}\])]+[,;]?$/.test(t)) continue; const m = t.match(/^"?([A-Za-z_][\w-]*)"?\s*[:=]\s*(.*)$/); if (!m) break;
      const [, key, v] = m, deeper = deep(j) > deep(i), points = known(v) && (W.pointer(key) || gate);
      // at the left edge, `source: ...` speaks about the whole map and `agent: Checker` is a thing of its own
      if (!Object.hasOwn(KEYS, key) && !points && !deeper && (W.isKind(key) || !W.near(key, all, W.KEY))) break;
      if (HEADERS.includes(key.toLowerCase()) && !deeper) break;
      let value = v; const l = [];
      if (/^[[|>]?-?$/.test(v)) { while (isItem(j + 1) || (rows[j + 1] || '').trim() && deep(j + 1) > deep(j) && !/^[\w-]+\s*:/.test(bare(j + 1)) && !reads(bare(j + 1))) l.push(bare(++j).replace(/[,;]$/, '')); value = v === '|' || v === '>' ? l.join(' ') : W.joined(W.near(key, all, W.KEY) || key, l.join(', ')); if (!l.length) { if (!deeper) break; continue; } }
      if (points || Object.hasOwn(KEYS, key) || /^(name|label|title|text)$/i.test(key) || W.near(key, all, W.KEY)) parts.push(`${key}: ${worth(key, value)}`); else notes.push(`  # ${key}: ${value}`);
    }
    if (!parts.length) continue;
    const say = [head, ...parts].join('  '), line = reads(say) ? say : repair(say); if (!line || line.includes('\n')) continue;
    const block = { from: i, to: j, one: [line, ...notes].join('\n') }; for (let k = i; k < j; k++) out[k] = block; i = j - 1;
  }
  return out;
}
function parse(text, errors) {
  const g = { title: '', zones: [], nodes: [], links: [] }, given = W.gershayim(text || '').split('\n'), plain = W.plainly(given.map(uncomment), KINDS.concat('zone'), verbs), rows = given.map(raw => { const line = uncomment(raw), to = plain(line); return to === line ? raw : raw.replace(line, () => to); }), found = [], lost = [];
  const fail = (line, e) => found.push({ line, text: e.message.replace(/^flowform: /, ''), ...(e.lost ? { lost: true } : {}), ...(e.whole ? { whole: true } : {}), ...(e.fix ? { fix: { line, ...e.fix } } : {}) });
  // a whole flowchart in Mermaid: one thing to say about it, not one for each line
  const chart = rows.findIndex(l => CHART.test(l));
  if (chart >= 0 && !rows.some(l => reads(uncomment(l)) && !HEAD.test(l))) {
    fail(chart + 1, Object.assign(new Error('this is a Mermaid flowchart and not a map yet; flowform mermaid chart.mmd map.flow makes a map of it'), { whole: true })); if (errors) errors.push(...found); else throw new Error(`flowform: line ${chart + 1}: ${found[0].text}`); return g;
  }
  const read = (raw, no) => {
    let line = uncomment(raw); const soft = e => fail(no, e), other = line.match(/^((?:[^"]|"[^"]*")*?\S)\s+\/\/(\s.*)?$/);
    if (other) { line = other[1]; soft(oops('a comment starts with #', { fix: spot(raw, raw.indexOf('//', other[1].length), '//', '#') })); }
    // numbers are read once here, so that a wrong one is found on the line it stands on and never counts as zero
    const keys = s => {
      const a = attrs(s, raw, soft);
      for (const k in a) if (Object.hasOwn(READ, k)) {
        const r = READ[k](a[k]); if (!r.bad) continue;
        const at = raw.match(new RegExp(`\\b${k}:\\s*"?${a[k].replace(/[^\w\s]/g, '\\$&')}"?`));
        soft(oops(`"${k}: ${a[k]}" cannot be read; ${r.bad}`, { fix: r.to && at && edit(raw, at[0], `${k}: ${r.to}`) })); delete a[k];
      }
      return a;
    };
    if (!line) return;
    let m;
    if ((m = line.match(HEAD)) && HEADERS.includes(m[1])) { if (g[m[1]]) soft(oops(`"${m[1]}:" is written twice`)); else g[m[1]] = m[2].replace(/^"(.*)"$/, '$1'); return; }
    if ((m = line.match(ZONE))) { g.zones.push({ ...attrs(m[3], raw, soft), id: m[1], name: m[2], line: no }); return; }
    if ((m = line.match(NODE)) && KINDS.includes(m[1])) {
      const a = keys(m[4]);
      if (a.at && !(PLACE.test(a.at) && a.at.split(',').every(v => Math.abs(v) <= 60))) { soft(oops(`"at: ${a.at}" is not a place; write column,row such as at: 2,0`)); delete a.at; }
      if (g.nodes.some(n => n.id === m[2])) throw oops(`"${m[2]}" is declared twice`);
      g.nodes.push({ id: m[2], kind: m[1], name: m[3], a, line: no }); return;
    }
    if ((m = line.match(LINK))) {
      const l = { from: m[1], type: VERBS[m[2]], to: m[3], label: m[4] || '', a: keys(m[5]), line: no }, nth = g.links.filter(x => x.from === l.from && x.type === l.type && x.to === l.to).length + 1;
      g.links.push(nth > 1 ? { ...l, nth } : l);
      return;
    }
    throw oops('cannot read line: ' + raw.trim(), { rest: true });
  };
  // a short name with other letters is read all the same, so that nothing else is wrong because of it
  rows.forEach((raw, i) => {
    if (raw === given[i]) return; const [was, now] = [given[i], raw].map(t => t.match(/[\p{L}\p{M}\d_]+/gu)), k = was.findIndex((t, j) => t !== now[j]);
    fail(i + 1, oops(`"${was[k]}" cannot be a short name${found.length ? '' : ', which has only the letters a to z, digits and _; the name in quotes can be in any language'}. Write: ${uncomment(raw)}`, { fix: { old: given[i], new: raw } }));
  });
  const mark = raw => { const to = W.paired(raw, Object.keys(KEYS), t => reads(uncomment(t))); return to && { text: `. A quote mark is missing. Write: ${uncomment(to)}`, fix: { old: raw, new: to } }; };
  rows.forEach((raw, i) => {
    try { read(raw, i + 1); } catch (e) { if (e.rest) lost.push([i + 1, raw, e]); else fail(i + 1, Object.assign(e, { lost: true })); return; }
    const open = /:\s*"[^"]*$/.test(uncomment(raw)) && mark(raw); if (open) fail(i + 1, oops(uncomment(raw) + open.text, { fix: open.fix })); // the last value of a line
  });
  // what to write instead of a line that cannot be read, now that all names are known
  const ids = g.nodes.map(n => n.id), names = new Map(g.nodes.map(n => [same(n.name), n.id]).reverse()), find = name => names.get(same(name)), kind = id => (g.nodes.find(n => n.id === id) || {}).kind, all = Object.keys(KEYS);
  const repair = line => W.repair(line, { kinds: KINDS, verbs, keys: all, reads, find, kind, untitled: !g.title }), told = new Set(), inside = lost.length ? blocks(rows, { repair, thing: x => (ids.includes(x) ? x : find(x)), kind }) : [];
  for (const [no, raw, e] of lost) {
    const line = uncomment(raw), w = line.split(/\s+/), say = (t, fix) => fail(no, oops(`${e.message.replace(/^flowform: /, '')}${t}`, { fix, lost: true })), out = { old: raw, new: '' };
    const block = inside[no - 1], better = block ? null : repair(line);
    const open = mark(raw);
    if (open) say(open.text, open.fix);
    else if (/^(\/\/|--(?!>)|%%|<!--)/.test(line)) say('. A comment starts with #', { old: raw, new: '# ' + line.replace(/^(\/\/|--|%%|<!--)\s*/, '').replace(/\s*-->$/, '') });
    else if (/^(```|~~~)/.test(line) || W.NEEDLESS.test(line)) say('. Leave this line out', out);
    // ready to use only when it joins something that is on the map
    else if (block) { // told once for all of its lines
      if (told.has(block)) continue; told.add(block); const more = block.to - no;
      fail(no, oops(block.from === no - 1 ? `${e.message.replace(/^flowform: /, '')}. Write: ${block.one}` : more ? `${line} and the ${more > 1 ? `${more} lines` : 'line'} below it belong on the line of what they are about: ${block.one}` : `${line} belongs on the line of what it is about: ${block.one}`, { lost: true, fix: { line: block.from + 1, old: rows.slice(block.from, block.to).join('\n'), new: block.one } }));
    }
    else if (better) { const l = better.split('\n'); say(l.length > 1 ? `. Write one arrow on each line: ${W.list(l, 'and')}` : `. Write: ${better}`, l.map(x => x.match(LINK)).every(x => !x || ids.includes(x[1]) || ids.includes(x[3])) ? edit(raw, line, better) : undefined); }
    else if ((line.match(/(-+>|=>|→)/g) || []).length > 1) say('. Write one arrow on each line');
    else if (/-+>|=>|→/.test(line) && /[[({]/.test(line)) say('. Give each thing a line of its own first, such as: step draft "Draft it" by: writer, and join them by their short names: draft -> send');
    else if (/^[\w ]+:\s/.test(line)) say(`. There is no ${line.split(':')[0]}: line; use ${W.list(HEADERS)}, or start it with # to keep it as a comment`, edit(raw, line, '# ' + line));
    else if (/^\w+\s+[\w-]*-[\w-]*\s+"/.test(line) || /^[\w-]*\w-\w[\w-]*\s/.test(line)) say(' (a short name is letters, digits and _, without a hyphen)');
    else if (/^[^\x00-\x7f]/.test(line) || /^\w+\s+[^\x00-\x7f"]/.test(line)) say(' (a short name is letters a to z, digits and _; the name in quotes can be in any language)');
    else if (/^\w+\s+\w+\s+"/.test(line) && !KINDS.concat('zone').includes(w[0])) say(`. There is no kind "${w[0]}"; use ${W.list(KINDS)}`);
    else if (/^\w+\s+[\w-]+\s+\w+/.test(line) && !verbs.includes(w[1]) && !KINDS.concat('zone').includes(w[0])) say(`. There is no verb "${w[1]}"; use ${W.list(verbs)}`);
    else say('');
  }
  // "unit: solicitud / solicitudes" is one and several of them
  const [one, several] = (g.unit || '').split(/\s+\/\s+/); if (several) Object.assign(g, { unit: one, units: several });
  if (several || (one && g.language && !/^en(g|\b)/i.test(g.language))) PLURAL.set(one, several || one);
  // a short name that no line declares: the full name of something, a slip, or a line is missing
  const known = (id, what, at, among = ids) => {
    if (!id || ids.includes(id)) return true;
    const own = lost.find(([, raw]) => { const m = uncomment(raw).match(/^(\w+)\s+"?([\w-]+)"?(?:\s+"([^"]*)"?)?/); return m && KINDS.includes(m[1]) && [m[2], m[3]].some(x => x && same(x) === same(id)); });
    if (own) { fail(at.line, oops(`${what} names "${id}", and the line that says what that is cannot be read: line ${own[0]}`, { lost: true })); return false; }
    const n = [find(id)].find(x => among.includes(x)) || W.near(id, among), row = rows[at.line - 1], once = [...row.matchAll(new RegExp(`(?<![\\w"])"?${id.replace(/[^\w\s]/g, '\\$&')}"?(?![\\w"])`, 'g'))];
    fail(at.line, oops(`${what} names unknown actor "${id}"${n ? `; did you mean ${n}?` : /^\w+$/.test(id) ? `; add a line for it, such as: person ${id} "${title(id)}"` : ''}`, { lost: true, fix: n && once.length === 1 ? spot(row, once[0].index, once[0][0], n) : undefined })); return false;
  };
  const able = g.nodes.filter(n => ACTORS.includes(n.kind)).map(n => n.id); // whoever can do a step
  g.links = g.links.filter(l => [known(l.from, 'link', l), known(l.to, 'link', l), known(l.a.via, 'via:', l)].every(Boolean));
  for (const n of g.nodes) {
    const all = (n.a.by || '').split(/\s*(?:,|\/|&|\+|\band\b)\s*/).map(x => (able.includes(x) ? x : find(x))); // two names after by:
    if (all.length > 1 && all.every(x => able.includes(x))) {
      const row = rows[n.line - 1], at = row.match(new RegExp(`\\bby:\\s*"?${n.a.by.replace(/[^\w\s]/g, '\\$&')}"?`)), team = all.every(x => ['person', 'role'].includes(g.nodes.find(q => q.id === x).kind)) && !n.a.people;
      fail(n.line, oops(`by: on "${n.id}" names ${all.length}, and a step is done by one. ${team ? `When they do it together, write by: ${all[0]} people: ${all.length}. When one goes on where the other stops, give each a step` : `Give each a step of their own, such as one that does it and one that looks over it`}`, { fix: team && at ? edit(row, at[0], `by: ${all[0]} people: ${all.length}`) : undefined })); n.a.by = all[0]; continue;
    }
    if (n.a.by !== 'nobody' && !known(n.a.by, `by: on "${n.id}"`, n, able)) delete n.a.by;
  }
  found.sort((a, b) => a.line - b.line);
  if (errors) errors.push(...found); else if (found.length) throw new Error(`flowform: line ${found[0].line}: ${found[0].text}`);
  return g;
}

// The word for several of a unit, where a map has said it. Only English makes it by a rule, so a map in another language says both.
const PLURAL = new Map(), plural = unit => PLURAL.get(unit);

// What each short name stands for. It can be any word, also one that every JavaScript object knows already, such as `constructor`,
// so nothing is looked up by it in a plain {}.
const byId = (list = [], of = x => x) => { const o = Object.create(null); for (const x of list) o[x.id] = of(x); return o; };

// how a run ends that comes to this end
const endsAs = n => (VALUES.status.end.includes(n.a.status) ? n.a.status : 'done');

// The same map without the words that mean nothing to the tools, such as `status: finished`, for whoever draws it.
function plain(g) {
  const tidy = (a, kind) => Object.fromEntries(Object.entries(a).filter(([k, v]) => { const may = k === 'status' ? VALUES.status[kind] : Object.hasOwn(VALUES, k) && VALUES[k]; return !Array.isArray(may) || may.includes(v); }));
  return { ...tidy(g), zones: g.zones.map(z => tidy(z)), nodes: g.nodes.map(n => ({ ...n, a: tidy(n.a, n.kind) })), links: g.links.map(l => ({ ...l, a: tidy(l.a) })) };
}

// ---- how a job is done ----
// Something a map says in a list, "web browser, mail (read, send)": the commas inside brackets belong to the words before them.
const items = v => String(v || '').split(/(?:,|;(?=\s))(?![^(]*\))/).map(s => s.trim()).filter(Boolean);
// the points of `how:`, in order: [{ text: 'Is there a source?', question: true }, { text: 'mark what is wrong' }]
const points = v => String(v || '').split(/\s*;\s*|(?<=[?\u061f\uff1f])\s+/).map(s => s.trim()).filter(Boolean).map(text => ({ text, ...(/[?\u061f\uff1f]$/.test(text) ? { question: true } : {}) }));
// Where instructions stand: { name, href } for an address, { name, file } for a file beside the map, { name } for anything else.
// A map can come from a stranger, so only href may become a link, and only a plain https address becomes an href: no script, no
// other scheme, and no name or password in front of the host, which would make it look like another one.
const FILE = /^(?!.*[\\\0-\x1f])(?:\.{0,2}\/(?!\/)\S+|[\w.-]+(?:\/[\w.@ -]+)*\.(?:md|mdc|txt|ya?ml|json|toml)|(?:[\w.@-]+\/)+[\w.@-]*)$/i;
function address(v) {
  const s = String(v).trim(), last = p => { const all = p.split('/').filter(x => x && x !== '.' && x !== '..'), end = all.pop() || p, skill = /^skill\.md$/i.test(end); return { name: (skill && all.pop()) || end, ...(skill || all.includes('skills') ? { skill: true } : {}) }; };
  if (/^https:\/\//i.test(s)) { try { const u = new URL(s); if (u.username || u.password) return { name: s }; const q = last(decodeURIComponent(u.pathname)); return { ...q, name: q.name === '/' ? u.hostname : q.name, href: u.href }; } catch { return { name: s }; } }
  return FILE.test(s) ? { ...last(s), file: s } : { name: s };
}
// The address of such a file on the web. at: { root: the address of the repository's files, dir: the folder of the map in it }, given by
// the reader and never by the map. A path that climbs out of root stays text.
function online(l, at) {
  if (l.href || !l.file || !at) return l;
  const root = address(`${at.root.replace(/\/+$/, '')}/`).href; if (!root) return l;
  const u = new URL([...String(at.dir || '').split(/[\\/]/), ...l.file.split('/')].filter(Boolean).map(encodeURIComponent).join('/'), root).href; return u.startsWith(root) ? { ...l, href: u } : l;
}

// What holds for each node, its own line first: an agent stands where its runtime stands and takes its login and its model from
// it, and a step takes everything from the actor that does it.
// { translator: { who: 'translator', runtime: { id: 'claude_code', name: 'Claude Code' }, model: { name: 'Gemini 3 Pro' }, on: 'laptop', as: 'owner', limits, drill, uses, way, links } }
// uses: what it can open or use, { said: 'listed' | 'none' | 'unknown', all: [{ name, note, id, how }] }, with what it reads, writes or
// calls by arrow; `said` is missing when the map has no tools: for it. way: the points of how:. links: where its instructions stand.
// A runtime or a model without a line of its own has a name and no id.
const same = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
function facts(g) {
  const by = byId(g.nodes), out = byId(), work = byId();
  // in a map inside another one, a program or a model can be named on a map around it: g.outer
  const far = (v, kinds) => (v && (g.outer || []).find(x => kinds.includes(x.kind) && (x.id === v || same(x.name) === same(v)))) || { name: v, a: {} };
  // only: nothing of another kind, for a tool called mail is not the start with the short name mail
  const named = (v, kinds, only) => { if (!v) return undefined; const n = (!only || (by[v] && kinds.includes(by[v].kind)) ? by[v] : null) || g.nodes.find(x => kinds.includes(x.kind) && same(x.name) === same(v)); return n ? { id: n.id, name: n.name } : { name: far(v, kinds).name }; };
  for (const n of g.nodes) if (n.kind === 'step' && by[n.a.by]) (work[n.a.by] ??= []).push(n.id);
  const pick = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
  const own = n => { const r = AGENTS.includes(n.kind) ? named(n.a.runtime, ['system']) : undefined, up = r && r.id ? by[r.id].a : { ...far(r && n.a.runtime, ['system']).a, on: undefined }; return pick({ who: n.id, runtime: r, model: named(n.a.model ?? up.model, ['model']), on: n.a.on ?? up.on, as: n.a.as ?? up.as, limits: n.a.limits, drill: n.a.drill, cost: n.a.cost }); };
  for (const n of g.nodes) if (n.kind !== 'step') out[n.id] = own(n);
  // the map of an agent that does one step is the map of that step
  for (const n of g.nodes) if (n.kind === 'step') { const w = by[n.a.by], o = (w && out[w.id]) || {}; out[n.id] = pick({ ...o, on: n.a.on ?? o.on, as: n.a.as ?? o.as, limits: n.a.limits ?? o.limits, drill: n.a.drill ?? (w && work[w.id].length < 2 ? o.drill : undefined) }); }
  // how the job is done: a step has its own points or those of who does it, and the instructions and tools of both
  const TOOL = ['system', 'store', 'knowledge', 'external', 'resource', 'model'], verb = l => ({ calls: 'uses', reads: 'reads', writes: 'writes' })[l.type];
  for (const n of g.nodes) {
    const w = n.kind === 'step' ? by[n.a.by] : n, ai = w && AGENTS.includes(w.kind); if (!ai && n.kind !== 'step') continue;
    const word = ai && w.a.tools, said = !word ? undefined : /^(none|unknown)$/i.test(word.trim()) ? word.trim().toLowerCase() : 'listed', all = [], mine = n.kind === 'step' ? [n.id, ...(ai ? [w.id] : [])] : [n.id, ...(work[n.id] || [])];
    if (said === 'listed') for (const t of items(word)) { const [, name, note] = t.match(/^(.*?)\s*(?:\(([^()]*)\))?$/), at = name && named(name, TOOL, true); all.push(pick({ name: at ? at.name : t, id: at && at.id, note: note || undefined })); }
    if (ai) for (const l of g.links) { if (!verb(l) || !mine.includes(l.from) || !TOOL.includes(by[l.to].kind)) continue; const t = all.find(x => x.id === l.to || same(x.name) === same(by[l.to].name)) || (all.push({ name: by[l.to].name }), all[all.length - 1]); t.id = l.to; t.how = [...new Set([...(t.how || []), verb(l)])]; }
    const way = points(n.a.how ?? (ai ? w.a.how : '')), links = [...new Set([...items(n.a.instructions), ...(ai ? items(w.a.instructions) : [])])].map(address);
    Object.assign(out[n.id], pick({ uses: said || all.length ? pick({ said, all }) : undefined, way: way.length ? way : undefined, links: links.length ? links : undefined }));
  }
  return out;
}
// Which agents share a runtime or a model: { runtime: [{ id, name, agents: ['lead', 'translator'] }], model: [...] }
function shared(g, f = facts(g)) {
  const list = k => { const out = byId(); for (const n of g.nodes) if (AGENTS.includes(n.kind) && f[n.id][k]) { const t = f[n.id][k]; (out[t.id || same(t.name)] ??= { ...t, agents: [] }).agents.push(n.id); } return Object.values(out); };
  return { runtime: list('runtime'), model: list('model') };
}
// Which data goes where: every arrow that carries data of some kind, written on the arrow or on what it reads or writes, with the
// zone it leaves and the zone it gets to. What an agent gets, its model gets as well.
function carried(g, f = facts(g)) {
  const by = byId(g.nodes), zones = byId(g.zones), kinds = v => String(v || '').split(/\s*,\s*/).filter(Boolean), zone = n => zones[(f[n.id] || {}).on];
  return g.links.flatMap(l => {
    const data = kinds(l.a.data || ([...DATA, 'calls'].includes(l.type) && by[l.to].a.data)); if (!data.length) return [];
    const [a, b] = ['reads', 'calls'].includes(l.type) ? [by[l.to], by[l.from]] : [by[l.from], by[l.to]], who = n => (n.kind === 'step' && by[n.a.by]) || n, m = AGENTS.includes(who(b).kind) && (f[b.id].model || {}).id;
    return [b, ...(m && by[m].a.on ? [by[m]] : [])].map(to => ({ link: l, data, from: who(a), to: who(to), out: zone(a), into: zone(to) }));
  });
}

// Two arrows can join the same two things (two answers of one gate that lead to one step); the second one gets a number.
const linkKey = l => `${l.from}|${l.type}|${l.to}${l.nth > 1 ? '|' + l.nth : ''}`;
module.exports = { parse, plain, plural, endsAs, byId, attrs, uncomment, linkKey, facts, shared, carried, address, online, items, points, same, fits, guess, readTime, readShare, readCount, readMoney, KINDS, ACTORS, AGENTS, VERBS, HEADERS, FLOW, DATA, KEYS, VALUES, READ };
