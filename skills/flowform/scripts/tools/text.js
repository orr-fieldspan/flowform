// Working on .flow text itself, for editors and chats: colour it, suggest what comes next, change one value and leave the
// rest of the line alone, say in plain words why a line cannot be read, and find the maps in a pasted chat answer.
const { parse, facts, fits, KINDS, VERBS, HEADERS, KEYS, VALUES, AGENTS } = require('./parse.js'), { duration, portion } = require('./words.js'), { isFlowchart, versions } = require('./mermaid.js'), { tr } = require('./tongue.js');

// a few words each, short enough for a button on a phone; the full meaning stands in language.js and parse.js
const WHAT = {
  kind: { person: 'one person', role: 'a seat or a team', agent: 'AI with one job', model: 'an AI model', supervisor: 'AI that watches AI', system: 'software', store: 'a place data lives', knowledge: 'know-how, written or not', external: 'an outside party', item: 'the thing being worked on', resource: 'limited capacity', queue: 'work waiting in line', pool: 'a pile of cases', trigger: 'what starts the work', step: 'a piece of work somebody does', gate: 'a decision: one way out', end: 'where a run ends', zone: 'a place where things run' },
  verb: { '->': 'hands work on', starts: 'begins a run', runs: 'a conductor starts a step', calls: 'uses a tool', assigns: 'gives work to a person', asks: 'waits for an answer', escalates: 'leaves the normal way', reads: 'gets data from', writes: 'puts data into', back: 'sends back, done again', waits: 'nothing happens until', pays: 'money moves', checks: 'a supervisor watches' },
  key: {
    goal: 'when its job is done', limits: 'what it may not do alone', runtime: 'what runs it', model: 'which AI model it uses', instructions: 'where its instructions are', by: 'who does it', ct: 'working time', wait: 'waiting before it', p: 'share of runs', max: 'most rounds', review: 'who checks it', role: 'short description', drill: 'a map inside',
    times: 'how often in one run', parallel: 'how many at once', people: 'people working together', batch: 'done in one go', cost: 'what it costs', holders: 'how many people', on: 'where it runs', as: 'whose login', channel: 'how it travels', via: 'who carries it', status: 'how it ended', mode: 'how it decides', api: 'none: only by hand', form: 'software of somebody else', orchestrator: 'the conductor', source: 'where a number comes from',
    icon: 'badge picture', initials: 'badge letters', image: 'badge from an address', tint: 'badge colour', fg: 'colour on the badge', at: 'place: column,row', scale: 'size, 1 is normal', mark: 'milestone name', load: 'how much is in use', capacity: 'how much there is', kind: 'what sort of place',
  },
  head: { title: 'name of the process', state: 'as-is or proposed', volume: 'how much work', unit: 'what one run is', language: 'the language of the names', source: 'where this comes from', baseline: 'the map to compare with' },
};
// The keys of a line, the most useful ones first; how something looks comes last, older spellings not at all.
const FIRST = Object.fromEntries(Object.entries({
  agent: 'goal limits runtime model role instructions', supervisor: 'goal limits runtime model role', step: 'by ct wait review role drill cost times people', gate: 'by role', end: 'status', trigger: 'role wait', role: 'holders role', person: 'role', system: 'on model api role', model: 'role on cost', store: 'on role', knowledge: 'on role', external: 'form api role',
  link: 'wait channel review via ct', gated: 'p wait', back: 'p max wait ct', zone: 'kind',
}).map(([k, v]) => [k, v.split(' ')])), LAST = 'icon initials image tint fg at scale mark orchestrator source'.split(' '), OLD = ['rework', 'step'];
const thing = s => (s.type === 'zone' ? {} : s.type === 'link' ? { type: VERBS[s.verb] } : { kind: s.kind });
function keysOf(s, gated) {
  const first = FIRST[s.type === 'zone' ? 'zone' : s.type === 'node' ? s.kind : s.verb === 'back' ? 'back' : gated ? 'gated' : 'link'] || [], rank = k => (first.includes(k) ? first.indexOf(k) : LAST.includes(k) ? 200 + LAST.indexOf(k) : 100);
  return Object.keys(KEYS).filter(k => !OLD.includes(k) && fits(k, thing(s)) && !(k === 'p' && !gated && s.verb !== 'back')).sort((a, b) => rank(a) - rank(b));
}
// what can stand behind a key; a time or a share of one's own is a guess
const SAMPLE = { ct: ['5m?', '15m?', '1h?'], wait: ['1h?', '1d?', '3d?'], p: ['50%?', 'unknown'], max: ['3'], times: ['4'], parallel: ['3'], people: ['2'], batch: ['20'], cost: ['0.10 USD?', '60 EUR/h?'], holders: ['2'], drill: ['./inside.flow'], icon: ['spark', 'star4', 'chat', 'doc', 'table', 'wave', 'flow', 'form', 'clock', 'check', 'cloud', 'laptop', 'user', 'key'] };
const oneOf = (k, kind) => (Array.isArray(VALUES[k]) ? VALUES[k] : VALUES[k] ? VALUES[k][kind] || [] : SAMPLE[k] || []);
// programs and models: those on the map first, then a few that everybody knows, without a version that would be out of date
const KNOWN = { runtime: ['Claude Code', 'Gemini CLI', 'Codex', 'n8n'], model: ['Claude Opus', 'Claude Sonnet', 'Claude Haiku', 'Gemini Pro', 'Gemini Flash', 'GPT'] };
function named(g, k) {
  const F = facts(g), out = new Map(); for (const n of g.nodes) if (n.kind === (k === 'runtime' ? 'system' : 'model')) out.set(n.name.toLowerCase(), { text: n.id, label: n.name, find: n.name });
  for (const n of g.nodes) if (AGENTS.includes(n.kind) && F[n.id][k] && !F[n.id][k].id) out.set(F[n.id][k].name.toLowerCase(), { text: F[n.id][k].name });
  for (const t of KNOWN[k]) if (!out.has(t.toLowerCase())) out.set(t.toLowerCase(), { text: t }); return [...out.values()];
}

