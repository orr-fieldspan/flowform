// What makes a map wrong or hard to read although the tools draw it without a complaint.
// Returns [{ level: 'fix' | 'look' | 'note', line, text }]: fix = the picture says something false; look = judge it; note = good to know.
const fs = require('fs'), path = require('path');
const { tool } = require('./where.js'), { read, isLink } = require('./read.js');
const { guess, share } = tool('time.js');
const ICONS = ['pieces.js', 'lib.js'].map(f => { try { return tool(f).IC; } catch { return null; } }).find(Boolean) || {};

// marks of well-known tools, when this version of the tools knows them
const brand = v => { try { return Object.hasOwn(tool('brands.js').BRANDS, v); } catch { return false; } };

const SHOW = ['icon', 'image', 'tint', 'fg', 'initials', 'form', 'role', 'at', 'mark', 'scale'];
const ON_NODE = ['ct', 'wait', 'review', 'limits', 'mode', 'on', 'as', 'by', 'via', 'channel', 'holders', 'status', 'drill', 'orchestrator', 'api', 'step', ...SHOW];
const ON_LINK = ['ct', 'wait', 'p', 'review', 'rework', 'via', 'channel', 'as', 'step', 'mark'];
const WORDS = { review: ['rule', 'model', 'human'], status: ['done', 'dropped', 'aside'], mode: ['deterministic'], api: ['none'] };
const PEOPLE = ['person', 'role', 'external'], DATA = ['store', 'knowledge'];
// words that admit a guess, in a comment behind a number that is not marked as one
const ADMITS = /\b(guess|guessed|guessing|assum\w*|estimat\w*|made up|not said|nobody said|no idea|placeholder)\b/i;
const PLACE = /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/;
const DUR = /^~?\s*(\d+(\.\d+)?\s*[dhms]\s*)+\??$/, SHARE = /^(~?\s*\d+(\.\d+)?\s*%\s*\??|unknown)$/;

// "Claude Code", "Gemini 3 Pro", "AI agent": what runs a job, or nothing at all, but not which job it is
const PRODUCT = /^(claude|gemini|gpt\w*|chatgpt|codex|copilot|cursor|devin|windsurf|llama|mistral|deepseek|grok|qwen|kimi|perplexity|langgraph|langchain|crewai|autogen|n8n|zapier|o\d)$/;
const FILLER = /^(the|an?|our|my|main|sub|ai|llm|agents?|subagents?|assistant|bot|helper|model|code|cli|sdk|api|pro|flash|mini|nano|max|turbo|opus|sonnet|haiku|fable|google|openai|anthropic|github|microsoft|v?\d[\d.]*)$/;
const jobless = name => { const w = name.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean), left = w.filter(x => !FILLER.test(x)); return left.every(x => PRODUCT.test(x)) ? (left.length ? 'product' : 'nothing') : null; };

