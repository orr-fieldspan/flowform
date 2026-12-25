// Where pieces stand. The way most runs take is one path. When it is long it winds like a road: the second row runs back from
// right to left, and begins right below the end of the first. Other ways out of a gate go to the rows below; stores and tools stand
// right next to whoever uses them. `at: column,row` on a node overrides.
// On a phone everybody stands under the one before instead: see outline.js.
// A conductor does not stand on the path. It stands at the head of its stage, above whoever it conducts.
const { FLOW, linkKey, facts } = require('./parse.js'), { run } = require('./time.js'), { path, takes } = require('./path.js');
// a lookup that is safe for names such as `constructor`
const table = (list = []) => { const o = Object.create(null); for (const [id, v] of list) o[id] = v; return o; };
const SIGNS = ['trigger', 'gate', 'end'], U = 12, RIM = 16, BEND = 40, up = v => Math.ceil(v / U - 1e-6) * U; // BEND: how much room the road takes beside a tile where it turns round

// participants that only perform steps are drawn on their steps, not on their own, and what runs agents or is their model is told
// on the agents
const drawn = g => { const f = facts(g), linked = new Set(g.links.flatMap(l => [l.from, l.to, l.a.via])), told = new Set(g.nodes.flatMap(n => [n.a.by, ...['runtime', 'model'].map(k => (f[n.id][k] || {}).id), ...((f[n.id].uses || {}).all || []).map(t => t.id)])); return g.nodes.filter(n => (linked.has(n.id) || !told.has(n.id)) && !(g.hidden || []).includes(n.id)); };

// Where the road turns round. At the end of a row it leaves a tile on the outer side and comes back on the same side to the one right
// below, so that it passes everybody's feet. Returns { arrow: 1 or -1 }. pos: where everybody stands; near: how far apart two of them
// are in one column, and in one row
function turns(g, way, pos, near = [.5, .5]) {
  const out = table(), sign = new Set(g.nodes.filter(n => SIGNS.includes(n.kind)).map(n => n.id)), all = Object.values(pos), used = new Set();
  for (const s of way.roads.slice().sort((p, q) => q.flow - p.flow)) { // where two want the same side of a tile, the one that most of the work takes has it
    const a = pos[s.from], b = pos[s.to]; if (!a || !b || (sign.has(s.from) && sign.has(s.to)) || Math.abs(a[0] - b[0]) > near[0] || Math.abs(a[1] - b[1]) < near[1]) continue;
    const beyond = d => all.some(p => p !== a && p !== b && p[1] > Math.min(a[1], b[1]) - near[1] && p[1] < Math.max(a[1], b[1]) + near[1] && (p[0] - a[0]) * d > near[0]), free = [1, -1].filter(d => !beyond(d) && !used.has(s.from + d) && !used.has(s.to + d));
    if (free.length === 1) { out[s.key] = free[0]; used.add(s.from + free[0]).add(s.to + free[0]); }
  }
  return out;
}

// The main way as a chain in which everybody gets the work from the one before. A round trip (Claude asks a tool and gets an answer)
// is cut out of the chain, so that it hangs below it.
function spine(R, way, nodes) {
  const ids = new Set(nodes.map(n => n.id)), items = [], ends = new Set(nodes.filter(n => n.kind === 'end').map(n => n.id));
  for (const [, o] of way.along(R.main)) { const s = way.roads.find(s => takes(s, o.key)); if (s && !items.includes(s) && ids.has(s.from) && ids.has(s.to)) items.push(s); }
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
  const all = ends.has(items[items.length - 1].to) ? [back(items.length - 1)] : items.map((x, i) => back(i));
  return all.reduce((a, c) => (c.length > a.length ? c : a), []);
}

