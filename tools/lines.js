// The grammar of lines. Work moves in ink, the wider the more of it passes; instructions are blue and data is brown.
// Every other difference is one of shape, so that it survives a grey printer and eyes that see no colour.
const { share } = require('./time.js'), { n1 } = require('./solid.js'), { trail } = require('./route.js');
const { text, width, wrap } = require('./type.js'), { pill, pillW, show, effort, price, hatch, badge, REVIEW } = require('./nodes.js');

const LINE = {
  hand: { name: 'work moves on', col: 'flow', w: 3.4, head: 1, flow: 1 },
  event: { name: 'starts it', col: 'flow', w: 3.4, head: 1, flow: 1, plug: 1 },
  wait: { name: 'waits before the next step', col: 'wait', w: 3.4, head: 1, dash: '0.1 7.6' },
  escalate: { name: 'escalates', col: 'flow', w: 3, head: 2, flow: 1 },
  money: { name: 'pays', col: 'flow', w: 5, head: 1, rail: 1 },
  rework: { name: 'sent back, done again', col: 'flow2', w: 2.4, head: 1, dash: '9 5.5' },
  control: { name: 'asks, assigns or runs', col: 'ask', w: 2.2 },
  reads: { name: 'reads data', col: 'data', w: 2, data: 1 },
  writes: { name: 'writes data', col: 'data', w: 2.8, head: 1, data: 1 },
  checks: { name: 'checks', col: 'flow2', w: 1.6, tick: 1 },
};
const look = t => (['runs', 'calls', 'assigns', 'asks'].includes(t) ? 'control' : t);

// The look of one line on this map. f: how much of the work passes along it, from 0 to 1. st: what a change did to it.
function dress(type, f, st) {
  const v = { ...LINE[look(type)] };
  if (v.flow && f != null) { v.w = n1(1.7 + 3.1 * f ** .75); v.col = f >= .5 ? 'flow' : f >= .1 ? 'flow2' : 'flow3'; }
  if (st === 'added') v.col = 'added';
  if (st === 'removed') Object.assign(v, { col: 'removed', w: Math.min(v.w, 1.8), dash: '5 5', head: v.head ? 1 : 0, rail: 0, plug: 0, gone: 1 });
  return v;
}

