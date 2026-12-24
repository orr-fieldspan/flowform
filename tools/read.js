// A map as facts, for agents and programs that do not look at the picture.
//   read(m)        what files.js loads -> everything the map says, with short names resolved and the sums worked out
//   tell(o)        the same in words
//   brief(o, id)   what one participant has to know: goal, limits, what it does, where work comes from and where it goes
// What the author wrote stays as written ("ct": "10m..15m"); what the tools worked out is a number of minutes.
const { facts, shared, ACTORS, AGENTS, FLOW, DATA, KEYS, linkKey } = require('./parse.js'), { fmt, labour, money, pct, volume } = require('./time.js'), { list } = require('./words.js');
const HOW = { hand: 'hands on to', event: 'starts', wait: 'waits for', runs: 'runs', calls: 'calls', assigns: 'assigns work to', asks: 'asks', escalate: 'escalates to', money: 'pays', checks: 'checks', reads: 'reads', writes: 'writes to', rework: 'sends back to' };
const STATE = { 'as-is': 'as it works today', proposed: 'a proposal' }, NUMBERS = ['ct', 'wait', 'times', 'parallel', 'people', 'batch', 'cost', 'source', 'channel', 'review'];
const pick = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)));
const some = (a, keys) => Object.fromEntries(keys.filter(k => a[k]).map(k => [k, a[k]])), round = n => +n.toFixed(2);

function read(m) {
  const { g, R } = m, by = Object.fromEntries(g.nodes.map(n => [n.id, n])), F = facts(g), S = shared(g, F), zone = Object.fromEntries(g.zones.map(z => [z.id, z.name]));
  const spent = w => pick({ total: round(w.total), work: round(w.work), wait: round(w.wait), cost: Object.keys(w.cost || {}).length ? w.cost : null });
  const arrow = (l, to = l.to) => pick({ how: HOW[l.type], to, words: l.label, share: l.a.p ?? l.a.rework, max: l.a.max, back: l.type === 'rework' || undefined, ...some(l.a, NUMBERS), via: l.a.via });
  // in the order of a run: the numbers on the picture, then whatever has none
  const no = Object.fromEntries(g.links.map(l => [linkKey(l), R.order[linkKey(l)]])), first = id => Math.min(...g.links.map(l => (l.from === id && no[linkKey(l)] ? parseFloat(no[linkKey(l)]) : l.to === id && no[linkKey(l)] ? parseFloat(no[linkKey(l)]) + .5 : Infinity)));
  const does = id => g.nodes.filter(n => n.kind === 'step' && n.a.by === id).map(n => n.id), acts = g.nodes.filter(n => ACTORS.includes(n.kind));
  const who = n => {
    const f = F[n.id], outs = g.links.filter(l => l.from === n.id), agent = AGENTS.includes(n.kind);
    return pick({
      id: n.id, kind: n.kind, name: n.name, role: n.a.role, goal: n.a.goal, instructions: n.a.instructions, limits: n.a.limits,
      runtime: agent ? (f.runtime || {}).name : undefined, model: (f.model || {}).name, on: zone[f.on] || f.on, as: f.as, inside: n.a.drill, mode: n.a.mode, api: n.a.api, holders: n.a.holders,
      does: does(n.id), arrows: outs.map(l => arrow(l)), checkedBy: g.links.filter(l => l.type === 'checks' && l.to === n.id).map(l => l.from),
    });
  };
  const used = [...S.runtime, ...S.model].map(t => t.id);
  const steps = g.nodes.filter(n => ['trigger', 'step', 'gate'].includes(n.kind)).map((n, i) => [first(n.id), i, n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , n]) => {
    const inner = m.children[F[n.id].drill];
    return pick({ id: n.id, kind: n.kind, name: n.name, by: n.a.by, role: n.a.role, ...some(n.a, NUMBERS), mode: n.a.mode, limits: n.a.limits, status: n.a.status, inside: F[n.id].drill, insideTakes: inner && n.kind === 'step' ? spent({ ...inner.expected, total: inner.expected.clock + inner.expected.wait }) : null, next: g.links.filter(l => l.from === n.id).map(l => arrow(l)) });
  });
  const ends = g.nodes.filter(n => n.kind === 'end').map(n => { const ps = R.paths.filter(p => p.end && p.end.id === n.id), most = ps.length && ps.reduce((a, b) => (b.mass > a.mass ? b : a)); return pick({ id: n.id, name: n.name, status: n.a.status || 'done', share: ps.length && ps.every(p => p.share != null) ? +ps.reduce((s, p) => s + p.share, 0).toFixed(4) : null, ...(most ? spent(most) : { never: true }) }); });
  return pick({
    title: g.title, state: g.state, unit: g.unit, volume: g.volume, source: g.source, baseline: g.baseline, file: m.file,
    run: R.main.total || R.main.end ? { ...spent(R.main), end: R.main.end && R.main.end.id } : null, average: R.average ? spent(R.average) : null,
    agents: acts.filter(n => AGENTS.includes(n.kind)).map(who), people: acts.filter(n => ['person', 'role'].includes(n.kind)).map(who),
    others: acts.filter(n => !AGENTS.includes(n.kind) && !['person', 'role'].includes(n.kind) && !(used.includes(n.id) && !does(n.id).length && !g.links.some(l => [l.from, l.to].includes(n.id)))).map(who),
    shared: pick({ runtime: S.runtime, model: S.model }), steps, ends,
  });
}

