// Where pieces stand on a phone: one under the other, like the outline of a story. The road runs down near the left edge, and right
// through the card of whoever does something, which is as wide as the screen. Where ways part, the side stories come first, a little
// to the right, and then what goes on; an end right behind a question stands beside it. Nothing else has a place of its own: every
// card says itself what is used there and what is sent back (see panel() in nodes.js).
const { byId } = require('./parse.js');

const U = 12, LANE = 120, TRACK = 36, up = v => Math.ceil(v / U - 1e-6) * U; // LANE: how far a side story stands to the right; TRACK: room for one more road beside the cards
const CARD = 76, ROOM = [190, 240], SIDE = 84, BESIDE = 64, AHEAD = 108, TURN = 72; // how far a card reaches to the left of the road, and how much room a sign and a card need at least to the right; half the room of an end beside its question; what the work and the sign of a side story take of the room between two roads; how far to the right of the road a conductor stands, and how much room a way that turns off below it needs

// The order in which the story is told, as rows [{ id, lane, aside: [ids] }] from top to bottom, and the ways that go back up.
// ids: everybody on the way, ways: [{ from, to, flow }]; first: where the main way begins; ends(id), sign(id): is it an end, is it a
// sign without a card; aim(id): is it an end that the whole thing is for; backs: the ways on which work is sent back
function telling(ids, ways, { first, ends, sign, aim, backs = [] }) {
  const lists = () => byId(['', ...ids].map(id => ({ id })), () => []), out = lists(), into = lists(), kids = lists(), up = new Set(), dom = byId(), deep = { '': 0 };
  for (const w of ways) { out[w.from].push(w); into[w.to].push(w); }
  const begin = [first, ...ids.filter(id => !into[id].length), ...ids].filter((id, i, all) => id && all.indexOf(id) === i);
  // once down every way: one that leads to somebody who is still being told goes back up
  let seen = byId(); const find = id => { seen[id] = 1; for (const w of out[id]) { if (seen[w.to] === 1) up.add(w); else if (!seen[w.to]) find(w.to); } seen[id] = 2; }; for (const id of begin) if (!seen[id]) find(id);
  // everybody after all who lead there, and otherwise in the order of the file
  const order = [], next = id => { seen[id] = 1; for (const w of out[id].slice().reverse()) if (!up.has(w) && !seen[w.to]) next(w.to); order.unshift(id); }; seen = byId(); for (const id of begin.filter(id => !into[id].some(w => !up.has(w))).reverse()) if (!seen[id]) next(id);
  // whom everybody has to come by: the last one that all ways to them have in common
  for (const id of order) { const from = into[id].filter(w => !up.has(w)).map(w => w.from); let d = from.length ? from[0] : ''; for (let e of from.slice(1)) while (d !== e) { if (deep[d] >= deep[e]) d = dom[d]; else e = dom[e]; } dom[id] = d; deep[id] = deep[d] + 1; kids[d].push(id); }

  const lanes = rows => Math.max(...rows.map(r => r.lane)), shift = rows => rows.map(r => ({ ...r, lane: r.lane + 1 })), most = (list, f) => list.reduce((a, b) => (f(b) >= f(a) ? b : a)), flow = (list, id) => list.reduce((s, w) => s + (id == null || w.from === id ? w.flow : 0), 0);
  // does anything go back from here to somebody who came before? That road runs at the left, so nothing else should stand in its way
  const within = k => { const all = [k]; for (const id of all) all.push(...kids[id]); return all; }, returns = k => { const all = within(k); return [...backs, ...up].some(w => all.includes(w.from) && !all.includes(w.to)); };
  // ways that lead to the same place, and what follows from there. When nothing leads there directly, the way of most of the work keeps
  // to the lane; at the very beginning it comes first
  const join = (id, part) => {
    if (part.length === 1) return tell(part[0]);
    const end = part.at(-1), sides = part.slice(0, -1), axis = !id ? sides[0] : out[id].some(w => w.to === end) ? null : most(sides, k => flow(into[k]) + (returns(k) ? 9 : 0)); return [...sides.flatMap(k => (k === axis ? tell(k) : shift(tell(k)))), ...tell(end)];
  };
  const tell = id => {
    const beside = id && sign(id) ? kids[id].filter(k => ends(k) && into[k].every(w => w.from === id)) : [], rest = kids[id].filter(k => !beside.includes(k)); if (!rest.length && beside.length) { const last = most(beside, k => aim(k) * 9 + flow(into[k])); beside.splice(beside.indexOf(last), 1); rest.push(last); }
    // stories that never meet again. Of those, the one that most of the work takes goes on in this lane, unless the others would then
    // stand too far to the right
    const group = byId(rest.map(k => ({ id: k })), q => [q.id]); for (const k of rest) for (const w of into[k]) { let x = w.from; if (up.has(w) || x === id) continue; while (dom[x] !== id) x = dom[x]; if (group[x] !== group[k]) { const all = rest.filter(q => group[x].includes(q) || group[k].includes(q)); for (const q of all) group[q] = all; } }
    const told = [...new Set(rest.map(k => group[k]))].map(part => ({ rows: join(id, part), flow: flow(part.flatMap(k => into[k]), id) })); if (!id) return told.flatMap(t => t.rows);
    const far = t => Math.max(lanes(t.rows), 1 + Math.max(-1, ...told.filter(o => o !== t).map(o => lanes(o.rows)))), low = Math.min(...told.map(far)), last = told.length ? most(told.filter(t => far(t) === low), t => t.flow) : null;
    // One that runs into a way further to the left would cross the road to the last one, unless that one goes round it
    const here = within(id), leads = t => ways.some(w => !up.has(w) && t.rows.some(r => r.id === w.from || r.aside.includes(w.from)) && !here.includes(w.to));
    return [{ id, lane: 0, aside: beside }, ...told.filter(t => t !== last).flatMap(t => (leads(t) ? t.rows : shift(t.rows))), ...(last ? last.rows : [])];
  };
  return { rows: tell(''), up };
}

