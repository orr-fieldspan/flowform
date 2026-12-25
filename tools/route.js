// Lines and the words on them. Lines run square on a 12 px lattice, like tracks: they keep clear of every piece, prefer
// few bends, cross each other only when the way round is much longer, and never share a track. The road is the exception. Ways that
// leave one gate together begin as one and part further on, and ways that meet at a step run into one before they get there.
// Rectangles are [x0, y0, x1, y1], and one with something behind that may have a road close to it. A node is { hit: [rectangles], ports: [{ x, y, dx, dy, cost }] }; (dx, dy) points outwards.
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
// A corner is a quarter circle lying on the floor, like the corners of the tiles, so it is Q times as high as it is wide. r and q say
// so for one path; seen straight from above, q is 1.
const R = 17, Q = .577;
const bends = (c, i, R, Q) => { // how far before and after point i its corner reaches
  const a = c[i - 1], b = c[i], z = c[i + 1]; if (!a || !z) return [0, 0, 0];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), M = Math.hypot(z[0] - b[0], z[1] - b[1]), flat = a[1] === b[1], f = Math.min(1, L / 2 / (flat ? R : R * Q), M / 2 / (flat ? R * Q : R));
  return [f * (flat ? R : R * Q), f * (flat ? R * Q : R), f];
};
// cut: how much shorter the path ends than its last point; gaps: [segment, from, to], pieces left out where something passes over
function trail(c, { cut = 0, gaps = [], r: R = 17, q: Q = .577 } = {}) {
  const at = (a, b, t) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return `${n1(a[0] + (b[0] - a[0]) * t / L)},${n1(a[1] + (b[1] - a[1]) * t / L)}`; };
  let d = `M${n1(c[0][0])},${n1(c[0][1])}`;
  for (let i = 1; i < c.length; i++) {
    const a = c[i - 1], b = c[i], z = c[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), [p, q, f] = bends(c, i, R, Q);
    for (const g of gaps.filter(g => g[0] === i - 1).sort((x, y) => x[1] - y[1])) d += `L${at(a, b, g[1])}M${at(a, b, g[2])}`;
    if (!z) return d + `L${at(a, b, Math.max(0, L - cut))}`;
    const turn = (b[0] - a[0]) * (z[1] - b[1]) - (b[1] - a[1]) * (z[0] - b[0]);
    d += `L${at(a, b, L - p)}A${n1(R * f)},${n1(R * Q * f)} 0 0 ${turn > 0 ? 1 : 0} ${at(b, z, q)}`;
  }
  return d;
}
// the same with what others need to know about it: straight parts with their lengths, whole length, both ends
function finish(raw, r = R, q = Q) {
  const c = raw.filter((p, i, q) => !i || i === q.length - 1 || !((q[i - 1][0] === p[0] && p[0] === q[i + 1][0]) || (q[i - 1][1] === p[1] && p[1] === q[i + 1][1])));
  const seg = c.slice(1).map((b, i) => [...c[i], ...b, Math.hypot(b[0] - c[i][0], b[1] - c[i][1])]);
  // a round corner is shorter than a square one
  const len = seg.reduce((s, g) => s + g[4], 0) - c.reduce((s, p, i) => { const [x, y] = bends(c, i, r, q); return s + (x + y - Math.PI / 4 * (3 * (x + y) - Math.sqrt((3 * x + y) * (x + 3 * y)))); }, 0);
  return { d: trail(c, { r, q }), pts: c, seg, len, s: c[0], e: c[c.length - 1], from: c[c.length - 2] };
}

