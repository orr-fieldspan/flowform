// What a map must get right before anyone is asked to trust it.
// Returns [{ level: 'error' | 'warn' | 'note', line, text, fix }]. An error means that the map says something false or loses
// something its author wrote; a warning is a gap or a likely slip; a note is good to know. `fix`, when one repair stands out, is an
// edit to that line: { line, old, new } replaces old by new, an empty old adds new at the end (before a # comment), and
// { after: line, new } puts in a new line. `old` can go on over the lines below it, and `new` can be more than one line. Several fixes of one line can be made one after the other. One that is `alone` turns an
// arrow around: make it, and check again before the next one.
const { guess, mins, share, fmt, sums } = require('./time.js'), { FLOW, KEYS, VERBS, VALUES, READ, ACTORS, AGENTS, KINDS, fits, byId, facts, shared, carried, address, items, same, readTime, uncomment } = require('./parse.js');
const { WITHIN, QUIET, sum, timed } = require('./walk.js'), W = require('./words.js'), { far, list } = W, { tongue, sounds, LANGUAGES } = require('./tongue.js');
const isFlow = l => FLOW.includes(l.type), HANDS = ['person', 'role', 'agent', 'model', 'supervisor', 'system', 'external', 'pool', 'resource'], TEAM = ['person', 'role', 'external'];

const GROUP = { actor: 'an actor', agent: 'an agent', node: 'a step or an actor', arrow: 'an arrow', back: 'a back line', step: 'a step', end: 'an end', gate: 'a gate', zone: 'a zone', external: 'an external', role: 'a role', system: 'a system', resource: 'a resource', person: 'a person', model: 'a model' };
const HOLDS = ['store', 'knowledge', 'item']; // things that keep something and do nothing themselves
const IDLE = [...QUIET, ...HOLDS, 'queue']; // nobody works there
// "Bake for 40 minutes" -> 40m; a rule such as "older than 30 days" is no time that passes
const UNIT = { sec: 's', min: 'm', hour: 'h', hr: 'h', day: 'd', week: 'w', month: 'mo' }, SPAN = /(?<!\b(?:within|under|over|than|last|past|next|every|each|first|to|least|most|before)\s+(?:the\s+)?)(?<![\w.,-])(\d+(?:\.\d+)?)\s*(sec|min|hour|hr|day|week|month)(?:ond|ute)?s?\b(?!-)/i;
const spoken = t => { const m = String(t || '').match(SPAN); return m && m[1] + UNIT[m[2].toLowerCase()]; };

