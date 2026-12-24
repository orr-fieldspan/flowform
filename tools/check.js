// What a map must get right before anyone is asked to trust it.
// Returns [{ level: 'error' | 'warn' | 'note', line, text, fix }]. An error means that the map says something false or loses
// something its author wrote; a warning is a gap or a likely slip; a note is good to know. `fix`, when one repair stands out, is an
// edit to that line: { line, old, new } replaces old by new, an empty old adds new at the end (before a # comment), and
// { after: line, new } puts in a new line. Several fixes of one line can be made one after the other.
const { guess, mins, share, fmt, labour, money } = require('./time.js'), { FLOW, KEYS, VALUES, ACTORS, AGENTS, KINDS, fits, facts, shared, same, readTime } = require('./parse.js');
const { WITHIN, QUIET, sum, timed } = require('./walk.js');
const isFlow = l => FLOW.includes(l.type), HANDS = ['person', 'role', 'agent', 'model', 'supervisor', 'system', 'external', 'pool', 'resource'], TEAM = ['person', 'role', 'external'];

// ---- did you mean ----
// words people and AI models use for a key or a value, and the one the tools read
const ALSO = {
  ct: 'time cycle cycletime cycle_time duration work worktime work_time effort takes', wait: 'delay waiting waittime wait_time lead leadtime lead_time lag pause sla', by: 'owner who actor assignee performer responsible agent', p: 'share percent pct prob probability chance rate rework_rate', cost: 'price fee amount budget',
  role: 'desc description note notes text about does label', tint: 'color colour', people: 'staff headcount persons workers crew', parallel: 'concurrent concurrency at_once', times: 'count repeat repeats each quantity', max: 'limit max_rounds max_iterations rounds retries', drill: 'child map detail inside submap subflow', source: 'src evidence ref from', limits: 'guardrail guardrails restriction restrictions permissions constraints policy', review: 'approval checkedby signoff verify', on: 'zone runs_in where location env environment', as: 'login account identity credentials',
  goal: 'objective purpose outcome mission', instructions: 'prompt system_prompt playbook skill skills instruction spec', runtime: 'harness platform framework engine tool_runner app host runs_on powered_by', model: 'llm llms model_id', holders: 'seats size',
  done: 'complete completed finished success closed ok', dropped: 'lost failed cancelled canceled abandoned rejected churned', aside: 'elsewhere handedoff external out', human: 'manual person people', rule: 'auto automatic automated deterministic', reasoning: 'ai llm', 'as-is': 'asis as_is today current now existing', proposed: 'tobe to-be to_be future target new proposal', none: 'no manual false', partial: 'partly', experiment: 'pilot trial test', absent: 'missing planned gone none',
};
const far = (a, b) => { let r = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = r[0]; r[0] = i; for (let j = 1; j <= b.length; j++) { const t = r[j]; r[j] = Math.min(r[j] + 1, r[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; } } return r[b.length]; };
function near(word, list) {
  const v = String(word).toLowerCase(), also = list.find(k => (ALSO[k] || '').split(' ').some(w => w === v || (w.length > 3 && w === v.replace(/[\s-]/g, '_')))); if (also) return also;
  const [d, best] = list.map(x => [far(v, x), x]).sort((a, b) => a[0] - b[0])[0] || [9]; return d <= Math.max(1, Math.floor(v.length / 3)) && best.length > 1 ? best : null;
}
const list = (l, and = 'or') => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${and} ${l[l.length - 1]}`);
const GROUP = { actor: 'an actor', agent: 'an agent', node: 'a step or an actor', arrow: 'an arrow', back: 'a back line', step: 'a step', end: 'an end', gate: 'a gate', zone: 'a zone', external: 'an external', role: 'a role', system: 'a system', resource: 'a resource', person: 'a person', model: 'a model' };
// A product is not a job. Names that mean only a product say nothing about what the agent does.
const PRODUCT = /^(the\s+)?(claude|claude (code|cowork|desktop|agent)|anthropic|open ?ai|chat ?gpt|codex|gpt|gemini|google|antigravity|agy|cursor|copilot|(github|microsoft) copilot|windsurf|devin|llama|mistral|grok|deep ?seek|qwen|kimi|perplexity|lang ?(chain|graph)|crew ?ai|auto ?gen|n8n|zapier|make|ai|llm|agent|bot|assistant)([\s-]*(cli|code|agent|bot|ai|api|pro|flash|opus|sonnet|haiku|fable|mini|nano|max|ultra|turbo|v?\d[\d.]*[a-z]?))*$/i;
const RUNS = /^(claude (code|cowork|desktop|agent)|codex|antigravity|agy|cursor|windsurf|devin|lang ?(chain|graph)|crew ?ai|auto ?gen|n8n|zapier|make|.*copilot)|cli$/i, slug = s => String(s).toLowerCase().replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '') || 'x';

// m: what files.js loads. icons: names the drawing knows. text: the file itself, for ready-made fixes.
function check({ g, R, children = {}, maps = {}, missing = [], errors = [], lost = [], base, text }, { icons } = {}) {
  const out = [], rows = text ? text.split('\n') : [], put = level => (t, at, fix) => out.push({ level, text: t, ...(at && at.line ? { line: at.line } : {}), ...(fix ? { fix } : {}) }), err = put('error'), warn = put('warn'), note = put('note');
  const swap = (at, from, to) => { const row = at && rows[at.line - 1], i = row ? row.indexOf(from) : -1; return i < 0 || row.indexOf(from, i + 1) >= 0 ? undefined : { line: at.line, old: from, new: to }; };
  const add = (at, t) => (at && rows[at.line - 1] != null ? { line: at.line, old: '', new: t } : undefined);
  const by = Object.fromEntries(g.nodes.map(n => [n.id, n])), nm = id => `"${(by[id] || { name: id }).name}"`, arrow = l => `${nm(l.from)} to ${nm(l.to)}`, F = facts(g);
  const ways = id => g.links.filter(l => isFlow(l) && l.from === id), back = id => g.links.filter(l => l.type === 'rework' && l.from === id), said = l => l.a.p ?? l.a.rework;
  errors.forEach(e => err(e.text, e, e.fix));
  if (!g.title) warn('no title; begin with: title: What this process does', { line: 1 }, rows.length ? { after: 0, new: 'title: ' } : undefined);

  // ---- words the tools do not know: nobody would see that they are lost ----
  const oneOf = (k, v, ok, at) => { if (v == null || ok.includes(v)) return; const n = near(v, ok); err(`"${k}: ${v}" means nothing to the tools; ${n ? `did you mean ${k}: ${n}?` : `write ${k}: ${list(ok)}`}`, at, n && swap(at, v, n)); };
  oneOf('state', g.state, VALUES.state, { line: rows.findIndex(r => /^\s*state:/.test(r)) + 1 });
  const all = [...g.zones.map(z => ({ x: z, a: Object.fromEntries(Object.entries(z).filter(([k]) => !['id', 'name', 'line'].includes(k))) })), ...g.nodes.map(n => ({ x: n, a: n.a })), ...g.links.map(l => ({ x: l, a: l.a }))];
  const thing = x => (x.type ? (x.type === 'rework' ? 'a back line' : 'an arrow') : KINDS.includes(x.kind) && x.a ? `${/^[aeio]/.test(x.kind) ? 'an' : 'a'} ${x.kind}` : 'a zone');
  for (const { x, a } of all) for (const [k, v] of Object.entries(a)) {
    if (k.includes('.')) continue; // somebody's own key, such as com.acme.queue
    if (!Object.hasOwn(KEYS, k)) {
      const n = k === 'tools' ? null : near(k, Object.keys(KEYS).filter(q => fits(q, x)));
      err(`"${k}: ${v}" is lost, because there is no key ${k}:. ${k === 'tools' ? 'Show each tool as an arrow: agent calls tool, agent reads store' : n ? `Did you mean ${n}:?` : 'If it is part of the words before it, put them all in quotes'}`, x, n && swap(x, `${k}:`, `${n}:`)); continue;
    }
    if (!fits(k, x)) {
      const who = x.kind === 'step' && by[a.by], move = who && fits(k, who);
      err(`"${k}: ${v}" does nothing on ${thing(x)}; it belongs on ${list(KEYS[k][0].split(' ').map(w => GROUP[w]))}${move ? `: write it on line ${who.line}, ${who.kind} ${who.id}` : ''}`, x); continue;
    }
    if (k === 'status') oneOf(k, v, VALUES.status[x.kind], x); else if (k === 'step') { oneOf(k, v, VALUES.step, x); if (VALUES.step.includes(v)) { const to = `review: ${v === 'check' ? 'rule' : 'human'}`; warn(`"step: ${v}" is an older spelling; write ${to}`, x, swap(x, `step: ${v}`, to)); } } else if (VALUES[k]) oneOf(k, v, VALUES[k], x);
    if (/,$/.test(v)) err(`"${k}: ${v}" ends in a comma; keys are separated by spaces`, x, swap(x, `${k}: ${v}`, `${k}: ${v.slice(0, -1)}`));
    else if (k === 'on' && !g.zones.some(z => z.id === v)) { const n = near(v, g.zones.map(z => z.id)); err(`on: ${v} names no zone; ${n ? `did you mean ${n}?` : 'add a line for it'}`, x, n ? swap(x, `on: ${v}`, `on: ${n}`) : rows.length && /^\w+$/.test(v) ? { after: 0, new: `zone ${v} "${v}" kind: cloud` } : undefined); }
    if (k === 'icon' && icons && !icons.includes(v)) { const n = near(v, icons); err(`there is no icon called ${v}; ${n ? `did you mean ${n}?` : `use ${list(icons)}, or initials: AB`}`, x, n && swap(x, `icon: ${v}`, `icon: ${n}`)); }
    if (k === 'image' && !/^(https:\/\/|data:image\/)/i.test(v)) err('image: takes an address that starts with https://, or a data:image', x);
  }
  g.zones.forEach((z, i) => { if (g.zones.findIndex(q => q.id === z.id) < i) err(`zone ${z.id} is declared twice`, z); });

  // ---- agents: one job each ----
  const agents = g.nodes.filter(n => AGENTS.includes(n.kind)), does = id => g.nodes.filter(n => n.kind === 'step' && n.a.by === id);
  for (const n of agents) {
    const jobs = does(n.id), run = RUNS.test(n.name);
    if (PRODUCT.test(n.name)) warn(`agent ${nm(n.id)} is named after a product, which does not say what it does. An agent is one job: ${jobs.length > 1 ? `it does ${jobs.length} steps here, so give each job its own agent line` : 'name it after the job, such as "Translator"'}, and write ${run ? 'runtime' : 'model'}: ${n.name} on it`, n);
    for (const [k, kind] of [['runtime', 'system'], ['model', 'model']]) {
      const v = n.a[k], t = v && (by[v] || g.nodes.find(q => q !== n && same(q.name) === same(v) && ![kind].includes(q.kind) && !g.nodes.some(o => o.kind === kind && same(o.name) === same(v)))); if (!t || t.kind === kind) continue;
      err(`${k}: ${v} names ${nm(t.id)}, which is ${thing(t)} here; ${AGENTS.includes(t.kind) ? `an agent is a job, so write ${kind} ${t.id} "${t.name}" for the product${k === 'runtime' ? `. To say that one agent starts another, write: ${t.id} runs ${n.id}` : ''}` : `name a ${kind}`}`, n, AGENTS.includes(t.kind) && !ways(t.id).length ? swap(t, t.kind, kind) : undefined);
    }
    if (n.a.mode === 'deterministic') err(`${nm(n.id)} is scripted, so it is a system; an agent is AI that decides`, n, swap(n, 'agent ', 'system '));
    else if (n.kind === 'agent' && !n.a.limits) warn(`agent ${nm(n.id)} has no limits:; say what it may not do alone`, n, add(n, 'limits: ""'));
  }
  const S = shared(g, F), loose = ['runtime', 'model'].flatMap(k => S[k].map(t => ({ k, t })));
  loose.forEach(({ k, t }, i) => { const twin = loose.slice(0, i).find(q => q.k === k && far(same(q.t.name), same(t.name)) === 1 && same(q.t.name).replace(/\D/g, '') === same(t.name).replace(/\D/g, '')); if (twin) warn(`${k}: ${t.name} and ${k}: ${twin.t.name} look like the same thing; write it one way`, by[t.agents[0]]); });
  for (const l of g.links) if (l.type === 'checks' && F[l.from].model && F[l.to].model && same(F[l.from].model.name) === same(F[l.to].model.name)) note(`${nm(l.from)} checks ${nm(l.to)}, and both use ${F[l.to].model.name}, so they can make the same mistake`, l);
  const bare = agents.filter(n => !F[n.id].runtime && !F[n.id].model); if (bare.length) note(`the map does not say what runs ${list(bare.map(n => nm(n.id)), 'and')} or which model ${bare.length > 1 ? 'they use' : 'it uses'}; write runtime: and model:`, bare[0]);
  for (const f of lost) err(`${f.key}: ${f.name} is not there`, f);

  // ---- choices ----
  for (const n of g.nodes) {
    const outs = ways(n.id), backs = back(n.id), away = outs.filter(l => !WITHIN.includes(l.type)), total = l => sum(l.map(x => share(said(x))));
    if (n.kind === 'gate') {
      const each = [...outs, ...backs], s = total(each), beside = Math.abs(total(outs) - 1) < .005 && backs.every(l => !l.a.p); // "rework: 10%" may stand beside ways that make up 100% by themselves
      if (each.length < 2) err(`gate ${nm(n.id)} needs at least two ways out`, n);
      else if (each.every(l => share(said(l)) != null) ? Math.abs(s - 1) > .005 && !beside : s > 1.005) err(`gate ${nm(n.id)}: shares add to ${+(s * 100).toFixed(1)}%, not 100%`, n);
      else for (const l of each) {
        if (share(said(l)) != null || (beside && backs.includes(l) && said(l))) continue;
        const left = each.filter(x => share(said(x)) == null).length === 1 && s < .995 ? `${+((1 - s) * 100).toFixed(1)}%` : null;
        if (s > .995) err(`gate ${nm(n.id)}: the other ways already make up 100%, so nothing is left for the way to ${nm(l.to)}`, l);
        else if (!said(l)) warn(`gate ${nm(n.id)}: way to ${nm(l.to)} has no share; ${left ? `the others leave ${left}, so write p: ${left}` : 'write p: 40%, or p: unknown'}`, l, add(l, `p: ${left || 'unknown'}`));
      }
    } else if (n.kind !== 'end') {
      const p = away.filter(l => l.a.p);
      if (p.length > 1 && p.length === away.length) err(`every arrow out of ${nm(n.id)} has a share, but ${['step', 'trigger'].includes(n.kind) ? 'they all go at the same time' : 'they are taken one after the other'}. For a choice put a gate behind it: gate which "Which one?"`, p[0]);
      else if (outs.length === 1 && !backs.length && share(outs[0].a.p) != null && share(outs[0].a.p) < .995) err(`p: ${outs[0].a.p} on the only way out of ${nm(n.id)}, so the rest of the runs go nowhere; put a gate there`, outs[0]);
    }
    if (n.kind === 'end' && (outs.length || backs.length)) err(`end ${nm(n.id)} has work after it`, n);
    if (n.kind === 'step' && !n.a.by) err(`step ${nm(n.id)} has no performer; add by:`, n, add(n, 'by: '));
    if (n.a.by && by[n.a.by] && !HANDS.includes(by[n.a.by].kind)) err(`${nm(n.id)} is done by ${nm(n.a.by)}, which is ${thing(by[n.a.by])}; name a person, a role, an agent or a system`, n);
    if (n.kind === 'person' && (/\(\d+\)|\b(team|rota)\b/i.test(n.name) || n.a.holders)) warn(`${nm(n.id)} is a seat or a group; use role`, n, swap(n, 'person ', 'role '));
    if (n.kind === 'step' && n.a.status === 'absent' && timed(n)) note(`${nm(n.id)} is marked as absent, so its time does not count`, n);
    const who = by[n.kind === 'step' ? n.a.by : n.id], one = readTime(n.a.ct);
    if (who && TEAM.includes(who.kind) && one.v > 600 && one.v === one.work) note(`${fmt(one.v)} of work in one go on ${nm(n.id)}; when it is spread over days write ct: ${+(one.v / 480).toFixed(1)}d, a day being 8 hours of work`, n);
  }

  // ---- numbers that would not count, or count twice ----
  const odd = R.odd, unseen = R.unseen.map(n => n.id), rolled = n => n.a.drill || F[n.id].drill;
  for (const { x, a } of all) {
    const idle = ['times', 'parallel', 'people', 'batch'].filter(k => a[k] && KEYS[k]); if (!idle.length || !x.a) continue;
    if (!(a.ct || a.wait || a.cost || (x.kind && rolled(x)))) warn(`${idle.map(k => `${k}: ${a[k]}`).join(' ')} has no time or cost to count on ${thing(x)}; put it on the line that has the ct:`, x);
    else if (a.parallel && !a.times) warn(`parallel: ${a.parallel} needs times: as well, such as times: 6 parallel: 3`, x);
    else if (a.people && AGENTS.includes((by[a.by] || x).kind)) warn(`people: counts people. For copies of an agent that work side by side write times: ${a.people} parallel: ${a.people}`, x, swap(x, `people: ${a.people}`, `times: ${a.people} parallel: ${a.people}`));
  }
  for (const l of g.links) {
    const from = by[l.from], to = by[l.to];
    if (l.type === 'rework' && l.a.p && l.a.rework && share(l.a.p) !== share(l.a.rework)) err(`p: ${l.a.p} and rework: ${l.a.rework} say different things about the same arrow; keep p:`, l);
    if (l.a.ct && from.a.ct && l.type !== 'runs' && isFlow(l) && mins(l.a.ct) && mins(l.a.ct) === mins(from.a.ct)) warn(`${nm(l.from)} and its arrow to ${nm(l.to)} both say ct: ${l.a.ct}, and both count; keep it on ${nm(l.from)}`, l, swap(l, `ct: ${l.a.ct}`, ''));
    if (l.a.wait && to.a.wait && isFlow(l) && mins(l.a.wait) && mins(l.a.wait) === mins(to.a.wait)) warn(`${nm(l.to)} and the arrow to it both say wait: ${l.a.wait}, and both count; keep it on ${nm(l.to)}`, l, swap(l, `wait: ${l.a.wait}`, ''));
    if (l.type === 'runs' && TEAM.includes(to.kind)) warn(`${nm(l.from)} runs a person; use assigns or asks`, l, swap(l, ' runs ', ' assigns '));
    if (l.type === 'money' && l.a.cost && from.kind === 'external') note(`money that ${nm(l.from)} pays is not a cost of yours, so it is not counted`, l);
  }
  for (const l of R.missed) {
    const what = ['wait', 'ct', 'cost'].filter(k => l.a[k]).map(k => `${k}: ${l.a[k]}`).join(', ');
    err(l.type === 'checks' ? `${what} on a checks line does not count; give the checking a step of its own` : `${what} on the arrow from ${arrow(l)} does not count, because ${unseen.includes(l.from) ? `nothing leads to ${nm(l.from)}` : 'no run gets there'}`, l);
  }
  const told = new Set(R.missed.map(l => l.from)), used = new Set(g.links.flatMap(l => [l.from, l.to, l.a.via]).concat(g.nodes.map(n => n.a.by), S.runtime.map(t => t.id), S.model.map(t => t.id), g.nodes.filter(n => n.a.model).map(n => (F[n.id].model || {}).id)));
  R.unseen.filter(n => ['step', 'gate', 'end'].includes(n.kind) && !told.has(n.id)).forEach(n => (timed(n) ? err : warn)(`nothing leads to ${nm(n.id)}, so it never happens`, n));
  g.nodes.filter(n => !used.has(n.id) && ACTORS.includes(n.kind)).forEach(n => warn(`${nm(n.id)} takes no part in anything on this map`, n));

  // ---- ways in, ways back, ways that end nowhere ----
  if (odd.starts) (odd.starts.known ? err : warn)(odd.starts.known ? `the shares of the ways in add to ${+(odd.starts.sum * 100).toFixed(1)}%, not 100%` : `a run starts with ${list(odd.starts.ids.map(nm))}, and the map does not say how often each; write p: 60% on their arrows`, by[odd.starts.ids[0]]);
  odd.endless.forEach(l => err(`every run goes back from ${arrow(l)} every time, so none gets past it; write a smaller share, or add max: 3`, l));
  odd.astray.forEach(l => err(`${nm(l.from)} sends work back to ${nm(l.to)}, but no run has been there by then, so the extra round does not count`, l));
  odd.again.forEach(l => err(`the arrow from ${arrow(l)} leads to something that has had its turn. To send work back write: ${l.from} back ${l.to} p: ${l.a.p || '20%'}. If ${nm(l.to)} does something new, make that a step: step next "What it does" by: ${by[l.to].a.by || l.to}`, l));
  odd.unsure.filter(l => !said(l) && by[l.from].kind !== 'gate').forEach(l => warn(`the map does not say how often work goes back from ${arrow(l)}; write p: 20%, or p: unknown`, l, add(l, 'p: unknown')));
  if (R.main.total) odd.idle.forEach(l => warn(`going back from ${arrow(l)} repeats nothing that has a time; put the ct: on the steps that are done again`, l));
  const stops = [...new Set(R.paths.filter(p => !p.end && p.items.length).map(p => p.items[p.items.length - 1].to))];
  if (stops.length) warn(`a run can stop after ${list(stops.map(nm))} without an end; lead it to an end line, such as: end finished "Finished" status: done`, by[stops[0]]);
  if (R.cut) warn('there are more than 1,024 ways through this map, and the times count the 1,024 most common ones; move some gates into a map of their own with drill:');

  // ---- maps inside this one ----
  missing.forEach(f => err(`drill map not found: ${f}`, g.nodes.find(n => n.a.drill === f)));
  const reach = id => { const seen = new Set([id]), todo = [id]; while (todo.length) for (const l of ways(todo.pop())) if (!seen.has(l.to)) { seen.add(l.to); todo.push(l.to); } return [...seen]; };
  for (const n of g.nodes) {
    const file = F[n.id].drill, c = children[file], m = maps[file]; if (!c || (n.kind !== 'step' && unseen.includes(n.id) && !n.a.drill)) continue;
    const stands = !unseen.includes(n.id), stated = !stands ? 0 : mins(n.a.ct) + sum(g.links.filter(l => l.to === n.id && isFlow(l) && (l.type === 'runs' || QUIET.includes(by[l.from].kind))).map(l => mins(l.a.ct)));
    if (stated && c.expected.clock && Math.abs(stated - c.expected.clock) > Math.max(1, stated * .25)) err(`${nm(n.id)} says ${fmt(stated)} but ${file} adds to ${fmt(c.expected.clock)}; drop the ct: and let it roll up`, n, n.a.ct && swap(n, `ct: ${n.a.ct}`, ''));
    if (!stands && n.kind !== 'step' && does(n.id).length > 1 && c.main.total) note(`the time in ${file} does not count here, because ${nm(n.id)} does ${does(n.id).length} steps; put drill: on the step it belongs to`, n);
    // what the inner map loses has to end somewhere on this one, after the step that contains it
    const drops = c.paths.filter(p => p.end && p.end.status === 'dropped');
    if (stands && drops.length && !reach(n.id).some(id => by[id].kind === 'end' && by[id].a.status === 'dropped')) err(`${file} drops work ("${drops[0].end.name}"), but nothing after ${nm(n.id)} shows it; add a gate with a way to an end with status: dropped`, n);
    const inner = m && n.a.drill ? check(m, { icons }).filter(x => x.level === 'error').length : 0; if (inner) err(`${file} has ${inner} error${inner > 1 ? 's' : ''} of its own; run flowform check on it`, n);
  }

  // ---- compared with today ----
  if (base) {
    const gone = base.g.nodes.filter(n => ['step', 'gate', 'end'].includes(n.kind) && !by[n.id]);
    if (gone.length) note(`gone since ${g.baseline}: ${gone.map(n => `${n.kind} "${n.name}"`).join(', ')}`);
    if (base.g.unit && g.unit && base.g.unit !== g.unit) warn(`${g.baseline} counts one ${base.g.unit} and this map one ${g.unit}, so their times cannot be compared`);
  }

  // ---- what the numbers rest on ----
  const numbers = [...g.nodes, ...g.links].flatMap(x => ['ct', 'wait', 'rework', 'p', 'times', 'people', 'batch', 'cost', 'max'].filter(k => x.a[k] && x.a[k] !== 'unknown').map(k => ({ x, v: x.a[k] }))), guesses = numbers.filter(q => guess(q.v)), open = numbers.filter(q => !guess(q.v) && !q.x.a.source);
  if (guesses.length) note(`${guesses.length} number${guesses.length > 1 ? 's are' : ' is'} marked ? as an estimate; confirm with the people who do the work`);
  if (open.length && open.length < numbers.length - guesses.length) note(`${open.length} of ${numbers.length} numbers have neither a source: nor a ?, the first on line ${open[0].x.line}`);
  if (R.ways > R.paths.length) note(`${R.ways} ways through this map; the time table shows the ${R.paths.length} most common ones, and the averages count all of them`);
  if (R.load && (R.load.staff || Object.keys(R.load.cost).length)) note(`a ${R.load.per} adds up to ${[R.load.staff && `${labour(R.load.staff)} of people's work`, money(R.load.cost)].filter(Boolean).join(' and ')}`);
  const rank = { error: 0, warn: 1, note: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level] || (a.line || 0) - (b.line || 0));
}
module.exports = { check, near };
