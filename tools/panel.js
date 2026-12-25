// The same actors on a phone. A card is as wide as the screen: the road comes in at its top and leaves it at the bottom, whoever does
// the step stands on the road, and the words stand beside them. Under the words the card tells one by one what is used here and what
// is sent back, each with a small picture of it. So the only lines between cards are those that the work itself takes.
const { FREE, SIGN, PILE, FEET, LIP, actor, being, reach, together, glow, words, slab, plank, bead, beadW, badge, placeTag, pick } = require('./nodes.js'), { AGENTS: AI, linkKey, byId } = require('./parse.js');
const { dress, look, linkText, put, LINE } = require('./lines.js'), { finish } = require('./route.js'), { drawn } = require('./layout.js'), { each } = require('./path.js'), { pile, setsOff, FLAT } = require('./pieces.js'), { n1 } = require('./solid.js'), { glyph } = require('./icons.js');

const TOP = 64, SAY = 62, PAD = 16; // how far a card reaches above the middle of the figure's road, where its words begin, and the room at its right edge
const SMALL = 46, COL = 116; // how high the small pictures are, and where the words beside them begin
const DOES = { reads: ['reads', 'read by'], writes: ['writes to', 'written by'], calls: ['uses', 'used by'], asks: ['asks', 'asked by'], checks: ['checks', 'checked by'], money: ['pays', 'paid by'], runs: ['runs', 'run by'], assigns: ['assigns', 'assigned by'], escalate: ['escalates to', 'steps in for'], event: ['starts', 'started by'] };

// Who has a place on the road, seats; who gets a card after the last one, more, because nobody on the way has to do with them; and what
// is told on whose card, tells: { id: [{ l, key, o, back, by }] }. o: the one at the other end; by: that one does it
function hosts(g, ctx) {
  const { way, at, by, heads } = ctx, all = drawn(g), here = new Set(all.map(n => n.id)), on = new Set([...way.segments, ...way.gone].flatMap(s => [s.from, s.to])), seat = id => on.has(id) || !!at[id] || ['step', ...FREE].includes(by[id].kind) || !!heads[id];
  const mine = new Set([...[...way.roads, ...way.gone].flatMap(s => s.keys), ...way.told.map(linkKey), ...way.swapped]), links = g.links.filter(l => here.has(l.from) && here.has(l.to) && l.from !== l.to && !mine.has(linkKey(l))), alone = id => !links.some(l => l.from === id || l.to === id);
  const more = all.map(n => n.id).filter(id => !seat(id) && (alone(id) || links.some(l => l.from === id && !seat(l.to)))), tells = byId([...here].map(id => ({ id })), () => []), rank = q => (q.back ? 3 : { reads: 0, writes: 2 }[q.l.type] ?? 1);
  for (const l of links) { const does = seat(l.from) || more.includes(l.from), id = does ? l.from : l.to; tells[id].push({ l, key: linkKey(l), o: by[does ? l.to : l.from], back: l.type === 'rework', by: !does }); }
  for (const id in tells) tells[id].sort((a, b) => rank(a) - rank(b));
  return { seats: all.map(n => n.id).filter(id => seat(id) && !heads[id]), more, tells };
}

// One of the things that a card tells: { h, mid, draw(k, y), … }, with its top at y. room: for its words
function telling(q, n, ctx, room) {
  const { l, key, o } = q, back = q.back || q.on, { status: S, z, opt, at, seen } = ctx, st = S['l:' + key] || S['n:' + o.id], gone = st === 'removed', calm = opt.status && !st && !S['w:' + key] && !S['r:' + key], { p, stand, tint } = being(o, ctx), no = at[o.id], ask = n.kind === 'gate';
  const own = no || FREE.includes(o.kind) || !!ctx.heads[o.id] || (ctx.wide[o.id] && !ctx.tells[o.id].includes(q)), again = own || seen.has(o.id); seen.add(o.id);
  const v = dress(l.type, st || (opt.status && 'same')), ink = `var(--${v.col})`;
  const says = ask && back ? '' : [l.label, l.a.channel && `by ${l.a.channel}`].filter(Boolean).join(', ');
  const w = words(o, { ...ctx, crew: byId() }, { room, big: 12.6, side: 'start', again, state: S['l:' + key] || (ask && S['w:' + key] ? 'changed' : ''), what: says && [says, gone ? { c: 'var(--removed)', strike: true } : {}], verb: [q.back ? 'back to' : q.on ? 'on to' : (DOES[l.type] || ['hands to', 'gets it from'])[q.by ? 1 : 0], ink] });
  // what leaves a question here is one of its answers, and that comes first
  const t = linkText(says ? { ...l, label: '', a: { ...l.a, channel: '' } } : l, z, { st, what: S['w:' + key], old: S['p:' + key], risk: S['r:' + key], said: ctx.said[key], calm, room, ...(ask && back ? { way: {} } : { low: true }) }), first = ask && back ? t.head.h : 0, high = w.h + t.head.h + t.meta.h, tall = Math.max(high, SMALL), mid = Math.min(tall / 2, SMALL / 2 + 4), top = high < SMALL ? mid - high / 2 : 0;
  // the picture: the number of a step that has a card of its own, else the thing itself
  const copies = AI.includes(p.kind) ? together(o.a) : 1, [pw, ph, pd] = FREE.includes(p.kind) ? [35, 60, 12] : reach(p, copies), s = Math.min((SMALL + 2) / (ph + pd), 46 / (2 * pw)), x = SAY + 23, wide = no ? 16 * z : pw * s;
  const art = k => (no ? bead(x, 0, no, tint, z * 1.1) : stand(p.kind, { ...p.a, copies, ...(p.kind === 'trigger' ? { sign: setsOff(p) } : {}) }, x, (ph - pd) / 2 * s, s)(k)) + (st ? badge(x - wide - 1, -15, st, 8) : '');
  const [a, b] = [[x - wide - 5, mid], [14, mid]], from = l.type === 'reads' ? !q.by : q.by;
  return { q, key, h: tall, mid, v, again: again || own, id: own ? null : o.id, line: back ? null : from ? [a, b] : [b, a], glyph: [x - wide, mid - SMALL / 2, x + wide, mid + SMALL / 2], text: [COL, top, COL + Math.max(w.w, t.head.w, t.meta.w), top + high], cut: w.cut,
    art: (k, y) => `<g transform="translate(0,${n1(y + mid)})">${art(k)}</g>`,
    say: (k, y) => w.draw(k, COL, y + top + first) + put(k, t.head, [COL, y + top + (first ? 0 : w.h), 'start'], z) + put(k, t.meta, [COL, y + top + w.h + t.head.h, 'start'], z) };
}