// Work that a step hands to several others at once. A branch that comes back to the main way gets a row of its own right below it,
// so that the picture reads as a fork and a join, in the order of their numbers. pos: the column of everyone on the main way, as if
// it were one row; held: who may not begin a new row, because that would tear a fork from its join; ways: the branches, from place
// k to place `to`, nth rows below
function beside(way, chain, by, nodes) {
  const at = table(chain.map((id, k) => [id, k])), pos = [], held = new Set(), ways = [], used = new Set(), outs = id => way.roads.filter(l => l.from === id && l.to in by), gate = id => nodes[by[id]].kind === 'gate';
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
    const len = pos[i - 1] - pos[j] + 1, v = best[j].v + (i === n && len < w ? (j && len < 2 ? 9 : 0) : (w - len) ** 2 + (!j && len < 2 ? 9 : 0)) + 40 * Math.max(0, len - per) + (held.has(j) ? 30 : 0); if (!best[i] || v < best[i].v) best[i] = { v, j };
  }
  const row = []; for (let i = n, cut = []; ; ) { cut.unshift(best[i].j); i = best[i].j; if (!i) { for (let k = 0, r = -1; k < n; k++) { if (cut.includes(k)) r++; row[k] = r; } return row; } }
}
// The column of everyone on the main way: the second row begins right below the end of the first and runs back, and so on
function columns(row, pos) {
  const from = [0], first = row.map(r => pos[row.indexOf(r)]), out = [];
  row.forEach((r, k) => { if (k && r !== row[k - 1]) from[r] = out[k - 1]; out[k] = from[r] + (r % 2 ? -1 : 1) * (pos[k] - first[k]); });
  const left = Math.min(...out); return out.map(c => c - left);
}
// The rows that suit a page best. People meet most pictures in a column of text, so one that is no wider than 1120 stays readable
// there, and they look for the start at the upper left. wide: how much room each place takes; hang: how much hangs below it, things it
// uses or other ways out of it
function fold(pos, held, wide, hang) {
  let best = null; const n = pos.length, all = pos[n - 1] + 1;
  for (let per = Math.min(all, 3); per <= Math.min(all, 6); per++) {
    const row = foldRows(pos, held, per), rows = row[n - 1] + 1, col = columns(row, pos), cols = [], low = Array(rows).fill(0); row.forEach((r, k) => { cols[col[k]] = Math.max(cols[col[k]] || 0, wide[k]); low[r] = Math.max(low[r], hang[k]); });
    const W = Math.max(1120, Array.from(cols, w => w || 168).reduce((t, w) => t + w + 130, -58) + BEND * Math.min(2, rows - 1)), H = low.reduce((t, h) => t + 270 + h, 60), v = 1.1 * Math.abs(Math.log(W / H / 1.6)) + (W - 1120) / 400 + .4 * (rows * cols.length - all) / cols.length + .1 * rows + .45 * col[0] / cols.length;
    if (!best || v < best.v) best = { v, row, per: cols.length };
  }
  return best;
}

