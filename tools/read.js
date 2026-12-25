// A map as facts, for agents and programs that do not look at the picture.
//   read(m)        what files.js loads -> everything the map says, with short names resolved and the sums worked out
//   tell(o)        the same in words
//   brief(o, id)   what one participant has to know: goal, limits, what it does, where work comes from and where it goes
// What the author wrote stays as written ("ct": "10m..15m"); what the tools worked out is a number of minutes.
const { facts, shared, carried, byId, endsAs, ACTORS, AGENTS, FLOW, DATA, KEYS, linkKey, points, items, address } = require('./parse.js'), { fmt, labour, money, sums, pct, volume } = require('./time.js'), { list, using } = require('./words.js'), { days } = require('./nodes.js');
const HOW = { hand: 'hands on to', event: 'starts', wait: 'waits for', runs: 'runs', calls: 'calls', assigns: 'assigns work to', asks: 'asks', escalate: 'escalates to', money: 'pays', checks: 'checks', reads: 'reads', writes: 'writes to', rework: 'sends back to' };
const STATE = { 'as-is': 'as it works today', proposed: 'a proposal' }, NUMBERS = ['ct', 'wait', 'times', 'parallel', 'people', 'batch', 'cost', 'income', 'source', 'channel', 'review'];
const pick = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)));
const some = (a, keys) => Object.fromEntries(keys.filter(k => a[k]).map(k => [k, a[k]])), round = n => +n.toFixed(2);

function read(m) {
  const { g, R } = m, by = byId(g.nodes), F = facts(g), S = shared(g, F), zone = byId(g.zones, z => z.name);
  const spent = w => pick({ total: round(w.total), work: round(w.work), wait: round(w.wait), cost: Object.keys(w.cost || {}).length ? w.cost : null, income: Object.keys(w.income || {}).length ? w.income : null });
  const arrow = (l, to = l.to) => pick({ how: HOW[l.type], to, words: l.label, share: l.a.p ?? l.a.rework, max: l.a.max, back: l.type === 'rework' || undefined, ...some(l.a, NUMBERS), via: l.a.via, data: l.a.data });
  // in the order of a run: the numbers on the picture, then whatever has none
  const no = Object.fromEntries(g.links.map(l => [linkKey(l), R.order[linkKey(l)]])), first = id => Math.min(...g.links.map(l => (l.from === id && no[linkKey(l)] ? parseFloat(no[linkKey(l)]) : l.to === id && no[linkKey(l)] ? parseFloat(no[linkKey(l)]) + .5 : Infinity)));
  const does = id => g.nodes.filter(n => n.kind === 'step' && n.a.by === id).map(n => n.id), acts = g.nodes.filter(n => ACTORS.includes(n.kind));
  const who = n => {
    const f = F[n.id], outs = g.links.filter(l => l.from === n.id), agent = AGENTS.includes(n.kind);
    return pick({
      id: n.id, kind: n.kind, name: n.name, role: n.a.role, goal: n.a.goal, instructions: n.a.instructions, limits: n.a.limits, uses: f.uses, way: agent ? points(n.a.how) : undefined, links: agent ? items(n.a.instructions).map(address) : undefined,
      runtime: agent ? (f.runtime || {}).name : undefined, model: (f.model || {}).name, on: zone[f.on] || f.on, as: f.as, inside: n.a.drill, mode: n.a.mode, api: n.a.api, holders: n.a.holders, data: n.a.data,
      does: does(n.id), arrows: outs.map(l => arrow(l)), checkedBy: g.links.filter(l => l.type === 'checks' && l.to === n.id).map(l => l.from),
    });
  };
  const place = z => `${z.name}${z.region ? ` (${z.region})` : ''}`;
  const used = [...S.runtime, ...S.model].map(t => t.id);
  const steps = g.nodes.filter(n => ['trigger', 'step', 'gate'].includes(n.kind)).map((n, i) => [first(n.id), i, n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , n]) => {
    const inner = m.children[F[n.id].drill];
    return pick({ id: n.id, kind: n.kind, name: n.name, by: n.a.by, role: n.a.role, ...some(n.a, NUMBERS), mode: n.a.mode, limits: n.a.limits, way: points(n.a.how), links: items(n.a.instructions).map(address), status: n.a.status, inside: F[n.id].drill, insideTakes: inner && n.kind === 'step' ? spent({ ...inner.expected, total: inner.expected.clock + inner.expected.wait }) : null, next: g.links.filter(l => l.from === n.id).map(l => arrow(l)) });
  });
  const ends = g.nodes.filter(n => n.kind === 'end').map(n => { const ps = R.paths.filter(p => p.end && p.end.id === n.id), most = ps.length && ps.reduce((a, b) => (b.mass > a.mass ? b : a)); return pick({ id: n.id, name: n.name, status: endsAs(n), share: ps.length && ps.every(p => p.share != null) ? +ps.reduce((s, p) => s + p.share, 0).toFixed(4) : null, ...(most ? spent(most) : { never: true }) }); });
  const whose = k => { const names = new Set(R.paths.flatMap(p => p[k])); return g.nodes.filter(n => names.has(n.name)).map(n => n.id); };
  return pick({
    title: g.title, state: g.state, unit: g.unit, units: g.units, volume: g.volume, language: g.language, source: g.source, baseline: g.baseline, file: m.file,
    run: R.main.total || R.main.end ? { ...spent(R.main), end: R.main.end && R.main.end.id } : null, average: R.average ? spent(R.average) : null,
    // what all runs of a day, a week or a month add up to; whose work has no time on the map; and what the map calls unknown, the wait
    // before a step or the cost of one: with any of them a total is the least that it can be
    all: R.load && sums(R.load).length ? pick({ per: R.load.per, runs: R.load.n, people: +R.load.staff.toFixed(2), cost: money(R.load.cost) && R.load.cost, income: money(R.load.income) && R.load.income }) : null,
    noTime: whose('untimed'), unknownWait: whose('unwaited'), unknownCost: whose('unpriced'),
    agents: acts.filter(n => AGENTS.includes(n.kind)).map(who), people: acts.filter(n => ['person', 'role'].includes(n.kind)).map(who),
    others: acts.filter(n => !AGENTS.includes(n.kind) && !['person', 'role'].includes(n.kind) && !(used.includes(n.id) && !does(n.id).length && !g.links.some(l => [l.from, l.to].includes(n.id)))).map(who),
    shared: pick({ runtime: S.runtime, model: S.model }), data: carried(g, F).map(d => pick({ kinds: d.data, from: d.from.id, to: d.to.id, leaves: d.out && place(d.out), reaches: d.into && place(d.into), channel: d.link.a.channel })), steps, ends,
  });
}

