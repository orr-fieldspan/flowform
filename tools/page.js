// What stands around the picture: the title with the numbers people ask for first, the legend, one time row for each way
// through the map, and the whole map in words for people who hear it instead of seeing it.
const { linkKey, facts } = require('./parse.js'), { fmt, labour, money, pct, many, volume, people } = require('./time.js'), { n1 } = require('./solid.js');
const { C, piece, coin } = require('./pieces.js'), { LINE, look, sample } = require('./lines.js'), { text, width, wrap, esc } = require('./type.js');
const { face, plank, pill, pillW, hatch, badge, plus, show, pick, KIND, ENDNAME, STATUS } = require('./nodes.js');
const { rows: named } = require('./diff.js');
const EDGE = 32, mute = 'var(--mute)', narrow = W => W < 700; // a narrow page puts below each other what a wide one puts side by side
const good = R => R.paths.filter(p => !p.end || p.end.status === 'done');
const beside = p => p.work > p.total - p.wait + .5; // more work than fits on the clock, because some of it is done side by side

// ---- title on the left, numbers on the right. was: the run before the change, when there is one ----
function numbers(g, R, was) {
  const m = R.main, one = many(g.unit || 'run'), v = volume(g.volume, g.unit), out = [], pair = (f, a = was, b = R) => (a ? (f(a) === f(b) ? f(b) : `${f(a)} → ${f(b)}`) : f(b));
  const span = good(R).map(p => p.total), lo = fmt(Math.min(...span)), hi = fmt(Math.max(...span)), open = span.length > 1 && m.share == null && lo !== hi;
  if (m.total || (was && was.main.total)) out.push([open && !was ? `${lo} to ${hi}` : pair(x => fmt(x.main.total)), (R.paths.length > 1 && m.share != null ? `for ${pct(m.share, R.digits)} of ${one}` : 'from start to finish') + (R.guessed || (was && was.guessed) ? ', estimated' : '')]);
  if (!was && !open && R.average && Math.abs(R.average.total - m.total) > .5) out.push([fmt(R.average.total), 'on average, waiting included']);
  else if (!was && m.work && (m.wait || beside(m))) out.push([labour(m.work), beside(m) ? 'of work in all, some of it side by side' : 'of that is work']);
  const hours = x => { const t = people(x) * v.month / 60; return `${v.about ? '~' : ''}${t < 10 ? +t.toFixed(1) : Math.round(t)}h`; };
  if (v && people(R) != null && (!was || people(was) != null) && (people(R) || (was && people(was)))) out.push([pair(hours), "of your people's work a month"]);
  const cost = x => money(x.expected.cost); if (cost(R) || (was && cost(was))) out.push([pair(x => cost(x) || '0'), `cost of one ${g.unit || 'run'}`]);
  const lost = x => (x.finishes == null ? 0 : +(1 - x.finishes).toFixed(6));
  if (R.finishes != null && (lost(R) || (was && lost(was)))) out.push([pair(x => pct(lost(x), x.digits)), 'dropped, never finished', lost(R) ? 'lost' : 'added']);
  return out;
}
function header(g, R, W, was, diff) {
  const state = diff ? ['What changes', 'drill'] : { 'as-is': ['As it works today', 'system'], proposed: ['Proposed', 'drill'] }[g.state] || (g.state ? [g.state, 'system'] : null);
  const say = numbers(g, R, was).map(([v, l, c], i) => { const z = i ? 20 : 27; return { v, l, z, c: `var(--${c || 'ink'})`, w: Math.max(width(v, z, 800), width(l, 12, 500)) }; }), figure = (q, x, y) => text(x, y, q.v, q.z, { w: 800, c: q.c }) + text(x, y + 19, q.l, 12, { c: mute });
  let s = '', x = W - EDGE; const beside = !narrow(W) && W - 2 * EDGE - say.reduce((t, q) => t + q.w + 30, 0) > 260;
  if (beside) for (const q of say.slice().reverse()) { s += figure(q, x - q.w, 44); x -= q.w + 30; }
  const name = wrap(g.title || 'Process map', 24, x - EDGE - 8, 800, 2); let y = 42; for (const t of name) { s += text(EDGE, y, t, 24, { w: 800 }); y += 28; }
  y -= 28; let hx = EDGE;
  if (state || g.volume) y += 18;
  if (state) { const w = pillW(state[0]); s += pill(EDGE + w / 2, y - 6, state[0], { fill: `var(--${state[1]})`, ink: 'var(--card)', line: `var(--${state[1]})` }); hx += w + 10; }
  if (g.volume) { const v = wrap(g.volume, 13, Math.max(260, x - hx + 20), 500, 2); v.forEach((t, i) => { s += text(hx, y + 8 + i * 17, t, 13, { c: mute }); }); y += (v.length - 1) * 17; }
  if (!beside && say.length) { let x = EDGE; y += 50; for (const q of say) { if (x > EDGE && x + q.w > W - EDGE + 4) { x = EDGE; y += 50; } s += figure(q, x, y); x += q.w + 28; } y += 14; }
  return { svg: s, h: Math.max(84, y + 26) };
}

