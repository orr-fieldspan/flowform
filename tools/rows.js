// One time row for each way through the map: the road of the map pulled straight, as long as its time. Whoever works stands where
// that time falls, the empty stretches are waiting, what is done at the same time runs on roads of its own below, and what is done
// again is one pale piece behind the steps that it repeats. With a run from before the change every row has two roads.
const { byId, linkKey, readTime, AGENTS } = require('./parse.js'), { fmt, labour, pct, many } = require('./time.js'), { n1, contrast, mix } = require('./solid.js');
const { piece } = require('./pieces.js'), { text, width, measure, wrap } = require('./type.js'), { spoken, kept, ended, listed } = require('./tongue.js'), { rows: named, spot } = require('./diff.js');
const { face, hue, pill, pillW, hatch, glyph, show, days, MARKED } = require('./nodes.js'), { atMost } = require('./lines.js');
const EDGE = 32, mute = 'var(--mute)', narrow = W => W < 700; // a narrow page puts below each other what a wide one puts side by side
const beside = p => p.work > p.total - p.wait + .5; // more work than fits on the clock, because some of it is done side by side

// ---- which ways, and which of them are alike ----
// Where ways part: at a question, with its answer ("yes" says nothing without the question), or at the start, with what starts them
const answer = (r, l) => kept(l.starts ? l.starts.map(id => r.names[id]).join(' / ') : l.label && l.label.length > 4 ? l.label : `${r.names[l.from]} ${l.label || spoken('other')}`);
// What tells each way from the others that reach the same end: { way: [answers] }. What all of those say that come by there goes without saying
function called(r) {
  const to = p => (p.end ? p.end.id : ''), at = l => (l.starts ? '' : l.from), is = l => (l.starts ? l.starts.join() : linkKey(l)), all = p => p.branches.map(l => answer(r, l));
  const some = new Map(r.paths.map(p => { const others = r.paths.filter(q => q !== p && to(q) === to(p)); return [p, others.length ? p.branches.filter(l => others.some(q => q.branches.some(o => at(o) === at(l) && is(o) !== is(l)))).map(l => answer(r, l)) : []]; }));
  const twins = p => r.paths.some(q => q !== p && to(q) === to(p) && some.get(q).join() === some.get(p).join()); return new Map(r.paths.map(p => [p, twins(p) ? all(p) : some.get(p)]));
}
// The ways a run can go, each by itself or (fold) one per ending: { key: { p: the most common one, more: the others, share, … } }
function ways(r, fold) {
  const out = byId(); if (!r) return out; const names = fold ? null : called(r); const to = p => (p.end ? p.end.id : ''), twins = p => !fold && p.branches.length && r.paths.filter(q => to(q) === to(p)).length > 1;
  for (const p of r.paths) (out[to(p) + (twins(p) ? '|' + p.branches.map(l => `${l.from}>${l.label || l.to}`).join() : '')] ??= []).push(p);
  for (const k in out) { const all = out[k].sort((a, b) => (b === r.main) - (a === r.main) || b.mass - a.mass), p = all[0], sum = f => all.reduce((t, q) => t + q[f], 0); out[k] = { p, more: all.slice(1), said: twins(p) ? names.get(p) : [], end: p.end, mass: sum('mass'), atMost: sum('atMost'), share: all.some(q => q.share == null) ? null : sum('share'), digits: r.digits }; }
  return out;
}
// A change can add a second way to an end that had one. The one that was there before is then the more common of the two.
function pair(before, after) {
  for (const k in before) if (!after[k]) { const [to] = k.split('|'), free = Object.keys(after).filter(i => !before[i] && i.split('|')[0] === to).sort((a, b) => after[b].mass - after[a].mass)[0]; if (free) { before[free] = before[k]; delete before[k]; } }
}
// what a row says, to tell whether a change touched it, and whether two ways differ in more than an answer
const told = p => JSON.stringify(p.steps.map(q => [q.name, q.doer, n1(q.ct), n1(q.wait), n1(q.times), q.meanwhile]));
// Ways to the same end that take the same steps and the same time are one row. Its name is what they have in common.
function alike(rows) {
  const out = byId(), join = (a, b) => (a && b ? { ...a, mass: a.mass + b.mass, atMost: Math.min(1, a.atMost + b.atMost), share: a.share == null || b.share == null ? null : a.share + b.share, more: [...a.more, ...b.more] } : a || b);
  for (const r of rows) {
    const key = JSON.stringify([r.end && r.end.id, ...[r.was, r.now].map(q => q && told(q.p))]), o = out[key], said = (r.now || r.was).said;
    if (o) { o.now = join(o.now, r.now); o.was = join(o.was, r.was); o.said = o.said.filter(t => said.includes(t)); } else out[key] = { ...r, said };
  }
  const all = Object.values(out), one = r => all.filter(o => (o.end && o.end.id) === (r.end && r.end.id)).length < 2;
  return all.map(r => ({ ...r, name: (!one(r) && r.said.join(', ')) || (r.end ? r.end.name : 'Runs to the end') }));
}