// ---- in words ----
const minutes = t => `${fmt(t.total)}${t.work && t.wait ? `, of which ${labour(t.work)} is work and ${fmt(t.wait)} is waiting` : t.wait ? ' of waiting' : ' of work'}${t.cost || t.income ? `, and it ${[t.cost && `costs ${money(t.cost)}`, t.income && `brings in ${money(t.income)}`].filter(Boolean).join(' and ')}` : ''}`;
const every = o => byId([...(o.agents || []), ...(o.people || []), ...(o.others || []), ...(o.steps || []), ...(o.ends || [])]);
const spell = a => [a.mode === 'deterministic' && 'by a fixed rule', a.ct && (a.ct === 'unknown' ? 'work time unknown' : `${a.ct} of work`), a.times && `${a.times} times`, a.parallel && `${a.parallel} at once`, a.people && `${a.people} people together`, a.batch && `for ${a.batch} in one go`, a.wait && (/^until\b/i.test(a.wait) ? `after waiting ${days(a.wait)}` : `after a wait of ${a.wait === 'unknown' ? 'unknown length' : a.wait}`), a.cost && (a.cost === 'unknown' ? 'cost unknown' : `costs ${a.cost}`), a.income && `brings in ${a.income}`, a.channel && `by ${a.channel}`, a.review && `checked by a ${a.review}`].filter(Boolean).join(', ');
// the words on an arrow are the work itself, out of a gate the answer, and on any other arrow a remark
const goes = (x, all, from = {}) => { const n = all[x.to] || {}, gate = from.kind === 'gate' && x.words, work = x.how === HOW.hand && x.words && !gate, extra = [x.share && (x.share === 'unknown' ? 'nobody knows how often' : `${x.share} of the time`), x.max && `${x.max} rounds at most`, spell(x)].filter(Boolean).join(', '); return `${gate ? `${x.words}: ${x.back ? 'back to' : x.how === HOW.hand ? 'on to' : x.how}` : work ? `hands on "${x.words}" to` : x.how} ${x.to}${n.name ? ` "${n.name}"` : ''}${n.status && n.kind === undefined ? ` (end: ${n.status})` : ''}${x.words && !gate && !work ? `: ${x.words}` : ''}${extra ? ` (${extra})` : ''}`; };
const setup = a => [a.runtime && `runs on ${a.runtime}`, a.model && `uses ${a.model}`, a.on && `in ${a.on}`, a.as && `with the login of ${a.as}`].filter(Boolean).join(', ');
// how somebody does the job: what they can use, what they go through and where that is written down
const manner = a => [a.uses && `can use: ${using(a.uses).join(', ')}`, a.way && `how: ${a.way.map((p, i) => `${i + 1}. ${p.text}`).join(' ')}`, a.links && `instructions: ${a.links.map(where).join(', ')}`], where = l => l.href || l.file || l.name;

