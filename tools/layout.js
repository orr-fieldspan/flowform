// Where pieces stand. The way most runs take is one straight line, or several that read like lines of text; other ways out of
// a gate go to the rows below; stores and tools stand right next to whoever uses them. `at: column,row` on a node overrides.
// `portrait` turns the picture on its side for a phone: the run goes down and its branches go across.
// A map with a conductor (`orchestrator: true`, or any `runs` link) is a round table: conductor in the middle, steps
// clockwise in run order, stores on the outside.
const { FLOW, DATA, linkKey, facts } = require('./parse.js'), { run } = require('./time.js');
const isFlow = l => FLOW.includes(l.type);
const PASSIVE = ['store', 'knowledge', 'resource', 'pool'];
const U = 12, up = v => Math.ceil(v / U - 1e-6) * U;

// participants that only perform steps are drawn on their steps, not on their own, and what runs agents or is their model is told
// on the agents
const drawn = g => { const f = facts(g), linked = new Set(g.links.flatMap(l => [l.from, l.to, l.a.via])), told = new Set(g.nodes.flatMap(n => [n.a.by, ...['runtime', 'model'].map(k => (f[n.id][k] || {}).id)])); return g.nodes.filter(n => (linked.has(n.id) || !told.has(n.id)) && !(g.hidden || []).includes(n.id)); };
const hubOf = g => (g.nodes.find(n => n.a.orchestrator === 'true') || {}).id || (g.links.find(l => l.type === 'runs') || {}).from;

// what is only read, written or called leads nowhere, so it stands beside its user
function helpers(g, nodes) {
  const s = new Set(nodes.filter(n => PASSIVE.includes(n.kind) && !g.links.some(l => isFlow(l) && (l.from === n.id || l.to === n.id))).map(n => n.id));
  for (const n of nodes) if (['system', 'external', 'model', 'agent', 'supervisor'].includes(n.kind) && !g.links.some(l => l.from === n.id && !['rework', 'checks'].includes(l.type)) && g.links.some(l => l.to === n.id || l.from === n.id) && g.links.filter(l => l.to === n.id).every(l => DATA.includes(l.type) || l.type === 'calls')) s.add(n.id);
  return s;
}
// The main way as a chain in which every node is linked to the next. A round trip (Claude asks a tool and gets an answer)
// is cut out of the chain, so that it hangs below it.
function spine(g, nodes, side) {
  const items = run(g).main.items.filter(x => x.link && !side.has(x.to) && !(DATA.includes(x.link.type) && side.has(x.from))), ends = new Set(nodes.filter(n => n.kind === 'end').map(n => n.id));
  const back = k => {
    const out = [items[k].to];
    for (let j = k; j >= 0; ) {
      const f = items[j].from, seen = out.indexOf(f);
      if (seen >= 0) out.splice(0, seen); else out.unshift(f);
      let p = j - 1; while (p >= 0 && items[p].to !== f) p--; j = p;
    }
    return out;
  };
  if (!items.length) return [];
  // without an end state, the longest chain is the one worth a straight line
  const all = ends.has(items[items.length - 1].to) ? [back(items.length - 1)] : items.map((x, i) => back(i)), ids = new Set(nodes.map(n => n.id));
  return all.reduce((a, c) => (c.length > a.length ? c : a), []).filter(i => ids.has(i));
}

