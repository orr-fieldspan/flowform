// Makes room until every word stands free. A picture is tried before it is drawn, because only the finished roads show what lies on
// something else: there the words are broken into shorter lines or their road gets longer, whichever helps, until nothing is in the
// way of anything or nothing helps any more. Everybody keeps their place in the order.
const { byId } = require('./parse.js');

// by how much a road gets longer each time, in as many rounds; and when it is enough: so many roads in all rounds taken together, or so
// many cells looked at in the search for them. Nothing here reads a clock, so that a picture is the same on every computer
const MORE = [24, 24, 48], ROADS = 90, CELLS = 1e6;

// build({ brief, longer }) -> places, { W, H, … }, brief: { key: true }, roads with short lines, longer: [{ from, to, key, last, x, y }],
// roads with so much more room; look(places) -> { bad, work }, bad: what lies on something there, [{ from, to, key, keys, last, long }],
// last: right before the next step, long: can its words be broken into shorter lines, or null when it has seen something that changes
// the places; work: how many cells it looked at; ways: in which directions a road may get longer, x and y; size: how many roads there are
function roomy({ build, look, ways, size }) {
  let spent = 0; const any = o => Object.keys(o).length > 0;
  const once = way => { const L = build({ brief: way.brief, longer: Object.values(way.longer) }), { bad, work } = look(L); spent += work; return { ...way, L, bad }; }, attempt = way => { const seen = once(way); return seen.bad ? seen : once(way); };
  let now = attempt({ brief: byId(), longer: byId() }), best = now;
  for (const by of MORE.slice(0, Math.max(1, Math.floor(ROADS / size)))) {
    if (!now.bad.length || spent > CELLS) break;
    const { bad, brief, longer } = now, long = bad.filter(t => t.long).flatMap(t => t.keys), id = t => `${t.key} ${t.last}`;
    const more = way => ({ brief, longer: { ...longer, ...byId(bad.map(t => ({ ...t, id: id(t) })), t => { const was = longer[t.id] || { x: 0, y: 0 }; return { ...t, x: was.x, y: was.y, [way]: was[way] + by }; }) } });
    const tries = [...ways.map(more), ...(long.some(k => !brief[k]) ? [{ longer, brief: { ...brief, ...byId(long.map(id => ({ id })), () => true) } }] : [])].map(attempt);
    now = tries.reduce((a, b) => ((b.bad.length - a.bad.length || b.L.W * b.L.H - a.L.W * a.L.H) < 0 ? b : a)); if (now.bad.length < best.bad.length) best = now;
  }
  // with more room the words may well stand in longer lines again
  if (any(best.brief) && any(best.longer) && spent <= CELLS) { const wide = attempt({ brief: byId(), longer: best.longer }); if (wide.bad.length <= best.bad.length) best = wide; }
  return best.L;
}
module.exports = { roomy };
