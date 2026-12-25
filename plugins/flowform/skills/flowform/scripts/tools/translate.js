// A map in another language, for somebody who does not read this one. Only its words change: names, what stands in quotes, the few words
// about a thing, the lines at the top. Short names, numbers, times, shares, files and the order of the lines stay as they are, so it is
// the same process, and a change between two versions is the same change. The words come from somebody else, an AI model, a chat or a
// person: list() says which are needed, request() asks for them, read() takes the answer, and put() writes them into the map.
// A version is { files: { name: text }, main }. What was translated before is remembered in two ways: rows hold the same words in several
// languages, and twins hold the same line, so that a map that comes back to its first language is what it was, letter by letter.
const T = require('./text.js'), N = require('./nest.js'), { parse, same } = require('./parse.js'), { volume, many } = require('./time.js'), { gershayim } = require('./words.js'), { tongue, LANGUAGES, speak } = require('./tongue.js'), { crew, emblem } = require('./nodes.js'), { setsOff } = require('./pieces.js');

// ---- what a text is, in words for whoever translates it ----
const USES = {
  title: 'the name of the process', unit: 'one piece of work, one / several', volume: 'how many come in', source: 'where this was learned', zone: 'a place where things run',
  person: 'a person', role: 'a job or a team', agent: 'an AI agent, named after its job', supervisor: 'an AI agent that watches others', model: 'an AI model', system: 'a program', store: 'a place for data', knowledge: 'something people know', external: 'somebody outside', tool: 'a tool',
  trigger: 'what starts the work', step: 'a step, what is done', gate: 'a decision, as a question', end: 'how it ends',
  label: 'what the work is by then', answer: 'an answer to a decision', moved: 'what is read or written',
  about: 'a few words about it', goal: 'when its job is done', limit: 'what it may not do alone', point: 'one thing it goes through', note: 'how far it may use a tool', channel: 'how it travels', mark: 'a milestone',
};
// Things are named in more than one place: a tool in a list is the store beside it. The same name gets the same words everywhere.
const THINGS = 'person role agent supervisor model system store knowledge external tool zone item resource queue pool'.split(' '), group = use => (THINGS.includes(use) ? 'thing' : use), key = (use, text) => `${group(use)}|${group(use) === 'thing' ? same(text) || text : text}`;
const LETTER = /\p{L}/u, NOTE = /^(.*?)\s*(?:\(([^()]*)\))?$/, WORD = /^\s*(none|unknown)\s*$/i;
// a list in pieces, with what stands between them, so that it can be put together again
const between = { points: /(\s*;\s*|(?<=[?\u061f\uff1f])\s+)/, limits: /(\s*;\s*)/, tools: /((?:,|;(?=\s))(?![^(]*\))\s*)/ };
const parts = (v, how, each) => v.split(between[how]).map((x, i) => (i % 2 || !x.trim() ? x : each(x))).join('');

