// Where nodes stand. Work reads left to right and wraps like a snake; branches of a gate go to the rows below;
// stores and knowledge stand next to whoever uses them. `at: column,row` on a node overrides its place.
// `portrait` turns the picture on its side for a phone: the run goes down and its branches go across.
// A map with a conductor (`orchestrator: true`, or any `runs` link) is a ring: conductor in the middle, steps clockwise in run order.
const { FLOW, DATA, byId, facts } = require('./parse.js');
const { share, starts } = require('./time.js');
const isFlow = l => FLOW.includes(l.type);
const PASSIVE = ['store', 'knowledge', 'resource', 'pool'];

// participants that only perform steps are drawn on their steps, not on their own
// and what runs agents, or is their model, is told on the agents
const drawn = g => { const f = facts(g), linked = new Set(g.links.flatMap(l => [l.from, l.to, l.a.via])), told = new Set(g.nodes.flatMap(n => [n.a.by, ...['runtime', 'model'].map(k => (f[n.id][k] || {}).id)])); return g.nodes.filter(n => linked.has(n.id) || !told.has(n.id)); };
const hubOf = g => (g.nodes.find(n => n.a.orchestrator === 'true') || {}).id || (g.links.find(l => l.type === 'runs') || {}).from;

function cells(g, opt = {}) {
  const nodes = drawn(g), by = byId(nodes), per = opt.perRow || 6;
  const passive = new Set(nodes.filter(n => PASSIVE.includes(n.kind) && !g.links.some(l => isFlow(l) && (l.from === n.id || l.to === n.id))).map(n => n.id));
  // systems that are only read, written or called, and lead nowhere, also stand beside their user
  for (const n of nodes) if (['system', 'external', 'model'].includes(n.kind) && !g.links.some(l => l.from === n.id && l.type !== 'rework') && g.links.some(l => l.to === n.id) && g.links.filter(l => l.to === n.id).every(l => DATA.includes(l.type) || l.type === 'calls')) passive.add(n.id);
  const C = byId(), bumped = [];
  const put = (id, c, r) => { C[id] = [c, r]; };
  const free = (c, r) => !Object.values(C).some(([x, y]) => Math.abs(x - c) < .75 && Math.abs(y - r) < .6);
  // two versions of a map drawn together can want the same place: the first one keeps it, the other is placed below
  for (const n of nodes) if (n.a.at) { const [c, r] = n.a.at.split(',').map(Number); if (free(c, r)) put(n.id, c, r); else bumped.push([n.id, c, r]); }
  for (const [id, c, r] of bumped) { let best; for (let y = 0; y <= Math.ceil(r) + 5; y++) for (let x = 0; x < per; x++) if (free(x, y)) { const d = Math.abs(x - c) + Math.abs(y - r) * .8 + (y < r ? .5 : 0); if (!best || d < best[0]) best = [d, x, y]; } put(id, best[1], best[2]); }
  const next = id => g.links.filter(l => isFlow(l) && l.from === id && by[l.to]).sort((a, b) => (by[id].kind === 'gate' ? (share(b.a.p) ?? -1) - (share(a.a.p) ?? -1) : 0));
  const queue = [];
  const chain = (id, i, row) => {
    // one straight run of steps, folded into rows of `per`
    for (let cur = id; cur; ) {
      if (!C[cur]) {
        let c, r;
        do { const f = Math.floor(i / per); r = row + f; c = f % 2 ? per - 1 - (i % per) : i % per; i++; } while (!free(c, r));
        put(cur, c, r);
      } else i++;
      const outs = next(cur).filter(l => !C[l.to] && !passive.has(l.to));
      outs.slice(1).forEach(l => queue.push([l.to, cur]));
      cur = outs[0] && outs[0].to;
    }
  };
  const begin = starts(g).filter(i => by[i] && !passive.has(i));
  begin.forEach((s, k) => { if (!C[s]) chain(s, k ? per * (1 + Math.max(...Object.values(C).map(c => c[1]))) : 0, 0); });
  const near = (from, bias) => {
    const [c0, r0] = C[from]; let best = null;
    for (let r = Math.floor(r0) - 1; r <= r0 + 6; r++) for (let c = 0; c < per; c++) {
      if (!free(c, r)) continue;
      const d = Math.abs(c - c0) * (bias === 'side' ? 1.3 : 1.05) + Math.abs(r - r0) * 1 + (r < r0 ? .9 : 0) + (r === r0 ? .3 : 0);
      if (!best || d < best.d) best = { d, c, r };
    }
    return best || { c: 0, r: 1 + Math.max(...Object.values(C).map(c => Math.ceil(c[1]))) }; // no room nearby: a row of its own
  };
  while (queue.length) {
    const [id, from] = queue.shift();
    if (C[id]) continue;
    let cur = id, prev = from;
    while (cur && !C[cur]) { const p = near(prev); put(cur, p.c, p.r); const outs = next(cur).filter(l => !C[l.to] && !passive.has(l.to)); outs.slice(1).forEach(l => queue.push([l.to, cur])); prev = cur; cur = outs[0] && outs[0].to; }
  }
  for (const n of nodes) if (!C[n.id]) {
    const l = g.links.find(l => (l.from === n.id && C[l.to]) || (l.to === n.id && C[l.from]));
    const p = l ? near(l.from === n.id ? l.to : l.from, 'side') : { c: Object.keys(C).length % per, r: Object.keys(C).length ? Math.max(...Object.values(C).map(c => c[1])) + 1 : 0 };
    put(n.id, p.c, p.r);
  }
  return C;
}

