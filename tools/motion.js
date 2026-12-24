// Motion: the process, played. Work items come out of the start and follow the lines in the order of the run. Where work waits
// they stand in a row, whoever works on one has it beside them, and in the end it lies on the pile of its outcome. As many of
// them take each way as its share says. All of it repeats after `loop` seconds, so an SVG plays by itself, without a script.
const { token, record, flat } = require('./pieces.js'), { DATA } = require('./parse.js'), { trail } = require('./route.js'), { ROW } = require('./nodes.js'), { n1 } = require('./solid.js');

// minutes -> seconds on screen: a week takes longer than an hour, but not 168 times as long
const WORK = m => (m ? .6 + .35 * Math.log(1 + m / 5) : .5), PATIENCE = m => 1.5 * m ** .42; // working on one; until somebody looks at a row again
const HOP = d => .5 + d / 215, SPACE = 2.2, CROWD = 5.5, GAP = Math.hypot(ROW.dx, ROW.dy); // pixels -> seconds along a line; seconds between two starts; how many may be under way; pixels between two in a row
const IDLE = ['system', 'store', 'knowledge', 'queue', 'pool', 'resource', 'item']; // work can stand here without anybody working on it
const t4 = v => +v.toFixed(4), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mod = (v, m) => ((v % m) + m) % m;

// writes one path, and remembers where it is after how many pixels
function pen() {
  let d = '', len = 0, at = null; const way = [], add = (p, step) => { len += step; at = p; way.push([len, ...p]); };
  return {
    way, get d() { return d; }, get len() { return len; },
    to(p) { if (!at) { d = `M${n1(p[0])},${n1(p[1])}`; add(p, 0); } else { const m = dist(at, p); if (m > .05) { d += `L${n1(p[0])},${n1(p[1])}`; add(p, m); } } },
    follow(r) { this.to(r.s); d += r.d.replace(/^M[^LA]*/, ''); const whole = r.seg.reduce((s, g) => s + g[4], 0) || 1; for (const g of r.seg) add([g[2], g[3]], r.len * g[4] / whole); },
  };
}
const turned = r => ({ s: r.e, e: r.s, len: r.len, d: trail(r.pts.slice().reverse()), seg: r.seg.map(([a, b, c, d, m]) => [c, d, a, b, m]).reverse() });
const place = (way, v) => { let i = 1; while (i < way.length - 1 && way[i][0] < v) i++; const a = way[i - 1], b = way[i] || a, f = b[0] > a[0] ? Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0]))) : 1; return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };

// links: [{ key, l, from, to }] and routes, their paths; art: { id: { x, y, mid, spots, piece } }; words: rectangles with text.
// Returns { parcels, busy: { id: [[from, to]] }, land: { id: [when] }, loop }, or null when nothing can move.
function play({ g, R, links, routes, art, k, words = [] }) {
  const by = Object.fromEntries(g.nodes.map(n => [n.id, n])), legs = {}; links.forEach((q, i) => { (legs[q.key] ??= []).push(i); });
  const abs = (id, p) => [art[id].x + p[0] * (art[id].side || 1), art[id].y + p[1]], mid = id => abs(id, art[id].mid), desk = id => (art[id].spots ? abs(id, art[id].spots.work) : mid(id));

  // ---- who goes where: as many as the shares say, taking turns ----
  const ways = R.paths.slice().sort((a, b) => b.mass - a.mass).slice(0, 10).filter(p => p.items.some(x => legs[x.key])); if (!ways.length) return null;
  const whole = ways.reduce((s, p) => s + p.mass, 0) || 1, deal = J => ways.map(p => Math.max(1, Math.round(J * p.mass / whole))), sum = n => n.reduce((a, b) => a + b, 0);
  let J = 6; while (J < 24 && Math.max(...deal(J).map((n, i, all) => Math.abs(n / sum(all) - ways[i].mass / whole))) > .02) J++;
  const n = deal(J), turn = n.map(() => 0), list = []; J = sum(n);
  for (let i = 0; i < J; i++) { n.forEach((v, q) => { turn[q] += v; }); const q = turn.indexOf(Math.max(...turn)); turn[q] -= J; list.push({ p: ways[q], again: [] }); }
  // some of those that can be sent back are sent back
  for (const l of g.links) if (l.type === 'rework') {
    const key = `${l.from}|${l.type}|${l.to}`, r = parseFloat(l.a.rework) / 100 || .1, can = list.filter(q => legs[key] && q.p.items.some(x => x.to === l.from && x.key) && q.p.items.some(x => x.to === l.to || x.from === l.to)), m = can.length ? Math.max(1, Math.round(can.length * r)) : 0;
    for (let i = 0; i < m; i++) { const q = can[Math.floor((i + .5) * can.length / m)], it = q.p.items; let at = -1; it.forEach((x, j) => { if (x.to === l.from) at = j; }); let start = it.findIndex(x => x.to === l.to); if (start < 0) start = it.findIndex(x => x.from === l.to) - 1; if (at > start && !q.again.some(b => b.at === at)) q.again.push({ l, key, at, start }); }
  }

  // ---- one way through the map: its path, and what happens along it ----
  function journey(q) {
    const todo = [], P = pen(), S = []; let here = null, stop = null, from = 0;
    q.p.items.forEach((x, i) => { todo.push(x); for (const b of q.again) if (b.at === i) todo.push({ from: b.l.from, to: b.l.to, key: b.key, link: b.l, wait: 0, ct: 0, times: 1 }, ...q.p.items.slice(b.start + 1, i + 1)); });
    const go = (d, s = HOP(d - from)) => { if (d > from + .5) S.push({ go: d, s }); from = d; };
    const leave = () => { if (stop && art[stop.id].spots) S.push({ hold: Math.max(WORK(stop.ct), .45 + 1.1 * stop.data.length), id: stop.id, data: stop.data }); stop = null; };
    // over the front edge of a tile it goes round the words, not across them
    const round = (id, p) => { const a = art[id]; if (a.spots && p[1] > a.y + a.b - 4) P.to(abs(id, [70, a.b + 2])); };
    const arrive = (id, wait, ct, p) => {
      here = id; const s = art[id].spots, kind = by[id].kind; stop = { id, ct, data: [] };
      if (s && wait) { P.to(abs(id, s.last)); P.to(abs(id, s.row)); go(P.len); S.push({ row: id, wait }); P.to(abs(id, s.work)); go(P.len, .6); }
      else if (s) { round(id, p); P.to(abs(id, s.work)); go(P.len); }
      else if (kind === 'gate') { go(Math.max(from, P.len - 16)); S.push({ hold: .4 }); P.to(mid(id)); }
      else { P.to(mid(id)); if (kind === 'end') { go(P.len); S.push({ end: id }); } }
    };
    todo.forEach((x, i) => {
      const l = x.link, ct = x.ct / x.times; if (!l) { if (art[x.to]) { P.to(desk(x.to)); here = x.to; stop = { id: here, ct, data: [] }; S.push({ show: 1 }); } return; }
      if (!legs[x.key] || !art[l.from] || !art[l.to]) return;
      if (here !== l.from) {
        const back = here ? links.findIndex(o => o.from === l.from && o.to === here && !DATA.includes(o.l.type)) : -1; leave();
        if (here === null) { P.to(desk(l.from)); if (art[l.from].spots) S.push({ show: 1 }); }
        else if (back >= 0) { P.follow(turned(routes[back])); P.to(desk(l.from)); go(P.len); } // home the way it came
        else { S.push({ show: 0 }); P.to(desk(l.from)); go(P.len, .02); S.push({ show: 1 }); } // what happens side by side is shown one after the other
        here = l.from; stop = { id: here, ct: 0, data: [] };
      }
      const next = todo[i + 1]; stop ??= { id: here, ct: 0, data: [] };
      if (DATA.includes(l.type) || (l.type === 'calls' && !(next && next.from === l.to))) { stop.ct += ct; stop.data.push(x.key); return; }
      const sends = l.a.ct && by[l.from].kind !== 'gate' && l.type !== 'runs' && by[l.to].kind !== 'step'; if (sends) stop.ct += ct;
      leave(); round(l.from, routes[legs[x.key][0]].s); for (const j of legs[x.key]) P.follow(routes[j]); arrive(l.to, x.wait / x.times, sends ? 0 : ct, routes[legs[x.key].at(-1)].e);
    });
    leave(); if (by[here].kind !== 'end') S.push({ show: 0 });
    return Object.assign(q, { d: P.d, len: P.len, way: P.way, stages: S });
  }
  list.forEach(journey);

  // ---- when. Whoever has a row takes one after the other, and looks at it only now and then ----
  const longest = Math.max(...list.flatMap(q => q.stages.map(s => (s.id ? s.hold : 0)))), ride = list.reduce((t, q) => t + q.stages.reduce((s, x) => s + (x.s || x.hold || 0), 0), 0) / J, space = Math.max(SPACE, longest + 1, ride / CROWD), loop = J * space, rows = {};
  list.forEach((q, i) => { q.off = (i + ((i * .618) % 1 - .5) * .45) * space; });
  for (const q of list) for (const s of q.stages) if (s.row) { const r = (rows[s.row] ??= { free: 0, taken: [], n: 0, wait: 0 }); r.n++; r.wait = Math.max(r.wait, s.wait); }
  Object.values(rows).forEach((r, i) => { r.every = loop / Math.max(1, Math.min(6, Math.round(loop / PATIENCE(r.wait))), Math.ceil(r.n / ROW.max)); r.phase = i * .382 * loop; });
  // played a few times over, so that the last round starts from rows as they really are
  const runs = Array.from({ length: 8 }, (_, n) => list.map(q => ({ q, last: n === 7, i: 0, t: q.off + n * loop, t0: q.off + n * loop, d: 0, keys: [[0, 0, 0]], work: [], data: [], show: [] }))).flat(), open = runs.slice();
  while (open.length) {
    let e = open[0]; for (const o of open) if (o.t < e.t) e = o;
    const s = e.q.stages[e.i++], note = (ease, t = e.t, d = e.d) => e.keys.push([t - e.t0, d, ease]); if (!s) { open.splice(open.indexOf(e), 1); continue; }
    if (s.go != null) { e.t += s.s; e.d = s.go; note(1); }
    else if (s.show != null) { e.show.push([e.t - e.t0, 1 - s.show], [e.t - e.t0 + .25, s.show]); e.t += .25; note(0); }
    else if (s.end) e.end = [s.end, e.t];
    else if (s.hold) { if (s.id) e.work.push([s.id, e.t - .1, e.t + s.hold]); (s.data || []).forEach((key, i) => e.data.push([key, e.t + .1 + i * 1.1])); e.t += s.hold; note(0); }
    else {
      const r = rows[s.row], a = e.t, at = r.phase + Math.ceil((a + 1 - r.phase) / r.every) * r.every, start = Math.max(at, r.free), ahead = r.taken.filter(v => v > a);
      let i = Math.min(ahead.length, ROW.max - 1); e.row ??= a; e.keys[e.keys.length - 1][1] = e.d - i * GAP; // it stops behind those that are there already
      for (const [j, v] of ahead.entries()) { const left = ahead.length - 1 - j; if (left < i) { note(0, v + .15, e.d - i * GAP); i = left; note(1, v + .5, e.d - i * GAP); } }
      const work = e.q.stages.slice(e.i).find(x => x.hold); r.taken.push(start); r.free = start + .9 + (work ? work.hold : 0); e.t = start; note(0);
    }
  }
  const last = runs.filter(e => e.last); for (const e of last) { e.span = e.keys[e.keys.length - 1][0] + .05; e.off = mod(e.t0, loop); }

  // ---- begin where there is something to see: work that waits, work that moves, and nothing on top of a word ----
  const part = (b, o) => Math.max(0, Math.min(b[2], o[2]) - Math.max(b[0], o[0])) * Math.max(0, Math.min(b[3], o[3]) - Math.max(b[1], o[1])) / ((b[2] - b[0]) * (b[3] - b[1])), pieces = Object.values(art).map(a => { const p = a.piece; return [a.x + p[0], a.y + p[1], a.x + p[2], a.y + p[3]]; });
  let first = null;
  for (let i = 0; i < 90; i++) {
    const s = i * loop / 90; let v = 0, wait = 0, move = 0; const seen = [];
    for (const e of last) for (let age = mod(s - e.off, loop); age < e.span; age += loop) {
      const K = e.keys; let j = 1; while (j < K.length - 1 && K[j][0] < age) j++; const a = K[j - 1], b = K[j], f = b[0] > a[0] ? Math.min(1, (age - a[0]) / (b[0] - a[0])) : 1, [x, y] = place(e.q.way, a[1] + (b[1] - a[1]) * f), box = [x - 12, y - 15, x + 13, y + 14];
      if (pieces.some(p => part(box, p) > .8)) continue;
      v += 8 * Math.min(1, 3 * Math.max(0, ...words.map(o => part(box, o)))) + (seen.some(o => part(box, o) > .75) ? .4 : 0); seen.push(box); if (b[1] - a[1] < .5 && b[0] - a[0] > 3) wait++; else if (b[1] - a[1] > 30) move++;
    }
    // best a little before a row is worked down
    if (Object.values(rows).some(r => r.taken.some(t => { const d = mod(t - s, loop); return d > 3 && d < 7; }))) v -= 2;
    v -= .9 * Math.min(3, wait) + .6 * Math.min(4, move); if (!first || v < first.v - 1e-6) first = { v, s };
  }
  const shift = first.s;

  // ---- draw. In a row the first one stands in front, so whoever came later is drawn earlier ----
  const out = last.slice().sort((a, b) => (b.row ?? 1e9) - (a.row ?? 1e9)).flatMap(e => {
    const rounds = Math.ceil(e.span / loop), full = rounds * loop, T = [], P = [], E = []; let t0 = 0;
    [...e.keys, [full, e.keys[e.keys.length - 1][1], 0]].forEach(([t, p, ease], i) => { t0 = Math.max(t0, Math.min(full, t)); T.push(t4(t0 / full)); P.push(t4(Math.min(1, p / e.q.len))); if (i) E.push(ease ? '.4 0 .3 1' : '0 0 1 1'); }); T[0] = 0; T[T.length - 1] = 1;
    const path = k.keep('w' + e.q.d, i => `<path id="${i}" d="${e.q.d}"/>`);
    // most come from behind the sign at the start and go behind one at the end; whatever appears or vanishes in the open fades
    const V = e.show.length ? [[0, e.show[0][1]], ...e.show, [full, e.show[e.show.length - 1][1]]] : null;
    return Array.from({ length: rounds }, (_, j) => {
      const time = `dur="${t4(full)}s" begin="${t4(mod(e.off + j * loop - shift, full) - full)}s" repeatCount="indefinite"`;
      return `<g class="ff-parcel" opacity="0">${V ? `<animate attributeName="opacity" ${time} values="${V.map(v => v[1]).join(';')}" keyTimes="${V.map((v, i) => (i === V.length - 1 ? 1 : t4(v[0] / full))).join(';')}"/>` : '<set attributeName="opacity" to="1" fill="freeze"/>'}${k.stamp('token', () => token(k, g.unit), 0, 0)}<animateMotion ${time} calcMode="spline" keyTimes="${T.join(';')}" keyPoints="${P.join(';')}" keySplines="${E.join(';')}"><mpath href="#${path}"/></animateMotion></g>`;
    });
  });

  // ---- data that is filed or fetched meanwhile: a small sheet, only on lines that are a step of their own ----
  const when = {}; for (const e of last) for (const [key, t] of e.data) if (R.order[key]) (when[key] ??= []).push(mod(t - shift, loop));
  for (const key in when) for (const i of legs[key] || []) {
    const r = routes[i], P = pen(); P.to(mid(links[i].from)); P.follow(r); P.to(mid(links[i].to));
    const dur = Math.min(1.5, HOP(P.len)), T = [[0, 0]]; let end = -9; for (const t of when[key].sort((a, b) => a - b)) { if (t < end + .05 || t + dur > loop) continue; T.push([t, 0], [t + dur, 1], [t + dur, 0]); end = t + dur; }
    if (T.length < 2) continue; T.push([loop, 0]);
    out.push(`<g class="ff-parcel" opacity="0"><set attributeName="opacity" to="1" fill="freeze"/>${k.stamp('record', () => record(k), 0, 0)}<animateMotion dur="${t4(loop)}s" repeatCount="indefinite" calcMode="spline" keyTimes="${T.map((x, i) => (i === T.length - 1 ? 1 : t4(x[0] / loop))).join(';')}" keyPoints="${T.map(x => x[1]).join(';')}" keySplines="${T.slice(1).map((x, i) => (x[1] > T[i][1] ? '.4 0 .3 1' : '0 0 1 1')).join(';')}"><mpath href="#${k.keep('w' + P.d, i => `<path id="${i}" d="${P.d}"/>`)}"/></animateMotion></g>`);
  }
  const busy = {}, land = {}; for (const e of last) {
    for (const [id, a, b] of e.work) { const d = (by[id].a.by && by[by[id].a.by]) || by[id]; if (!IDLE.includes(d.kind) && !(d.kind === 'external' && d.a.form === 'system')) (busy[id] ??= []).push([a - shift, b - shift]); }
    if (e.end) (land[e.end[0]] ??= []).push(mod(e.end[1] - shift, loop));
  }
  return { parcels: out.join(''), busy, land, loop };
}