// Work that a step hands to several others at once. A branch that comes back to the main way gets a row of its own right below it,
// so that the picture reads as a fork and a join, in the order of their numbers. pos: the column of everyone on the main way, as if
// it were one row; held: who may not begin a new row, because that would tear a fork from its join; ways: the branches, from place
// k to place `to`, nth rows below
function beside(g, chain, by, nodes) {
  const at = Object.fromEntries(chain.map((id, k) => [id, k])), pos = [], held = new Set(), ways = [], used = new Set(), outs = id => g.links.filter(l => l.from === id && isFlow(l) && l.to in by), gate = id => nodes[by[id]].kind === 'gate';
  chain.forEach((id, k) => {
    pos[k] = Math.max(k ? pos[k - 1] + 1 : 0, pos[k] || 0); if (gate(id)) return;
    const mine = [];
    for (const l of outs(id)) {
      const way = []; let x = l.to; while (!(x in at) && !used.has(x) && !gate(x) && outs(x).length === 1) { used.add(x); way.push(x); x = outs(x)[0].to; }
      const to = at[x]; if (!way.length || !(to > k)) { way.forEach(w => used.delete(w)); if (at[l.to] === k + 1) mine.push({ main: 1, k }); continue; }
      mine.push({ way, k, to }); pos[to] = Math.max(pos[to] || 0, pos[k] + way.length + 1); for (let j = k + 1; j <= to; j++) held.add(j);
    }
    // the main way takes its turn among them, unless something else goes off from it before they meet again
    const all = mine.filter(m => m.way), end = Math.max(...all.map(m => m.to)), inner = chain.slice(k + 1, end); if (!all.length) return;
    const plain = all.every(m => m.to === end) && inner.length && inner.every(i => !gate(i) && outs(i).length === 1); let nth = plain ? 0 : 1;
    for (const m of mine) { if (!m.main) ways.push({ ...m, nth: nth++ }); else if (plain) ways.push({ way: inner, k, to: end, nth: nth++ }); }
  });
  return { pos, held, ways };
}
// The row of everyone on the main way: full rows and what is left in the last one, unless a fork stands where a row would end.
function foldRows(pos, held, per) {
  const n = pos.length, all = pos[n - 1] + 1, w = Math.ceil(all / Math.ceil(all / per)), best = [{ v: 0 }];
  for (let i = 1; i <= n; i++) for (let j = 0; j < i; j++) {
    const len = pos[i - 1] - pos[j] + 1, v = best[j].v + (i === n && len < w ? 0 : (w - len) ** 2) + 40 * Math.max(0, len - per) + (held.has(j) ? 30 : 0); if (!best[i] || v < best[i].v) best[i] = { v, j };
  }
  const row = []; for (let i = n, cut = []; ; ) { cut.unshift(best[i].j); i = best[i].j; if (!i) { for (let k = 0, r = -1; k < n; k++) { if (cut.includes(k)) r++; row[k] = r; } return row; } }
}

