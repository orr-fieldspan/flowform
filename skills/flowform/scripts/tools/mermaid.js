const { ACTORS, FLOW, byId } = require('./parse.js');

// Mermaid reserves words such as "end" and reads #...; as an entity even inside quotes.
const label = s => s.replace(/[#&<>"|`%]/g, c => `#${c.charCodeAt(0)};`);

function mermaid(g) {
  const nodes = byId(g.nodes), lines = ['flowchart LR'];
  const actor = n => n.kind === 'step' && n.a.by !== 'nobody' && ACTORS.includes(nodes[n.a.by]?.kind) ? n.a.by : n.id;
  for (const n of g.nodes) {
    if (actor(n) === n.id) lines.push(`  f_${n.id}["${label(n.name)}"]`);
  }
  for (const l of g.links) {
    if (!FLOW.includes(l.type) && l.type !== 'rework') continue;
    const words = l.label ? `|"${label(l.label)}"|` : '';
    lines.push(`  f_${actor(nodes[l.from])} -->${words} f_${actor(nodes[l.to])}`);
  }
  return lines.join('\n');
}

module.exports = { mermaid };
