// Lines and the words on them. Lines run square on a 12 px lattice, like tracks: they keep clear of every piece, prefer
// few bends, cross each other only when the way round is much longer, and never share a track. The lesser ways out of one
// gate are the exception: they leave it as one trunk and part further on.
// Rectangles are [x0, y0, x1, y1]. A node is { hit: [rectangles], ports: [{ x, y, dx, dy, cost }] }; (dx, dy) points outwards.
const U = 12, NEAR = 11, OUT = NEAR + .01, STEP = 10, BEND = 46, CROSS = 140, SHARE = 520, WALL = 900;
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const inside = (b, x, y, m = 0) => x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m;
const overlap = (a, b, m = 0) => Math.max(0, Math.min(a[2], b[2]) + m - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) + m - Math.max(a[1], b[1]));
const n1 = v => +v.toFixed(1);

// smallest first; keys are integers
function heap() {
  let n = 0; const K = [], V = [];
  return {
    clear() { n = 0; }, get size() { return n; },
    push(k, v) { let i = n++; while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; },
    pop() { const top = V[0], k = K[--n], v = V[n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; return top; },
    peek: () => K[0],
  };
}

// ---- corner points -> a path ----
// A corner is a quarter circle lying on the floor, like the corners of the tiles, so it is Q times as high as it is wide.
const R = 17, Q = .577;
const bends = (c, i) => { // how far before and after point i its corner reaches
  const a = c[i - 1], b = c[i], z = c[i + 1]; if (!a || !z) return [0, 0, 0];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), M = Math.hypot(z[0] - b[0], z[1] - b[1]), flat = a[1] === b[1], f = Math.min(1, L / 2 / (flat ? R : R * Q), M / 2 / (flat ? R * Q : R));
  return [f * (flat ? R : R * Q), f * (flat ? R * Q : R), f];
};
// cut: how much shorter the path ends than its last point; gaps: [segment, from, to], pieces left out where something passes over
function trail(c, { cut = 0, gaps = [] } = {}) {
  const at = (a, b, t) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return `${n1(a[0] + (b[0] - a[0]) * t / L)},${n1(a[1] + (b[1] - a[1]) * t / L)}`; };
  let d = `M${n1(c[0][0])},${n1(c[0][1])}`;
  for (let i = 1; i < c.length; i++) {
    const a = c[i - 1], b = c[i], z = c[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), [p, q, f] = bends(c, i);
    for (const g of gaps.filter(g => g[0] === i - 1).sort((x, y) => x[1] - y[1])) d += `L${at(a, b, g[1])}M${at(a, b, g[2])}`;
    if (!z) return d + `L${at(a, b, Math.max(0, L - cut))}`;
    const turn = (b[0] - a[0]) * (z[1] - b[1]) - (b[1] - a[1]) * (z[0] - b[0]);
    d += `L${at(a, b, L - p)}A${n1(R * f)},${n1(R * Q * f)} 0 0 ${turn > 0 ? 1 : 0} ${at(b, z, q)}`;
  }
  return d;
}
// the same with what others need to know about it: straight parts with their lengths, whole length, both ends
function finish(raw) {
  const c = raw.filter((p, i, q) => !i || i === q.length - 1 || !((q[i - 1][0] === p[0] && p[0] === q[i + 1][0]) || (q[i - 1][1] === p[1] && p[1] === q[i + 1][1])));
  const seg = c.slice(1).map((b, i) => [...c[i], ...b, Math.hypot(b[0] - c[i][0], b[1] - c[i][1])]);
  // a round corner is shorter than a square one
  const len = seg.reduce((s, g) => s + g[4], 0) - c.reduce((s, p, i) => { const [x, y] = bends(c, i); return s + (x + y - Math.PI / 4 * (3 * (x + y) - Math.sqrt((3 * x + y) * (x + 3 * y)))); }, 0);
  return { d: trail(c), pts: c, seg, len, s: c[0], e: c[c.length - 1], from: c[c.length - 2] };
}