// Grid places: { id: [column, row] }. Same map, same places: the search below is seeded, and remembered for the next drawing.
const memo = new Map();
const gone = (id, opt) => (opt.status || {})['n:' + id] === 'removed';
function cells(g, opt = {}) {
  const key = JSON.stringify([opt.perRow, opt.prev, g.nodes.filter(n => gone(n.id, opt)).map(n => n.id), g.nodes.map(n => [n.id, n.kind, n.a.at, n.a.by, n.a.on, n.a.runtime, n.a.model]), g.links.map(l => [l.from, l.type, l.to, l.a.via, l.a.p])]);
  if (!memo.has(key)) { if (memo.size > 60) memo.clear(); memo.set(key, place(g, opt)); }
  return Object.fromEntries(Object.entries(memo.get(key)).map(([i, c]) => [i, c.slice()]));
}
function place(g, opt) {
  const nodes = drawn(g), by = Object.fromEntries(nodes.map((n, i) => [n.id, i])), side = helpers(g, nodes), N = nodes.length;
  const cx = new Float64Array(N), cy = new Float64Array(N), on = new Uint8Array(N), still = new Uint8Array(N), lv = new Float64Array(N);
  const hit = (c, r, self) => { for (let i = 0; i < N; i++) if (on[i] && i !== self && Math.abs(cx[i] - c) < .75 && Math.abs(cy[i] - r) < .6) return i; return -1; };
  const put = (i, c, r) => { cx[i] = c; cy[i] = r; on[i] = 1; };
  // two versions of a map drawn together can want the same place: the first one keeps it, the other is placed freely
  nodes.forEach((n, i) => { if (n.a.at) { const [c, r] = n.a.at.split(',').map(Number); if (hit(c, r, i) < 0) { put(i, c, r); still[i] = 1; } } });
  // ---- the main way, folded into rows of about the same length ----
  const F = 8, byHand = still.some(Boolean); let folds = 0; // F: rows kept free under each fold until we know how many are needed
  // six in a row still read well on a laptop; what is longer than that goes into rows of five
  const chain = byHand ? [] : spine(g, nodes, side), { pos, held, ways } = beside(g, chain, by, nodes), long = chain.length ? pos[chain.length - 1] + 1 : 0, per = opt.perRow || (long > 6 ? 5 : 6);
  if (chain.length) {
    const row = foldRows(pos, held, per), first = row.map(r => pos[row.indexOf(r)]), stay = (id, c, r) => { put(by[id], c, r); still[by[id]] = 1; }; folds = row[row.length - 1] + 1;
    for (const { way, k, to, nth } of ways) if (row[k] === row[to]) { const c = pos[k] - first[k] + 1; let r = row[k] * F + nth; while (way.some((_, j) => hit(c + j, r, -1) >= 0)) r++; way.forEach((id, j) => stay(id, c + j, r)); }
    chain.forEach((id, k) => { if (!on[by[id]]) stay(id, pos[k] - first[k], row[k] * F); });
  }
  // ---- what makes a picture hard to read, as one number ----
  const met = {}; for (const p of run(g).paths) for (const x of p.items) for (const i of [x.from, x.to]) if (i && !(i in met)) met[i] = Object.keys(met).length;
  // home: a way back to somebody the run has already met, which has to go against the reading direction
  const links = g.links.flatMap(l => (l.a.via ? [{ ...l, to: l.a.via }, { ...l, from: l.a.via }] : [l])).filter(l => l.from in by && l.to in by && l.from !== l.to).map(l => ({ a: by[l.from], b: by[l.to], flow: isFlow(l), home: met[l.to] < met[l.from], w: gone(l.from, opt) || gone(l.to, opt) || (opt.status || {})['l:' + linkKey(l)] === 'removed' ? .2 : l.type === 'rework' ? .4 : 1 })), faint = nodes.map(n => gone(n.id, opt));
  const known = facts(g), zone = nodes.map(n => 1 + g.zones.findIndex(q => q.id === known[n.id].on));
  const turn = (a, b, c) => Math.sign((cx[b] - cx[a]) * (lv[c] - lv[a]) - (lv[b] - lv[a]) * (cx[c] - cx[a]));
  const used = new Float64Array(400); let rows = [], edge = 99; // edge: the last column of what is still there; nothing removed makes a picture wider
  function total() {
    // unused rows do not count: a row's level is its place among the rows in use
    rows = []; for (let i = 0; i < N; i++) if (on[i]) { const q = Math.round((cy[i] + 20) * 4); if (used[q] !== 1) { used[q] = 1; rows.push(q); } }
    rows.sort((p, q) => p - q); rows.forEach((q, k) => { used[q] = k + 2; });
    for (let i = 0; i < N; i++) if (on[i]) lv[i] = used[Math.round((cy[i] + 20) * 4)] - 2;
    for (const q of rows) used[q] = 0;
    let s = rows.length * .9;
    for (let i = 0; i < N; i++) if (on[i] && !still[i]) {
      s += lv[i] * .12 + (cx[i] >= per ? .7 : 0) + (faint[i] && cx[i] > edge ? 3 + cx[i] - edge : 0);
      if (zone[i]) { let d = 9; for (let j = 0; j < N; j++) if (j !== i && on[j] && zone[j] === zone[i]) d = Math.min(d, Math.abs(cx[j] - cx[i]) + Math.abs(lv[j] - lv[i])); if (d < 9 && d > 1) s += (d - 1) * .3; }
      const p = opt.prev && opt.prev[nodes[i].id]; if (p) s += .5 * Math.min(3, Math.abs(p[0] - cx[i]) + Math.abs(p[1] - lv[i]));
    }
    for (let k = 0; k < links.length; k++) {
      const { a, b, flow, home, w } = links[k]; if (!on[a] || !on[b]) continue;
      const dx = cx[b] - cx[a], dy = lv[b] - lv[a];
      let v = Math.abs(dx) * (flow ? 1 : 1.3) + Math.abs(dy) * 1.1 + (dx && dy ? .45 : 0);
      if (flow && !home && dx < 0) v += 1.1 + .6 * Math.abs(dx); // against the reading direction
      if (!flow && !dy) v += .3;
      if (!dx || !dy) for (let i = 0; i < N; i++) { if (!on[i] || i === a || i === b) continue; if (!dy ? Math.abs(lv[i] - lv[a]) < .5 && (cx[i] - cx[a]) * (cx[i] - cx[b]) < 0 : Math.abs(cx[i] - cx[a]) < .5 && (lv[i] - lv[a]) * (lv[i] - lv[b]) < 0) v += 1.4; } // somebody stands on the line
      for (let m = 0; m < k; m++) { const q = links[m]; if (!on[q.a] || !on[q.b] || q.a === a || q.a === b || q.b === a || q.b === b) continue; if (turn(a, b, q.a) * turn(a, b, q.b) < 0 && turn(q.a, q.b, a) * turn(q.a, q.b, b) < 0) v += flow && q.flow ? 1.6 : 1; } // two lines cross
      s += v * w;
    }
    return s;
  }
  // ---- everyone else: first the cheapest place in the order of the file, then a seeded search ----
  const cols = Math.max(per - 1, ...Array.from(cx, Math.ceil)), move = [], widen = () => { edge = Math.max(...nodes.map((n, i) => (on[i] && !faint[i] ? cx[i] : 0))); };
  const spots = () => { const out = [], rows = new Set([0]); for (let i = 0; i < N; i++) if (on[i]) for (const q of [cy[i], cy[i] + 1]) if (byHand || !folds || q % F < F - 1) rows.add(q); for (const r of rows) for (let c = 0; c <= cols; c++) out.push([c, r]); return out; };
  const settle = i => { const was = on[i] ? [cx[i], cy[i]] : null; let best = null; for (const [c, r] of spots()) { if (hit(c, r, i) >= 0) continue; put(i, c, r); const v = total(); if (!best || v < best[0] - 1e-9) best = [v, c, r]; } if (best) put(i, best[1], best[2]); else if (was) put(i, ...was); else put(i, 0, 1 + Math.max(0, ...cy)); };
  const rest = nodes.map((n, i) => i).filter(i => !on[i]).sort((a, b) => faint[a] - faint[b]);
  while (rest.length) {
    const linked = (i, f) => links.some(l => f(l) && ((l.a === i && on[l.b]) || (l.b === i && on[l.a])));
    let k = rest.findIndex(i => links.some(l => l.flow && l.b === i && on[l.a])); if (k < 0) k = rest.findIndex(i => linked(i, l => l.flow)); if (k < 0) k = rest.findIndex(i => linked(i, () => true));
    if (k > 0 && faint[rest[k]] > faint[rest[0]]) k = 0;
    const i = rest.splice(Math.max(0, k), 1)[0], p = opt.prev && opt.prev[nodes[i].id];
    if (p && hit(p[0], p[1], i) < 0) put(i, p[0], p[1]); else { if (faint[i]) widen(); settle(i); }
    move.push(i);
  }
  if (move.length) {
    let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, first = [cx.slice(), cy.slice()]; let low = total(), save = first;
    for (let go = 0; go < (opt.prev ? 0 : 3); go++) {
      cx.set((go > 1 ? save : first)[0]); cy.set((go > 1 ? save : first)[1]);
      let now = total(); const tries = Math.min(4000, 450 * move.length);
      for (let t = 0; t < tries; t++) {
        const heat = (go > 1 ? .8 : 2) * (1 - t / tries) ** 2 + .02, i = move[Math.floor(rnd() * move.length)], x = cx[i], y = cy[i];
        // aim near somebody it is linked to
        const mine = links.filter(l => l.a === i || l.b === i), o = mine.length && rnd() < .85 ? mine[Math.floor(rnd() * mine.length)] : null, j = o ? (o.a === i ? o.b : o.a) : -1;
        const c = j >= 0 ? Math.round(cx[j]) + Math.floor(rnd() * 3) - 1 : Math.floor(rnd() * (cols + 1)), q = rows[Math.max(0, Math.min(rows.length - 1, (j >= 0 ? lv[j] : lv[i]) + Math.floor(rnd() * 4) - 1))], r = q / 4 - 20 + (rnd() < .25 ? 1 : 0);
        if (c < 0 || c > cols || (folds && (r % F === F - 1 || Math.floor(r / F) >= folds))) continue;
        const h = hit(c, r, i); if (h >= 0 && still[h]) continue;
        put(i, c, r); if (h >= 0) { if (hit(x, y, h) >= 0) { put(i, x, y); continue; } put(h, x, y); }
        const v = total();
        if (v <= now || rnd() < Math.exp((now - v) / heat)) { now = v; if (v < low - 1e-9) { low = v; save = [cx.slice(), cy.slice()]; } } else { put(i, x, y); if (h >= 0) put(h, c, r); }
      }
    }
    cx.set(save[0]); cy.set(save[1]);
    for (let round = 0, v = total(); round < 6; round++) { move.forEach(settle); const w = total(); if (w > v - .01) break; v = w; }
  }
  total(); const c0 = byHand ? 0 : Math.min(...cx); // counts the rows in use once more
  return Object.fromEntries(nodes.map((n, i) => [n.id, [cx[i] - c0, byHand ? cy[i] : lv[i]]]));
}