// how many of these stretches [from, to] run side by side somewhere
const deep = list => Math.max(0, ...list.map(([a]) => list.filter(([p, q]) => p <= a && q >= a).length));

// Where everybody stands: { P: { id: [x, y] }, S: how much room they take there, plates: { id: [y0, y1] }, margin: where the cards begin,
// W, H, line: over the cards that stand beside the way, views }. A view says how the roads run there, in each version that is drawn on
// these places: { wide: { id: { l, r, low, branch, on } }, what panel() has to know, ends: { key of a way: [the side it leaves at, the
// side it comes in at] }, inner: { key: true }, ways back that stay beside their story, around: { key: true }, those that run at the
// very left, across(from, to): how much room words have at the right of a road with a story beside it, or 0; round(from, to): does a
// road run past cards, once: { key: [keys] }, where several get the same: it stands once, on the part that their roads share, with the
// keys of all of them under the first and none under the others, shut: [[key, x0, y0, x1, y1]], where a road may not turn yet, because
// the work still stands on it }.
// ids: everybody on the way; ways: [{ from, to, flow, key, s, word, look }], with the stretch of the road that it is, or none where something
// is gone, how much room the longest word on it needs, and what stands on it, as a text that is the same for the same;
// backs: the ways on which work is sent back; lost: a way that is gone, whose card tells that; versions: [{ ways, backs, has(id) }], others that are drawn on the same places, with their
// own ways and whom they have; more: cards beside the way, which come last; card(id), asks(id): does it have a card, is it a question; size(id, wides) -> how far
// its drawing reaches, given what each view knows about everybody, { l, r, t, b, edge }, edge: how far up its wide part does; room(s, across):
// how much of a road that runs down what stands on it needs, { h, first, last }, first: up to where the ways part, last: what stands
// before the next step, across: how wide its words may be; plates: [{ id, on: [ids], stage, head, road, top, bottom, over }], the
// sheets of stages and of opened maps, the outer ones first, with the room they need above and below, and over: above the rim itself; head(room) -> the size of
// whoever conducts a stage, room: how far the stage goes on to the right of them, which is their span in what comes back; road: the
// stretch that begins at them, so they stand on the road and not beside it; longer: [{ from, to, last, y }], roads that need more room
// than that, because a first try has shown that what stands on them does not find its place, last: right before the next step
function outline({ ids, ways, backs = [], versions = [], more = [], first, ends, card, asks, aim, size, room, plates = [], edge = 20, width = 540, longer = [] }) {
  const { rows, up: rising } = telling(ids, ways, { first, ends, aim, backs, sign: id => !card(id) }); for (const id of more) rows.push({ id, lane: 0, aside: [], more: true });
  // further to the right there is no room for an end beside a question that has more to tell
  for (const r of rows.slice()) if (r.lane && r.aside.length && (backs.some(w => w.from === r.id) || ways.some(w => w.from === r.id && (rows.find(q => q.id === w.to) || r).lane < r.lane))) rows.splice(rows.indexOf(r) + 1, 0, ...r.aside.splice(0).map(id => ({ id, lane: r.lane + 1, aside: [] })));
  // What stands on one sheet stays together. Whoever has a place in the story keeps it on a stage, which reaches from the first of them
  // to the last, and those whom no road leads to follow behind them
  const tied = id => [ways, ...versions.map(v => v.ways)].some(all => all.some(w => w.from === id || w.to === id));
  for (const { on, stage } of plates) { const here = r => on.includes(r.id), keep = stage ? rows.filter(r => here(r) && tied(r.id)) : [], mine = rows.filter(r => here(r) && !keep.includes(r)); if (!mine.length) continue; const at = keep.length ? rows.indexOf(keep.at(-1)) + 1 : rows.findIndex(here), rest = rows.slice(at).filter(r => !mine.includes(r)), first = rows.slice(0, at).filter(r => !mine.includes(r)); rows.splice(0, rows.length, ...first, ...mine, ...rest); }
  const row = byId(), lane = byId(), beside = byId(), later = byId(); rows.forEach((r, i) => { row[r.id] = i; lane[r.id] = r.lane; for (const e of r.aside) { row[e] = i; beside[e] = true; } });
  // ---- how the roads of a version run: on the left what goes back up, and on the right what neither finds its lane free nor may use the
  // one next to it, because others come in there ----
  const low = w => Math.min(lane[w.from], lane[w.to]), view = ({ ways: all, backs, has = () => true, rises }) => {
    const placed = w => row[w.from] != null && row[w.to] != null, ways = all.filter(w => !w.lost), lost = all.filter(w => w.lost && placed(w)), up = new Set(ways.filter(rises || (w => placed(w) && !beside[w.to] && row[w.to] <= row[w.from]))), down = ways.filter(w => placed(w) && !up.has(w) && !beside[w.to]), back = [...backs, ...up].filter(placed);
    const between = (w, f) => rows.some((r, k) => k > row[w.from] && k < row[w.to] && has(r.id) && f(r)), past = w => between(w, r => r.lane <= low(w)), round = w => past(w) || (lane[w.to] > lane[w.from] && between(w, r => down.some(o => o.from === r.id && row[o.to] > row[w.to] && lane[o.to] <= lane[w.from])));
    // A way out to the left of a story leaves at that side, when another one goes on below: the card tells it, like what is sent back
    const aside = w => !card(w.from) && !up.has(w) && (beside[w.to] || (asks(w.from) && (lane[w.to] > lane[w.from] || round(w)))), away = w => lane[w.to] < lane[w.from] && down.some(o => o !== w && o.from === w.from && (lane[o.to] >= lane[w.from] || row[o.to] < row[w.to]));
    const tells = byId(rows, r => backs.some(b => b.from === r.id) || down.some(w => w.from === r.id && away(w)));
    // On its right a question has one way out at most: to an end there, or else to the story that comes next or round all of them. The
    // others leave the road that goes on, right where they are needed
    const exit = w => { const { aside: all, id } = rows[row[w.from]]; return away(w) ? 'left' : !aside(w) || later[w.to] || (!beside[w.to] && (all.some(has) || tells[id] || !(round(w) || !between(w, () => true)))) ? 'down' : 'right'; };
    // What goes to several begins as one road. When all of them get the same, it stands there once, before the first one turns off
    const once = byId(); for (const { id } of rows) {
      const all = down.filter(w => w.from === id && w.s && !away(w) && exit(w) === 'down').sort((p, q) => row[p.to] - row[q.to]);
      if (!asks(id) && all.length > 1 && all.every(w => w.look && w.look === all[0].look)) all.forEach((w, i) => { once[w.key] = i ? [] : all.map(o => o.key); });
    }
    return { ways: ways.filter(placed), lost, has, up, down, back, between, past, round, aside, away, tells, exit, once };
  };
  const views = [{ ways, backs, rises: w => rising.has(w) }, ...versions].map(view), [now] = views, most = f => Math.max(0, ...views.map(f));
  const tracks = list => { const n = deep(list.map(w => [row[w.from], row[w.to]].sort((p, q) => p - q))); return n ? TRACK + 24 * (n - 1) : 0; };
  // the page is wider when another version has more of them, so that every card keeps its width
  const climb = v => tracks(v.back.filter(w => !low(w))), past = v => tracks(v.down.filter(v.round)), left = edge + most(climb), right = edge + most(past), step = [0];
  // a side story stands so far to the right that the words of a road beside it need not be broken
  const words = (v, q) => Math.max(0, ...v.down.filter(w => lane[w.from] === q - 1 && lane[w.to] === q - 1 && v.between(w, r => r.lane >= q)).map(w => w.word || 0));
  for (let q = 1; q <= Math.max(...rows.map(r => r.lane)); q++) step[q] = step[q - 1] + Math.max(LANE, Math.min(LANE + 48, up(BESIDE + most(v => words(v, q))))) + most(v => tracks(v.back.filter(w => low(w) === q)));
  const along = q => up(left + CARD) + step[q], X = id => along(lane[id] || 0), W = up(Math.max(width + most(climb) - climb(now) + most(past) - past(now), ...rows.map(r => X(r.id) + (r.aside.length ? 180 + SIDE : ROOM[+card(r.id)]) + right)));
  // An end beside a question stands below what the question tells, and below another end. The road to it leaves the one that goes on: later
  for (const r of rows) r.aside.forEach((e, k) => { later[e] = k > 0 || now.tells[r.id]; });
  const wides = views.map(v => byId(rows, r => ({ l: CARD, r: W - right - X(r.id), ...(r.aside.some(e => v.has(e) && !later[e]) ? { low: W - right - X(r.id) - SIDE } : {}), branch: v.ways.some(w => w.from === r.id && v.aside(w)), on: v.ways.filter(w => w.from === r.id && (v.down.includes(w) ? v.away(w) : v.up.has(w) && w.s && card(r.id))).concat(v.lost.filter(w => w.from === r.id)).map(w => w.key) })));
  const S = byId(rows.flatMap(r => [r.id, ...r.aside]).map(id => ({ id })), ({ id }) => (wides.some(w => w[id]) ? size(id, wides) : size(id)));
  const across = v => (from, to) => (lane[to] === lane[from] && v.between({ from, to }, r => r.lane > lane[from]) ? step[lane[from] + 1] - step[lane[from]] - BESIDE : 0);
  // Whoever conducts a stage stands right beside the road that comes by at its head, the last one when there are several. A way to the
  // first of its staff that turns off there does so below them
  const begins = p => rows.findIndex(r => p.on.includes(r.id)), led = byId(plates.filter(p => p.head && !p.road), p => { const i = begins(p), by = views.flatMap(v => v.down.filter(w => row[w.from] < i && row[w.to] >= i && !v.past(w)).map(low)); return by.length ? Math.max(...by) : Math.min(...rows.filter(r => p.on.includes(r.id)).map(r => r.lane)); });
  const turned = {}; for (const p of plates) if (led[p.id] != null && rows[begins(p)].lane > led[p.id]) turned[begins(p)] = p.id; // { row: the innermost stage that begins there }
  // ---- how long the road is below each row ----
  const gap = rows.map(() => 60), least = (i, h) => { if (i >= 0 && i < gap.length) gap[i] = Math.max(gap[i], h); };
  for (const v of views) for (const w of v.down) if (!v.away(w)) {
    const a = row[w.from], b = row[w.to], one = v.once[w.key], { h, first: begin, last } = one && !one.length ? { h: 0, first: 0 } : w.s ? room(w.s, across(v)(w.from, w.to)) : { h: 60, first: 0 }, turn = lane[w.from] === lane[w.to] || turned[b] ? 0 : lane[w.to] < lane[w.from] ? 40 : v.exit(w) === 'down' ? 84 : 0;
    if (lane[w.to] < lane[w.from] || b === a + 1 || (one && one.length)) least(a, h + turn); else { least(a, begin); least(b - 1, lane[w.to] > lane[w.from] ? h + turn : last || 0); }
  }
  // where a conductor stands, and how much of the road there is below
  const plus = [], place = (p, r) => (p.road ? X(r.id) : along(led[p.id]) + AHEAD), down = p => (p.road ? Math.max(24, room(p.road, 0).h + longer.reduce((v, q) => v + (q.from === p.id ? q.y : 0), 0)) : turned[begins(p)] === p.id ? TURN : 24);
  for (const { from, to, last, y } of longer) { if (row[from] == null) continue; const [a, b] = [row[from], row[to]].sort((p, q) => p - q), i = !beside[to] && b > a && (last || lane[to] > lane[from]) ? b - 1 : a; plus[i] = Math.max(plus[i] || 0, y); }
  plus.forEach((h, i) => { gap[i] += h; });
  // ---- from top to bottom ----
  const P = byId(), lies = byId(), span = byId(); let end = 0, foot = 0, line = null; // end: where the last row ends on the road, foot: and what stands beside it
  rows.forEach((r, i) => {
    const s = S[r.id], here = f => plates.filter(p => rows.indexOf(rows[f](q => p.on.includes(q.id))) === i).reverse(), opens = here('find').map(p => ({ ...p, size: p.head && p.head(span[p.id] = W - right - place(p, r)) })), top = p => p.top + (p.over || 0) + (p.size ? p.size.t + p.size.b + down(p) : 0), side = r.aside.length && !later[r.aside[0]] ? S[r.aside[0]].t : 0, above = opens.reduce((v, p) => v + top(p), 0), fresh = r.more && !(rows[i - 1] || r).more;
    let y = up(Math.max(end + (i ? gap[i - 1] : 28) + above + Math.max(s.t, side), foot + 20 + above + Math.max(s.edge ?? s.t, side)) + (fresh ? 64 : 0)), rim = y - Math.max(s.t, side); if (fresh) line = y - s.t - 34;
    P[r.id] = [X(r.id), y]; end = y + s.b; r.aside.forEach((e, k) => { if (later[e]) y = up(y + (k ? S[r.aside[k - 1]].b + 30 : s.b + 14) + S[e].t); P[e] = [W - right - SIDE, y]; if (later[e]) end = y + 8; }); foot = r.aside.length ? y + S[r.aside.at(-1)].b : 0;
    for (const p of opens) { rim -= top(p) - (p.over || 0); lies[p.id] = [rim]; if (p.size) { P[p.id] = [place(p, r), up(rim + p.size.t + 12)]; S[p.id] = p.size; } rim -= p.over || 0; }
    for (const p of here('findLast')) { end = Math.max(end, foot) + p.bottom; lies[p.id][1] = end; }
  });
  const keys = list => byId(list.map(w => ({ id: w.key })), () => true);
  return { P, S, span, plates: lies, margin: left, edge, W, H: Math.max(end, foot) + 30, line, views: views.map((v, i) => ({
    wide: wides[i], inner: keys(v.back.filter(w => low(w) > 0)), around: keys(v.back.filter(w => !low(w))), across: across(v), round: (from, to) => v.round({ from, to }),
    once: v.once, ends: byId(v.ways.map(w => ({ id: w.key, w })), ({ w }) => (v.up.has(w) ? ['left', 'left'] : [v.exit(w), beside[w.to] ? 'left' : 'top'])),
    shut: v.down.filter(w => w.s && lane[w.to] < lane[w.from] && !v.away(w)).map(w => [w.key, X(w.to), P[w.from][1], X(w.from) - U, P[w.from][1] + S[w.from].b + room(w.s, 0).h]) })) };
}
module.exports = { outline, telling };
