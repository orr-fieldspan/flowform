// What people and AI models write when they mean something the tools read. The parser and the checks use it to say what to write
// instead, and to offer the repair ready-made.

// the word the tools read: other words for it
const KEY = {
  ct: 'time cycle cycletime cycle_time duration work worktime work_time effort takes', wait: 'delay waiting waittime wait_time lead leadtime lead_time lag pause sla', by: 'owner who actor assignee performer responsible agent', p: 'share percent pct prob probability chance rate rework_rate', cost: 'expense expenses spend budget token_cost', income: 'revenue price fee amount earns brings_in turnover sales billing charge',
  role: 'desc description note notes text about does label', tint: 'color colour', people: 'staff headcount persons workers crew', parallel: 'concurrent concurrency at_once', times: 'count repeat repeats each quantity', max: 'limit max_rounds max_iterations rounds retries', drill: 'child map detail inside submap subflow', source: 'src evidence ref from', limits: 'guardrail guardrails restriction restrictions permissions constraints policy', review: 'approval checkedby signoff verify', on: 'zone runs_in where location env environment', as: 'login account identity credentials',
  goal: 'objective purpose outcome mission', instructions: 'prompt system_prompt playbook skill skills skill_file sop instruction spec', how: 'method procedure questions checklist asks approach rubric criteria', tools: 'tool access can can_use uses capabilities abilities toolset mcp allowed_tools', runtime: 'harness platform framework engine tool_runner app host runs_on powered_by', model: 'llm llms model_id', holders: 'seats size', kind: 'type category', region: 'country residency jurisdiction location', data: 'data_class data_classes pii gdpr sensitivity classification holds contains',
};
const VALUE = {
  done: 'complete completed finished success successful closed ok', dropped: 'lost failed fail failure cancelled canceled abandoned rejected churned', aside: 'elsewhere handedoff handed_off external out', human: 'manual person people', rule: 'auto automatic automated deterministic', reasoning: 'ai llm', deterministic: 'rule rules scripted automatic automated',
  'as-is': 'asis as_is today current now existing', proposed: 'tobe to-be to_be future target new proposal', none: 'no manual false', partial: 'partly', experiment: 'pilot trial test', absent: 'missing planned gone', local: 'laptop onprem on-prem office', customer: 'client',
};
const KIND = {
  step: 'task action activity process job operation subprocess', gate: 'decision condition branch router choice switch question gateway', trigger: 'start event schedule cron begin input', end: 'stop finish finished terminal outcome output result final', person: 'human user employee', role: 'team seat staff department worker', agent: 'bot assistant subagent sub_agent ai copilot', model: 'llm', supervisor: 'guard guardrail monitor',
  system: 'tool app api service software integration platform runtime harness program', store: 'db database datastore table file memory data sheet bucket', knowledge: 'kb docs document documents wiki policy', external: 'vendor supplier client customer partner third_party', zone: 'lane swimlane env environment cluster subgraph group', queue: 'inbox backlog', item: 'object artifact',
};
const VERB = {
  '->': 'hands to then sends passes gives forwards next goes leads hands_to returns_to notifies delivers', calls: 'uses invokes', runs: 'delegates delegates_to spawns launches executes orchestrates triggers', assigns: 'allocates', asks: 'requests consults queries_human', escalates: 'raises escalates_to', reads: 'fetches gets queries loads retrieves looks_up searches', writes: 'saves stores updates records logs', back: 'returns rejects loops loops_back retries reworks sends_back', checks: 'reviews monitors supervises watches validates verifies', pays: 'charges', starts: 'begins kicks_off',
};
const HEAD = { title: 'name process workflow flow map', state: 'status phase', volume: 'frequency', unit: 'item case per', baseline: 'before base', source: 'author from' };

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

