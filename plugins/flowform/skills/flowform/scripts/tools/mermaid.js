// Flowcharts in Mermaid, both ways.
//
// fromMermaid reads a flowchart and writes a map. A flowchart has boxes and arrows only, so the shape of a box and its place on the
// way say what it is: {a question} is a gate, [(a cylinder)] a store, what comes first the trigger, what comes last an end, and the
// rest are steps. "Clerk checks the order", "Clerk: check the order" and a group named "Clerk" all say who does it. Most flowcharts
// leave out who does a step and how long it takes. That stays open, and `flowform check` asks for it.
//
// toMermaid writes a map as a flowchart, for places that draw Mermaid themselves, such as a README on GitHub.
const { KINDS, VERBS, HEADERS } = require('./parse.js'), { product, duration } = require('./words.js');

// ---- the words in a box ----
const set = words => new Set(words.trim().split(/\s+/));
// what somebody does; those in BOTH are also the name of a thing, as in "Order received"
const BOTH = set(`answer audit book call change charge contact copy cut design draft email estimate export file import invoice issue label
  list log mail match note offer order plan post process query quote record refund repair reply report request research return review run
  score search start stop store test transfer update upload visit work`);
const DOES = new Set([...BOTH, ...set(`accept add adjust agree allocate analyse analyze apply approve archive arrange ask assemble assess
  assign attach authorise authorize bake balance bring build buy calculate cancel capture categorise categorize check choose classify clean
  clear close collect combine compare compile complete compose confirm connect convert cook correct count create decide define deliver
  deploy describe determine develop diagnose discuss dispatch display divide document download draw drive eat edit enter ensure escalate
  evaluate examine execute explain extract fetch fill filter find finalise finalize finish fit fix flag follow format forward gather
  generate get give go greet group handle hold identify inform inspect install interview investigate join judge keep launch learn let link
  load look make mark meet merge mix monitor move negotiate notify open optimise optimize organise organize pack paint parse pass pay
  perform pick prepare present print prioritise prioritize produce prompt proofread propose provide publish pull purchase push put qualify
  raise rank read receive reconcile register reject release remind remove rename replace resolve respond restock retrieve revise ring roll
  route save say scan schedule select sell send serve set settle share ship show sign sort speak split stamp submit suggest summarise
  summarize switch take talk taste teach tell tidy trace track train translate triage try turn type unlock unpack use validate verify wait
  wash watch water weigh wrap write`)]);
const HAPPENS = /\s(?:\w+ed|arrives?|comes?(?: in)?|is \w+|sent|paid|done|made|won|lost|ready|due|complete)$/i;
const isVerb = w => DOES.has(w) || (/^re-?\w/.test(w) && DOES.has(w.replace(/^re-?/, ''))); // to restart is to start again
const works = name => { const w = name.split(/[ ,]/)[0].toLowerCase(); return isVerb(w) && !(BOTH.has(w) && (!name.includes(' ') || HAPPENS.test(name))); };
// "approves" is what somebody does who has to "approve"
const does = w => [w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, '')].find(v => v !== w && isVerb(v));

// somebody, by the last word of the name: "Sales team", "Front desk", "Bookkeeper", "Billing system", "Fact checker agent"
const PEOPLE = /(?:^|\s)(?:team|department|dept|desk|office|crew|staff|board|committee|management|head|sales|marketing|finance|accounting|accounts|hr|human resources|customer service|support|operations|ops|legal|engineering|procurement|purchasing|warehouse|kitchen|reception|logistics|admin|user|employee|colleague|intern|nurse|doctor|clerk|rep|representative|boss|ceo|cfo|cto|coo|agent|assistant|specialist|analyst|person|people|\w{2,}(?:man|woman|ist|ian|eer|keeper))s?$/i;
const TRADE = /[a-z]{3,}(?:er|or|ant)s?$/i, THING = /(?:^|\s)(?:order|offer|letter|newsletter|paper|number|other|after|under|over|filter|folder|register|transfer|trigger|power|computer|browser|printer|scanner|container|layer|router|timer|quarter|answer|cover|error|monitor|vector|factor|floor|door|color|colour|counter|center|parameter|character|chapter|matter|reminder|voucher|dinner|prior|behavior|grant|restaurant|plant)s?$/i;
const KIND = [
  ['agent', /\b(?:ai|bot|llm|gpt|copilot)\b|\b(?<!(?:support|sales|service|call|cent(?:er|re)|estate|travel|insurance|letting|booking|customs|shipping|human) )agent$/i],
  ['system', /(?:^|\s)(?:system|app|api|service|server|platform|backend|front-?end|website|crm|erp|software|engine|pipeline|database|tool)$/i],
  ['external', /^(?:the |a |new )?(?:customer|client|supplier|vendor|partner|bank|applicant|candidate|patient|guest|buyer|tenant|visitor)s?$/i],
];
const kindOf = name => (product(name) ? 'agent' : (KIND.find(([, r]) => r.test(name)) || ['role'])[0]);
const somebody = name => { const n = name.replace(/\s*(?:\([^)]*\)|(?:level|tier|line)?\s*\d+)$/i, ''); return kindOf(n) !== 'role' || PEOPLE.test(n) || (TRADE.test(n) && !THING.test(n)); };
const cap = t => t.replace(/^\p{Ll}/u, c => c.toUpperCase());

