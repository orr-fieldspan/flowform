// Line routing and label placement. Lines never pass through a node or its text; numbers and labels never cover anything.
// Boxes are [x0, y0, x1, y1]. Every link tries many curves between the ports of its two nodes and keeps the cheapest;
// when all of them hit something it searches a grid for a way round.
const inside = (b, x, y, m = 0) => x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m;
const overlap = (a, b, m = 0) => Math.max(0, Math.min(a[2], b[2]) + m - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) + m - Math.max(a[1], b[1]));
const cubic = (p, n = 36) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map(k => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); });
const lengthOf = pts => pts.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

// A node offers a port in the middle of each side; the bottom port sits below its text.
function ports(n) {
  const [x0, y0, x1, y1] = n.glyph, my = (y0 + y1) / 2 + 4, cx = n.cx;
  const side = [[x1, my, 1, 0], [x0, my, -1, 0], [cx, y0, 0, -1], [cx, n.text[3], 0, 1]];
  // two more on each side so that a pair of opposite links can run next to each other
  return [...side, [x1 - 4, my - 20, .94, -.34], [x0 + 4, my - 20, -.94, -.34], [x1 - 4, my + 20, .94, .34], [x0 + 4, my + 20, -.94, .34], [cx - 26, n.text[3], -.2, .98], [cx + 26, n.text[3], .2, .98]];
}

function routeAll(links, nodes, frame, soft = []) {
  const boxes = [], done = [];
  for (const id in nodes) { boxes.push({ id, b: nodes[id].glyph, w: 1 }, { id, b: nodes[id].text, w: 1 }); }
  const gap = 7;
  const cost = (pts, l, len, straight) => {
    let c = len + (len - straight) * .6;
    let hits = 0;
    for (const p of pts) {
      for (const o of boxes) if (inside(o.b, p[0], p[1], o.id === l.from || o.id === l.to ? -1 : 9)) hits++;
      for (const b of soft) if (inside(b, p[0], p[1], 2)) c += 40;
      if (p[0] < frame[0] || p[1] < frame[1] || p[0] > frame[2] || p[1] > frame[3]) c += 60;
    }
    for (const d of done) {
      let near = 0, last = false;
      for (let i = 1; i < pts.length - 1; i++) {
        let m = 1e9;
        for (const q of d.pts) { const k = (q[0] - pts[i][0]) ** 2 + (q[1] - pts[i][1]) ** 2; if (k < m) m = k; }
        const is = m < 196;
        if (is) near += last ? 14 : 45;
        last = is;
      }
      c += near;
    }
    return { c: c + hits * 260, hits };
  };
  const order = links.map((l, i) => ({ l, i, d: Math.hypot(nodes[l.from].cx - nodes[l.to].cx, nodes[l.from].cy - nodes[l.to].cy) })).sort((a, b) => (a.l.data ? 1 : 0) - (b.l.data ? 1 : 0) || a.d - b.d);
  const res = [];
  for (const { l, i } of order) {
    const A = ports(nodes[l.from]), B = ports(nodes[l.to]);
    let best = null;
    A.forEach((a, ai) => B.forEach((b, bi) => {
      const s = [a[0] + a[2] * gap, a[1] + a[3] * gap], e = [b[0] + b[2] * (gap + 3), b[1] + b[3] * (gap + 3)];
      const straight = Math.hypot(e[0] - s[0], e[1] - s[1]);
      for (const k of [.3, .5, .85, 1.3]) {
        const h = Math.max(24, straight * k), p = [s, [s[0] + a[2] * h, s[1] + a[3] * h], [e[0] + b[2] * h, e[1] + b[3] * h], e];
        const pts = cubic(p), len = lengthOf(pts), q = cost(pts, l, len, straight);
        // turning back on itself reads badly
        const dx = (e[0] - s[0]) / (straight || 1), dy = (e[1] - s[1]) / (straight || 1);
        q.c += 45 * (Math.max(0, -(a[2] * dx + a[3] * dy)) + Math.max(0, b[2] * dx + b[3] * dy)) + (ai > 3 ? 14 : 0) + (bi > 3 ? 14 : 0) + k * 8;
        for (const d of done) { if (Math.hypot(d.s[0] - s[0], d.s[1] - s[1]) < 12 || Math.hypot(d.e[0] - s[0], d.e[1] - s[1]) < 12) q.c += 400; if (Math.hypot(d.e[0] - e[0], d.e[1] - e[1]) < 12 || Math.hypot(d.s[0] - e[0], d.s[1] - e[1]) < 12) q.c += 260; }
        if (!best || q.c < best.c) best = { ...q, pts, s, e, d: 'M' + p[0].map(r) + 'C' + p.slice(1).map(v => v.map(r).join(',')).join(' ') };
      }
    }));
    if (best.hits) { const w = around(l, nodes, boxes, frame, gap, done); if (w) best = { ...w, ...cost(w.pts, l, 0, 0) }; }
    done.push(best); res[i] = best;
  }
  return res;
}
const r = v => +v.toFixed(1);

