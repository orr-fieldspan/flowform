// Who does the work, on a map and in every map inside it. An agent is one job, a hat that somebody wears: what runs it and which
// model it uses are facts about the job, so Claude Code can wear six hats, and three of those can think with Gemini.
const { facts, same, byId, linkKey, ACTORS, AGENTS } = require('./parse.js'), { performer } = require('./walk.js');
const PEOPLE = ['person', 'role'], TYPE = k => (AGENTS.includes(k) ? 'job' : PEOPLE.includes(k) ? 'people' : k === 'external' ? 'outside' : 'tool'), uniq = l => [...new Set(l)];

// top: a level of nest.js, or the comparison of two. minutes(level) says how long each participant works in one run.
// Returns one entry for everybody: { type, at, name, kind, runtime, model, uses, way, links, minutes, nodes, inside, ... }, with uses,
// way and links as facts() in parse.js gives them: how somebody does the job. type is 'job' for an agent,
// 'people', or, for whoever else does a step by itself, 'tool' or 'outside'. `at` is the way to its line ("manager/reader"), `nodes`
// are the pieces of the picture that show it: the one who does it, the steps it does, or both. A lead has its helpers in `crew`, and
// each of them has the lead in `boss`, all by their `at`: an arrow says `runs` or `assigns` between them.
function team(top, minutes = () => ({})) {
  const jobs = new Map(), ties = [], walk = (lv, pre, way) => {
    const F = facts(lv.g), was = lv.from && facts(lv.from.g), spent = minutes(lv.to || lv), before = lv.from ? minutes(lv.from) : {}, st = lv.status || {};
    for (const n of lv.g.nodes) {
      const type = TYPE(n.kind), steps = lv.g.nodes.filter(s => s.kind === 'step' && s.a.by === n.id); if (!ACTORS.includes(n.kind) || (!steps.length && ['tool', 'outside'].includes(type))) continue;
      const f = F[n.id], o = was && was[n.id], alone = lv.g.links.some(l => [l.from, l.to].includes(n.id)) || !steps.length;
      const nodes = [...(alone ? [pre + n.id] : []), ...steps.map(s => pre + s.id)], key = `${type} ${same(n.name)}`, met = jobs.get(key);
      // somebody who is also in the map inside is still the same somebody
      if (met) { met.nodes = uniq([...met.nodes, ...nodes]); met.runtime ??= f.runtime; met.model ??= f.model; met.uses ??= f.uses; met.way ??= f.way; met.links ??= f.links; continue; }
      jobs.set(key, {
        type, at: pre + n.id, id: n.id, name: n.name, kind: n.kind, node: n, role: n.a.role, goal: n.a.goal, limits: f.limits, runtime: f.runtime, model: f.model, uses: f.uses, way: f.way, links: f.links, nodes, steps: steps.map(s => pre + s.id), inside: way,
        minutes: spent[n.id] || 0, mark: st['n:' + n.id] || (steps.length && steps.every(s => st['n:' + s.id] === 'added') ? 'added' : null),
        ...(o && st['n:' + n.id] !== 'added' && { was: { runtime: o.runtime, model: o.model, uses: o.uses, minutes: before[n.id] || 0 } }),
        opens: [n, ...steps].filter(x => lv.inside && lv.inside[x.id] && lv.inside[x.id].g.nodes.length).map(x => pre + x.id),
      });
    }
    const by = byId(lv.g.nodes), who = id => { const p = by[id] && performer(by, by[id]); return p && `${TYPE(p.kind)} ${same(p.name)}`; };
    for (const l of lv.g.links) if (['runs', 'assigns'].includes(l.type) && st['l:' + linkKey(l)] !== 'removed') ties.push([who(l.from), who(l.to)]);
    for (const [id, m] of Object.entries(lv.inside || {})) walk(m, pre + id + '/', [...way, (lv.g.nodes.find(n => n.id === id) || { name: id }).name]);
  };
  walk(top, '', []); for (const j of jobs.values()) j.crew = [];
  for (const [a, b] of ties) { const x = jobs.get(a), y = jobs.get(b); if (!x || !y || x === y || x.crew.includes(y.at)) continue; x.crew.push(y.at); y.boss ??= x.at; }
  return [...jobs.values()];
}

// The jobs that share a runtime or a model, or, with 'uses', something they can open; a job stands with each of its tools then. The
// largest group first and those without one last: [{ key, id, name, jobs }]
function shares(jobs, k = 'runtime') {
  const out = new Map();
  for (const j of jobs) if (j.type === 'job') for (const t of k === 'uses' ? (j.uses && j.uses.all.length ? j.uses.all : [null]) : [j[k]]) { const key = t ? same(t.name) : ''; if (!out.has(key)) out.set(key, { key, id: t && t.id, name: t ? t.name : '', jobs: [] }); out.get(key).jobs.push(j); }
  return [...out.values()].sort((a, b) => !a.key - !b.key || b.jobs.length - a.jobs.length);
}

module.exports = { team, shares };