const ENTITY = { quot: "'", amp: '&', lt: '<', gt: '>', nbsp: ' ' };
const clean = t => t.trim().replace(/^"([\s\S]*)"$/, '$1').replace(/^`([\s\S]*)`$/, '$1')
  .replace(/[#&]#?(\w+);/g, (m, c) => (+c > 31 && +c < 0x110000 ? String.fromCodePoint(+c) : ENTITY[c] ?? m))
  .replace(/\bfa[bsrl]?:fa-[\w-]+\s*/g, '').replace(/\*\*|__/g, '').replace(/"/g, "'");
// "Look it up<br/>by Sales · 5 min" has a name and something about it; "Look up<br/>the order" is one name on two lines
const OPEN = /\b(?:an?|the|to|of|in|on|at|for|from|with|within|by|and|or|after|before|than|is|are)$/i;
function read(text) {
  const row = x => x.replace(/<[^>]+>/g, '').replace(/^[\p{Extended_Pictographic}\u200d\ufe0f\s]+/u, '').replace(/\s+/g, ' ').trim();
  const rows = clean(text).split(/<br\s*\/?>|\\n|\n/i).map(row).filter(Boolean), more = [];
  const goesOn = (a, b) => OPEN.test(a) || (/\?$/.test(b) && !/\d\s*\w*\?$/.test(b)) || !/^(?:[(\[~\d]|\p{Lu}|by\s)/u.test(b);
  while (rows.length > 1 && (/^by\s+\p{Lu}/u.test(rows[rows.length - 1]) || !goesOn(...rows.slice(-2)))) more.unshift(rows.pop());
  return { name: rows.join(' '), more: more.flatMap(x => x.replace(/^\((.*)\)$/, '$1').split(/\s+·\s+/)) };
}

// ---- the boxes and arrows ----
const HEAD = /^\s*(?:flowchart|graph)(?:-elk)?(?:[ \t]+(?:TB|TD|BT|RL|LR))?[ \t]*(?:;|\n|$)/i;
const bare = text => String(text).replace(/\r\n?/g, '\n').replace(/^\s*---\n[\s\S]*?\n---[ \t]*\n/, '').replace(/^\s*%%.*$/gm, '').trimStart();
const isFlowchart = text => HEAD.test(bare(text)) && !OWN.test(text), OWN = new RegExp(`^\\s*(?:${KINDS.join('|')}|zone)\\s+\\w+\\s+"`, 'm'); // a map can have such a line on top by mistake
// the signs around the text of each shape, the longer ones first
const SHAPES = [['(((', ')))', 'round'], ['((', '))', 'round'], ['([', '])', 'round'], ['[(', ')]', 'store'], ['[[', ']]', 'part'], ['{{', '}}'],
  ['[/', '/]'], ['[/', '\\]'], ['[\\', '\\]'], ['[\\', '/]'], ['[', ']'], ['(', ')'], ['{', '}', 'gate'], ['>', ']']];
const NAMED = { store: set('cyl cylinder db database disk das lin-cyl'), gate: set('diam diamond decision question'), part: set('fr-rect subprocess subproc subroutine framed-rectangle'), round: set('stadium terminal pill circle circ sm-circ start stop dbl-circ fr-circ framed-circle') };
const ID = /^\s*([\p{L}\p{N}_]+(?:[-.][\p{L}\p{N}_]+)*)/u;
const SAYING = /^\s*(?:(\w+)@)?<?(--|==|-\.)(?![->=.]|[xo]\s)\s*("[^"]*"|[^|"]+?)\s*(?:-{2,}|={2,}|\.+-)[>xo]?(?=[\s\p{L}\p{N}_]|$)/u; // -- text -->
const ARROW = /^\s*(?:(\w+)@)?[<xo]?(-{2,}|={2,}|-\.+-|~{3,})[>xo]?\s*(?:\|\s*("[^"]*"|[^|]*?)\s*\|)?/; // -->|text|

// a line may hold several statements with a ; between them; one in brackets, in quotes or at the end of #quot; is none of these
function cut(l) {
  const out = ['']; let deep = 0, quotes = false;
  for (const c of l) {
    if (c === '"') quotes = !quotes; else if (!quotes && '[({'.includes(c)) deep++; else if (!quotes && '])}'.includes(c)) deep = Math.max(0, deep - 1);
    if (c === ';' && !quotes && !deep && !/[#&]\w+$/.test(out[out.length - 1])) out.push(''); else out[out.length - 1] += c;
  }
  return out;
}
// one entry for each statement; a text in quotes and the facts in @{ } may go on over several lines
function statements(text) {
  const rows = [], odd = l => l.split('"').length % 2 === 0, last = () => rows.length - 1;
  for (const l of bare(text).replace(HEAD, '').replace(/@\{[^}]*\}/g, m => m.replace(/\n/g, ' ')).split('\n')) if (rows.length && odd(rows[last()])) rows[last()] += '<br>' + l.trim(); else rows.push(l.trim());
  return rows.flatMap(cut).map(l => l.trim()).filter(l => l && !/^(?:classDef|class|style|linkStyle|click|direction|accTitle|accDescr)\b/.test(l));
}

function chart(text) {
  const nodes = new Map(), groups = new Map(), open = [], arrows = new Set(), edges = [], here = () => open[open.length - 1]; let s = '';
  const take = re => { const m = s.match(re); if (m) s = s.slice(m[0].length); return m; };
  const node = (id, look) => { const n = nodes.get(id) || { id }; nodes.set(id, n); n.group ??= here(); Object.assign(n, look); return id; };
  // where the text of a box ends: behind the closing quote, when it stands in quotes
  const ends = (a, b) => { const q = s.slice(a.length).match(/^\s*"[^"]*"\s*/), to = q ? a.length + q[0].length : s.indexOf(b, a.length); return q && !s.startsWith(b, to) ? -1 : to; };
  const box = () => {
    const m = take(ID); if (!m) return null; const id = m[1], facts = take(/^@\{([^}]*)\}/);
    if (facts) {
      if (arrows.has(id)) return null; // e1@{ animate: true } is about an arrow
      const fact = k => (facts[1].match(new RegExp(`\\b${k}:\\s*("[^"]*"|[^,}]+)`)) || [])[1] || '', shape = clean(fact('shape'));
      return node(id, { ...(fact('label') && read(fact('label'))), shape: Object.keys(NAMED).find(k => NAMED[k].has(shape)) });
    }
    const [a, b, shape] = SHAPES.find(([x, y]) => s.startsWith(x) && ends(x, y) > 0) || []; let look = {};
    if (a) { const to = ends(a, b); look = { ...read(s.slice(a.length, to)), shape }; s = s.slice(to + b.length); }
    const dress = take(/^:::([\w-]+)/); if (dress && /^(?:ai|agents?|bots?|llm|robots?)$/i.test(dress[1])) look = { ...look, ai: true }; return node(id, look);
  };
  const boxes = () => { const all = []; for (let x; (x = box()); ) { all.push(x); if (!take(/^\s*&/)) break; } return all; };
  for (const l of statements(text)) {
    const sub = l.match(/^subgraph\b\s*(?:([\p{L}\p{N}_-]+)\s*\[(.*)\]|(.*))$/u); s = l;
    if (sub) { const id = sub[1] || clean(sub[3]) || `group ${groups.size + 1}`; if (!groups.has(id)) groups.set(id, { id, name: read(sub[2] || sub[3]).name, group: here() }); open.push(id); continue; }
    if (l === 'end') { open.pop(); continue; }
    for (let from = boxes(), a; from.length && (a = take(SAYING) || take(ARROW)); ) {
      if (a[1]) arrows.add(a[1]); const to = boxes(), facts = { dotted: a[2].startsWith('-.'), label: a[3] ? read(a[3]).name : '' };
      if (!a[2].startsWith('~')) for (const x of from) for (const y of to) edges.push({ a: x, b: y, ...facts });
      from = to;
    }
  }
  // an arrow to a group goes to what comes first in it, and one from a group comes from what is last
  for (const id of groups.keys()) if (nodes.has(id) && !nodes.get(id).name) nodes.delete(id);
  const within = (n, g) => { for (let x = n.group; x; x = (groups.get(x) || {}).group) if (x === g) return true; return false; };
  const rim = (id, side, other) => { if (nodes.has(id)) return [id]; const all = [...nodes.values()].filter(n => within(n, id)).map(n => n.id), free = all.filter(x => !edges.some(e => e[side] === x && all.includes(e[other]))); return free.length ? free : all.slice(0, 1); };
  return { groups, nodes: [...nodes.values()].map(n => ({ more: [], ...n, name: n.name || cap(n.id.replace(/[_-]+/g, ' ')) })), edges: edges.flatMap(e => rim(e.a, 'a', 'b').flatMap(a => rim(e.b, 'b', 'a').map(b => ({ ...e, a, b })))) };
}

// ---- a flowchart as a map ----
const ANSWER = /^(?:yes|no|ok(?:ay)?|y|n|true|false|else|otherwise|not|if|when|fine|good|bad|valid|invalid|pass(?:ed)?|fail(?:ed|s)?|approved?|rejected?|accept(?:ed)?|declined?|success|error|found|missing|complete|incomplete|in ?stock|out of stock)\b/i;
const BROKEN = /\b(?:reject|cancel|fail|lost|lose|declin|abandon|error|dropp|not )/i, GETS = /^(?:reads?|gets?|fetch(?:es)?|looks? ?up|quer(?:y|ies)|loads?|search(?:es)?)\b\s*/i, PUTS = /^(?:writes?|saves?|stores?|updates?)\b\s*/i;
const quoted = t => `"${t.replace(/"/g, "'")}"`, line = (...bits) => bits.filter(Boolean).join(' '), aside = n => n.kind === 'store' || n.kind === 'system';
// "yes, 80%" is an answer and its share
const shared = l => { const m = l.match(/^(.*?)[\s,:(]*(~?)(\d+(?:\.\d+)?%|\d+\/\d+)(\??)\)?$/); return m ? line(m[1] && quoted(m[1].trim()), `p: ${m.slice(2).join('')}`) : l && quoted(l); };
const took = x => { const m = x.match(/^(~|about\s+|ca\.?\s+)?(.*?)(\??)$/i), d = duration(m[2]); return d && `${m[1] ? '~' : ''}${d}${m[3]}`; };

// The map as text, or null when this is no flowchart. freshId(used, name) makes a short name that is still free.
const fromMermaid = (text, freshId) => (isFlowchart(text) ? convert(text, freshId, []).text : null);
// The versions of a flowchart, the oldest first, as maps. A box that only says something else now keeps its short name, so that a comparison shows one change.
function versions(texts, freshId) { let old = []; return texts.map(t => { if (!isFlowchart(t)) return t; const m = convert(t, freshId, old); old = m.names; return m.text; }); }
// "This week's stories" and "This week\u2019s stories." are the same words
const plain = t => (t || '').toLowerCase().replace(/[^\p{L}\p{N}?]+/gu, ' ').trim();
// old: how the version before was read, as names. Each has the id of a box, its short name on the map and its text.
function convert(text, freshId, old) {
  const { nodes, edges: drawn, groups } = chart(text), at = new Map(nodes.map(n => [n.id, n])), used = new Set();
  // a lead starts steps that others do: dotted lines that say "runs", from a box that no other way leads to or from. It is somebody, and no stop
  const led = drawn.filter(e => e.dotted && /^runs$/i.test(e.label) && drawn.every(x => x.dotted || ![x.a, x.b].includes(e.a))), edges = drawn.filter(e => !led.includes(e)); for (const e of led) at.get(e.a).kind = 'lead';
  // beside the way stand the stores, and boxes with nothing but a dotted line to a step that goes on elsewhere: something it uses
  const tool = n => { const own = edges.filter(e => e.a === n.id || e.b === n.id); return (n.shape === 'part' || (!n.shape && !works(n.name))) && own.length && own.every(e => e.dotted && (e.a === n.id ? edges.some(x => !x.dotted && x.b === e.b) : edges.some(x => !x.dotted && x.a === e.a))); };
  for (const n of nodes) if (n.shape === 'store') n.kind = 'store'; else if (tool(n)) n.kind = 'system';
  const way = edges.filter(e => !aside(at.get(e.a)) && !aside(at.get(e.b)) && e.a !== e.b), handed = [];
  // work that goes on through a store: whoever reads it comes after whoever wrote it
  for (const r of edges) if (at.get(r.a).kind === 'store' && !aside(at.get(r.b)) && !way.some(e => e.b === r.b)) for (const w of edges) if (w.b === r.a && !aside(at.get(w.a)) && w.a !== r.b) handed.push({ a: w.a, b: r.b, label: '' });
  way.push(...handed);
  const outs = id => way.filter(e => e.a === id), ins = id => way.filter(e => e.b === id);
  // an arrow to something that had its turn on this way sends the work back
  const turn = new Map(), back = new Set(), visit = id => { turn.set(id, 1); for (const e of outs(id)) if (turn.get(e.b) === 1) back.add(e); else if (!turn.has(e.b)) visit(e.b); turn.set(id, 2); };
  for (const n of [...nodes.filter(n => !ins(n.id).length), ...nodes]) if (!n.kind && !turn.has(n.id)) visit(n.id);

  // what each box is, and who does it
  for (const n of nodes) {
    n.name = n.name.replace(/^\(?\d+[.)]\s+/, ''); if (n.kind) continue;
    const out = outs(n.id), top = !ins(n.id).length, last = !out.length, by = n.more.find(x => /^by\s/i.test(x)), before = n.name.match(/^([^:]{2,28}):\s+(\S.{2,})$/);
    if (by) { n.who = by.slice(3).trim(); n.more = n.more.filter(x => x !== by); }
    if (before && /^(?:step|phase|stage|task)?\s*\d*$/i.test(before[1])) n.name = before[2]; else if (before && (works(before[2]) || somebody(before[1]))) { n.who = cap(before[1]); n.name = cap(before[2]); }
    const behind = n.name.match(/^(.{4,}?)\s*\(([^()]+)\)$/);
    if (behind && took(behind[2])) { n.more.push(behind[2]); n.name = behind[1]; } else if (behind && somebody(behind[2])) { n.who = behind[2]; n.name = behind[1]; }
    // a question with one answer is still a question; the check says that the other one is missing
    const asks = /\?$/.test(n.name); if (out.length > 1 ? n.shape === 'gate' || asks : out.length && n.shape === 'gate' && (asks || out[0].label)) { n.kind = 'gate'; continue; }
    // "Clerk checks the order"; what a customer does first is what sets it off
    const w = n.name.split(' '), k = [1, 2, 3].find(i => w.length > i + 1 && does(w[i]) && somebody(w.slice(0, i).join(' '))), who = k && w.slice(0, k).join(' ');
    if (k && n.shape !== 'round' && !(top && kindOf(who) === 'external')) { n.who = cap(who.replace(/^(?:the|an?)\s+/i, '')); n.name = cap([does(w[k]), ...w.slice(k + 1)].join(' ').replace(/(,|\band|\bor|\bthen)\s+(\w+)\b/g, (m, a, v) => (does(v) ? `${a} ${does(v)}` : m))); }
    n.kind = top && last ? 'alone' : (top || last) && (n.shape === 'round' || !(n.who || works(n.name))) ? (top ? 'trigger' : 'end') : 'step';
  }
  // the name of a group says who does the steps in it, or it is the name of a part of the way
  for (const n of nodes) { let g = groups.get(n.group); const near = g; while (g && !somebody(g.name)) g = groups.get(g.group); if (g) n.who ??= g.name; if (near && near !== g) n.part = near.name; }

  const GENERIC = /^(?:node|step|box|task|item|proc|process|decision|start|end)$/, taken = w => used.has(w) || KINDS.includes(w) || VERBS[w] || HEADERS.includes(w) || w === 'zone';
  const names = [], low = t => t.toLowerCase(), now = new Set(nodes.map(n => plain(n.name))), before = new Set(old.map(o => o.to));
  const kept = (id, name) => { const free = old.filter(o => !used.has(o.to)), same = free.filter(o => plain(o.name) === plain(name)); return same.find(o => o.id === id) || same[0] || free.find(o => id && o.id === id && !now.has(plain(o.name))); };
  const short = (id, name, word = name) => {
    const w = low(id), o = kept(id, name), to = o ? o.to : /^[a-z]{3,}(?:_[a-z]+)*$/.test(w) && !GENERIC.test(w) && !taken(w) && !before.has(w) ? w : freshId(new Set([...used, ...before]), word); used.add(to); names.push({ id, to, name }); return to;
  };
  const people = new Map(), lines = [], links = [], link = (from, ...bits) => links.push([from, line(from, ...bits)]), all = nodes.filter(n => !['alone', 'lead'].includes(n.kind)); let part = '';
  // "Order bot" is order_bot where the work is about orders
  const about = new Set(all.flatMap(n => low(n.name).split(/[^a-z]+/))), call = who => (about.has(freshId(new Set(), who)) ? low(who).replace(/[^a-z]+/g, '_') : '');
  for (const n of nodes) if (n.kind === 'lead') { n.to = short(n.id, n.name); people.set(low(n.name), { id: n.to, kind: n.ai ? 'agent' : kindOf(n.name), name: n.name }); }
  for (const n of all) if (n.who && ['step', 'gate'].includes(n.kind)) { const k = low(n.who); if (!people.has(k)) people.set(k, { id: short(call(n.who), n.who), kind: n.ai ? 'agent' : kindOf(n.who), name: n.who }); n.by = people.get(k).id; }
  for (const n of all) n.to = short(n.id, n.name, n.kind === 'end' && /^(?:end|stop|finish)$/i.test(n.name) ? 'finished' : n.name);
  for (const n of all) {
    const time = n.more.map(took).find(Boolean), rest = n.more.filter(x => !took(x)), out = outs(n.id), on = out.filter(e => !back.has(e));
    if (n.part && n.part !== part) lines.push(`# ${n.part}`); part = n.part;
    lines.push(line(n.kind, n.to, quoted(n.name), n.by && `by: ${n.by}`, n.kind === 'step' && time && `ct: ${time}`, rest.length && `role: ${quoted(rest.join(', '))}`, n.kind === 'end' && BROKEN.test(n.name) && 'status: dropped'));
    // two answers right behind a step: the question comes between them
    if (n.kind !== 'gate' && on.length > 1 && out.every(e => e.label) && new Set(on.map(e => e.label)).size > 1 && on.some(e => ANSWER.test(e.label))) {
      const ask = cap(on.map(e => e.label.replace(/\?$/, '')).join(' or ')) + '?'; n.asks = short('', ask); lines.push(`gate ${n.asks} ${quoted(ask)}`); link(n.to, '->', n.asks);
    }
  }
  // what sets it off and how it ends, when the flowchart leaves that out
  const steps = all.filter(n => ['step', 'gate', 'end'].includes(n.kind)), heads = steps.filter(n => !ins(n.id).length), tails = steps.filter(n => n.kind !== 'end' && !outs(n.id).length);
  if (steps.length && !all.some(n => n.kind === 'trigger')) { const id = short('', 'Start', 'begin'); lines.unshift(`trigger ${id} "Start"`); for (const n of heads.length ? heads : steps.slice(0, 1)) link(id, 'starts', n.to); }
  if (tails.length) { const id = short('', 'Finished'); lines.push(`end ${id} "Finished"`); for (const n of tails) link(n.to, '->', id); }

  for (const e of [...edges, ...handed]) {
    const [a, b] = [at.get(e.a), at.get(e.b)], [x, thing] = aside(a) ? [b, a] : [a, b]; if (a === b || a.kind === 'alone' || b.kind === 'alone' || aside(x)) continue;
    if (!aside(thing)) { link(a.asks || a.to, back.has(e) ? 'back' : '->', b.to, shared(e.label)); continue; }
    if (x.kind !== 'step') continue; const says = e.label.replace(GETS, '').replace(PUTS, '').replace(/^(?:calls?|uses?|asks?)$/i, '');
    link(x.to, thing.kind === 'system' ? 'calls' : thing === a || GETS.test(e.label) ? 'reads' : 'writes', thing.to, says && quoted(says));
  }
  const nth = new Map(lines.map((l, i) => [l.split(' ')[1], i])), sorted = [...new Set(links.sort((p, q) => nth.get(p[0]) - nth.get(q[0])).map(l => l[1]))];
  const said = [/^\s*---\n[\s\S]*?^title:\s*(.+?)\s*$/m, /^\s*accTitle:\s*(.+?)\s*$/m, /^\s*%%\s+(\p{Lu}[^{}]{3,70}?)\s*$/mu].map(r => (String(text).match(r) || [])[1]).find(Boolean), start = all.find(n => n.kind === 'trigger');
  const out = [`title: ${said ? clean(said) : start && start.name.includes(' ') ? start.name : 'From a flowchart'}`, '# read from a Mermaid flowchart', ...nodes.filter(n => n.kind === 'alone').map(n => `# left out, because no arrow leads there: ${n.name}`), '',
    ...[...people.values()].map(p => `${p.kind} ${p.id} ${quoted(p.name)}`), ...(people.size ? [''] : []), ...lines, '', ...led.filter(e => at.get(e.b).to && at.get(e.b).kind === 'step').map(e => `${at.get(e.a).to} runs ${at.get(e.b).to}`), ...sorted, ''].join('\n');
  return { text: out, names };
}

// ---- a map as a flowchart ----
// Who does a step, its time, the words and shares on the arrows and the stores go along. Everything else stays behind.
function toMermaid(g) {
  const SIGNS = { trigger: ['([', '])'], end: ['([', '])'], step: ['[', ']'], gate: ['{', '}'], store: ['[(', ')]'], knowledge: ['[(', ')]'] }, WAY = ['hand', 'event', 'rework', 'wait', 'runs', 'assigns', 'escalate'], BESIDE = ['reads', 'writes', 'calls', 'asks', 'checks'];
  const say = t => String(t).replace(/"/g, '#quot;').replace(/</g, '#lt;').replace(/>/g, '#gt;'), at = new Map(g.nodes.map(n => [n.id, n])), known = v => v && v !== 'unknown';
  const id = n => (/^(?:end|default|subgraph|graph|flowchart|style|class|click|call|href)$/i.test(n) ? `${n}_` : n), seen = new Set(g.nodes.filter(n => ['trigger', 'step', 'gate', 'end'].includes(n.kind)).map(n => n.id));
  for (const l of g.links) if (WAY.includes(l.type)) seen.add(l.from).add(l.to);
  const links = g.links.filter(l => WAY.includes(l.type) || (BESIDE.includes(l.type) && (seen.has(l.from) || seen.has(l.to)))).map(l => {
    const [from, to] = l.type === 'reads' ? [l.to, l.from] : [l.from, l.to], p = l.a.p ?? l.a.rework, says = [l.label, known(p) && (l.label ? `(${p})` : p)].filter(Boolean).join(' ');
    return { from, to, text: `  ${id(from)} ${l.type === 'runs' ? '-.->|runs|' : `${BESIDE.includes(l.type) ? '-.->' : '-->'}${says ? `|"${say(says)}"|` : ''}`} ${id(to)}` };
  });
  for (const l of links) seen.add(l.from).add(l.to);
  const boxes = g.nodes.filter(n => seen.has(n.id)).map(n => {
    const [a, b] = SIGNS[n.kind] || ['[[', ']]'], who = at.get(n.a.by), more = [who && `by ${who.name}`, known(n.a.ct) && n.a.ct].filter(Boolean).join(' · ');
    return `  ${id(n.id)}${a}"${say(n.name)}${more ? `<br/>${say(more)}` : ''}"${b}${(who || n).kind === 'agent' ? ':::ai' : ''}`;
  });
  return [...(g.title ? ['---', `title: ${JSON.stringify(g.title)}`, '---'] : []), 'flowchart TD', ...boxes, ...links.map(l => l.text), ...(boxes.some(b => b.endsWith(':::ai')) ? ['  classDef ai fill:#f1ecff,stroke:#7a5af8,color:#1f1147'] : []), ''].join('\n');
}

module.exports = { isFlowchart, fromMermaid, versions, convert, plain, toMermaid };
