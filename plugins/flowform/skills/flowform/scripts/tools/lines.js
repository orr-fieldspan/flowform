// The grammar of lines. The work has a road of its own, as wide as the share of all runs that come by. Everything else is a thin line:
// instructions are blue and data is brown. Every other difference is one of shape, so that it survives a grey printer and eyes that
// see no colour.
const { share } = require('./time.js'), { n1, mix } = require('./solid.js'), { trail } = require('./route.js');
const { text, width, measure, wrap } = require('./type.js'), { spoken, kept, rtl, back } = require('./tongue.js'), { pill, pillW, show, pause, effort, price, hatch, badge, bead, beadW, risky, REVIEW } = require('./nodes.js');

const LINE = {
  way: { name: 'the way of the work', col: 'flow', w: 3.4, head: 1, flow: 1 },
  rework: { name: 'sent back, done again', col: 'flow2', w: 2.4, head: 1, dash: '9 5.5' },
  control: { name: 'asks for help or uses a tool', col: 'ask', w: 2.2 },
  reads: { name: 'reads', col: 'data', w: 2, data: 1 },
  writes: { name: 'writes down', col: 'data', w: 2.8, head: 1, data: 1 },
  checks: { name: 'checks', col: 'flow2', w: 1.6, tick: 'M-3.4,.2l2.3,2.4l4.3,-4.9' },
};
const look = t => (['calls', 'asks'].includes(t) ? 'control' : LINE[t] ? t : 'way');

// The look of one thin line on this map. st: what a change did to it, or 'same' where a picture of a change has others to show. stub:
// only its beginning is drawn, because the rest is gone.
function dress(type, st, stub) {
  const v = { ...LINE[look(type)] };
  if (st === 'same') v.low = 1;
  if (st === 'added') v.col = 'added';
  if (st === 'removed') Object.assign(v, { col: 'removed', w: Math.min(v.w, 1.8), dash: '5 5', head: v.head ? 1 : 0, gone: 1, tick: stub ? 'M-3,-3L3,3M3,-3L-3,3' : v.tick });
  return v;
}