// links: [{ from, to, rank, road, trunk, join, turn, ends }]. Ways with the same `trunk` begin as one, and those with the same `join` end
// as one. turn: 1 or -1 for a road that leaves on that side and comes back on it. ends: the sides it has to leave and to come in at.
// soft: rectangles worth avoiding, with an optional weight; closed: [{ b, has(id, link) }], areas for lines that start or end inside only.
// The road is laid first. settle(routes) then says what stands on it, as rectangles that all other lines keep away from.
function routeAll(links, nodes, frame, soft = [], closed = [], settle) {
  const X0 = Math.floor(frame[0] / U) * U, Y0 = Math.floor(frame[1] / U) * U, W = Math.ceil((frame[2] - X0) / U) + 1, H = Math.ceil((frame[3] - Y0) / U) + 1, N = W * H;
  const wall = new Uint8Array(N), tax = new Uint16Array(N), tight = new Uint8Array(N), hor = new Uint8Array(N), ver = new Uint8Array(N);
  const paint = (b, m, f) => { for (let y = Math.max(0, Math.ceil((b[1] - m - Y0) / U)); y <= Math.min(H - 1, Math.floor((b[3] + m - Y0) / U)); y++) for (let x = Math.max(0, Math.ceil((b[0] - m - X0) / U)); x <= Math.min(W - 1, Math.floor((b[2] + m - X0) / U)); x++) f(y * W + x); };
  for (const id in nodes) for (const b of nodes[id].hit) { paint(b, NEAR, i => { wall[i] = 1; }); paint(b, 23, i => { tax[i] = Math.max(tax[i], 4); }); if (!b[4]) paint(b, 26, i => { tight[i] = 30; }); } // tight: a road would touch it
  for (const b of soft) paint(b, b[4] ? 0 : 3, i => { tax[i] += b[4] || 70; });
  for (let x = 0; x < W; x++) for (const y of [0, H - 1]) tax[y * W + x] += 8;
  for (let y = 0; y < H; y++) for (const x of [0, W - 1]) tax[y * W + x] += 8;

  const G = new Int32Array(N * 4), from = new Int32Array(N * 4), age = new Int32Array(N * 4), open = heap(); let now = 0, looked = 0, work = 0;
  // for one search: the cells where the line may arrive or run into another one, as places in two lists, and how far a column and a row are from them
  const goalAt = new Int32Array(N), meetAt = new Int32Array(N), hx = new Int32Array(W), hy = new Int32Array(H);
  const used = new Map(), key = (id, k) => id + '|' + k; // how many lines a port already serves
  // the lattice cell a line reaches first when it leaves a port
  const cell = p => {
    let x = p.dx ? (p.dx > 0 ? Math.ceil((p.x + OUT - X0) / U) : Math.floor((p.x - OUT - X0) / U)) : Math.round((p.x - X0) / U), y = p.dy ? (p.dy > 0 ? Math.ceil((p.y + OUT - Y0) / U) : Math.floor((p.y - OUT - Y0) / U)) : Math.round((p.y - Y0) / U);
    for (let i = 0; i < 4 && x >= 0 && y >= 0 && x < W && y < H && wall[y * W + x]; i++) { x += p.dx; y += p.dy; } // a port in the foot of a sign
    return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
  };
  // what it costs to use a port, and which ones fit a road that turns round at the end of a row: on that side only
  const toll = (l, p) => (p.cost || 0) + (l.road ? p.road || 0 : 0), side = p => p.as || (p.dx ? (p.dx > 0 ? 'right' : 'left') : p.dy > 0 ? 'down' : 'top'), fits = (l, p, end) => (l.ends && l.ends[end] ? side(p) === l.ends[end] : !l.turn || (p.dx === l.turn && !p.road));
  const D = (dx, dy) => (dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3), way = e => (e === 1 ? 0 : e === W ? 1 : e === -1 ? 2 : 3), busy = (id, k) => (used.get(key(id, k)) ? 300 : 0);

  // entering an area that is none of its business costs a line as much as a long way round
  const shut = (l, v) => { for (const c of closed) if (!c.has(l.from, l) && !c.has(l.to, l)) paint(c.b, 0, i => { tax[i] += v; }); };
  // Where a line may leave the trunk: any cell of a line that already goes out of the same place, far enough from both its ends.
  // What the way up to there costs does not depend on who else is on the floor. They part early, so that every way has room for what
  // stands on it.
  // Leaving after the trunk has turned is possible, but then nobody sees where the first way out begins.
  const FORK = 4, SEED = 1000, stem = (r, at) => { const c = r.cells, o = r.skip || 0; let i = o + 1; while (i < at && c[i + 1] - c[i] === c[o + 1] - c[o]) i++; return at * 12 + (i < at ? 130 : 0); };
  // Where it may run into one that goes to the same place: behind whatever stands on that one, which needs some room. Where that one
  // turns a corner, it may also go straight on, so that the other one comes in from the side.
  const STAND = 8, tail = (r, at) => (r.cells.length - 1 - at) * 3 + 20;
  function search(l, kin, ahead) {
    const goal = [], meet = []; shut(l, 60);
    try { return find(l, kin, ahead, goal, meet); } finally { shut(l, -60); for (const g of goal) goalAt[g.c] = 0; for (const m of meet) meetAt[m.c] = 0; }
  }
  function find(l, kin, ahead, goal, meet) {
    const A = nodes[l.from].ports, B = nodes[l.to].ports, turn = l.road ? 70 : BEND, side = l.road ? 60 : 9; let gx0 = 1e9, gy0 = 1e9, gx1 = -1, gy1 = -1, best = null;
    const aim = c => { const x = c % W, y = (c / W) | 0; gx0 = Math.min(gx0, x); gx1 = Math.max(gx1, x); gy0 = Math.min(gy0, y); gy1 = Math.max(gy1, y); };
    B.forEach((p, k) => { const c = fits(l, p, 1) ? cell(p) : -1; if (c < 0) return; if (!goalAt[c]) goalAt[c] = goal.push({ c, to: [] }); goal[goalAt[c] - 1].to.push([D(-p.dx, -p.dy), toll(l, p) + (p.in || 0) + busy(l.to, k), k]); aim(c); });
    for (const r of ahead) for (let at = (r.skip || 0) + STAND; at < (r.stop ?? r.cells.length) - 1; at++) { const c = r.cells[at], q = way(r.cells[at + 1] - c); if (!meetAt[c]) meetAt[c] = meet.push({ c, r, at, q, on: way(c - r.cells[at - 1]) !== q }); aim(c); }
    for (let x = 0; x < W; x++) hx[x] = STEP * (x < gx0 ? gx0 - x : x > gx1 ? x - gx1 : 0); for (let y = 0; y < H; y++) hy[y] = STEP * (y < gy0 ? gy0 - y : y > gy1 ? y - gy1 : 0);
    const h = i => hx[i % W] + hy[(i / W) | 0];
    now++; open.clear();
    A.forEach((p, k) => { const c = fits(l, p, 0) ? cell(p) : -1; if (c < 0) return; const s = c * 4 + D(p.dx, p.dy), g = toll(l, p) + (p.out || 0) + busy(l.from, k) + (wall[c] ? 200 : 0); if (age[s] === now && G[s] <= g) return; age[s] = now; G[s] = g; from[s] = -1 - k; open.push(g + h(c), s); });
    const seeds = []; for (const r of kin) for (let at = (r.skip || 0) + FORK; at < (r.stop ?? r.cells.length) - 3; at++) {
      const c = r.cells[at], s = c * 4 + way(c - r.cells[at - 1]), g = stem(r, at);
      if (age[s] === now && G[s] <= g) continue; age[s] = now; G[s] = g; from[s] = -SEED - seeds.length; seeds.push({ r, at }); open.push(g + h(c), s);
    }
    while (open.size) {
      const sum = open.peek(); if (best && sum >= best.g) break; looked++;
      const s = open.pop(), c = s >> 2, d = s & 3, g = G[s], x = c % W, y = (c / W) | 0; if (sum - g - hx[x] - hy[y] >= 1) continue; // somebody found a better way here since; G holds whole numbers, a port can cost a part of one
      const t = goalAt[c] && goal[goalAt[c] - 1].to, m = meetAt[c] && meet[meetAt[c] - 1];
      if (t) for (const [into, cost, k] of t) { if (into === ((d + 2) & 3)) continue; const v = g + cost + (into === d ? 0 : BEND + 30); if (!best || v < best.g) best = { g: v, s, k }; }
      if (m && ((m.q ^ d) & 1 || (m.on && m.q === d))) { const on = m.q === d, v = g + tail(m.r, m.at) + (on ? 0 : BEND - CROSS); if (!best || v < best.g) best = { g: v, s, m, on }; continue; }
      for (let q = 0; q < 4; q++) {
        if (q === ((d + 2) & 3)) continue;
        const nx = x + DX[q], ny = y + DY[q]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const i = ny * W + nx, flat = !(q & 1), along = flat ? hor : ver, across = flat ? ver : hor; let v = g + STEP + tax[i]; if (l.road) v += tight[i]; if (wall[i]) v += WALL;
        if (along[i]) { const o = meetAt[i] && meet[meetAt[i] - 1]; if (!o || !o.on || o.q !== q) v += SHARE; } else if (across[i]) v += CROSS;
        // turning where another line runs would hide the corner
        if (q !== d) v += turn + (from[s] > -SEED && (hor[c] || ver[c]) ? 120 : 0);
        const p = flat ? W : 1; if ((i >= p && along[i - p]) || (i + p < N && along[i + p])) v += side;
        const e = i * 4 + q; if (age[e] === now && G[e] <= v) continue;
        age[e] = now; G[e] = v; from[e] = s; open.push(v + hx[nx] + hy[ny], e);
      }
    }
    if (!best) return null;
    const cells = []; let s = best.s; while (s >= 0) { cells.push(s >> 2); s = from[s]; } cells.reverse();
    const r = s <= -SEED ? (({ r, at }) => ({ cells: [...r.cells.slice(0, at), ...cells], a: r.a, kin: r, skip: at }))(seeds[-SEED - s]) : { cells, a: -1 - s };
    // stop: how many of its cells are its own, before it runs into another
    if (best.m) { const { r: o, at } = best.m; r.stop = r.cells.length; r.cells = [...r.cells, ...o.cells.slice(at + 1)]; r.b = o.b; r.into = o; r.meets = at; r.on = best.on; } else r.b = best.k;
    return r;
  }
  // the cells that a line has for itself
  const own = r => [r.skip ? r.skip + 1 : 0, r.stop ? r.stop - 1 : r.cells.length];
  const mark = (r, v, l) => {
    const [a, b] = own(r), pa = nodes[l.from].ports[r.a], pb = nodes[l.to].ports[r.b];
    for (let i = a; i < b; i++) { const c = r.cells[i], p = r.cells[i - 1], q = r.cells[i + 1]; const flat = (p !== undefined ? Math.abs(c - p) === 1 : !!pa.dx) || (q !== undefined ? Math.abs(c - q) === 1 : !!pb.dx), tall = (p !== undefined ? Math.abs(c - p) === W : !!pa.dy) || (q !== undefined ? Math.abs(c - q) === W : !!pb.dy); if (flat) hor[c] += v; if (tall) ver[c] += v; }
    for (const [id, k] of [...(r.skip ? [] : [[l.from, r.a]]), ...(r.stop ? [] : [[l.to, r.b]])]) used.set(key(id, k), (used.get(key(id, k)) || 0) + v);
  };
  const mid = id => { const p = nodes[id].hit[0]; return [(p[0] + p[2]) / 2, (p[1] + p[3]) / 2]; };
  const res = [], order = links.map((l, i) => { const a = mid(l.from), b = mid(l.to); return { l, i, d: Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) * 1.2 + (l.rank || 0) * 4000 }; }).sort((p, q) => p.d - q.d), found = [];
  // ---- what is laid at once: one line, or all that share a beginning or an end ----
  const units = [], group = {};
  for (const o of order) {
    const names = [o.l.trunk && 'out ' + o.l.trunk, o.l.join && 'in ' + o.l.join].filter(Boolean), had = [...new Set(names.map(n => group[n]).filter(Boolean))], u = had[0] || []; if (!had.length) units.push(u);
    for (const v of had.slice(1)) { u.push(...v); units.splice(units.indexOf(v), 1); for (const n in group) if (group[n] === v) group[n] = u; }
    u.push(o); u.sort((p, q) => p.d - q.d); names.forEach(n => { group[n] = u; });
  }
  const with_ = (u, n, what) => (u[n].l[what] ? u.slice(0, n).filter(p => p.l[what] === u[n].l[what]).map(p => found[p.i]).filter(Boolean) : []);
  const lay = u => u.forEach((o, n) => { const r = found[o.i] = search(o.l, with_(u, n, 'trunk'), with_(u, n, 'join')); if (r) mark(r, 1, o.l); });
  const lift = u => { for (const o of u) if (found[o.i]) mark(found[o.i], -1, o.l); }, keep = u => u.map(o => found[o.i]);
  const back = (u, old) => { lift(u); u.forEach((o, n) => { found[o.i] = old[n]; if (old[n]) mark(old[n], 1, o.l); }); };
  // what a unit costs among everyone who is on the floor now
  const cost = u => { lift(u); let s = 0; for (const o of u) { const r = found[o.i]; if (!r) { s += 1e6; continue; } shut(o.l, 60); s += price(r, o.l); shut(o.l, -60); mark(r, 1, o.l); } return s; };
  const ground = u => new Set(keep(u).flatMap(r => (r ? r.cells : []))), touch = (u, v) => { const s = ground(u); for (const c of ground(v)) if (s.has(c)) return true; return false; };
  function price(r, l) {
    const A = nodes[l.from].ports[r.a], B = nodes[l.to].ports[r.b], first = r.skip || 0, end = r.stop || r.cells.length; let d = D(A.dx, A.dy), g = first ? stem(r.kin, first) : toll(l, A) + (A.out || 0) + busy(l.from, r.a) + (wall[r.cells[0]] ? 200 : 0);
    if (first) d = way(r.cells[first] - r.cells[first - 1]);
    for (let i = first + 1; i < end; i++) { const c = r.cells[i - 1], e = r.cells[i], q = way(e - c), flat = !(q & 1), along = flat ? hor : ver, across = flat ? ver : hor, p = flat ? W : 1; g += STEP + tax[e] + (l.road ? tight[e] : 0) + (wall[e] ? WALL : 0) + (along[e] ? SHARE : across[e] ? CROSS : 0) + (q !== d ? (l.road ? 70 : BEND) + ((!first || i > first + 1) && (hor[c] || ver[c]) ? 120 : 0) : 0) + ((e >= p && along[e - p]) || (e + p < N && along[e + p]) ? (l.road ? 60 : 9) : 0); d = q; }
    return r.into ? g + tail(r.into, r.meets) + (r.on ? -SHARE : BEND - CROSS) : g + toll(l, B) + (B.in || 0) + busy(l.to, r.b) + (d === D(-B.dx, -B.dy) ? 0 : BEND + 30);
  }
  // left: how many cells may still be looked at to make a picture better that is already complete. Up to a hundred steps never use it up
  const settled = list => {
    list.forEach(lay); let left = 2e6 + looked; const go = () => (left -= looked, work += looked, looked = 0, left > 0);
    // once everybody has a place, whoever had to cross or go round tries again
    for (let round = 0; round < 2; round++) for (const u of list) { if (!go()) break; const old = keep(u), was = cost(u); lift(u); lay(u); if (cost(u) > was) back(u, old); }
    // two that cross swap ways: neither finds that alone, because the other one is in its way
    list.forEach((u, m) => list.slice(m + 1).forEach(v => {
      if (!go() || !touch(u, v)) return;
      const old = [keep(u), keep(v)]; let low = cost(u) + cost(v), best = old;
      for (const [a, b] of [[u, v], [v, u]]) { lift(u); lift(v); lay(a); lay(b); const now = cost(u) + cost(v); if (now < low - 1) { low = now; best = [keep(u), keep(v)]; } back(u, old[0]); back(v, old[1]); }
      if (best !== old) { back(u, best[0]); back(v, best[1]); }
    }));
    go(); list.flat().forEach(finished);
  };
  const pt = c => [X0 + (c % W) * U, Y0 + ((c / W) | 0) * U], under = (p, q = 0) => [p.x - p.dx * q, p.y - p.dy * q];
  function finished({ l, i }) {
    const r = found[i], A = nodes[l.from].ports, B = nodes[l.to].ports;
    if (!r) { res[i] = { ...finish([[A[0].x, A[0].y], [B[0].x, B[0].y]]), hits: 1 }; return; }
    // lines are drawn under the pieces, and a road runs on below them
    const a = A[r.a], b = B[r.b], cells = r.cells.map(pt), q = (l.road ? a.deep : a.tuck) || 0, begin = under(a, q), stop = under(b, l.road ? (b.deep || 0) - (b.short || 0) : 0), full = [begin, ...cells, stop];
    res[i] = { ...finish(full), raw: l.road ? full : null, tuck: q, under: l.road ? b.deep || 0 : 0, hits: r.cells.filter((c, k) => wall[c] && k && k < r.cells.length - 1).length ? 1 : 0, a: r.a, b: r.b };
    // What shares its beginning or its end is drawn from a little before they part, or to a little after they meet, so that its corner
    // grows out of the other one. stem: the shared beginning; meet: how far along its way it runs into the other
    const from = r.skip ? r.skip - 4 : 0, to = r.stop ? Math.min(cells.length, r.stop + 3) : cells.length;
    if (r.skip || r.stop) res[i].own = finish([...(r.skip ? [] : [begin]), ...cells.slice(from, to), ...(r.stop ? [] : [stop])]);
    if (r.skip) Object.assign(res[i], { kin: found.indexOf(r.kin), stem: finish([begin, ...cells.slice(0, r.skip + 1)]) });
    if (r.stop) Object.assign(res[i], { into: found.indexOf(r.into), meet: finish([begin, ...cells.slice(0, r.stop)]).len });
  }
  settled(units.filter(u => u[0].l.road));
  // how far along a line its words may start and end: after the last branch has left it, before the first one comes in
  const spans = () => res.forEach((r, i) => {
    if (!r) return; if (r.stem) { r.fork = Math.max(r.fork || 0, r.stem.len); const p = res[r.kin]; if (!links[i].faint) p.fork = Math.max(p.fork || 0, r.stem.len); }
    if (r.into != null) { const o = res[r.into], c = found[i], at = finish([under(nodes[links[r.into].from].ports[found[r.into].a], o.tuck), ...found[r.into].cells.slice(0, c.meets + 1).map(pt)]).len; r.last = Math.min(r.last ?? 1e9, r.meet); o.last = Math.min(o.last ?? 1e9, at); }
  });
  spans(); if (settle) for (const b of settle(res)) paint(b, 5, i => { tax[i] += b[4] || 90; });
  settled(units.filter(u => !u[0].l.road));
  return Object.assign(res, { work });
}