// ---- only what this map uses and does not already say in words ----
function legend(g, nodes, links, { status: S, crew, known }, W, k) {
  const items = [], used = links.map(q => q.v || LINE[look(q.l.type)]);
  for (const t of Object.keys(LINE)) if (links.some(q => look(q.l.type) === t && S['l:' + linkKey(q.l)] !== 'removed')) items.push([LINE[t].name, 51, sample({ ...LINE[t], w: Math.min(LINE[t].w, t === 'money' ? 5 : 3.4) })]);
  const w = used.filter(v => v.flow && !v.gone).map(v => v.w); if (w.length > 1 && Math.max(...w) - Math.min(...w) > .6) items.push([`the thicker the line, the more ${many(g.unit || 'run')}`, 45, `<path d="M0,-3.6L36,-.9V.9L0,3.6Z" fill="var(--flow2)"/>`]);
  // one product can do several jobs, and one model can stand behind several agents: that is said here, because on the map each has a tile
  const here = nodes.filter(n => crew[n.id] && S['n:' + n.id] !== 'removed'), team = {};
  for (const n of here) { const c = crew[n.id]; for (const [as, q] of [['runs', c.host === c.model ? null : c.host], ['model', c.model]]) if (q) (team[as + (q.id || q.name)] ??= { as, q, jobs: new Set() }).jobs.add(`${n.a.by || n.id} ${c.hat ? c.hat.job : ''}`); }
  const one = here.find(n => crew[n.id].hat); if (one) items.push(["an agent's hat shows its job", 27, `<g transform="translate(10,11) scale(.29)">${piece(k, 'agent', { hat: crew[one.id].hat })}</g>`]);
  for (const { as, q, jobs } of Object.values(team)) if (jobs.size > 1) items.push([as === 'runs' ? `${q.name} does ${jobs.size} jobs` : `${q.name} is the model of ${jobs.size} agents`, 27, coin(k, q.mark, 10, 0, 9.5), `class="ff-team" data-${as === 'runs' ? 'runtime' : 'model'}="${esc(q.id || q.name)}"`]);
  if (nodes.some(n => known[n.id].drill)) items.push(['has a map inside', 27, `<g transform="translate(10,0) scale(.86)">${plus(0, 0)}</g>`]);
  for (const s of ['added', 'changed', 'removed']) if (Object.entries(S).some(([key, v]) => v === s && /^[nl]:/.test(key))) items.push([STATUS[s][0].toLowerCase(), 27, badge(10, 0, s, 9)]);
  let x = EDGE, y = 20, svg = '';
  for (const [t, w, d, more = ''] of items) { const full = w + width(t, 12.2, 500); if (x > EDGE && x + full > W - EDGE + 4) { x = EDGE; y += 30; } svg += `<g ${more} transform="translate(${n1(x)},${y})">${d}${text(w, 4.3, t, 12.2, { c: mute })}</g>`; x += full + 28; }
  return { svg, h: items.length ? y + 24 : 0 };
}

