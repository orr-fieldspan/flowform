// What people and AI models write when they mean something the tools read. The parser and the checks use it to say what to write
// instead, and to offer the repair ready-made.

// the word the tools read: other words for it
const KEY = {
  ct: 'time cycle cycletime cycle_time duration work worktime work_time effort takes', wait: 'delay waiting waittime wait_time lead leadtime lead_time lag pause sla', by: 'owner who actor assignee performer responsible agent', p: 'share percent pct prob probability chance rate rework_rate', cost: 'expense expenses spend budget token_cost', income: 'revenue price fee amount earns brings_in turnover sales billing charge',
  role: 'desc description note notes text about does label', tint: 'color colour', people: 'staff headcount persons workers crew', parallel: 'concurrent concurrency at_once', times: 'count repeat repeats each quantity', max: 'limit max_rounds max_iterations rounds retries', drill: 'child map detail inside submap subflow', source: 'src evidence ref from', limits: 'guardrail guardrails restriction restrictions permissions constraints policy', review: 'approval checkedby signoff verify', on: 'zone runs_in where location env environment', as: 'login account identity credentials',
  goal: 'objective purpose outcome mission', instructions: 'prompt system_prompt playbook skill skills skill_file sop instruction spec', how: 'method procedure questions checklist checks asks approach rubric criteria', tools: 'tool access can can_use uses capabilities abilities toolset mcp allowed_tools', runtime: 'harness platform framework engine tool_runner app host runs_on powered_by', model: 'llm llms model_id', holders: 'seats size', kind: 'type category', region: 'country residency jurisdiction location', data: 'data_class data_classes pii gdpr sensitivity classification holds contains',
};
const VALUE = {
  done: 'complete completed finished success successful closed ok', dropped: 'lost failed fail failure cancelled canceled abandoned rejected churned', aside: 'elsewhere handedoff handed_off external out', human: 'manual person people', rule: 'auto automatic automated deterministic', reasoning: 'ai llm', deterministic: 'rule rules scripted automatic automated',
  'as-is': 'asis as_is today current now existing', proposed: 'tobe to-be to_be future target new proposal', none: 'no manual false', partial: 'partly', experiment: 'pilot trial test', absent: 'missing planned gone', local: 'laptop onprem on-prem office', customer: 'client',
};
const KIND = {
  step: 'task action activity process job operation subprocess', gate: 'decision condition branch router choice switch question gateway', trigger: 'start event schedule cron begin input', end: 'stop finish finished terminal outcome output result final', person: 'human user employee', role: 'team seat staff department worker actor participant performer', agent: 'bot assistant subagent sub_agent ai copilot', model: 'llm', supervisor: 'guard guardrail monitor',
  system: 'tool app api service software integration platform runtime harness program', store: 'db database datastore table file memory data sheet bucket', knowledge: 'kb docs document documents wiki policy', external: 'vendor supplier client customer partner third_party', zone: 'lane swimlane env environment cluster subgraph group', queue: 'inbox backlog', item: 'object artifact',
};
const VERB = {
  '->': 'hands to then sends passes gives forwards next goes leads hands_to returns_to notifies delivers', calls: 'uses invokes', runs: 'delegates delegates_to spawns launches executes orchestrates triggers', assigns: 'allocates', asks: 'requests consults queries_human', escalates: 'raises escalates_to', reads: 'fetches gets queries loads retrieves looks_up searches', writes: 'saves stores updates records logs', back: 'returns rejects loops loops_back retries reworks sends_back', checks: 'reviews monitors supervises watches validates verifies', pays: 'charges', starts: 'begins kicks_off',
};
// keys that people write where this language has an arrow; `from` is one that comes from there
const POINTS = { '->': 'next then to goes_to leads_to on_done onward', from: 'after from depends_on depends previous prev follows needs requires', reads: 'reads read input inputs', writes: 'writes write saves output outputs', calls: 'uses calls use call', asks: 'asks ask' };
const pointer = k => Object.keys(POINTS).find(v => POINTS[v].split(' ').includes(String(k).toLowerCase()));
const HEAD = { title: 'name process workflow flow map', state: 'status phase', volume: 'frequency', unit: 'item case per', language: 'lang locale', baseline: 'before base', source: 'author from' };

// does this word say what something is: step, or another word for it?
const isKind = w => { const v = String(w).toLowerCase(); return Object.hasOwn(KIND, v) || ['pool', 'resource'].includes(v) || Object.values(KIND).some(l => l.split(' ').includes(v)); };