// What several roads have in common, as stretches of its own: [{ ways: [routes], pts, seg, … }]
function commons(routes) {
  const at = new Map(), out = [], edge = (r, k) => `${r.raw[k]} ${r.raw[k + 1]}`, each = f => routes.forEach((r, i) => { if (r && r.raw) for (let k = 0; k < r.raw.length - 1; k++) f(r, i, k); });
  each((r, i, k) => { const e = edge(r, k); if (!at.has(e)) at.set(e, []); at.get(e).push(i); });
  let now = null; each((r, i, k) => { const ways = at.get(edge(r, k)); if (ways.length < 2 || ways[0] !== i) { now = null; return; } if (!k || !now || now.ways.join() !== ways.join()) out.push(now = { ways, raw: [r.raw[k]] }); now.raw.push(r.raw[k + 1]); });
  return out.map(o => ({ ways: o.ways, ...finish(o.raw) }));
}

// tags: [{ i: route, head: { w, h }, meta: { w, h }, card, half, early, late, spare }]. Finds where the words of a line go: the head
// above it and the facts below. On a road the work itself stands as a card, or as a row of them (card: [w, h], its row: [w, h] is how
// much longer that is), and the words stand under it; half: how far the road reaches to either side, across and along the page.
// rise: how much taller the work is that comes by than the card that stands there. Early ones stand near the beginning, late ones near
// the end, all others in the middle, and spare ones only where there is room. right: that side of a road that runs down is better.
// above: how far down the page they may stand at most. with: the routes that all bring this, so it stands on the part that they share,
// or none, when it stands with another of them. all: every tag of the picture, for how wide the roads are; others: words that would read on in one line with those of a tag beside
// them. Returns for each tag { card: [x, y of its foot], flat, head: [x, y of the top, anchor], meta: same, boxes, hit, over, left } with
// nothing covering anything else; over: a line runs under the words, so they need a ground of their own; left: it is left out.
function placeTags(tags, routes, blocked, frame, rims = [], all = tags, others = []) {
  const taken = [], out = [], half = all.reduce((o, t) => { if (t.half) o[t.i] = t.half; return o; }, {});
  const lines = routes.flatMap((r, k) => (r.own || r).seg.map(s => { const [v, h] = half[k] ? half[k].map(q => q + 4) : [3, 3], flat = s[1] === s[3]; return { k, b: [Math.min(s[0], s[2]) - (flat ? 3 : h), Math.min(s[1], s[3]) - (flat ? v : 3), Math.max(s[0], s[2]) + (flat ? 3 : h), Math.max(s[1], s[3]) + (flat ? v : 3)] }; }));
  const tips = routes.map((r, k) => { const [x, y] = r.e; return half[k] ? null : [x - 13, y - 9, x + 13, y + 9]; }).filter(Boolean);
  for (const [t, nth] of tags.map((t, n) => [t, n]).sort(([a], [b]) => routes[a.i].len - routes[b.i].len)) {
    if (t.with && !t.with.length) { out[nth] = { hit: 0, left: 1, boxes: [] }; continue; }
    // only what is near this line can be in the way of its words
    const far = [t.head.w, t.meta.w, t.head.h, t.meta.h, t.half, t.sign, t.card, t.card && t.card.row, t.rise].flat().reduce((s, v) => s + (+v || 0), 90), X = routes[t.i].pts.map(p => p[0]), Y = routes[t.i].pts.map(p => p[1]), zone = [Math.min(...X) - far, Math.min(...Y) - far, Math.max(...X) + far, Math.max(...Y) + far];
    const near = list => list.filter(o => { const b = o.b || o; return b[0] <= zone[2] && b[2] >= zone[0] && b[1] <= zone[3] && b[3] >= zone[1]; }), here = { blocked: near(blocked), taken: near(taken), lines: near(lines), tips: near(tips), rims: near(rims), others: near(others) };
    // words beside a road that runs down stand close to the work, and keep off its sign only when they reach as high
    const r = routes[t.i], w = Math.max(t.head.w, t.meta.w), h = t.head.h + t.meta.h, [v, u] = t.half || [0, 0], gap = Math.max(6, v + 6), [, sw, sh] = t.sign || [0, 0, 0], [rx, ry] = (t.card && t.card.row) || [0, 0], wide = Math.max(u, t.card ? t.card[0] / 2 : 0, t.card && h / 2 > ry / 2 + t.card[1] * .55 ? sw / 2 : 0); let best = null, run = 0;
    // an answer that has no room beside the work that waits behind it stands where its road still runs with others
    const row = t.early && !t.card && r.fork ? Math.max(0, ...all.filter(q => q.i === t.i && q.card && q.card.row[0]).map(q => q.card[0] + q.card.row[0])) : 0, tight = row && r.len - (r.under || 0) - r.fork < w + row + 24;
    const till = (t.above == null ? null : r.seg.reduce(([len, end], [, y1, , y2, L]) => [len + L, end ?? (y2 > t.above ? len + Math.max(0, t.above - y1) : null)], [0, null])[1]) ?? 1e9;
    const part = t.with ? Math.min(...t.with.map(i => (routes[i].stem ? routes[i].stem.len - 12 : 1e9))) : 0;
    for (const [x1, y1, x2, y2, L] of r.seg) {
      const flat = y1 === y2, before = run; run += L; if (L < 22) continue;
      // where several lines still run as one, words would belong to all of them; and nothing stands where a road runs under a tile
      const fork = tight || part ? 0 : r.fork || 0, free = Math.max(fork, r.tuck || 0), open = Math.max(0, before ? (flat ? 17 : 10) : r.tuck || 0), last = Math.min(r.len - (r.under || 0), (r.last ?? 1e9) - 10, till, part || 1e9), lo = Math.max(0, free + (fork ? 9 : 0) - before) / L, hi = Math.min(1, (last - before) / L); if (lo > .96 || hi < .04) continue;
      for (const g of t.late ? [.5, .58, .66, .74, .8, .86, .92, .97, .34] : t.early ? [.5, .42, .58, .34, .66, .26, .74, .2, .15, .1, .05, .85, ...(t.right ? [.03, .075] : [])] : [.5, .42, .58, .34, .66, .26, .74, .15, .85]) {
        const f = lo + (hi - lo) * g, cx = x1 + (x2 - x1) * f, cy = y1 + (y2 - y1) * f, spots = [], end = before + L * f;
        // a row of cards is longer than one card, along the road
        const foot = t.card && (flat ? [cx, cy + 2] : [cx, cy + t.card[1] * .42]), deep = flat ? 0 : ry / 2, side = flat ? rx / 2 : 0, top = foot ? foot[1] - deep - t.card[1] - sh : 0, up = top - 5 - (t.rise || 0);
        if (!w) spots.push([null, null, 0]);
        else if (flat && t.card) {
          // near the edge of the page the words stand a little to one side of the work, rather than far from where they belong
          const fit = Math.max(frame[0] + 10 + w / 2, Math.min(frame[2] - 10 - w / 2, cx)), m = Math.abs(fit - cx) < w * .3 ? fit : cx;
          spots.push([[m, cy + gap, 'middle'], [m, cy + gap + t.head.h, 'middle'], 0], [[m, up - h, 'middle'], [m, up - t.meta.h, 'middle'], 6], [[m, up - t.head.h, 'middle'], [m, cy + gap, 'middle'], 5]);
        }
        else if (flat) {
          const above = (q, dy) => [cx, cy - gap - q - dy, 'middle'], below = dy => [cx, cy + gap + dy, 'middle'];
          spots.push([above(t.head.h, 0), below(1), 0], [above(h, 0), [cx, cy - gap - t.meta.h, 'middle'], 7], [below(1), below(1 + t.head.h), 9]);
        } else for (const [s, a, pen] of [[1, 'start', 3], [-1, 'end', t.right ? 60 : 5]]) { const x = cx + s * (wide + 8), y = cy - h / 2; spots.push([[x, y, a], [x, y + t.head.h, a], pen]); }
        // on a phone a sign that has no room there stands on the road itself, under the work
        if (!flat && t.right && t.card && t.meta.w && t.meta.t.every(q => q.pill)) spots.push([t.head.w ? [cx + wide + 8, cy - t.head.h / 2, 'start'] : null, [cx, foot[1] + deep + 6, 'middle'], 24]);
        // where the last card of a row stands right before the tile
        const late = last - (flat ? side + (t.card || [0])[0] / 2 + 10 : y2 > y1 ? deep + (t.card || [0, 0])[1] * .42 + 12 : deep + (t.card || [0, 0])[1] * .58 + 10), place = t.early ? (end - free) * .2 : t.late ? Math.abs(late - end) * .09 : Math.abs(end - free - (last - free) * (t.card ? .62 : .5)) * .05;
        // the sign over the work may stand a little to one side of it, where the middle is taken
        const slim = t.card ? side + t.card[0] / 2 : 0, aside = Math.max(0, sw / 2 - slim); for (const [head, meta, pen, lean] of aside ? spots.flatMap(q => [0, -1, 1].map(o => [q[0], q[1], q[2] + (o ? 4 : 0), o * aside])) : spots.map(q => [...q, 0])) {
          const rect = (p, q) => (p && q.w ? [p[0] - (p[2] === 'middle' ? q.w / 2 : p[2] === 'end' ? q.w : 0), p[1], p[0] + (p[2] === 'middle' ? q.w / 2 : p[2] === 'end' ? 0 : q.w), p[1] + q.h] : null);
          const under = !flat && meta && meta[2] === 'middle', words = [rect(head, t.head), !under && rect(meta, t.meta)].filter(Boolean), work = foot ? [...(under ? [rect(meta, t.meta)] : []), ...(sw ? [[cx + lean - sw / 2, top, cx + lean + sw / 2, top + sh]] : []), [cx - slim, top + sh, cx + slim, foot[1] + deep + 2]] : [], boxes = [...words, ...work];
          let c = pen + place + (t.early ? 0 : Math.abs(g - .5) * 8) - Math.min(L * (hi - lo), 160) * .05 + (flat && w > L * (hi - lo) - 10 ? (w - L * (hi - lo) + 10) * .5 : 0), over = 0, hit = 0, near = 0;
          for (const b of boxes) {
            for (const o of here.blocked) { hit += overlap(b, o, 2); near += overlap(b, o, 9); }
            for (const o of here.taken) hit += overlap(b, o, 3);
            if (b[0] < frame[0] || b[1] < frame[1] || b[2] > frame[2] || b[3] > frame[3]) hit += 400;
            for (const o of here.lines) { if (work.includes(b) && o.k === t.i) continue; if (overlap(o.b, b, 0) > 0) { c += o.k === t.i ? 40 : 75; over = work.includes(b) ? over : 1; } }
            for (const o of here.tips) if (overlap(b, o) > 0) c += 60;
            if (!work.includes(b)) { for (const o of here.rims) if (overlap(b, o) > 0) c += 14; for (const o of here.others) if (b[0] < o[2] + 34 && b[2] > o[0] - 34 && b[1] < o[3] && b[3] > o[1]) c += 16; }
          }
          c += (hit ? 260 + hit * 2 : 0) + Math.min(40, near * .2);
          if (!best || c < best.c) best = { c, hit, over, flat, card: foot, top, sign: cx + lean, line: [x1, y1, x2, y2], at: L * f, open, head, meta, boxes, firm: work.length };
        }
      }
    }
    if (!best) { const s = r.seg[0], x = (s[0] + s[2]) / 2, y = (s[1] + s[3]) / 2 + 2; best = { hit: t.spare ? 1 : 0, flat: s[1] === s[3], line: s.slice(0, 4), at: 0, open: 0, top: t.card ? y - t.card[1] - sh : 0, card: t.card ? [x, y] : null, sign: x, firm: 0, head: w ? [x, s[1] - gap - h, 'middle'] : null, meta: w ? [x, s[1] - gap - t.meta.h, 'middle'] : null, boxes: [] }; }
    if (t.spare && best.hit) best = { hit: 0, left: 1, boxes: [] };
    taken.push(...best.boxes); out[nth] = best;
  }
  return out;
}
module.exports = { routeAll, commons, placeTags, trail, finish, overlap, inside };