// Grid places: { id: [column, row] }. Same map, same places: the search below is seeded, and remembered for the next drawing.
const memo = new Map();
const gone = (id, opt) => (opt.status || {})['n:' + id] === 'removed';
function cells(g, opt = {}) {
  const key = JSON.stringify([opt.prev, Object.keys(opt.status || {}).filter(k => opt.status[k] === 'removed'), g.nodes.map(n => [n.id, n.kind, n.a.at, n.a.by, n.a.on, n.a.runtime, n.a.model]), g.links.map(l => [l.from, l.type, l.to, l.a.via, l.a.p])]);
  if (!memo.has(key)) { if (memo.size > 60) memo.clear(); memo.set(key, place(g, opt)); }
  return table(Object.entries(memo.get(key)).map(([i, c]) => [i, c.slice()]));
}
function place(g, opt) {
  const R = opt.run || run(g, opt.children || {}), way = opt.way || path(g, R), heads = new Set(way.stages.map(q => q.id));
  const nodes = drawn(g).filter(n => !heads.has(n.id)), byHand = nodes.some(n => n.a.at), by = table(nodes.map((n, i) => [n.id, i])), N = nodes.length;
  const cx = new Float64Array(N), cy = new Float64Array(N), on = new Uint8Array(N), still = new Uint8Array(N), lv = new Float64Array(N);
  const hit = (c, r, self) => { for (let i = 0; i < N; i++) if (on[i] && i !== self && Math.abs(cx[i] - c) < .75 && Math.abs(cy[i] - r) < .6) return i; return -1; };
  const put = (i, c, r) => { cx[i] = c; cy[i] = r; on[i] = 1; };
  // two versions of a map drawn together can want the same place: the first one keeps it, the other is placed freely
  nodes.forEach((n, i) => { if (n.a.at) { const [c, r] = n.a.at.split(',').map(Number); if (hit(c, r, i) < 0) { put(i, c, r); still[i] = 1; } } });
  // ---- the main way, folded into rows of about the same length that run to the right and back in turn ----
  const F = 8, round = new Map(); let folds = 0; // F: rows kept free under each fold until we know how many are needed; round: where the road turns round, and to which side
  const mine = new Set([...way.roads.flatMap(s => s.keys), ...way.told.map(linkKey), ...(way.gone || []).flatMap(s => s.keys)]), chain = byHand ? [] : spine(R, way, nodes), { pos, held, ways } = beside(way, chain, by, nodes), next = new Set([...chain, ...ways.flatMap(w => w.way)]);
  chain.forEach((id, k) => { if (nodes[by[id]].kind === 'gate' && way.roads.filter(s => s.from === id && s.to in by).length > 1) held.add(k + 1); }); // a row does not end where ways part
  const hang = chain.map(id => Math.max(way.roads.some(s => s.from === id && s.to in by && !next.has(s.to)) ? 260 : 0, g.links.some(l => !mine.has(linkKey(l)) && ((l.from === id && l.to in by && !next.has(l.to)) || (l.to === id && l.from in by && !next.has(l.from)))) ? 190 : 0));
  const plan = !chain.length ? { per: 5 } : fold(pos, held, chain.map(id => (SIGNS.includes(nodes[by[id]].kind) ? 110 : 168)), hang), per = plan.per;
  const dir = y => (Math.floor(y / F) % 2 ? -1 : 1);
  if (chain.length) {
    const row = plan.row, col = columns(row, pos), stay = (id, c, r) => { put(by[id], c, r); still[by[id]] = 1; }; folds = row[row.length - 1] + 1;
    chain.forEach((id, k) => { if (k && row[k] !== row[k - 1]) round.set(by[chain[k - 1]] + '>' + by[id], row[k] % 2 ? 1 : -1); });
    for (const { way, k, to, nth } of ways) if (row[k] === row[to]) { const d = row[k] % 2 ? -1 : 1; let r = row[k] * F + nth; while (way.some((_, j) => hit(col[k] + d * (j + 1), r, -1) >= 0)) r++; way.forEach((id, j) => stay(id, col[k] + d * (j + 1), r)); }
    chain.forEach((id, k) => { if (!on[by[id]]) stay(id, col[k], row[k] * F); });
  }
  // ---- what makes a picture hard to read, as one number ----
  const met = table(); for (const p of R.paths) for (const x of p.items) { const own = way.along(p).filter(q => q[0] === x); for (const i of own.length ? own.flatMap(([, s]) => [s.from, s.to]) : [x.from, x.to]) if (i && !(i in met)) met[i] = Object.keys(met).length; }
  // home: a way back to somebody the run has already met, which has to go against the reading direction
  const dim = l => gone(l.from, opt) || gone(l.to, opt) || (opt.status || {})['l:' + linkKey(l)] === 'removed';
  const links = [...way.roads.map(s => ({ from: s.from, to: s.to, flow: true, w: dim(s.l) ? .2 : 1 })), ...(way.gone || []).map(s => ({ from: s.from, to: s.to, flow: true, w: .3 })), ...g.links.filter(l => !mine.has(linkKey(l))).flatMap(l => (l.a.via ? [{ ...l, to: l.a.via }, { ...l, from: l.a.via }] : [l])).map(l => ({ from: l.from, to: l.to, flow: dim(l) && FLOW.includes(l.type), w: dim(l) ? .2 : l.type === 'rework' ? .4 : 1 }))]
    .filter(l => l.from in by && l.to in by && l.from !== l.to).map(l => ({ a: by[l.from], b: by[l.to], flow: l.flow, home: met[l.to] < met[l.from], w: l.w, round: l.flow ? round.get(by[l.from] + '>' + by[l.to]) : 0 })), faint = nodes.map(n => gone(n.id, opt));
  const sign = nodes.map(n => n.kind === 'gate'), known = facts(g), zone = nodes.map(n => 1 + g.zones.findIndex(q => q.id === known[n.id].on));
  const turn = (a, b, c) => Math.sign((cx[b] - cx[a]) * (lv[c] - lv[a]) - (lv[b] - lv[a]) * (cx[c] - cx[a]));
  const lowest = Math.floor(Math.min(0, ...cy)), used = new Float64Array(4 * (Math.max(0, ...cy) - lowest + folds * F + 2 * N + 4)); let rows = [], edge = 99; // edge: the last column of what is still there; nothing removed makes a picture wider
  function total() {
    // unused rows do not count: a row's level is its place among the rows in use
    rows = []; for (let i = 0; i < N; i++) if (on[i]) { const q = Math.round((cy[i] - lowest) * 4); if (used[q] !== 1) { used[q] = 1; rows.push(q); } }
    rows.sort((p, q) => p - q); rows.forEach((q, k) => { used[q] = k + 2; });
    for (let i = 0; i < N; i++) if (on[i]) lv[i] = used[Math.round((cy[i] - lowest) * 4)] - 2;
    for (const q of rows) used[q] = 0;
    let s = rows.length * .9;
    for (let i = 0; i < N; i++) if (on[i] && !still[i]) {
      s += lv[i] * .12 + (cx[i] >= per ? (per < 4 ? .7 : 2) : 0) + (faint[i] && cx[i] > edge ? 3 + cx[i] - edge : 0);
      if (zone[i]) { let d = 9; for (let j = 0; j < N; j++) if (j !== i && on[j] && zone[j] === zone[i]) d = Math.min(d, Math.abs(cx[j] - cx[i]) + Math.abs(lv[j] - lv[i])); if (d < 9 && d > 1) s += (d - 1) * .3; }
      const p = opt.prev && opt.prev[nodes[i].id]; if (p) s += .5 * Math.min(3, Math.abs(p[0] - cx[i]) + Math.abs(p[1] - lv[i]));
    }
    for (let k = 0; k < links.length; k++) {
      const { a, b, flow, home, w, round } = links[k]; if (!on[a] || !on[b]) continue;
      const dx = cx[b] - cx[a], dy = lv[b] - lv[a];
      let v = Math.abs(dx) * (flow ? 1 : 1.3) + Math.abs(dy) * 1.1 + (dx && dy ? .45 : 0);
      if (flow && !home && dx * dir(cy[a]) < 0) v += 1.1 + .6 * Math.abs(dx); // against the direction of its row
      if (!flow && !dy) v += .3;
      if (sign[a] && flow && !home && dy < 0) v += 2.5; // out of a gate the way goes on or down
      // a road that turns round goes by on the outer side of both, so that is where nobody else may stand
      if (round && !dx) { for (let i = 0; i < N; i++) if (on[i] && i !== a && i !== b && (cx[i] - cx[a]) * round > .5 && lv[i] > lv[a] - .5 && lv[i] < lv[b] + .5) v += 4; }
      else if (!dx || !dy) for (let i = 0; i < N; i++) { if (!on[i] || i === a || i === b) continue; if (!dy ? Math.abs(lv[i] - lv[a]) < .5 && (cx[i] - cx[a]) * (cx[i] - cx[b]) < 0 : Math.abs(cx[i] - cx[a]) < .5 && (lv[i] - lv[a]) * (lv[i] - lv[b]) < 0) v += flow ? 6 : 1.4; } // somebody stands on the line
      const top = Math.min(lv[a], lv[b]), foot = Math.max(lv[a], lv[b]);
      for (let m = 0; m < k; m++) { const q = links[m]; if (!on[q.a] || !on[q.b] || q.a === a || q.a === b || q.b === a || q.b === b || (lv[q.a] < top && lv[q.b] < top) || (lv[q.a] > foot && lv[q.b] > foot)) continue; if (turn(a, b, q.a) * turn(a, b, q.b) < 0 && turn(q.a, q.b, a) * turn(q.a, q.b, b) < 0) v += flow && q.flow ? 1.6 : 1; } // two lines cross
      s += v * w;
    }
    return s;
  }
  // ---- everyone else: first the cheapest place in the order of the file, then a seeded search ----
  const cols = Math.max(per - (per < 5 && !byHand ? 0 : 1), ...Array.from(cx, Math.ceil)), move = [], widen = () => { edge = Math.max(...nodes.map((n, i) => (on[i] && !faint[i] ? cx[i] : 0))); };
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
        const c = j >= 0 ? Math.round(cx[j]) + Math.floor(rnd() * 3) - 1 : Math.floor(rnd() * (cols + 1)), q = rows[Math.max(0, Math.min(rows.length - 1, (j >= 0 ? lv[j] : lv[i]) + Math.floor(rnd() * 4) - 1))], r = q / 4 + lowest + (rnd() < .25 ? 1 : 0);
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
  return table(nodes.map((n, i) => [n.id, [cx[i] - c0, byHand ? cy[i] : lv[i]]]));
}