// A* on a 14 px grid, then rounded corners
function around(l, nodes, boxes, frame, gap, done) {
  const S = 14, W = Math.ceil((frame[2] - frame[0]) / S), H = Math.ceil((frame[3] - frame[1]) / S), at = (x, y) => [frame[0] + x * S, frame[1] + y * S];
  const block = new Uint8Array((W + 1) * (H + 1));
  for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
    const [px, py] = at(x, y);
    if (boxes.some(o => inside(o.b, px, py, 11))) block[y * (W + 1) + x] = 1;
    else if (done.some(d => d.pts.some(q => Math.abs(q[0] - px) < 10 && Math.abs(q[1] - py) < 10))) block[y * (W + 1) + x] = 2;
  }
  let best = null;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const a of ports(nodes[l.from]).slice(0, 4)) for (const b of ports(nodes[l.to]).slice(0, 4)) {
    const snap = p => [Math.round((p[0] + p[2] * 22 - frame[0]) / S), Math.round((p[1] + p[3] * 22 - frame[1]) / S)];
    const s = snap(a), t = snap(b), key = (x, y, d) => (y * (W + 1) + x) * 4 + d;
    if ([s, t].some(p => p[0] < 0 || p[1] < 0 || p[0] > W || p[1] > H)) continue;
    const cost = new Map(), prev = new Map(), open = [];
    const push = (k, c, h) => { cost.set(k, c); open.push([c + h, k]); };
    const h = (x, y) => Math.abs(x - t[0]) + Math.abs(y - t[1]);
    const d0 = dirs.findIndex(d => d[0] === Math.sign(a[2]) && d[1] === Math.sign(a[3]));
    push(key(s[0], s[1], d0), 0, h(...s));
    const shut = new Set(); let end = null;
    while (open.length) {
      let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
      const [, k] = open.splice(m, 1)[0];
      if (shut.has(k)) continue; shut.add(k);
      const d = k % 4, c = Math.floor(k / 4), x = c % (W + 1), y = Math.floor(c / (W + 1));
      if (x === t[0] && y === t[1]) { end = k; break; }
      dirs.forEach(([dx, dy], nd) => {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx > W || ny > H) return;
        const bl = block[ny * (W + 1) + nx];
        if (bl === 1 && !(nx === t[0] && ny === t[1])) return;
        const nk = key(nx, ny, nd), nc = cost.get(k) + 1 + (nd !== d ? 4 : 0) + (bl === 2 ? 3 : 0);
        if (!shut.has(nk) && nc < (cost.get(nk) ?? 1e9)) { prev.set(nk, k); push(nk, nc, h(nx, ny)); }
      });
    }
    if (end == null) continue;
    const total = cost.get(end);
    if (best && best.total <= total) continue;
    const cells = []; for (let k = end; k != null; k = prev.get(k)) { const c = Math.floor(k / 4); cells.unshift(at(c % (W + 1), Math.floor(c / (W + 1)))); }
    const A = [a[0] + a[2] * gap, a[1] + a[3] * gap], B = [b[0] + b[2] * (gap + 3), b[1] + b[3] * (gap + 3)];
    // line the first and last straight run up with the ports
    const pull = (list, P, v) => { const ax = v[2] ? 1 : 0, was = list[0][ax]; for (const q of list) { if (q[ax] !== was) break; q[ax] = P[ax]; } };
    pull(cells, A, a); cells.reverse(); pull(cells, B, b); cells.reverse();
    best = { total, raw: [A, ...cells, B], s: A, e: B };
  }
  if (!best) return null;
  const c = best.raw.filter((p, i, q) => !i || i === q.length - 1 || !((q[i - 1][0] === p[0] && p[0] === q[i + 1][0]) || (q[i - 1][1] === p[1] && p[1] === q[i + 1][1])));
  let d = 'M' + c[0].map(r); const pts = [c[0]];
  const add = (p, q, n) => { for (let i = 1; i <= n; i++) pts.push([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]); };
  let cur = c[0];
  for (let i = 1; i < c.length; i++) {
    const p = c[i], nx = c[i + 1], len = Math.hypot(p[0] - cur[0], p[1] - cur[1]) || 1;
    if (!nx) { d += 'L' + p.map(r); add(cur, p, Math.ceil(len / 9)); break; }
    const l2 = Math.hypot(nx[0] - p[0], nx[1] - p[1]) || 1, q = Math.min(26, len / 2, l2 / 2);
    const a = [p[0] - (p[0] - cur[0]) / len * q, p[1] - (p[1] - cur[1]) / len * q], b = [p[0] + (nx[0] - p[0]) / l2 * q, p[1] + (nx[1] - p[1]) / l2 * q];
    d += 'L' + a.map(r) + 'Q' + p.map(r) + ' ' + b.map(r);
    add(cur, a, Math.max(1, Math.ceil(len / 9)));
    for (const t of [.33, .66, 1]) pts.push([0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * p[k] + t * t * b[k]));
    cur = b;
  }
  return { d, pts, s: best.s, e: best.e };
}