const near = (w, list) => {
  const d = (a, b) => { let r = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = r[0]; r[0] = i; for (let j = 1; j <= b.length; j++) { const t = r[j]; r[j] = Math.min(r[j] + 1, r[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; } } return r[b.length]; };
  const s = { time: 'ct', cycletime: 'ct', cycle: 'ct', duration: 'ct', work: 'ct', owner: 'by', who: 'by', actor: 'by', assignee: 'by', share: 'p', percent: 'p', prob: 'p', probability: 'p', desc: 'role', description: 'role', note: 'role', color: 'tint', colour: 'tint', position: 'at', pos: 'at' }[w.toLowerCase()];
  if (s && list.includes(s)) return s;
  const b = list.map(x => [d(w.toLowerCase(), x), x]).sort((a, c) => a[0] - c[0])[0];
  return b[0] <= Math.max(1, Math.floor(w.length / 3)) ? b[1] : null;
};
const time = v => {
  if (/\d\s*(w|wk|week)/i.test(v)) return 'has no weeks; write 1 week as 7d';
  if (/\d\s*(mo|month)/i.test(v)) return 'has no months; write 1 month as 30d';
  if (/\d\s*(y|yr|year)/i.test(v)) return 'has no years; write days';
  if (/\.\.|\d\s*(-|–|to)\s*\d/.test(v)) return 'has no ranges; write the middle with ~ and keep the range in the comment, such as ~15m  # "10 to 20 minutes"';
  if (/unknown/i.test(v)) return 'cannot be unknown; leave it out, and the step is listed as having no time';
  return 'must be a number and d, h, m or s, such as 2d, 3h, 1h 30m, ~15m or 5m?';
};

function lint(file) {
  const m = read(file), { g, at, byId, R } = m, out = [], proposed = g.state === 'proposed';
  const say = (level, key, text) => out.push({ level, line: at[key] && at[key].no, text });
  const nm = id => (byId[id] ? byId[id].name : id);
  const keyOf = l => `${l.from}|${l.type}|${l.to}`;
  const isPlace = n => PEOPLE.includes(n.kind) || ['agent', 'system', 'model', 'supervisor'].includes(n.kind);

  // ---- the first lines ----
  if (!['as-is', 'proposed'].includes(g.state)) say('fix', 'state:', `state: ${g.state ? `"${g.state}" is not a state` : 'is missing'}; write state: as-is for how it works today, or state: proposed`);
  if (!g.unit) say('look', 'title:', 'no unit: line. Say what one run of the process is about, such as unit: request, unit: order, unit: patient');
  if (!g.source) say('look', 'title:', 'no source: line. Say where the facts come from, such as source: call with the owner, 3 Dec 2026');
  if (!g.volume) say('note', 'title:', 'no volume: line. "~40 requests a month" lets numbers work out hours a month');

  // ---- keys and values nobody will read ----
  const every = [...g.nodes.map(n => ({ key: n.id, a: n.a, ok: ON_NODE, what: `"${n.name}"` })), ...g.links.map(l => ({ key: keyOf(l), a: l.a, ok: ON_LINK, what: `${nm(l.from)} to ${nm(l.to)}` }))];
  for (const { key, a, ok, what } of every) {
    for (const [k, v] of Object.entries(a)) {
      if (!ok.includes(k)) { const n = near(k, ok); say('fix', key, `${k}: is not read here, so "${v}" is lost. ${ok === ON_LINK && ON_NODE.includes(k) ? 'It belongs on a step or an actor, not on an arrow' : `${n ? `Did you mean ${n}: ? ` : ''}If ${k}: is part of the words before it, put quotes around all of them`}`); continue; }
      if (['ct', 'wait'].includes(k) && !DUR.test(v)) say('fix', key, `${k}: ${v} is read wrong. Time ${time(v)}`);
      if (['p', 'rework'].includes(k) && !SHARE.test(v)) say('fix', key, `${k}: ${v} is read wrong. Write a share such as 40%, ~40% or 40%?${k === 'p' ? ', or unknown' : ''}`);
      if (WORDS[k] && !WORDS[k].includes(v)) say('fix', key, `${k}: ${v} means nothing to the tools; use ${WORDS[k].join(', ')}`);
      if (k === 'at' && !PLACE.test(v)) say('fix', key, `at: ${v} is not a place. Write at: column,row, such as at: 2,0`);
      if (k === 'icon' && Object.keys(ICONS).length && !Object.hasOwn(ICONS, v) && !brand(v)) say('fix', key, `there is no icon called ${v}; use ${Object.keys(ICONS).join(', ')}, or initials: AB`);
      if (k === 'on' && !g.zones.some(z => z.id === v)) say('fix', key, `on: ${v} names no zone; declare it with: zone ${v} "Name" kind: cloud`);
    }
  }
  for (const z of g.zones) if (z.kind && !['local', 'cloud', 'vendor', 'customer'].includes(z.kind)) say('fix', z.id, `zone kind: ${z.kind} means nothing; use local, cloud, vendor or customer`);

  // ---- time that quietly replaces other time ----
  for (const l of g.links) {
    const s = byId[l.from], t = byId[l.to];
    if (l.a.wait && t.a.wait) say('fix', keyOf(l), `both this line and "${t.name}" have a wait:, and only this one counts. Keep times on the step`);
    if (l.a.ct && l.type !== 'runs' && (s.a.ct || t.a.ct)) say('fix', keyOf(l), `the ct: on this line replaces the ct: on "${t.a.ct ? t.name : s.name}" without a word. Keep times on the step`);
    if (l.type === 'rework' && (l.a.wait || l.a.ct)) say('fix', keyOf(l), `${l.a.wait ? 'wait' : 'ct'}: on a back line is not counted. Going back repeats every step in between; when the second round is shorter, lead the way through a step of its own instead (references/hard-cases.md, "The second round is shorter")`);
    if (l.type === 'rework' && !l.a.rework) say('look', keyOf(l), `no rework: on this line, so the time spent doing it again is not counted. Write rework: 20% or rework: 20%?`);
    if (DATA.includes(s.kind) && ['reads', 'writes'].includes(l.type)) say('fix', keyOf(l), `"${s.name}" is where things are kept, so it cannot ${l.type === 'reads' ? 'read' : 'write'}. Turn the line round: ${l.to} ${l.type === 'reads' ? 'writes' : 'reads'} ${l.from}`);
    if (l.type === 'hand' && (DATA.includes(t.kind) || DATA.includes(s.kind))) say('look', keyOf(l), `an arrow to or from "${DATA.includes(t.kind) ? t.name : s.name}" sends the work there. For looking something up or saving it, use reads or writes`);
    if (s.kind === 'gate' && isPlace(t) && t.kind !== 'external') say('look', keyOf(l), `this way leads to "${t.name}" and not to something they do. Add a step with by: ${t.id}`);
  }

  // ---- things that float, or that the run never reaches ----
  const touched = new Set(g.links.flatMap(l => [l.from, l.to])), performs = new Set(g.nodes.map(n => n.a.by).concat(g.links.map(l => l.a.via)).filter(Boolean));
  for (const n of g.nodes) {
    if (!touched.has(n.id) && !performs.has(n.id)) say('fix', n.id, `"${n.name}" does nothing here, so it would float alone in the picture. ${PEOPLE.includes(n.kind) ? "If they only send the request or get the result, delete the line and name them in the trigger's or the end's role:. If the work waits for them, give them a step" : 'Give it a step, link it, or delete the line'}`);
    else if (n.kind === 'step' && !touched.has(n.id)) say('fix', n.id, `the step "${n.name}" is on no line, so the run never gets there`);
    else if (performs.has(n.id) && touched.has(n.id) && isPlace(n) && g.links.some(l => (l.from === n.id || l.to === n.id) && !['reads', 'writes', 'calls'].includes(l.type) && !(isPlace(byId[l.from]) && isPlace(byId[l.to])))) say('note', n.id, `"${n.name}" performs steps and also stands on the map by itself. If that is not on purpose, link the step instead`);
  }
  const forward = l => !['reads', 'writes', 'rework'].includes(l.type), seen = new Set(), queue = g.nodes.filter(n => n.kind === 'trigger').map(n => n.id);
  while (queue.length) { const i = queue.pop(); if (seen.has(i)) continue; seen.add(i); g.links.forEach(l => { if (forward(l) && l.from === i) queue.push(l.to); }); }
  if (!g.nodes.some(n => n.kind === 'trigger')) say('look', 'title:', 'no trigger. Say what starts one run: trigger ask "Request comes in"');
  else for (const n of g.nodes) if (['step', 'gate', 'end'].includes(n.kind) && touched.has(n.id) && !seen.has(n.id)) say('fix', n.id, `nothing leads to "${n.name}" from the start, so it never happens. Check the arrows before it`);
  for (const n of g.nodes) if (['step', 'gate'].includes(n.kind) && seen.has(n.id) && !g.links.some(l => forward(l) && l.from === n.id)) say('fix', n.id, `the run stops at "${n.name}". Lead it on to a step or an end`);

  // ---- names and size ----
  const drawn = g.nodes.filter(n => !(performs.has(n.id) && !touched.has(n.id))), steps = g.nodes.filter(n => n.kind === 'step');
  if (drawn.length > 20) say('look', 'title:', `${drawn.length} things on one picture is a lot to take in. Leave out tools that do not matter to the story, join steps that one person does in one go and ends that mean the same, or move the detail of a step into its own map with drill: ./detail.flow`);
  const spot = n => { const v = String(n.a.at || '').split(',').map(Number); return v.length === 2 && v.every(isFinite) ? v : null; };
  const placed = drawn.filter(spot), cols = placed.length ? Math.max(...placed.map(n => spot(n)[0])) - Math.min(...placed.map(n => spot(n)[0])) + 1 : 0;
  if (cols > 7) say('look', 'title:', `the map is ${+cols.toFixed(1)} columns wide, so on the client's page its words get too small to read. Six read well, seven is the most. Carry on in a second row that starts at column 0 again, best right after a gate (references/layout.md, "Two rows")`);
  if (R.paths.length > 6) say('look', 'title:', `${R.paths.length} ways through this map, and each gets its own row of times. ${drawn.filter(n => n.kind === 'gate').length > 2 ? 'Keep the two gates that change the story; a third only when one of its ways ends at once' : 'Join answers that lead to the same place and ends that mean the same'}. A small difference fits inside a step: if one in three needs 5 minutes more, that is 2 minutes on average`);
  for (const n of drawn) {
    if (n.name.length > 30) say('look', n.id, `"${n.name}" is long for a picture; aim for 2 to 4 words and put the rest in role:`);
    if (n.kind === 'gate' && !/\?$/.test(n.name)) say('look', n.id, `name the gate as a question whose answers are the words on its arrows: "${n.name}?"`);
    if ((n.a.role || '').length > 70) say('look', n.id, `role: on "${n.name}" is ${n.a.role.length} letters; keep it under 60 so that it stays readable`);
  }
  for (const l of g.links) if (l.label.length > 34) say('look', keyOf(l), `"${l.label}" is long for an arrow; aim for 1 to 4 words`);
  const cell = {};
  for (const n of drawn) if (n.a.at) { const k = n.a.at.replace(/\s/g, ''); if (cell[k]) say('fix', n.id, `"${n.name}" and "${cell[k].name}" stand on the same place, at: ${k}`); else cell[k] = n; }
  placed.forEach((n, i) => { const o = placed.slice(0, i).find(x => spot(x)[0] === spot(n)[0] && Math.abs(spot(x)[1] - spot(n)[1]) < .6 && spot(x)[1] !== spot(n)[1]); if (o) say('look', n.id, `"${n.name}" and "${o.name}" are less than a row apart, so one of them gets moved. Leave a whole row between things in the same column`); });
  const loose = drawn.filter(n => !n.a.at && touched.has(n.id));
  if (loose.length && loose.length < drawn.length) say('look', loose[0].id, `some things have at: and ${loose.map(n => `"${n.name}"`).join(', ')} ${loose.length > 1 ? 'do' : 'does'} not. Place all of them, or none`);

  // ---- numbers: said, worked out, or guessed ----
  const timedKeys = ['ct', 'wait', 'p', 'rework'];
  const base = proposed && g.baseline && fs.existsSync(path.join(path.dirname(file), g.baseline)) ? read(path.join(path.dirname(file), g.baseline)) : null;
  if (proposed && !g.baseline) say('fix', 'state:', 'a proposal needs baseline: ./today.flow, or nothing can be compared with today');
  else if (proposed && !base) say('fix', 'baseline:', `baseline: ${g.baseline} is not there`);
  const was = key => { if (!base) return {}; if (!isLink(key)) return (base.byId[key] || {}).a || {}; const l = base.g.links.find(x => keyOf(x) === key); return l ? l.a : {}; };
  const bare = [];
  for (const { key, a, what } of every) for (const k of timedKeys) {
    const v = a[k]; if (!v || guess(v) || v === 'unknown' || (k === 'p' && share(v) === 1) || /^0+\s*[dhms%]$/.test(v)) continue;
    // the same share of the same gate, now leading somewhere better, is still today's number
    const carried = k === 'p' && base && base.g.links.some(l => l.from === key.split('|')[0] && share(l.a.p) === share(v));
    // the last way out of a gate is what the others leave over
    const [gate] = key.split('|'), others = k === 'p' && isLink(key) ? g.links.filter(l => l.from === gate && keyOf(l) !== key && l.a.p) : [];
    const rest = others.length && others.every(l => !guess(l.a.p) && share(l.a.p) != null && at[keyOf(l)] && at[keyOf(l)].said.length > 3) && Math.abs(others.reduce((t, l) => t + share(l.a.p), share(v)) - 1) < .001;
    if (proposed) { if (was(key)[k] !== v && !carried) say('fix', key, `${k}: ${v} on ${what} is new, and nobody has measured it yet. Mark it as a target: ${v}?`); }
    else if (at[key] && !rest) {
      const said = at[key].said, words = said.replace(/["“][^"”]*["”]/g, '').trim();
      if (said.length < 4 || (said === words && !/\s/.test(said))) bare.push([at[key].no, `${what} ${k}: ${v}`]);
      else if (said === words && ADMITS.test(words)) say('fix', key, `${k}: ${v} stands as fact, but the comment calls it a guess. Mark it: ${v}?`);
    }
  }
  if (bare.length) out.push({ level: 'fix', line: bare[0][0], text: `${bare.length} number${bare.length > 1 ? 's stand' : ' stands'} as fact with no words behind ${bare.length > 1 ? 'them' : 'it'}. End the line with what was said (ct: 90m  # "an hour and a half") or how you worked it out (p: 45%  # the other 18 of 40), or mark the number as a guess (ct: 90m?):${bare.map(b => `\n         line ${b[0]}  ${b[1]}`).join('')}` });

  for (const n of g.nodes.filter(x => x.kind === 'agent' && x.a.limits && !touched.has(x.id))) {
    const mine = steps.filter(x => x.a.by === n.id);
    if (mine.length && !mine.some(x => x.a.limits)) say('look', n.id, `nobody sees the limits: of "${n.name}", because it is only drawn on its steps. Put them on "${mine[0].name}" too: limits: "${n.a.limits}"`);
  }

  // ---- an agent is one job, whatever runs it ----
  for (const n of g.nodes.filter(x => ['agent', 'model', 'supervisor'].includes(x.kind) && (x.kind !== 'model' || performs.has(x.id)))) {
    const mine = steps.filter(x => x.a.by === n.id), what = jobless(n.name);
    if (what) say('fix', n.id, `"${n.name}" ${what === 'product' ? 'is what runs the work, not a job in it' : 'does not say which job this is'}. Name the agent after what it does here, such as "Quote assistant" or "Bug fixer", and if it does several jobs, make one agent for each (references/agents.md). A tool that a person types into is a system, not an agent`);
    else if (n.kind === 'agent' && mine.length > 2) say('look', n.id, `"${n.name}" does ${mine.length} steps: ${mine.map(x => `"${x.name}"`).join(', ')}. Is that one job? Where the limits differ, or somebody else checks it, it is a job of its own and gets its own agent (references/agents.md)`);
    for (const s of mine.filter(x => /^(check|review|test|verify|approve|proof|inspect|judge|grade|score)\b/i.test(x.name))) if (g.links.some(l => l.to === s.id && forward(l) && byId[l.from].a.by === n.id)) say('look', s.id, `"${n.name}" checks its own work at "${s.name}". Give the check to another agent, which sees only the result, or to a person`);
  }

  // ---- a proposal must stay honest about people, limits and what it leaves out ----
  if (proposed) {
    const ai = g.nodes.filter(n => n.kind === 'agent'), does = id => g.nodes.filter(n => n.kind === 'step' && n.a.by === id);
    if (ai.length && !steps.some(n => byId[n.a.by] && ['person', 'role'].includes(byId[n.a.by].kind)) && !g.nodes.some(n => n.a.review === 'human') && !g.links.some(l => l.a.review === 'human')) say('look', ai[0].id, 'no person checks anything the AI does here. Say who signs off, with review: human, or who gets the cases it cannot do');
    if (base) {
      const old = Object.fromEntries(base.g.nodes.map(n => [n.name.toLowerCase(), n]));
      for (const n of g.nodes) { const o = old[n.name.toLowerCase()]; if (o && o.id !== n.id && !base.byId[n.id]) say('fix', n.id, `"${n.name}" was called ${o.id} in today's map. Keep that id, or the comparison shows one thing removed and another added`); }
      if (JSON.stringify(g.links.map(keyOf).sort()) === JSON.stringify(base.g.links.map(keyOf).sort()) && g.nodes.every(n => base.byId[n.id])) say('note', 'title:', 'the steps are the same as today; only times or people change');
      for (const n of ai) if (!does(n.id).length && !touched.has(n.id)) say('fix', n.id, `the agent "${n.name}" does nothing yet`);
      const same = n => { const o = base.byId[n.id]; return o && o.name === n.name && o.a.by === n.a.by && !['ct', 'wait', 'review', 'channel'].some(k => (o.a[k] || '') !== (n.a[k] || '')); }, did = l => ['step', 'gate', 'end'].includes(l.kind);
      const now = g.nodes.filter(did), kept = now.filter(same).length, all = new Set([...now, ...base.g.nodes.filter(did)].map(n => n.id)).size;
      if (all > 5 && kept / all < .35) say('look', 'title:', `only ${kept} of ${all} steps, gates and ends stay as they are today, so nobody can follow what changes. Keep the order, the names and the ids of today, make the two or three changes that matter most, and leave the rest for later`);
      const lost = base.g.nodes.filter(n => n.kind === 'end' && n.a.status === 'dropped' && !byId[n.id]);
      if (lost.length && base.R.paths.length > R.paths.length) say('look', 'title:', `today some work ends at "${lost[0].name}". The proposal has no such way out and one way fewer; show where those cases go now`);
    }
  }
  return { m, base, out };
}
module.exports = { lint, near };