// size(node) -> how far its drawing reaches from its place: { l, r, t, b, foot: how far down its tile goes }; room(link) -> the space
// its words want: { w } between neighbours in a row, { h } between rows. views: other maps, { g, way }, that are drawn on the same
// places, such as the one before a change; longer: [{ from, to, x, y }], how much more room there has to be between two places than
// that, because a first try has shown that their words do not find theirs. Returns where everybody stands, P, how much room they take there, S, and how far down a
// tile goes that is as high as its neighbours, tall, and where the road turns round, bent.
function layout(g, opt = {}) {
  const R = opt.run || run(g, opt.children || {}), way = opt.way || path(g, R);
  const C = cells(g, { ...opt, run: R, way }), ids = Object.keys(C);
  if (!ids.length) return { P: table(), S: table(), tall: table(), W: 400, H: 200 };
  const size = opt.size || (() => ({ l: 84, r: 84, t: 86, b: 104 })), S = table(g.nodes.filter(n => C[n.id]).map(n => [n.id, size(n, C)]));
  // tiles in a row are equally high, unless one of them has far more to say than the others
  const tall = table(), foot = i => S[i].foot; for (const id of ids) if (foot(id)) tall[id] = Math.max(...ids.filter(i => foot(i) && C[i][1] === C[id][1] && foot(i) - foot(id) <= 64).map(foot));
  for (const id in tall) S[id] = { ...S[id], b: S[id].b + tall[id] - foot(id) };
  const gapX = 84, gapY = 44;
  // room for the road where it turns round, and for one that goes back over a row
  const views = [{ g, way }, ...(opt.views || [])].map(v => { const pos = table(v.g.nodes.filter(n => C[n.id]).map(n => [n.id, C[n.id]])); return { of: v, way: v.way, pos, turn: turns(v.g, v.way, pos) }; }), round = (v, s) => !!(views.find(q => q.of === v) || views[0]).turn[s.key];
  const wider = (id, k, v) => { S[id] = { ...S[id], [k]: S[id][k] + v }; }, bends = new Set(views.flatMap(({ way, turn }) => way.roads.filter(s => turn[s.key]).flatMap(s => [s.from, s.to].map(id => `${turn[s.key] > 0 ? 'r' : 'l'} ${id}`))));
  for (const b of bends) wider(b.slice(2), b[0], BEND);
  const more = [{}, {}], add = (i, at, v) => { more[i][at] = Math.max(more[i][at] || 0, v); };
  for (const { from, to, x, y } of opt.longer || []) {
    const [a, b] = [C[from], C[to]]; if (!a || !b) continue; if (a[0] !== b[0]) add(0, Math.max(a[0], b[0]), x); add(1, Math.max(a[1], b[1]), y);
    for (const side of 'lr') if (x && [from, to].every(id => bends.has(`${side} ${id}`))) for (const id of [from, to]) wider(id, side, x);
  }
  for (const l of g.links) if (l.type === 'rework' && C[l.from] && C[l.to] && l.from !== l.to && C[l.from][1] === C[l.to][1]) for (const id of ids) if (C[id][1] === C[l.to][1] && (C[id][0] - C[l.from][0]) * (C[id][0] - C[l.to][0]) <= 0) wider(id, 't', opt.back || 0);
  // room for the head of a stage above the first row it takes, and for the rim around it. A stage that stands on another one gets its
  // own first. row: who stands right below the head, and how far the stage reaches there
  const stages = way.stages.map(q => { const on = q.on.filter(i => C[i]); return { id: q.id, in: q.in, on, top: Math.min(...on.map(i => C[i][1])), ...(opt.head ? opt.head(q) : { w: 260, h: 84, x: 46, y: 12, up: 0 }) }; }).filter(q => q.on.length);
  for (const q of stages.slice().reverse()) { for (const i of q.on) { const s = S[i]; S[i] = { l: s.l + RIM, r: s.r + RIM, t: s.t + RIM + (C[i][1] === q.top ? q.h + q.up : 0), b: s.b + RIM }; } q.row = q.on.filter(i => C[i][1] === q.top).map(id => ({ id, ...S[id] })); }
  // rows given by hand that nearly agree become one line, as long as nobody stands in the same column
  const lines = []; for (const r of [...new Set(ids.map(i => C[i][1]))].sort((p, q) => p - q)) {
    const here = ids.filter(i => C[i][1] === r), last = lines[lines.length - 1];
    if (last && r - last.r <= .45 && here.every(i => last.ids.every(j => Math.abs(C[i][0] - C[j][0]) >= .75))) last.ids.push(...here); else lines.push({ r, ids: here });
  }
  // links between neighbours in a row need room for their words
  const roads = [...way.roads, ...(way.gone || []), ...g.links], facing = {}; for (const l of roads) { const a = C[l.from], b = C[l.to]; if (!a || !b || a[1] !== b[1] || Math.abs(a[0] - b[0]) > 1.6) continue; const c = Math.min(a[0], b[0]); facing[c] = Math.max(facing[c] || 0, opt.room ? opt.room(l, round).w : 0); }
  const X = {}, cs = [...new Set(ids.map(i => C[i][0]))].sort((p, q) => p - q), margin = 36;
  const widest = (c, k) => Math.max(...ids.filter(i => C[i][0] === c).map(i => S[i][k]));
  const spread = () => cs.forEach((c, i) => {
    if (!i) { X[c] = up(widest(c, 'l') + margin); return; }
    let x = 0;
    for (let j = 0; j < i; j++) {
      const p = cs[j], pairs = ids.filter(a => C[a][0] === p).flatMap(a => ids.filter(b => C[b][0] === c && Math.abs(C[a][1] - C[b][1]) < .75).map(b => S[a].r + S[b].l));
      const need = c - p >= .75 || pairs.length ? (pairs.length ? Math.max(...pairs) : (widest(p, 'r') + widest(c, 'l')) * .9) + Math.max(gapX, facing[p] || 0) * Math.max(1, Math.min(1.2, c - p)) : (c - p) * 200;
      x = Math.max(x, X[p] + need);
    }
    X[c] = up(x) + (more[0][c] || 0);
  });
  spread();
  // A head can be wider than the tiles below it: whoever stands further on in that row makes room for it. far: how far it goes, by the last
  // one of those tiles
  const at = i => X[C[i][0]], ends = q => Math.min(...q.row.map(s => at(s.id) - s.l)) + q.w, tip = q => q.row.map(s => s.id).reduce((a, b) => (at(b) > at(a) ? b : a)), far = table();
  for (const q of stages.slice().reverse()) {
    const next = ids.filter(i => C[i][1] === q.top && at(i) > at(tip(q))).sort((a, b) => at(a) - at(b))[0], lack = next ? up(ends(q) + 12 + S[next].l - at(next)) : 0;
    if (lack > 0) { more[0][C[next][0]] = (more[0][C[next][0]] || 0) + lack; spread(); }
  }
  for (const q of stages) far[tip(q)] = Math.max(far[tip(q)] || 0, ends(q));
  const between = {}; if (opt.room) for (const l of roads) between[[l.from, l.to].sort()] = Math.max(between[[l.from, l.to].sort()] || 0, opt.room(l, round).h);
  // A road to the next row that finds somebody in its way along either row goes between the two, on a lane of its own. For each row: how far
  // down it has to be for that, once the row above has its place. Where another way out of the same place goes straight on down, that one
  // keeps room for its words behind the place where they part.
  const lane = lines.map(() => []); for (const { way, turn, pos } of views) for (const s of way.roads) {
    if (!pos[s.from] || !pos[s.to] || turn[s.key]) continue;
    const [i, j] = [s.from, s.to].map(id => lines.findIndex(ln => ln.ids.includes(id))), [p, q] = [C[s.from][0], C[s.to][0]], on = (n, not) => lines[n].ids.filter(k => k !== not && pos[k] && C[k][0] > Math.min(p, q) - .5 && C[k][0] < Math.max(p, q) + .5), first = on(i, s.from), last = on(j, s.to);
    if (Math.abs(i - j) !== 1 || Math.abs(p - q) < .75 || !first.length || !last.length) continue;
    const [over, under] = i < j ? [first, last] : [last, first], fork = i < j && way.roads.some(o => o.from === s.from && last.includes(o.to) && Math.abs(C[o.to][0] - p) < .5), n = Math.max(i, j);
    lane[n].push(y => up(y + Math.max(...over.map(k => S[k].b)) + 29) + (fork ? 49 : 29) + Math.max(...under.map(k => S[k].t)));
  }
  const Y = {}; lines.forEach((ln, i) => {
    let y = Math.max(...ln.ids.map(k => S[k].t)) + margin - 8; for (const f of lane[i]) y = Math.max(y, f(Y[lines[i - 1].r]));
    for (let j = 0; j < i; j++) for (const a of lines[j].ids) for (const b of ln.ids) {
      const [p, q] = [X[C[a][0]], X[C[b][0]]], near = Math.abs(p - q) < S[a].r + S[b].l + 24 || (p > q && p - S[a].l < far[b] + 12);
      y = Math.max(y, Y[lines[j].r] + (near ? S[a].b + Math.max(gapY, between[[a, b].sort()] || 0) + S[b].t : 36 + (j === i - 1 ? 60 : 0)));
    }
    Y[ln.r] = up(y) + Math.max(0, ...ln.ids.map(id => more[1][C[id][1]] || 0));
  });
  const row = table(); for (const ln of lines) for (const i of ln.ids) row[i] = Y[ln.r];
  const P = table(), deep = q => (q.in ? 1 + deep(stages.find(o => o.id === q.in) || {}) : 0); for (const id of ids) P[id] = [X[C[id][0]], row[id]];
  for (const q of stages) { P[q.id] = [Math.min(...q.row.map(s => P[s.id][0] - s.l)) + q.x, Math.min(...q.row.map(s => P[s.id][1] - s.t)) + q.up + q.h - q.y]; S[q.id] = { l: q.x, r: q.w - q.x, t: q.h - q.y, b: q.y }; }
  return { P, S, tall, bent: views[0].turn, W: Math.max(...ids.map(i => P[i][0] + S[i].r), ...stages.map(q => P[q.id][0] - q.x + q.w + RIM * deep(q))) + margin, H: Math.max(...ids.map(i => P[i][1] + S[i].b)) + margin };
}
module.exports = { layout, cells, drawn, turns, U, RIM, BEND };
