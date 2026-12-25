// The words that the tools add to a map, in the language that the map is written in: `language: es` at its top. What the map says
// itself is never touched. The tools write everything in English first; whatever is measured or drawn passes through spoken(), which
// looks it up in the file of that language, such as tongue-es.js. One language is one file, so a new one is a copy of another with
// other words on the right, and a line in the list below. In such a file: `words` holds what stands in a picture and `page` what stands
// around it, on the page for a client; `common` a few small words that give the language away; `hats`, `tools` and `starts` what a name
// has to say to get its sign, `says` what changes the questions to a client; the rest is how the language writes numbers, times, days, shares and lists. tools/test-tongue.js says what
// is missing and what does not fit.
const { items, points, address } = require('./parse.js');
const LANGUAGES = [require('./tongue-es.js'), require('./tongue-de.js'), require('./tongue-fr.js'), require('./tongue-pt.js'), require('./tongue-it.js'), require('./tongue-nl.js'), require('./tongue-he.js')];

// "es", "es-MX", "Spanish" or "Español" -> { code, name, … }; English is { code: 'en' }, and a language without a file is nothing
const ENGLISH = { code: 'en', name: 'English', own: 'English', common: 'the of to and for by with from it are not who what your their when' }, same = s => String(s || '').trim().toLowerCase();
const tongue = name => { const v = same(name), code = v.split(/[-_]/)[0]; return [ENGLISH, ...LANGUAGES].find(l => l.code === code || [l.name, l.own].some(n => same(n) === v)); };

// The language that the names in a map seem to be in, by the small words that most of them need, or nothing where that is not clear
function sounds(g) {
  const said = [g.title, ...g.nodes.map(n => n.name), ...g.links.map(l => l.label)].filter(Boolean), hits = L => { const re = new RegExp(`(?<![\\p{L}\\d])(?:${L.common.split(' ').join('|')})(?![\\p{L}\\d])`, 'iu'); return said.filter(t => re.test(t)).length; };
  const [n, best] = LANGUAGES.map(L => [hits(L), L]).sort((a, b) => b[0] - a[0])[0]; return n > 2 && n > 2 * hits(ENGLISH) && n * 6 > said.length ? best : null;
}

// ---- values: how the tools and the authors of maps write them, and how a language does ----
const NUM = '\\d[\\d,]*(?:\\.\\d+)?', EST = '(?: est\\.)?', UNIT = { s: 's|secs?|seconds?', m: 'm|mins?|minutes?', h: 'h|hrs?|hours?', d: 'd|days?', w: 'w|wks?|weeks?', mo: 'mos?|months?', y: 'y|yrs?|years?' };
const ANY = `(?:${Object.values(UNIT).join('|')})(?![a-z])`, SPAN = `${NUM} ?${ANY}(?: ${NUM} ?${ANY})*`, DAY = '(?:[Ss]un|[Mm]on|[Tt]ue|[Ww]ed|[Tt]hu|[Ff]ri|[Ss]at)[a-z]*', SIGN = '[$€£₪]', PRICE = `(?:${SIGN} ?${NUM}|${NUM} ?(?:${SIGN}|[A-Za-z]{3})(?![A-Za-z]))(?: ?/ ?h(?:ours?|r)?(?![a-z])| an hour)?`, NO = '\\d+(?:[a-z]\\d*)*(?:\\.\\d+(?:[a-z]\\d*)*)*', TO = '(?: ?\\.\\. ?|–)'; // a range as a map says it, and as the tools show it
const VALUE = {
  t: `[~+]?(?:${NUM}(?: ?${ANY})?(?: ${NUM} ?${ANY})*(?:${TO}| to ))?${SPAN}\\+?${EST}`, // 45m, ~3d, 10m..15m est., 5d to 2w+
  p: `(?:(?:under|over|up to|about) )?~?(?:${NUM}%?${TO})?(?:${NUM}%\\+?|\\d+/\\d+)${EST}`, m: `~?(?:${NUM}${TO})?${PRICE}(?: \\+ ${PRICE})*\\+?${EST}`, n: `~?(?:${NUM}${TO})?${NUM}${EST}`,
  days: `(?:a workday|${DAY}(?:(?:,? and |,? or |, ?| |–)${DAY})*)${EST}`, // Tue, Fri; Mon–Thu, Sat
};
// what can stand in a slot of a phrase: a value, the number of a step or several of them, a step or a name in quotes; and x is
// anything, in the language too, w what the map says, who somebody on it, list several names, one and units what it is about
const SLOT = { ...VALUE, no: NO, nos: `${NO}(?:, ${NO})* (?:and|to) ${NO}`, s: `[Ss]tep ${NO}|“[^”]*”`, x: '.+?', k: '[^,]+', w: '.+?', who: '.+?', list: '.+?', one: '.+?', units: '.+?' };
const WHOLE = Object.fromEntries(Object.entries(VALUE).map(([k, r]) => [k, new RegExp(`^${r}$`)])), HARD = 'x w who list one units'.split(' ');