// m: what files.js loads. icons: names the drawing knows. text: the file itself, for ready-made fixes.
function check({ g, R, children = {}, maps = {}, missing = [], errors = [], lost = [], base, text }, { icons } = {}) {
  const out = [], rows = text ? text.split('\n') : [], put = level => (t, at, fix) => out.push({ level, text: t, ...(at && at.line ? { line: at.line } : {}), ...(fix ? { fix } : {}) }), err = put('error'), warn = put('warn'), note = put('note');
  // the edits: `swap` a piece of text that stands in the line once, a key's `value`, or `add` a pair at its end
  const swap = (at, from, to) => { const row = at && rows[at.line - 1], i = row ? row.indexOf(from) : -1; return i < 0 || row.indexOf(from, i + 1) >= 0 ? undefined : { line: at.line, old: from, new: to }; };
  const value = (at, k, v, to) => { const row = (at && rows[at.line - 1]) || '', m = row.match(new RegExp(`(?<![\\w.])${k}:\\s*"?${String(v).replace(/[^\w\s]/g, '\\$&')}"?(?![\\w%])`)); return m ? swap(at, m[0], to) : undefined; };
  const kindOf = (n, to) => { const m = (rows[n.line - 1] || '').match(new RegExp(`^\\s*${n.kind}\\s+${n.id}\\b`)); return m ? swap(n, m[0].trim(), `${to} ${n.id}`) : undefined; };
  // an arrow that turns around changes what comes before what, so only one of those is made at a time, and none while a line is lost
  const turn = (at, from, to) => { const f = !errors.some(e => e.lost) && swap(at, from, to); return f ? { ...f, alone: true } : undefined; };
  // a key that is there already, but cannot be read, is not written a second time
  const stands = (at, k) => new RegExp(`(?<![\\w.])${k}:`).test(uncomment(rows[at.line - 1] || ''));
  const add = (at, t) => (at && rows[at.line - 1] != null && !stands(at, t.split(':')[0]) ? { line: at.line, old: '', new: t } : undefined);
  const by = byId(g.nodes), nm = id => `"${(by[id] || { name: id }).name}"`, arrow = l => `${nm(l.from)} to ${nm(l.to)}`, F = facts(g);
  const ways = id => g.links.filter(l => isFlow(l) && l.from === id), back = id => g.links.filter(l => l.type === 'rework' && l.from === id), said = l => l.a.p ?? l.a.rework;
  const sharing = l => { const all = l.label.match(/\d+(?:\.\d+)?\s?%/g) || []; return all.length === 1 ? all[0].replace(' ', '') : null; }; // "yes (70%)": 70%
  errors.forEach(e => err(e.text, e, e.fix)); if (errors.some(e => e.whole)) return out; // no map at all, so nothing else can be said
  const broken = new Set(errors.map(e => e.line)); // what is missing there may only be unreadable
  // a heading in the way of Markdown on top is the title
  const top = rows.findIndex(r => r.trim()), heading = !g.title && top >= 0 && rows[top].match(/^\s*#+\s+(\p{Lu}[^.:#/]{2,70})$/u);
  if (!g.title) warn('no title; begin with: title: What this process does', { line: heading ? top + 1 : 1 }, heading ? { line: top + 1, old: rows[top], new: `title: ${heading[1].trim()}` } : undefined);

  // ---- the language of the names, so that what the tools write around them is in it too ----
  const L = tongue(g.language), at = k => ({ line: rows.findIndex(r => new RegExp(`^\\s*${k}:`).test(r)) + 1 });
  if (g.language && !L) warn(`there are no words for language: ${g.language} yet, so what the tools write around the names stays English. There are words for ${list(LANGUAGES.map(l => l.name), 'and')}`, at('language'));
  else if (L && L.code !== 'en' && g.unit && !g.units) warn(`unit: ${g.unit} needs its plural behind it, because the tools only know how English makes one; write both, as in unit: Rechnung / Rechnungen`, at('unit'));
  else if (!g.language) { const l = sounds(g); if (l) warn(`the names are in ${l.name}, and what the tools write around them is in English; write language: ${l.code}`, { line: at('title').line || 1 }, rows.length ? { after: at('title').line, new: `language: ${l.code}` } : undefined); }

  // ---- words the tools do not know: nobody would see that they are lost ----
  const oneOf = (k, v, ok, at) => { if (v == null || ok.includes(v)) return; const n = W.near(v, ok, W.VALUE); err(`"${k}: ${v}" means nothing to the tools; ${n ? `did you mean ${k}: ${n}?` : `write ${k}: ${list(ok)}`}`, at, n && value(at, k, v, `${k}: ${n}`)); };
  oneOf('state', g.state, VALUES.state, { line: rows.findIndex(r => /^\s*state:/.test(r)) + 1 });
  const all = [...g.zones.map(z => ({ x: z, a: Object.fromEntries(Object.entries(z).filter(([k]) => !['id', 'name', 'line'].includes(k))) })), ...g.nodes.map(n => ({ x: n, a: n.a })), ...g.links.map(l => ({ x: l, a: l.a }))];
  const thing = x => (x.type ? (x.type === 'rework' ? 'a back line' : 'an arrow') : KINDS.includes(x.kind) && x.a ? `${/^[aeio]/.test(x.kind) ? 'an' : 'a'} ${x.kind}` : 'a zone');
  // an arrow written as a key: next: ok, after: look, reads: db, or the ways out of a gate, yes: pay no: tell
  const pointing = (x, a) => (x.type || !x.a ? [] : Object.entries(a).flatMap(([k, v]) => {
    const verb = W.pointer(k); if (Object.hasOwn(KEYS, k) || !(verb || x.kind === 'gate')) return [];
    const to = String(v).split(/\s*(?:,|&|\band\b)\s*/).map(q => (by[q] ? q : (g.nodes.find(o => same(o.name) === same(q)) || {}).id)); return to.every(Boolean) ? [{ k, v, verb, to }] : [];
  }));
  function turned(x, keys) {
    let row = rows[x.line - 1] || ''; const was = row, more = [];
    for (const { k, verb, to } of keys) {
      row = row.replace(new RegExp(`\\s+${k}:\\s*("[^"]*"|.*?(?=\\s+[A-Za-z][\\w.-]*:(?:\\s|$)|\\s+#\\s|\\s*$))`), () => '');
      for (const q of to) { const [a, w, b, ...say] = verb === 'from' ? [q, '->', x.id] : verb ? [x.id, verb, q] : [x.id, '->', q, `"${k.replace(/_+/g, ' ')}"`]; if (!g.links.some(l => l.from === a && l.to === b && l.type === VERBS[w])) more.push([a, w, b, ...say].join(' ')); }
    }
    err(`${list(keys.map(({ k, v }) => `"${k}: ${v}"`), 'and')} ${keys.length > 1 ? 'are' : 'is'} lost, because an arrow stands on a line of its own; ${more.length ? `write ${list(more, 'and')}` : 'it is there already, so leave the key out'}`, x, was ? { line: x.line, old: was, new: [row, ...more].join('\n') } : undefined);
  }
  for (const { x, a } of all) { const arrows = pointing(x, a); if (arrows.length) turned(x, arrows); for (const [k, v] of Object.entries(a)) {
    if (k.includes('.') || arrows.some(q => q.k === k)) continue; // somebody's own key, such as com.acme.queue
    if (!Object.hasOwn(KEYS, k)) {
      // label: "yes" on an arrow: the words stand right after the two names, without a key
      const row = x.type && !x.label && /^(label|text|says?|title|name|message|payload|msg|caption)$/i.test(k) && (rows[x.line - 1] || '').match(new RegExp(`^(\\s*\\w+\\s+\\S+\\s+\\w+)((?:\\s.*?)?)\\s+${k}:\\s*("[^"]*"|.*?(?=\\s+[A-Za-z][\\w.-]*:(?:\\s|$)|\\s*$))(.*)$`));
      if (row) { const said = `"${v}"`; err(`"${k}: ${v}" is lost, because the words on an arrow have no key; write ${x.from} ${Object.keys(VERBS).find(q => VERBS[q] === x.type)} ${x.to} ${said}`, x, { line: x.line, old: rows[x.line - 1], new: `${row[1]} ${said}${row[2]}${row[4]}` }); continue; }
      const n = W.near(k, Object.keys(KEYS).filter(q => fits(q, x) && !stands(x, q)), W.KEY);
      err(`"${k}: ${v}" is lost, because there is no key ${k}:. ${n ? `Did you mean ${n}:?` : 'If it is part of the words before it, put them all in quotes'}`, x, n && !(Object.hasOwn(READ, n) && READ[n](v).bad) ? swap(x, `${k}:`, `${n}:`) : undefined); continue;
    }
    if (!fits(k, x)) {
      if (k === 'holders' && x.kind === 'person') continue; // a person with holders: is a role, and that is said below
      const who = x.kind === 'step' && by[a.by], move = who && fits(k, who);
      // written on the step, but a fact about whoever does it: it goes there first, and from here once it stands there. A goal is one job's
      const has = move && who.a[k] === v, goes = move && !has && who.a[k] == null && (k !== 'goal' || g.nodes.filter(n => n.a.by === who.id).length === 1);
      err(`"${k}: ${v}" does nothing on ${thing(x)}; it belongs on ${list(KEYS[k][0].split(' ').map(w => GROUP[w]))}${has ? `, and ${who.id} says so already` : move ? `: write it on line ${who.line}, ${who.kind} ${who.id}` : ''}`, x, has ? value(x, k, v, '') : goes ? add(who, `${k}: ${/\s/.test(v) ? `"${v}"` : v}`) : undefined); continue;
    }
    if (k === 'status') oneOf(k, v, VALUES.status[x.kind], x); else if (k === 'step') { oneOf(k, v, VALUES.step, x); if (VALUES.step.includes(v)) { const to = `review: ${v === 'check' ? 'rule' : 'human'}`; warn(`"step: ${v}" is an older spelling; write ${to}`, x, value(x, 'step', v, to)); } } else if (VALUES[k]) oneOf(k, v, VALUES[k], x);
    if (k === 'on' && !g.zones.some(z => z.id === v)) { const n = W.near(v, g.zones.map(z => z.id)); err(`on: ${v} names no zone; ${n ? `did you mean ${n}?` : 'add a line for it'}`, x, n ? value(x, 'on', v, `on: ${n}`) : rows.length && /^\w+$/.test(v) ? { after: 0, new: `zone ${v} "${v}"` } : undefined); }
    if (k === 'icon' && icons && !icons.includes(v)) { const n = W.near(v, icons); err(`there is no icon called ${v}; ${n ? `did you mean ${n}?` : `use ${list(icons.slice(0, 30))}${icons.length > 30 ? ', a product such as gmail' : ''}, or initials: AB`}`, x, n && value(x, 'icon', v, `icon: ${n}`)); }
    if (k === 'image' && !/^(https:\/\/|data:image\/)/i.test(v)) err('image: takes an address that starts with https://, or a data:image', x);
  } }
  g.zones.forEach((z, i) => { if (g.zones.findIndex(q => q.id === z.id) < i) err(`zone ${z.id} is declared twice`, z); });

  // ---- agents: one job each ----
  const agents = g.nodes.filter(n => AGENTS.includes(n.kind)), does = id => g.nodes.filter(n => n.kind === 'step' && n.a.by === id);
  for (const n of agents) {
    const jobs = does(n.id), P = W.product(n.name), facts = P && [(P.program || P.automation) && `runtime: ${P.program || P.automation}`, P.model && `model: ${P.model}`].filter(Boolean);
    if (P) warn(`agent ${nm(n.id)} ${facts.length ? 'is named after a product' : 'has a name that fits any agent'}, which does not say what it does. An agent is one job: ${jobs.length > 1 ? `it does ${jobs.length} steps here, so give each job its own agent line` : 'name it after the job, such as "Translator"'}${facts.length ? `, and write ${facts.join(' ')} on it` : ''}`, n);
    else if (jobs.length > 2) note(`${nm(n.id)} does ${jobs.length} steps here: ${list(jobs.map(s => s.id), 'and')}. Where they need other instructions, limits or another model, they are jobs of their own, each with its own agent line`, n);
    for (const [k, kind] of [['runtime', 'system'], ['model', 'model']]) {
      const v = n.a[k], t = v && (by[v] || g.nodes.find(q => q !== n && same(q.name) === same(v) && ![kind].includes(q.kind) && !g.nodes.some(o => o.kind === kind && same(o.name) === same(v)))); if (!t || t.kind === kind) continue;
      err(`${k}: ${v} names ${nm(t.id)}, which is ${thing(t)} here; ${AGENTS.includes(t.kind) ? `an agent is a job, so write ${kind} ${t.id} "${t.name}" for the product${k === 'runtime' ? `. To say that one agent starts another, write: ${t.id} runs ${n.id}` : ''}` : `name a ${kind}`}`, n, !does(t.id).length && !g.links.some(l => [l.from, l.to, l.a.via].includes(t.id)) && !agents.some(q => q.a[k === 'model' ? 'runtime' : 'model'] === v) ? kindOf(t, kind) : undefined);
    }
    for (const [k, to] of [['runtime', 'system'], ['model', 'model']]) {
      const v = n.a[k]; if (!v || by[v] || (g.outer || []).some(x => x.id === v) || !/^[a-z]\w*_\w*$/.test(v) || agents.find(q => q.a[k] === v) !== n) continue;
      const line = `${to} ${v} "${v.split('_').filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ')}"`; warn(`${k}: ${v} looks like a short name, but no line declares it; add: ${line}`, n, rows.length ? { after: n.line - 1, new: line } : undefined);
    }
    if (n.a.mode === 'deterministic') err(`${nm(n.id)} is scripted, so it is a system; an agent is AI that decides`, n, kindOf(n, 'system'));
    else if (n.kind === 'agent' && !n.a.limits) warn(`agent ${nm(n.id)} has no limits:; say what it may not do alone, such as limits: "never sends anything itself"`, n);
  }
  // ---- how they do it: what they can use, what they go through, where that is written down ----
  const mute = agents.filter(n => ![n, ...does(n.id)].some(x => F[x.id].way || F[x.id].links || F[x.id].drill)), blind = agents.filter(n => !F[n.id].uses);
  if (mute.length || blind.length) {
    const who = l => list(l.map(n => nm(n.id)), 'and'), twins = who(mute) === who(blind), say = [mute.length && `how ${who(mute)} ${mute.length > 1 ? 'do their jobs' : 'does its job'}`, blind.length && `what ${twins ? (blind.length > 1 ? 'they' : 'it') : who(blind)} can open or use`].filter(Boolean);
    note(`the map does not say ${list(say)}; write ${list([mute.length && 'how: "Is there a source? Does it say this?", or instructions: with the file of its skill', blind.length && 'tools: "web browser, mail (read only)", with none or unknown where that is the answer'].filter(Boolean), 'and')}`, mute[0] || blind[0]);
  }
  for (const n of [...agents, ...g.nodes.filter(n => n.kind === 'step')]) for (const t of items(n.a.instructions)) {
    const l = address(t), scheme = t.match(/^([a-z][a-z\d+.-]*):(?!\d)/i); if (l.href || l.file || /^sha256:/i.test(t)) continue;
    if (/^http:\/\//i.test(t)) err(`instructions: ${t} is not a safe address; write it with https://`, n, address(t.replace(/^http/i, 'https')).href ? swap(n, t, t.replace(/^http/i, 'https')) : undefined);
    else if (scheme) err(`instructions: ${t} cannot be a link; name a file beside the map or an https:// address without a name or password in it`, n);
    else warn(`instructions: ${t} is not a file or an address, so nobody can open it. Put what it goes through in how:, and here where the rest stands, such as ./skills/check/SKILL.md`, n);
  }
  for (const n of agents) {
    const u = F[n.id].uses; if (!u) continue;
    const arrows = u.all.filter(t => t.how);
    if (u.said === 'none' && arrows.length) err(`${nm(n.id)} has tools: none, but an arrow says that it ${arrows[0].how[0]} ${nm(arrows[0].id)}`, n);
    for (const t of u.all) if (t.id && !t.how && by[t.id].a.data) warn(`${nm(n.id)} can use ${nm(t.id)}, which holds ${by[t.id].a.data} data, and no arrow shows that data move; write: ${(does(n.id)[0] || n).id} reads ${t.id}`, n);
    const looks = does(n.id).find(s => W.CHECKING.test(s.name)); if (u.said === 'none' && !u.all.length && looks) note(`${nm(n.id)} does ${nm(looks.id)} with nothing to look things up in, so it checks from memory. If it should compare with a source, give it that source`, n);
  }
  // a product does not do a step: the agent does that it runs, or that thinks with it
  for (const n of g.nodes) {
    const P = ['model', 'system'].includes(n.kind) && W.product(n.name), k = P && (n.kind === 'model' ? 'model' : P.program ? 'runtime' : null); if (!k) continue; // a "Voice separator" is a model with a job
    const jobs = does(n.id), out = g.links.filter(l => l.from === n.id && isFlow(l)), at = jobs[0] || out[0]; if (!at) continue;
    warn(`${nm(n.id)} is a ${k === 'model' ? 'model' : 'program that runs agents'}, and it ${jobs.length ? `does ${list(jobs.map(s => nm(s.id)), 'and')}` : `hands on work to ${nm(at.to)}`} here. Say which job it does there: agent ${jobs.length ? 'translator' : 'lead'} "${jobs.length ? 'Translator' : 'Lead'}" ${k}: ${n.id}, and ${jobs.length ? `by: translator on the step${jobs.length > 1 ? '. Each job gets an agent line of its own, and they can all share it' : ''}` : 'lead the arrow from there'}`, at);
  }
  const S = shared(g, F), loose = ['runtime', 'model'].flatMap(k => S[k].map(t => ({ k, t })));
  loose.forEach(({ k, t }, i) => { const twin = loose.slice(0, i).find(q => q.k === k && far(same(q.t.name), same(t.name)) === 1 && same(q.t.name).replace(/\D/g, '') === same(t.name).replace(/\D/g, '')); if (twin) warn(`${k}: ${t.name} and ${k}: ${twin.t.name} look like the same thing; write it one way`, by[t.agents[0]]); });
  for (const l of g.links) if (l.type === 'checks' && F[l.from].model && F[l.to].model && same(F[l.from].model.name) === same(F[l.to].model.name)) note(`${nm(l.from)} checks ${nm(l.to)}, and both use ${F[l.to].model.name}, so they can make the same mistake`, l);
  // somebody who checks what they have just made, or thinks with the same model as whoever made it
  for (const l of g.links) {
    const a = by[l.from], b = by[l.to]; if (a.kind !== 'step' || b.kind !== 'step' || !isFlow(l) || !W.CHECKING.test(b.name) || !a.a.by || !b.a.by || !by[b.a.by] || !AGENTS.includes(by[b.a.by].kind)) continue;
    if (a.a.by === b.a.by) warn(`${nm(a.a.by)} checks its own work: it does ${nm(a.id)} and then ${nm(b.id)}. Give the checking to somebody else, best with another model`, b);
    else if (F[a.id].model && F[b.id].model && same(F[a.id].model.name) === same(F[b.id].model.name)) note(`${nm(a.id)} and ${nm(b.id)} both use ${F[b.id].model.name}, so the check can make the same mistake`, b);
  }
  const bare = agents.filter(n => !F[n.id].runtime && !F[n.id].model); if (bare.length) note(`the map does not say what runs ${list(bare.map(n => nm(n.id)), 'and')} or which model ${bare.length > 1 ? 'they use' : 'it uses'}; write runtime: and model:`, bare[0]);
  for (const f of lost) (f.why ? err : warn)(`${f.key}: ${f.name} ${f.why || 'is not there'}`, f);
  if (base === false && g.baseline) warn(`baseline: ${g.baseline} is not there`);

  // ---- choices ----
  for (const n of g.nodes) {
    const outs = ways(n.id), backs = back(n.id), away = outs.filter(l => !WITHIN.includes(l.type)), total = l => sum(l.map(x => share(said(x))));
    if (n.kind === 'gate') {
      const each = [...outs, ...backs], s = total(each), beside = Math.abs(total(outs) - 1) < .005 && backs.every(l => !l.a.p); // "rework: 10%" may stand beside ways that make up 100% by themselves
      if (each.length < 2) err(`gate ${nm(n.id)} needs at least two ways out`, n);
      else if (each.every(l => share(said(l)) != null) ? Math.abs(s - 1) > .005 && !beside : s > 1.005) err(`gate ${nm(n.id)}: shares add to ${+(s * 100).toFixed(1)}%, not 100%`, n);
      else for (const l of each) {
        if (share(said(l)) != null || (!said(l) && sharing(l)) || (beside && backs.includes(l) && said(l)) || broken.has(l.line)) continue;
        const left = each.filter(x => share(said(x)) == null).length === 1 && s < .995 ? `${+((1 - s) * 100).toFixed(1)}%` : null;
        if (s > .995) err(`gate ${nm(n.id)}: the other ways already make up 100%, so nothing is left for the way to ${nm(l.to)}`, l);
        else if (!said(l)) warn(`gate ${nm(n.id)}: way to ${nm(l.to)} has no share; ${left ? `the others leave ${left}, so write p: ${left}` : 'write p: 40%, or p: unknown'}`, l, left && add(l, `p: ${left}`));
        else if (left) warn(`gate ${nm(n.id)}: the share of the way to ${nm(l.to)} is known after all: the others leave ${left}; write p: ${left}`, l, swap(l, `p: ${said(l)}`, `p: ${left}`));
      }
    } else if (n.kind !== 'end') {
      const p = away.filter(l => l.a.p);
      if (p.length > 1 && p.length === away.length) err(`every arrow out of ${nm(n.id)} has a share, but ${['step', 'trigger'].includes(n.kind) ? 'they all go at the same time' : 'they are taken one after the other'}. For a choice put a gate behind it: gate which "Which one?"`, p[0]);
      const over = away.length > 1 && away.find(l => by[l.to].kind === 'end' && by[l.to].a.status !== 'aside');
      if (over && !(p.length > 1 && p.length === away.length)) warn(`after ${nm(n.id)} the run ends at ${nm(over.to)} and goes on at ${nm(away.find(l => l !== over).to)} as well; for a choice put a gate behind it: gate which "Which one?"`, over);
      else if (n.kind !== 'trigger' && outs.length === 1 && !backs.length && share(outs[0].a.p) != null && share(outs[0].a.p) < .995) err(`p: ${outs[0].a.p} on the only way out of ${nm(n.id)}, so the rest of the runs go nowhere; put a gate there`, outs[0]);
    }
    if (n.kind === 'end' && (outs.length || backs.length)) err(`end ${nm(n.id)} has work after it`, n);
    if (n.kind === 'step' && !n.a.by) err(`step ${nm(n.id)} has no performer; add by: with the short name of who does it, or by: nobody`, n);
    if (n.a.by && by[n.a.by] && !HANDS.includes(by[n.a.by].kind)) err(`${nm(n.id)} is done by ${nm(n.a.by)}, which is ${thing(by[n.a.by])}; name a person, a role, an agent or a system`, n);
    if (n.kind === 'person' && (/\(\d+\)|\b(team|rota)\b/i.test(n.name) || n.a.holders)) warn(`${nm(n.id)} is a seat or a group; use role`, n, kindOf(n, 'role'));
    if (n.kind === 'step' && n.a.status === 'absent' && timed(n)) note(`${nm(n.id)} is marked as absent, so its time does not count`, n);
    const who = by[n.kind === 'step' ? n.a.by : n.id], one = readTime(n.a.ct);
    if (who && TEAM.includes(who.kind) && one.v > 600 && one.v === one.work) note(`${fmt(one.v)} of work in one go on ${nm(n.id)}; when it is spread over days write ct: ${+(one.v / 480).toFixed(1)}d, a day being 8 hours of work`, n);
  }

  // ---- numbers that would not count, or count twice ----
  const odd = R.odd, unseen = R.unseen.map(n => n.id), rolled = n => n.a.drill || F[n.id].drill;
  for (const { x, a } of all) {
    const idle = ['times', 'parallel', 'people', 'batch'].filter(k => a[k] && KEYS[k]); if (!idle.length || !x.a) continue;
    const does = by[x.type ? x.from : a.by || x.id], paid = does && [does, ...['runtime', 'model'].map(k => by[((F[does.id] || {})[k] || {}).id])].some(q => q && q.a.cost);
    if (!(a.ct || a.wait || a.cost || a.income || paid || (x.kind && rolled(x)))) warn(`${idle.map(k => `${k}: ${a[k]}`).join(' ')} has no time or cost to count on ${thing(x)}; put it on the line that has the ct:`, x);
    else if (a.parallel && !a.times) warn(`parallel: ${a.parallel} needs times: as well, such as times: 6 parallel: 3`, x);
    else if (a.people && AGENTS.includes((by[a.by] || x).kind)) { const to = `${a.times ? '' : `times: ${a.people} `}parallel: ${a.people}`; warn(`people: counts people. For copies of an agent that work side by side write ${to}`, x, a.parallel ? undefined : value(x, 'people', a.people, to)); }
  }
  for (const l of g.links) {
    const from = by[l.from], to = by[l.to], told = sharing(l);
    if (told && !said(l) && (from.kind === 'gate' || l.type === 'rework')) {
      // "yes (70%)" becomes "yes" p: 70%; a share in the middle of a sentence stays there as well
      const p = `p: ${told}`, rest = l.label.replace(/^[(\[]?~?\d+(?:\.\d+)?\s*%[)\]]?[\s,:;–—-]+(?!of\b)|[\s,:;–—-]*[(\[]?~?\d+(?:\.\d+)?\s*%[)\]]?$/, ''), row = rows[l.line - 1] || '', was = `"${l.label}"`;
      warn(`"${l.label}" has a share in its words, where the tools cannot count it; write ${p}`, l, rest !== l.label && !stands(l, 'p') && row.includes(was) ? { line: l.line, old: was, new: `${rest ? `"${rest}"  ` : ''}${p}` } : add(l, p));
    }
    if (l.type === 'rework' && l.a.p && l.a.rework && share(l.a.p) !== share(l.a.rework)) err(`p: ${l.a.p} and rework: ${l.a.rework} say different things about the same arrow; keep p:`, l);
    if (l.a.ct && from.a.ct && l.type !== 'runs' && isFlow(l) && mins(l.a.ct) && mins(l.a.ct) === mins(from.a.ct)) warn(`${nm(l.from)} and its arrow to ${nm(l.to)} both say ct: ${l.a.ct}, and both count; keep it on ${nm(l.from)}`, l, value(l, 'ct', l.a.ct, ''));
    if (l.a.wait && to.a.wait && isFlow(l) && mins(l.a.wait) && mins(l.a.wait) === mins(to.a.wait)) warn(`${nm(l.to)} and the arrow to it both say wait: ${l.a.wait}, and both count; keep it on ${nm(l.to)}`, l, value(l, 'wait', l.a.wait, ''));
    if (HOLDS.includes(from.kind) && ['reads', 'writes', 'calls', 'checks', 'runs', 'asks'].includes(l.type)) { const verb = l.type === 'reads' ? 'writes' : 'reads'; warn(`${nm(l.from)} is ${thing(from)} and does nothing itself; write: ${l.to} ${verb} ${l.from}`, l, ['reads', 'writes'].includes(l.type) && !HOLDS.includes(to.kind) ? swap(l, `${l.from} ${l.type} ${l.to}`, `${l.to} ${verb} ${l.from}`) : undefined); }
    if (HOLDS.includes(to.kind) && l.type === 'hand' && !ways(to.id).length) {
      const row = rows[l.line - 1] || '', gets = l.label.match(/^(?:reads?|gets?|fetch(?:es)?|looks? ?(?:it )?up|quer(?:y|ies)|loads?|search(?:es)?|opens?)\b\s*(.*)$/i), was = `"${l.label}"`; // look -> db "reads order"
      if (gets && row.includes(was)) warn(`${l.from} -> ${l.to} says that ${nm(l.to)} is handed the work; to read there write: ${l.from} reads ${l.to}${gets[1] ? ` "${gets[1]}"` : ''}`, l, { line: l.line, old: row, new: row.replace(was, () => (gets[1] ? `"${gets[1]}"` : '')).replace(/(\S)\s*(?=$)/, '$1').replace('->', 'reads') });
      else warn(`work ends up in ${nm(l.to)} and nobody takes it on; to file something there write: ${l.from} writes ${l.to}, and lead the run on to who comes next`, l, swap(l, `${l.from} -> ${l.to}`, `${l.from} writes ${l.to}`));
    }
    if (l.type === 'runs' && TEAM.includes(to.kind)) warn(`${nm(l.from)} runs a person; use assigns or asks`, l, swap(l, ' runs ', ' assigns '));
    if (isFlow(l) && mins(l.a.ct) && IDLE.includes(from.kind) && IDLE.includes(to.kind)) warn(`ct: ${l.a.ct} on the arrow from ${arrow(l)} is work that nobody does, because neither of them can work. Put a step between them: step next "What is done" by: ann ct: ${l.a.ct}`, l);
    if (l.type === 'money' && l.a.cost && from.kind === 'external' && !R.missed.includes(l)) warn(`what ${nm(l.from)} pays is not a cost of yours, so it does not count; write income: ${l.a.cost}`, l, l.a.income ? undefined : swap(l, `cost: ${l.a.cost}`, `income: ${l.a.cost}`));
  }
  for (const l of R.missed) {
    const what = ['wait', 'ct', 'cost', 'income'].filter(k => l.a[k]).map(k => `${k}: ${l.a[k]}`).join(', ');
    const pays = l.type === 'money' && by[l.from].kind === 'external' && (l.a.income || l.a.cost);
    err(pays ? `what ${nm(l.from)} pays comes in; write income: ${pays} on the step or the end where it arrives, such as: end paid "Paid" status: done income: ${pays}` : l.type === 'checks' ? `${what} on a checks line does not count; give the checking a step of its own` : `${what} on the arrow from ${arrow(l)} does not count, because ${unseen.includes(l.from) ? `nothing leads to ${nm(l.from)}; lead an arrow there, or make it a step of the run` : 'no run gets there'}`, l);
  }
  const told = new Set(R.missed.map(l => l.from)), used = new Set(g.links.flatMap(l => [l.from, l.to, l.a.via]).concat(g.nodes.map(n => n.a.by), S.runtime.map(t => t.id), S.model.map(t => t.id), agents.flatMap(n => ((F[n.id].uses || {}).all || []).map(t => t.id)), g.nodes.filter(n => n.a.model).map(n => (F[n.id].model || {}).id)));
  R.unseen.filter(n => ['step', 'gate', 'end'].includes(n.kind) && !told.has(n.id)).forEach(n => (timed(n) ? err : warn)(`nothing leads to ${nm(n.id)}, so it never happens`, n));
  g.nodes.filter(n => !used.has(n.id) && ACTORS.includes(n.kind)).forEach(n => warn(`${nm(n.id)} takes no part in anything on this map`, n));

  // ---- ways in, ways back, ways that end nowhere ----
  if (odd.starts) (odd.starts.known ? err : warn)(odd.starts.known ? `the shares of the ways in add to ${+(odd.starts.sum * 100).toFixed(1)}%, not 100%` : `a run starts with ${list(odd.starts.ids.map(nm))}, and the map does not say how often each; write p: 60% on their arrows`, by[odd.starts.ids[0]]);
  odd.endless.forEach(l => err(`every run goes back from ${arrow(l)} every time, so none gets past it; write a smaller share, or add max: 3`, l));
  odd.astray.forEach(l => (odd.followed.has(l) ? err(`${nm(l.from)} sends work back to ${nm(l.to)}, but some runs have not been there, and for those the extra round does not count`, l)
    : err(`${nm(l.from)} sends work back to ${nm(l.to)}, but ${nm(l.to)} does not come before it, so the extra round does not count. If the work moves on there, write: ${l.from} -> ${l.to}`, l, turn(l, `${l.from} back ${l.to}`, `${l.from} -> ${l.to}`))));
  odd.twice.forEach(l => err(`the arrow from ${arrow(l)} gets there when ${nm(l.to)} has had its turn, and a run does it only once. If ${nm(l.to)} does something new, make that a step: step next "What it does" by: ${by[l.to].a.by || l.to}`, l));
  odd.again.forEach(l => err(`the arrow from ${arrow(l)} leads to something that has had its turn. To send work back write: ${l.from} back ${l.to} p: ${l.a.p || '20%'}. If ${nm(l.to)} does something new, make that a step: step next "What it does" by: ${by[l.to].a.by || l.to}`, l, ['step', 'gate'].includes(by[l.to].kind) && l.type === 'hand' ? turn(l, `${l.from} -> ${l.to}`, `${l.from} back ${l.to}`) : undefined));
  odd.partly.forEach(l => warn(`only ${l.a.p} of the runs take the arrow from ${arrow(l)}, but the rest of the work waits for it later on, so no run takes the time that is shown. Put a gate behind ${nm(l.from)}: gate which "Which one?", with one way for each case`, l));
  odd.unsure.filter(l => !said(l) && by[l.from].kind !== 'gate').forEach(l => warn(`the map does not say how often work goes back from ${arrow(l)}; write p: 20%, or p: unknown`, l));
  // two machines that send work back to each other need no time; a person does
  const byHand = id => TEAM.includes((by[by[id].a.by] || by[id]).kind);
  if (R.main.total) odd.idle.filter(l => byHand(l.from) || byHand(l.to)).forEach(l => warn(`going back from ${arrow(l)} repeats nothing that has a time; put the ct: on the steps that are done again`, l));
  const stops = [...new Set(R.paths.filter(p => !p.end && p.items.length).map(p => p.items[p.items.length - 1].to))].filter(id => !HOLDS.includes(by[id].kind));
  if (!g.nodes.some(n => n.kind === 'trigger') && g.links.some(isFlow)) { const id = (g.links.find(l => isFlow(l) && !g.links.some(x => isFlow(x) && x.to === l.from)) || g.links.find(isFlow)).from; warn(`nothing says what sets a run off; add: trigger start "What sets it off" and: start starts ${id}`); }
  if (stops.length) warn(`a run can stop after ${list(stops.map(nm))} without an end; lead it to an end line, such as: end finished "Finished" status: done`, by[stops[0]]);
  if (R.cut) warn('there are more than 1,024 ways through this map, so the runs on the rarest ones are counted with the most common way beside them, and the averages are close but not exact; move some gates into a map of their own with drill:');

  // ---- can a reader follow the work? ----
  const passes = l => isFlow(l) && ![...WITHIN, 'runs', 'money'].includes(l.type), bareArrows = g.links.filter(l => passes(l) && by[l.from].kind === 'step' && by[l.to].kind !== 'end' && !l.label);
  if (bareArrows.length) { const l = bareArrows[0], more = bareArrows.length > 1; note(`${more ? `${bareArrows.length} arrows out of a step do` : 'an arrow out of a step does'} not say what the work is by then: ${list(bareArrows.map(x => `${x.from} -> ${x.to}${more ? ` (line ${x.line})` : ''}`), 'and')}. Write it in quotes behind the arrow, as in: write -> check "draft"`, l); }
  const onWay = g.nodes.filter(n => [...TEAM, ...AGENTS, 'model', 'system'].includes(n.kind) && g.links.some(l => l.from === n.id && passes(l)));
  if (onWay.length) { const n = onWay[0]; note(`${list(onWay.map(x => nm(x.id)), 'and')} ${onWay.length > 1 ? 'stand' : 'stands'} on the way of the work, so the map does not show what happens to it there. Write what they do as a step, as in: step approve "Approve it" by: ${n.id}`, n); }
  // Who does a step stands there. An arrow that names them and not the step puts them on the map once more, beside the way
  for (const l of g.links) for (const [end, types] of [['from', ['reads', 'writes', 'calls', 'asks', 'checks']], ['to', ['runs', 'assigns', 'checks']]]) {
    const id = l[end], jobs = types.includes(l.type) ? does(id) : [], more = g.links.filter(x => x !== l && (x.from === id || x.to === id)); if (!jobs.length || (end === 'from' && jobs.length > 1)) continue;
    if (more.some(x => passes(x) || (x.type === 'asks' && x.to === id) || (end === 'from' && x.from === id && ['runs', 'assigns'].includes(x.type)))) continue; // they have a place of their own there
    const verb = Object.keys(VERBS).find(v => VERBS[v] === l.type), lines = jobs.map(s => (end === 'to' ? [l.from, verb, s.id] : [s.id, verb, l.to])).filter(([a, , b]) => !g.links.some(x => x.type === l.type && x.from === a && x.to === b)).map(q => q.join(' ')), row = rows[l.line - 1] || '', [old] = row.match(new RegExp(end === 'to' ? `\\b${verb}\\s+${id}\\b` : `\\b${id}\\s+${verb}\\b`)) || [''], put = s => (end === 'to' ? `${verb} ${s.id}` : `${s.id} ${verb}`);
    warn(`this arrow puts ${nm(id)} on the map twice, because what ${nm(id)} does here is ${list(jobs.map(s => nm(s.id)), 'and')}; ${lines.length ? `write: ${list(lines, 'and')}` : 'the arrow to the step is there already, so leave this one out'}`, l, !old || lines.length !== jobs.length ? undefined : jobs.length === 1 ? swap(l, old, put(jobs[0])) : !Object.keys(l.a).length && swap(l, old, old) ? { line: l.line, old: row, new: jobs.map(s => row.replace(old, () => put(s))).join('\n') } : undefined);
  }

  const spot = {}; for (const n of g.nodes) if (n.a.at) { const k = n.a.at.replace(/\s+/g, ''); if (spot[k]) warn(`${nm(spot[k].id)} and ${nm(n.id)} stand on the same place, at: ${k}`, n); else spot[k] = n; }

  // ---- where does the data go? ----
  const place = z => `"${z.name}"${z.region ? ` (${z.region})` : ''}`, trips = new Map(), moved = carried(g, F);
  for (const m of moved) {
    if (m.into ? m.into === m.out || (!m.out && m.to.kind !== 'external' && m.into.kind !== 'vendor') : m.to.kind !== 'external') continue; // it stays where it is
    const to = m.into ? place(m.into) : nm(m.to.id), k = `${m.out ? `from ${place(m.out)} ` : ''}to ${to}`, t = trips.get(k) || { link: m.link, data: [], ways: [] };
    t.data.push(...m.data); t.ways.push(`${nm(m.from.id)} to ${nm(m.to.id)}${m.link.a.channel ? ` by ${m.link.a.channel}` : ''} (line ${m.link.line})`); trips.set(k, t);
  }
  for (const [k, t] of trips) note(`${list([...new Set(t.data)], 'and')} data goes ${k}: ${list([...new Set(t.ways)], 'and')}`, t.link);
  for (const n of agents) { const m = moved.filter(x => x.to === n && !x.into); if (m.length) warn(`${nm(n.id)} gets ${list([...new Set(m.flatMap(x => x.data))], 'and')} data, and the map does not say where it runs; add on: with a zone, such as: zone us "US cloud" kind: vendor region: US`, n); }
  const minds = new Map(); // models that get such data as well, and stand nowhere on the map
  for (const m of moved) { const t = AGENTS.includes(m.to.kind) && F[m.to.id].model; if (t && !(t.id && by[t.id].a.on)) { const s = minds.get(t.name) || { t, who: [], data: [] }; s.who.push(nm(m.to.id)); s.data.push(...m.data); minds.set(t.name, s); } }
  for (const { t, who, data } of minds.values()) { const w = [...new Set(who)], id = t.id || t.name.toLowerCase().split(/[^a-z0-9]+/).filter(x => /^[a-z]/.test(x)).pop() || 'brain'; note(`${list(w, 'and')} ${w.length > 1 ? 'get' : 'gets'} ${list([...new Set(data)], 'and')} data, and so does the model, ${t.name}. The map does not say where that runs; ${t.id ? `add on: with a zone to line ${by[t.id].line}` : `give it a line, such as: model ${id} "${t.name}" on: us, and write model: ${id}`}`, t.id ? by[t.id] : g.nodes.find(n => nm(n.id) === w[0])); }

  // ---- maps inside this one ----
  missing.forEach(f => err(`drill map not found: ${f}`, g.nodes.find(n => n.a.drill === f)));
  const reach = id => { const seen = new Set([id]), todo = [id]; while (todo.length) for (const l of ways(todo.pop())) if (!seen.has(l.to)) { seen.add(l.to); todo.push(l.to); } return [...seen]; };
  for (const n of g.nodes) {
    const file = F[n.id].drill, c = children[file], m = maps[file]; if (!c || (n.kind !== 'step' && unseen.includes(n.id) && !n.a.drill)) continue;
    const stands = !unseen.includes(n.id), stated = !stands ? 0 : mins(n.a.ct) + sum(g.links.filter(l => l.to === n.id && isFlow(l) && (l.type === 'runs' || QUIET.includes(by[l.from].kind))).map(l => mins(l.a.ct)));
    if (stated && c.expected.clock && Math.abs(stated - c.expected.clock) > Math.max(1, stated * .25)) err(`${nm(n.id)} says ${fmt(stated)} but ${file} adds to ${fmt(c.expected.clock)}; drop the ct: and let it roll up`, n, n.a.ct && value(n, 'ct', n.a.ct, ''));
    if (!stands && n.kind !== 'step' && does(n.id).length > 1 && c.main.total) note(`the time in ${file} does not count here, because ${nm(n.id)} does ${does(n.id).length} steps; put drill: on the step it belongs to`, n);
    // what the inner map loses has to end somewhere on this one, after the step that contains it
    if (stands && n.kind === 'step' && !c.weighed) note(`${file} does not say how often each way is taken, so ${nm(n.id)} takes the numbers of its most common way`, n);
    const drops = c.paths.filter(p => p.end && p.end.status === 'dropped');
    if (stands && drops.length && !reach(n.id).some(id => by[id].kind === 'end' && by[id].a.status === 'dropped')) err(`${file} drops work ("${drops[0].end.name}"), but nothing after ${nm(n.id)} shows it; add a gate with a way to an end with status: dropped`, n);
    const inner = m && n.a.drill ? check({ ...m, base: null }, { icons }).filter(x => x.level === 'error').length : 0; if (inner) err(`${file} has ${inner} error${inner > 1 ? 's' : ''} of its own; run flowform check on it`, n);
  }

  // ---- compared with today ----
  if (base) {
    const gone = base.g.nodes.filter(n => ['step', 'gate', 'end'].includes(n.kind) && !by[n.id]);
    if (gone.length) note(`gone since ${g.baseline}: ${gone.map(n => `${n.kind} "${n.name}"`).join(', ')}`);
    if (base.g.unit && g.unit && base.g.unit !== g.unit) warn(`${g.baseline} counts one ${base.g.unit} and this map one ${g.unit}, so their times cannot be compared`);
  }

  // ---- what the numbers rest on ----
  const numbers = [...g.nodes, ...g.links].flatMap(x => ['ct', 'wait', 'rework', 'p', 'times', 'people', 'batch', 'cost', 'income', 'max'].filter(k => x.a[k] && x.a[k] !== 'unknown').map(k => ({ x, v: x.a[k] }))), guesses = numbers.filter(q => guess(q.v)), open = numbers.filter(q => !guess(q.v) && !q.x.a.source);
  const inWords = [...g.nodes.filter(n => n.kind === 'step'), ...g.links.filter(l => isFlow(l) && by[l.from].kind !== 'trigger')].filter(x => !x.a.ct && !x.a.wait && !x.a.drill && spoken(x.name || x.label));
  for (const x of inWords) { const t = spoken(x.name || x.label); note(`"${x.name || x.label}" has a time in its words, where the tools cannot count it. If that is how long the work takes, write ct: ${t}; if it is a wait, wait: ${t}`, x); }
  const names = new Set(R.paths.flatMap(p => p.untimed)), gaps = R.main.total ? g.nodes.filter(n => names.has(n.name) && !readTime(n.a.ct).unknown && !inWords.includes(n)) : [];
  if (gaps.length) note(`no time on the map for ${list(gaps.slice(0, 6).map(n => `${nm(n.id)} (line ${n.line})`), 'and')}${gaps.length > 6 ? ` and ${gaps.length - 6} more` : ''}, so the totals leave that work out; write ct: 10m, ct: 10m? for a guess, or ct: unknown`);
  if (guesses.length) note(`${guesses.length} number${guesses.length > 1 ? 's are' : ' is'} marked ? as an estimate; confirm with the people who do the work`);
  if (open.length && !g.source) note(`${open.length} of ${numbers.length} numbers have neither a source: nor a ?, the first on line ${open[0].x.line}. One line at the top can say it for the whole map, such as source: call with the owner, 3 March`, open[0].x);
  if (R.ways > R.paths.length) note(`${R.ways} ways through this map; the time table shows the ${R.paths.length} most common ones, and the averages count all of them`);
  const lacks = R.weighed ? [] : g.nodes.filter(n => n.kind === 'gate' && R.paths.some(p => p.branches.some(l => l.from === n.id && share(said(l)) == null)));
  if (R.per && lacks.length) note(`nobody knows how often a run takes each way out of ${list(lacks.slice(0, 4).map(n => nm(n.id)), 'and')}, so there is no average and no total for a ${R.per}`, lacks[0]);
  if (R.load && sums(R.load).length) note(`a ${R.load.per} adds up to ${list(sums(R.load), 'and')}`);
  const rank = { error: 0, warn: 1, note: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level] || (a.line || 0) - (b.line || 0));
}
// The text with every fix made that still applies. Run the check again after it: one repair can bring up the next.
// The repairs of one round. What gives a line up, as a comment, and what adds a line for a name that nothing has wait until no other
// repair is left, because another one may explain it. Of those that are `alone`, one is made at a time.
function due(text, findings) {
  const all = findings.filter(x => x.fix), early = all.filter(({ fix: f }) => f.after == null && !/^\s*#/.test(f.new)); let one = false;
  return (mend(text, early) === text ? all : early).filter(x => !x.fix.alone || (!one && (one = true)));
}
function mend(text, findings) {
  const rows = W.gershayim(text).split('\n'), more = [], made = new Set(); let turned = false;
  for (const { fix: f } of findings) {
    const one = JSON.stringify(f); if (!f || (f.alone && turned) || made.has(one)) continue; made.add(one); // two mistakes can have one repair
    turned ||= !!f.alone;
    if (f.after == null && rows[f.line - 1] == null) continue; // part of a line above by now
    if (f.after != null) { if (!more.some(x => x.after === f.after && x.new === f.new)) more.push(f); }
    else if (f.old === '') { const k = f.new.match(/^[\w-]+:/); if (k && new RegExp(`(?<![\\w.])${k[0]}`).test(uncomment(rows[f.line - 1]))) continue; const m = rows[f.line - 1].match(/^((?:[^"#]|"[^"]*"|#(?=\S))*?)(\s*)(\s#(?:\s.*)?)?$/); if (m) rows[f.line - 1] = `${m[1]}  ${f.new}${m[3] ? '  ' + m[3].trim() : ''}`; }
    else if (f.old.includes('\n')) { const n = f.old.split('\n').length, at = f.line - 1; if (rows.slice(at, at + n).join('\n') === f.old) { rows[at] = f.new; rows.fill(null, at + 1, at + n); } }
    else if (rows[f.line - 1].includes(f.old)) rows[f.line - 1] = rows[f.line - 1].replace(f.old, () => f.new).trimEnd();
  }
  more.sort((a, b) => b.after - a.after).forEach(f => rows.splice(f.after, 0, f.new));
  return rows.filter(r => r != null).join('\n');
}
module.exports = { check, mend, due };
