// What a map says to one of its performers: what starts each of their steps, what they use, what they never do alone, and who gets the result.
// An agent can load the card as its brief, and a person can read it as a job description. Everything on it comes from the map.
const { tool } = require('./where.js'), { all, an } = require('./words.js');
const { FLOW } = tool('parse.js'), { fmt, mins, guess } = tool('time.js');

const GROUPS = [['agent', 'AI agents', 'AI agent'], ['supervisor', 'AI that watches', 'AI that watches others'], ['model', 'AI models', 'AI model'], ['system', 'Software and fixed rules', 'Software with fixed rules'], ['role', 'People', 'A seat in the business'], ['person', 'People', 'A person'], ['external', 'Outside', 'Outside the business']];
const DOES = GROUPS.map(g => g[0]), q = t => `"${t}"`;

// everyone who does something: with a step of their own, or by standing on an arrow that moves the work
function performers(m) {
  const steps = n => m.g.nodes.filter(s => s.kind === 'step' && s.a.by === n.id), acts = n => m.g.links.some(l => FLOW.includes(l.type) && (l.from === n.id || l.to === n.id));
  return m.g.nodes.filter(n => DOES.includes(n.kind)).map(n => ({ n, steps: steps(n).length ? steps(n) : acts(n) ? [n] : [] })).filter(x => x.steps.length);
}

function facts(m, s) {
  const { g, byId } = m, who = n => (n.a.by ? byId[n.a.by].name : null), one = g.unit || 'run', time = v => fmt(mins(v)) + (guess(v) ? ' (an estimate)' : ''), flow = l => FLOW.includes(l.type);
  const named = n => (n.kind === 'step' && who(n) ? `${q(n.name)} (${who(n)})` : n.name), hands = l => (l.label ? q(l.label) : ''), mine = n => n.a.by && n.a.by === s.a.by;
  // through a gate the reader needs the question and the answer, not the diamond
  const into = (l, seen = []) => {
    const p = byId[l.from];
    if (p.kind === 'gate' && !seen.includes(p.id)) { const b = g.links.filter(x => flow(x) && x.to === p.id).map(x => byId[x.from].name); return `the answer to ${q(p.name)} is ${q(l.label || s.name)}${b.length ? `, after ${all(b.map(q))}` : ''}`; }
    if (p.kind === 'trigger') return `${q(p.name)}${p.a.role ? ` (${p.a.role})` : ''}`;
    return `${mine(p) ? `you have done ${q(p.name)}` : `${named(p)} is done`}${hands(l) ? `, and you get ${hands(l)}` : ''}`;
  };
  const out = (l, deep = 0) => {
    const t = byId[l.to], give = hands(l);
    if (t.kind === 'gate' && deep < 2) return `it depends on ${q(t.name)}\n${g.links.filter(x => flow(x) && x.from === t.id).map(x => `${'  '.repeat(deep + 1)}- ${x.label || byId[x.to].name}: ${out(x, deep + 1)}`).join('\n')}`;
    if (t.kind === 'end') return `${q(t.name)}, ${t.a.status === 'dropped' ? `where the ${one} just stops and nobody picks it up` : t.a.status === 'aside' ? `where the ${one} is set aside on purpose` : `and the ${one} is finished`}`;
    if (t.kind === 'step') return mine(t) ? `go on with ${q(t.name)}` : `${named(t)}${give && !deep ? `, with your ${give}` : ''}`;
    return `${t.name}${give ? ` gets ${give}` : ''}`;
  };
  const data = type => g.links.filter(l => l.from === s.id && l.type === type).map(l => { const t = byId[l.to]; return `${q(t.name)}${l.label ? `: ${l.label}` : t.a.role ? `: ${t.a.role}` : ''}`; });
  const next = g.links.filter(l => l.from === s.id && flow(l)), checked = next.map(l => byId[l.to]).filter(n => n.a.review === 'human' && !mine(n)), back = g.links.filter(l => l.type === 'rework');
  const f = [
    ['Starts when', g.links.filter(l => l.to === s.id && flow(l)).map(l => into(l))],
    ['Also when', back.filter(l => l.to === s.id).map(l => `${q(byId[l.from].name)} sends it back${l.label ? `: ${q(l.label)}` : ''}`)],
    ['Look up', data('reads')], ['Use', data('calls')],
    ['Detail', s.kind === 'step' ? [s.a.role, s.a.channel && `by ${s.a.channel}`].filter(Boolean) : []],
    ['Limits', s.kind === 'step' ? [s.a.limits].filter(Boolean) : []],
    ['Save', data('writes')],
    ['Your sign-off', s.a.review === 'human' ? ['nothing goes on before you have said yes'] : []],
    ['Send it back', back.filter(l => l.from === s.id).map(l => `to ${q(byId[l.to].name)}${l.label ? ` when it is ${q(l.label)}` : ''}`)],
    ['Then', next.map(l => out(l))],
    ['Checked by', checked.map(n => `${who(n) || n.name}, before it goes any further`)],
    ['Time', [s.a.ct && `${time(s.a.ct)} of work`, s.a.wait && `it lies there ${time(s.a.wait)} first`].filter(Boolean)],
    ['Inside', [s.a.drill && `this step has a map of its own: ${s.a.drill}`].filter(Boolean)],
  ];
  return { step: s.id, name: s.name, ...Object.fromEntries(f.filter(x => x[1].length).map(([k, v]) => [k, v])) };
}