const NB = '\u00a0', shown = v => String(v).replace(/^(?:<[^>]*>|[\u0001\u2066-\u2069])+/, ''), number = (s, L) => { const [n, d] = String(s).replace(/,/g, '').split('.'); return (n.length > (L.group4 ? 3 : 4) ? n.replace(/\B(?=(\d{3})+$)/g, L.group) : n) + (d ? L.point + d : ''); };
const guessed = (v, L) => { const m = String(v).match(/^(.*?) est\.$/); return m ? [m[1], `${NB}${L.est}`] : [v, '']; };
const forms = (n, u, L, more = '') => { const v = +String(n).replace(/,/g, ''), all = L.units[u], w = (L.single ? L.single(v) : v === 1) ? all[0] : (v === 2 && all[2]) || all[1] || all[0]; const say = w.includes('#') && v === 0 ? all[1] || all[0] : w; return say.includes('#') ? say.replace('#', number(n, L) + more) : say + more; };
const range = L => L.range || '–', behind = (to, at, v, L) => (L.rtl && at && /[\u05d0-\u05ea]/.test(to[at - 1]) && !/^[\u05d0-\u05ea\u05f4“]/.test(shown(v)) ? `\u05be${v}` : v); // in Hebrew a short word such as "to" is a letter in front of the next word, with a dash when that is no Hebrew word
const say = {
  n: (v, L) => { const [t, est] = guessed(v, L); return t.replace(/ ?\.\. ?|–/, range(L)).replace(new RegExp(NUM, 'g'), n => number(n, L)) + est; },
  p: (v, L) => { const [t, est] = guessed(v, L), m = t.match(/^(under|over|up to|about) (.*)$/); return m ? L.words[`${m[1]} {p}`].replace('{p}', (_, at, to) => behind(to, at, say.p(m[2], L), L)) + est : t.replace(/%?(?: ?\.\. ?|–)/, range(L)).replace(new RegExp(NUM, 'g'), n => number(n, L)).replace('%', L.percent || '%') + est; },
  m: (v, L) => { const [t, est] = guessed(v, L); return t.replace(/ ?\.\. ?|–/, range(L)).replace(new RegExp(NUM, 'g'), n => number(n, L)).replace(/ an hour/g, ` ${L.hourly}`).replace(/(\d) (?=[A-Za-z$€£₪])/g, `$1${NB}`) + est; },
  days: (v, L) => { const [t, est] = guessed(v, L), names = L.days.split(' '), day = d => names['sun mon tue wed thu fri sat'.split(' ').indexOf(d.slice(0, 3).toLowerCase())]; return (t === 'a workday' ? L.workday : t.split(/,? and |,? or |, ?| /).map(p => p.split('–').map(day).join('–')).join(', ')) + est; },
  t: (v, L) => {
    const [t, est] = guessed(v, L), [, sign, body, more] = t.match(/^([~+]?)(.*?)(\+?)$/), both = body.split(/ ?\.\. ?|–| to /).map(p => [...p.matchAll(new RegExp(`(${NUM}) ?(${ANY})?`, 'g'))].map(m => [m[1], m[2] && Object.keys(UNIT).find(u => new RegExp(`^(?:${UNIT[u]})$`).test(m[2]))])), [a, b] = both;
    const last = b || a, out = l => l.map(([n, u], i) => forms(n, u || last[last.length - 1][1], L, more && l === last && l.length === 1 ? '+' : '')).reduce((x, y) => (L.also ? L.also(x, y) : `${x} ${y}`));
    const one = b && a.length === 1 && b.length === 1 && (!a[0][1] || a[0][1] === b[0][1]), to = one && forms(b[0][0], b[0][1], L, more), n = one && number(b[0][0], L); // "10–15 min", and both in full where a word says the number
    const long = !b ? out(a) : one && to.includes(n) ? to.replace(n, `${number(a[0][0], L)}${range(L)}${n}`) : `${out(a)} – ${out(b)}`;
    return `${sign}${long}${more && last.length > 1 ? '+' : ''}`.replace(/ /g, NB) + est;
  },
};