// ---- one line in pieces, with their places ----
const commentAt = raw => {
  if (/^\s*#/.test(raw)) return raw.indexOf('#');
  let q = false;
  for (let i = 0; i < raw.length; i++) { if (raw[i] === '"') q = !q; else if (raw[i] === '#' && !q && /\s/.test(raw[i - 1] || '') && /^(\s|$)/.test(raw.slice(i + 1))) return i; }
  return raw.length;
};
const LINK = new RegExp(`^(\\s*)(\\w+)(\\s+)(${Object.keys(VERBS).join('|')})(\\s+)(\\w+)(\\s*)("[^"]*")?`);
function scan(raw) {
  const end = commentAt(raw), body = raw.slice(0, end), out = { type: 'none', parts: [], attrs: [], end: body.trimEnd().length, comment: raw.slice(end) };
  const put = (cls, ...ts) => { for (const t of ts) out.parts.push([cls, t]); };
  let m, at = 0;
  if (!body.trim()) return out;
  if ((m = body.match(/^(\s*)(\w+)(:\s*)(.*)$/)) && HEADERS.includes(m[2])) { out.type = 'header'; out.key = m[2]; out.value = m[4].trim(); put('', m[1]); put('h', m[2] + m[3]); put('s', m[4]); return out; }
  if ((m = body.match(/^(\s*)(\w+)(\s+)(\w+)(\s+)("[^"]*")/)) && (KINDS.includes(m[2]) || m[2] === 'zone')) {
    Object.assign(out, { type: m[2] === 'zone' ? 'zone' : 'node', kind: m[2], id: m[4], name: m[6].slice(1, -1) });
    put('', m[1]); put('k k-' + m[2], m[2]); put('', m[3]); put('i', m[4]); put('', m[5]); put('s', m[6]); at = m[0].length;
  } else if ((m = body.match(LINK))) {
    Object.assign(out, { type: 'link', from: m[2], verb: m[4], to: m[6], label: m[8] ? m[8].slice(1, -1) : '' });
    put('', m[1]); put('i', m[2]); put('', m[3]); put('v', m[4]); put('', m[5]); put('i', m[6]); put('', m[7]); if (m[8]) put('s', m[8]); at = m[0].length;
  } else {
    const first = body.match(/^(\s*)(\S+)/); put('', first[1]); put(KINDS.includes(first[2]) || first[2] === 'zone' ? 'k k-' + first[2] : 'i', first[2]); put('', body.slice(first[0].length)); return out;
  }
  while (at < body.length) {
    const s = body.slice(at), gap = s.match(/^\s*/)[0], k = s.slice(gap.length).match(/^([\w-]+):\s*/);
    if (!k) { put('', s); break; }
    const rest = s.slice(gap.length + k[0].length), v = rest.match(/^"([^"]*)"/) || rest.match(/^(.*?)(?=\s+[\w-]+:(?:\s|$)|\s*$)/);
    out.attrs.push({ key: k[1], value: v[1].trim(), start: at + gap.length, end: at + gap.length + k[0].length + v[0].length });
    put('', gap); put('a', k[0]); put(/\?\s*$/.test(v[1]) ? 'q' : 'x', v[0]);
    at += gap.length + k[0].length + v[0].length;
  }
  return out;
}

// ---- change one thing on a line ----
// a double quote between two Hebrew letters is part of the word; the language gets the letter that Hebrew has for it
const gershayim = s => s.replace(/([\u05d0-\u05ea])"(?=[\u05d0-\u05ea])/g, '$1\u05f4');
const tidy = v => gershayim(String(v)).replace(/\s*\n\s*/g, ' ').replace(/"/g, "'").trim();
// words in quotes where the tools would read them wrongly without, and where people read them better with
const TEXT = ['how', 'tools', 'goal', 'limits', 'role'], quote = (v, key) => (/(^|\s)[\w-]+:(\s|$)|\s#(\s|$)/.test(v) || (TEXT.includes(key) && /\s/.test(v)) ? `"${v}"` : v);
function setAttr(raw, key, value) {
  const s = scan(raw), was = s.attrs.find(a => a.key === key), v = quote(tidy(value ?? ''), key);
  if (was) return v ? raw.slice(0, was.start) + `${key}: ${v}` + raw.slice(was.end) : raw.slice(0, was.start).trimEnd() + raw.slice(was.end);
  return v ? raw.slice(0, s.end) + `  ${key}: ${v}` + (s.comment ? '  ' + s.comment : '') : raw;
}
const append = (raw, words) => { const s = scan(raw); return `${raw.slice(0, s.end)}  ${words}${s.comment ? '  ' + s.comment : ''}`; };
const rebuild = (raw, change) => { const s = scan(raw), parts = s.parts.map(p => [...p]); change(parts, s); return parts.map(p => p[1]).join('') + s.comment; };
const setName = (raw, name) => rebuild(raw, ps => { const p = ps.find(p => p[0] === 's'); if (p && tidy(name)) p[1] = `"${tidy(name)}"`; });
const setKind = (raw, kind) => rebuild(raw, ps => { const p = ps.find(p => p[0].startsWith('k ')); if (p) p[1] = kind; });
const setVerb = (raw, verb) => rebuild(raw, ps => { const p = ps.find(p => p[0] === 'v'); if (p) p[1] = verb; });
const setLabel = (raw, label) => rebuild(raw, (ps, s) => {
  const v = tidy(label), i = ps.findIndex(p => p[0] === 's');
  if (i >= 0) { ps[i][1] = v ? `"${v}"` : ''; return; }
  const k = ps.map(p => p[0]).lastIndexOf('i'); if (v && s.type === 'link') ps.splice(k + 1, 0, ['s', ` "${v}"`]);
});
const setEnd = (raw, side, id) => rebuild(raw, ps => { const at = ps.map((p, i) => (p[0] === 'i' ? i : -1)).filter(i => i >= 0); ps[at[side === 'from' ? 0 : at.length - 1]][1] = id; });
// another id for one step, wherever the file names it
const setId = (text, old, id) => text.split('\n').map(raw => {
  const out = ['node', 'link'].includes(scan(raw).type) ? rebuild(raw, ps => { for (const p of ps) if (p[0] === 'i' && p[1] === old) p[1] = id; }) : raw;
  return scan(out).attrs.reduce((r, a) => (['by', 'via'].includes(a.key) && a.value === old ? setAttr(r, a.key, id) : r), out);
}).join('\n');
// a header line such as title:, added at the top when the map has none
function setHeader(text, key, value) {
  const lines = text.split('\n'), i = lines.findIndex(l => scan(l).key === key), v = tidy(value || '');
  if (i >= 0) { if (v) lines[i] = `${key}: ${v}`; else lines.splice(i, 1); } else if (v) lines.splice(Math.max(0, HEADERS.indexOf(key) && lines.findIndex(l => scan(l).key) + 1), 0, `${key}: ${v}`);
  return lines.join('\n');
}
// columns lined up with spaces wrap badly on a phone: one space between words, two before each key
const squeeze = text => text.split('\n').map(raw => {
  if (/^\s*#/.test(raw)) return raw;
  const lead = raw.match(/^\s*/)[0], bits = raw.slice(lead.length).split(/("[^"]*")/);
  return lead + bits.map((x, i) => (i % 2 ? x : x.replace(/ {2,}/g, (m, at) => (/^[\w-]+:(\s|$)/.test(x.slice(at + m.length)) ? '  ' : ' ')))).join('');
}).join('\n');
// a short id nobody uses yet, taken from the name when it is written in Latin letters
const SMALL = new Set('a an the this that these is are it its be was were do does did can could will has have we our us you your they their i my in on at by with from to for of and or if not no any all new what who how which when where there'.split(' '));
function freshId(used, name = '') {
  const words = name.toLowerCase().match(/[a-z][a-z0-9]*/g) || [], base = (words.find(w => !SMALL.has(w)) || words[0] || 'step').slice(0, 12);
  let id = base, k = 2; while (used.has(id) || KINDS.includes(id) || VERBS[id] || id === 'zone' || HEADERS.includes(id)) id = base + k++;
  return id;
}

// ---- what can come next ----
// pos is the caret. Returns { from, to, items: [{ text, hint, select }] }: replace from..to with text, then select that much of it.
function suggest(text, pos) {
  const start = text.lastIndexOf('\n', pos - 1) + 1, line = text.slice(start, pos), none = { from: pos, to: pos, items: [] };
  if (/(^\s*|\s)#(\s|$)/.test(line)) return none;
  if ((line.match(/"/g) || []).length % 2) return { ...none, say: 'Type the words, then close the quote.' };
  const word = line.match(/[^\s"]*$/)[0], head = line.slice(0, line.length - word.length), rest = text.slice(pos).split('\n')[0], from = pos - word.length;
  const g = parse(text, []), ids = [...g.nodes].sort((a, b) => b.line - a.line), used = new Set([...g.nodes, ...g.zones].map(n => n.id)), t = head.trim().split(/\s+/).filter(Boolean);
  const give = (list, tail = ' ') => ({ from, to: pos, items: list.filter(x => x.text !== word && (x.find || x.text).toLowerCase().startsWith(word.toLowerCase())).slice(0, 24).map(x => ({ text: x.text + (x.tail ?? (rest.startsWith(' ') ? '' : tail)), label: x.label || x.text.trim(), hint: x.hint, select: x.select })) });
  const actor = n => ({ text: n.id, label: n.name, find: n.id, hint: n.id });
  const last = text.slice(0, start).trimEnd().split('\n').pop() || '';
  if (!t.length) {
    const kinds = KINDS.filter(k => k !== 'pool' && k !== 'item' && k !== 'queue').map(k => { const id = freshId(used, k === 'agent' ? 'agent' : k), name = { agent: tr`AI agent`, trigger: tr`What starts it`, end: tr`Done`, gate: tr`A question?`, store: tr`Where data lives`, external: tr`Outside party`, step: tr`What is done` }[k] || tr(k[0].toUpperCase() + k.slice(1)); return { text: `${k} ${id === k ? k[0] + (used.size + 1) : id} "${name}"`, label: k, find: k, hint: WHAT.kind[k], select: name, tail: '' }; });
    const heads = HEADERS.filter(h => !g[h]).map(h => ({ text: h + ':', label: h + ':', hint: WHAT.head[h] }));
    const linking = scan(last).type === 'link' || (scan(last).type === 'node' && g.nodes.length > 2);
    return give([...(linking ? ids.map(actor) : []), ...(g.title ? [] : heads.slice(0, 1)), ...kinds, ...(linking ? [] : ids.map(actor)), { text: 'zone', hint: WHAT.kind.zone }, ...heads.slice(g.title ? 0 : 1)]);
  }
  const s = scan(head), key = head.match(/([\w-]+):\s*$/);
  if (key) {
    const k = key[1], own = s.type === 'none' ? '' : k;
    if (own === 'on') return give(g.zones.map(z => ({ text: z.id, label: z.name })));
    if (own === 'by' || own === 'via') return give(ids.filter(n => !['step', 'gate', 'end', 'trigger', 'store', 'knowledge', 'item'].includes(n.kind)).map(actor));
    if (own === 'runtime' || own === 'model') return give(named(g, own));
    return give(oneOf(k, s.kind).map(v => ({ text: v, hint: v.endsWith('?') ? 'a guess' : undefined })));
  }
  if (t.length === 1 && (KINDS.includes(t[0]) || t[0] === 'zone')) return { ...none, say: 'Now a short id, then a name in quotes.' };
  if (t.length === 1 && !g.nodes.some(n => n.id === t[0])) return none;
  if (t.length === 1) { const kind = g.nodes.find(n => n.id === t[0]).kind; return give(['->', ...(kind === 'trigger' ? ['starts'] : []), ...Object.keys(VERBS).filter(v => v !== '->' && v !== 'hands' && !(kind === 'trigger' && v === 'starts'))].map(v => ({ text: v, hint: WHAT.verb[v] }))); }
  if (t.length === 2 && VERBS[t[1]]) { const linked = new Set(g.links.flatMap(l => [l.from, l.to])); return give(ids.filter(n => n.id !== t[0]).sort((a, b) => linked.has(a.id) - linked.has(b.id)).map(actor)); }
  if (['node', 'link', 'zone'].includes(s.type)) {
    const have = new Set(scan(head + word + rest).attrs.map(a => a.key)), from = g.nodes.find(n => n.id === s.from), keys = keysOf(s, !!from && from.kind === 'gate').filter(k => !have.has(k));
    const says = from && from.kind === 'gate' ? 'the answer' : 'what the work is by then', label = s.type === 'link' && !/"/.test(head) && !word ? [{ text: `"${says}"`, label: '"words"', hint: says, select: says }] : [];
    return give([...label, ...keys.map(k => ({ text: k + ':', hint: WHAT.key[k] }))]);
  }
  return none;
}

// ---- why a line cannot be read ----
// The parser says what is wrong for somebody who sees only the message. Here the line is in sight, so this says it in fewer words,
// and has an answer for the lines that somebody is still writing. A fix is an edit as in check.js: { line, old, new } or { after, new }.
function explain(raw, e, g = { nodes: [], zones: [] }, rows = [raw]) {
  const line = raw.trim(), body = raw.slice(0, commentAt(raw)).trim(), t = body.split(/\s+/), said = e.text.replace(`cannot read line: ${line}`, '').replace(` in: ${line}`, '').replace(/^[.\s]+/, ''), whole = to => ({ line: e.line, old: raw, new: to });
  let m;
  if ((body.match(/"/g) || []).length % 2) {
    const two = raw.search(/""(?=[^\s"])|(?<=[^\s:"])""/); if (two >= 0) return { text: 'There is one quote too many.', fix: whole(raw.slice(0, two) + raw.slice(two + 1)) };
    const at = raw.lastIndexOf('"') + 1, key = raw.slice(at).search(/\s+[A-Za-z][\w.-]*:(\s|$)/), end = key < 0 ? raw.trimEnd().length : at + key;
    return { text: 'A quote is opened but not closed.', fix: whole(`${raw.slice(0, end).trimEnd()}"${raw.slice(end)}`) };
  }
  if ((m = e.text.match(/unknown actor "([^"]+)"/))) {
    const id = m[1]; if (e.fix) return { text: `Nothing is called ${id}. Did you mean ${e.fix.new}?`, fix: e.fix }; if (!/^\w+$/.test(id)) return { text: `Nothing is called ${id}.` };
    // what it most likely is, going by the line that names it
    const s = scan(raw), first = rows.findIndex(l => scan(l).type === 'link'), from = g.nodes.find(n => n.id === s.from) || {}, steps = g.nodes.some(n => n.kind === 'step'), on = rows.some(l => { const q = scan(l); return q.type === 'link' && q.from === id; });
    const kind = s.type !== 'link' || s.verb === undefined ? 'role' : id === s.from ? (s.verb === 'starts' ? 'trigger' : steps ? 'step' : 'role') : { reads: 'store', writes: 'store', calls: 'system', runs: 'agent', asks: 'role', assigns: 'role', escalates: 'role', pays: 'external' }[s.verb] || (from.kind === 'gate' && !on ? 'end' : steps ? 'step' : 'role');
    let after = first < 0 ? rows.length : first; while (after > 0 && !rows[after - 1].trim()) after--;
    return { text: `Nothing is called ${id} yet.`, fix: { after, new: `${kind} ${id} "${id.replace(/_+/g, ' ').replace(/^./, c => c.toUpperCase())}"` } };
  }
  if ((m = e.text.match(/^"(\w+)" is declared twice/))) return { text: `There are two lines for ${m[1]}. Give one of them another short name.` };
  if ((m = e.text.match(/^"([\w.-]+):" has no value/))) { const like = (oneOf(m[1], scan(raw).kind)[0] || { runtime: 'Claude Code', model: 'Claude Opus' }[m[1]] || '').replace(/\?$/, ''); return { text: `${m[1]}: needs a value after it${like ? `, such as ${m[1]}: ${like}` : ''}` }; }
  if (/^drill loop/.test(e.text)) return { text: 'This map opens itself. Point drill: at another file.' };
  if ((m = e.text.match(/^cannot read "(.*?)"(?= in: )/)) && !e.fix) return { text: /^"/.test(m[1]) ? 'There is a second text in quotes. Join the two.' : `This part has no key: ${m[1]}. Write pairs such as ct: 5m` };
  if (e.fix && e.fix.old.includes('\n')) { const n = e.fix.old.split('\n').length - 1, top = (e.fix.new.match(/"([^"]+)"/) || [])[1]; return { text: `${n > 1 ? `These ${n} lines belong` : 'This line belongs'} to ${top ? `“${top}”` : 'the line'} above. All of it goes on one line.`, fix: e.fix }; }
  if (!/^cannot read (line|")/.test(e.text)) return { text: said.replace(/^[a-z]/, c => c.toUpperCase()), fix: e.fix };
  if (e.fix) return { text: !e.fix.new ? 'This line is not needed here.' : (m = said.match(/^Write: (.*)$/)) ? `Write it as ${m[1]}` : said.replace(/^cannot read "[^]*?"\. (?=Write )/, '').replace(/^cannot read "[^]*?"\. Write: /, 'Write it as '), fix: e.fix };
  if (Object.hasOwn(VERBS, t[1] || '') && t.length < 3) return { text: `Say what comes next: ${t[0]} ${t[1]} something.` };
  if (!said && t.length > 1 && t.slice(1, 3).some(w => Object.hasOwn(VERBS, w))) return { text: 'A short name is letters, digits and _, without dots or dashes.' };
  // a sentence, or a lone word: it can stay as a note
  if (!said || (/^There is no (verb|kind)/.test(said) && !g.nodes.some(n => n.id === t[0]))) return { text: 'This line is not part of the language. Start it with # to keep it as a note.', fix: whole('# ' + line) };
  return { text: said.replace(/^\(?([^]*?)\)?$/, '$1').replace(/^[a-z]/, c => c.toUpperCase()) };
}

// Every line of a file that cannot be read, in words: [{ line, text, fix }]. A name nobody knows because its own line cannot be
// read is no second problem, and a name that is missing ten times is one problem: those lines are counted on the first.
function faults(text, errors, g) {
  const L = text.split('\n'), broken = Object.create(null), asked = Object.create(null), out = [];
  for (const e of errors) { const t = (L[e.line - 1] || '').trim().split(/\s+/); if (!/unknown actor/.test(e.text) && /^\w+$/.test(t[1] || '')) broken[t[1]] ??= e; }
  const held = new Map();
  for (const e of errors) {
    const id = (e.text.match(/unknown actor "([^"]+)"/) || [])[1], first = id && (broken[id] || asked[id]);
    if (first) { held.set(first, (held.get(first) || 0) + 1); continue; }
    if (id) asked[id] = e; out.push(e);
  }
  return out.map(e => { const { text: t, fix } = explain(L[e.line - 1] || '', e, g, L), n = held.get(e); return { ...e, text: n ? `${t}${/[.?!]$/.test(t) ? '' : '.'} ${n > 1 ? `${n} more lines wait` : 'One more line waits'} for it.` : t, fix }; });
}

// ---- two people on one text ----
// Lines that only one of them touched come from that one; what both added in one place is all kept. Where both changed the same
// lines, `mine` stands and clash is true.
function merge(base, mine, theirs) {
  const [B, M, T] = [base, mine, theirs].map(t => t.split('\n')), out = []; let clash = false;
  // where each line of the old text went: the longest run of lines that both texts share, in order
  const went = X => {
    const n = B.length, m = X.length, w = m + 1, len = new Uint32Array((n + 1) * w), to = Array(n).fill(-1);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) len[i * w + j] = B[i] === X[j] ? len[(i + 1) * w + j + 1] + 1 : Math.max(len[(i + 1) * w + j], len[i * w + j + 1]);
    for (let i = 0, j = 0; i < n && j < m;) if (B[i] === X[j]) to[i++] = j++; else if (len[(i + 1) * w + j] >= len[i * w + j + 1]) i++; else j++;
    return to;
  };
  const a = went(M), b = went(T), is = (x, y) => x.length === y.length && x.every((l, i) => l === y[i]);
  for (let i = 0, m = 0, t = 0; ;) {
    let k = i; while (k < B.length && (a[k] < 0 || b[k] < 0)) k++;
    const last = k >= B.length, was = B.slice(i, k), my = M.slice(m, last ? M.length : a[k]), his = T.slice(t, last ? T.length : b[k]);
    if (is(my, was)) out.push(...his); else if (is(his, was) || is(my, his)) out.push(...my); else if (!was.length) out.push(...my, ...his.filter(l => !my.includes(l))); else { clash = true; out.push(...my); }
    if (last) return { text: out.join('\n'), clash };
    out.push(B[k]); i = k + 1; m = a[k] + 1; t = b[k] + 1;
  }
}

// ---- maps in a pasted chat answer ----
// `1. step look "Look it up"`, `agent: Checker`, `look: step "Look it up"`, `title = "x"`, `Look it up -> Decide`: other ways of writing a
// line of a map, and the lines that only belong to one when such a line stands near, such as `by: dana` or `- web browser`
const OTHER = new RegExp(`^\\s*(?:(?:[-*•]|\\d+[.)])\\s+)?(?:(?:trigger|step|gate|end|agent|person|store)\\s*:\\s*\\S|(?:${KINDS.join('|')}|zone)\\s+[\\w-]+\\s*(?:"|[={:])|[\\w-]+\\s*:\\s*(?:${KINDS.join('|')}|zone)\\s+"|(?:title|state|unit|volume|baseline)\\s*[:=]\\s*\\S)|[\\w"?)\\]]\\s*(?:-+>|=>|→)\\s*[\\w"[({]`, 'i'), NEAR = /^\s*(?:"?[\w-]+"?\s*[:=]|[-*•]\s|[{}[\]]+[,;]?\s*$)/;
// the Mermaid flowcharts in the lines of a text, each from its first line, with the notes and the title above it, to its last arrow or box
const CHART = /^\s*(?:flowchart|graph)(?:-elk)?\s+(?:TB|TD|BT|RL|LR)\b/, PART = /--|==>|-\.|[\])}]\s*;?\s*$|^\s*(?:end|subgraph\b.*)$/;
function charted(lines) {
  const heads = lines.flatMap((l, i) => (CHART.test(l) ? [i] : [])); if (heads.length < 2 && isFlowchart(lines.join('\n'))) return [lines.join('\n')];
  return heads.map((at, k) => {
    const floor = k ? heads[k - 1] + 1 : 0, rule = i => i >= floor && /^\s*---\s*$/.test(lines[i]); let from = at, to = heads[k + 1] ?? lines.length;
    while (from > floor && /^\s*%%/.test(lines[from - 1])) from--; if (rule(from - 1)) { let i = from - 2; while (i >= floor && !rule(i)) i--; if (i >= floor) from = i; }
    while (to > at && !PART.test(lines[to - 1])) to--; return lines.slice(from, to).join('\n');
  }).filter(isFlowchart);
}
// A map with the maps inside it, { files, main }, as one text to copy; unpack() reads it back. `exact` puts one map alone into a block
// too, so that its name and every line stay, also one that cannot be read yet.
const oneText = (m, exact) => { const names = [m.main, ...Object.keys(m.files).filter(f => f !== m.main)]; return exact || names.length > 1 ? names.map(f => `${f}\n\`\`\`\n${m.files[f].trim()}\n\`\`\``).join('\n\n') + '\n' : m.files[m.main]; };
// Chats and notes bend the quotes of a line. Bent ones that stand between two straight ones are somebody's words, and stay.
const straight = l => (l.split('"').every((s, i, all) => (i % 2 && i < all.length - 1) || !/[\u201c\u201d]/.test(s)) ? l : l.replace(/[\u201c\u201d]/g, '"'));
// Returns { files: { name: text }, main, before }. Works on plain .flow text, on ``` blocks, on several maps under each other
// (each starts with its title:) and on text with talk around it. Without a baseline:, a map of today and a proposal still pair up.
// A Mermaid flowchart becomes a map when the text holds no map; charts has the flowcharts as they were.
function unpack(pasted) {
  const text = String(pasted).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/^(\s*>)+ ?/gm, '').split('\n').map(straight).map(gershayim).join('\n'), files = {}, lines = text.split('\n'), charts = [];
  const nameIn = s => (s || '').match(/([\w./-]+\.flow)\b/)?.[1].replace(/^\.?\//, '') || '', ids = new Set(lines.map(scan).filter(s => s.type === 'node').map(s => s.id));
  // "he calls her" reads like a line of the map; it is one only when the map knows him or her
  const sure = l => { const s = scan(l); return s.type === 'link' ? s.verb === '->' || ids.has(s.from) || ids.has(s.to) : s.type !== 'none' || OTHER.test(l); };
  const free = want => { let n = want, k = 2; while (files[n]) n = want.replace(/(\.flow)?$/, `${k++}.flow`); return n; };
  // one text may hold several maps
  const save = (name, body) => {
    const maps = [[]]; let begun = false;
    for (const l of body) { const s = scan(l); if (s.key === 'title' && begun) { let c = maps[maps.length - 1].length; while (c && /^\s*#/.test(maps[maps.length - 1][c - 1])) c--; maps.push(maps[maps.length - 1].splice(c)); begun = false; } if (s.type !== 'none') begun = true; maps[maps.length - 1].push(l); }
    maps.forEach((m, i) => {
      if (!m.some(l => l.trim())) return; const g = parse(m.join('\n'), []), guess = g.state === 'as-is' ? 'today.flow' : g.state === 'proposed' ? 'proposed.flow' : 'map.flow';
      files[free((!i && name) || guess)] = m.join('\n').replace(/^\n+|\s+$/g, '') + '\n';
    });
  };
  if (/^\s*(```|~~~)/m.test(text)) {
    for (let i = 0; i < lines.length; i++) {
      const f = lines[i].match(/^\s*(```+|~~~+)(.*)$/); if (!f) continue;
      let j = i + 1; while (j < lines.length && !lines[j].trim().startsWith(f[1].slice(0, 3))) j++;
      const body = lines.slice(i + 1, j); let up = i - 1; while (up >= 0 && !lines[up].trim()) up--;
      if (/^\s*mermaid\b/i.test(f[2]) || isFlowchart(body.join('\n'))) charts.push(body.join('\n')); else if (body.some(sure)) save(nameIn(f[2]) || nameIn(up >= 0 && !/^\s*(```|~~~)/.test(lines[up]) && lines[up].length < 90 ? lines[up] : '') || (/^\s*#/.test(body[0]) && nameIn(body[0])), body);
      i = j;
    }
  }
  if (!Object.keys(files).length && !charts.length) charts.push(...charted(lines));
  const chart = !Object.keys(files).length && charts.length > 0; if (chart) for (const m of asMaps(charts)) files[free('map.flow')] = m;
  if (!Object.keys(files).length) {
    // a file as it is, without a word of talk, stays whole, with the notes and questions that stand between and below its lines
    const heads = l => /^\s*#+\s*[`*]*[\w./-]+\.flow[`*:]*\s*$/.test(l), note = l => /^\s*#\s*(ask|note)\s*:/i.test(l), whole = lines.some(sure) && lines.every(l => !l.trim() || sure(l) || (/^\s*#/.test(l) && !heads(l)));
    // of all else keep the paragraphs that are mostly map, and the lines of the map in the others
    let name = '', body = [], para = []; const flush = () => { if (body.some(sure)) save(name, body); body = []; name = ''; };
    const close = () => {
      const some = para.filter(sure).length, good = some && some + para.filter(l => !sure(l) && NEAR.test(l)).length, said = para.filter(l => !/^\s*#/.test(l)).length;
      for (const l of para) { const n = !sure(l) && !note(l) && l.length < 90 && nameIn(l); if (n) { flush(); name = n; } else if (good && (sure(l) || good * 2 >= said)) body.push(l); }
      if (!good && body.length && para.every(note)) body.push(...para, ''); else if (good) body.push(''); para = [];
    };
    if (whole) save('', lines); else for (const l of [...lines, '']) if (l.trim()) para.push(l); else close();
    flush(); if (!Object.keys(files).length && text.trim()) files['map.flow'] = text.trim() + '\n';
  }
  const names = Object.keys(files), G = Object.fromEntries(names.map(f => [f, parse(files[f], [])])), drill = f => (f || '').replace(/^\.\//, ''), held = new Set(names.flatMap(f => G[f].nodes.map(n => drill(n.a.drill))));
  const tops = names.filter(f => !held.has(f)), based = names.find(f => files[drill(G[f].baseline)]), now = tops.find(f => G[f].state === 'proposed') || (tops.length > 1 && !tops.some(f => G[f].state) && tops[1]);
  if (based) return { files, main: based, before: drill(G[based].baseline) };
  // two maps that say nothing about it are before and after when a good part of the things in them is the same
  const alike = (a, b) => a.nodes.filter(n => b.nodes.some(m => m.id === n.id)).length * 3 >= Math.min(a.nodes.length, b.nodes.length);
  const old = now && tops.find(f => f !== now && (G[f].state === 'as-is' || (!G[f].state && alike(G[f], G[now]))));
  return { files, main: (old && now) || tops[0] || names[0], before: old || null, ...(chart && { charts }) };
}

// Maps as text, the older version first. A flowchart in Mermaid becomes a map, and a map stays as it is.
const asMaps = texts => versions(texts, freshId);

module.exports = { asMaps, WHAT, keysOf, named, scan, setAttr, append, setName, setKind, setVerb, setLabel, setEnd, setId, setHeader, squeeze, freshId, suggest, explain, faults, duration, portion, gershayim, merge, oneText, unpack };
