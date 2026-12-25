// The map part of a document in the YAML model (schema/flowform.schema.json), made from the text form. Bindings, policies, evals
// and releases are added there. Names and numbers stay as they were written, so nothing gets more exact than it was.
const { ACTORS, FLOW, byId, items, points } = require('./parse.js');

const VIEW = ['at', 'icon', 'initials', 'image', 'tint', 'fg', 'scale'], EDGE = { hand: 'handoff', event: 'trigger', wait: 'handoff' }, SAME = { role: 'description', review: 'verify', p: 'share', rework: 'share' };
const pick = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length)));
// everything a line says, under the names the model has for it
function said(a, not = []) {
  const out = {};
  for (const [k, v] of Object.entries(a)) {
    if (VIEW.includes(k) || not.includes(k) || v === '') continue;
    if (k === 'api') out.interface = 'ui-only'; else if (k === 'data') out.data_classes = v.split(/\s*,\s*/).filter(Boolean); else if (k === 'how') out.how = points(v).map(p => p.text); else if (k === 'tools') out.tools = /^(none|unknown)$/i.test(v) ? v.toLowerCase() : items(v); else if (k === 'instructions' && items(v).length > 1) out.instructions = items(v); else if (k === 'orchestrator') out[k] = v === 'true'; else if (k === 'step') out.verify ??= v === 'judge' ? 'human' : 'rule'; else out[SAME[k] || k] = v;
  }
  const view = Object.fromEntries(VIEW.filter(k => a[k]).map(k => [k, a[k]]));
  return Object.keys(view).length ? { ...out, view } : out;
}
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'map';

function model(g, id = slug(g.title)) {
  const of = f => g.nodes.filter(f), map = byId, name = id.replace(/[^A-Za-z0-9_-]/g, '_').replace(/^(?=[^A-Za-z_])/, '_');
  const steps = of(n => ['step', 'gate', 'end'].includes(n.kind)).map(n => ({ id: n.id, type: { step: 'do' }[n.kind] || n.kind, ...(n.kind === 'gate' ? { kind: 'decision' } : {}), title: n.name, ...said(n.a), ...(n.kind === 'end' ? { status: n.a.status || 'done' } : {}) }));
  return pick({
    flowform: '0.0.2', id, title: g.title || undefined, ...pick(Object.fromEntries(['state', 'unit', 'units', 'volume', 'language', 'source', 'baseline'].map(k => [k, g[k] || undefined]))),
    zones: map(g.zones, z => pick({ name: z.name, kind: z.kind, region: z.region, source: z.source })),
    participants: map(of(n => ACTORS.includes(n.kind)), n => ({ kind: n.kind, name: n.name, ...said(n.a) })),
    triggers: map(of(n => n.kind === 'trigger'), n => ({ kind: 'event', name: n.name, ...said(n.a) })),
    procedures: steps.length ? { [name]: { steps } } : undefined,
    edges: g.links.map(l => ({ from: l.from, type: EDGE[l.type] || l.type, to: l.to, ...(l.label ? { label: l.label } : {}), ...said(l.a) })),
  });
}
module.exports = { model, slug };