// tags: [{ i: route index, w, h, num }]. Returns where each number circle and text block goes.
function placeTags(tags, routes, blocked, frame) {
  const taken = [], out = [];
  const R = 11;
  for (const t of tags.slice().sort((a, b) => routes[a.i].pts.length && lengthOf(routes[a.i].pts) - lengthOf(routes[b.i].pts))) {
    const pts = routes[t.i].pts, len = lengthOf(pts);
    let best = null;
    const at = f => { let s = 0; const want = len * f; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (s + d >= want && d) { const k = (want - s) / d; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; } s += d; } return pts[pts.length - 1]; };
    for (const f of [.5, .42, .58, .34, .66, .26, .74, .18, .82]) {
      const p = at(f), n = t.num ? R + 4 : 5, cands = [];
      if (t.w) for (const [dx, dy, pen] of [[0, -1, 0], [0, 1, 4], [1, 0, 3], [-1, 0, 3], [.75, -.8, 9], [-.75, -.8, 9], [.75, .8, 9], [-.75, .8, 9]]) for (const far of [0, 10, 22]) cands.push([p[0] + dx * (t.w / 2 + n + (dy ? 0 : 2) + far * Math.abs(dx)), p[1] + dy * (t.h / 2 + n + far * Math.abs(dy)), pen + far]);
      else cands.push([p[0], p[1], 0]);
      for (const [cx, cy, pen] of cands) {
        const box = t.w ? [cx - t.w / 2, cy - t.h / 2, cx + t.w / 2, cy + t.h / 2] : null, dot = t.num ? [p[0] - R, p[1] - R, p[0] + R, p[1] + R] : null;
        let c = pen + Math.abs(f - .5) * 40, hit = 0;
        for (const b of [box, dot]) {
          if (!b) continue;
          for (const o of blocked) hit += overlap(b, o, 3);
          for (const o of taken) hit += overlap(b, o, 4);
          if (b[0] < frame[0] || b[1] < frame[1] || b[2] > frame[2] || b[3] > frame[3]) hit += 400;
        }
        routes.forEach((o, k) => { for (const q of o.pts) { if (box && inside(box, q[0], q[1], 1)) c += k === t.i ? 26 : 16; if (dot && k !== t.i && inside(dot, q[0], q[1], 2)) c += 22; } });
        c += hit * 4;
        if (!best || c < best.c) best = { c, hit, box, dot, p };
      }
    }
    if (best.box) taken.push(best.box);
    if (best.dot) taken.push(best.dot);
    out[t.i] = best;
  }
  return out;
}
module.exports = { routeAll, placeTags, overlap, inside };