// Lines that other drawing languages need and this one does not.
const NEEDLESS = /^(graph|flowchart|digraph|sequencediagram|statediagram\S*|bpmn|@startuml|@enduml|rankdir|direction|classdef|class|style|linkstyle|click)\b|^(end|\{|\}|---+|===+)\s*;?$|^(node|edge)\s*\[/i;
// A line written in the way of Mermaid, Graphviz or plain English, as this language would say it; null when nobody can tell.
// `reads` says whether the tools can read a line, `find` gives the short name of something by its full name.
function repair(line, { kinds, verbs, keys, reads, find = () => null }) {
  const all = [...kinds, 'zone'], id = s => s.replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, ''), quoted = s => `"${s.replace(/"/g, "'").trim()}"`, KV = '[A-Za-z][\\w.-]*:';
  const who = s => { const t = s.trim().replace(/^"(.*)"$/, '$1').replace(/[,;:]$/, '').trim(); return /^\w+$/.test(t) ? t : find(t) || id(t).toLowerCase(); };
  const known = k => keys.includes(k) || near(k, keys, KEY);
  verbs = verbs.filter(v => v !== 'hands'); // still read, but -> is the way to write it
  let s = line.replace(/[“”„«»]/g, '"').replace(/(^|\s)'([^'"]*)'(?=[\s,;]|$)/g, '$1"$2"').replace(/^(?:[-*•]|\d+[.)])\s+(?!>)/, '').replace(/\s*[;,]+$/, '').trim(), m;
  // key=value, (key: value) and commas between keys
  s = s.replace(/\s[[({]\s*((?!label)[A-Za-z_]+\s*[:=][^[\](){}]*)[\])}]\s*$/, ' $1').replace(/([\s,])([A-Za-z_]+)\s*=\s*(?=["\w])/g, (t, c, k) => (known(k) ? `${c}${k}: ` : t)).replace(new RegExp(`[,;]\\s+(?=${KV})`, 'g'), ' ');
  // a number without its colon: ct 5m
  s = s.replace(/\s(ct|wait|p|rework|max|times|parallel|people|batch|cost|income)\s+(?=[~$€£₪]?\d)/g, ' $1: ');
  const tries = [s], END = `(?=\\s+${KV}|$)`;
  // the words after an arrow: put free words in quotes
  const label = rest => { const t = rest.trim().replace(/^[,;:]\s*/, ''); if (!t || t.startsWith('"') || new RegExp(`^${KV}`).test(t)) return t; const free = t.match(new RegExp(`^(.*?)${END}`))[1]; return `${quoted(free)}${t.slice(free.length)}`; };
  // ---- arrows ----
  const ARROW = '(?:--+>+|==+>|=>|->>?|[→⇒➜]|[—–]>|~>|-\\.->)', THING = '("[^"]+"|[\\w-]+(?: [\\w-]+){0,4}?)';
  if ((m = s.match(new RegExp(`^${THING}\\s*(?:--+\\s*"?([^">|]+?)"?\\s*--+>|${ARROW})\\s*(?:\\|\\s*"?([^|"]+)"?\\s*\\|\\s*)?("[^"]+"|[\\w-]+)\\s*(.*)$`)))) {
    let rest = m[5].trim(), says = m[2] || m[3] || ''; const q = rest.match(/^\[.*?label\s*=\s*"?([^"\],]*)"?[^\]]*\]$/);
    if (q) { says = q[1]; rest = ''; }
    if (!new RegExp(ARROW).test(rest)) tries.push([who(m[1]), '->', who(m[4]), says && quoted(says), label(rest)].filter(Boolean).join(' '));
    // two words without quotes in front of the arrow's label: "a -> Script checker"
    const long = rest && !/["\[]/.test(rest) && `${m[4]} ${rest.match(new RegExp(`^(.*?)${END}`))[1]}`; if (long && find(long)) tries.unshift(`${who(m[1])} -> ${find(long)} ${rest.slice(long.length - m[4].length - 1).trim()}`.trim());
  }
  // "sam hands the form to lee"
  if ((m = s.match(new RegExp(`^("[^"]+"|[\\w-]+)\\s+([\\w-]+)\\s+(?:the\\s+|a\\s+)?([^":]+?)\\s+(?:on\\s+)?to\\s+("[^"]+"|[\\w-]+)((?:\\s+${KV}.*)?)$`))) && near(m[2], verbs, VERB) === '->') tries.push(`${who(m[1])} -> ${who(m[4])} ${quoted(m[3])}${m[5]}`);
  // ---- things ----
  const isVerb = w => verbs.includes(w) || Object.entries(VERB).some(([, l]) => l.split(' ').includes(w.toLowerCase()));
  if ((m = s.match(/^([\w-]+)\s+(?:([\w-]+):?\s+)?"([^"]+)"\s*(.*)$/)) || (m = s.match(new RegExp(`^([\\w-]+)\\s+([\\w-]+)(?:\\s+(?!${KV})([^"=:]+?))?((?:\\s+${KV}.*)|)$`)))) {
    const kind = near(m[1], all, KIND), name = m[3] || (m[2] || '').replace(/[_-]+/g, ' ').replace(/^./, c => c.toUpperCase());
    if (kind && name && !isVerb(m[2] || '')) tries.push([kind, id(m[2] || name.toLowerCase()) || 'x', quoted(name), m[4].trim()].filter(Boolean).join(' '));
  }
  // "Translator": agent, limits: x
  if ((m = s.match(new RegExp(`^"([^"]+)"\\s*[:(-]?\\s*([\\w-]+)\\)?\\s*(.*)$`))) && near(m[2], all, KIND) && !isVerb(m[2])) tries.push([near(m[2], all, KIND), id(m[1]).toLowerCase() || 'x', quoted(m[1]), m[3]].filter(Boolean).join(' '));
  // a verb between two things
  const fill = '(?:(?:to|the|a|an|by|from|with|into|for)\\s+)*';
  if ((m = s.match(new RegExp(`^("[^"]+"|[\\w-]+)\\s+([\\w-]+|->)\\s+${fill}("[^"]+"|[\\w-]+)\\s*(.*)$`))) && !all.includes(m[1].toLowerCase()) && !new RegExp(ARROW).test(m[4]) && near(m[2], verbs, VERB)) tries.push([who(m[1]), near(m[2], verbs, VERB), who(m[3]), label(m[4])].filter(Boolean).join(' '));
  // ---- the lines on top ----
  if ((m = s.match(/^(?:process\s+|flow\s+|map\s+)?([A-Za-z_ ]+?)\s*[:=]\s*(.+)$/))) { const h = near(m[1], Object.keys(HEAD), HEAD); if (h) tries.push(`${h}: ${m[2]}`); }
  return tries.find(t => t !== line && reads(t)) || null;
}
// What somebody can use, for whoever reads it: ["web browser", "Past issues (read only)", "Sources (reads)"], ["nothing"] or ["nobody knows yet"]
const using = u => (!u ? [] : u.all.length ? u.all.map(t => { const more = [t.note, ...(t.how || []).filter(h => h !== 'uses')].filter(Boolean).join(', '); return t.name + (more ? ` (${more})` : ''); }).concat(u.said === 'unknown' ? ['nobody knows yet what else'] : []) : [u.said === 'none' ? 'nothing' : 'nobody knows yet']);
module.exports = { using, KEY, VALUE, KIND, VERB, HEAD, NEEDLESS, CHECKING, far, near, list, product, repair };