// soft: rectangles worth avoiding, with an optional weight; closed: [{ b, has(id) }], areas for lines that start or end inside only
function routeAll(links, nodes, frame, soft = [], closed = []) {
  const X0 = Math.floor(frame[0] / U) * U, Y0 = Math.floor(frame[1] / U) * U, W = Math.ceil((frame[2] - X0) / U) + 1, H = Math.ceil((frame[3] - Y0) / U) + 1, N = W * H;
  const wall = new Uint8Array(N), tax = new Uint16Array(N), hor = new Uint8Array(N), ver = new Uint8Array(N);
  const paint = (b, m, f) => { for (let y = Math.max(0, Math.ceil((b[1] - m - Y0) / U)); y <= Math.min(H - 1, Math.floor((b[3] + m - Y0) / U)); y++) for (let x = Math.max(0, Math.ceil((b[0] - m - X0) / U)); x <= Math.min(W - 1, Math.floor((b[2] + m - X0) / U)); x++) f(y * W + x); };
  for (const id in nodes) for (const b of nodes[id].hit) { paint(b, NEAR, i => { wall[i] = 1; }); paint(b, 23, i => { tax[i] = Math.max(tax[i], 4); }); }
  for (const b of soft) paint(b, b[4] ? 0 : 3, i => { tax[i] += b[4] || 70; });
  for (let x = 0; x < W; x++) for (const y of [0, H - 1]) tax[y * W + x] += 8;
  for (let y = 0; y < H; y++) for (const x of [0, W - 1]) tax[y * W + x] += 8;

  const G = new Int32Array(N * 4), from = new Int32Array(N * 4), age = new Int32Array(N * 4), open = heap(); let now = 0;
  const used = new Map(), key = (id, k) => id + '|' + k; // how many lines a port already serves
  // the lattice cell a line reaches first when it leaves a port
  const cell = p => {
    let x = p.dx ? (p.dx > 0 ? Math.ceil((p.x + OUT - X0) / U) : Math.floor((p.x - OUT - X0) / U)) : Math.round((p.x - X0) / U), y = p.dy ? (p.dy > 0 ? Math.ceil((p.y + OUT - Y0) / U) : Math.floor((p.y - OUT - Y0) / U)) : Math.round((p.y - Y0) / U);
    for (let i = 0; i < 4 && x >= 0 && y >= 0 && x < W && y < H && wall[y * W + x]; i++) { x += p.dx; y += p.dy; } // a port in the foot of a sign
    return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
  };
  const D = (dx, dy) => (dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3);

  // entering an area that is none of its business costs a line as much as a long way round
  const shut = (l, v) => { for (const c of closed) if (!c.has(l.from) && !c.has(l.to)) paint(c.b, 0, i => { tax[i] += v; }); };
  // Where a line may leave the trunk: any cell of a line that already goes out of the same gate, far enough from both its ends.
  // What the way up to there costs does not depend on who else is on the floor.
  // Leaving after the trunk has turned is possible, but then nobody sees where the first way out begins.
  const FORK = 4, SEED = 1000, stem = (r, at) => { const c = r.cells, o = r.skip || 0; let i = o + 1; while (i < at && c[i + 1] - c[i] === c[o + 1] - c[o]) i++; return at * 3 + (i < at ? 130 : 0); };
  function search(l, kin) { shut(l, 60); try { return find(l, kin); } finally { shut(l, -60); } }
  function find(l, kin = []) {
    const A = nodes[l.from].ports, B = nodes[l.to].ports, goal = new Map(); let gx0 = 1e9, gy0 = 1e9, gx1 = -1, gy1 = -1, best = null;
    B.forEach((p, k) => { const c = cell(p); if (c < 0) return; if (!goal.has(c)) goal.set(c, []); goal.get(c).push([D(-p.dx, -p.dy), (p.cost || 0) + (p.in || 0) + (used.get(key(l.to, k)) ? 300 : 0), k]); const x = c % W, y = (c / W) | 0; gx0 = Math.min(gx0, x); gx1 = Math.max(gx1, x); gy0 = Math.min(gy0, y); gy1 = Math.max(gy1, y); });
    const h = i => { const x = i % W, y = (i / W) | 0; return STEP * ((x < gx0 ? gx0 - x : x > gx1 ? x - gx1 : 0) + (y < gy0 ? gy0 - y : y > gy1 ? y - gy1 : 0)); };
    now++; open.clear();
    A.forEach((p, k) => { const c = cell(p); if (c < 0) return; const s = c * 4 + D(p.dx, p.dy), g = (p.cost || 0) + (p.out || 0) + (used.get(key(l.from, k)) ? 300 : 0) + (wall[c] ? 200 : 0); if (age[s] === now && G[s] <= g) return; age[s] = now; G[s] = g; from[s] = -1 - k; open.push(g + h(c), s); });
    const seeds = []; for (const r of kin) for (let at = (r.skip || 0) + FORK; at < r.cells.length - 4; at++) {
      const c = r.cells[at], e = c - r.cells[at - 1], s = c * 4 + (e === 1 ? 0 : e === W ? 1 : e === -1 ? 2 : 3), g = stem(r, at);
      if (age[s] === now && G[s] <= g) continue; age[s] = now; G[s] = g; from[s] = -SEED - seeds.length; seeds.push({ r, at }); open.push(g + h(c), s);
    }
    while (open.size) {
      if (best && open.peek() >= best.g) break;
      const s = open.pop(), c = s >> 2, d = s & 3, g = G[s], x = c % W, y = (c / W) | 0;
      const t = goal.get(c);
      if (t) for (const [into, cost, k] of t) { if (into === ((d + 2) & 3)) continue; const v = g + cost + (into === d ? 0 : BEND + 30); if (!best || v < best.g) best = { g: v, s, k }; }
      for (let q = 0; q < 4; q++) {
        if (q === ((d + 2) & 3)) continue;
        const nx = x + DX[q], ny = y + DY[q]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const i = ny * W + nx, flat = !(q & 1), along = flat ? hor : ver, across = flat ? ver : hor;
        let v = g + STEP + tax[i] + (wall[i] ? WALL : 0) + (along[i] ? SHARE : across[i] ? CROSS : 0);
        // turning where another line runs would hide the corner
        if (q !== d) v += BEND + (from[s] > -SEED && (hor[c] || ver[c]) ? 120 : 0);
        const p = flat ? W : 1; if ((i >= p && along[i - p]) || (i + p < N && along[i + p])) v += 9;
        const e = i * 4 + q; if (age[e] === now && G[e] <= v) continue;
        age[e] = now; G[e] = v; from[e] = s; open.push(v + h(i), e);
      }
    }
    if (!best) return null;
    const cells = []; let s = best.s; while (s >= 0) { cells.push(s >> 2); s = from[s]; } cells.reverse();
    if (s <= -SEED) { const { r, at } = seeds[-SEED - s]; return { cost: best.g, cells: [...r.cells.slice(0, at), ...cells], a: r.a, b: best.k, kin: r, skip: at }; }
    return { cost: best.g, cells, a: -1 - s, b: best.k };
  }
  const mark = (r, v, l) => {
    for (let i = r.skip ? r.skip + 1 : 0; i < r.cells.length; i++) { const c = r.cells[i], p = r.cells[i - 1], q = r.cells[i + 1], pa = nodes[l.from].ports[r.a], pb = nodes[l.to].ports[r.b]; const flat = (p !== undefined ? Math.abs(c - p) === 1 : !!pa.dx) || (q !== undefined ? Math.abs(c - q) === 1 : !!pb.dx), tall = (p !== undefined ? Math.abs(c - p) === W : !!pa.dy) || (q !== undefined ? Math.abs(c - q) === W : !!pb.dy); if (flat) hor[c] += v; if (tall) ver[c] += v; }
    for (const [id, k] of r.skip ? [[l.to, r.b]] : [[l.from, r.a], [l.to, r.b]]) used.set(key(id, k), (used.get(key(id, k)) || 0) + v);
  };
  const mid = id => { const p = nodes[id].hit[0]; return [(p[0] + p[2]) / 2, (p[1] + p[3]) / 2]; };
  const res = [], order = links.map((l, i) => { const a = mid(l.from), b = mid(l.to); return { l, i, d: Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) * 1.2 + (l.rank || 0) * 4000 }; }).sort((p, q) => p.d - q.d);
  // straight spokes of a round table: from edge to edge, no search; several between the same two run side by side
  const pair = l => [l.from, l.to].sort().join('|'), twins = {}; for (const l of links) if (l.direct) (twins[pair(l)] ??= []).push(l);
  for (const { l, i } of order) if (l.direct) {
    const all = twins[pair(l)], [p, q] = [l.from, l.to].sort().map(id => nodes[id].centre), gap = (all.indexOf(l) - (all.length - 1) / 2) * 24 / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1), move = c => [c[0] - (q[1] - p[1]) * gap, c[1] + (q[0] - p[0]) * gap];
    const a = move(nodes[l.from].centre), b = move(nodes[l.to].centre), clip = (p, q, bs) => { let t = 0; for (const r of bs) { const dx = q[0] - p[0], dy = q[1] - p[1], tx = dx ? ((dx > 0 ? r[2] : r[0]) - p[0]) / dx : 9, ty = dy ? ((dy > 0 ? r[3] : r[1]) - p[1]) / dy : 9; if (inside(r, p[0], p[1], .1)) t = Math.max(t, Math.min(tx, ty)); } return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    const s = clip(a, b, nodes[l.from].rim || nodes[l.from].hit), e = clip(b, a, nodes[l.to].rim || nodes[l.to].hit), L = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1, out = finish([s, e]);
    for (let t = 0; t <= L; t += 5) { const x = Math.round((s[0] + (e[0] - s[0]) * t / L - X0) / U), y = Math.round((s[1] + (e[1] - s[1]) * t / L - Y0) / U); if (x >= 0 && y >= 0 && x < W && y < H) tax[y * W + x] = Math.max(tax[y * W + x], 240); }
    res[i] = { ...out, hits: 0, direct: 1 };
  }
  // ---- what is laid at once: one line, or all that share the trunk of a gate (l.trunk names it) ----
  const units = [], trunk = {}, found = [];
  for (const o of order) if (!o.l.direct) { const t = o.l.trunk; if (t && trunk[t]) trunk[t].push(o); else { units.push([o]); if (t) trunk[t] = units[units.length - 1]; } }
  const lay = u => u.forEach((o, n) => { const r = found[o.i] = search(o.l, u.slice(0, n).map(p => found[p.i]).filter(Boolean)); if (r) mark(r, 1, o.l); });
  const lift = u => { for (const o of u) if (found[o.i]) mark(found[o.i], -1, o.l); }, keep = u => u.map(o => found[o.i]);
  const back = (u, old) => { lift(u); u.forEach((o, n) => { found[o.i] = old[n]; if (old[n]) mark(old[n], 1, o.l); }); };
  // what a unit costs among everyone who is on the floor now
  const cost = u => { lift(u); let s = 0; for (const o of u) { const r = found[o.i]; if (!r) { s += 1e6; continue; } shut(o.l, 60); s += price(r, o.l); shut(o.l, -60); mark(r, 1, o.l); } return s; };
  units.forEach(lay);
  // once everybody has a place, whoever had to cross or go round tries again
  for (let round = 0; round < 2; round++) for (const u of units) { const old = keep(u), was = cost(u); lift(u); lay(u); if (cost(u) > was) back(u, old); }
  // two that cross swap ways: neither finds that alone, because the other one is in its way
  const ground = u => new Set(keep(u).flatMap(r => (r ? r.cells : []))), meet = (u, v) => { const s = ground(u); for (const c of ground(v)) if (s.has(c)) return true; return false; };
  units.forEach((u, m) => units.slice(m + 1).forEach(v => {
    if (!meet(u, v)) return;
    const old = [keep(u), keep(v)]; let low = cost(u) + cost(v), best = old;
    for (const [a, b] of [[u, v], [v, u]]) { lift(u); lift(v); lay(a); lay(b); const now = cost(u) + cost(v); if (now < low - 1) { low = now; best = [keep(u), keep(v)]; } back(u, old[0]); back(v, old[1]); }
    if (best !== old) { back(u, best[0]); back(v, best[1]); }
  }));
  function price(r, l) {
    const A = nodes[l.from].ports[r.a], B = nodes[l.to].ports[r.b], first = r.skip || 0; let d = D(A.dx, A.dy), g = (B.cost || 0) + (B.in || 0) + (used.get(key(l.to, r.b)) ? 300 : 0) + (first ? stem(r.kin, first) : (A.cost || 0) + (A.out || 0) + (used.get(key(l.from, r.a)) ? 300 : 0) + (wall[r.cells[0]] ? 200 : 0));
    if (first) { const e = r.cells[first] - r.cells[first - 1]; d = e === 1 ? 0 : e === W ? 1 : e === -1 ? 2 : 3; }
    for (let i = first + 1; i < r.cells.length; i++) { const c = r.cells[i - 1], e = r.cells[i], q = e - c === 1 ? 0 : e - c === W ? 1 : e - c === -1 ? 2 : 3, flat = !(q & 1), along = flat ? hor : ver, across = flat ? ver : hor, p = flat ? W : 1; g += STEP + tax[e] + (wall[e] ? WALL : 0) + (along[e] ? SHARE : across[e] ? CROSS : 0) + (q !== d ? BEND + ((!first || i > first + 1) && (hor[c] || ver[c]) ? 120 : 0) : 0) + ((e >= p && along[e - p]) || (e + p < N && along[e + p]) ? 9 : 0); d = q; }
    return g + (d === D(-B.dx, -B.dy) ? 0 : BEND + 30);
  }
  for (const { l, i } of order) if (!l.direct) {
    const r = found[i], A = nodes[l.from].ports, B = nodes[l.to].ports;
    if (!r) { res[i] = { ...finish([[A[0].x, A[0].y], [B[0].x, B[0].y]]), hits: 1 }; continue; }
    const pt = c => [X0 + (c % W) * U, Y0 + ((c / W) | 0) * U], a = A[r.a], b = B[r.b], cells = r.cells.map(pt);
    const q = a.tuck || 0, begin = [a.x - a.dx * q, a.y - a.dy * q]; // lines are drawn under the pieces
    res[i] = { ...finish([begin, ...cells, [b.x, b.y]]), tuck: q, hits: r.cells.filter((c, k) => wall[c] && k && k < r.cells.length - 1).length ? 1 : 0, a: r.a, b: r.b };
    // a branch is drawn from a little before it parts, so that its corner grows out of the trunk
    if (r.skip) Object.assign(res[i], { own: { ...finish([...cells.slice(r.skip - 2), [b.x, b.y]]), shade: finish([...cells.slice(r.skip), [b.x, b.y]]).pts }, kin: found.indexOf(r.kin), stem: finish([begin, ...cells.slice(0, r.skip + 1)]) });
  }
  // how far along a line its words may start: after the last branch has left it
  res.forEach((r, i) => { if (!r || !r.stem) return; r.fork = Math.max(r.fork || 0, r.stem.len); const p = res[r.kin]; if (!links[i].faint) p.fork = Math.max(p.fork || 0, r.stem.len); });
  return res;
}

