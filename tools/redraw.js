// A flowchart that was made from a map and then changed somewhere else, in a chat or in another tool, goes back into that map. Only what
// the flowchart says differently changes: the tools of an agent, limits, places and all else that a flowchart has no room for stay.
const { parse } = require('./parse.js'), { convert, toMermaid, isFlowchart, plain } = require('./mermaid.js'), T = require('./text.js');

const BESIDE = ['reads', 'writes', 'calls', 'asks', 'checks'], byId = g => new Map(g.nodes.map(n => [n.id, n])), same = (s, t) => plain(s) === plain(t);
const key = l => (BESIDE.includes(l.type) ? [l.from, l.to].sort().join(' ~ ') : `${l.from} > ${l.to}`), ways = g => new Map(g.links.map(l => [key(l), l]));

// A thing with almost the same words at the same place is the same thing with a new name: "In stock?" and "Is it in stock?"
const SMALL = new Set('a an the this that is are it its to of and or for in on at by with from be do does'.split(' ')), words = t => { const all = plain(t).replace(/\?/g, '').split(' ').filter(Boolean), big = all.filter(w => !SMALL.has(w)); return big.length ? big : all; };
const alike = (s, t) => { const a = words(s), b = words(t), both = a.filter(w => b.some(v => v === w || (Math.min(v.length, w.length) > 3 && (v.startsWith(w) || w.startsWith(v))))).length; return both * 2 >= Math.min(a.length, b.length) ? both : 0; };
function renamed(A, B) {
  const a = byId(A), b = byId(B), beside = (g, id) => g.links.flatMap(l => (l.from === id ? ['> ' + l.to] : l.to === id ? ['< ' + l.from] : [])), left = A.nodes.filter(n => !b.has(n.id)), out = [];
  for (const y of B.nodes) {
    if (a.has(y.id)) continue; const near = new Set(beside(B, y.id)), sort = k => (k === 'gate' ? 'step' : k);
    const [best] = left.filter(x => sort(x.kind) === sort(y.kind) && beside(A, x.id).some(l => near.has(l))).map(x => [x, alike(x.name, y.name)]).filter(c => c[1]).sort((p, q) => q[1] - p[1]);
    if (best) { left.splice(left.indexOf(best[0]), 1); out.push({ id: '', to: best[0].id, name: y.name }); }
  }
  return out;
}
// The text of the map with the changes in it, or null when the flowchart is about something else.
function redraw(text, chart) {
  const g = parse(text, []), own = byId(g); if (!isFlowchart(chart) || !g.nodes.length) return null;
  // the map as a flowchart and back is what the changed flowchart is compared with, so that nothing the way there leaves out looks like a change
  const then = convert(toMermaid(g), T.freshId, g.nodes.map(n => ({ id: n.id, to: n.id, name: n.name }))), A = parse(then.text, []), a = byId(A); let now = convert(chart, T.freshId, then.names), B = parse(now.text, []);
  for (let i = 0, found = []; i < 9; i++) { const more = renamed(A, B); if (!more.length) break; found = [...more, ...found]; now = convert(chart, T.freshId, [...found, ...then.names]); B = parse(now.text, []); }
  const b = byId(B);
  const names = new Set(A.nodes.map(n => plain(n.name))), known = B.nodes.filter(n => names.has(plain(n.name))).length; if (known < 2 || known * 2 < Math.min(A.nodes.length, B.nodes.length)) return null;

  const rows = text.split('\n').map(l => [l]), line = x => now.text.split('\n')[x.line - 1], edit = (x, f) => { const r = rows[x.line - 1]; if (r[0] != null) r[0] = f(r[0]); }, drop = x => { rows[x.line - 1][0] = null; };
  const last = f => g.nodes.concat(g.links).filter(f).reduce((m, x) => Math.max(m, x.line), 0), put = (after, words) => rows[after ? after - 1 : rows.length - 1].push(words);
  // a question that the way there put between two answers stands for the step before it
  const real = id => (own.has(id) || !a.has(id) ? id : (A.links.find(l => l.to === id && own.has(l.from)) || {}).from);
  const WAY = ['trigger', 'step', 'gate', 'end'], ASIDE = ['store', 'knowledge', 'system', 'model'], sort = k => (WAY.includes(k) ? 0 : ASIDE.includes(k) ? 1 : 2);
  let above = 0; // where the next new step goes: behind the one before it
  for (const y of B.nodes) {
    const x = a.get(y.id), n = own.get(y.id), way = WAY.includes(y.kind); if (n && way) above = n.line;
    if (!n) { if (!x) put((way && above) || last(q => q.kind && sort(q.kind) === sort(y.kind)) || last(q => q.kind), line(y)); continue; }
    if (!x) continue;
    if (!same(x.name, y.name)) edit(n, r => T.setName(r, y.name));
    if (x.kind !== y.kind && [x.kind, y.kind].every(k => k === 'step' || k === 'gate')) edit(n, r => T.setKind(r, y.kind));
    // what the flowchart leaves out may only be forgotten, so it stays
    for (const k of ['by', 'ct']) if (y.a[k] && y.a[k] !== x.a[k]) edit(n, r => T.setAttr(r, k, y.a[k]));
    if (y.a.role && !n.a.role) edit(n, r => T.setAttr(r, 'role', y.a.role));
  }
  const P = ways(A), Q = ways(B), off = [...P].filter(([k]) => !Q.has(k)).map(e => e[1]), on = [...Q].filter(([k]) => !P.has(k)).map(e => e[1]), gone = new Set(A.nodes.filter(n => !b.has(n.id) && own.has(n.id) && !A.nodes.some(s => s.a.by === n.id)).map(n => n.id)), at = (l, f) => g.links.filter(x => x.from === real(l.from) && x.to === real(l.to) || (BESIDE.includes(x.type) && key(x) === key(l))).forEach(f);
  const reword = (q, l, x) => { if (l.label && !same(l.label, x.label)) edit(q, r => T.setLabel(r, l.label)); if (l.a.p && l.a.p !== x.a.p) edit(q, r => T.setAttr(r, 'p', l.a.p)); };
  for (const [k, l] of Q) if (P.has(k)) at(l, q => reword(q, l, P.get(k)));
  for (const l of on) {
    const from = real(l.from), to = real(l.to); if (!from || !to || from === to) continue;
    // the one arrow out of a step that leads somewhere else now: what the work is by then stays true
    const way = !BESIDE.includes(l.type), out = list => list.filter(x => x.from === l.from && !BESIDE.includes(x.type)), old = way && out(on).length === 1 && out(off).length === 1 && out(off)[0], q = old && g.links.find(x => x.from === real(old.from) && x.to === real(old.to));
    if (q && !gone.has(from)) { rows[q.line - 1][0] = T.setEnd(text.split('\n')[q.line - 1], 'to', to); if ((l.type === 'rework') !== (q.type === 'rework')) edit(q, r => T.setVerb(r, l.type === 'rework' ? 'back' : '->'));
      // unless it was one of several answers: those say what the flowchart says now
      if (own.get(from).kind !== 'gate' && A.links.filter(x => x.from === l.from && !BESIDE.includes(x.type)).length > 1) edit(q, r => T.setAttr(T.setLabel(r, l.label), 'p', l.a.p)); else reword(q, l, old);
      off.splice(off.indexOf(old), 1); continue; }
    put(last(q => q.from === from) || last(q => q.from) || last(q => q.kind), T.setEnd(T.setEnd(line(l), 'from', from), 'to', to));
  }
  // what a step reads stays when only the flowchart no longer shows that it is a step
  for (const l of off) if (!BESIDE.includes(l.type) || ![l.from, l.to].some(id => a.get(id).kind === 'step' && b.has(id) && b.get(id).kind !== 'step')) at(l, drop);
  for (const id of gone) drop(own.get(id));
  const moved = q => T.scan(rows[q.line - 1][0] || ''); for (const l of g.links) if (gone.has(l.from) || gone.has(moved(l).to || l.to)) drop(l);
  let out = rows.flat().filter(l => l != null).join('\n');
  // whoever has nothing to do any more leaves the map
  const R = parse(out, []), idle = A.nodes.filter(p => A.nodes.some(s => s.a.by === p.id) && !b.has(p.id) && !R.nodes.some(s => s.a.by === p.id) && !R.links.some(l => l.from === p.id || l.to === p.id)).map(p => p.id);
  if (idle.length) { const lines = out.split('\n'); for (const n of R.nodes) if (idle.includes(n.id)) lines[n.line - 1] = null; out = lines.filter(l => l != null).join('\n'); }
  const errors = []; parse(out, errors); return errors.length ? null : out;
}

// The new text of a file that may be a flowchart: it goes into the map that stands there, and becomes a map of its own where it is about something else.
const take = (was, text) => (was && redraw(was, text)) || T.asMaps([text])[0];

module.exports = { redraw, take };
