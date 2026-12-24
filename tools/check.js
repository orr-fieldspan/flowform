// What a map must get right before anyone is asked to trust it. Returns [{ level: 'error' | 'warn', text }].
const { guess, mins, share, fmt } = require('./time.js'), { FLOW } = require('./parse.js');
const isFlow = l => FLOW.includes(l.type);
function check({ g, R, children, missing }) {
  const out = [], err = t => out.push({ level: 'error', text: t }), warn = t => out.push({ level: 'warn', text: t }), by = Object.fromEntries(g.nodes.map(n => [n.id, n]));
  if (!g.title) warn('no title');
  for (const n of g.nodes) {
    const outs = g.links.filter(l => isFlow(l) && l.from === n.id);
    if (n.kind === 'gate') {
      if (outs.length < 2) err(`gate "${n.name}" needs at least two ways out`);
      const s = outs.map(l => share(l.a.p)), sum = s.reduce((a, b) => a + (b || 0), 0);
      if (sum > 1.005 || (s.every(x => x != null) && Math.abs(sum - 1) > .005)) err(`gate "${n.name}": shares add to ${(sum * 100).toFixed(1)}%, not 100%`);
      outs.filter(l => !l.a.p).forEach(l => warn(`gate "${n.name}": way to "${by[l.to].name}" has no share; write p: 40% or p: unknown`));
    }
    if (n.kind === 'end' && outs.length) err(`end "${n.name}" has work after it`);
    if (n.kind === 'step' && !n.a.by) err(`step "${n.name}" has no performer; add by:`);
    if (n.a.step === 'check' || n.a.step === 'judge') warn(`"${n.name}": step: ${n.a.step} is deprecated; put review: ${n.a.step === 'check' ? 'rule' : 'human'} on the step or link that is reviewed`);
    if (n.kind === 'agent' && n.a.mode === 'deterministic') err(`"${n.name}" is scripted, so it is a system; agent means AI that decides`);
    if (n.kind === 'agent' && !n.a.limits) warn(`agent "${n.name}" has no limits:; say what it may not do alone`);
    if (n.kind === 'person' && (/\(\d+\)|\b(team|rota)\b/i.test(n.name) || n.a.holders)) warn(`"${n.name}" is a seat or a group; use role`);
    const c = children[n.a.drill];
    if (c) {
      const stated = mins(n.a.ct) || g.links.filter(l => l.to === n.id).map(l => mins(l.a.ct)).find(Boolean);
      if (stated && Math.abs(stated - c.expected.work) > Math.max(1, stated * .25)) err(`"${n.name}" says ${fmt(stated)} but ${n.a.drill} adds to ${fmt(c.expected.work)}; drop the ct and let it roll up`);
      const drops = c.paths.filter(p => p.end && p.end.status === 'dropped');
      if (drops.length && !g.nodes.some(m => m.kind === 'end' && m.a.status === 'dropped')) err(`${n.a.drill} drops work ("${drops[0].end.name}") but this map does not show it`);
    }
  }
  missing.forEach(f => err(`drill map not found: ${f}`));
  R.missed.forEach(l => err(`time on "${by[l.from].name}" to "${by[l.to].name}" is not reached from the start, so it is not counted`));
  for (const l of g.links) if (l.type === 'runs' && ['person', 'role'].includes(by[l.to].kind)) warn(`"${by[l.from].name}" runs a person; use assigns or asks`);
  // where a run stops without an end, and who stands beside the work
  for (const id of new Set(R.paths.filter(p => !p.end && p.items.length).map(p => p.items[p.items.length - 1].to))) warn(`a run stops at "${by[id].name}"; say what comes next, or add an end for this outcome`);
  const at = id => g.links.filter(l => l.from === id || l.to === id), starts = g.nodes.some(n => n.kind === 'trigger');
  if (g.links.length) for (const n of g.nodes) {
    if (!at(n.id).length) { if (!['item', 'resource'].includes(n.kind) && !g.nodes.some(m => m.a.by === n.id) && !g.links.some(l => l.a.via === n.id)) warn(`"${n.name}" is not connected to anything`); }
    else if (starts && !['trigger', 'item', 'resource'].includes(n.kind) && at(n.id).some(l => l.from === n.id && isFlow(l)) && !at(n.id).some(l => l.to === n.id) && !R.missed.some(l => l.from === n.id)) warn(`nothing leads to "${n.name}"`);
  }
  const g2 = [...g.nodes.map(n => n.a), ...g.links.map(l => l.a)].flatMap(a => [a.ct, a.wait, a.rework, a.p]).filter(guess).length;
  if (g2) out.push({ level: 'note', text: `${g2} number${g2 > 1 ? 's are' : ' is'} marked ? as an estimate; confirm with the people who do the work` });
  return out;
}
module.exports = { check };
