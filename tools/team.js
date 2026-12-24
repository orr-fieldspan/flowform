// Who does the work, on a map and in every map inside it. An agent is one job, a hat that somebody wears: what runs it and which
// model it uses are facts about the job, so Claude Code can wear six hats, and three of those can think with Gemini.
const { facts, same, linkKey, AGENTS, FLOW } = require('./parse.js');
const PEOPLE = ['person', 'role'], uniq = l => [...new Set(l)];

// top: a level of nest.js, or the comparison of two. minutes(level) says how long each participant works in one run.
// Returns one entry for every job: { at, name, kind, runtime, model, minutes, nodes, inside, ... }. `at` is the way to its line
// ("manager/reader"), `nodes` are the pieces of the picture that show it: the agent itself, the steps it does, or both.
function team(top, minutes = () => ({})) {
  const jobs = new Map(), walk = (lv, pre, way) => {
    const F = facts(lv.g), was = lv.from && facts(lv.from.g), spent = minutes(lv.to || lv), before = lv.from ? minutes(lv.from) : {}, st = lv.status || {};
    for (const n of lv.g.nodes) {
      const agent = AGENTS.includes(n.kind); if (!agent && !PEOPLE.includes(n.kind)) continue;
      const f = F[n.id], o = was && was[n.id], steps = lv.g.nodes.filter(s => s.kind === 'step' && s.a.by === n.id), alone = lv.g.links.some(l => [l.from, l.to].includes(n.id)) || !steps.length;
      const nodes = [...(alone ? [pre + n.id] : []), ...steps.map(s => pre + s.id)], key = `${agent} ${same(n.name)}`, met = jobs.get(key);
      // somebody who is also in the map inside is still the same somebody
      if (met) { met.nodes = uniq([...met.nodes, ...nodes]); met.runtime ??= f.runtime; met.model ??= f.model; continue; }
      jobs.set(key, {
        at: pre + n.id, id: n.id, name: n.name, kind: n.kind, agent, node: n, role: n.a.role, goal: n.a.goal, limits: f.limits, runtime: f.runtime, model: f.model, nodes, steps: steps.map(s => pre + s.id), inside: way,
        minutes: spent[n.id] || 0, mark: st['n:' + n.id] || (steps.length && steps.every(s => st['n:' + s.id] === 'added') ? 'added' : null),
        ...(o && st['n:' + n.id] !== 'added' && { was: { runtime: o.runtime, model: o.model, minutes: before[n.id] || 0 } }),
        opens: [n, ...steps].filter(x => lv.inside && lv.inside[x.id] && lv.inside[x.id].g.nodes.length).map(x => pre + x.id),
      });
    }
    for (const [id, m] of Object.entries(lv.inside || {})) walk(m, pre + id + '/', [...way, (lv.g.nodes.find(n => n.id === id) || { name: id }).name]);
  };
  walk(top, '', []); return [...jobs.values()];
}

// The jobs that share a runtime or a model, the largest group first and those without one last: [{ key, id, name, jobs }]
function shares(jobs, k = 'runtime') {
  const out = new Map();
  for (const j of jobs) if (j.agent) { const t = j[k], key = t ? same(t.name) : ''; if (!out.has(key)) out.set(key, { key, id: t && t.id, name: t ? t.name : '', jobs: [] }); out.get(key).jobs.push(j); }
  return [...out.values()].sort((a, b) => !a.key - !b.key || b.jobs.length - a.jobs.length);
}

module.exports = { team, shares };