// ---- in words ----
const minutes = t => `${fmt(t.total)}${t.work && t.wait ? `, of which ${labour(t.work)} is work and ${fmt(t.wait)} is waiting` : t.wait ? ' of waiting' : ' of work'}${t.cost ? `, and it costs ${money(t.cost)}` : ''}`;
const every = o => Object.fromEntries([...(o.agents || []), ...(o.people || []), ...(o.others || []), ...(o.steps || []), ...(o.ends || [])].map(x => [x.id, x]));
const spell = a => [a.mode === 'deterministic' && 'by a fixed rule', a.ct && `${a.ct} of work`, a.times && `${a.times} times`, a.parallel && `${a.parallel} at once`, a.people && `${a.people} people together`, a.batch && `for ${a.batch} in one go`, a.wait && `after a wait of ${a.wait}`, a.cost, a.channel && `by ${a.channel}`, a.review && `checked by a ${a.review}`].filter(Boolean).join(', ');
// the words on an arrow are the work itself, out of a gate the answer, and on any other arrow a remark
const goes = (x, all, from = {}) => { const n = all[x.to] || {}, gate = from.kind === 'gate' && x.words, work = x.how === HOW.hand && x.words && !gate, extra = [x.share && (x.share === 'unknown' ? 'nobody knows how often' : `${x.share} of the time`), x.max && `${x.max} rounds at most`, spell(x)].filter(Boolean).join(', '); return `${gate ? `${x.words}: ${x.back ? 'back to' : x.how === HOW.hand ? 'on to' : x.how}` : work ? `hands on "${x.words}" to` : x.how} ${x.to}${n.name ? ` "${n.name}"` : ''}${n.status && n.kind === undefined ? ` (end: ${n.status})` : ''}${x.words && !gate && !work ? `: ${x.words}` : ''}${extra ? ` (${extra})` : ''}`; };
const setup = a => [a.runtime && `runs on ${a.runtime}`, a.model && `uses ${a.model}`, a.on && `in ${a.on}`, a.as && `with the login of ${a.as}`].filter(Boolean).join(', ');

function tell(o) {
  const all = every(o), out = [`${o.title || 'A process'}${STATE[o.state] ? `, ${STATE[o.state]}` : ''}.${o.unit ? ` One run is one ${o.unit}.` : ''}${o.volume ? ` ${o.volume}.` : ''}`];
  if (o.run) out.push(`One run takes ${minutes(o.run)}${(o.ends || []).length > 1 && o.run.end ? ` when it ends at "${all[o.run.end].name}"` : ''}.`);
  const block = (name, rows) => rows && rows.length && out.push('', name, ...rows);
  const line = a => [`- ${a.id} "${a.name}"${a.kind === 'agent' || a.kind === 'role' ? '' : ` (${a.kind})`}`, a.role, a.goal && `goal: ${a.goal}`, a.limits && `limits: ${a.limits}`, setup(a), a.instructions && `instructions: ${a.instructions}`, a.does && `does: ${a.does.join(', ')}`, a.checkedBy && `checked by ${a.checkedBy.join(', ')}`, a.inside && `more in ${a.inside}`].filter(Boolean).join('; ');
  // arrows of an actor that belong to no step stand under it
  const full = a => [line(a), ...(a.arrows || []).map(x => `    ${goes(x, all)}`)];
  block('Agents', (o.agents || []).flatMap(full)); block('People', (o.people || []).flatMap(full)); block('Systems, data and others', (o.others || []).flatMap(full));
  const S = o.shared || {}; block('Shared', [...(S.runtime || []).filter(t => t.agents.length > 1).map(t => `- ${t.name} runs ${list(t.agents, 'and')}`), ...(S.model || []).filter(t => t.agents.length > 1).map(t => `- ${t.name} is the model of ${list(t.agents, 'and')}`)]);
  block('Steps', (o.steps || []).flatMap(s => [`- ${s.id} "${s.name}"${s.kind === 'step' ? '' : ` (${s.kind})`}${[s.by && ` by ${s.by}`, spell(s), s.role, s.insideTakes && `${minutes(s.insideTakes)}, see ${s.inside}`].filter(Boolean).map((t, i) => (i || !s.by ? ', ' : '') + t).join('')}`, ...(s.next || []).map(x => `    ${goes(x, all, s)}`)]));
  block('Ends', (o.ends || []).map(e => `- ${e.id} "${e.name}" (${e.status})${e.never ? ': no run gets there' : `${e.share == null ? '' : `: ${pct(e.share)} of the runs`}${e.total ? `, ${fmt(e.total)}` : ''}`}`));
  return out.join('\n');
}