// ---- the phrases of a language, ready to be found: whole ones, and those with slots by their first word, the most exact ones first ----
const lit = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), slot = k => k.replace(/\d+$/, '');
function phrases(L) {
  if (L.ready) return L.ready; const whole = new Map(), first = new Map(), open = [];
  for (const [en, to] of Object.entries(L.words)) {
    if (!en.includes('{')) { whole.set(en, to); continue; }
    const keys = [], r = en.split(/(\{\w+\})/).map(s => { const m = s.match(/^\{(\w+)\}$/); if (!m) return lit(s); keys.push(m[1]); return `(${SLOT[slot(m[1])]})`; }).join(''), bare = en.replace(/\{\w+\}/g, '');
    const p = { en, re: new RegExp(`^${r}$`), keys, to, exact: bare.length * 10 + keys.reduce((s, k) => s + (HARD.includes(slot(k)) ? { who: 3, one: 4, units: 4, list: 1 }[slot(k)] || 0 : 6), 0) }, word = en.split(' ')[0];
    if (word.includes('{')) open.push(p); else first.set(word, [...(first.get(word) || []), p]);
  }
  const best = l => l.sort((a, b) => b.exact - a.exact); first.forEach(best); best(open);
  return Object.defineProperty(L, 'ready', { value: { whole, first, open } }).ready;
}