const GAP = 4; // room between an arrow and what it points at
const deg = (x, y) => n1(Math.atan2(y, x) * 180 / Math.PI);
const tipSize = v => 6.4 + v.w * 1.75;
function head(v, x, y, turn) {
  const z = tipSize(v), h = z * .52, c = `var(--${v.col})`, one = dx => `<path d="M${n1(dx - z)},${n1(-h)}L${n1(dx)},0L${n1(dx - z)},${n1(h)}Z" fill="${c}" stroke="${c}" stroke-width="1.4" stroke-linejoin="round"/>`;
  if (v.tick) return `<g transform="translate(${n1(x)},${n1(y)})"><circle r="7.6" fill="var(--card)" stroke="${c}" stroke-width="1.6"/><path d="${v.tick}"${rtl() ? ` transform="${back().trim()}"` : ''} fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  return `<g transform="translate(${n1(x)},${n1(y)}) rotate(${turn})">` + (v.head ? one(0) + (v.head > 1 ? one(-z * .74) : '') : `<path d="M${n1(-z * .82)},${n1(-h)}L0,0L${n1(-z * .82)},${n1(h)}" fill="none" stroke="${c}" stroke-width="${n1(Math.max(1.9, v.w))}" stroke-linecap="round" stroke-linejoin="round"/>`) + '</g>';
}
// a line on the floor: soft shadow, stroke, tip. gaps: where it passes under another line, as [segment, from, to]
function track(route, v, gaps = []) {
  const q = route.own || route, [x, y] = q.e, [fx, fy] = q.from, L = Math.hypot(x - fx, y - fy) || 1, ux = (x - fx) / L, uy = (y - fy) / L, z = tipSize(v), back = v.tick ? 11 : GAP;
  const c = `var(--${v.col})`, stroke = (col, w, more = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${n1(w)}"${more}/>`;
  const cut = back + (v.tick ? 7 : v.head ? z * (v.head > 1 ? 1.5 : .8) : 1), d = trail(q.pts, { cut, gaps }), below = q.shade ? trail(q.shade, { cut }) : d;
  let s = v.gone ? '' : `<path d="${below}" fill="none" stroke="var(--shade)" stroke-opacity=".045" stroke-width="${n1(v.w + 4.5)}" transform="translate(2,4)"/><path d="${below}" fill="none" stroke="var(--shade)" stroke-opacity=".075" stroke-width="${n1(v.w + 1.5)}" transform="translate(1.2,2.6)"/>`;
  s += stroke(c, v.w, `${v.dash ? ` stroke-linecap="${v.dash[0] === '0' ? 'round' : 'butt'}" stroke-dasharray="${v.dash}"` : ''}`);
  s += head(v, x - ux * back, y - uy * back, deg(ux, uy)); return v.low ? `<g opacity=".5">${s}</g>` : s;
}
// ---- the road ----
// It lies on the floor, so it is drawn as seen from straight above and then flattened. By less than the floor itself: with its edge a
// stretch across the page is as high as one that comes towards the reader is wide, because its width says how much work comes by.
const ROAD = 24, LIFT = 4, TURN = 34, LIE = .78; // its width when all of the work comes by, its height, the radius of a bend, how flat
const broad = f => ROAD * Math.max(.3, Math.sqrt(Math.min(1, f)));
const above = q => trail(q.pts.map(([x, y]) => [x, y / LIE]), { r: TURN, q: 1 }), flatten = s => `<g transform="scale(1,${LIE})" fill="none" stroke-linecap="round">${s}</g>`;
// Small arrows that say which way it goes. from, to: how much of either end lies under a tile; over: the bridges, which hide what
// passes under them; taken: rectangles where the work stands or has just been, which says the same
function marks(q, w, from, to, over = [], taken = []) {
  const size = Math.min(5.4, Math.max(2.6, w * .27)), gap = 32, whole = q.seg.reduce((s, g) => s + g[4], 0); let out = '', run = 0;
  for (const [i, [x1, y1, x2, y2, L]] of q.seg.entries()) {
    const flat = y1 === y2, k = flat ? 1 : LIE, a = Math.max(i ? TURN * k : 0, from - run) + 8 * k, b = Math.min(L - (i < q.seg.length - 1 ? TURN * k : 0), whole - to - run) - 8 * k, n = Math.floor((b - a) / gap), rest = (b - a - n * gap) / 2, turn = deg(x2 - x1, y2 - y1);
    for (let j = 0; j <= n && b > a; j++) { const t = a + rest + j * gap, y = y1 + (y2 - y1) * t / L; if (!flat && over.some(o => Math.abs(o.x - x1) < 2 && Math.abs(o.y + LIFT / 2 - y) < o.w * LIE / 2 + 7)) continue; const x = x1 + (x2 - x1) * t / L; if (taken.some(b => x > b[0] - 5 && x < b[2] + 5 && y > b[1] - 5 && y < b[3] + 5)) continue; out += `<path d="M${n1(-size * .55)},${n1(-size)}l${n1(size * 1.1)},${n1(size)}l${n1(-size * 1.1)},${n1(size)}" transform="translate(${n1(x)},${n1(y / LIE)}) rotate(${turn})"/>`; }
    run += L;
  }
  return out;
}
// Roads that touch are drawn together, layer by layer: soft shadows, the edges that face the reader, the tops. So where they part or
// meet no seam shows. ways: [{ q: the whole way, own: what no other has laid before, w, st, from, to, wrap: puts it into its group }];
// wide: [{ q, w, st, wrap }], where several run as one and are as wide as all of them. The first path in every group is the middle
// of the road, for whoever wants to move along it. over: where one across the page passes over another, as { x, y, w, under, st }.
// taken: where the work stands on it. base: the colour of a stretch that is not new.
function road(ways, wide = [], over = [], taken = [], base = 'road') {
  const line = ({ q }, w, col, more = '') => `<path d="${above(q)}" stroke="var(--${col})" stroke-width="${n1(w)}"${more}/>`, tone = p => (p.st === 'added' ? 'added' : base), all = [...ways, ...wide], every = f => all.map(f).join('');
  const cast = (o, dx, dy, more) => `<g stroke-opacity="1" opacity="${o}" transform="translate(${dx},${dy})">${every(p => line(p, p.w + more, 'shade'))}</g>`, mid = p => `<path d="${trail(p.q.pts, { r: TURN, q: LIE })}" fill="none" stroke="none"/>`;
  const edge = p => `<g transform="translate(0,${n1(LIFT / LIE)})">${line(p, p.w, `${tone(p)}-side`)}</g>`, top = p => line(p, p.w, tone(p)) + line(p, Math.max(1, p.w - 3), 'glow', ' stroke-opacity=".16"'), inner = p => line(p, Math.max(1, p.w - 5), tone(p));
  const arrows = p => `<g stroke="var(--road-mark)" stroke-opacity=".8" stroke-width="2.3" stroke-linejoin="round">${marks(p.own || p.q, p.w, p.from || 0, p.to || 0, over, taken)}</g>`, shade = flatten(cast('.07', 4, 15, 9) + cast('.1', 2, 11, 3));
  if (all.length === 1) return ways[0].wrap(mid(ways[0]) + shade + flatten(edge(ways[0]) + top(ways[0]) + inner(ways[0]) + arrows(ways[0])));
  const layer = f => ways.map(p => p.wrap(mid(p) + flatten(f(p)))).join('') + wide.map(p => p.wrap(flatten(f(p)))).join('');
  return shade + layer(edge) + layer(top) + layer(inner) + over.map(o => bridge(o, base)).join('') + ways.map(p => p.wrap(mid(p) + flatten(arrows(p)))).join('');
}
// The light that moving work leaves behind it, like a car on a photo taken at night. So a still picture shows where the work comes
// from. It fades and does not get thinner, because a tip would point back like an arrow. a, b: from where to where, on a straight
// piece; w: the width of the road; c: the colour of whoever had the work last.
function streak(k, a, b, w, c) {
  const flat = a[1] === b[1], [dx, dy] = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], band = (v, c, mid, end) => { const h = v / 2 * (flat ? LIE : 1), [ox, oy] = flat ? [0, h] : [h, 0], at = (p, d) => `${n1(p[0] + d * ox)},${n1(p[1] + d * oy)}`; return `<path d="M${at(a, -1)}L${at(b, -1)}L${at(b, 1)}L${at(a, 1)}Z" fill="${k.linear([[0, c, 0], [.5, c, mid], [1, c, end]], dx < 0 ? 1 : 0, dy < 0 ? 1 : 0, dx > 0 ? 1 : 0, dy > 0 ? 1 : 0)}"/>`; };
  return c[0] === '#' ? band(w - 5, c, .4, .95) + band((w - 5) * .3, mix(c, '#ffffff', .6), .15, .8) : band(w - 5, c, .12, .5);
}
// The road where it goes over a tile: flat, because the tile is thicker than it. ports: [{ x, y, dx, w, st }], where it comes in or
// goes out, seen from the middle of the tile. It passes the feet of whoever stands there.
// Where words stand below them (through is not set) it is not drawn there.
const strip = (ports, through) => ['', 'added'].map(st => { const here = ports.filter(p => (p.st || '') === st && (through || !(p.dy > 0))); return here.length ? flatten(`<g stroke-linejoin="round" stroke-linecap="butt" stroke="var(--${st || 'strip'})"${st ? ' opacity=".3"' : ''}>${here.map(p => `<path d="M${n1(p.x)},${n1(p.y / LIE)}${p.dx ? `H0V0` : `V0H0`}" stroke-width="${n1(p.w)}"/>`).join('')}</g>`) : ''; }).join('');
// The lower one stops short of the upper one at both sides, as on a map of an underground railway: so nobody turns off there
function bridge({ x, y, w, under, st }, base) {
  const t = st === 'added' ? 'added' : base, half = under / 2 + 7, line = (v, col, more = '', to = half) => `<path d="M${n1(x - to)},${n1(y / LIE)}H${n1(x + to)}" stroke="var(--${col})" stroke-width="${n1(v)}"${more}/>`, down = v => ` transform="translate(0,${n1(v / LIE)})"`;
  return flatten(`<g stroke-linecap="butt">${line(w + 10 + LIFT, 'bed', down(LIFT / 2), under / 2 + .5)}${line(w, 'shade', ` stroke-opacity=".16"${down(LIFT + 5)}`, under / 2 + .5)}${line(w, `${t}-side`, down(LIFT))}${line(w, t)}${line(w - 3, 'glow', ' stroke-opacity=".16"')}${line(w - 5, t)}</g>`);
}
// { a, b, x, y } for every place where road a, across the page, meets road b, up or down the page, and both go on
function crossings(routes, list) {
  const out = [], runs = list.flatMap(i => routes[i].seg.map(s => ({ i, s, flat: s[1] === s[3] }))), inside = (v, p, q) => v > Math.min(p, q) + 9 && v < Math.max(p, q) - 9;
  for (const { i, s: h, flat } of runs) if (flat) for (const { i: j, s: v, flat: too } of runs) if (!too && i !== j && inside(v[0], h[0], h[2]) && inside(h[1], v[1], v[3]) && !out.some(o => o.x === v[0] && o.y === h[1])) out.push({ a: i, b: j, x: v[0], y: h[1] });
  return out;
}
// Where two lines cross, the lesser one passes under: { route: [[segment, from, to]] }
function gaps(routes, looks) {
  const out = {};
  for (let i = 0; i < routes.length; i++) for (let j = i + 1; j < routes.length; j++) {
    if (!looks[i] || !looks[j]) continue; // a road lies on top anyway
    (routes[i].own || routes[i]).seg.forEach((a, p) => (routes[j].own || routes[j]).seg.forEach((b, q) => {
      const flat = a[1] === a[3], tall = b[0] === b[2]; if (flat !== tall) return;
      const h = flat ? a : b, v = flat ? b : a, x = v[0], y = h[1], m = 17;
      if (x < Math.min(h[0], h[2]) + m || x > Math.max(h[0], h[2]) - m || y < Math.min(v[1], v[3]) + m || y > Math.max(v[1], v[3]) - m) return;
      const over = looks[i].w > looks[j].w || (looks[i].w === looks[j].w && i > j) ? i : j, under = over === i ? j : i, s = under === i ? a : b, at = Math.abs(x - s[0]) + Math.abs(y - s[1]), g = looks[over].w / 2 + 5;
      (out[under] ??= []).push([under === i ? p : q, at - g, at + g]);
    }));
  }
  return out;
}
// as it stands in the legend
function sample(v) {
  const z = tipSize(v), end = 42, cut = v.tick ? 7 : v.head ? z * (v.head > 1 ? 1.5 : .8) : 1, line = (c, w) => `<path d="M0,0H${n1(end - (v.tick ? 7 : 0) - cut)}" stroke="${c}" stroke-width="${n1(w)}"${v.dash ? ` stroke-linecap="${v.dash[0] === '0' ? 'round' : 'butt'}" stroke-dasharray="${v.dash}"` : ''}/>`;
  return line(`var(--${v.col})`, v.w) + head(v, v.tick ? end - 7 : end, 0, 0);
}