const GAP = 4; // room between an arrow and what it points at
const deg = (x, y) => n1(Math.atan2(y, x) * 180 / Math.PI);
const tipSize = v => 6.4 + v.w * 1.75;
function head(v, x, y, turn) {
  const z = tipSize(v), h = z * .52, c = `var(--${v.col})`, one = dx => `<path d="M${n1(dx - z)},${n1(-h)}L${n1(dx)},0L${n1(dx - z)},${n1(h)}Z" fill="${c}" stroke="${c}" stroke-width="1.4" stroke-linejoin="round"/>`;
  if (v.tick) return `<g transform="translate(${n1(x)},${n1(y)})"><circle r="7.6" fill="var(--card)" stroke="${c}" stroke-width="1.6"/><path d="M-3.4,.2l2.3,2.4l4.3,-4.9" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  return `<g transform="translate(${n1(x)},${n1(y)}) rotate(${turn})">` + (v.head ? one(0) + (v.head > 1 ? one(-z * .74) : '') : `<path d="M${n1(-z * .82)},${n1(-h)}L0,0L${n1(-z * .82)},${n1(h)}" fill="none" stroke="${c}" stroke-width="${n1(Math.max(1.9, v.w))}" stroke-linecap="round" stroke-linejoin="round"/>`) + '</g>';
}
// a line on the floor: soft shadow, stroke, tip. gaps: where it passes under another line, as [segment, from, to]
function track(route, v, gaps = []) {
  const q = route.own || route, [x, y] = q.e, [fx, fy] = q.from, L = Math.hypot(x - fx, y - fy) || 1, ux = (x - fx) / L, uy = (y - fy) / L, z = tipSize(v), back = v.tick ? 11 : GAP;
  const c = `var(--${v.col})`, stroke = (col, w, more = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${n1(w)}"${more}/>`;
  const cut = back + (v.tick ? 7 : v.head ? z * (v.head > 1 ? 1.5 : .8) : 1), d = trail(q.pts, { cut, gaps }), below = q.shade ? trail(q.shade, { cut }) : d;
  let s = v.gone ? '' : `<path d="${below}" fill="none" stroke="var(--shade)" stroke-opacity=".045" stroke-width="${n1(v.w + 4.5)}" transform="translate(2,4)"/><path d="${below}" fill="none" stroke="var(--shade)" stroke-opacity=".075" stroke-width="${n1(v.w + 1.5)}" transform="translate(1.2,2.6)"/>`;
  s += stroke(c, v.w, `${v.dash ? ` stroke-linecap="${v.dash[0] === '0' ? 'round' : 'butt'}" stroke-dasharray="${v.dash}"` : ''}`);
  if (v.rail) s += stroke('var(--bed)', v.w * .34);
  if (v.plug) { const [sx, sy] = q.s, [tx, ty] = q.pts[1], M = Math.hypot(tx - sx, ty - sy) || 1, o = (q.tuck || 0) + 8 + v.w * .3; s += `<circle cx="${n1(sx + (tx - sx) / M * o)}" cy="${n1(sy + (ty - sy) / M * o)}" r="${n1(3 + v.w * .8)}" fill="${c}"/>`; }
  return s + head(v, x - ux * back, y - uy * back, deg(ux, uy));
}
// Several lines out of one gate begin as one, as wide as all of them together, and get thinner where one leaves. What a step hands
// to several at once is the same work for each of them, so there the trunk is as wide as one.
// Returns what to draw over the line that carries the others: { route: svg }
function trunks(links, routes) {
  const out = {}, kids = i => routes.flatMap((r, j) => (r.kin === i ? [j] : [])), load = i => (links[i].v.gone ? 0 : links[i].flow) + kids(i).reduce((s, j) => s + load(j), 0), alive = i => !links[i].v.gone || kids(i).some(alive);
  routes.forEach((r, i) => {
    const leave = kids(i).sort((a, b) => routes[b].stem.len - routes[a].stem.len); let f = links[i].v.gone ? 0 : links[i].flow, on = !links[i].v.gone;
    for (const j of leave) { f = links[i].fork ? Math.max(f, load(j)) : f + load(j); on = on || alive(j); const v = dress('hand', f, on ? '' : 'removed'); (out[i] ??= []).push(`<path d="${trail(routes[j].stem.pts)}" fill="none" stroke="var(--${v.col})" stroke-width="${v.w}"${v.dash ? ` stroke-dasharray="${v.dash}"` : ''}/>`); }
  });
  return Object.fromEntries(Object.entries(out).map(([i, s]) => [i, s.join('')]));
}
// Where two lines cross, the lesser one passes under: { route: [[segment, from, to]] }
function gaps(routes, looks) {
  const out = {};
  for (let i = 0; i < routes.length; i++) for (let j = i + 1; j < routes.length; j++) {
    if (routes[i].direct || routes[j].direct) continue;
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
  return line(`var(--${v.col})`, v.w) + (v.rail ? line('var(--bed)', v.w * .34) : '') + (v.plug ? `<circle cx="4" r="${n1(3 + v.w * .7)}" fill="var(--${v.col})"/>` : '') + head(v, v.tick ? end - 7 : end, 0, 0);
}

// ---- the words that travel with a line: what it is, and under it the facts ----
// What a line says besides its verb. On a line that goes back, the share is how often that happens.
function facts(l) {
  const back = l.type === 'rework', odds = back ? l.a.p ?? l.a.rework : l.a.p, unknown = odds && share(odds) == null;
  return {
    p: odds && !back ? (unknown ? 'share unknown' : show(odds)) : '', again: !back ? '' : [unknown ? 'how often is unknown' : odds && !String(l.label).includes(odds) && `${show(odds)} redone`, l.a.max && `at most ${show(l.a.max)} times`].filter(Boolean).join(', '),
    work: effort(l.a).replace(' work', ''), cost: price(l.a), wait: l.a.wait ? `waits ${show(l.a.wait)}` : '',
  };
}
function linkText(l, z = 1, { st, what } = {}) {
  const big = 12.4, small = 11.8, col = st === 'removed' ? 'var(--removed)' : st === 'added' ? 'var(--added)' : LINE[look(l.type)].col, name = col.startsWith('var') ? col : ['ask', 'data'].includes(col) ? `var(--${col})` : 'var(--ink)';
  const fold = (t, size, w) => wrap(t, size * z, z > 1 ? Math.max(88, ...String(t).split(' ').map(q => Math.min(126, width(q, size * z, w) + 1))) : 108, w);
  const line = (t, size, w, c, strike) => (t ? fold(t, size, w).map(s => ({ t: s, size: size * z, w, c, strike, h: 14.6 * z, width: width(s, size * z, w) })) : []), tag = (t, icon, more) => (t ? [{ pill: t, icon, more, h: 22 * z, width: pillW(t, z, icon) }] : []);
  const block = t => ({ t, w: Math.max(0, ...t.map(q => q.width + (q.mark ? 17 : 0))), h: t.reduce((s, q) => s + q.h, 0) });
  const { p, again, work, cost, wait } = facts(l), rv = Object.hasOwn(REVIEW, l.a.review || '') && REVIEW[l.a.review], gone = st === 'removed', dim = gone ? 'var(--removed)' : 'var(--mute)';
  const verb = line([l.label, l.a.channel && `by ${l.a.channel}`].filter(Boolean).join(', '), big, 700, name, gone);
  if (verb.length && st === 'added') verb[0].mark = st;
  return { head: block(verb), meta: block([...line(p, big, 700, gone ? dim : 'var(--ink)'), ...line(again, small, 700, dim), ...line(work, small, 500, dim), ...line(cost, small, 500, dim), ...(gone ? line(wait, small, 500, dim) : tag(wait, 'clock')), ...tag(rv && !gone && rv[0], rv && rv[1], l.a.review === 'human' ? { fill: 'var(--ink)', ink: 'var(--card)', line: 'var(--ink)' } : {}), ...line(what, small, 700, `var(--${st || 'changed'})`)]) };
}
// draws a block of such words; at: [x, y of its top, anchor]
function put(k, b, at, z = 1) {
  if (!at) return ''; let y = at[1], s = '';
  for (const q of b.t) {
    const w = q.width + (q.mark ? 17 : 0), l = at[2] === 'middle' ? at[0] - w / 2 : at[2] === 'end' ? at[0] - w : at[0];
    if (q.pill) s += pill(l + q.width / 2, y + 2 * z, q.pill, { icon: q.icon, z, ...(q.icon === 'clock' ? { line: 'var(--wait)', over: hatch(k) } : {}), ...q.more });
    else s += (q.mark ? badge(l + 6.5, y + 7.4 * z, q.mark, 6.5) : '') + text(q.mark ? l + 17 : at[0], y + 11.5 * z, q.t, n1(q.size), { w: q.w, c: q.c, a: q.mark || at[2] === 'start' ? '' : at[2], strike: q.strike });
    y += q.h;
  }
  return s;
}
module.exports = { LINE, look, dress, track, trunks, gaps, sample, facts, linkText, put };