// Ways to different ends that take the same steps and the same time are one row too, with a sign for each end.
function together(rows) {
  const key = r => JSON.stringify([r.was, r.now].map(q => q && [told(q.p), q.p.marks, q.more.map(p => fmt(p.total))])), out = [];
  for (const r of rows) { const o = r.now && r.now.p.total && out.find(o => o.key === key(r)); if (o) o.ends.push(r); else out.push({ ...r, key: key(r), ends: [r] }); }
  return out;
}

// ---- one way on the clock ----
// What is done again: for every way back the steps of its round, and how often that happens. Ways back that share a step are one round.
function rounds(way, by, run) {
  // the share stands on the way back, or on the answer that leads to it; as it was in this run, because a change can touch it
  const said = new Map((run ? [...run.rework, ...run.paths.flatMap(p => p.items.map(x => x.link))] : []).filter(Boolean).map(l => [linkKey(l), l.a])), own = l => said.get(linkKey(l)) || l.a;
  const odds = b => { const p = own(b.l).p ?? own(b.l).rework; if (p || b.from === b.to) return p; for (let id = b.from, n = 0; n < 50; n++) { const into = way.segments.filter(s => s.to === id), l = into.length === 1 && (into[0].first || into[0].l); if (!l) return; if (by[into[0].from].kind === 'gate') return own(l).p; id = into[0].from; } };
  let out = [];
  for (const b of way ? [...way.backs, ...way.again.map(l => ({ l, from: l.from, to: l.to }))] : []) {
    const near = (id, a, z) => { const seen = new Set([id]); for (const x of seen) for (const s of way.segments) if (s[a] === x) seen.add(s[z]); return seen; }, behind = near(b.from, 'to', 'from');
    const r = { on: new Set([...near(b.to, 'from', 'to')].filter(x => behind.has(x))), backs: [{ to: b.to, odds: odds(b), most: own(b.l).max }] }, same = out.filter(o => [...o.on].some(x => r.on.has(x)));
    out = [...out.filter(o => !same.includes(o)), { on: new Set([...same.flatMap(o => [...o.on]), ...r.on]), backs: [...same.flatMap(o => o.backs), ...r.backs] }];
  }
  return out;
}
// { list: one entry for each step, main: its pieces in one chain, lanes: what is done meanwhile, total }. A piece is { r, v: minutes,
// full: before a lane was cut at the end, at: minutes after the start, wait }, or for what is done again { again: the steps, v, at }.
function clock(p, loops) {
  const list = named(p).map(([id, q]) => {
    // work has waits of its own inside a map that stands behind a step; what the step itself waits comes before it
    const loop = loops.find(o => o.on.has(spot(q))), once = n => (!loop ? 1 : n > 1 ? 1 / n : n < 1 ? 0 : 1), inside = q.inside > 0 && q.inside < q.wait - 1e-6 ? q.inside * once(q.turns) : 0, wait = q.wait * once(q.turns) - inside, ct = q.ct * once(q.times);
    return { id, q, loop, wait, ct, inside, long: wait + ct + inside, more: q.wait + q.ct - wait - ct - inside, work: q.work * (1 - once(q.times)) };
  }), chain = list.filter(r => !r.q.meanwhile), main = [], lanes = []; let t = 0;
  const lay = (to, r, at) => { for (const [v, wait] of r.q.waitAfter ? [[r.ct], [r.wait, 1]] : [[r.wait, 1], [r.ct], [r.inside, 1]]) if (v > 1e-9) { to.push({ r, v, full: v, at, wait }); at += v; } return at; };
  chain.forEach((r, i) => {
    r.at = t; t = lay(main, r, t); if (!r.loop || chain.slice(i + 1).some(o => o.loop === r.loop)) return;
    const again = chain.filter(o => o.loop === r.loop && o.more > 1e-9), v = again.reduce((s, o) => s + o.more, 0); if (v > 1e-9) { r.loop.last = r; r.loop.v = v; main.push({ again, loop: r.loop, v, at: t }); t += v; }
  });
  // where on the bar a minute of the run lies: rounds that are done again come first in the run, but stand behind their steps here
  const place = m => { const r = chain.filter(r => r.q.begin <= m + 1e-6).pop(); return r ? r.at + Math.min(r.long, Math.max(0, m - r.q.begin - Math.max(0, r.q.over - r.q.begin - r.long))) : 0; };
  for (const r of list.filter(r => r.q.meanwhile && r.long > 1e-9).sort((a, b) => a.q.begin - b.q.begin)) {
    const at = place(r.q.begin), lane = lanes.find(l => l.end <= at + 1e-6) || lanes[lanes.push({ end: 0, on: [] }) - 1], on = []; lay(on, r, at);
    for (const a of on) if (a.at < t - 1e-9) lane.on.push({ ...a, v: Math.min(a.v, t - a.at) }); lane.end = Math.min(t, at + r.long);
  }
  return { list, main, lanes: lanes.map(l => l.on), total: t };
}
// Where the pieces of a run begin and end, and how wide each stretch between two such places has to be. `least` says how wide a piece has
// to be, so that nothing is so short that nobody could see it, and `most` how wide all may be together.
const sum = l => l.reduce((t, v) => t + v, 0);
function stretches(c, most, least) {
  const all = [...c.main, ...c.lanes.flat()], r6 = v => Math.round(v * 1e6) / 1e6, cuts = [...new Set([0, c.total, ...all.flatMap(a => [a.at, a.at + a.v])].map(r6))].sort((a, b) => a - b), steps = cuts.slice(1).map((v, i) => v - cuts[i]);
  const some = Math.min(1, most * .6 / (sum(all.map(least)) || 1)), need = steps.map((d, i) => Math.max(0, ...all.filter(a => a.at < cuts[i] + d / 2 && a.at + a.v > cuts[i] + d / 2).map(a => least(a) * some * d / a.v)));
  // the most pixels that a minute can have, so that all of it fits
  const fits = px => sum(steps.map((d, i) => Math.max(d * px, need[i]))) <= most + 1e-6; let px = most / (c.total || 1);
  if (!fits(px)) { let lo = 0, hi = px; for (let n = 0; n < 40; n++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; } px = lo; }
  return { cuts, steps, need, px, r6 };
}
// Where each minute lies on the page, with `px` for one of them: { at: minute -> x, w, wider: some pieces had to grow }
function scale({ cuts, steps, need, r6 }, px) {
  const w = steps.map((d, i) => Math.max(d * px, need[i]));
  const at = m => { let x = 0; m = r6(m); for (let i = 0; i < w.length; i++) { if (m >= cuts[i + 1]) x += w[i]; else return x + w[i] * Math.max(0, m - cuts[i]) / steps[i]; } return x; };
  return { at, w: sum(w), wider: steps.some((d, i) => need[i] > d * px + 1) };
}

