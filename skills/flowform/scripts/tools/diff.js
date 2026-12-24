// What a change did to a map: both versions as one map, what became of each part of it, and the changes in words.
// status: 'n:<node>' and 'l:<link>' -> added, removed or changed; 'd:<node>' and 'w:<link>' -> what changed, in a few words.
// An agent that only stands on the steps it does shows its changes there: another model, other limits, a new goal.
// marks: which steps of the run are new or changed, for the time rows
const { linkKey, byId, facts, shared, items } = require('./parse.js'), { drawn } = require('./layout.js'), { KIND, show } = require('./nodes.js'), { list } = require('./words.js');
const HINTS = ['at', 'icon', 'tint', 'fg', 'image', 'initials', 'scale'], TAKEN = ['runtime', 'model', 'on', 'as', 'limits', 'drill']; // only looks; what a step takes from its agent, and an agent from what runs it
const real = a => Object.fromEntries(Object.entries(a).filter(([k]) => !HINTS.includes(k)));
const WORD = { ct: 'work', wait: 'waiting', p: 'share', rework: 'sent back', by: 'done by', on: 'runs in', role: 'task', holders: 'people', drill: 'map inside', as: 'login', api: 'API', mode: 'way of deciding', step: 'kind of step', status: 'ending', load: 'in use', orchestrator: 'conductor', via: 'goes through', mark: 'milestone', runtime: 'run by', goal: 'goal', instructions: 'instructions', how: 'way of working', tools: 'tools', times: 'times', parallel: 'at once', people: 'people together', batch: 'done together', max: 'most rounds' };
const SAYS = { hand: 'hands to', event: 'starts', wait: 'waits before', escalate: 'escalates to', money: 'pays', rework: 'sends back to', assigns: 'assigns', writes: 'writes to', calls: 'uses' };