function tell(o) {
  const all = every(o), out = [`${o.title || 'A process'}${STATE[o.state] ? `, ${STATE[o.state]}` : ''}.${o.unit ? ` One run is one ${o.unit}.` : ''}${o.volume ? ` ${o.volume}.` : ''}`];
  if (o.run) out.push(`One run takes ${minutes(o.run)}${(o.ends || []).length > 1 && o.run.end ? ` when it ends at "${all[o.run.end].name}"` : ''}.${o.all ? ` A ${o.all.per} adds up to ${list(sums({ ...o.all, staff: o.all.people }), 'and')}.` : ''}`);
  const named = ids => list(ids.map(id => `${id} "${all[id].name}"`), 'and');
  if (o.noTime) out.push(`No time on the map for ${named(o.noTime)}, so the totals leave that work out.`);
  if (o.unknownWait) out.push(`Nobody knows how long the work waits before ${named(o.unknownWait)}, so it takes longer than the totals say.`);
  if (o.unknownCost) out.push(`Nobody knows what ${named(o.unknownCost)} costs, so a run costs more than the total says.`);
  const block = (name, rows) => rows && rows.length && out.push('', name, ...rows);
  const line = a => [`- ${a.id} "${a.name}"${a.kind === 'agent' || a.kind === 'role' ? '' : ` (${a.kind})`}`, a.role, a.goal && `goal: ${a.goal}`, a.limits && `limits: ${a.limits}`, setup(a), ...manner(a),  a.data && `${a.data} data`, a.does && `does: ${a.does.join(', ')}`, a.checkedBy && `checked by ${a.checkedBy.join(', ')}`, a.inside && `more in ${a.inside}`].filter(Boolean).join('; ');
  // arrows of an actor that belong to no step stand under it
  const full = a => [line(a), ...(a.arrows || []).map(x => `    ${goes(x, all)}`)];
  block('Agents', (o.agents || []).flatMap(full)); block('People', (o.people || []).flatMap(full)); block('Systems, data and others', (o.others || []).flatMap(full));
  const S = o.shared || {}; block('Shared', [...(S.runtime || []).filter(t => t.agents.length > 1).map(t => `- ${t.name} runs ${list(t.agents, 'and')}`), ...(S.model || []).filter(t => t.agents.length > 1).map(t => `- ${t.name} is the model of ${list(t.agents, 'and')}`)]);
  block('Data', (o.data || []).map(d => `- ${list(d.kinds, 'and')} data goes from ${d.from} to ${d.to}${d.channel ? ` by ${d.channel}` : ''}${d.reaches && d.leaves !== d.reaches ? `, ${d.leaves ? `from ${d.leaves} ` : ''}to ${d.reaches}` : d.reaches ? `, inside ${d.reaches}` : ''}`));
  block('Steps', (o.steps || []).flatMap(s => [`- ${s.id} "${s.name}"${s.kind === 'step' ? '' : ` (${s.kind})`}${[s.by && ` by ${s.by}`, spell(s), s.role, ...manner(s), s.insideTakes && `${minutes(s.insideTakes)}, see ${s.inside}`].filter(Boolean).map((t, i) => (i || !s.by ? ', ' : '') + t).join('')}`, ...(s.next || []).map(x => `    ${goes(x, all, s)}`)]));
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
  const comes = to => into(to).filter(x => x.how !== HOW.checks).sort((a, b) => !!a.back - !!b.back).map(x => `${work(x) ? `"${work(x)}" comes from` : x.back ? 'comes back from' : 'comes from'} ${name(x.from)}${x.words && (x.how !== HOW.hand || x.from.kind === 'gate') ? `: ${x.words}` : ''}${x.share ? ` (${x.share})` : ''}`);
  const watch = [...new Set([id, ...mine.map(s => s.id)].flatMap(to => into(to).filter(x => x.how === HOW.checks).map(x => x.from.id)))];
  // The questions that are theirs to answer: a gate with their name in by:, or one right after their step that nobody else decides.
  const gates = (o.steps || []).filter(s => s.kind === 'gate' && (s.by ? s.by === id : s.mode !== 'deterministic' && mine.some(m => (m.next || []).some(x => x.to === s.id && !x.back))));
  const decides = gates.map(s => ({ id: s.id, question: s.name, answers: (s.next || []).map(x => x.words || (all[x.to] || {}).name) }));
  // An agent also has to know who sees its work after it, which ends it can reach without that, and whom to give a case it cannot do.
  const ai = AGENTS.includes(me.kind), team = [...(o.people || []), ...(o.others || []).filter(a => a.kind === 'external')].map(a => a.id), seenBy = [], unseen = [], been = new Set();
  const follow = s => { for (const x of s.next || []) { const to = all[x.to]; if (x.back || !to || been.has(x.to) || ![HOW.hand, HOW.event, HOW.runs, HOW.assigns, HOW.escalate].includes(x.how)) continue; been.add(x.to); if (team.includes(to.by || to.id) || to.review === 'human') seenBy.push(pick({ who: team.includes(to.by || to.id) ? to.by || to.id : undefined, step: team.includes(to.id) ? undefined : to.id })); else if (to.kind) follow({ next: to.next || to.arrows }); else unseen.push(to.id); } };
  if (ai) { const last = mine.filter(s => s.review === 'human'); last.forEach(s => seenBy.push({ step: s.id })); [{ next: me.arrows }, ...mine.filter(s => !last.includes(s))].forEach(follow); }
  const stuck = [...new Set([me, ...mine].flatMap(s => (s.next || s.arrows || []).filter(x => x.how === HOW.escalate).map(x => x.to)))];
  return { ...me, ...pick({ checkedBy: watch, decides, seenBy, endsUnseen: unseen, whenStuck: stuck }), process: o.title, state: o.state, unit: o.unit, volume: o.volume, comesIn: into(id).map(x => pick({ ...x, from: x.from.id, to: undefined })), steps: mine.map(s => ({ ...s, comesIn: into(s.id).map(x => pick({ ...x, from: x.from.id, to: undefined })) })), text: [
    `You are "${me.name}" in the process "${o.title || 'without a title'}"${STATE[o.state] ? `, ${STATE[o.state]}` : ''}.${o.unit ? ` One run is one ${o.unit}.` : ''}${o.volume ? ` ${o.volume}.` : ''}`,
    ...[me.role && `What you are here for: ${me.role}.`, me.goal && `Your goal: ${me.goal}.`, me.limits && `Your limits: ${me.limits}.`, setup(me) && `Your setup: ${setup(me)}.`, me.links && `Your instructions: ${me.links.map(where).join(', ')}`, me.uses && `What you can use: ${using(me.uses).join(', ')}.${me.uses.said === 'listed' ? ' Nothing else.' : ''}`, (o.data || []).some(d => d.to === id) && `Data you get: ${list([...new Set((o.data || []).filter(d => d.to === id).map(d => `${list(d.kinds, 'and')} data from ${name(all[d.from] || { id: d.from, name: d.from })}`))], 'and')}.`, watch.length && `Your work is checked by ${list(watch.map(x => name(all[x])), 'and')}.`].filter(Boolean),
    ...(me.way ? ['', 'How you do it', ...me.way.map((p, i) => `${i + 1}. ${p.text}`)] : []),
    ...(comes(id).length ? ['', 'Work reaches you', ...comes(id).map(t => `- ${t}`)] : []),
    ...(mine.length ? ['', 'What you do', ...mine.flatMap(s => [`- ${s.id} "${s.name}"${[spell(s), s.role, s.limits && `limits: ${s.limits}`, s.inside && `step by step in ${s.inside}`].filter(Boolean).map(t => `, ${t}`).join('')}`, ...comes(s.id).map(t => `    ${t}`), ...(s.way || []).map((p, i) => `    ${i + 1}. ${p.text}`), ...(s.links ? [`    instructions: ${s.links.map(where).join(', ')}`] : []), ...(s.next || []).flatMap(x => onward(x, '        ').map((t, i) => (i ? t : `    then ${t}`)))])] : []),
    ...(decides.length ? ['', 'What you decide', ...decides.map(d => `- ${d.id} "${d.question}"${d.answers.length ? `: answer ${list(d.answers.map(t => `"${t}"`))}` : ''}`)] : []),
    ...((me.arrows || []).length ? ['', 'What you use, start and hand on', ...me.arrows.flatMap(x => onward(x, '    ').map((t, i) => (i ? t : `- ${t}`)))] : []),
    ...(ai ? ['', 'After you', ...seenBy.map(x => `- ${x.who ? `${all[x.who].name} sees it${x.step ? ` in ${name(all[x.step]).replace(/ \([^()]*\)$/, '')}` : ''}` : `a person signs off ${name(all[x.step])}`}`), ...unseen.map(e => `- no person sees it before ${name(all[e])}`), `- when a case fits none of this, stop and give it to ${stuck.length ? list(stuck.map(x => name(all[x]))) : 'a person'}`] : []),
  ].join('\n') };
}
module.exports = { read, tell, brief };