// Steps of a conducted run round the edge of a grid, clockwise from the top left, conductor in the middle, helpers outside.
function table(g, hub, opt) {
  const nodes = drawn(g), side = new Set([...helpers(g, nodes)].filter(i => i !== hub && !g.links.some(l => l.from === hub && l.to === i && l.type === 'runs'))), seq = [];
  const add = id => { if (id !== hub && !side.has(id) && !seq.includes(id) && nodes.some(n => n.id === id)) seq.push(id); };
  // spokes first, in run order, so the numbers climb clockwise; everyone else stands right after the step that leads to them
  g.links.filter(l => isFlow(l) && (l.from === hub || l.to === hub)).forEach(l => add(l.from === hub ? l.to : l.from));
  for (let go = true; go; ) { go = false; for (const l of g.links.filter(isFlow)) for (const [a, b] of [[l.from, l.to], [l.to, l.from]]) if (seq.includes(a) && b !== hub && !seq.includes(b) && !side.has(b)) { seq.splice(seq.indexOf(a) + 1, 0, b); go = true; } }
  nodes.forEach(n => add(n.id));
  const n = seq.length; let best = null;
  for (let b = 3; b <= 7; b++) for (let a = 3; a <= 7; a++) { const room = 2 * (a + b) - 4; if (room < n) continue; const v = (room - n) * .5 + a * b * .1 + Math.abs(a * 264 / (b * 236) - (opt.portrait ? .6 : 1.55)) * 3; if (!best || v < best.v) best = { v, a, b }; }
  const { a, b } = best, edge = [];
  for (let c = 0; c < a; c++) edge.push([c, 0]); for (let r = 1; r < b; r++) edge.push([a - 1, r]); for (let c = a - 2; c >= 0; c--) edge.push([c, b - 1]); for (let r = b - 2; r > 0; r--) edge.push([0, r]);
  const C = { [hub]: [(a - 1) / 2, (b - 1) / 2] }, taken = new Set();
  seq.forEach((id, i) => { C[id] = edge[i]; });
  for (const id of side) {
    const l = g.links.find(l => (l.from === id || l.to === id) && C[l.from === id ? l.to : l.from]), h = l ? (l.from === id ? l.to : l.from) : hub, [c, r] = C[h];
    const opts = [];
    for (let k = 0; k < 7; k++) for (const s of k ? [k, -k] : [0]) { if (r === 0 || h === hub) opts.push([c + s, -1, k]); if (r === b - 1) opts.push([c + s, b, k]); if (c === 0) opts.push([-1, r + s, k + .4]); if (c === a - 1) opts.push([a, r + s, k + .4]); }
    const [x, y] = opts.filter(([x, y]) => !taken.has(`${x},${y}`) && x >= -1 && x <= a && y >= -1 && y <= b).sort((p, q) => p[2] - q[2])[0]; taken.add(`${x},${y}`); C[id] = [x, y];
  }
  return C;
}