// how large whoever stands on the road is drawn, and how much of them lies in front of their foot
const MINI = { person: [.35, 5], role: [.35, 5], external: [.35, 5], agent: [.33, 0], supervisor: [.33, 0], system: [.3, 4], store: [.36, 5], knowledge: [.36, 7], model: [.3, 7], item: [.33, 2] };
const HIGH = 16, SIDE = 3.6, UP = 30; // the road, the edge of it that the reader sees, and how far whoever stands on it stands out above it
function timeBlock(k, { R, title, hl = {} }, W, unit, { by, crew = {}, at = {}, on = {}, status: S = {}, quiet = () => false, way, old }, was) {
  const one = unit || 'run', name = title || `Time for one ${one}`;
  if (![R, was].some(r => r && r.paths.some(p => p.steps.length))) return { svg: text(EDGE, 32, `${name}: no times yet`, 14, { w: 700, c: mute }), h: 50 };
  // ---- which ways: the same way before and after stands together, few enough to read ----
  const fold = [R, was].some(r => r && r.paths.length > 5), after = ways(R, fold), before = ways(was, fold); pair(before, after); const rows = alike([...new Set([...Object.keys(after), ...Object.keys(before)])].map(k => ({ now: after[k], was: before[k], end: (after[k] || before[k]).end })));
  const size = r => Math.max(r.now ? r.now.mass : 0, r.was ? r.was.mass : 0), first = r => !!r.now && r.now.p === R.main; rows.sort((a, b) => first(b) - first(a) || size(b) - size(a));
  const merged = together(rows), shown = merged.slice(0, merged.length > 6 ? 5 : 6), rest = merged.slice(shown.length).flatMap(r => r.ends), wide = rows.length > 1, same = r => !!(r.now && r.was) && told(r.now.p) === told(r.was.p), two = !!was && !shown.every(same), slim = narrow(W);
  // a wide page has the ending on the left and the total behind the road, a narrow one has both above it
  const x0 = EDGE + (slim ? 0 : (wide ? 236 : 0) + (two ? 54 : 0)), room = W - x0 - EDGE, z = slim ? .84 : 1;
  const loops = [rounds(way, by, R), rounds(was ? old : null, by, was)], times = new Map(), onClock = (p, now) => { if (!times.has(p)) times.set(p, clock(p, loops[now || !was ? 0 : 1].map(o => ({ ...o })))); return times.get(p); };
  // ---- heading ----
  let s = text(EDGE, 32, name, 16, { w: 800 }), y = 58, wider = false; const guess = R.guessed || (was && was.guessed); let hx = EDGE + width(name, 16, 800) + 14;
  if (guess) { const t = 'Includes estimates to confirm', w = pillW(t), below = hx + w > W - EDGE; if (below) y += 30; s += pill((below ? EDGE : hx) + w / 2, below ? 46 : 18, t, { ink: mute }); if (!below) hx += w + 14; }
  for (const t of was ? wrap(two ? shift(R, was, one) : 'The change does not touch the times.', 13, W - 2 * EDGE, 500) : []) { s += text(EDGE, y - 2, t, 13, { c: mute }); y += 18; }
  // ---- one way, one run ----
  // A step has the number and the colour that it has on the map. In a picture of a change the colour says what became of its time.
  const noOf = q => { const i = spot(q); return (i === q.from ? on[q.key] || at[i] : at[i] || on[q.key]) || ''; }, whoOf = q => crew[spot(q)] || crew[q.doer], become = (r, now) => (!was ? '' : !now && S['n:' + spot(r.q)] === 'removed' ? 'removed' : hl[r.id] || '');
  const colour = (q, st) => (was ? MARKED[st] || MARKED.same : by[q.doer] ? (by[q.doer].kind === 'step' ? '#4a5062' : hue(by[q.doer], whoOf(q))) : hue({ kind: q.kind }));
  const runs = shown.flatMap(r => [[r.now, true], [r.was, false]]).filter(([q]) => q).map(([q, now]) => [q.p, now]), all = runs.map(([p]) => p), lost = p => p.end && p.end.status === 'dropped', total = p => (lost(p) ? 'after ' : '') + near(p.total, was ? [was.main.total, R.main.total] : []) + late([p]), said = p => (!p.work ? (p.wait ? 'all of it waiting' : '') : !(p.wait || beside(p)) || !(wide || was) ? '' : lost(p) ? `${labour(p.work)} of work` : beside(p) ? `${labour(p.work)} of work in all` : `${labour(p.work)} of it work`);
  const [from] = shown[0].now && !was && !wide ? shown[0].now.p.items : [], begin = from && by[from.from || from.to], ends = begin && shown[0].end, tale = ends && `from “${begin.name}” to “${ends.name}”`; if (tale && hx + width(tale, 13) < W - EDGE - (slim ? width(total(shown[0].now.p), 16, 800) + 20 : 0)) s += text(hx - 4, 32, tale, 13, { c: mute });
  // a step that only some runs need is as long as its share of the time that it takes them
  const some = r => (!r.loop && r.q.times < .955 ? r.q.times : 1), takes = a => (a.again ? `+${fmt(a.v < 1 ? a.v : Math.round(a.v))}` : fmt(a.full / some(a.r)));
  const tail = slim ? 0 : Math.max(0, ...all.filter(p => p.total).map(p => 26 + width(total(p), 16, 800) + width(said(p), 12, 500)));
  const least = a => (a.again || !a.wait ? Math.max(27 * z, width(takes(a), 11.4, 700) + 5) : 9);
  // One scale for all rows: that of the row which needs the most room.
  const bars = new Map(runs.filter(([p]) => p.total).map(([p, now]) => { const c = onClock(p, now); return [p, { c, parts: stretches(c, room - tail, least), k: p.total / (c.total || 1) }]; })), px = Math.min(...[...bars.values()].map(b => b.parts.px / b.k));
  function straight(p, x, y, now) {
    if (!p.total) return { svg: text(x, y + 11, p.steps.length || !p.items.length ? 'no time' : 'no times yet', 12, { c: mute }), h: HIGH, line: 0 };
    const { c, parts, k: own } = bars.get(p), scaled = scale(parts, px * own), X = m => x + scaled.at(m), up = now ? UP * z : 0, tall = now ? HIGH : 11; let back = '', edges = '', tops = '', words = '', people = '', top = y; wider ||= scaled.wider;
    for (const [i, lane] of [c.main, ...c.lanes].entries()) {
      const y0 = top + up * (i ? .92 : 1), taken = [], ink = now ? 'var(--ink)' : mute; let deep = 0;
      // words under a piece go one line lower when others are in their way
      const under = (t, m, o) => { const w = width(t, 11.4, 700) + (o.icon ? 13 : 0), l = Math.max(x - 4, Math.min(W - EDGE + 4 - w, m - w / 2)); let row = 0; while (taken.some(q => q[0] === row && l < q[2] + 5 && l + w > q[1] - 5)) row++; taken.push([row, l, l + w]); deep = Math.max(deep, row + 1); const at = n1(y0 + tall + SIDE + 11.6 + row * 12.6); words += (o.icon ? glyph(o.icon, l + 5, at - 4, 10.5, o.c, 2) : '') + text(l + (o.icon ? 13 : 0), at, t, 11.4, { w: 700, c: o.c }); };
      for (const [j, a] of lane.entries()) {
        const l = X(a.at), r = X(a.at + a.v), prev = lane[j - 1], next = lane[j + 1], open = !prev || a.at - prev.at - prev.v > 1e-6, shut = !next || next.at - a.at - a.v > 1e-6, w = Math.max(.8, r - l - (shut ? 0 : 1)), m = l + w / 2, [ra, rb] = [open, shut].map(q => (q ? Math.min(4, w / 2) : 0));
        const face_ = (dy, f, more = '') => `<path d="M${n1(l + ra)},${n1(y0 + dy)}H${n1(l + w - rb)}q${rb},0 ${rb},${rb}V${n1(y0 + dy + tall - rb)}q0,${rb} ${-rb},${rb}H${n1(l + ra)}q${-ra},0 ${-ra},${-ra}V${n1(y0 + dy + ra)}q0,${-ra} ${ra},${-ra}Z" fill="${f}"${more}/>`;
        if (open) { let end = j; while (lane[end + 1] && lane[end + 1].at - lane[end].at - lane[end].v < 1e-6) end++; back += `<rect x="${n1(l + 2)}" y="${n1(y0 + 5)}" width="${n1(X(lane[end].at + lane[end].v) - l)}" height="${tall + 2}" rx="4" fill="var(--shade)" fill-opacity=".1"/>`; }
        if (a.wait) {
          const t = `waits ${takes(a)}`, tw = width(t, 10.5, 600), dim = now ? '' : ' opacity=".75"';
          edges += face_(SIDE, 'var(--side2)', dim); tops += face_(0, 'var(--card)') + face_(0, hatch(k), ` stroke="var(--wait)" stroke-opacity=".45" stroke-width=".8"${dim}`);
          if (w > tw + 18) tops += `<rect x="${n1(m - tw / 2 - 5)}" y="${n1(y0 + 1.5)}" width="${n1(tw + 10)}" height="${tall - 3}" fill="var(--card)"/>` + text(m, y0 + tall / 2 + 3.8, t, 10.5, { w: 600, c: mute, a: 'middle' });
          else under(takes(a), m, { c: mute, icon: 'clock' });
        } else if (a.again) {
          // in the colours of the steps that are done again
          edges += face_(SIDE, 'var(--side2)'); tops += face_(0, 'var(--card)'); let q = l; for (const o of a.again) { const v = w * o.more / a.v; tops += `<rect x="${n1(q)}" y="${n1(y0)}" width="${n1(v)}" height="${tall}" fill="${colour(o.q, become(o, now))}" fill-opacity=".3"/>`; q += v; }
          if (w > 13) tops += glyph('again', m, y0 + tall / 2, now ? 11 : 9, 'var(--ink)', 2); under(takes(a), m, { c: mute });
          const work = sum(a.again.map(o => o.work)); if (now && work > .5 && a.v - work > .5) under(`${labour(work < 1 ? work : Math.round(work))} work`, m, { c: mute }); // the rest of it is waiting
        } else {
          const st = become(a.r, now), f = colour(a.r.q, st), no = now ? noOf(a.r.q) : '', pale = !now && ' fill-opacity=".5"';
          edges += face_(SIDE, mix(f, '#10131f', .3), pale || ''); tops += (pale ? face_(0, 'var(--card)') : '') + face_(0, f, pale || '');
          if (no && w > measure(no, 10.5, 800) + 3) tops += text(m, y0 + 12, no, 10.8, { w: 800, c: contrast(f, '#ffffff') > 2.9 ? '#ffffff' : '#16171d', a: 'middle', is: 1 });
          if (now) { const d = by[a.r.q.doer], kind = d ? d.kind : a.r.q.kind, who = d && whoOf(a.r.q), [size, front] = MINI[kind] || [.3, 3], it = k.stamp(`mini${d ? d.id : kind}${who && who.hat ? who.hat.job : ''}`, () => piece(k, kind, d && face(d, who), { ...(d ? d.a : {}), holders: 1 }), m, y0 + 3 - front * z, size * z); people += was && !st ? `<g opacity=".5">${it}</g>` : it; }
          const t = takes(a), new_ = st === 'added' ? 'var(--added)' : st === 'changed' && now && ((S['o:' + spot(a.r.q)] || {}).work != null) ? 'var(--changed)' : ink;
          // the last on a road of its own has room behind it
          if (i && j === lane.length - 1 && r + 8 + width(t, 11.4, 700) < W - EDGE) words += text(r + 7, y0 + tall / 2 + 4.6, t, 11.4, { w: 700, c: new_ }); else under(t, m, { c: new_ });
          if (some(a.r) < 1) under(`in ${pct(some(a.r))}`, m, { c: mute });
        }
      }
      if (!i) { const t = total(p), end = x + scaled.w + 10; if (!slim) words += text(end, y0 + tall / 2 + 5.6, t, 16, { w: 800, c: now ? 'var(--ink)' : mute }) + (said(p) ? text(end + 6 + width(t, 16, 800), y0 + tall / 2 + 5, said(p), 12, { c: mute }) : ''); }
      top = y0 + tall + SIDE + 4 + deep * 12.6 + (i ? 3 : 2);
    }
    return { svg: back + edges + tops + people + words, h: top - y, line: up + tall / 2 };
  }
  for (const [i, r] of shown.entries()) {
    let tall = 0; const y0 = y, of = q => (q.share == null ? (q.atMost < .995 ? `share unknown, at most ${pct(q.atMost, q.digits)}` : 'share unknown') : `${pct(q.share, q.digits)} of ${many(one)}`);
    if (i) { s += `<path d="M${EDGE},${n1(y - 13)}H${W - EDGE}" stroke="var(--line)" stroke-width="1"/>`; }
    // on a narrow page the total stands at the right end, with how much of it is work below it or behind it
    const sum = (p, y, below) => { const t = p.total ? said(p) : '', w = !t || below ? 0 : width(t, 12, 500) + 7; return p.total ? text(W - EDGE - w, y, total(p), 15, { w: 800, a: 'end' }) + (t ? text(W - EDGE, y + (below || 0), t, 12, { c: mute, a: 'end' }) : '') : ''; };
    if (wide) {
      const several = r.ends.length > 1, first = slim && r.now && (!was || same(r)) && r.now.p.total, under = first ? Math.max(width(total(r.now.p), 15, 800), width(said(r.now.p), 12, 500)) : 0, room = slim ? W - 2 * EDGE - Math.max(100, 38 + under + 8) : 188, names = r.ends.map(e => wrap(e.name, 13.5, room, 700, 3)), high = names.reduce((t, nm) => t + nm.length * 16 + (several ? 26 : 24), 0); let h = !slim && r.now && r.now.p.total && (!was || same(r)) ? Math.max(0, UP * z + HIGH / 2 - high / 2 + 2) : 0;
      for (const [i, e] of r.ends.entries()) {
        const st = e.end ? e.end.status : 'done', low = !!e.end && quiet(e.end.id), a = e.now && of(e.now), b = e.was && of(e.was), said = !was ? a : !e.now ? `${b} before, none now` : !e.was ? `${a}, new` : a === b ? a : `${a}, was ${e.was.share == null ? 'unknown' : pct(e.was.share, e.was.digits)}`, nm = names[i], lines = wrap(said, 12, slim ? W - 2 * EDGE - 38 : two ? 236 : 194, 500);
        s += k.stamp(`end${st}${low ? 'low' : ''}`, () => piece(k, e.end ? 'end' : 'trigger', null, { status: st, quiet: low }), EDGE + 14, y + h + (several ? 20 : 26), several ? .36 : .46) + nm.map((t, j) => text(EDGE + 38, y + h + 12 + j * 16, t, 13.5, { w: 700 })).join('') + lines.map((t, j) => text(EDGE + 38, y + h + 12 + nm.length * 16 + j * 15, t, 12, { c: mute })).join('');
        h += nm.length * 16 + (lines.length - 1) * 15 + (several ? 26 : 24);
      }
      if (slim && r.now && (!was || same(r))) s += sum(r.now.p, y + 12, 16);
      tall = h; if (slim) y += h;
    } else if (slim && r.now && !two) s += guess ? '' : sum(r.now.p, 32);
    for (const [q, tag] of !was || same(r) ? [[r.now, two ? 'Same' : '']] : [[r.was, 'Before'], [r.now, 'After']]) {
      const name = (y, more = '') => (tag ? text(slim ? EDGE : x0 - 54, y, tag + more, 12, { w: 700, c: tag === 'After' ? 'var(--ink)' : mute }) : '');
      if (!q) { s += name(y + 11.6) + text(slim ? EDGE + 54 : x0, y + 11.6, tag === 'Before' ? 'did not exist' : 'does not happen any more', 12.4, { c: mute }); y += 26; continue; }
      const p = q.p; if (slim && tag && tag !== 'Same') { s += name(y + 11.6) + sum(p, y + 11.6); y += 19; }
      const b = straight(p, x0, y, tag !== 'Before'); s += b.svg + (slim ? '' : name(y + b.line + 4.2)); y += b.h + (tag === 'Before' ? 2 : 6);
      const lines = (dy, h, t, o) => { const all = wrap(t, 12, W - x0 - 12, 500); all.forEach((t, i) => { s += text(x0, y + dy + i * 15, t, 12, o); }); y += h + (all.length - 1) * 15; };
      if (p.marks.length) lines(9, 20, p.marks.map(q => `${q.name} after ${fmt(q.at)}`).join(' · '), { w: 700, c: 'var(--ink)' });
      const more = q.more.filter(w => w.total && fmt(w.total) !== fmt(p.total)); if (more.length) { const lo = fmt(Math.min(...more.map(w => w.total))), hi = fmt(Math.max(...more.map(w => w.total))), n = more.length; lines(8, 19, `The most common way is shown. ${n === 1 ? 'Another one takes' : `${n} others take`} ${lo === hi ? lo : `${lo} to ${hi}`}.`, { c: mute }); }
    }
    y = Math.max(y, y0 + (slim ? 0 : tall + 4)) + 22;
  }
  // ---- what the rows leave out, and how to read them ----
  // a wait for a day of the week is as long as it is on average
  const now_ = runs.filter(([, now]) => now || !was).flatMap(([p]) => p.steps), untils = [...new Set(now_.flatMap(q => [q.link && q.link.a.wait, (by[spot(q)] || { a: {} }).a.wait]).filter(w => /^until/i.test(w || '')))].map(w => `${days(w).replace(/,\s*(?=\S+$)/, ' or ')} is ${fmt(readTime(w).v)} on average`);
  const clocks = [...times.values()], roads = shown.reduce((t, r) => t + (!was || same(r) ? 1 : [r.now, r.was].filter(Boolean).length), 0), share = rest.reduce((t, r) => t + (r.now ? r.now.mass : 0), 0);
  const notes = [], note = (t, ...more) => notes.push([t[0].toUpperCase() + t.slice(1), ...more].map(spoken).join(', '));
  if (rest.length) note(`${rest.length} more ${fold ? 'endings' : 'ways'}, ${pct(share, R.digits)} together: ${rest.map(r => r.name).join(', ')}`);
  if (all.some(p => p.wait)) note('hatched is waiting', ...untils);
  const again = [...times].filter(([p]) => !was || R.paths.includes(p)).flatMap(([, c]) => c.main).filter(a => a.again), backs = again.flatMap(a => a.loop.backs), till = b => (b.most ? atMost(b.most) : 'as often as it takes'), level = backs.every(b => till(b) === till(backs[0]));
  // two ways back to the same step are said together
  const goal = b => `${at[b.to] ? `step ${at[b.to]}` : `“${by[b.to].name}”`}${level ? '' : `, ${till(b)}`}`, odds = b => (b.odds ? show(b.odds) : 'some');
  const back = [...new Set(backs.map(goal))].flatMap(to => { const all = [...new Set(backs.filter(b => goal(b) === to).map(odds))]; return all.length === 2 && !all.includes('some') ? [`${all.join(' and ')} to ${to}`] : all.map(o => `${o} to ${to}`); }).map((t, i) => spoken(i ? t : t.replace(/ to /, ' go back to ')));
  if (clocks.some(c => c.main.some(a => a.again))) note(`the round arrow is what is done again, on average${back.length ? `: ${kept(`${listed(back)}${level ? `, ${spoken(till(backs[0]))}` : ''}`)}` : ''}`);
  if (clocks.some(c => c.lanes.length)) note('what stands below the road is done at the same time');
  if (roads > 1) note('all rows have one scale', ...(wider ? ['only very short pieces are drawn wider'] : [])); else if (wider) note('very short pieces are drawn wider than they are');
  const gaps = [...new Set(R.paths.flatMap(p => p.untimed))]; if (gaps.length) note(`no time yet for ${listed(gaps)}`);
  const holes = [...new Set(R.paths.flatMap(p => p.unwaited))]; if (holes.length) note(`nobody knows how long the work waits before ${listed(holes)}`);
  // what nobody expects a time for, and still might miss: a machine that takes seconds
  const idle = k => R.paths.some(p => p.total && p.items.some(q => { const d = by[q.doer]; return d && (k ? AGENTS : ['system']).includes(d.kind) && (by[spot(q)] || {}).kind === 'step' && !p.items.some(o => o.ct && spot(o) === spot(q)); })), left = [idle(1) && 'agents', idle(0) && 'programs'].filter(Boolean); if (left.length) note(`${left.join(' and ')} without a time are left out`);
  if (notes.length) for (const t of wrap(ended(notes.join('. ') + '.'), 12, W - 2 * EDGE - 16, 500)) { s += text(EDGE, y + 4, t, 12, { c: mute }); y += 16.5; }
  return { svg: s, h: y + 12 };
}
// Behind a sum in which a time is missing: it is only the least that it can be
const late = ways => (ways.some(p => p.untimed.length || p.unwaited.length) ? '+' : '');
// A total beside others: 27h and not 1d 3h where one of them is shorter than a day, so that they compare at a glance
const near = (v, all) => { const t = all.filter(Boolean); return t.some(x => x < 1440) && Math.max(...t, v) < 5760 && v >= 1440 ? `${Math.round(v / 60)}h` : fmt(v); };
// What every step adds to the average run, once and by being done again: { id: { name, wait, ct, more, often: how often a run comes
// by, aside: how often it does while something else takes longer, and so adds nothing, long: { wait, ct } when it does, kinds: { wait,
// ct }, all the different times that takes on the ways that lead there } }
function adds(r) {
  const out = byId();
  for (const p of r.paths) for (const [, q] of named(p)) {
    const part = p.share ?? 1, o = out[spot(q)] ??= { name: q.name, wait: 0, ct: 0, more: 0, often: 0, aside: 0, long: { wait: 0, ct: 0 }, kinds: { wait: new Set(), ct: new Set() } }, once = (v, n) => (n > 1 ? v / n : v), wait = once(q.wait, q.turns), ct = once(q.ct, q.times);
    if (q.meanwhile) o.aside += part; else { o.wait += part * wait; o.ct += part * ct; o.more += part * (q.wait + q.ct - wait - ct); }
    o.often += part * Math.min(1, q.times || q.turns || 1); for (const [k, v] of [['wait', wait / Math.min(1, q.turns || 1)], ['ct', ct / Math.min(1, q.times || 1)]]) { o.long[k] = Math.max(o.long[k], v); if (v) o.kinds[k].add(fmt(v)); }
  }
  return out;
}
// What a change does to the average run, with the one or two steps that did most of it. That somebody knows a time now, or no longer
// does, is no change of the process
function shift(R, was, one) {
  const mean = r => r.average || (r.paths.length === 1 ? { total: r.main.total } : null), a = mean(was), b = mean(R), single = !was.average && !R.average; if (!a || !b || fmt(a.total) === fmt(b.total)) return '';
  const A = adds(was), B = adds(R), up = Math.sign(b.total - a.total), why = [], add = (by, say) => { if (say && up * by > 1e-6) why.push([up * by, say]); }, again = x => Object.values(x).reduce((t, o) => t + o.more, 0);
  const none = { wait: 0, ct: 0, often: 0, aside: 0, long: { wait: 0, ct: 0 }, kinds: { wait: new Set(), ct: new Set() } }, [old, now] = [was, R].map(r => { const open = new Set(r.paths.flatMap(p => [...p.untimed, ...p.unwaited])), here = new Set(r.paths.flatMap(p => p.items.map(spot))); return { open: id => open.has(r.names[id]), here: id => here.has(id) && none }; });
  for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) if (old.open(id) === now.open(id)) {
    const a = A[id] || old.here(id), b = B[id] || now.here(id), name = `“${(B[id] || A[id]).name}”`; if (!a || !b) { const o = a || b, t = fmt(o.long.wait + o.long.ct); add((b ? 1 : -1) * (o.wait + o.ct), b ? `${name} is new and takes ${t}` : `${name} is gone, which took ${t}`); continue; }
    const all = ['wait', 'ct'], same = all.filter(k => fmt(a.long[k]) === fmt(b.long[k])), rest = sum(same.map(k => b[k] - a[k])), shares = [pct(b.often, R.digits), pct(a.often, was.digits)];
    for (const k of all) if (!same.includes(k)) {
      const x = a.long[k], y = b.long[k], verb = k === 'ct' ? 'takes' : 'waits', by = b[k] - a[k], [p, q] = [a, b].map(o => o[k] / (o.often || 1)), mixed = [a, b].some(o => o.kinds[k].size > 1) || (y - x) * by < 0; // the ways that lead there differ
      add(by, !y ? `${name} no longer ${verb} ${fmt(x)}` : !x ? `${name} now ${verb} ${fmt(y)}` : mixed && (q - p) * by > 0 && fmt(p) !== fmt(q) ? `${name} ${verb} ${fmt(q)} on average, was ${fmt(p)}` : mixed ? '' : `${name} ${verb} ${fmt(y)}, was ${fmt(x)}`);
    }
    // as long as before, but more or fewer runs come by, or something else takes longer meanwhile
    if (shares[0] !== shares[1]) add(rest, `${shares[0]} of ${many(one)} come to ${name}, was ${shares[1]}`);
    else if (a.aside !== b.aside) { const t = fmt(sum(same.map(k => a.long[k]))); add(rest, rest < 0 ? `${name} now happens at the same time as other work and no longer adds ${t}` : `${name} no longer happens at the same time as other work, which adds ${t}`); }
  }
  const [x, y] = [again(A), again(B)]; add(y - x, y < .5 ? `nothing is done again, which took ${fmt(x)}` : x < .5 ? `what is done again takes ${fmt(y)}` : `what is done again takes ${fmt(y)}, was ${fmt(x)}`);
  const most = why.sort((a, b) => b[0] - a[0]).filter((w, i, all) => i < 2 && w[0] > all[0][0] * .5).map(w => w[1]), reason = most.length ? `The main reason${most.length > 1 ? 's' : ''}: ${most.join('; ')}.` : '';
  const said = (r, x) => near(x.total, [a.total, b.total]) + late(r.paths); return single ? reason : `On average ${said(was, a)} before, ${said(R, b)} after.${reason && ' ' + reason}`;
}
module.exports = { timeBlock, shift, called, beside, narrow, near, late, EDGE };