function brief(o, id) {
  const all = every(o), me = [...(o.agents || []), ...(o.people || []), ...(o.others || [])].find(a => a.id === id); if (!me) throw new Error(`flowform: nobody on this map is called ${id}; use ${list([...(o.agents || []), ...(o.people || []), ...(o.others || [])].map(a => a.id))}`);
  const mine = (o.steps || []).filter(s => s.by === id), into = to => [...(o.steps || []).map(s => [s, s.next]), ...[...(o.agents || []), ...(o.people || []), ...(o.others || [])].map(a => [a, a.arrows])].flatMap(([from, xs]) => (xs || []).filter(x => x.to === to).map(x => ({ ...x, from })));
  const name = x => `${x.id} "${x.name}"${x.by && all[x.by] ? ` (${all[x.by].name})` : ''}`;
  // where an arrow leads, and behind a gate every answer with where that leads
  const done = x => (all[x.to] && all[x.to].by && all[x.to].by !== id ? `, done by ${all[all[x.to].by] ? all[all[x.to].by].name : all[x.to].by}` : '');
  const onward = (x, pad) => [`${goes(x, all)}${done(x)}`, ...(all[x.to] && all[x.to].kind === 'gate' && !x.back ? (all[x.to].next || []).map(y => `${pad}${y.words ? 'if ' : ''}${goes(y, all, all[x.to])}${done(y)}`) : [])];
  // what comes out of a gate is what went into it
  const work = x => (x.how !== HOW.hand ? '' : x.from.kind !== 'gate' ? x.words : (into(x.from.id).find(y => y.how === HOW.hand && y.words && y.from.kind !== 'gate') || {}).words);
  const comes = to => into(to).sort((a, b) => !!a.back - !!b.back).map(x => `${work(x) ? `"${work(x)}" comes from` : x.back ? 'comes back from' : 'comes from'} ${name(x.from)}${x.words && (x.how !== HOW.hand || x.from.kind === 'gate') ? `: ${x.words}` : ''}${x.share ? ` (${x.share})` : ''}`);
  return { ...me, process: o.title, state: o.state, unit: o.unit, volume: o.volume, comesIn: into(id).map(x => pick({ ...x, from: x.from.id, to: undefined })), steps: mine.map(s => ({ ...s, comesIn: into(s.id).map(x => pick({ ...x, from: x.from.id, to: undefined })) })), text: [
    `You are "${me.name}" in the process "${o.title || 'without a title'}"${STATE[o.state] ? `, ${STATE[o.state]}` : ''}.${o.unit ? ` One run is one ${o.unit}.` : ''}${o.volume ? ` ${o.volume}.` : ''}`,
    ...[me.role && `What you are here for: ${me.role}.`, me.goal && `Your goal: ${me.goal}.`, me.limits && `Your limits: ${me.limits}.`, me.instructions && `Your instructions: ${me.instructions}`, setup(me) && `Your setup: ${setup(me)}.`, me.checkedBy && `Your work is checked by ${list(me.checkedBy.map(x => name(all[x])), 'and')}.`].filter(Boolean),
    ...(comes(id).length ? ['', 'Work reaches you', ...comes(id).map(t => `- ${t}`)] : []),
    ...(mine.length ? ['', 'What you do', ...mine.flatMap(s => [`- ${s.id} "${s.name}"${[spell(s), s.role, s.limits && `limits: ${s.limits}`, s.inside && `step by step in ${s.inside}`].filter(Boolean).map(t => `, ${t}`).join('')}`, ...comes(s.id).map(t => `    ${t}`), ...(s.next || []).flatMap(x => onward(x, '        ').map((t, i) => (i ? t : `    then ${t}`)))])] : []),
    ...((me.arrows || []).length ? ['', 'What you use, start and hand on', ...me.arrows.flatMap(x => onward(x, '    ').map((t, i) => (i ? t : `- ${t}`)))] : []),
  ].join('\n') };
}
module.exports = { read, tell, brief };