// Short names are a to z, digits and _, because every tool finds things by them. Somebody who maps in Spanish writes "step señal" all the
// same, on each line that has it. plainly(lines, kinds, verbs) reads the lines of a map and gives back what makes one line right:
// 'step senal "Pedir la señal" by: duena'. Only what a line declares under such a name is meant, so the text of a map stays as it is.
const LETTERS = Object.fromEntries('ßss æae œoe øo đd ðd þth łl ıi אa בb גg דd הh וv זz חch טt יy כk ךk לl מm םm נn ןn סs עa פp ףp צts ץts קk רr שsh תt'.split(' ').map(x => [x[0], x.slice(1)]));
const inPlain = s => { const t = [...s.normalize('NFD').replace(/\p{M}/gu, '')].map(c => LETTERS[c] || LETTERS[c.toLowerCase()] || c).join(''); return /^\w+$/.test(t) ? t : null; }; // null where nobody can say it, as in Greek or Chinese
function plainly(lines, kinds, verbs) {
  if (!lines.some(l => /[^\x00-\x7f]/.test(l.replace(/"[^"]*"/g, '')))) return l => l;
  const NAME = '([\\p{L}\\p{M}\\d_]+)(?=\\s|$)', THING = new RegExp(`^((?:${kinds.join('|')})\\s+)${NAME}`, 'u'), WAY = new RegExp(`^${NAME}(\\s+(?:${verbs.join('|')})\\s+)${NAME}`, 'u'), WHO = new RegExp(`((?:^|\\s)(?:by|on|as|via|runtime|model):\\s*)${NAME}`, 'gu');
  const own = lines.map(l => (l.match(THING) || [])[2]).filter(Boolean), taken = new Set(own.filter(n => /^\w+$/.test(n))), names = new Map();
  for (const n of own) { const t = !/^\w+$/.test(n) && !names.has(n) && inPlain(n); if (!t) continue; let as = t; for (let i = 2; taken.has(as); i++) as = t + i; taken.add(as); names.set(n, as); }
  const to = n => names.get(n) || (!/^\w+$/.test(n) && own.includes(inPlain(n)) ? inPlain(n) : n);
  return l => (/^\w+:\s/.test(l) ? l : l.replace(THING, (m, a, n) => a + to(n)).replace(WAY, (m, a, v, b) => to(a) + v + to(b)).split(/("[^"]*")/).map((t, i) => (i % 2 ? t : t.replace(WHO, (m, k, n) => k + to(n)))).join(''));
}

// In Hebrew a short form has a quote mark before its last letter: מע"מ, דו"ח. It is a part of the word, and never the end of a name
const gershayim = s => s.replace(/([\u05d0-\u05ea])"(?=[\u05d0-\u05ea])/g, '$1\u05f4');
// A line that lacks a quote mark, such as step file "File it by: dana, with the mark where it belongs; null when nobody can tell. What stands
// in quotes ends before the next key, before a comment or with the line
function paired(raw, keys, fine) {
  const odd = t => (t.match(/"/g) || []).length % 2 === 1; if (!odd(raw)) return null;
  const ends = [...raw.matchAll(new RegExp(`\\s+(?:(?:${keys.join('|')}):\\s|#\\s)|\\s*$`, 'g'))].map(m => m.index).filter(i => odd(raw.slice(0, i))), start = raw.match(/^\s*\w+\s+(?:->|\w+)\s+(?:\w+\s+(?=\S+"))?(?=[^"\s])/);
  return [...ends, ...(start ? [start[0].length] : [])].map(i => `${raw.slice(0, i)}"${raw.slice(i)}`).find(fine) || null;
}

// how many slips turn one word into the other: a letter too many, one missing, a wrong one, or two that changed places
function far(a, b) {
  let before = [], row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row; row = next;
  }
  return row[b.length];
}
// the word in `list` that was probably meant: another word for it, or a slip of the keyboard
function near(word, list, other = {}) {
  const v = String(word).toLowerCase(), w = v.replace(/[\s-]+/g, '_');
  const also = list.find(k => k.toLowerCase() === v || k.toLowerCase() === w) || list.find(k => (Object.hasOwn(other, k) ? other[k] : '').split(' ').some(x => x === v || x === w)); if (also) return also;
  const [d, best] = list.map(x => [far(v, x.toLowerCase()), x]).sort((a, b) => a[0] - b[0])[0] || [9]; return d <= Math.max(1, Math.floor(v.length / 3)) && best.length > 2 ? best : null;
}
const list = (l, and = 'or') => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${and} ${l[l.length - 1]}`);

// ---- names ----
// "Claude Code", "Gemini sub-agent" and "Our helper bot" do not say what somebody does. PROGRAM runs agents, AUTOMATION runs rules.
const PROGRAM = 'claude code|claude cowork|claude desktop|claude agent(?: sdk)?|cowork|codex(?: cli)?|gemini cli|antigravity|agy|cursor|(?:github |microsoft )?copilot|windsurf|devin|chat ?gpt|perplexity|lang ?graph|lang ?chain|crew ?ai|auto ?gen', AUTOMATION = 'n8n|zapier|make(?:\\.com)?|power automate';
const MODEL = '(?:claude|gemini|gemma|gpt|o\\d|open ?ai|anthropic|google|llama|mistral|grok|deep ?seek|qwen|kimi|glm|opus|sonnet|haiku|fable)(?:[\\s-]*(?:v?\\d[\\w.]*|opus|sonnet|haiku|fable|pro|flash|lite|mini|nano|max|ultra|turbo|preview|thinking|codex)\\b)*';
const EMPTY = new Set('the a an our my your this that ai llm genai agent agents agentic bot bots chatbot assistant assistants helper helpers sub subagent subagents main first second third other another new smart digital virtual worker model cli tool instance copy no number and of for'.split(' '));
// null when a name says what somebody does; otherwise what it names instead: { program: 'Claude Code', model: 'Sonnet' }
function product(name) {
  let rest = ` ${String(name).replace(/[()[\]{},:|/]+/g, ' ').replace(/\s+/g, ' ').trim()} `; const out = {};
  const take = (key, words) => { const m = rest.match(new RegExp(`(?<=\\s)(?:${words})(?=\\s)`, 'i')); if (m) { out[key] ??= m[0].trim(); rest = rest.replace(m[0], ' '); } };
  take('program', PROGRAM); if (!out.program) take('automation', AUTOMATION); take('model', MODEL); take('model', MODEL);
  return rest.toLowerCase().split(/[\s_-]+/).some(w => w && !EMPTY.has(w) && !/^v?\d[\d.]*$/.test(w)) ? null : out;
}
// the first word of a step that looks over somebody's work
const CHECKING = /^(check|re-?check|double-?check|review|verify|validate|proof-?read|inspect|judge|score|grade|audit|approve|test)\b/i;

// ---- numbers in words ----
// What people type for a time or a share, the way the language writes it; null when it is neither, '' when there is nothing.
const UNITS = [['w', /^(w|wks?|weeks?|שבוע|שבועות)$/], ['d', /^(d|days?|יום|ימים)$/], ['h', /^(h|hrs?|hours?|שעה|שעות)$/], ['m', /^(m|mins?|minutes?|דק|דקה|דקות)$/], ['s', /^(s|secs?|seconds?|שניה|שנייה|שניות)$/]];
function duration(v) {
  let s = String(v).toLowerCase().replace(/[?'\u05f3]/g, '').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)\s*½/g, '$1.5').replace(/½/g, '0.5').replace(/\b(\d+)\s*\/\s*(\d+)/g, (_, a, b) => +(a / b).toFixed(3))
    .replace(/\bhalf an?\b|\bhalf\b|חצי/g, '0.5').replace(/\b(an?|one)\s+(?=[a-z])/g, '1 ').replace(/\band\b|,/g, ' ').trim();
  if (!s) return '';
  const out = []; let last = '';
  for (let m; s; s = s.slice(m[0].length)) {
    m = s.match(/^(\d+(?:\.\d+)?)\s*([a-z\u05d0-\u05ea]*)\.?\s*/); if (!m) return null;
    const u = m[2] ? (UNITS.find(([, r]) => r.test(m[2])) || [])[0] : last === 'h' ? 'm' : last ? null : 'm'; if (!u) return null;
    let n = +m[1], w = u; if (w === 'w') { n *= 7; w = 'd'; } if (w === 'd' && n % 1) { n *= 24; w = 'h'; } if (w === 'h' && n < 1) { n *= 60; w = 'm'; }
    if (n) out.push(+n.toFixed(2) + w); last = u;
  }
  return out.join(' ');
}
function portion(v) {
  const s = String(v).toLowerCase().replace(/\?/g, '').replace(',', '.').trim(), m = s.match(/^~?(\d+(?:\.\d+)?)\s*(%?)$/), k = s.match(/^(\d+)\s*(?:in|of|out of|\/)\s*(\d+)$/);
  if (!s) return ''; if (/^(unknown|not known|\?)$/.test(s)) return 'unknown'; if (k && +k[2]) return +(k[1] / k[2] * 100).toFixed(1) + '%';
  return m && +m[1] <= 100 ? +m[1] + '%' : null;
}
// The same with the words around it: "about half an hour" is ~30m, "70% of cases" 70%, "n/a" unknown.
function told(v, read) {
  const t = String(v).trim(), m = t.match(/^(?:about|around|approximately|approx\.?|roughly|circa|ca\.?|some)\s+(.*)$/i); if (/^(?:n\/?a|tbd|tba|not known|not sure|no idea|unclear|\?+)$/i.test(t)) return 'unknown';
  const to = read((m ? m[1] : t).replace(/(%)\s+of\s.*$/, '$1').replace(/\s+(?:each|per)\s.*$/, '')); return to && to !== 'unknown' && m ? '~' + to : to;
}

// Lines that other drawing languages need and this one does not.
const NEEDLESS = /^(graph|flowchart|digraph|sequencediagram|statediagram\S*|bpmn|@startuml|@enduml|rankdir|direction|classdef|class|style|linkstyle|click)\b|^(end|\{|\}|---+|===+)\s*;?$|^(node|edge)\s*\[/i;
// "web browser", "mail" -> "web browser, mail": one text for a list, as the key wants it. The points of how: end in a question mark or
// have a semicolon between them.
function joined(key, l) {
  const parts = (l.match(/"[^"]*"|'[^']*'|(?:[^"',;()]|\([^()]*\)|(?<=\w)'(?=\w))+/g) || []).map(x => x.trim().replace(/^(["'])(.*)\1$/, '$2').trim()).filter(Boolean);
  return `"${(key === 'how' ? parts.map((x, i) => x + (i === parts.length - 1 ? '' : /[?\u061f\uff1f]$/.test(x) ? ' ' : '; ')).join('') : parts.join(', ')).replace(/"/g, "'")}"`;
}

// A line written in the way of Mermaid, Graphviz or plain English, as this language would say it; null when nobody can tell. Several
// arrows on one line come back as several lines. `reads` says whether the tools can read a line, `find` gives the short name of
// something by its full name, `kind` says what a short name is, and `untitled` that the map has no title yet.
function repair(line, { kinds, verbs, keys, reads, find = () => null, kind: is = () => null, untitled }) {
  const all = [...kinds, 'zone'], id = s => s.replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, ''), bare = s => s.trim().replace(/^"(.*)"$/, '$1'), quoted = s => `"${s.replace(/"/g, "'").trim()}"`, KV = '[A-Za-z][\\w.-]*:';
  const who = s => { const t = bare(s).replace(/[,;:]$/, '').trim(); return /^\w+$/.test(t) ? t : find(t) || id(t).toLowerCase(); };
  const known = k => keys.includes(k) || near(k, keys, KEY);
  // the same change to everything that stands outside the quotes
  const outside = (t, f) => t.split(/("[^"]*")/).map((x, i) => (i % 2 ? x : f(x))).join('');
  verbs = verbs.filter(v => v !== 'hands'); // still read, but -> is the way to write it
  let s = line.replace(/[“”„«»]/g, '"').replace(/(^|\s)'([^'"]*)'(?=[\s,;]|$)/g, '$1"$2"').replace(/^(?:[-*•]|\d+[.)])\s+(?!>)/, '').replace(/\s*[;,]+$/, '').trim(), m;
  // the words of an arrow in the way of Graphviz: [label="yes", p=70%]
  s = s.replace(/\[\s*(?:x?label|text)\s*[=:]\s*(?:"([^"]*)"|([^\],]*))\s*[,;]?([^[\]]*)\]$/, (t, a, b, more) => `${quoted(a ?? b)} ${more}`.trim());
  // a list in square brackets or in several quotes: tools: ["web browser", "mail"]
  s = s.replace(new RegExp(`(?<=[\\s{(,])(${KV})\\s*\\[([^[\\]]*)\\]`, 'g'), (t, k, l) => `${k} ${joined(near(k.slice(0, -1), keys, KEY), l)}`);
  s = s.replace(new RegExp(`(?<=\\s)(${KV}\\s*)("[^"]*"(?:\\s+"[^"]*")+)`, 'g'), (t, k, l) => k + l.replace(/"\s+"/g, '", "')); // how: "Which day?" "How many?"
  s = s.replace(new RegExp(`(?<=\\s)(${KV})\\s*((?:"[^"]*"|[^",;:]+?)(?:\\s*[,;]\\s*(?:"[^"]*"|[^",;:]+?))+)(?=\\s+${KV}|$)`, 'g'), (t, k, l) => (l.includes('"') ? `${k} ${joined(near(k.slice(0, -1), keys, KEY), l)}` : t));
  // key=value, (key: value) and commas between keys
  s = s.replace(/\s[[({]\s*((?!label)[A-Za-z_]+\s*[:=][^[\](){}]*)[\])}]\s*$/, ' $1').replace(/([\s,])([A-Za-z_]+)\s*=\s*(?=["\w])/g, (t, c, k) => (known(k) ? `${c}${k}: ` : t)).replace(new RegExp(`[,;]\\s+(?=${KV})`, 'g'), ' ');
  // step(look) "Look it up", step look = "Look it up", look: step "Look it up", and keys with bars between them
  s = outside(s, t => t.replace(new RegExp(`\\s*\\|\\s*(?=${KV})`, 'g'), ' ')).replace(/^(\w+)\(([\w-]+)\)\s*(?=")/, (t, k, n) => (isKind(k) ? `${k} ${n} ` : t)).replace(/^(\w+\s+[\w-]+)\s*=\s*(?=")/, '$1 ').replace(/^([\w-]+)\s*:\s*(\w+)\s+(?=")/, (t, n, k) => (isKind(k) && (!isKind(n) || (all.includes(k) && !all.includes(n))) ? `${k} ${n} ` : t));
  // the name as a key: step look { name: "Look it up", by: dana }
  if ((m = s.match(/^(\w+)\s+([\w-]+)\s*[:=]?\s+([^"].*)$/)) && isKind(m[1])) { const n = m[3].match(new RegExp(`(?:^|\\s)(?:name|label|title|text):\\s*("[^"]*"|.*?(?=\\s+${KV}|$))`)); if (n) s = `${m[1]} ${m[2]} ${quoted(bare(n[1]))} ${m[3].replace(n[0], '').trim()}`.trim(); }
  // quotes inside the quotes of a name
  if ((m = s.match(new RegExp(`^(\\w+\\s+[\\w-]+\\s+)"(.+?)"(?=\\s+${KV}|$)(.*)$`))) && m[2].includes('"') && isKind(m[1].split(/\s/)[0]) && !new RegExp(`\\s${KV}`).test(m[2]) && m[2].split('"').length % 2) s = `${m[1]}${quoted(m[2])}${m[3]}`;
  // a number without its colon: ct 5m
  s = outside(s, t => t.replace(/\s(ct|wait|p|rework|max|times|parallel|people|batch|cost|income)\s+(?=[~$€£₪]?\d)/g, ' $1: '));
  const tries = [s], END = `(?=\\s+${KV}|$)`;
  // the words after an arrow: put free words in quotes
  const label = rest => { const t = rest.trim().replace(/^[,;:]\s*/, ''); if (!t || t.startsWith('"') || new RegExp(`^${KV}`).test(t)) return t; const free = t.match(new RegExp(`^(.*?)${END}`))[1]; return `${quoted(free.replace(/^\[(.*)\]$|^\((.*)\)$/, '$1$2').replace(/[\s,;:]+$/, ''))}${t.slice(free.length)}`; };
  // ---- arrows ----
  // the verb that was meant; what uses a store reads it
  const meant = (w, to) => { const verb = near(w, verbs, VERB) || '->'; return verb === 'calls' && verb !== w && ['store', 'knowledge'].includes(is(to)) ? 'reads' : verb; };
  const ARROW = '(?:--+>+|==+>|=>|->>?|[→⇒➜]|[—–]>|~>|-\\.->)', THING = '("[^"]+"|[\\w-]+(?: [\\w-]+){0,4}?)', isVerb = w => verbs.includes(w) || Object.entries(VERB).some(([, l]) => l.split(' ').includes(w.toLowerCase()));
  // a share without its key: ok -> pay "yes" 70%
  if (new RegExp(`${ARROW}|\\sback\\s`).test(s) && !/(?:^|\s)p:/.test(s)) s = outside(s, t => t.replace(/(?<=\s)(?<!:\s*)\(?(~?\d+(?:\.\d+)?)\s*%\)?(?=\s|$)/, 'p: $1%')); if (s !== tries[0]) tries.push(s);
  if ((m = s.match(new RegExp(`^${THING}\\s*(?:--+\\s*"?([^">|]+?)"?\\s*--+>|${ARROW})\\s*(?:\\|\\s*"?([^|"]+)"?\\s*\\|\\s*)?("[^"]+"|[\\w-]+)\\s*(.*)$`)))) {
    const rest = m[5].trim(), says = m[2] || m[3] || '';
    if (!new RegExp(ARROW).test(rest)) tries.push([who(m[1]), '->', who(m[4]), says && quoted(says), label(rest)].filter(Boolean).join(' '));
    // two words without quotes in front of the arrow's label: "a -> Script checker"
    const long = rest && !/["\[]/.test(rest) && `${m[4]} ${rest.match(new RegExp(`^(.*?)${END}`))[1]}`; if (long && find(long)) tries.unshift(`${who(m[1])} -> ${find(long)} ${rest.slice(long.length - m[4].length - 1).trim()}`.trim());
  }
  // full names in place of short ones, with or without quotes: Look it up -> Refund it? "yes", or: Checker reads Order list
  const isArrow = w => new RegExp(`^${ARROW}$`).test(w);
  const first = t => { const w = t.match(/"[^"]*"|[^\s"]+/g) || [], end = w.findIndex(isArrow); for (let i = Math.min(end < 0 ? w.length : end, 12); i > 0; i--) { const x = bare(w.slice(0, i).join(' ')).replace(/[,;:]$/, ''), k = is(x) ? x : find(x); if (k) return { id: k, rest: w.slice(i).join(' ') }; } return null; };
  const words = s.match(/"[^"]*"|[^\s"]+/g) || [], joint = words.findIndex((w, i) => i && (isArrow(w) || isVerb(w)) && (first(words.slice(0, i).join(' ')) || { rest: 1 }).rest === '' && first(words.slice(i + 1).join(' ')));
  if (joint > 0) { const to = first(words.slice(joint + 1).join(' ')), verb = meant(words[joint], to.id); if (!new RegExp(ARROW).test(to.rest)) tries.unshift(`${first(words.slice(0, joint).join(' ')).id} ${verb} ${to.id} ${label(to.rest)}`.trim()); }
  // an arrow to several, or from several: read -> answer, file
  if ((m = s.match(new RegExp(`^([\\w-]+(?:\\s*(?:,|&|\\band\\b)\\s*[\\w-]+)*)\\s*${ARROW}\\s*([\\w-]+(?:\\s*(?:,|&|\\band\\b)\\s*[\\w-]+)*)(?=\\s|$|:)(.*)$`)))) {
    const [from, to] = [m[1], m[2]].map(l => l.split(/\s*(?:,|&|\band\b)\s*/)); if (from.length * to.length > 1 && [...from, ...to].every(x => is(x))) tries.unshift(from.flatMap(a => to.map(b => `${a} -> ${b} ${label(m[3])}`.trim())).join('\n'));
  }
  // read -the text-> answer
  if ((m = s.match(/^(\w+)\s+-\s*([^->|"]+?)\s*->\s*(\w+)\s*(.*)$/)) && is(m[1])) tries.unshift(`${m[1]} -> ${m[3]} ${quoted(m[2])} ${m[4]}`.trim());
  // yes: ok -> pay
  if ((m = s.match(new RegExp(`^([\\w ]+):\\s*(\\w+)\\s*${ARROW}\\s*(\\w+)\\s*([^"]*)$`))) && is(m[2]) === 'gate') tries.unshift(`${m[2]} -> ${m[3]} ${quoted(m[1])} ${m[4]}`.trim());
  // the answer of a gate in front of the arrow: ok yes -> pay, ok.yes -> pay, ok(yes) -> pay
  if ((m = s.match(new RegExp(`^(\\w+)(?:\\s*[.:|([]\\s*|\\s+)"?([^">|()[\\]]+?)"?\\s*[|)\\]]?\\s*${ARROW}\\s*(\\w+)\\s*(.*)$`))) && is(m[1]) === 'gate' && !/"/.test(m[4])) tries.unshift(`${m[1]} -> ${m[3]} ${quoted(m[2])} ${m[4]}`.trim());
  // several arrows on one line, each with its own words: a -> b "x" -> c
  if ((s.match(new RegExp(ARROW, 'g')) || []).length > 1) {
    const bits = s.split(new RegExp(`\\s*(${ARROW}(?:\\s*\\|[^|]*\\|)?)\\s*`)), at = bits.filter((_, i) => !(i % 2)).map(b => { const f = first(b); return f ? [b, f.id, f.rest] : b.match(new RegExp(`^("[^"]+"|[\\w-]+)(?:\\s*:)?\\s*(.*)$`)); }), says = bits.filter((_, i) => i % 2).map(b => (b.match(/\|\s*"?([^|"]*)"?\s*\|/) || [])[1]);
    if (at.every(Boolean)) tries.push(at.slice(1).map((b, i) => [who(at[i][1]), '->', who(b[1]), says[i] ? quoted(says[i]) : '', label(b[2])].filter(Boolean).join(' ')).join('\n'));
  }
  // an arrow that points back: what is read, or where the work comes from
  if ((m = s.match(new RegExp(`^${THING}\\s*(?:<--*|<=|←)\\s*("[^"]+"|[\\w-]+)\\s*(.*)$`)))) { const [a, b] = [who(m[1]), who(m[2])]; tries.push((['store', 'knowledge'].includes(is(b)) ? `${a} reads ${b} ${label(m[3])}` : `${b} -> ${a} ${label(m[3])}`).trim()); }
  // "sam hands the form to lee"
  if ((m = s.match(new RegExp(`^("[^"]+"|[\\w-]+)\\s+([\\w-]+)\\s+(?:the\\s+|a\\s+)?([^":]+?)\\s+(?:on\\s+)?to\\s+("[^"]+"|[\\w-]+)((?:\\s+${KV}.*)?)$`))) && near(m[2], verbs, VERB) === '->') tries.push(`${who(m[1])} -> ${who(m[4])} ${quoted(m[3])}${m[5]}`);
  // ---- the lines on top ----
  if ((m = s.match(/^(title|state|unit|volume|language|source|baseline)\s+([^:=\s].*)$/i)) && !isVerb(m[2].split(/\s/)[0]) && !new RegExp(`^${ARROW}`).test(m[2])) tries.unshift(`${m[1].toLowerCase()}: ${bare(m[2])}`);
  if (untitled && (m = s.match(/^(?:process|workflow|flow|map|name|diagram)\s+(?:\w+\s+)?"([^"]+)"\s*\{?$/i))) tries.unshift(`title: ${m[1]}`);
  // ---- things ----
  // words that are a fact of their own: "dana" by: dana, "5 min" ct: 5m, "wait 2 hours" wait: 2h, "Claude Code" runtime: "Claude Code"
  const fact = (kind, t) => {
    const lies = t.match(/^(?:waits?|waiting|delay):?\s+(?:(?:for|of)\s+)?(.+)$|^(.+?)\s+(?:wait|waiting|delay)$/i), by = first(t.replace(/^by\s+/i, '')), p = ['agent', 'supervisor'].includes(kind) && product(t);
    if (lies) { const d = told(lies[1] || lies[2], duration); return d ? `wait: ${d}` : null; }
    if (p && (p.program || p.model)) return [p.program && `runtime: ${quoted(p.program)}`, p.model && `model: ${quoted(p.model)}`].filter(Boolean).join(' ');
    if (!['step', 'gate'].includes(kind)) return null;
    if (by && !by.rest) return `by: ${by.id}`; const d = told(t.replace(/^(?:takes|for)\s+/i, ''), duration); return d && d !== 'unknown' ? `ct: ${d}` : null;
  };
  // person dana: Dana
  if ((m = s.match(new RegExp(`^(\\w+)\\s+([\\w-]+):\\s+(?!${KV})([^":=]+?)((?:\\s+${KV}.*)?)$`))) && near(m[1], all, KIND) && !keys.includes(m[2])) s = `${m[1]} ${m[2]} ${quoted(m[3])}${m[4]}`;
  if ((m = s.match(/^([\w-]+)\s+(?:([\w-]+):?\s+)?"([^"]+)"\s*(.*)$/)) || (m = s.match(new RegExp(`^([\\w-]+)\\s+([\\w-]+)(?:\\s+(?!${KV})([^"=:]+?))?((?:\\s+${KV}.*)|)$`)))) {
    const kind = near(m[1], all, KIND), name = m[3] || (m[2] || '').replace(/[_-]+/g, ' ').replace(/^./, c => c.toUpperCase());
    // who does it, where and how long, without the keys: "Decide" by dana, 5m
    const more = kind !== 'step' ? m[4] : m[4].replace(/\(([^()]*)\)/, (t, l) => { const all = l.split(/\s*,\s*/).map(x => fact(kind, x)); return all.every(Boolean) ? all.join(' ') : t; }).replace(/^@(?=\w)/, 'by: ').replace(/^\W*by\s+(?=\w)/, 'by: ').replace(/(^|\s)on\s+(?=\w)/, '$1on: ').replace(/(?<!:\s*)(?<=^|[\s,(])\(?(?:takes\s+|for\s+)?(\d+(?:\.\d+)?)\s*(m|h|d|min|mins|minutes?|hrs?|hours?|days?)\)?(?=[\s,)]|$)/, (t, n, u) => (/(^|\s)ct:/.test(m[4]) ? t : `ct: ${n}${u[0]}`)).replace(new RegExp(`\\s*,\\s*(?=${KV})`, 'g'), ' ');
    // "Dana" (owner), "Dana", the owner, or "Checker": looks at the order. A performer, a time, a program or a model finds its key; any
    // other words are what somebody is
    const words = m[4].match(new RegExp(`^(?:\\(([^()]+)\\)|[,:–—-]\\s*([^":]+?))((?:\\s+${KV}.*)?)$`)), extra = words && (words[1] || words[2]).trim(), parts = extra ? extra.split(/\s*,\s*/).map(x => fact(kind, x)) : [], head = [kind, id(m[2] || name.toLowerCase()) || 'x', quoted(name)];
    if (parts.length && parts.every(Boolean)) tries.push([...head, ...parts, words[3].trim()].join(' ').trim());
    else if (kind && extra && kind !== 'zone' && !isVerb(m[2] || '') && !/\brole:/.test(words[3])) tries.push([...head, `role: ${quoted(extra)}`, words[3].trim()].join(' ').trim());
    if (kind && name && !isVerb(m[2] || '')) tries.push(...new Set([more, m[4]].map(x => [kind, id(m[2] || name.toLowerCase()) || 'x', quoted(name), x.trim()].filter(Boolean).join(' '))));
  }
  // "Translator": agent, limits: x
  if ((m = s.match(new RegExp(`^"([^"]+)"\\s*[:(-]?\\s*([\\w-]+)\\)?\\s*(.*)$`))) && near(m[2], all, KIND) && !isVerb(m[2])) tries.push([near(m[2], all, KIND), id(m[1]).toLowerCase() || 'x', quoted(m[1]), m[3]].filter(Boolean).join(' '));
  // a verb between two things
  const fill = '(?:(?:to|the|a|an|by|from|with|into|for)\\s+)*';
  if ((m = s.match(new RegExp(`^("[^"]+"|[\\w-]+)\\s+([\\w-]+|->)\\s+${fill}("[^"]+"|[\\w-]+)\\s*(.*)$`))) && !all.includes(m[1].toLowerCase()) && !new RegExp(ARROW).test(m[4]) && near(m[2], verbs, VERB)) tries.push([who(m[1]), meant(m[2], who(m[3])), who(m[3]), label(m[4])].filter(Boolean).join(' '));
  if ((m = s.match(/^(?:process\s+|flow\s+|map\s+)?([A-Za-z_ ]+?)\s*[:=]\s*(.+)$/))) { const h = near(m[1], Object.keys(HEAD), HEAD); if (h && (h !== 'title' || untitled || m[1].toLowerCase() === 'title')) tries.push(`${h}: ${m[2]}`); }
  // step: Look it up by: dana, or agent: Checker (Claude Code)
  if ((m = s.match(new RegExp(`^([\\w-]+)\\s*:\\s+(?!${KV})(.+?)(\\s+\\([^()]+\\))?((?:\\s+${KV}.*)?)$`))) && isKind(m[1]) && !/^(?:input|output|result)$/i.test(m[1])) {
    const one = `${near(m[1], all, KIND)} ${id(bare(m[2]).toLowerCase()) || 'x'} ${quoted(bare(m[2]))}${m[3] || ''}${m[4]}`; tries.push(m[3] ? repair(one, { kinds, verbs, keys, reads, find, kind: is, untitled }) || '' : one);
  }
  return tries.find(t => t && t !== line && t.split('\n').every(reads)) || null;
}
// What somebody can use, for whoever reads it: ["web browser", "Past issues (read only)", "Sources (reads)"], ["nothing"] or ["nobody knows yet"]
const using = u => (!u ? [] : u.all.length ? u.all.map(t => { const more = [t.note, ...(t.how || []).filter(h => h !== 'uses')].filter(Boolean).join(', '); return t.name + (more ? ` (${more})` : ''); }).concat(u.said === 'unknown' ? ['nobody knows yet what else'] : []) : [u.said === 'none' ? 'nothing' : 'nobody knows yet']);
module.exports = { using, plainly, gershayim, paired, KEY, VALUE, KIND, VERB, HEAD, NEEDLESS, CHECKING, isKind, pointer, far, near, list, product, duration, portion, told, joined, repair };
