// What a change did to a map: both versions as one map, what became of each part of it, and the changes in words.
// status: 'n:<node>' and 'l:<link>' -> added, removed or changed; 'w:<link>' -> what changed about it, in a few words. For a node the
// picture shows the new value in its place and the old one beside it: 'o:<node>' -> { name, who, work, wait, price, limits } as they
// were, and 'p:<link>' -> the words of 'w:' that are about its share. What has no place on a tile is said in short sentences, one for each line of 'd:<node>'. What a reader has to see before all
// else has a place of its own, 'r:<node>' or 'r:<link>' -> { review, limits, as }: a person no longer signs off, a limit is gone, the
// login of somebody is used now.
// An agent that only stands on the steps it does shows its changes there: another model, other limits, a new goal.
// marks: which steps of the run are new or changed, for the time rows
const { linkKey, byId, facts, shared } = require('./parse.js'), { pct } = require('./time.js'), { drawn } = require('./layout.js'), { KIND, REVIEW, PEOPLE, show, days, pause, effort: labour, often, pick, checked, unbound } = require('./nodes.js'), { list } = require('./words.js'), { manner, counted } = require('./story.js');
const HINTS = ['at', 'icon', 'tint', 'fg', 'image', 'initials', 'scale'], TAKEN = ['runtime', 'model', 'on', 'as', 'limits', 'drill']; // only looks; what a step takes from its agent, and an agent from what runs it
const real = a => Object.fromEntries(Object.entries(a).filter(([k]) => !HINTS.includes(k)));
const WORD = { ct: 'work', wait: 'waiting', p: 'share', rework: 'sent back', by: 'done by', on: 'runs in', role: 'note', holders: 'people', drill: 'map inside', as: 'login', api: 'API', mode: 'way of deciding', step: 'kind of step', status: 'ending', load: 'in use', orchestrator: 'conductor', via: 'goes through', mark: 'milestone', runtime: 'run by', goal: 'goal', instructions: 'instructions', how: 'way of working', tools: 'tools', times: 'times', parallel: 'at once', people: 'people together', batch: 'done together', max: 'most rounds' };
const WORK = ['ct', 'times', 'parallel', 'people', 'batch'], lower = t => t.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase());
const SAYS = { hand: 'hands to', event: 'starts', wait: 'waits before', escalate: 'escalates to', money: 'pays', rework: 'sends back to', assigns: 'assigns', writes: 'writes to', calls: 'uses' };

