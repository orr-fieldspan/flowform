// What a document has to hold before it can claim a profile (SPEC.md, section 4). A claim that is not met is a mistake.
const some = o => !!o && Object.keys(o).length > 0, list = o => Object.entries(o || {});
const steps = d => list(d.procedures).flatMap(([, p]) => p.steps || []), kinds = (d, k) => list(d.participants).filter(([, p]) => p.kind === k);
const guess = v => /\?\s*$|^\s*unknown\s*$/i.test(String(v));

// every number with nothing behind it: no source of its own, on its line or for the whole document, and not marked as a guess
const COUNTS = ['ct', 'wait', 'times', 'parallel', 'people', 'batch', 'cost', 'income', 'share', 'rework', 'yield', 'volume', 'amount', 'max', 'rate'];
function loose(d) {
  const out = [], look = (where, x) => { for (const k of COUNTS) { const v = x[k]; if (v == null || x.source || (typeof v === 'object' ? v.source || guess(v.value) : guess(v))) continue; out.push(`${k} of ${where}`); } };
  if (d.source) return out;
  for (const [id, p] of list(d.participants)) look(id, p);
  for (const s of steps(d)) { look(s.id, s); for (const [way, b] of list(s.branches)) if (typeof b === 'object') look(`${s.id}, way ${way}`, b); }
  for (const e of d.edges || []) look(`${e.from} to ${e.to}`, e);
  return out;
}

const NEEDS = {
  cx: d => ['procedures', 'handoffs', 'disclosure', 'evals', 'outcomes'].filter(k => !some(d[k])).map(k => `there are no ${k}`),
  improvement: d => [!d.state && !some(d.states) && 'it does not say whether it shows today or a proposal: state', !d.unit && !some(d.work_items) && 'it does not say what one run handles: unit',
    ...loose(d).map(t => `the ${t} has no source and is not marked as a guess`)].filter(Boolean),
  assurance: d => {
    const a = d.assurance || {}, models = kinds(d, 'model'), stops = kinds(d, 'role').filter(([, r]) => (r.authority || []).includes('stop')).map(([id]) => id);
    const limits = [...list(d.participants), ...list(d.procedures)].flatMap(([, x]) => x.action_limits || []);
    return [
      ...['owner', 'risk_class', 'ai_act_role', 'dora_critical', 'subprocessors', 'lawful_basis', 'retention', 'no_training', 'incidents', 'kill_switch'].filter(k => a[k] === undefined).map(k => `assurance has no ${k}`),
      !(d.release || {}).signature && 'the release is not signed: release.signature', !some((d.disclosure || {}).first_contact) && 'nobody says at first contact that this is AI: disclosure.first_contact',
      ...limits.filter(l => l.report === 'none').map(l => `${l.action} is done without a report`), !stops.length && 'no role can stop an agent: authority: [stop]',
      ...steps(d).filter(s => s.oversight && !stops.includes(s.by)).map(s => `${s.id} is an oversight point, and ${s.by || 'nobody'} cannot stop anything`),
      ...models.filter(([, m]) => !m.version).map(([id]) => `model ${id} is not pinned to a version`),
      ...[...kinds(d, 'agent'), ...kinds(d, 'supervisor')].filter(([, x]) => !some((((d.participants || {})[x.route] || {}).fallback))).map(([id]) => `${id} has no route with a fallback for its model`),
    ].filter(Boolean);
  },
};
// { missing: ["cx: there are no evals"], open: ["voice"] } where open lists the claims that no tool can check yet
function claims(d) {
  const has = d.profiles || [];
  return { missing: has.filter(p => NEEDS[p]).flatMap(p => NEEDS[p](d).map(t => `${p}: ${t}`)), open: has.filter(p => !NEEDS[p]) };
}
module.exports = { claims };