// The conductor of a stage, and below its words what it does with others. The road may begin at its feet
function captain(n, ctx) {
  const a = actor(n, ctx), room = ctx.span[n.id] - COL - PAD, rows = []; let y = a.b + 6;
  for (const q of ctx.tells[n.id]) { const t = telling(q, n, ctx, room); t.y = y; y += t.h + 12; rows.push(t); }
  return { ...a, b: rows.length ? y - 6 : a.b, cut: [...a.cut, ...rows.flatMap(t => t.cut)], rows, hit: [...a.hit, ...rows.map(t => [t.glyph[0] - 4, t.y, t.text[2] + 3, t.y + t.h])], ports: [...a.ports, { as: 'down', x: 0, y: a.b, dx: 0, dy: 1, tuck: 8, deep: a.b }] };
}
// Geometry and drawing as in actor(), which has everybody who stands beside a question. ctx.wide: { id: { l, r, low, branch, on } }, how far a card may reach from the road to either side,
// low: the middle of an end that stands beside a question, branch: whether a way leaves at the right, on: the ways out at the left,
// and those that are gone
function panel(n, ctx) {
  if (!ctx.wide[n.id]) return ctx.heads[n.id] ? captain(n, ctx) : actor(n, ctx);
  const { l: left, r: right, low: under = right, branch } = ctx.wide[n.id], { p, st, gone, stand, tint } = being(n, ctx), { z } = ctx, no = ctx.at[n.id], drill = !!ctx.known[n.id].drill, free = FREE.includes(n.kind), lead = !!ctx.heads[n.id];
  const copies = AI.includes(p.kind) ? together(n.a) : 1, sign = free && (pick(SIGN, n.kind === 'end' ? n.a.status || 'done' : n.kind) || SIGN.done), [pw, ph, pd, s1] = free ? [sign[1], sign[2] + sign[0], sign[3] - sign[0], 1] : reach(p, copies), s0 = Math.min(s1, 48 / pw), wide = pw * s0, foot = free ? sign[0] : FEET - pd * s0, rise = foot - ph * s0, low = foot + pd * s0;
  const say = free ? wide + 14 : SAY, w = words(n, ctx, { room: (under < right ? under - 40 : right) - say - PAD - (drill ? 20 : 0), side: 'start', big: 16, lead });
  // the words begin at the top of a card, or stand in its middle when they are few. Those of a question stand over the way out at its right
  const least = TOP + FEET + 14, ty = free ? (branch ? Math.min(-17 - w.h, (rise + low - w.h) / 2) : (rise + low - w.h) / 2) : w.h + 26 < least ? (least - w.h) / 2 - TOP : 13 - TOP;
  let y = Math.max(free ? (branch ? 18 : low + 2) : FEET + 8, ty + w.h + 12); // what leaves the card at its left does so on a line of the lattice, so that its road is straight
  const goes = (ctx.wide[n.id].on || []).map(key => [...ctx.way.roads, ...ctx.way.gone].find(s => s.key === key)).filter(Boolean).flatMap(each).map(s => ({ l: n.kind === 'gate' && s.first ? s.first : s.l, key: ctx.way.gone.some(o => each(o).includes(s)) ? s.keys.find(k => ctx.status['l:' + k] === 'removed') || s.key : s.key, o: ctx.by[s.to], on: true, lost: !ctx.way.roads.some(o => each(o).includes(s)) })), rows = [...ctx.tells[n.id], ...goes].map(q => { const t = telling(q, n, ctx, (branch && under < right ? under - 84 : right) - COL - PAD); t.y = q.back || q.on ? Math.ceil((y + t.mid) / 12) * 12 - t.mid : y; y = t.y + t.h + 12; return t; });
  const b = rows.length ? y - (free ? 8 : 0) : free ? Math.max(low, ty + w.h) : Math.max(FEET + 14, ty + w.h + 13), base = free ? b : b + LIP + (drill ? 6 : 0), tall = free ? rise : Math.min(rise, -TOP), last = rows.at(-1);
  const backs = rows.filter(t => (t.q.back || t.q.on) && !t.q.lost), back = backs.length ? Math.floor((b - 6) / 12) * 12 : 0, sheets = n.kind === 'end' && ctx.sheets ? ctx.sheets(n) : 0, a = n.kind === 'trigger' ? { ...n.a, sign: setsOff(n) } : free ? { ...n.a, quiet: !!ctx.quiet && ctx.quiet(n.id) } : { ...p.a, copies };
  const ports = free ? [{ as: 'top', x: 0, y: rise - 1, dx: 0, dy: -1, deep: 1 - rise, ...(n.kind === 'gate' ? { short: 4 } : {}) }, { as: 'down', x: 0, y: low, dx: 0, dy: 1, tuck: 8, deep: low }, { as: 'right', x: wide - 1, y: 0, dx: 1, dy: 0, tuck: 14, deep: wide - 1, short: 6 }, { as: 'left', x: 1 - wide, y: 0, dx: -1, dy: 0, tuck: 14, deep: wide - 1, short: 6 }, ...backs.slice(1).map(t => ({ as: t.key, x: -13, y: Math.round(t.y + t.mid), dx: -1, dy: 0, deep: 13 }))]
    : [{ as: 'top', x: 0, y: tall - 3, dx: 0, dy: -1, tuck: -TOP + 10 - tall, deep: -TOP + 24 - tall }, { as: 'down', x: 0, y: base, dx: 0, dy: 1, tuck: 14, deep: 30 }, { as: 'left', x: -left, y: back, dx: -1, dy: 0, deep: 24 }, ...backs.map(t => ({ as: t.key, x: -left, y: Math.round(t.y + t.mid), dx: -1, dy: 0, deep: 24 }))];
  const body = stand(p.kind, a, 0, foot, s0), text = [say, ty, say + w.w, ty + w.h], hit = free ? [[-wide, rise, wide, low], [...text.map((v, i) => v + (i < 2 ? -3 : 3)), 1], ...rows.map(t => [t.glyph[0] - 4, t.y, t.text[2] + 3, t.y + t.h])] : [[-left, -TOP, right, base], ...(tall < -TOP ? [[-wide, tall, wide, -TOP]] : [])]; if (sheets) hit[0][0] = -PILE[0] - 12;
  return { wide: true, cut: [...w.cut, ...rows.flatMap(t => t.cut)], l: left, r: right, t: Math.max(-tall, -ty, no ? TOP + 8 * z : 0), b: base, edge: free ? Math.max(-rise, -ty) : TOP, desk: free ? null : [-Math.max(50, wide + 12), 12], mid: free ? [0, 0] : [0, n1((rise + FEET) / 2)], hit, ports, centre: [0, 0], half: wide, piece: [-wide, rise, wide, low], text, card: free ? null : [-left, -TOP, right, b + LIP], st, tint, rows,
    corner: [right - 17, -TOP + 16], top: sheets ? [-PILE[0], PILE[1] - sheets * FLAT] : null,
    tile(k, beat, strip = '') {
      if (free) return '';
      const x = -left, wd = left + right, h = TOP + b, green = st === 'added' ? 'var(--added)' : '';
      if (gone) return plank(x + .5, -TOP + .5, wd - 1, h - 1, 15.5, 'fill="var(--card)" fill-opacity=".45" stroke="var(--removed)" stroke-width="1.2" stroke-dasharray="6 5"');
      return (drill ? slab(k, x + 7, -TOP + 14, wd - 14, h - 8, { lip: 6, shade: .16 }) : '') + slab(k, x, -TOP, wd, h, { side: green, line: green, wide: green ? 1.8 : 0 }) + strip + (beat ? glow(beat, plank(x - 2, -TOP - 2, wd + 4, h + LIP + 3, 18, `fill="${tint}" fill-opacity=".07" stroke="${tint}" stroke-width="2"`)) : '');
    },
    draw: k => (sheets ? `<g transform="translate(${-PILE[0]},${PILE[1]})">${pile(k, sheets, n.a.status)}</g>` : '') + body(k) + w.draw(k, say, ty) + (no ? bead(9 - left, -TOP + 8, no, tint, z) : '') };
}
module.exports = { hosts, panel, DOES };