// size(node) -> how far its drawing reaches from its place: { l, r, t, b }; room(link) -> the space its words want: { w } between
// neighbours in a row, { h } between rows
function layout(g, opt = {}) {
  const hub = opt.hub === undefined ? hubOf(g) : opt.hub, round = !!hub && !g.nodes.some(n => n.a.at);
  const C = round ? table(g, hub, opt) : cells(g, opt.portrait ? { perRow: 14, ...opt } : opt), ids = Object.keys(C);
  if (opt.portrait && !round) for (const id of ids) C[id] = [C[id][1], C[id][0]];
  if (!ids.length) return { P: {}, W: 400, H: 200, hub };
  const size = opt.size || (() => ({ l: 84, r: 84, t: 86, b: 104 })), S = Object.fromEntries(g.nodes.filter(n => C[n.id]).map(n => [n.id, size(n)]));
  const gapX = opt.gapX || (opt.portrait ? 36 : 84), gapY = opt.gapY || (opt.portrait ? 96 : 72);
  // rows given by hand that nearly agree become one line, as long as nobody stands in the same column
  const lines = []; for (const r of [...new Set(ids.map(i => C[i][1]))].sort((p, q) => p - q)) {
    const here = ids.filter(i => C[i][1] === r), last = lines[lines.length - 1];
    if (last && r - last.r <= .45 && !round && here.every(i => last.ids.every(j => Math.abs(C[i][0] - C[j][0]) >= .75))) last.ids.push(...here); else lines.push({ r, ids: here });
  }
  // links between neighbours in a row need room for their words
  const facing = {}; for (const l of g.links) { const a = C[l.from], b = C[l.to]; if (!a || !b || a[1] !== b[1] || Math.abs(a[0] - b[0]) > 1.6) continue; const c = Math.min(a[0], b[0]); facing[c] = Math.max(facing[c] || 0, opt.room ? opt.room(l).w : 0); }
  const X = {}, cs = [...new Set(ids.map(i => C[i][0]))].sort((p, q) => p - q), margin = opt.margin ?? (opt.portrait ? 30 : 36);
  const widest = (c, k) => Math.max(...ids.filter(i => C[i][0] === c).map(i => S[i][k]));
  cs.forEach((c, i) => {
    if (!i) { X[c] = up(widest(c, 'l') + margin); return; }
    let x = 0;
    for (let j = 0; j < i; j++) {
      const p = cs[j], pairs = ids.filter(a => C[a][0] === p).flatMap(a => ids.filter(b => C[b][0] === c && (round || Math.abs(C[a][1] - C[b][1]) < .75)).map(b => S[a].r + S[b].l));
      const need = c - p >= .75 || pairs.length ? (pairs.length ? Math.max(...pairs) : (widest(p, 'r') + widest(c, 'l')) * .9) + Math.max(gapX, facing[p] || 0) * Math.max(1, Math.min(1.2, c - p)) : (c - p) * 200;
      x = Math.max(x, X[p] + need);
    }
    X[c] = up(x);
  });
  const tall = {}; if (opt.room) for (const l of g.links) tall[[l.from, l.to].sort()] = Math.max(tall[[l.from, l.to].sort()] || 0, opt.room(l).h);
  const Y = {}; lines.forEach((ln, i) => {
    let y = Math.max(...ln.ids.map(k => S[k].t)) + margin - 8;
    for (let j = 0; j < i; j++) for (const a of lines[j].ids) for (const b of ln.ids) {
      const near = Math.abs(X[C[a][0]] - X[C[b][0]]) < S[a].r + S[b].l + 24;
      y = Math.max(y, Y[lines[j].r] + (near ? S[a].b + Math.max(gapY, tall[[a, b].sort()] || 0) + S[b].t : 36 + (j === i - 1 ? 60 : 0)));
    }
    Y[ln.r] = up(y);
  });
  const row = {}; for (const ln of lines) for (const i of ln.ids) row[i] = Y[ln.r];
  const P = {}; for (const id of ids) P[id] = [X[C[id][0]], row[id]];
  return { P, W: Math.max(...ids.map(i => P[i][0] + S[i].r)) + margin, H: Math.max(...ids.map(i => P[i][1] + S[i].b)) + margin, hub, round };
}
module.exports = { layout, cells, drawn, hubOf, U };