// ---- one map and its language ----
let now = null, turned = false; // the voice of the map that is being drawn, nothing for one in English; and whether it is drawn as in a mirror
const voices = new WeakMap(), plain = s => String(s).replace(/[\u2066-\u2069]/g, '');
const FIXED = { tools: /^(none|unknown)$/i, data: /^(personal|health|payment|secret)$/i }; // words of the tools where a map can also have its own
const MAY = /^(read only|read and write|drafts only|reads|writes)$/i; // what a tool may be used for, said in the words that every guide has: "mailbox (read only)"
// What the map says itself, as whole texts and as the parts of its lists
function voice(g) {
  if (!g || !g.language) return null; if (voices.has(g)) return voices.get(g);
  const L = tongue(g.language); let v = null;
  if (L && L !== ENGLISH) {
    const own = new Set(), names = new Set(), add = (t, to = own) => { if (t) to.add(plain(t).trim()); }, VALUES = ['ct', 'wait', 'p', 'rework', 'times', 'parallel', 'people', 'batch', 'max', 'holders', 'cost', 'income', 'load', 'capacity', 'review', 'mode', 'status', 'api', 'form', 'orchestrator', 'kind', 'step'];
    for (const m of [g, g.before].filter(Boolean)) for (const k of ['title', 'volume', 'unit', 'units', 'source', 'baseline']) add(m[k]);
    for (const x of [g, g.before].filter(Boolean).flatMap(m => [...m.zones, ...m.nodes, ...m.links])) {
      if (x.name) { add(x.name); add(x.name, names); } add(x.label);
      for (const [k, t] of Object.entries(x.a || x)) if (typeof t === 'string' && !VALUES.includes(k) && !(k in FIXED && FIXED[k].test(t.trim()))) { if (k !== 'tools') add(t); else for (const i of items(t)) { const m = i.match(/^(.*?)\s*(?:\(([^()]*)\))?$/); add(m[1]); if (!MAY.test(m[2])) { add(i); add(m[2]); } } if (k === 'how') points(t).forEach(p => add(p.text)); if (k === 'instructions') items(t).forEach(i => { const a = address(i); for (const v of [i, a.name, a.file, a.file && a.file.replace(/^\.\//, '')]) add(v); }); }
    }
    v = { L, own, names, whole: [...own].filter(t => /[.;:,·→“] | (?:and|→) /.test(t)).sort((a, b) => b.length - a.length), unit: g.unit, units: g.units || g.unit, seen: new Map() };
  }
  voices.set(g, v); return v;
}
// Draws a map in its language: everything that draw() measures or writes meanwhile. One in Hebrew runs from right to left: its picture is
// drawn as in a mirror, and its words and signs are turned back. flat: only the words, on a road that runs from left to right.
function speak(g, draw, flat) { const v = voice(g), turn = !flat && !!(v && v.L.rtl), before = [now, turned]; if (v === now && turn === turned) return draw(); [now, turned] = [v, turn]; try { return draw(); } finally { [now, turned] = before; } }
const kept = t => { if (now) now.seen.set(String(t), String(t)); return t; }; // these words are finished, whatever they look like
const STOPS = /\.\.(?= |$)/g, ended = t => (now ? kept(t.replace(STOPS, '.')) : t); // a finished text with one full stop at its end, also behind a short word that has one: "3 Std."

// Texts in quotes and what the map says itself are never cut, so each of them is one sign while a sentence is taken apart
function pieces(t, at, whole) {
  const held = [], hold = s => String.fromCharCode(0xe000 + held.push(s) - 1), back = s => s.replace(/[\ue000-\uefff]/g, c => back(held[c.charCodeAt(0) - 0xe000]));
  let out = t.replace(/“[^”]*”|(?<= )\([^()]*\)/g, hold); for (const w of whole) if (out.includes(w)) out = out.split(w).join(hold(w));
  return out.split(at).map(back);
}
const CUTS = [[/(?<! est)\. (?=\S)/, '. '], [/; /, '; '], [/ · /, ' · '], [/ → /, ' → '], [/, /, ', '], [/: /, ': '], [/ and /, null]];
const missed = { all: null }; // a Set in here collects the English that has no words in the language, for the tests
const latin = t => /[A-Za-z]{2}/.test(t);
// some languages look at how the next word begins; on a page there can be a mark in front of it
const and = (a, b, L) => { if (typeof L.and !== 'function') return `${a} ${L.and} ${b}`; const w = shown(b), t = L.and(a, w); return t.slice(0, t.length - w.length) + b; };
const list = (l, L) => (l.length < 2 ? l.join('') : and(l.slice(0, -1).join(', '), l[l.length - 1], L));
const cased = (t, up) => t.replace(/^([^\p{L}\d]*)(\p{L})/u, (m, a, c) => a + (up ? c.toUpperCase() : c.toLowerCase())), raised = t => { const m = t.match(/^[^\p{L}\d]*(\p{L})/u); return !!m && m[1] !== m[1].toLowerCase(); }, flip = t => cased(t, !raised(t));

// The words for one text, or null where the language has none
function find(t, q) {
  const { L, seen } = q, own = plain(t).trim(); if (seen.has(t)) return seen.get(t); if (q.own.has(own)) return t;
  if (!/[\p{L}\d]/u.test(t)) return t;
  for (const k in WHOLE) if (WHOLE[k].test(t) && (k !== 'm' || !WHOLE.t.test(t))) return say[k](t, L);
  if (/(?<! est)\.$/.test(t)) { const o = find(t.slice(0, -1), q); return o == null ? o : `${o}.`; }
  // whole phrases before those with slots, and the same words at the beginning of a sentence or inside one
  const other = flip(t), { whole } = phrases(L), turned = o => (raised(t) ? cased(o, true) : L.nouns && !L.small.split(' ').includes(o.split(/[ ,:]/)[0]) ? o : cased(o, false));
  if (whole.has(t)) return whole.get(t); if (whole.has(other)) return turned(whole.get(other));
  const end = t.match(/^(.*?)(,| →|:)$/); if (end) { const o = find(end[1], q); if (o != null) return o + arrow(end[2], L); }
  const direct = match(t, q); if (direct != null) return direct; if (other !== t) { const o = match(other, q); if (o != null) return turned(o); }
  const begin = t.match(/^(, |→ )(.*)$/); if (begin) { const o = find(begin[2], q); if (o != null) return arrow(begin[1], L) + o; }
  const inside = t.match(/^(.*\S) \(([^()]+)\)$/); if (inside) { const [a, b] = [inside[1], inside[2]].map(p => find(p, q)); if (a != null || b != null) { if (a == null) lost(inside[1]); if (b == null) lost(inside[2]); return `${a ?? inside[1]} (${b ?? inside[2]})`; } }
  for (const [at, glue] of CUTS) { const all = pieces(t, at, q.whole); if (all.length < 2) continue; const said = all.map(p => find(p, q)); if (said.every(s => s == null)) continue; all.forEach((p, i) => { if (said[i] == null) lost(p); }); const out = said.map((s, i) => s ?? all[i]); return glue ? out.join(arrow(glue, L)) : out.reduce((a, b) => and(a, b, L)); }
  return null;
}
const arrow = (t, L) => (L.rtl ? t.replace('→', '←') : L.glue ? L.glue(t) : t), lost = t => { if (missed.all && latin(plain(t))) missed.all.add(t); };
// a slot does not reach over the end of a sentence or of a part, unless the map says it itself; behind a colon can stand several parts
const part = (v, q, several) => q.seen.has(v) || q.own.has(plain(v).trim()) || (!/ ·|(?<! est)\. /.test(v) && (several || !/; /.test(v)) && !/[“”]/.test(v.replace(/“[^“”]*”/g, '')));
const RIGHT = { x: part, list: part, w: (v, q, _, held) => (held ? !/[“”]/.test(v) : !/[“”"]| ·|; /.test(v)) || q.own.has(plain(v).trim()) || q.own.has(plain(v).trim().replace(/^“([^“”]*)”$/, '$1')), who: (v, q) => q.names.has(plain(v).trim()), one: (v, q) => v === (q.unit || 'run'), units: (v, q) => v === (q.units || 'runs') };
function match(t, q) {
  const { first, open } = phrases(q.L);
  for (const p of [...(first.get(t.split(' ')[0]) || []), ...open]) { const m = t.match(p.re); if (m && p.keys.every((k, i) => !RIGHT[slot(k)] || RIGHT[slot(k)](m[i + 1], q, p.en.includes(`: {${k}}`), p.en.includes(`“{${k}}”`)))) return fill(p, m.slice(1), q); }
  return null;
}
// Puts the values and the names into the slots. A step can begin with an article, which some languages join with the word before it
const JOIN = '\u0001';
function fill({ to, keys }, given, q) {
  const { L } = q, val = {};
  keys.forEach((k, i) => {
    const v = given[i], as = slot(k);
    val[k] = as === 'x' || as === 'k' ? find(v, q) ?? (lost(v), v) : as === 's' ? (v[0] === '“' ? quoted(v.slice(1, -1), L) : JOIN + (v[0] === 'S' ? cased(L.step, true) : L.step).replace('#', v.slice(5))) : as === 'nos' ? (/ to /.test(v) ? v.replace(' to ', ` ${L.to} `) : list(v.split(/, | and /), L)) : as === 'list' ? several(v, L)
      : as === 'one' ? (q.unit ? v : L.run[0]) : as === 'units' ? (q.units ? v : L.run[1]) : say[as] ? say[as](v, L) : v;
    if (['w', 'who', 'list'].includes(as) && !q.seen.has(v)) lost(v.replace(/ and /g, ' '));
  });
  if ('units' in val) val.of = ofThe(val.units, L);
  const out = to.replace(/\{(\w+)(?::(\w+))?\}/g, (m, k, form, at) => { return behind(to, at, form ? L[form](val[k]) : val[k] ?? m, L); });
  return out.replace(/(\S+) \u0001(\S+)/g, (m, a, b) => (L.join && L.join[`${a.toLowerCase()} ${b}`]) || `${a} ${b}`).split(JOIN).join('');
}
const ofThe = (units, L) => (typeof L.of === 'function' ? L.of(units) : `${L.of}${/[\s־]$/.test(L.of) || L.rtl ? '' : ' '}${units}`); // "of the requests"
const quoted = (t, L) => L.quotes[0] + t + L.quotes[1], several = (t, L) => { const at = t.lastIndexOf(' and '); return at < 0 ? t : and(t.slice(0, at), t.slice(at + 5), L); };

// A text in the language of the map. Finished words come back as they are, so nothing is lost when a text passes twice.
function spoken(t) {
  if (!now || t == null || t === '') return t; const s = String(t), { seen, L } = now; if (seen.has(s)) return seen.get(s);
  let out = find(s, now); if (out == null) { lost(s); out = s; }
  if (out !== s) out = out.replace(STOPS, '.');
  if (L.quotes[0] !== '“') out = out === s && now.own.has(plain(s).trim()) ? out : out.replace(/“([^“”]*)”/g, (m, w) => quoted(w, L));
  seen.set(s, out); seen.set(out, out); return out;
}

// What stands around the pictures, on a page or in a message. The whole sentence is looked up under `page`, with {} for each value that
// comes into it. A translation has {} for them as well: {1} and {2} where their order is another one, {of} for "of the requests", {:many}
// for a form that the language file makes, and it can leave a value out. The values come translated already: spoken('2d 3h').
function tell(t, ...given) {
  const L = now && now.L, to = L ? L.page[t] ?? (given.length ? null : find(t, now)) : t; if (to == null) lost(t);
  let n = 0; return kept((to == null || !L || !L.tidy ? to ?? t : L.tidy(to)).replace(/\{(\d?)(?::(\w+)|(of))?\}/g, (m, k, form, of, at, all) => { const v = given[of ? 0 : k ? k - 1 : n++]; return v == null ? m : of ? ofThe(v, L) : form ? L[form](v) : L ? behind(all, at, String(v), L) : v; }));
}
const often = per => (now ? now.L.rates[per].split('|')[0].replace(/\[(.)[^\]]*\]/g, '$1') : `a ${per}`), toward = () => (now ? arrow('→', now.L) : '→'); // "a month"; an arrow in the way that the language is read
const speaking = () => (now ? now.L.code : 'en');

// The same for the live page, where a sentence is written with its values in it: tr`Follow one ${name}` looks for "Follow one {}" under `live`, then
// under `page`, then among the words, whatever the slots are called there. {2:of} is "of the requests" for the second value.
const HOLE = /\{(\w*)(?::(\w+))?\}/g;
function sentences(L) {
  if (L.told) return L.told; const all = new Map(), keys = t => [...t.matchAll(HOLE)].map(m => m[1]), put = (en, to, names) => { const k = en.replace(HOLE, '{}'); if (!all.has(k)) all.set(k, { to, names }); };
  for (const [en, to] of [['est.', L.est], ...Object.entries(L.live || {}), ...Object.entries(L.page)]) { let n = 0; put(en, (L.tidy ? L.tidy(to) : to).replace(/\{of\}/g, '{1:of}').replace(/\{(?=[:}])/g, () => `{${++n}`), keys(en).map((_, i) => String(i + 1))); }
  for (const [en, to] of Object.entries(L.words)) put(en, to, keys(en)); return Object.defineProperty(L, 'told', { value: all }).told;
}
function wording(en, L) {
  const all = sentences(L); if (all.has(en)) return all.get(en); const o = all.get(flip(en)); if (!o || !/^\p{L}/u.test(en)) return null;
  const small = en[0] === en[0].toLowerCase(), noun = L.nouns && !L.small.split(' ').includes(o.to.split(/[ ,:]/)[0]); return { ...o, to: small && noun ? o.to : o.to.replace(/^\p{L}/u, c => (small ? c.toLowerCase() : c.toUpperCase())) };
}
// a form is made of the name alone; the marks around a name on a page stay around it
const formed = (v, form, L) => { const [, a, t, z] = v.match(/^((?:<[^>]*>|[\u2066-\u2069])*)([\s\S]*?)((?:<[^>]*>|[\u2066-\u2069])*)$/), out = form === 'of' ? ofThe(t, L) : L[form](t); return a[0] !== '<' ? (form === 'of' ? ofThe(v, L) : L[form](v)) : out.endsWith(t) ? out.slice(0, out.length - t.length) + v : a + out + z; };
function tr(en, ...values) {
  const parts = typeof en === 'string' ? [en] : en; if (!now) return parts.reduce((s, p, i) => s + values[i - 1] + p); const { L } = now, key = parts.join('{}'), said = v => (typeof v === 'number' ? number(v, L) : String(v ?? ''));
  const o = /\p{L}/u.test(key.replace(/\{\}/g, '')) ? wording(key, L) : { to: arrow(parts.reduce((s, p, i) => `${s}{${i}}${p}`), L), names: values.map((_, i) => String(i + 1)) }; if (!o) { lost(key); return kept(parts.reduce((s, p, i) => s + said(values[i - 1]) + p)); }
  const val = Object.fromEntries(o.names.map((k, i) => [k, said(values[i])])); if ('units' in val) val.of = ofThe(val.units, L);
  const out = o.to.replace(HOLE, (m, k, form, at) => behind(o.to, at, form ? formed(val[k], form, L) : val[k] ?? m, L)).replace(STOPS, '.'); return kept(L.quotes[0] === '“' ? out : out.replace(/“([^“”]*)”/g, (m, w) => quoted(w, L)));
}
const foreign = () => !!now, leftward = () => !!(now && now.L.rtl), runs = () => (now ? now.L.run : ['run', 'runs']); // whether a map in another language speaks, and in one that is read from right to left; one and several of what goes through it when it does not say what
// several names in one line: "a, b and c"
const listed = l => (now ? kept(list(l, now.L)) : l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const between = (a, b) => (now ? kept(`${a} ${arrow('→', now.L)} ${b}`) : `${a} to ${b}`); // from one to the other
const estimate = () => (now ? NB + now.L.est : ' est.'); // what stands behind a guess
const rtl = () => turned, back = () => (turned ? ' scale(-1,1)' : ''); // whether the picture is a mirror; what turns a sign on it back, as part of its transform
// What some words call for in the language of the map: the hat of an agent (kind 'hats'; task: they say what it does, not its name), the
// sign of a tool ('tools') or the mark of a start ('starts'). null when they call for nothing, undefined for a map in English, whose
// words stand where they are used. The first word tells ("Redactor de ofertas"), in German and Dutch the last ("Angebotsschreiber").
const bare = t => plain(t || '').normalize('NFD').replace(/\p{M}/gu, '');
const cues = (kind, { L }) => { const own = L.cues || Object.defineProperty(L, 'cues', { value: {} }).cues; return (own[kind] ??= Object.entries(L[kind]).map(([what, w]) => [what, new RegExp(`${L.last && kind !== 'says' ? '' : `(?<![\\p{L}\\d])${L.rtl ? '[ולבהמשכ]{0,2}' : ''}`}(?:${w})`, 'giu')])); };
function cue(kind, words, task) {
  if (!now) return undefined; const { L } = now, end = L.last && kind === 'hats';
  const t = bare(words), found = cues(kind, now).flatMap(([what, re]) => [...(end && !task ? t.split(L.last)[0] : t).matchAll(re)].map(m => ({ what, at: m.index })));
  return found.length ? found.reduce((a, b) => ((end ? b.at > a.at : b.at < a.at) ? b : a)).what : null;
}
// Whether somebody says one thing that changes what is asked, such as 'uncounted' for "nobody counts them"; undefined for a map in English
const said = (what, L) => cues('says', { L }).find(([k]) => k === what)[1], says = (what, words) => (now ? bare(words).search(said(what, now.L)) >= 0 : undefined);
// What else is in a sentence that says such a thing in one of the languages, without accents; null when none of them has it there. For a text of
// which nobody has said what language it is in
const besides = (what, words) => { const t = bare(words), L = LANGUAGES.find(l => t.search(said(what, l)) >= 0); return L ? t.replace(said(what, L), ' ') : null; };
// What somebody types into a field for a time or a share, in words that the tools read: "1 Std. 30 Min.", "une heure et demie" and "שעתיים" are
// "1h 30m", "1.5h" and "2h", "1 von 3" is "1/3". What it cannot read comes back as it is.
const TYPED = Object.entries({ s: 's|sek|sekunden?|seg|segundos?|sec|secondes?|seconden?|second[oi]|שנ|שני?יה|שניות', m: 'm|min|minuten?|minutes|minutos?|minut[oi]|minuut|דק|דקה|דקות', h: 'h|std|stunden?|horas?|heures?|or[ae]|u|uur|uren|שעה|שעות',
  d: 'd|t|tag|tagen?|dias?|j|jours?|gg?|giorn[oi]|dag|dagen|יום|ימים', w: 'w|wochen?|sem|semanas?|semaines?|sett|settiman[ae]|week|weken|שבוע|שבועות', one: 'eine?|einen|una?|une|uma?|een|אחד|אחת', and: 'und|y|et|e|en|ו', '0.5': 'halbe[rn]?|media|demie?|meia|mezz[ao]?|half|halve|חצי', '1.5': 'anderthalb|eineinhalb|anderhalf|anderhalve',
  '2h': 'שעתיים', '2d': 'יומיים', '2w': 'שבועיים' }).map(([k, w]) => [k, new RegExp(`^ו?(?:${w})$`)]);
function heard(v) {
  if (!now) return v; const t = bare(v).toLowerCase().trim(), of = t.match(/^(\d+) ?(?:von|de(?: cada)?|sur|em(?: cada)?|di|su|van(?: de)?|מתוך) ?(\d+)$/), out = []; let n = null, one = false; if (of) return `${of[1]}/${of[2]}`;
  if ([now.L.words, now.L.page].some(w => w.unknown && bare(w.unknown).toLowerCase() === t)) return 'unknown';
  for (const w of t.match(/\d+(?:[.,]\d+)?|½|\p{L}+|[^\s]/gu) || []) {
    const k = /^\d/.test(w) ? w.replace(',', '.') : w === '½' ? '0.5' : (TYPED.find(([, re]) => re.test(w)) || [])[0], last = out[out.length - 1]; if (!k) { if (/[.,?~'’׳־-]/.test(w)) continue; return v; }
    if (k === 'one') { one = n == null; if (!last) n ??= 1; } else if (k === '0.5' && last && n == null) last.n += .5; else if (/^\d/.test(k) && !/[hdw]$/.test(k)) { n = (one ? 0 : n || 0) + +k; one = false; } else if (k !== 'and') { out.push({ n: /^2/.test(k) ? 2 : n ?? 1, u: k.slice(-1) }); n = null; }
  }
  return out.length ? [...out.map(x => x.n + x.u), n ?? ''].join(' ').trim() : v;
}
// How a comment begins that asks the client something, or that the client should read, in any of the languages: { ask: 'ask|question|pregunta|...', note }
const MARKS = { ask: ['ask', 'question', ...LANGUAGES.map(l => l.marks.ask)].join('|'), note: ['note', ...LANGUAGES.map(l => l.marks.note)].join('|') };
// How a language says how many come in: { about, day, week, month, quarter, year }, each a few words with | between them, how it writes
// numbers, and the word between two of them
const RATES = LANGUAGES.map(({ rates, group, point, to }) => ({ ...rates, group, point, to }));

module.exports = { speak, speaking, spoken, tell, tr, wording, foreign, leftward, runs, kept, ended, listed, between, often, toward, tongue, sounds, heard, estimate, rtl, back, cue, says, besides, bare, missed, LANGUAGES, MARKS, RATES, SLOT };