// textHeight(node) lets a row grow to fit its longest caption
function layout(g, opt = {}) {
  const hub = opt.hub === undefined ? hubOf(g) : opt.hub, th = opt.textHeight || (() => 60);
  if (hub && !g.nodes.some(n => n.a.at)) return ring(g, hub, opt);
  const C = cells(g, opt.portrait ? { perRow: 14, ...opt } : opt);
  if (opt.portrait) for (const id in C) C[id].reverse();
  const rows = [...new Set(Object.values(C).map(c => c[1]))].sort((a, b) => a - b), minC = Math.min(...Object.values(C).map(c => c[0]));
  const DX = opt.dx || 238, Y = {}; let y = 128;
  rows.forEach((r, i) => {
    Y[r] = y;
    const tall = Math.max(...g.nodes.filter(n => C[n.id] && C[n.id][1] === r).map(th)), step = (rows[i + 1] ?? r + 1) - r;
    y += Math.max(200, 46 + tall + 140) * Math.max(.5, Math.min(1.5, step));
  });
  const P = byId(); for (const id in C) P[id] = [150 + (C[id][0] - minC) * DX, Y[C[id][1]]];
  const last = rows[rows.length - 1], tall = Math.max(...g.nodes.filter(n => C[n.id] && C[n.id][1] === last).map(th));
  return { P, W: Math.max(...Object.values(P).map(p => p[0])) + 150, H: Y[last] + 46 + tall + 44 };
}

function ring(g, hub, opt) {
  const nodes = drawn(g), th = opt.textHeight || (() => 60);
  const sat = new Set(nodes.filter(n => PASSIVE.includes(n.kind) && g.links.every(l => (l.from !== n.id && l.to !== n.id) || DATA.includes(l.type))).map(n => n.id));
  const seq = [], add = id => { if (id !== hub && !sat.has(id) && !seq.includes(id) && nodes.some(n => n.id === id)) seq.push(id); };
  // spokes first, in run order, so the numbers climb clockwise; everyone else stands right after the spoke that leads to them
  const spokes = g.links.filter(l => isFlow(l) && (l.from === hub || l.to === hub));
  spokes.forEach(l => add(l.from === hub ? l.to : l.from));
  for (let go = true; go; ) { go = false; for (const l of g.links.filter(isFlow)) for (const [a, b] of [[l.from, l.to], [l.to, l.from]]) if (seq.includes(a) && b !== hub && !seq.includes(b) && !sat.has(b)) { seq.splice(seq.indexOf(a) + 1, 0, b); go = true; } }
  nodes.forEach(n => add(n.id));
  const n = seq.length, R = Math.max(400, n * 62) * (opt.portrait ? .66 : 1), Ry = R * (opt.portrait ? 1.5 : .66), cx = R + 170, cy = Ry + 150, P = { [hub]: [cx, cy] };
  seq.forEach((id, i) => { const t = -Math.PI * .62 + 2 * Math.PI * i / n; P[id] = [cx + R * Math.cos(t), cy + Ry * Math.sin(t)]; });
  const used = byId();
  for (const id of sat) {
    const l = g.links.find(l => (l.from === id || l.to === id) && P[l.from === id ? l.to : l.from]), h = l ? (l.from === id ? l.to : l.from) : hub, k = (used[h] = (used[h] || 0) + 1);
    const dx = P[h][0] - cx, dy = (P[h][1] - cy) / .66, L = Math.hypot(dx, dy) || 1;
    P[id] = h === hub ? [cx + 190 * k, cy + 40] : [P[h][0] + dx / L * 210 + (k - 1) * 90, P[h][1] + dy / L * 210 + (k - 1) * 30];
  }
  const xs = Object.values(P).map(p => p[0]), ys = Object.values(P).map(p => p[1]), x0 = Math.min(...xs) - 150, y0 = Math.min(...ys) - 120;
  for (const k in P) P[k] = [P[k][0] - x0, P[k][1] - y0];
  return { P, W: Math.max(...xs) - x0 + 150, H: Math.max(...nodes.map(n => P[n.id][1] + th(n))) + 90, hub };
}
module.exports = { layout, cells, drawn, hubOf };