// An on and off signal over one loop, as the values and times of an <animate>. Spans may run over the end of the loop.
function signal(spans, loop, fade = .2) {
  const S = spans.map(([a, b]) => { const c = mod(a, loop); return [c, c + Math.max(b - a, fade)]; });
  const f = t => Math.max(0, ...S.flatMap(([a, b]) => [t, t + loop].map(u => (u <= a || u >= b + fade ? 0 : u < a + fade ? (u - a) / fade : u <= b ? 1 : 1 - (u - b) / fade))));
  const at = [...new Set([0, loop, ...S.flatMap(([a, b]) => [a, a + fade, b, b + fade]).map(t => t % loop)].map(t => +t.toFixed(3)))].sort((p, q) => p - q);
  return `values="${at.map(t => +f(t).toFixed(2)).join(';')}" keyTimes="${at.map((t, i) => (i === at.length - 1 ? 1 : t4(t / loop))).join(';')}" dur="${t4(loop)}s"`;
}
// what has just ended drops onto its pile at (x, y) and becomes part of it
function drop(k, [x, y], when, loop, unit, status) {
  const V = [[0, 0]], Y = [[0, -16]]; let end = -9;
  for (const t of when.slice().sort((a, b) => a - b)) { if (t < end + .02 || t + 1.15 > loop) continue; V.push([t, 0], [t + .12, 1], [t + .85, 1], [t + 1.1, 0]); Y.push([t, -16], [t + .1, -16], [t + .45, -1.5], [t + .85, -1.5], [t + 1.1, 0], [t + 1.12, -16]); end = t + 1.12; }
  if (V.length < 2) return '';
  const time = L => `keyTimes="${[...L.map(v => t4(v[0] / loop)), 1].join(';')}" dur="${t4(loop)}s" repeatCount="indefinite"`;
  return `<g class="anim" transform="translate(${n1(x)},${n1(y)})"><g opacity="0"><animate attributeName="opacity" values="${[...V.map(v => v[1]), 0].join(';')}" ${time(V)}/><animateTransform attributeName="transform" type="translate" values="${[...Y.map(v => '0 ' + v[1]), '0 -16'].join(';')}" ${time(Y)}/>${k.stamp(`flat${status}`, () => flat(k, unit, status), 0, 0)}</g></g>`;
}
module.exports = { play, signal, drop };