// A road that splits, for the legend: into two of the same width, or into a wide one and a narrow one
function crossing(uneven) {
  const [a, b] = uneven ? [9, 4] : [6, 6], y = uneven ? -2 : 0, d = [[`M0,${y}H34`, a], uneven ? [`M8,${y}H12Q16,${y} 16,${y + 5}V${y + 6}Q16,${y + 10} 20,${y + 10}H34`, b] : ['M10,0V4Q10,8 15,8H34', b]].slice(uneven ? 0 : 1), up = uneven ? '' : `<path d="M0,0H10V-4Q10,-8 15,-8H34" stroke-width="${a}"/><path d="M0,0H8" stroke-width="${a}"/>`;
  return `<g fill="none" stroke="var(--road)" stroke-linejoin="round">${up}${d.map(([p, w]) => `<path d="${p}" stroke-width="${w}"/>`).join('')}</g>`;
}

// ---- the words that travel with a line: what it is, and under it the facts ----
const SMALL = .62; // the size of a number in front of a name
const STRONG = { fill: 'var(--ink)', ink: 'var(--card)', line: 'var(--ink)' }; // a wait, or a person who signs: nobody should miss it
const atMost = max => `at most ${{ 1: 'once', 2: 'twice' }[max] || `${show(max)} times`}`;
// What a line says besides its verb. On a line that goes back, the share is how often that happens. asked: it is the answer to a
// question, which has a share like every other answer.
function facts(l, asked) {
  const back = l.type === 'rework', odds = back ? l.a.p ?? l.a.rework : l.a.p, unknown = odds && share(odds) == null;
  return {
    p: odds && (!back || asked) ? (unknown ? 'share unknown' : show(odds)) : '', again: !back ? '' : [!asked && (unknown ? 'how often is unknown' : odds && !String(l.label).includes(odds) && `${show(odds)} redone`), l.a.max && atMost(l.a.max)].filter(Boolean).join(', '),
    work: effort(l.a), cost: price(l.a), wait: l.a.wait ? pause(l.a.wait) : '',
  };
}
// A step that is sent back to itself has no road for that, so its tile says it: "the tests fail, 5% redone, at most twice"
function redone(l) {
  const { p, again, work, cost, wait } = facts(l, true), known = share(l.a.p ?? l.a.rework) != null;
  return [l.label, known ? `${p} redone` : 'done again', p && !known && 'how often is unknown', again, (work || wait) && `each round: ${work || wait}`, cost, work && wait].filter(Boolean).join(', ');
}
// way: a stretch of the road. Its name is what the work is there; behind a gate it is the answer. said: { work, wait }, what its tile
// already says. what: what changed, and old: the part of it that is about the share, which stands right beside the new one. calm: it
// stays as it was while others change. led: where a way that is gone went to; did: what a line that is gone did, as [verb, name]; was:
// where this one went before. A way back with a time of its own takes that long in each round, all in all. room: how long a line may be; low: the name in a low voice, because something else stands before it. no: [the number of its
// stop, the colour of that], for one of several on a road. Returns { head, meta }, two blocks
// of lines, and word: how much room its longest word needs.
function linkText(l, z = 1, { st, what = '', old = '', risk, way, said = {}, calm, led, did, was, room, low, no } = {}) {
  const big = 12.4, small = 11.8, look_ = LINE[look(l.type)].col, ink = calm && !what && !risk ? 'var(--mute)' : 'var(--ink)', name = ink !== 'var(--ink)' ? ink : st === 'removed' ? 'var(--removed)' : st === 'added' ? 'var(--added)' : !way && ['ask', 'data'].includes(look_) ? `var(--${look_})` : 'var(--ink)';
  // rather a little too wide than a word in two pieces; what is new has a sign in front, which needs room as well
  const fresh = st === 'added' && !low, sign = fresh && room ? 17 : 0, fold = (t, size, w) => { const least = (room || (z > 1 ? 88 : 108)) - (w === 700 && size === big ? sign : 0), most = room ? least + 14 : z > 1 ? 126 : 108; return wrap(t, size * z, Math.max(least, ...String(spoken(t)).split(' ').map(q => Math.min(most, measure(q, size * z, w) + 1))), w); };
  const line = (t, size, w, c, strike) => (t ? fold(t, size, w).map(s => ({ t: s, size: size * z, w, c, strike, h: 14.6 * z, width: width(s, size * z, w) })) : []), tag = (t, icon, more) => (t ? [{ pill: t, icon, more, h: 22 * z, width: pillW(t, z, icon) }] : []);
  const block = t => ({ t, w: Math.max(0, ...t.map(q => q.width + (q.lead || 0))), h: t.reduce((s, q) => s + q.h, 0) });
  const stump = st === 'removed' && (led || low), answer = way && !way.card, { p, again, work, cost, wait } = facts(stump ? { ...l, a: { ...l.a, ...Object.fromEntries(['max', 'ct', 'wait', 'cost'].map(k => [k, undefined])) } } : l, answer), rv = Object.hasOwn(REVIEW, l.a.review || '') && REVIEW[l.a.review], gone = st === 'removed', dim = gone ? 'var(--removed)' : 'var(--mute)', by = l.a.channel && `by ${l.a.channel}`, label = way && way.card ? way.name : l.label;
  // behind a gate the answer and how often it is given belong together; ?% is a share that nobody knows yet
  const odds = p === 'share unknown' && way ? '?%' : p, said_ = [label, by].filter(Boolean).join(', '), both = `${said_} · ${odds}`, one = answer && odds && said_ && fold(both, big, 700).length === 1, verb = low ? line(said_, small, 500, gone ? dim : 'var(--mute)', gone) : line(one ? both : said_, big, 700, name, gone); if (answer && odds && !one) verb.push(...line(odds, big, 700, gone ? dim : ink, gone));
  if (verb.length && fresh) Object.assign(verb[0], { mark: st, lead: 17 }); if (verb.length && no) Object.assign(verb[0], { no, lead: (verb[0].lead || 0) + 2 * beadW(no[0], SMALL * z) + 5 * z });
  const round = l.type === 'rework' && !gone && ((work && !said.work) || (wait && !said.wait)) ? 'each round:' : '';
  const word = sign + Math.max(0, ...[...spoken(said_).split(' '), answer ? spoken(odds) : ''].map(q => measure(q, big * z, 700)));
  return { word, head: block(verb), meta: block([...(answer ? [] : line(odds, big, 700, gone ? dim : ink, gone)), ...line(again, small, 700, dim, gone), ...line(old, small, 700, 'var(--changed)'), ...line(led ? `led to ${led}` : was && `led to ${was} before`, small, 500, dim), ...line(did && kept(did.map(spoken).join(' ')), small, 500, dim, true), ...line(round, small, 500, dim), ...(said.work ? [] : [...line(work, small, 500, dim), ...line(cost, small, 500, dim)]), ...(said.wait ? [] : gone ? line(wait, small, 500, dim) : tag(wait, 'clock', calm || st || what ? {} : STRONG)), ...tag(rv && !gone && rv[0], rv && rv[1], l.a.review === 'human' ? STRONG : {}), ...risky(risk).flatMap(t => line(t, small, 700, 'var(--lost)')), ...line(old ? what.slice(old.length + 2) : what, small, 700, `var(--${st || 'changed'})`)]) };
}
// The words of several arrows that share a road, one below the other: { word, head, meta }, and every line knows its arrow, as `of`.
// all: [[key, the words of one arrow]]
function stack(all, z = 1) {
  const t = all.flatMap(([key, { head, meta }], i) => { const mine = [...head.t, ...meta.t], [first] = mine; return [...(i ? [{ gap: true, h: 6 * z, width: 0 }] : []), ...mine.map(q => ({ ...q, of: key, ...(first.no && q !== first ? { lead: first.lead } : {}) }))]; }); // what follows a number stands to the right of it
  return { word: Math.max(...all.map(q => q[1].word)), head: { t, w: Math.max(...t.map(q => q.width + (q.lead || 0))), h: t.reduce((s, q) => s + q.h, 0) }, meta: { t: [], w: 0, h: 0 } };
}
// draws a block of such words; at: [x, y of its top, anchor]; of: only those of this arrow
function put(k, b, at, z = 1, of) {
  if (!at) return ''; let y = at[1], s = '';
  for (const q of b.t) {
    if (q.gap || (of && q.of !== of)) { y += q.h; continue; }
    const w = q.width + (q.lead || 0), l = at[2] === 'middle' ? at[0] - w / 2 : at[2] === 'end' ? at[0] - w : at[0];
    if (q.pill) s += pill(l + (q.lead || 0) + q.width / 2, y + 2 * z, q.pill, { icon: q.icon, z, ...(q.icon === 'clock' && !q.more.fill ? { line: 'var(--wait)', over: hatch(k) } : {}), ...q.more });
    else s += (q.mark ? badge(l + 6.5, y + 7.4 * z, q.mark, 6.5) : '') + (q.no ? bead(l + q.lead - beadW(q.no[0], SMALL * z) - 5 * z, y + 7.4 * z, ...q.no, SMALL * z) : '') + text(q.lead ? l + q.lead : at[0], y + 11.5 * z, q.t, n1(q.size), { w: q.w, c: q.c, a: q.lead || at[2] === 'start' ? '' : at[2], strike: q.strike });
    y += q.h;
  }
  return s;
}
module.exports = { LINE, look, dress, track, road, streak, strip, crossings, broad, LIFT, TURN, LIE, gaps, sample, crossing, facts, atMost, redone, linkText, stack, put };