// tags: [{ i: route, num, head: { w, h }, meta: { w, h }, early }]. Finds where the number, the words above and the facts below go.
// Returns per route { dot: [x, y], head: [x, y of the top, anchor], meta: same, hit, over } with nothing covering anything else;
// over: a line runs under the words, so they need a ground of their own.
function placeTags(tags, routes, blocked, frame, disc = 10.5, rims = []) {
  const taken = [], out = [];
  const lines = routes.flatMap((r, k) => (r.own || r).seg.map(s => ({ k, b: [Math.min(s[0], s[2]) - 3, Math.min(s[1], s[3]) - 3, Math.max(s[0], s[2]) + 3, Math.max(s[1], s[3]) + 3], s, slant: s[0] !== s[2] && s[1] !== s[3] })));
  const tips = routes.map(r => { const [x, y] = r.e; return [x - 13, y - 9, x + 13, y + 9]; });
  const meets = (o, b) => { if (!o.slant) return overlap(o.b, b, 0) > 0; const [x1, y1, x2, y2] = o.s; for (let t = 0; t <= 1; t += .04) if (inside(b, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2)) return true; return false; };
  for (const t of tags.slice().sort((a, b) => routes[a.i].len - routes[b.i].len)) {
    const r = routes[t.i], w = Math.max(t.head.w, t.meta.w), h = t.head.h + t.meta.h, gap = t.num ? disc + 4 : 6, wide = t.num ? Math.max(disc, t.nw || 0) : 0; let best = null, run = 0;
    for (const [x1, y1, x2, y2, L] of r.seg) {
      const flat = y1 === y2, tall = x1 === x2, before = run; run += L; if (L < 22) continue;
      // where several lines still run as one, words would belong to all of them
      const free = r.fork || 0, lo = free ? Math.max(0, free + 9 - before) / L : 0; if (lo > .96) continue;
      for (const g of [.5, .38, .62, .26, .74, .15, .85]) {
        const f = lo + (1 - lo) * g, cx = x1 + (x2 - x1) * f, cy = y1 + (y2 - y1) * f, spots = [], end = before + L * f;
        // the number keeps off the arrow head and the first pixels of the line
        if (t.num && (end < 14 || r.len - end < 26)) continue;
        if (!w) spots.push([null, null, 0]);
        else if (flat) {
          const above = (q, dy) => [cx, cy - gap - q - dy, 'middle'], below = dy => [cx, cy + gap + dy, 'middle'];
          spots.push([above(t.head.h, 0), below(1), 0], [above(h, 0), [cx, cy - gap - t.meta.h, 'middle'], 7], [below(1), below(1 + t.head.h), 9]);
        } else if (tall) {
          for (const [s, a, pen] of [[1, 'start', 3], [-1, 'end', 5]]) { const x = cx + s * (wide + 7), y = cy - h / 2; spots.push([[x, y, a], [x, y + t.head.h, a], pen]); }
        } else for (const [sx, sy, pen] of [[0, -1, 0], [0, 1, 2], [1, 0, 2], [-1, 0, 2], [1, -1, 4], [-1, -1, 4], [1, 1, 5], [-1, 1, 5]]) { const x = cx + sx * (wide + 6), a = sx > 0 ? 'start' : sx < 0 ? 'end' : 'middle', y = sy < 0 ? cy - (sx ? 4 : gap) - h : sy > 0 ? cy + (sx ? 4 : gap) : cy - h / 2; spots.push([[x, y, a], [x, y + t.head.h, a], pen]); }
        for (const [head, meta, pen] of spots) {
          const rect = (p, q) => (p && q.w ? [p[0] - (p[2] === 'middle' ? q.w / 2 : p[2] === 'end' ? q.w : 0), p[1], p[0] + (p[2] === 'middle' ? q.w / 2 : p[2] === 'end' ? 0 : q.w), p[1] + q.h] : null);
          const boxes = [rect(head, t.head), rect(meta, t.meta)].filter(Boolean), dot = t.num ? [cx - wide, cy - disc, cx + wide, cy + disc] : null;
          let c = pen, over = 0; c += (t.early ? (end - free) * .11 : Math.abs(end - (r.len + free) / 2) * .05) + Math.abs(g - .5) * 8 - Math.min(L * (1 - lo), 160) * .05 + (flat && w > L - 16 ? (w - L + 16) * .5 : 0), hit = 0;
          for (const b of dot ? [...boxes, dot] : boxes) {
            for (const o of blocked) hit += overlap(b, o, 2);
            for (const o of taken) hit += overlap(b, o, 3);
            if (b[0] < frame[0] || b[1] < frame[1] || b[2] > frame[2] || b[3] > frame[3]) hit += 400;
            for (const o of lines) { if (b === dot && o.k === t.i) continue; if (meets(o, b)) { c += o.k === t.i ? 40 : 75; over = 1; } }
            for (const o of tips) if (overlap(b, o) > 0) c += 60;
            if (b !== dot) for (const o of rims) if (overlap(b, o) > 0) c += 14;
          }
          c += hit ? 260 + hit * 2 : 0;
          if (!best || c < best.c) best = { c, hit, over, dot: [cx, cy], head, meta, boxes: dot ? [...boxes, dot] : boxes };
        }
      }
    }
    if (!best) { const s = r.seg[0]; best = { hit: 0, dot: [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2], head: w ? [(s[0] + s[2]) / 2, s[1] - gap - h, 'middle'] : null, meta: w ? [(s[0] + s[2]) / 2, s[1] - gap - t.meta.h, 'middle'] : null, boxes: [] }; }
    taken.push(...best.boxes); out[t.i] = best;
  }
  return out;
}
module.exports = { routeAll, placeTags, trail, overlap, inside };