function diff(a, b) {
  // changes: [mark, words, the part of the picture that shows it, what the words are about when that is somebody else, the keys that differ]
  const S = {}, changes = [], U = { ...b, title: b.title || a.title, zones: [...b.zones], nodes: [], links: [] }, index = l => Object.fromEntries(l);
  Object.defineProperty(U, 'before', { value: a }); // whose words can stand on the picture too, see tongue.js
  const an = byId(a.nodes), bn = byId(b.nodes), nm = id => (bn[id] || an[id] || { name: id }).name, place = id => (U.zones.find(z => z.id === id) || { name: id }).name;
  for (const z of a.zones) if (!U.zones.some(x => x.id === z.id)) U.zones.push(z);
  const say = (k, v) => (v == null ? 'none' : ['by', 'via', 'as', 'runtime', 'model'].includes(k) ? (v === 'nobody' ? v : nm(v)) : k === 'on' ? place(v) : ['how', 'role', 'goal', 'limits', 'tools', 'instructions'].includes(k) ? v : show(v)); // a question is no guess
  // the list tells old and new; beside an arrow there is room for one or two short facts
  const full = (k, x, y) => `${WORD[k] || k} ${say(k, x)} → ${say(k, y)}`;
  const brief = (k, x, y) => {
    const p = say(k, x).replace(/ est\.$/, '');
    if (x == null) return ['ct', 'wait', 'p', 'rework', 'cost'].includes(k) ? 'new number' : `new ${k === 'max' ? 'limit' : WORD[k] || k}`;
    // a share that was counted, 6/26, compares with one in percent only as a percentage
    if (k === 'p') return `was ${/%/.test(y || '') ? p.replace(/(\d+)\/(\d+)$/, (m, a, b) => pct(a / b)) : p}`;
    if (['ct', 'cost'].includes(k)) return `was ${p}`;
    if (k === 'wait') return y == null ? pause(p, true) : p === 'unknown' ? 'wait was unknown' : `waited ${days(p)}`;
    if (k === 'rework') return `was ${p} redone`;
    if (k === 'max') return y == null ? 'no limit any more' : `was at most ${p} times`;
    return `${y == null ? 'no more' : 'other'} ${WORD[k] || k}`;
  };
  // what is new about somebody and has no place of its own on the tile
  const LOUD = ['review', 'tools', 'runtime', 'model', 'goal', 'role', 'how', 'instructions', 'as', 'on'];
  const newly = (k, x, y) => {
    const p = say(k, x), q = say(k, y), turn = (now, no) => (y == null ? `${no} ${p}` : `${now} ${q}${x == null ? '' : `, was ${p}`}`), check = v => (pick(REVIEW, v) ? lower(REVIEW[v][0]) : show(v));
    if (k === 'review') return y == null ? `${check(x)} is gone` : x == null ? `${check(y)} is new` : `now ${check(y)}, was ${check(x)}`;
    if (k === 'runtime') return turn('now on', 'no longer on'); if (k === 'model') return turn('now with', 'no longer with'); if (k === 'on') return turn('now in', 'no longer in'); if (k === 'as') return `no longer uses the login of ${p}`;
    if (k === 'role') return y == null ? `no longer “${p}”` : `now “${q}”`; if (k === 'goal') return y == null ? 'no goal any more' : `new goal “${q}”`;
    if (k === 'status' && [x, y].some(v => ['done', 'dropped', 'aside'].includes(v))) return counted(x || 'done', y || 'done');
    if (k === 'drill') return y == null ? 'no map inside any more' : x == null ? 'a map inside is new' : 'another map inside';
    return y == null ? `no ${WORD[k] || k} any more` : `${WORD[k] || k} now ${q}${x == null ? '' : `, was ${p}`}`;
  };
  // the old numbers of how much work it is, as far as they changed
  const bare = v => (v ? show(v).replace(/ est\.$/, '') : ''), effort = (u, has) => [has('ct') && (bare(u.ct) || 'without a time'), (has('times') || has('parallel')) && (often({ times: u.times, parallel: u.parallel })[0] || 'done once'), has('people') && (often({ people: u.people })[0] || 'one person'), has('batch') && (often({ batch: u.batch })[0] || 'one at a time')].filter(Boolean).join(', ');
  const FIRST = ['ct', 'wait', 'p', 'by', 'tools', 'runtime', 'model'], differ = (x, y) => [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => x[k] !== y[k]).sort((p, q) => FIRST.indexOf(q) - FIRST.indexOf(p));
  const what = n => `${n.name} (${lower(KIND[n.kind])})`;

  // What the picture shows of a node is more than its own line says: a step also tells who does it, what runs them and their limits.
  const fa = facts(a), fb = facts(b), team = shared(b, fb), seen = new Set([...drawn(a), ...drawn(b)].map(n => n.id)), word = (f, k) => (f[k] && f[k].name ? f[k].name : f[k]);
  const sight = (n, map, f, same) => { const p = same && map[n.a.by], own = real(n.a), all = { ...(p && !seen.has(p.id) ? { goal: p.a.goal, role: p.a.role, instructions: p.a.instructions, how: p.a.how, tools: p.a.tools, cost: p.a.cost } : {}), ...own }; for (const k of TAKEN) all[k] = word(f[n.id], k); all.review = checked(n); delete all.step; return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined)); };
  // Where somebody signs off, in one version and not in the other. When as many begin as end, it has moved and is not lost.
  const signed = g => new Set([...g.nodes.filter(n => checked(n) === 'human').map(n => n.id), ...g.links.filter(l => l.a.review === 'human').map(linkKey)]), before = signed(a), after = signed(b), only = (p, q) => [...p].filter(k => !q.has(k)).length, fewer = only(before, after) > only(after, before);
  // a person who does the step looks at the work anyway
  const hand = (n, map) => PEOPLE.includes((map[n.a.by] || n).kind), unsigned = (k, n) => fewer && before.has(k) && !after.has(k) && !(n && hand(n, bn));
  const each = t => (unbound(t) ? [] : String(t || '').split(/\s*;\s*/).filter(Boolean)), login = (n, f) => f[n.id].as && nm(f[n.id].as), risk = (k, r) => { const own = Object.entries(r).filter(([, v]) => v); if (own.length) S['r:' + k] = Object.fromEntries(own); };
  for (const n of b.nodes) {
    U.nodes.push(n); const o = an[n.id], key = 'n:' + n.id;
    if (!o) { S[key] = 'added'; changes.push(['+', what(n), key]); const as = login(n, fb), who = n.a.by; risk(n.id, { as: !(who && an[who] && login(an[who], fa) === as) && as }); continue; }
    const x = real(o.a), y = real(n.a), told = [], short = [], old = {}, parts = [...(o.name !== n.name ? ['name'] : []), ...(o.kind !== n.kind ? ['kind'] : []), ...differ(x, y)];
    if (o.name !== n.name) { told.push(`was called "${o.name}"`); old.name = o.name; }
    if (o.kind !== n.kind) { told.push(`${KIND[o.kind]} → ${KIND[n.kind]}`); short.push(`was: ${KIND[o.kind]}`); }
    for (const k of differ(x, y)) if (say(k, x[k]) !== say(k, y[k])) told.push(full(k, x[k], y[k]));
    // a product that has no tile of its own is named together with the agents it serves
    const serves = !seen.has(n.id) && ['runtime', 'model'].map(k => [k, team[k].find(t => t.id === n.id)]).find(q => q[1]), who = serves ? serves[1].agents : [n.id], at = b.nodes.find(s => seen.has(s.id) && (who.includes(s.id) || who.includes(s.a.by)));
    if (told.length && serves) { const names = list(who.map(nm), 'and'); changes.push(['~', o.name === n.name ? `${n.name}, ${serves[0] === 'model' ? 'the model of' : 'which runs'} ${names}: ${told.join('; ')}` : `${names} now ${serves[0] === 'model' ? (who.length > 1 ? 'use' : 'uses') : who.length > 1 ? 'run on' : 'runs on'} ${n.name}, before that ${o.name}${told.length > 1 ? `; ${told.slice(1).join('; ')}` : ''}`, 'n:' + (at || n).id, key, parts]); }
    else if (told.length) changes.push(['~', `${n.name}: ${told.join('; ')}`, 'n:' + (at || n).id, key, parts]);
    // with somebody else doing it, what they bring along is no news of its own
    const same = o.a.by === n.a.by, p = same && an[n.a.by] && bn[n.a.by], u = sight(o, an, fa, same), v = sight(n, bn, fb, same), keys = differ(u, v).filter(k => same || !TAKEN.includes(k) || x[k] !== y[k]), drop = k => { if (keys.includes(k)) keys.splice(keys.indexOf(k), 1); };
    if (p && !seen.has(p.id) && an[p.id].name !== p.name) old.who = an[p.id].name;
    // a limit is gone when nothing new came in its place
    const less = keys.includes('limits') ? each(u.limits).filter(t => !each(v.limits).includes(t)) : [], loose = less.length && each(v.limits).every(t => each(u.limits).includes(t)), uses = login(n, fb);
    risk(n.id, { review: unsigned(n.id, n), limits: loose && less.join('; '), as: uses !== login(o, fa) && uses });
    if (unsigned(n.id, n) || (hand(n, bn) && [u.review, v.review].every(r => !r || r === 'human'))) drop('review'); if (loose || !(each(u.limits).length || v.limits)) drop('limits'); if (uses) drop('as');
    const has = k => keys.includes(k), was = (k, spot = k) => { if (has(k) && (v[k] || k === 'wait')) old[spot] = bare(u[k]); };
    if (has('by') && u.by) old.who = nm(u.by); if (WORK.some(has) && (u.ct || v.ct)) { old.work = v.ct ? effort(u, has) : labour({ ...u, ct: u.ct.replace(/\?\s*$/, '') }); old.raw = Object.fromEntries(WORK.map(k => [k, u[k]])); }
    was('wait'); was('cost', 'price'); if (has('limits') && v.limits) old.limits = each(u.limits).length ? u.limits : '';
    const said = k => (WORK.includes(k) ? 'work' : { by: 'who', cost: 'price' }[k] || k) in old, how = ['tools', 'how', 'instructions'], rank = k => (LOUD.indexOf(k) + 1 || 99);
    for (const k of keys.filter(k => !said(k) && !how.includes(k)).concat(how.find(has) || []).sort((x, y) => rank(x) - rank(y))) short.push(...(how.includes(k) ? manner(u, v).map(lower) : [newly(k, u[k], v[k])]));
    if (!short.length && !Object.keys(old).length && !S['r:' + n.id]) continue;
    S[key] = 'changed'; if (Object.keys(old).length) S['o:' + n.id] = old; if (short.length) S['d:' + n.id] = (short.length > 4 ? [...short.slice(0, 3), `and ${short.length - 3} more changes`] : short).join('\n');
  }
  for (const n of a.nodes) if (!bn[n.id]) { U.nodes.push(n); S['n:' + n.id] = 'removed'; changes.push(['−', what(n), 'n:' + n.id]); risk(n.id, { review: unsigned(n.id) }); }

  const al = index(a.links.map(l => [linkKey(l), l])), bl = index(b.links.map(l => [linkKey(l), l])), tell = l => `${nm(l.from)} ${SAYS[l.type] || l.type} ${nm(l.to)}`;
  for (const l of b.links) {
    U.links.push(l); const k = linkKey(l), o = al[k], key = 'l:' + k;
    if (!o) { S[key] = 'added'; changes.push(['+', tell(l) + (l.label ? `, "${l.label}"` : ''), key]); continue; }
    risk(k, { review: unsigned(k) });
    const keys = differ(o.a, l.a), named = (o.label || '') !== (l.label || ''); if (!keys.length && !named) continue;
    S[key] = 'changed'; if (keys.includes('p') && o.a.p) S['p:' + k] = brief('p', o.a.p, l.a.p); S['w:' + k] = [...new Set([...keys.filter(q => q !== 'review' || !S['r:' + k]).map(q => brief(q, o.a[q], l.a[q])), ...(named && o.label ? [`was “${o.label}”`] : [])])].slice(0, 2).join(', ');
    changes.push(['~', `${tell(l)}: ${[...(named ? [`"${o.label || 'no words'}" → "${l.label || 'no words'}"`] : []), ...keys.map(q => full(q, o.a[q], l.a[q]))].join('; ')}`, key, key, [...(named ? ['label'] : []), ...keys]]);
  }
  for (const l of a.links) if (!bl[linkKey(l)]) { U.links.push(l); S['l:' + linkKey(l)] = 'removed'; risk(linkKey(l), { review: unsigned(linkKey(l)) }); changes.push(['−', tell(l) + (l.label ? `, "${l.label}"` : ''), 'l:' + linkKey(l)]); }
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