// ---- time ----
// One row per way the run can go, the most common first: a bar drawn to one scale for the whole picture, and under it the steps
// in order. When there are many ways, one row per ending, with the less common ways to it folded in. With a run from before the
// change, every row has two bars, before and after.
// The ways a run can go, each by itself or (fold) one per ending: { key: { p: the most common one, more: the others, share, … } }
function ways(r, fold) {
  const out = {}; if (!r) return out; const to = p => (p.end ? p.end.id : ''), twins = p => !fold && p.branches.length && r.paths.filter(q => to(q) === to(p)).length > 1;
  const answer = l => ((l.label || 'other').length > 4 ? l.label || 'other' : `${r.names[l.from]} ${l.label || 'other'}`); // "yes" says nothing without its question
  for (const p of r.paths) (out[to(p) + (twins(p) ? '|' + p.branches.map(l => `${l.from}>${l.to}`).join() : '')] ??= []).push(p);
  for (const k in out) { const all = out[k].sort((a, b) => (b === r.main) - (a === r.main) || b.mass - a.mass), p = all[0], sum = f => all.reduce((t, q) => t + q[f], 0); out[k] = { p, more: all.slice(1), name: twins(p) ? p.branches.map(answer).join(', ') : p.end ? p.end.name : 'Runs to the end', end: p.end, mass: sum('mass'), atMost: sum('atMost'), share: all.some(q => q.share == null) ? null : sum('share'), digits: r.digits }; }
  return out;
}
// what a row says, to tell whether a change touched it
const told = p => JSON.stringify(p.steps.map(q => [q.name, q.doer, n1(q.ct), n1(q.wait), n1(q.times), q.meanwhile]));
function timeBlock(k, { R, title, hl = {} }, W, unit, by, was, crew = {}) {
  const one = unit || 'run', name = title || `Time for one ${one}`;
  if (![R, was].some(r => r && r.paths.some(p => p.steps.length))) return { svg: text(EDGE, 32, `${name}: no times recorded yet`, 14, { w: 700, c: mute }), h: 50 };
  // ---- which ways: the same way before and after stands together, few enough to read ----
  const fold = [R, was].some(r => r && r.paths.length > 5), after = ways(R, fold), before = ways(was, fold), rows = [...new Set([...Object.keys(after), ...Object.keys(before)])].map(k => ({ now: after[k], was: before[k], name: (after[k] || before[k]).name, end: (after[k] || before[k]).end }));
  const size = r => Math.max(r.now ? r.now.mass : 0, r.was ? r.was.mass : 0), first = r => !!r.now && r.now.p === R.main; rows.sort((a, b) => first(b) - first(a) || size(b) - size(a));
  const shown = rows.slice(0, rows.length > 6 ? 5 : 6), rest = rows.slice(shown.length), wide = rows.length > 1, same = r => !!(r.now && r.was) && told(r.now.p) === told(r.was.p), two = !!was && !shown.every(same), slim = narrow(W), x0 = EDGE + (wide && !slim ? 236 : 0) + (two ? 54 : 0), room = W - x0 - EDGE;
  // ---- heading ----
  let s = text(EDGE, 32, name, 16, { w: 800 }) + (R.guessed || (was && was.guessed) ? pill(EDGE + width(name, 16, 800) + 14 + pillW('Includes estimates to confirm') / 2, 18, 'Includes estimates to confirm', { ink: mute }) : ''), y = 58;
  for (const t of was ? wrap(two ? shift(R, was, one) : 'The change does not touch the times.', 13, W - 2 * EDGE, 500) : []) { s += text(EDGE, y - 2, t, 13, { c: mute }); y += 18; }
  // ---- one way, one run: the bar and its steps ----
  const colour = x => { const c = C[{ role: 'person', supervisor: 'agent', external: 'outside', knowledge: 'book' }[x.kind] || x.kind] || C.system; return c[2]; };
  // before and after of one way have the same scale; without a change all ways share one
  const most = r => Math.max(...[r.now, r.was].filter(Boolean).map(q => q.p.total));
  const said = p => (!p.work || !(p.wait || beside(p)) ? (p.wait ? 'all of it waiting' : '') : beside(p) ? `${labour(p.work)} of work in all` : `${labour(p.work)} of it work`);
  const tail = Math.max(slim ? 90 : 120, ...shown.flatMap(r => [r.now, r.was]).filter(q => q && q.p.total).map(({ p }) => 20 + width(fmt(p.total), 16, 800) + width(said(p), 12, 500)));
  function bar(p, x, y, top) {
    if (!p.total) return text(x, y + 11, p.steps.length || !p.items.length ? 'no time' : 'no times recorded', 12, { c: mute });
    const full = Math.max(8, (room - tail) * p.total / (top || 1)), parts = p.steps.filter(q => !q.meanwhile).flatMap(q => { const two = [q.wait && { v: q.wait, q, wait: 1 }, q.ct && { v: q.ct, q }].filter(Boolean); return q.waitAfter ? two.reverse() : two; }), least = Math.min(3, full / parts.length), gap = parts.length > 1 ? Math.min(1.5, full / parts.length / 4) : 0;
    // a step too short to see still gets a sliver, which the others make room for
    const tiny = parts.filter(a => a.v / p.total * full < least), big = parts.filter(a => !tiny.includes(a)).reduce((t, a) => t + a.v, 0) || 1; let at = x, out = '';
    for (const a of parts) {
      const w = tiny.includes(a) ? least : a.v / big * (full - tiny.length * least), no = R.order[a.q.key] && p !== undefined && !p.old ? R.order[a.q.key] : '', b = [n1(at), y, n1(Math.max(.8, w - gap)), 14];
      const r = `x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" rx="${n1(Math.min(3, b[2] / 2))}"`;
      out += a.wait ? `<rect ${r} fill="var(--card)"/><rect ${r} fill="${hatch(k)}" stroke="var(--wait)" stroke-opacity=".55" stroke-width=".8"/>` : `<rect ${r} fill="${k.linear([[0, colour(a.q)], [1, colour(a.q)]])}"/>`;
      if (!a.wait && no && w > width(no, 10.5) + 8) out += text(at + w / 2, y + 10.8, no, 10.5, { w: 800, c: '#ffffff', a: 'middle' });
      at += w;
    }
    const t = fmt(p.total); return out + text(at + 8, y + 12.4, t, 16, { w: 800 }) + (said(p) ? text(at + 14 + width(t, 16, 800), y + 12, said(p), 12, { c: mute }) : '');
  }
  function steps(p, x, y, now) {
    let cx = x, cy = y, deep = 1, out = '';
    for (const [i, [id, q]] of named(p).entries()) {
      const st = now && hl[id] ? (hl[id] === 'added' ? 'added' : 'changed') : '', no = now && R.order[q.key] ? R.order[q.key] + ' ' : '', wt = q.wait ? `waits ${fmt(q.wait)}` : '', ct = q.ct ? fmt(q.ct) : '';
      const ww = wt ? pillW(wt, 1, 'clock') : 0, cw = ct ? width(ct, 12.4) + 39 : 0, w = ww + cw + (ww && cw ? 4 : 0), turns = q.ct ? q.times : q.turns, nm = [...wrap(no + q.name, 11.6, Math.max(w, 98), 500, 2), ...(turns > 1.045 ? [`×${turns.toFixed(1)} with repeats`] : turns < .955 ? [`×${turns.toFixed(turns < .1 ? 2 : 1)} on average`] : []), ...(q.meanwhile ? ['meanwhile'] : [])], full = Math.max(w, ...nm.map(t => width(t, 11.6, 500)));
      if (i && cx + full > x + room) { cx = x; cy += 32 + deep * 13.6; deep = 1; }
      if (wt) out += pill(cx + ww / 2 + (q.waitAfter ? cw + 4 : 0), cy + 1.5, wt, { icon: 'clock', line: 'var(--wait)', over: hatch(k) });
      if (ct) {
        const l = cx + (ww && !q.waitAfter ? ww + 4 : 0), d = by[q.doer], kind = d ? d.kind : q.kind, who = d && (crew[[q.to, q.from].find(i => i && by[i] && by[i].a.by === d.id)] || crew[d.id]);
        out += plank(l, cy + 1, cw, 24, 6, `fill="${k.linear([[0, 'var(--side)'], [1, 'var(--side2)']])}"`) + plank(l, cy - 1, cw, 23, 6, 'fill="var(--card)" stroke="var(--edge)" stroke-width=".8"') +
          k.stamp(`mini${d ? d.id : kind}${who && who.hat ? who.hat.job : ''}`, () => piece(k, kind, d && face(d, who), { ...(d ? d.a : {}), holders: 1 }), l + 15, cy + 17, MINI[kind] || .26) + text(l + 31, cy + 14.8, ct, 12.4, { w: 700 });
      }
      if (st) out += badge(cx + w - 1, cy + 1, st, 6.5);
      nm.forEach((t, j) => { out += text(cx + 1, cy + 38 + j * 13.6, t, 11.6, { c: mute }); }); deep = Math.max(deep, nm.length);
      cx += full + 10; if (i < p.steps.length - 1 && cx + 14 < x + room) out += `<path d="M${n1(cx - 1)},${cy + 6}l5,5l-5,5" fill="none" stroke="var(--flow3)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`; cx += 14;
    }
    return { svg: out, h: cy - y + 30 + deep * 13.6 };
  }
  const longest = Math.max(...shown.map(most));
  for (const [i, r] of shown.entries()) {
    const y0 = y, top = two ? most(r) : longest, st = r.end ? r.end.status : 'done', of = q => (q.share == null ? (q.atMost < .995 ? `share unknown, at most ${pct(q.atMost, q.digits)}` : 'share unknown') : `${pct(q.share, q.digits)} of ${many(one)}`);
    if (i) { s += `<path d="M${EDGE},${n1(y - 13)}H${W - EDGE}" stroke="var(--line)" stroke-width="1"/>`; }
    if (wide) {
      const nm = wrap(r.name, 13.5, slim ? W - 2 * EDGE - 40 : 188, 700, 2), a = r.now && of(r.now), b = r.was && of(r.was), of2 = !was ? a : !r.now ? `${b} before, none now` : !r.was ? `${a}, new` : a === b ? a : `${a}, was ${pct(r.was.share ?? r.was.atMost, r.was.digits)}`;
      s += k.stamp(`end${st}`, () => piece(k, r.end ? 'end' : 'trigger', null, { status: st }), EDGE + 14, y + 26, .46) + nm.map((t, j) => text(EDGE + 38, y + 12 + j * 16, t, 13.5, { w: 700 })).join('') + text(EDGE + 38, y + 12 + nm.length * 16, of2, 12, { c: mute });
      if (slim) y += 24 + nm.length * 16;
    }
    for (const [q, tag] of !was || same(r) ? [[r.now, two ? 'Same' : '']] : [[r.was, 'Before'], [r.now, 'After']]) {
      if (tag) s += text(x0 - 54, y + 11.6, tag, 12, { w: 700, c: tag === 'After' ? 'var(--ink)' : mute });
      if (!q) { s += text(x0, y + 11.6, tag === 'Before' ? 'did not exist' : 'does not happen any more', 12.4, { c: mute }); y += 26; continue; }
      const p = q.p; s += bar(tag === 'Before' ? { ...p, old: 1 } : p, x0, y, top); y += 24;
      if (p.steps.length) { const t = steps(p, x0, y, tag !== 'Before'); s += t.svg; y += t.h; }
      if (p.marks.length) { s += text(x0, y + 8, p.marks.map(q => `${q.name} after ${fmt(q.at)}`).join(' · '), 12, { w: 700, c: 'var(--ink)' }); y += 19; }
      if (q.more.length) { const lo = fmt(Math.min(...q.more.map(w => w.total))), hi = fmt(Math.max(...q.more.map(w => w.total))), n = q.more.length; s += text(x0, y + 8, `The most common way is shown. ${n === 1 ? 'Another one takes' : `${n} others take`} ${lo === hi ? lo : `${lo} to ${hi}`}.`, 12, { c: mute }); y += 19; }
      y += 4;
    }
    y = Math.max(y, y0 + (wide && !slim ? 50 : 0)) + 20;
  }
  // ---- what the rows leave out ----
  const notes = [`${two && shown.length > 1 ? 'Before and after are drawn to the same scale, each way to its own' : 'Bars are drawn to one scale'}${[R, was].some(r => r && r.paths.some(p => p.wait)) ? '; hatched parts are waiting' : ''}`], share = rest.reduce((t, r) => t + (r.now ? r.now.mass : 0), 0);
  if (rest.length) notes.unshift(`${rest.length} more ${fold ? 'endings' : 'ways'}, ${pct(share, R.digits)} together: ${rest.map(r => r.name).join(', ')}`);
  if (R.paths.some(p => p.steps.some(q => q.meanwhile))) notes.push('what happens meanwhile adds work, but no time');
  if (R.rework.length) notes.push(`repeat work is counted (${R.rework.map(l => show(l.a.p ?? l.a.rework)).join(', ')} sent back)`);
  const gaps = [...new Set(R.paths.flatMap(p => p.untimed))]; if (gaps.length) notes.push(`no time recorded for: ${gaps.join(', ')}`);
  for (const t of wrap(notes.map(t => t[0].toUpperCase() + t.slice(1)).join('. ') + '.', 12, W - 2 * EDGE - 16, 500)) { s += text(EDGE, y + 4, t, 12, { c: mute }); y += 16.5; }
  return { svg: s, h: y + 12 };
}
// In a picture of a change the average can move the other way than the usual run does, so it comes with its reason: the ending
// that moved it most, by how often it happens or by how long it takes.
function shift(R, was, one) {
  if (!R.average || !was.average || fmt(R.average.total) === fmt(was.average.total)) return '';
  const before = ways(was, true), after = ways(R, true), mean = q => [q.p, ...q.more].reduce((t, p) => t + p.total * p.share, 0) / (q.share || 1), up = Math.sign(R.average.total - was.average.total), ends = [...new Set([...Object.keys(before), ...Object.keys(after)])].map(k => { const a = before[k], b = after[k], s = [a ? a.share : 0, b ? b.share : 0], t = [mean(a || b), mean(b || a)]; return { a, b, t, often: (s[1] - s[0]) * (t[0] + t[1]) / 2, long: (t[1] - t[0]) * (s[0] + s[1]) / 2 }; });
  const [q] = ends.filter(e => !(e.b || e.a).end || (e.b || e.a).end.status === 'done').sort((x, y) => up * (y.often + y.long) - up * (x.often + x.long)), name = q && `“${(q.b || q.a).name}”`;
  const why = !q || up * (q.often + q.long) <= 0 ? '' : !q.a ? `${name} is new and takes ${fmt(q.t[1])}` : !q.b ? `${name} is gone, which took ${fmt(q.t[0])}` : up * q.often > up * q.long ? `${pct(q.b.share, q.b.digits)} of ${many(one)} now end in ${name}, was ${pct(q.a.share, q.a.digits)}` : `${name} takes ${fmt(q.t[1])}, was ${fmt(q.t[0])}`;
  return `On average ${fmt(was.average.total)} before, ${fmt(R.average.total)} after.${why ? ` The main reason: ${why}.` : ''}`;
}
const MINI = { person: .29, role: .29, external: .29, agent: .27, supervisor: .27, system: .25, store: .3, knowledge: .3, model: .25, item: .27 };
const ST = { added: '#15803d', removed: '#6f7687', changed: '#166534' };

