// The whole text form on one page: `flowform language` prints it for whoever has to read or write a map, and the tables in
// SPEC.md are made from it (test-spec.js). Keys and their meaning stand in parse.js, next to the code that reads them.
const { KEYS, VERBS } = require('./parse.js');

const KINDS = {
  person: 'a named human', role: 'a seat that one or more people fill',
  agent: 'AI with one job: a goal, limits and a way of working of its own', supervisor: 'watches agents while they work, and can stop them',
  model: 'AI used as a machine, or what agents think with', system: 'software, also the program that runs agents',
  store: 'data that is kept between runs', knowledge: 'what agents look things up in', external: 'somebody outside the organisation',
  item: 'what moves through the process', resource: 'something there is only so much of, such as ovens', queue: 'where work waits in line', pool: 'a stock of cases that work is picked from',
  trigger: 'what sets a run off', step: 'one piece of work; `by:` says who does it', gate: 'a choice: a run takes one of the ways out', end: 'where a run is over: `status:` done, dropped or aside',
};
const TAKES_PART = Object.keys(KINDS).slice(0, 13);
const VERB = {
  '->': 'work moves on; the words in quotes say what it is by then', starts: 'a trigger begins a run', runs: 'an agent has a step or another agent do something, and stays in charge', calls: 'somebody uses a tool and carries on',
  assigns: 'work is given to a person or role', asks: 'somebody is asked, and the answer is waited for', escalates: 'the case leaves the normal way',
  reads: 'data is looked up', writes: 'data is stored', back: 'work is sent back and done again; `p:` says how often', pays: 'money moves', checks: 'somebody watches the work of another',
};
const EDGE = { hand: 'handoff', event: 'trigger', rework: 'rework' }; // what the YAML model calls it, where that differs
const HEADERS = {
  title: 'the name of the process', state: '`as-is` or `proposed`', unit: 'what one run handles, such as bill. In a language other than English with its plural: Rechnung / Rechnungen', volume: 'how many there are, such as 400 bills a month',
  language: 'the language that the names are in, such as es or German, so that what a tool adds to them is in it too. English when nothing is said',
  source: 'where the numbers come from', baseline: 'the map this one is compared with, such as ./today.flow',
};
const VALUES = {
  time: '`40s`, `15m`, `3h 30m`, `2d`, and on `wait:` also `until tue, thu`. A day of waiting is 24 hours, a day of work 8, or 24 for a machine',
  share: '`40%`, `12/40`', count: '`4`', money: '`0.30 USD` each time, `90 ILS/h` for an hour of work',
  'any number': '`~20` when the source said "about", `10m..15m` for a range, `0d..14d` for "within two weeks", `15m?` for a guess of yours, `unknown` when nobody knows',
};
const OLD = Object.keys(KEYS).filter(k => ['rework', 'step'].includes(k)); // still read, no longer taught
const ON = { node: 'any line with a name', actor: 'who and what', arrow: 'arrow', back: 'back', agent: 'agent, supervisor' };
// the keys in groups, each beginning with the key named here
const GROUP = { goal: 'On an agent', by: 'Who, where, how', ct: 'Numbers', role: 'The picture', kind: 'On a zone' };
const groups = () => { const out = []; for (const k of Object.keys(KEYS).filter(x => !OLD.includes(x))) { if (GROUP[k]) out.push([GROUP[k], []]); out[out.length - 1][1].push(k); } return out; };
const on = k => KEYS[k][0].split(' ').map(w => ON[w] || w).join(', ');
const code = s => s.replace(/`/g, '');

const EXAMPLE = `title: Answer the support mail
unit: mail
volume: 60 mails a day
source: call with the clerk

system desk      "Claude Code"  as: support  model: Claude Haiku
agent  sorter    "Mail sorter"  runtime: desk  goal: "every mail has a label"  limits: "never answers"  tools: "mail (read only)"  how: "Who wrote it? What do they want?"
agent  writer    "Reply writer" runtime: desk  model: Claude Opus  goal: "a reply the clerk can send"  limits: "never sends"  instructions: ./skills/reply/SKILL.md
person clerk     "Clerk"
store  answers   "Old answers"

trigger mail     "New mail"
step sort        "Sort it"          by: sorter  ct: 5s
gate kind        "What is it?"
step draft       "Draft a reply"    by: writer  ct: 40s  cost: 0.03 USD
step send        "Read and send"    by: clerk   ct: 2m   wait: 1h
end  sent        "Answered"         status: done
end  spam        "Thrown away"      status: aside

mail starts sort
sort -> kind     "sorted mail"
kind -> draft    "a question"       p: 90%
kind -> spam     "spam"             p: 10%
draft reads answers
draft -> send    "draft"
send back draft  "wrong answer"     p: 15%?
send -> sent
`;
const RULES = [
  'An agent is one job. Claude Code that sorts, writes and checks is three agent lines with the same runtime. Gemini is a model, so it goes on model:.',
  'Say how each agent does its job: tools: is all it can open or use, how: what it goes through, instructions: the file of its skill or prompt. tools: none and tools: unknown are answers too.',
  'Follow one piece of work from its trigger to an end. Everything on its way is a step, and by: says who does it: not clerk -> boss, but step approve "Approve it" by: boss. Its ct: and wait: stand on the step.',
  'An arrow out of a step says what the work is by then: write -> check "draft", check -> send "checked draft".',
  'A choice is a gate. Every way out says the answer, has a share, p: 40% or p: unknown, and leads to an end.',
  'Several arrows out of one step go at the same time. Where arrows meet, the run waits for all of them.',
  'Do not fill in what you do not know: 15m? is a guess to confirm, unknown is a question to ask. source: at the top says where the numbers come from.',
  'Where people\'s data is used, write data: personal on the store that holds it, and on: with a zone on everybody who works with it.',
  'Keep the short names when something is renamed, so that a comparison shows one change.',
];
const pad = (rows, n) => rows.map(([a, b]) => `  ${a.padEnd(n)}  ${b}`);
const sheet = () => [
  'A .flow file has one statement on each line. # starts a comment. Put quotes around a value that contains a colon.', '',
  '  title: <words>', '  <kind> <short_name> "<Name>" key: value ...', '  <from> <verb> <to> "<a few words>" key: value ...', '',
  'EXAMPLE', ...EXAMPLE.trimEnd().split('\n').map(l => (l ? '  ' + l : l)), '',
  'RULES', ...RULES.map((r, i) => `  ${i + 1}. ${r}`), '',
  'ON TOP OF THE FILE', ...pad(Object.entries(HEADERS).map(([k, v]) => [k + ':', code(v)]), 10), '',
  'KINDS', ...pad(Object.entries(KINDS).map(([k, v]) => [k, code(v)]), 10), '  zone        where things run: kind: local, cloud, vendor or customer', '',
  'VERBS', ...pad(Object.entries(VERB).map(([k, v]) => [k, code(v)]), 10), '',
  ...groups().flatMap(([name, keys]) => [`KEYS: ${name.toUpperCase()}`, ...pad(keys.map(k => [k + ':', `${KEYS[k][1]} (${on(k)})`]), 13), '']),
  'HOW TO WRITE A NUMBER', ...pad(Object.entries(VALUES).map(([k, v]) => [k, code(v)]), 10),
].join('\n');

// ---- the same as Markdown, for SPEC.md ----
const row = cells => `| ${cells.join(' | ')} |`, table = (head, rows) => [row(head), `|${'---|'.repeat(head.length)}`, ...rows.map(row)].join('\n'), tick = s => '`' + s + '`';
const tables = () => ({
  headers: table(['On top', 'Says'], Object.entries(HEADERS).map(([k, v]) => [tick(k + ':'), v])),
  kinds: table(['Kind', 'What it is'], Object.entries(KINDS).map(([k, v]) => [tick(k), v])),
  verbs: table(['Verb', 'Edge in the model', 'Use it when'], Object.entries(VERB).map(([k, v]) => [tick(k), EDGE[VERBS[k]] || VERBS[k], v])),
  ...Object.fromEntries(groups().map(([name, keys]) => [name, table([name, 'On', 'Says'], keys.map(k => [tick(k), on(k), KEYS[k][1]]))])),
  numbers: table(['A number', 'Is written'], Object.entries(VALUES).map(([k, v]) => [k, v])),
});
module.exports = { KINDS, TAKES_PART, VERB, HEADERS, EXAMPLE, RULES, sheet, tables };