// another value for a key, in quotes only where the old one had them or the new one needs them
function swap(raw, k, v) {
  const n = T.scan(raw), a = n.attrs.find(a => a.key === k), put = w => `${raw.slice(0, a.start)}${k}: ${w}${raw.slice(a.end)}`; if (/^[\w-]+:\s*"/.test(raw.slice(a.start, a.end))) return put(`"${v}"`);
  const to = put(v), s = T.scan(to); return s.attrs.length === n.attrs.length && s.comment === n.comment && !/"/.test(v) && s.attrs.find(a => a.key === k).value === v ? to : T.setAttr(raw, k, v);
}
// Every text of one line, through say(use, text), which answers with the words to put there. Returns the line as it is then.
function line(raw, g, say) {
  const s = T.scan(raw), at = k => (s.attrs.find(a => a.key === k) || {}).value, word = (use, t) => (LETTER.test(t) ? say(use, t) : t); let out = raw;
  const set = (k, make) => { const v = at(k); if (!v || WORD.test(v)) return; const to = make(v); if (to !== v) out = swap(out, k, to); };
  if (s.type === 'header') {
    if (!['title', 'unit', 'volume', 'source'].includes(s.key) || !s.value) return raw;
    // a map in English may leave out how several of them are called, because the tools can tell
    const v = s.key === 'unit' && !s.value.includes('/') && !g.language ? `${s.value} / ${many(s.value)}` : s.value, to = word(s.key, v); return to === v ? raw : raw.slice(0, s.end - s.value.length) + to + raw.slice(s.end);
  }
  if (!['node', 'zone', 'link'].includes(s.type)) return raw;
  if (s.type === 'link') { const from = g.nodes.find(n => n.id === s.from), use = from && from.kind === 'gate' ? 'answer' : ['reads', 'writes', 'calls'].includes(s.verb) ? 'moved' : 'label'; if (s.label) { const to = word(use, s.label); if (to !== s.label) out = T.setLabel(out, to); } } else { const to = word(s.type === 'zone' ? 'zone' : USES[s.kind] ? s.kind : 'tool', s.name); if (to !== s.name) out = T.setName(out, to); }
  set('role', v => word('about', v)); set('goal', v => word('goal', v)); set('channel', v => word('channel', v)); set('mark', v => word('mark', v)); set('source', v => word('source', v));
  set('how', v => parts(v, 'points', x => word('point', x))); set('limits', v => parts(v, 'limits', x => word('limit', x)));
  set('tools', v => parts(v, 'tools', x => { const [, name, note] = x.match(NOTE); return `${word('tool', name)}${note == null ? '' : ` (${word('note', note)})`}`; }));
  // what runs an agent can be named by the name of a program on the map
  for (const k of ['runtime', 'model']) set(k, v => (g.nodes.some(n => n.id !== v && ['system', 'model'].includes(n.kind) && same(n.name) === same(v)) ? word(k === 'model' ? 'model' : 'system', v) : v));
  return out;
}
const walk = (text, say, twin) => { const g = parse(text, []); return text.split('\n').map(raw => (twin && twin.get(raw)) ?? line(raw, g, say)).join('\n'); };

// The texts of some versions of a map, each once: [{ key, use, text }]. Lines that have a twin need nothing.
function list(versions, twin) {
  const all = new Map(), put = (use, text) => { const k = key(use, text), x = all.get(k); if (!x) all.set(k, { key: k, use, text }); else if (x.use === 'tool' && use !== 'tool') Object.assign(x, { use, text }); return text; }; // the name on its own line counts, not the one in a list
  for (const m of [].concat(versions)) for (const f of [m.main, ...Object.keys(m.files).filter(f => f !== m.main)]) walk(m.files[f] || '', put, twin); return [...all.values()];
}

// ---- asking for the words, and reading the answer ----
const named = to => { const L = tongue(to); return L ? L.name : String(to); };
const rules = to => `People see these words on a picture of the process, many of them on a phone. Write what somebody in this trade would say in ${named(to)}, not word for word.
- As short as it is now. A step is named by what is done, in the form ${named(to)} uses for a task.
- The same thing gets the same name everywhere.
- Every number stays. Names of products, companies and people stay as they are.
- A line that ends with a question mark ends with one again.
- "one / several" means the word for one of them and for several of them, with " / " between the two.`;
// `among` is the whole list where only a part of it is asked for: a text has the same number then, however many are known already
const request = (all, to, { from, title, odd = [], among = all } = {}) => `Translate the words of a business process map${from ? ` from ${named(from)}` : ''} into ${named(to)}.${title ? ` The process is called "${title}".` : ''}

${rules(to)}

Answer with ${all.length > 1 ? `one line for each of the ${all.length} lines below: its number, a bar and the translation` : 'one line: the number of the line below, a bar and the translation'}. No quote marks and nothing else.
Example of an answer: 7 | ${{ es: 'Revisar la factura', de: 'Rechnung prüfen', fr: 'Vérifier la facture', pt: 'Conferir a fatura', it: 'Controllare la fattura', nl: 'Factuur controleren', he: 'לבדוק את החשבונית' }[(tongue(to) || {}).code] || 'Check the invoice'}

${odd.length ? `Last time these were not right: ${odd.map(x => `"${x.text}" ${x.why}`).join('; ')}.\n\n` : ''}number | what it is | the words
${all.map(x => `${among.indexOf(x) + 1} | ${USES[x.use]}${x.use === 'volume' && /\d/.test(x.text) ? `, such as "40 … ${rate(tongue(to), 'month')}"` : ''} | ${x.text}`).join('\n')}`;

const CLOCK = /\b\d{1,2}[:.]\d\d\b(?:\s?[ap]\.?m\b\.?)?|\b\d{1,2}\s?[ap]\.?m\b\.?/gi, digits = t => (t.replace(CLOCK, ' ').match(/\d+(?:[.,\u00a0\u202f’' ]\d{3})*(?:[.,]\d+)?/g) || []).map(n => n.replace(/\D/g, ''));
// what is wrong with the words for a text, or nothing
function wrong(x, said) {
  if (!said) return 'is empty'; const have = digits(said); for (const n of digits(x.text)) { const i = have.indexOf(n); if (i < 0) return `lost the number ${n}`; have.splice(i, 1); }
  if (x.use === 'unit' && !/\S\s*\/\s*\S/.test(said)) return 'needs the word for one and for several, with / between them';
  return said.length > 24 + 3 * x.text.length ? 'is much longer than it was' : '';
}
// marks that would take the text apart when the map is read again
const clean = (x, t) => {
  let v = gershayim(t).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim().replace(/^(["“”„«»])(.*)["“”„«»]$/, (all, a, b) => (/["“”„«»]/.test(b) ? all : b)).replace(/^«\s*|\s*»$/g, m => (t.includes('«') && t.includes('»') ? m : '')).trim().replace(/"/g, "'");
  if (x.use === 'tool' || x.use === 'note') v = v.replace(/\s*[,;]\s*/g, ' ').replace(/[()]/g, ''); if (x.use === 'limit' || x.use === 'point') v = v.replace(/\s*;\s*/g, ', ');
  if (x.use === 'point') { v = v.replace(/([?\u061f])\s+(?=\S)/g, ', '); if (/[?\u061f\uff1f]$/.test(x.text) && !/[?\u061f\uff1f]$/.test(v)) v += '?'; } return v;
};
// The pairs in an answer, as a chat writes them: lines with a bar, a table, or a numbered list
function pairs(answer) {
  const L = answer.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').split('\n').map(l => l.replace(/^[\s>|*-]+/, '')), bars = L.map(l => l.match(/^(.*?)\s*\|\s*(.*?)\s*\|?\s*$/)).filter(Boolean);
  return (bars.length ? bars : L.map(l => l.match(/^(\d+[.):])\s+(.*?)\s*$/)).filter(Boolean)).map(([, n, said]) => [n.replace(/^[*`]*(\d+)[.):]?[*`]*$/, '$1'), said.split('|').pop().trim()]);
}
// The words in an answer, as lines "7 | Rechnung prüfen" or "Check the invoice | Rechnung prüfen": { words: Map from the key of a text to
// its translation, left: the texts without one, odd: [{ ...text, said, why }] }
function read(answer, all) {
  const words = new Map(), odd = [], got = new Map(), named = t => { const l = all.filter(x => x.text === t); return l.length ? l : all.filter(x => x.text.toLowerCase() === t.toLowerCase()); };
  const lines = typeof answer === 'string' ? pairs(answer) : Array.isArray(answer) ? answer : Object.entries(answer || {});
  for (const [n, said] of lines) { const t = typeof said === 'string' && said.trim(); if (t) for (const x of /^\d+$/.test(n) && all[+n - 1] ? [all[+n - 1]] : named(n)) got.set(x.key, [x, t]); }
  for (const [k, [x, t]] of got) { const v = clean(x, t), why = wrong(x, v); if (why) odd.push({ ...x, said: v, why }); else words.set(k, v); }
  return { words, odd, left: all.filter(x => !words.has(x.key)) };
}

// ---- the map with other words ----
const rate = (L, per) => (L && L.rates ? L.rates[per].split('|')[0] : `a ${per}`);
// "~85 cars a month" is a number that the tools read; where they cannot read the translation, it is said the plain way
function counted(was, now, to) {
  const a = parse(was, []), b = parse(now, []), v = volume(a.volume, a.unit), w = volume(b.volume, b.units || b.unit) || volume(b.volume, b.unit); if (!v || (w && Math.abs(w.month - v.month) < .01 * v.month)) return now;
  const rest = String(b.volume || '').split(/(?<=[.;,])\s+/).filter(s => !digits(s).includes(String(v.n).replace(/\D/g, ''))).join(' ').replace(/[,;]$/, '.').replace(/(?<![.])$/, '.'), L = tongue(to);
  return T.setHeader(now, 'volume', `${/\S\S/.test(rest) ? `${rest} ` : ''}${v.about ? '~' : ''}${String(v.n).replace('.', L.point || '.')} ${b.units || (L.rates ? b.unit : many(b.unit))} ${rate(L, v.per)}`);
}
// Letters on a badge are mostly the first ones of the name, or of its words. Then they are taken from the new name in the same way, and
// one more of them where two would look the same. Somebody's own initials stay.
const front = (name, n, each) => (each ? name.trim().split(/\s+/).map(w => [...w][0]) : [...name].filter(c => /[\p{L}\p{N}]/u.test(c))).slice(0, n).join('');
function badges(was, now) {
  const all = now.flatMap(n => { const o = was.find(o => o.id === n.id), l = n.a.initials, k = [...(l || '')].length, each = o && l && [true, false].find(e => front(o.name, k, e).toLowerCase() === l.toLowerCase()); return each == null ? [] : [{ n, k, l, to: front(n.name, k, each && n.name.trim().split(/\s+/).length >= k).toUpperCase() }]; });
  for (const x of all) if (all.some(y => y !== x && y.to === x.to && y.l !== x.l)) x.more = x.to + front(x.n.name, x.k + 1).slice(x.to.length).toLowerCase(); return all.filter(x => (x.more || x.to) !== x.l).map(({ n, to, more }) => [n, more || to]);
}
// The sign of an agent or a tool comes from a word in its name, in the language of the map. Where the new name does not call for the same one, the line says which.
function signs(was, now) {
  const see = lv => { const hats = crew(lv.g), out = {}; for (const n of lv.g.nodes) out[n.id] = n.kind === 'trigger' ? setsOff(n) : ['agent', 'supervisor'].includes(n.kind) ? ((hats[n.id] || {}).hat || {}).job : (emblem(n) || {}).icon; return out; };
  const files = { ...now.files }, open = m => N.load(f => (Object.hasOwn(m.files, f) ? m.files[f] : null), m.main, { errors: [] }), A = open(was), B = open(now), old = N.levels(A);
  for (const lv of N.levels(B)) {
    const from = old.find(l => l.file === lv.file); if (!from) continue; const a = speak(A.g, () => see(from), true), b = speak(B.g, () => see(lv), true), L = files[lv.file].split('\n');
    for (const n of lv.g.nodes) if (a[n.id] && a[n.id] !== b[n.id] && !n.a.icon && !n.a.image) L[n.line - 1] = T.setAttr(L[n.line - 1], 'icon', a[n.id]);
    for (const [n, letters] of badges(from.g.nodes, lv.g.nodes)) L[n.line - 1] = T.setAttr(L[n.line - 1], 'initials', letters);
    files[lv.file] = L.join('\n');
  }
  return { ...now, files };
}
// words: a Map from read(), or a function that gives the words for { key, use, text }, or nothing for a text that stays
function put(m, words, to, twin) {
  const L = tongue(to), say = typeof words === 'function' ? words : x => words.get(x.key), files = {}, head = t => T.setHeader(t, 'language', L.code === 'en' ? '' : L.code);
  for (const [f, text] of Object.entries(m.files)) {
    const made = head(walk(text, (use, t) => say({ key: key(use, t), use, text: t }) || t, twin)); if (!parse(text, []).nodes.length && !/\S/.test(text)) { files[f] = made; continue; }
    const one = L.code === 'en' && parse(made, []), short = one && one.unit && one.units === many(one.unit) ? T.setHeader(made, 'unit', one.unit) : made;
    files[f] = counted(text, short, L.code);
  }
  return signs(m, { ...m, files });
}

// ---- what was translated before ----
// rows: [{ group, en: 'Check the invoice', de: 'Rechnung prüfen' }]. A text that is found there needs nobody.
const languageOf = m => { const g = parse(m.files[m.main] || '', []), L = tongue(g.language || 'en'); return L ? L.code : g.language; };
const is = (g, a, b) => !!a && (g === 'thing' ? same(a) === same(b) : a === b), hit = (rows, use, code, text) => rows.filter(r => r.group === group(use) && is(r.group, r[code], text));
const known = (rows, all, from, to) => new Map(all.flatMap(x => hit(rows, x.use, from, x.text).filter(r => r[to]).slice(0, 1).map(r => [x.key, r[to]])));
// takes in what a version and the same one with other words say, beside what is known. Only what is in `words` was translated
function learn(rows, was, now, words, from, to) {
  const said = t => { const out = []; walk(t, (use, text) => { out.push([use, text]); return text; }); return out; };
  for (const f of Object.keys(was.files)) {
    const a = said(was.files[f]), b = said(now.files[f] || ''); if (a.length !== b.length) continue;
    a.forEach(([use, x], i) => { const y = b[i][1]; if (!words.has(key(use, x))) return; const r = hit(rows, use, from, x)[0] || hit(rows, use, to, y).find(r => !r[from]); if (!r) rows.push({ group: group(use), [from]: x, [to]: y }); else if (use !== 'tool' || !r[from] || !r[to]) Object.assign(r, { [from]: x, [to]: y }); }); // the name on its own line counts
  }
  return rows;
}
// same: [{ en: version, de: version }], versions of a map that differ in nothing but their words. Every line of the one with its twin in the other
function twins(same, from, to) {
  const out = new Map(), L = t => t.split('\n').filter(l => T.scan(l).key !== 'language');
  for (const v of same) if (v[from] && v[to]) for (const f of Object.keys(v[from].files)) { const a = L(v[from].files[f]), b = L(v[to].files[f] || ''); if (a.length === b.length) a.forEach((l, i) => { if (!out.has(l)) out.set(l, b[i]); }); }
  return out;
}

// the languages that the tools can speak, [{ code, name, own }], English first
const ALL = [tongue('en'), ...LANGUAGES].map(({ code, name, own }) => ({ code, name, own }));
module.exports = { USES, ALL, list, rules, request, pairs, read, put, known, learn, twins, languageOf };