function diff(a, b) {
  // changes: [mark, words, the part of the picture that shows it, what the words are about when that is somebody else, the keys that differ]
  const S = {}, changes = [], U = { ...b, title: b.title || a.title, zones: [...b.zones], nodes: [], links: [] }, index = l => Object.fromEntries(l);
  const an = byId(a.nodes), bn = byId(b.nodes), nm = id => (bn[id] || an[id] || { name: id }).name, place = id => (U.zones.find(z => z.id === id) || { name: id }).name;
  for (const z of a.zones) if (!U.zones.some(x => x.id === z.id)) U.zones.push(z);
  const say = (k, v) => (v == null ? 'none' : ['by', 'via', 'as', 'runtime', 'model'].includes(k) ? (v === 'nobody' ? v : nm(v)) : k === 'on' ? place(v) : ['how', 'role', 'goal', 'limits', 'tools', 'instructions'].includes(k) ? v : show(v)); // a question is no guess
  // the list tells old and new; the picture has room for one or two short facts
  const full = (k, x, y) => `${WORD[k] || k} ${say(k, x)} → ${say(k, y)}`;
  const brief = (k, x, y) => {
    const p = say(k, x).replace(/ est\.$/, '');
    // the new value stands on the map, so it is the old one that is missing
    if (['holders', 'times', 'parallel', 'people', 'batch'].includes(k)) return `was ${p === 'none' ? 1 : p}${k === 'holders' ? '' : ` ${WORD[k]}`}`;
    if (k === 'runtime') return x == null ? 'now on ' + say(k, y) : `ran on ${p}`;
    if (k === 'role') return x == null ? '' : `was "${p.length > 40 ? p.slice(0, 38).replace(/\W*\w*$/, '') + '…' : p}"`;
    // what somebody can do now and could not before is what a reviewer has to see
    if (k === 'tools') { const [a, b] = [x, y].map(v => (/^(none|unknown)$/i.test(v || '') ? [] : items(v))), more = b.filter(t => !a.includes(t)), less = a.filter(t => !b.includes(t)); return [more.length && `can now use ${list(more, 'and')}`, less.length && `can no longer use ${list(less, 'and')}`].filter(Boolean).join(', ') || (y == null ? 'no more tools' : `tools: ${y}`); }
    if (x == null) return ['ct', 'wait', 'p', 'rework', 'cost'].includes(k) ? 'new number' : `new ${WORD[k] || k}`;
    if (['ct', 'p', 'model', 'cost'].includes(k)) return `was ${p}`;
    if (k === 'wait') return y == null ? `no longer waits ${p}` : `waited ${p}`;
    if (k === 'rework') return `was ${p} redone`;
    if (k === 'by') return `was done by ${p}`;
    return `${y == null ? 'no more' : 'other'} ${WORD[k] || k}`;
  };
  const FIRST = ['ct', 'wait', 'p', 'by', 'tools', 'runtime', 'model'], differ = (x, y) => [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => x[k] !== y[k]).sort((p, q) => FIRST.indexOf(q) - FIRST.indexOf(p));
  const what = n => `${n.name} (${KIND[n.kind].replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())})`;

  // What the picture shows of a node is more than its own line says: a step also tells who does it, what runs them and their limits.
  const fa = facts(a), fb = facts(b), team = shared(b, fb), seen = new Set([...drawn(a), ...drawn(b)].map(n => n.id)), word = (f, k) => (f[k] && f[k].name ? f[k].name : f[k]);
  const sight = (n, map, f, same) => { const p = same && map[n.a.by], own = real(n.a), all = { ...(p && !seen.has(p.id) ? { goal: p.a.goal, role: p.a.role, instructions: p.a.instructions, how: p.a.how, tools: p.a.tools, cost: p.a.cost } : {}), ...own }; for (const k of TAKEN) all[k] = word(f[n.id], k); return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined)); };
  for (const n of b.nodes) {
    U.nodes.push(n); const o = an[n.id], key = 'n:' + n.id;
    if (!o) { S[key] = 'added'; changes.push(['+', what(n), key]); continue; }
    const x = real(o.a), y = real(n.a), told = [], short = [], parts = [...(o.name !== n.name ? ['name'] : []), ...(o.kind !== n.kind ? ['kind'] : []), ...differ(x, y)];
    if (o.name !== n.name) { told.push(`was called "${o.name}"`); short.push(`was "${o.name}"`); }
    if (o.kind !== n.kind) { told.push(`${KIND[o.kind]} → ${KIND[n.kind]}`); short.push(`was: ${KIND[o.kind]}`); }
    for (const k of differ(x, y)) told.push(full(k, x[k], y[k]));
    // a product that has no tile of its own is named together with the agents it serves
    const serves = !seen.has(n.id) && ['runtime', 'model'].map(k => [k, team[k].find(t => t.id === n.id)]).find(q => q[1]), who = serves ? serves[1].agents : [n.id], at = b.nodes.find(s => seen.has(s.id) && (who.includes(s.id) || who.includes(s.a.by)));
    if (told.length && serves) { const names = list(who.map(nm), 'and'); changes.push(['~', o.name === n.name ? `${n.name}, ${serves[0] === 'model' ? 'the model of' : 'which runs'} ${names}: ${told.join('; ')}` : `${names} now ${serves[0] === 'model' ? (who.length > 1 ? 'use' : 'uses') : who.length > 1 ? 'run on' : 'runs on'} ${n.name}, before that ${o.name}${told.length > 1 ? `; ${told.slice(1).join('; ')}` : ''}`, 'n:' + (at || n).id, key, parts]); }
    else if (told.length) changes.push(['~', `${n.name}: ${told.join('; ')}`, 'n:' + (at || n).id, key, parts]);
    // with somebody else doing it, what they bring along is no news of its own
    const same = o.a.by === n.a.by, p = same && an[n.a.by] && bn[n.a.by], u = sight(o, an, fa, same), v = sight(n, bn, fb, same), keys = differ(u, v).filter(k => same || !TAKEN.includes(k) || x[k] !== y[k]);
    if (p && !seen.has(p.id) && an[p.id].name !== p.name) short.push(`${p.name} was called "${an[p.id].name}"`);
    for (const k of keys) short.push(brief(k, u[k], v[k]));
    if (short.length) { S[key] = 'changed'; S['d:' + n.id] = short.filter(Boolean).slice(0, 2).join(', '); }
  }
  for (const n of a.nodes) if (!bn[n.id]) { U.nodes.push(n); S['n:' + n.id] = 'removed'; changes.push(['−', what(n), 'n:' + n.id]); }

  const al = index(a.links.map(l => [linkKey(l), l])), bl = index(b.links.map(l => [linkKey(l), l])), tell = l => `${nm(l.from)} ${SAYS[l.type] || l.type} ${nm(l.to)}`;
  for (const l of b.links) {
    U.links.push(l); const k = linkKey(l), o = al[k], key = 'l:' + k;
    if (!o) { S[key] = 'added'; changes.push(['+', tell(l) + (l.label ? `, "${l.label}"` : ''), key]); continue; }
    const keys = differ(o.a, l.a), named = (o.label || '') !== (l.label || ''); if (!keys.length && !named) continue;
    S[key] = 'changed'; S['w:' + k] = [...keys.map(q => brief(q, o.a[q], l.a[q])), ...(named && o.label ? [`was "${o.label}"`] : [])].slice(0, 2).join(', ');
    changes.push(['~', `${tell(l)}: ${[...(named ? [`"${o.label || 'no words'}" → "${l.label || 'no words'}"`] : []), ...keys.map(q => full(q, o.a[q], l.a[q]))].join('; ')}`, key, key, [...(named ? ['label'] : []), ...keys]]);
  }
  for (const l of a.links) if (!bl[linkKey(l)]) { U.links.push(l); S['l:' + linkKey(l)] = 'removed'; changes.push(['−', tell(l) + (l.label ? `, "${l.label}"` : ''), 'l:' + linkKey(l)]); }
  // somebody who only performs steps is drawn on them; when the steps changed hands, the old hands do not appear by themselves
  U.hidden = U.nodes.filter(n => !seen.has(n.id)).map(n => n.id);
  return { union: U, status: S, changes };
}
// A repeat that got rarer shortens every step inside it, which does not make those steps new: they are compared per turn.
function marks(A, B) {
  const was = byId(), out = byId(); for (const p of A.paths) for (const [id, x] of rows(p)) was[id] = x;
  for (const p of B.paths) for (const [id, x] of rows(p)) { const o = was[id]; if (!o) out[id] = 'added'; else if (o.doer !== x.doer || Math.abs(o.ct / o.times - x.ct / x.times) > .01 || Math.abs(o.wait / o.turns - x.wait / x.turns) > .01) out[id] = 'changed'; }
  return out;
}
// Where the work of a row happens: at the beginning of an arrow that has a time of its own, or at the end
const spot = x => (x.link && x.ct && x.link.a.ct && x.link.type !== 'runs' ? x.from : x.to);
// The rows of a way, each with a name of its own. A step is the same whichever arrow leads to it. For everybody else it is the arrow
// that tells what they do, and one arrow can have two rows: the work of its sender, and that of its receiver.
const rows = p => { const seen = byId(); return p.steps.map(x => { const at = spot(x), id = x.kind === 'step' || x.doer !== at ? at : x.key || x.to, n = (seen[id] = (seen[id] || 0) + 1); return [n > 1 ? `${id}#${n}` : id, x]; }); };
module.exports = { diff, marks, rows, spot };