function job(m, id) {
  const { g } = m, list = performers(m), state = g.state === 'proposed' ? 'proposed, not in use yet' : 'as it works today', about = `${q(g.title)} (${state})`;
  if (!id) return {
    map: g.title, state: g.state, unit: g.unit,
    jobs: list.map(({ n, steps }) => ({ id: n.id, name: n.name, kind: n.kind, ...(n.a.limits ? { limits: n.a.limits } : {}), steps: steps.map(s => s.name) })),
  };
  const x = list.find(y => y.n.id === id) || list.find(y => y.n.name.toLowerCase() === String(id).toLowerCase());
  if (!x) throw new Error(`Nobody called "${id}" does anything in ${q(g.title)}. Those who do: ${list.map(y => y.n.id).join(', ') || 'nobody'}`);
  const kind = GROUPS.find(k => k[0] === x.n.kind)[2];
  return { map: g.title, state: g.state, unit: g.unit, id: x.n.id, name: x.n.name, kind: x.n.kind, is: `${kind} in ${about}. One run is one ${g.unit || 'case'}.`, ...(x.n.a.role ? { about: x.n.a.role } : {}), ...(x.n.a.limits ? { limits: x.n.a.limits } : {}), steps: x.steps.map(s => facts(m, s)) };
}

function text(m, id) {
  const j = job(m, id);
  if (!id) {
    const w = Math.max(...j.jobs.map(x => x.id.length)) + 2, v = Math.max(...j.jobs.map(x => x.name.length)) + 2, seen = new Set(), out = [`Who does what in "${j.map}"`];
    for (const [, head] of GROUPS) {
      const kinds = GROUPS.filter(k => k[1] === head).map(k => k[0]), here = j.jobs.filter(x => kinds.includes(x.kind));
      if (seen.has(head) || !here.length) continue;
      seen.add(head); out.push(`\n${head}`, ...here.map(x => `  ${x.id.padEnd(w)}${x.name.padEnd(v)}${x.steps.join('; ')}`));
    }
    const a = j.jobs.find(x => x.kind === 'agent') || j.jobs[0];
    return [...out, a ? `\nOne of them as a job card: job <map> ${a.id}` : ''].join('\n').trimEnd();
  }
  const ai = ['agent', 'supervisor', 'model'].includes(j.kind), out = [`# ${j.name}`, '', j.is];
  if (j.about) out.push('', j.about.charAt(0).toUpperCase() + j.about.slice(1) + '.');
  if (j.limits) out.push('', `**Limits:** ${j.limits}.`);
  j.steps.forEach((s, i) => {
    out.push('', `## ${s.name === j.name ? 'What it does' : `${j.steps.length > 1 ? `${i + 1}. ` : ''}${s.name}`}`);
    for (const [k, v] of Object.entries(s)) if (!['step', 'name'].includes(k)) out.push(`- **${k}:** ${v.join(k === 'Starts when' ? '; or ' : '; ')}`);
  });
  // what the map leaves open is said out loud, so that nobody fills it in on their own
  const way = j.steps.some(s => s['Checked by'] || JSON.stringify(s.Then || '').includes('it depends'));
  out.push('', `${ai ? (way ? 'When none of these ways fits, stop and ask a person. ' : 'The map does not say what to do with a case you cannot handle: stop and ask a person. ') : ''}Every other step belongs to somebody else.`);
  return out.join('\n');
}
module.exports = { job, text, performers };
