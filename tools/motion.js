// Motion: the process, played. The work comes out of the start as a card and goes along the road in the order of a run. Whoever works
// on it has it beside them, and when it goes on it has one more line. Where work waits the cards stand in a row before the step, and
// in the end they lie on the pile of their outcome. As many of them take each way as its share says. All of it repeats after `loop`
// seconds, so an SVG plays by itself, without a script.
const { card, record, flat, PITCH } = require('./pieces.js'), { DATA, byId, linkKey } = require('./parse.js'), { WITHIN, QUIET, share } = require('./walk.js'), { each } = require('./path.js'), { finish } = require('./route.js'), { TURN, LIE } = require('./lines.js'), { n1 } = require('./solid.js');

// minutes -> seconds on screen: a week takes longer than an hour, but not 168 times as long
const WORK = m => (m ? .6 + .35 * Math.log(1 + m / 5) : .5), PATIENCE = m => 1.5 * m ** .42; // working on one; until somebody looks at a row again
const HOP = d => .5 + d / 215, SPACE = 2.2, CROWD = 5.5, MOST = 5; // pixels -> seconds along a line; seconds between two starts; how many may be under way, and in one row
const IDLE = ['system', 'store', 'knowledge', 'queue', 'pool', 'resource', 'item']; // work can stand here without anybody working on it
const senders = (by, l) => !['runs', 'rework'].includes(l.type) && ![...QUIET, 'store', 'knowledge', 'item', 'queue'].includes(by[l.from].kind); // time on an arrow is work of its sender, if there is somebody to do it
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
const turned = r => finish(r.pts.slice().reverse());
// a road as the card takes it. a, b: how much of its beginning and its end, which lie under a tile, the card leaves out
const along = (r, a, b) => { const p = r.pts.map(q => q.slice()), n = p.length - 1, short = (i, j, by) => { const L = dist(p[i], p[j]) || 1, f = Math.min(.95, by / L); p[i] = [0, 1].map(k => p[i][k] + (p[j][k] - p[i][k]) * f); }; if (a) short(0, 1, a); if (b) short(n, n - 1, b); return finish(p, TURN, LIE); };
const place = (way, v) => { let i = 1; while (i < way.length - 1 && way[i][0] < v) i++; const a = way[i - 1], b = way[i] || a, f = b[0] > a[0] ? Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0]))) : 1; return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };

// way: what path() returns; links: [{ key, l, from, to, road }] and routes, their paths; art: { id: { x, y, mid, desk, piece } }; words: rectangles with text.
// fills(link): the lines that the card has on this stretch of the road; all: how many it has in the end; size: how large it is.
// Returns { parcels, busy: { id: [[from, to]] }, land: { id: [when] }, loop }, or null when nothing can move.
function play({ g, R, way, links, routes, art, k, words = [], fills, all, size = 1 }) {
  // the end of a map that is opened inside another one is no end here: the work goes on
  const on = new Set(R.paths.flatMap(p => p.items.map(x => x.link && x.from))), by = byId(g.nodes, n => (n.kind === 'end' && on.has(n.id) ? { ...n, kind: 'trigger' } : n)), legs = {}; links.forEach((q, i) => { for (const key of q.s ? each(q.s).map(t => t.key) : [q.key]) (legs[key] ??= []).push(i); });
  const abs = (id, p) => [art[id].x + p[0] * (art[id].side || 1), art[id].y + p[1]], mid = id => abs(id, art[id].mid), desk = id => (art[id].desk ? abs(id, art[id].desk) : mid(id));

  // ---- the rows of a way as stretches of a journey: what the sender does, the wait, what the receiver does ----
  const some = x => x.often < .999, passed = new Set(way.segments.flatMap(s => s.via.map(linkKey))); // only part of the runs that go this way do it
  const stretches = p => {
    const out = [], row = byId(), ends = byId();
    for (const x of p.items) {
      const l = x.link, last = out[out.length - 1], ct = x.ct / x.times, wait = x.wait / x.turns, gives = l && l.a.ct && senders(by, l);
      if (last && l && last.key === x.key) Object.assign(last, { ct, wait }); // the second row of an arrow is the work at its other end
      else { out.push({ l, key: x.key, from: l && l.from, to: x.to, gives: gives ? ct : 0, wait, ct: gives ? 0 : ct, often: x.times }); if (l) row[x.key] ??= out.at(-1); }
    }
    // Past a conductor the work goes when the last of the arrows says so, and all the waiting on them comes before that. Several can
    // bring it to the same one
    for (const [x, s] of way.along(p)) if (!(ends[x.key] ??= []).includes(s)) ends[x.key].push(s);
    const all = (s, what) => s.via.reduce((t, l) => t + (row[linkKey(l)] ? row[linkKey(l)][what] : 0), 0);
    return out.flatMap(o => (!o.l || !passed.has(o.key) ? [o] : (ends[o.key] || []).map((s, i, list) => ({ ...o, s, key: s.key, from: s.from, gives: all(s, 'gives'), wait: all(s, 'wait'), ct: i < list.length - 1 ? 0 : o.ct }))));
  };

  // ---- who goes where: as many as the shares say, taking turns ----
  const ways = R.paths.slice().sort((a, b) => b.mass - a.mass).slice(0, 10).map(p => ({ mass: p.mass, items: stretches(p) })).filter(q => q.items.some(x => legs[x.key])); if (!ways.length) return null;
  const whole = ways.reduce((s, p) => s + p.mass, 0) || 1, deal = J => ways.map(p => Math.max(1, Math.round(J * p.mass / whole))), sum = n => n.reduce((a, b) => a + b, 0);
  let J = 6; while (J < 24 && Math.max(...deal(J).map((n, i, all) => Math.abs(n / sum(all) - ways[i].mass / whole))) > .02) J++;
  const n = deal(J), turn = n.map(() => 0), list = []; J = sum(n);
  for (let i = 0; i < J; i++) { n.forEach((v, q) => { turn[q] += v; }); const q = turn.indexOf(Math.max(...turn)); turn[q] -= J; list.push({ items: ways[q].items, again: [] }); }
  // Some of those that can be sent back are sent back, after stretch `at`. They go to the start of the line over `via`, where nobody
  // else goes, and do everything after stretch `start` once more.
  const detour = new Set();
  for (const l of g.links) if (l.type === 'rework') {
    const key = linkKey(l), can = !legs[key] ? [] : list.map(q => {
      const via = []; let from = l.from; for (let x; (x = q.items.find(y => y.l && some(y) && y.to === from && !via.includes(y))); from = x.from) via.unshift(x);
      let at = -1; q.items.forEach((x, j) => { if (!some(x) && x.to === from) at = j; });
      let start = q.items.findIndex(x => x.to === l.to); if (start < 0) start = q.items.findIndex(x => x.l && x.from === l.to) - 1;
      via.forEach(x => detour.add(x)); return { q, l, key, at, start, via };
    }).filter(b => b.at > b.start && b.start >= -1), n = can.length && can[0].via.length ? can[0].via[can[0].via.length - 1].often : 0, r = n ? n / (1 + n) : share(l.a.p ?? l.a.rework) ?? .1, m = r && can.length ? Math.max(1, Math.round(can.length * r)) : 0;
    for (let i = 0; i < m; i++) { const b = can[Math.floor((i + .5) * can.length / m)]; if (!b.q.again.some(o => o.at === b.at)) b.q.again.push(b); }
  }

  // ---- one sheet on its way: its path, and what happens along it ----
  function sheet(late = 0) {
    const P = pen(), S = late ? [{ hold: late }] : [], T = { here: null }; let stop = null, from = 0;
    const go = (d, s = HOP(d - from)) => { if (d > from + .5) S.push({ go: d, s }); from = d; };
    const leave = () => { if (stop && art[stop.id].desk) S.push({ hold: Math.max(WORK(stop.ct), .45 + 1.1 * stop.data.length), id: stop.id, data: stop.data }); stop = null; };
    const at = (id, ct = 0) => { T.here = id; stop = { id, ct, data: [] }; };
    // The words of a sign stand below it, and those of a tile on it. A card stands on its point, so it keeps its own height away from
    // them: it comes out on the road below the words of a sign, and over the front edge of a tile it goes round them.
    const HIGH = 38 * size, under = (id, [, y]) => !art[id].desk && y > art[id].y + 30;
    const jump = id => { S.push({ show: 0 }); P.to(desk(id)); go(P.len, .02); S.push({ show: 1 }); };
    const low = (id, [, y1, , y2]) => !!art[id].desk && y1 !== y2 && Math.max(y1, y2) > art[id].y + art[id].b, round = (id, up) => { const a = art[id], x = Math.sign(a.desk[0]) * (Math.max(a.half, -a.text[0]) + 6 + 4 * size), way = [[x, a.desk[1] + 14], [x, a.b + HIGH - 8]]; for (const p of up ? way.reverse() : way) P.to(abs(id, p)); };
    // r: the line it comes over
    const arrive = (id, wait, ct, r) => {
      at(id, ct); const kind = by[id].kind, tile = art[id].desk, [x1, y1, x2, y2] = r ? r.seg[r.seg.length - 1] : [];
      if (tile) {
        // the first in the row stands right before the tile
        if (wait) { const flat = y1 === y2, off = !r ? 0 : (r.under || 0) + (flat ? 19 * size : y2 > y1 ? 8 : 42 * size); go(Math.max(from, P.len - off)); S.push({ row: id, wait, gap: PITCH[flat ? 0 : 1] * size }); }
        if (r && y2 < y1 && low(id, r.seg[r.seg.length - 1])) round(id, true);
        P.to(desk(id)); go(P.len, x1 === undefined ? .3 : undefined);
      } else if (kind === 'gate') { go(Math.max(from, P.len - ((r && r.under) || 0) - 18)); S.push({ hold: .4 }); P.to(mid(id)); }
      else if (r && under(id, r.e) && kind === 'end') { go(Math.max(from, P.len - HIGH)); S.push({ show: 0 }, { end: id }); } else { P.to(mid(id)); if (kind === 'end') { go(P.len); S.push({ end: id }); } }
    };
    return Object.assign(T, {
      // work at a place without an arrow of its own: where the run begins, or where several arrows have met
      stay({ to, wait, ct }) {
        if (T.here === to) { if (wait) arrive(to, wait, ct); else if (stop) stop.ct += ct; else at(to, ct); return; }
        if (T.here === null) { P.to(desk(to)); S.push({ show: 1 }); } else { leave(); jump(to); }
        at(to, ct);
      },
      // over one arrow. kids: the sheets that leave at the same time
      follow({ l, key, gives, wait, ct }, next, kids) {
        const [first] = legs[key], last = legs[key].at(-1), start = links[first].from, goal = links[last].to; let below = false;
        if (T.here !== start) {
          const back = T.here ? links.findIndex(o => o.from === start && o.to === T.here && !DATA.includes(o.l.type)) : -1; leave();
          if (T.here === null) { below = under(start, routes[first].s); if (!below) P.to(desk(start)); if (below || art[start].desk) S.push({ show: 1 }); }
          else if (back >= 0) { P.follow(turned(routes[back])); P.to(desk(start)); go(P.len); } // home the way it came
          else jump(start);
          at(start);
        }
        stop ??= { id: T.here, ct: 0, data: [] };
        if (DATA.includes(l.type) || (l.type === 'calls' && !(next && next.l && next.l.from === l.to))) { stop.ct += gives + ct; stop.data.push(key); return; }
        stop.ct += gives; leave(); if (kids) S.push({ fork: kids });
        if (links[first].road) S.push({ fill: fills(links[first]) }); // now it is what the last step made of it
        let r; for (const j of legs[key]) {
          const q = routes[j], down = j === first && q.seg[0][3] > q.seg[0][1] && low(start, q.seg[0]), up = j === last && q.seg.at(-1)[3] < q.seg.at(-1)[1] && low(goal, q.seg.at(-1));
          if (down) round(start); r = links[j].road ? { ...along(q, down ? q.tuck + HIGH : j === first && below ? HIGH : 0, up ? q.under + HIGH : 0), under: up ? -HIGH : q.under } : q; P.follow(r);
        }
        arrive(goal, wait, ct, r);
      },
      done() { leave(); if (T.here && by[T.here].kind !== 'end') S.push({ show: 0 }); T.over = true; return Object.assign(T, { d: P.d, len: P.len || 1, way: P.way, stages: S }); },
    });
  }
  // One run. Arrows out of a step or a trigger go at the same time, so there it becomes several sheets; where they meet, one goes on.
  function journey(q, no) {
    const todo = [], main = sheet(), all = [main], left = new Map(), there = id => all.find(t => !t.over && t.here === id), home = x => links[legs[x.key][0]].from;
    q.items.forEach((x, i) => {
      if (!some(x) || (!detour.has(x) && (no * .618 + .3) % 1 < x.often)) todo.push(x);
      for (const b of q.again) if (b.at === i) todo.push(...b.via, { l: b.l, key: b.key, from: b.l.from, to: b.l.to, gives: 0, wait: 0, ct: 0 }, ...q.items.slice(b.start + 1, i + 1).filter(y => !some(y)));
    });
    todo.forEach((x, i) => {
      const { l, from } = x; if (!l) { if (art[x.to]) (there(x.to) || main).stay(x); return; }
      if (!legs[x.key] || !art[from] || !art[l.to]) return;
      // a conductor has them start one after the other
      const off = ['step', 'trigger'].includes(by[from].kind) && !WITHIN.includes(l.type), kids = off ? left.get(from) : null, t = kids ? sheet(x.s && kids.first && way.inTurn(x.s, kids.first) ? 1.6 * (kids.length + 1) : 0) : there(home(x)) || (main.over ? all.find(o => !o.over) : main); if (!t) return;
      if (kids) { kids.push(t); all.push(t); t.follow(x, todo[i + 1]); } else { const own = off ? Object.assign([], { first: x.s }) : null; if (off) left.set(from, own); t.follow(x, todo[i + 1], own); }
      left.delete(l.to); if (t !== main && all.some(o => o !== t && !o.over && o.here === t.here)) t.done();
    });
    all.forEach(t => t.over || t.done()); return Object.assign(q, { d: main.d, len: main.len, way: main.way, stages: main.stages });
  }
  list.forEach(journey);
  const sheets = q => [q, ...q.stages.flatMap(s => (s.fork || []).flatMap(sheets))], every = list.flatMap(sheets);

  // ---- when. Whoever has a row takes one after the other, and looks at it only now and then ----
  const longest = Math.max(...every.flatMap(q => q.stages.map(s => (s.id ? s.hold : 0)))), ride = list.reduce((t, q) => t + q.stages.reduce((s, x) => s + (x.s || x.hold || 0), 0), 0) / J, space = Math.max(SPACE, longest + 1, ride / CROWD), loop = J * space, rows = byId();
  list.forEach((q, i) => { q.off = (i + ((i * .618) % 1 - .5) * .45) * space; });
  for (const q of every) for (const s of q.stages) if (s.row) { const r = (rows[s.row] ??= { free: 0, taken: [], n: 0, wait: 0 }); r.n++; r.wait = Math.max(r.wait, s.wait); }
  Object.values(rows).forEach((r, i) => { r.every = loop / Math.max(1, Math.min(6, Math.round(loop / PATIENCE(r.wait))), Math.ceil(r.n / MOST)); r.phase = i * .382 * loop; });
  // played a few times over, so that the last round starts from rows as they really are
  const begin = (q, t, last) => ({ q, last, i: 0, t, t0: t, d: 0, keys: [[0, 0, 0]], work: [], data: [], show: [], fill: [] }), runs = Array.from({ length: 8 }, (_, n) => list.map(q => begin(q, q.off + n * loop, n === 7))).flat(), open = runs.slice();
  while (open.length) {
    let e = open[0]; for (const o of open) if (o.t < e.t) e = o;
    const s = e.q.stages[e.i++], note = (ease, t = e.t, d = e.d) => e.keys.push([t - e.t0, d, ease]); if (!s) { open.splice(open.indexOf(e), 1); continue; }
    if (s.go != null) { e.t += s.s; e.d = s.go; note(1); }
    else if (s.show != null) { e.show.push([e.t - e.t0, 1 - s.show], [e.t - e.t0 + .25, s.show]); e.t += .25; note(0); }
    else if (s.end) e.end = [s.end, e.t];
    else if (s.fill) e.fill.push([e.t - e.t0, s.fill]);
    else if (s.fork) for (const q of s.fork) { const o = begin(q, e.t, e.last); runs.push(o); open.push(o); }
    else if (s.hold) { if (s.id) e.work.push([s.id, e.t - .1, e.t + s.hold]); (s.data || []).forEach((key, i) => e.data.push([key, e.t + .1 + i * 1.1])); e.t += s.hold; note(0); }
    else {
      const r = rows[s.row], a = e.t, at = r.phase + Math.ceil((a + 1 - r.phase) / r.every) * r.every, start = Math.max(at, r.free), ahead = r.taken.filter(v => v > a);
      const [, since] = e.keys[e.keys.length - 2] || e.keys[0], room = Math.max(0, Math.floor((e.d - since) / s.gap));
      let i = Math.min(ahead.length, MOST - 1, room); e.row ??= a; e.keys[e.keys.length - 1][1] = e.d - i * s.gap; // it stops behind those that are there already, as far as the road is long enough
      for (const [j, v] of ahead.entries()) { const left = ahead.length - 1 - j; if (left < i) { note(0, v + .15, e.d - i * s.gap); i = left; note(1, v + .5, e.d - i * s.gap); } }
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
      const K = e.keys; let j = 1; while (j < K.length - 1 && K[j][0] < age) j++; const a = K[j - 1], b = K[j], f = b[0] > a[0] ? Math.min(1, (age - a[0]) / (b[0] - a[0])) : 1, [x, y] = place(e.q.way, a[1] + (b[1] - a[1]) * f), box = [x - 14, y - 36, x + 15, y + 2];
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
    // what the card says from which moment on
    const say = e.fill.map(([t, f]) => [t4(t / full), k.mould(`card${f}/${all}`, () => card(k, f, all))]).filter((v, i, l) => !i || l[i - 1][1] !== v[1]); if (!say.length || say[0][0] > 0) say.unshift([0, k.mould(`card/${all}`, () => card(k, [], all))]);
    return Array.from({ length: rounds }, (_, j) => {
      const time = `dur="${t4(full)}s" begin="${t4(mod(e.off + j * loop - shift, full) - full)}s" repeatCount="indefinite"`;
      return `<g class="ff-parcel" opacity="0">${V ? `<animate attributeName="opacity" ${time} values="${V.map(v => v[1]).join(';')}" keyTimes="${V.map((v, i) => (i === V.length - 1 ? 1 : t4(v[0] / full))).join(';')}"/>` : '<set attributeName="opacity" to="1" fill="freeze"/>'}<use href="#${say[0][1]}" transform="translate(0,2)${size === 1 ? '' : ` scale(${size})`}">${say.length > 1 ? `<animate attributeName="href" ${time} calcMode="discrete" values="${say.map(v => '#' + v[1]).join(';')}" keyTimes="${say.map(v => v[0]).join(';')}"/>` : ''}</use><animateMotion ${time} calcMode="spline" keyTimes="${T.join(';')}" keyPoints="${P.join(';')}" keySplines="${E.join(';')}"><mpath href="#${path}"/></animateMotion></g>`;
    });
  });

  // ---- data that is filed or fetched meanwhile: a small sheet ----
  const when = {}; for (const e of last) for (const [key, t] of e.data) if (legs[key] && DATA.includes(links[legs[key][0]].l.type)) (when[key] ??= []).push(mod(t - shift, loop));
  for (const key in when) for (const i of legs[key] || []) {
    const r = routes[i], P = pen(); if (!links[i].told) P.to(mid(links[i].from)); P.follow(r); if (!links[i].told) P.to(mid(links[i].to));
    const dur = Math.min(1.5, HOP(P.len)), T = [[0, 0]]; let end = -9; for (const t of when[key].sort((a, b) => a - b)) { if (t < end + .05 || t + dur > loop) continue; T.push([t, 0], [t + dur, 1], [t + dur, 0]); end = t + dur; }
    if (T.length < 2) continue; T.push([loop, 0]);
    out.push(`<g class="ff-parcel" opacity="0"><set attributeName="opacity" to="1" fill="freeze"/>${k.stamp('record', () => record(k), 0, 0)}<animateMotion dur="${t4(loop)}s" repeatCount="indefinite" calcMode="spline" keyTimes="${T.map((x, i) => (i === T.length - 1 ? 1 : t4(x[0] / loop))).join(';')}" keyPoints="${T.map(x => x[1]).join(';')}" keySplines="${T.slice(1).map((x, i) => (x[1] > T[i][1] ? '.4 0 .3 1' : '0 0 1 1')).join(';')}"><mpath href="#${k.keep('w' + P.d, i => `<path id="${i}" d="${P.d}"/>`)}"/></animateMotion></g>`);
  }
  const busy = byId(), land = byId(); for (const e of last) {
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
function drop(k, [x, y], when, loop, status) {
  const V = [[0, 0]], Y = [[0, -16]]; let end = -9;
  for (const t of when.slice().sort((a, b) => a - b)) { if (t < end + .02 || t + 1.15 > loop) continue; V.push([t, 0], [t + .12, 1], [t + .85, 1], [t + 1.1, 0]); Y.push([t, -16], [t + .1, -16], [t + .45, -1.5], [t + .85, -1.5], [t + 1.1, 0], [t + 1.12, -16]); end = t + 1.12; }
  if (V.length < 2) return '';
  const time = L => `keyTimes="${[...L.map(v => t4(v[0] / loop)), 1].join(';')}" dur="${t4(loop)}s" repeatCount="indefinite"`;
  return `<g class="anim" transform="translate(${n1(x)},${n1(y)})"><g opacity="0"><animate attributeName="opacity" values="${[...V.map(v => v[1]), 0].join(';')}" ${time(V)}/><animateTransform attributeName="transform" type="translate" values="${[...Y.map(v => '0 ' + v[1]), '0 -16'].join(';')}" ${time(Y)}/>${k.stamp(`flat${status}`, () => flat(k, status), 0, 0)}</g></g>`;
}
module.exports = { play, signal, drop };