// ---- the map in words: who takes part, what happens in order, and how it can end ----
function describe(g, nodes, R, S = {}) {
  const by = Object.fromEntries(g.nodes.map(n => [n.id, n])), zone = Object.fromEntries(g.zones.map(z => [z.id, z.name])), known = facts(g), mark = key => (S[key] ? STATUS[S[key]][0] + ': ' : '');
  const extra = (a, own) => [a.p && show(a.p), a.ct && `${show(a.ct)} work`, a.wait && `${show(a.wait)} waiting`, own && own.a.wait && `${show(own.a.wait)} waiting there`].filter(Boolean).map(t => ', ' + t).join('');
  const steps = g.links.map(l => { const a = by[l.from], b = by[l.to], no = R.order[linkKey(l)] || ''; return [no || '~', `${mark('l:' + linkKey(l))}${no && no + '. '}${a.name}${a.kind === 'gate' ? ` ${l.label ? `If ${l.label}: ` : ''}` : `${l.label ? `, ${l.label},` : ''} ${{ reads: 'reads', writes: 'writes to', rework: 'sends back to', checks: 'checks', money: 'pays', calls: 'uses', runs: 'runs', asks: 'asks', assigns: 'assigns', escalate: 'escalates to', event: 'starts' }[l.type] || 'to'} `}${b.name}${extra(l.a, b)}.`]; }).sort((p, q) => p[0].localeCompare(q[0], 'en', { numeric: true })).map(t => t[1]);
  const who = nodes.filter(n => !['trigger', 'gate', 'end'].includes(n.kind)).map(n => `${mark('n:' + n.id)}${n.name} (${[n.kind === 'step' && n.a.by ? by[n.a.by].name : n.kind === 'external' && n.a.form === 'system' ? 'outside software' : KIND[n.kind].replace(/^AI|^[A-Z]/, c => (c === 'AI' ? c : c.toLowerCase())), known[n.id].runtime && `run by ${known[n.id].runtime.name}`, known[n.id].model && `model: ${known[n.id].model.name}`, +n.a.holders > 1 && `${n.a.holders} people`, zone[known[n.id].on], n.a.goal && `goal: ${n.a.goal}`, n.a.limits && `limits: ${n.a.limits}`, n.a.api === 'none' && 'by hand, no API'].filter(Boolean).join(', ')})`);
  const ways = R.paths.filter(p => p.end).map(p => `${p.end.name}${p.end.status === 'done' ? '' : ` (${(pick(ENDNAME, p.end.status) || p.end.status || 'end').toLowerCase()})`}${p.share == null ? '' : `, ${pct(p.share, R.digits)}`}${p.total ? `, ${fmt(p.total)}${p.wait ? ` of which ${fmt(p.wait)} is waiting` : ''}` : ''}`);
  return [`Process map${{ 'as-is': ', as it works today', proposed: ', proposed' }[g.state] || ''}.`, ways.length ? `How it ends: ${ways.join('; ')}.` : '', steps.length ? `Steps: ${steps.join(' ')}` : '', who.length ? `Who and what takes part: ${who.join('; ')}.` : ''].filter(Boolean).join(' ');
}
module.exports = { header, legend, timeBlock, describe, numbers, shift, ST };
