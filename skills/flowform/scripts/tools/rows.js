// One time row for each way through the map, drawn on the clock: the longest chain of steps as one bar, what is done beside it in
// lanes below, and what is done again as one pale piece behind the steps that it repeats. Under the bar stand the steps with the
// times that their tiles have. With a run from before the change every row has two bars, before and after.
const { byId, linkKey } = require('./parse.js'), { fmt, labour, pct, many } = require('./time.js'), { n1, contrast } = require('./solid.js');
const { piece } = require('./pieces.js'), { text, width, wrap } = require('./type.js'), { rows: named, spot } = require('./diff.js');
const { face, hue, plank, pill, pillW, hatch, badge, bead, beadW, glyph, show, often, span, MARKED } = require('./nodes.js');
const EDGE = 32, mute = 'var(--mute)', narrow = W => W < 700; // a narrow page puts below each other what a wide one puts side by side
const beside = p => p.work > p.total - p.wait + .5; // more work than fits on the clock, because some of it is done side by side
const list = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '');

// ---- which ways, and which of them are alike ----
// The ways a run can go, each by itself or (fold) one per ending: { key: { p: the most common one, more: the others, share, … } }
const answer = (r, l) => ((l.label || 'other').length > 4 ? l.label || 'other' : `${r.names[l.from]} ${l.label || 'other'}`); // "yes" says nothing without its question
function ways(r, fold) {
  const out = byId(); if (!r) return out; const to = p => (p.end ? p.end.id : ''), twins = p => !fold && p.branches.length && r.paths.filter(q => to(q) === to(p)).length > 1;
  for (const p of r.paths) (out[to(p) + (twins(p) ? '|' + p.branches.map(l => `${l.from}>${l.label || l.to}`).join() : '')] ??= []).push(p);
  for (const k in out) { const all = out[k].sort((a, b) => (b === r.main) - (a === r.main) || b.mass - a.mass), p = all[0], sum = f => all.reduce((t, q) => t + q[f], 0); out[k] = { p, more: all.slice(1), said: twins(p) ? p.branches.map(l => answer(r, l)) : [], end: p.end, mass: sum('mass'), atMost: sum('atMost'), share: all.some(q => q.share == null) ? null : sum('share'), digits: r.digits }; }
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
  const odds = b => { const p = own(b.l).p ?? own(b.l).rework; if (p) return p; for (let id = b.from, n = 0; n < 50; n++) { const into = way.segments.filter(s => s.to === id), l = into.length === 1 && (into[0].first || into[0].l); if (!l) return; if (by[into[0].from].kind === 'gate') return own(l).p; id = into[0].from; } };
  let out = [];
  for (const b of way ? way.backs : []) {
    const near = (id, a, z) => { const seen = new Set([id]); for (const x of seen) for (const s of way.segments) if (s[a] === x) seen.add(s[z]); return seen; }, behind = near(b.from, 'to', 'from');
    const r = { on: new Set([...near(b.to, 'from', 'to')].filter(x => behind.has(x))), odds: [odds(b)].filter(Boolean) }, same = out.filter(o => [...o.on].some(x => r.on.has(x)));
    out = [...out.filter(o => !same.includes(o)), { on: new Set([...same.flatMap(o => [...o.on]), ...r.on]), odds: [...same.flatMap(o => o.odds), ...r.odds] }];
  }
  return out;
}
// { list: one entry for each step, main: its pieces in one chain, lanes: what is done meanwhile, total }. A piece is { r, v: minutes,
// at: minutes after the start, wait }, or for what is done again { again: the steps, v, at }.
function clock(p, loops) {
  const list = named(p).map(([id, q]) => {
    // work has waits of its own inside a map that stands behind a step; what the step itself waits comes before it
    const loop = loops.find(o => o.on.has(spot(q))), once = n => (!loop ? 1 : n > 1 ? 1 / n : n < 1 ? 0 : 1), inside = q.inside > 0 && q.inside < q.wait - 1e-6 ? q.inside * once(q.turns) : 0, wait = q.wait * once(q.turns) - inside, ct = q.ct * once(q.times);
    return { id, q, loop, wait, ct, inside, long: wait + ct + inside, more: q.wait + q.ct - wait - ct - inside };
  }), chain = list.filter(r => !r.q.meanwhile), main = [], lanes = []; let t = 0;
  const lay = (to, r, at) => { for (const [v, wait] of r.q.waitAfter ? [[r.ct], [r.wait, 1]] : [[r.wait, 1], [r.ct], [r.inside, 1]]) if (v > 1e-9) { to.push({ r, v, at, wait }); at += v; } return at; };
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
// Where each minute lies on the page: `px` for one of them, and nothing so short that nobody could see it. `least` says how wide a
// piece has to be, `most` how wide all may be together. Returns { at: minute -> x, w, wider: some pieces had to grow }.
function scale(c, px, most, least) {
  const all = [...c.main, ...c.lanes.flat()], r6 = v => Math.round(v * 1e6) / 1e6, cuts = [...new Set([0, c.total, ...all.flatMap(a => [a.at, a.at + a.v])].map(r6))].sort((a, b) => a - b), steps = cuts.slice(1).map((v, i) => v - cuts[i]);
  const some = Math.min(1, most * .5 / (all.reduce((t, a) => t + least(a), 0) || 1)), need = steps.map((d, i) => Math.max(0, ...all.filter(a => a.at < cuts[i] + d / 2 && a.at + a.v > cuts[i] + d / 2).map(a => least(a) * some * d / a.v)));
  let w = steps.map((d, i) => Math.max(d * px, need[i])); const sum = l => l.reduce((t, v) => t + v, 0), over = sum(w) - most, slack = w.map((v, i) => v - need[i]);
  if (over > 0) w = sum(slack) >= over ? w.map((v, i) => v - slack[i] * over / sum(slack)) : w.map(v => v * most / sum(w));
  const at = m => { let x = 0; m = r6(m); for (let i = 0; i < w.length; i++) { if (m >= cuts[i + 1]) x += w[i]; else return x + w[i] * Math.max(0, m - cuts[i]) / steps[i]; } return x; };
  return { at, w: sum(w), wider: steps.some((d, i) => need[i] > d * px + 1) };
}

const MINI = { person: .29, role: .29, external: .29, agent: .27, supervisor: .27, system: .25, store: .3, knowledge: .3, model: .25, item: .27 };
const HIGH = 15, LANE = 18; // a bar, and from one bar to the lane below it
function timeBlock(k, { R, title, hl = {} }, W, unit, { by, crew = {}, at = {}, on = {}, status: S = {}, way, old }, was) {
  const one = unit || 'run', name = title || `Time for one ${one}`;
  if (![R, was].some(r => r && r.paths.some(p => p.steps.length))) return { svg: text(EDGE, 32, `${name}: no times yet`, 14, { w: 700, c: mute }), h: 50 };
  // ---- which ways: the same way before and after stands together, few enough to read ----
  const fold = [R, was].some(r => r && r.paths.length > 5), after = ways(R, fold), before = ways(was, fold); pair(before, after); const rows = alike([...new Set([...Object.keys(after), ...Object.keys(before)])].map(k => ({ now: after[k], was: before[k], end: (after[k] || before[k]).end })));
  const size = r => Math.max(r.now ? r.now.mass : 0, r.was ? r.was.mass : 0), first = r => !!r.now && r.now.p === R.main; rows.sort((a, b) => first(b) - first(a) || size(b) - size(a));
  const merged = together(rows), shown = merged.slice(0, merged.length > 6 ? 5 : 6), rest = merged.slice(shown.length).flatMap(r => r.ends), wide = rows.length > 1, same = r => !!(r.now && r.was) && told(r.now.p) === told(r.was.p), two = !!was && !shown.every(same), slim = narrow(W), x0 = EDGE + (wide && !slim ? 236 : 0) + (two ? 54 : 0), room = W - x0 - EDGE;
  const loops = [rounds(way, by, R), rounds(was ? old : null, by, was)], times = new Map(), onClock = (p, now) => { if (!times.has(p)) times.set(p, clock(p, loops[now || !was ? 0 : 1].map(o => ({ ...o })))); return times.get(p); };
  // ---- heading ----
  let s = text(EDGE, 32, name, 16, { w: 800 }), y = 58, wider = false; const guess = R.guessed || (was && was.guessed); let hx = EDGE + width(name, 16, 800) + 14;
  if (guess) { const t = 'Includes estimates to confirm', w = pillW(t); s += pill(hx + w / 2, 18, t, { ink: mute }); hx += w + 14; }
  const [from] = shown[0].now && !was && !wide ? shown[0].now.p.items : [], begin = from && by[from.from || from.to], ends = begin && shown[0].end, tale = ends && `from “${begin.name}” to “${ends.name}”`; if (tale && hx + width(tale, 13) < W - EDGE) s += text(hx - 4, 32, tale, 13, { c: mute });
  for (const t of was ? wrap(two ? shift(R, was, one) : 'The change does not touch the times.', 13, W - 2 * EDGE, 500) : []) { s += text(EDGE, y - 2, t, 13, { c: mute }); y += 18; }
  // ---- one way, one run: the bar and its steps ----
  // A step has the number and the colour that it has on the map. In a picture of a change the colour says what became of it.
  const noOf = q => { const i = spot(q); return (i === q.from ? on[q.key] || at[i] : at[i] || on[q.key]) || ''; }, whoOf = q => crew[spot(q)] || crew[q.doer];
  const colour = (q, st) => (was ? MARKED[st] || MARKED.same : by[q.doer] ? (by[q.doer].kind === 'step' ? '#4a5062' : hue(by[q.doer], whoOf(q))) : hue({ kind: q.kind }));
  const said = p => (!p.work ? (p.wait ? 'all of it waiting' : '') : !(p.wait || beside(p)) ? '' : beside(p) ? `${labour(p.work)} of work in all` : `${labour(p.work)} of it work`);
  const tail = Math.max(slim ? 90 : 120, ...shown.flatMap(r => [r.now, r.was]).filter(q => q && q.p.total).map(({ p }) => 20 + width(fmt(p.total), 16, 800) + width(said(p), 12, 500))), longest = Math.max(1e-9, ...shown.flatMap(r => [r.now, r.was]).filter(Boolean).map(q => q.p.total));
  function bar(p, x, y, now) {
    if (!p.total) return { svg: text(x, y + 11, p.steps.length || !p.items.length ? 'no time' : 'no times yet', 12, { c: mute }), h: HIGH };
    const c = onClock(p, now), label = a => (now && a.r && !a.wait ? noOf(a.r.q) : ''), z = scale(c, (room - tail) * p.total / longest / (c.total || 1), room - tail, a => (a.wait ? 6 : a.again ? 17 : label(a) ? Math.max(14, width(label(a), 10.5, 800) + 6) : 6)); let out = ''; wider ||= z.wider;
    for (const [i, lane] of [c.main, ...c.lanes].entries()) for (const a of lane) {
      const l = x + z.at(a.at), w = z.at(a.at + a.v) - z.at(a.at), b = [n1(l), y + i * LANE, n1(Math.max(.8, w - (w > 5 ? 1.5 : .4))), HIGH], box = (f, [bx, by_, bw, bh] = b) => `<rect x="${bx}" y="${by_}" width="${bw}" height="${bh}" rx="${n1(Math.min(3.5, bw / 2))}" ${f}/>`, mid = l + b[2] / 2;
      if (a.wait) {
        const t = `waits ${fmt(a.v)}`, tw = width(t, 10.5, 600); out += box('fill="var(--card)"') + box(`fill="${hatch(k)}" stroke="var(--wait)" stroke-opacity=".55" stroke-width=".8"`);
        if (w > tw + 26) out += box('fill="var(--card)"', [n1(mid - tw / 2 - 7), b[1] + 1.5, n1(tw + 14), HIGH - 3]) + text(mid, b[1] + 11.2, t, 10.5, { w: 600, c: mute, a: 'middle' });
      } else if (a.again) {
        // in the colours of the steps that are done again
        out += box('fill="var(--card)"'); let q = l; for (const r of a.again) { const v = b[2] * r.more / a.v; out += `<rect x="${n1(q)}" y="${b[1]}" width="${n1(v)}" height="${HIGH}" fill="${colour(r.q, now && hl[r.id])}" fill-opacity=".3"/>`; q += v; }
        if (w > 14) out += glyph('again', mid, b[1] + HIGH / 2, 11, 'var(--ink)', 2);
      } else {
        const f = colour(a.r.q, now && hl[a.r.id]), no = label(a); out += box(`fill="${f}"`);
        if (no && w > width(no, 10.5, 800) + 4) out += text(mid, b[1] + 11.4, no, 10.5, { w: 800, c: contrast(f, '#ffffff') > 2.9 ? '#ffffff' : '#16171d', a: 'middle' });
      }
    }
    const t = fmt(p.total), end = x + z.w + 8; return { svg: out + text(end, y + 13, t, 16, { w: 800 }) + (said(p) ? text(end + 6 + width(t, 16, 800), y + 12.6, said(p), 12, { c: mute }) : ''), h: HIGH + c.lanes.length * LANE };
  }
  function steps(p, x, y, now) {
    const c = onClock(p, now), all = []; let cx = x, cy = y, deep = 1, out = '', till = 0;
    // a step that is only there for what is done again is told with it
    for (const [i, r] of c.list.entries()) { if (r.long > 1e-9) all.push({ r }); if (r.loop && r.loop.v && !c.list.slice(i + 1).some(o => o.loop === r.loop)) all.push({ again: r.loop, on: c.list.filter(o => o.loop === r.loop && o.more > 1e-9) }); }
    for (const [i, { r, again, on: rs }] of all.entries()) {
      const q = r && r.q, st = !now ? '' : r ? hl[r.id] || '' : (rs.map(o => hl[o.id]).find(Boolean) || ''), no = q && now ? noOf(q) : '', nw = no ? 2 * beadW(no, .62) + 6 : 0, a = q ? { ...(by[spot(q)] || {}).a, ...(now ? null : (S['o:' + spot(q)] || {}).raw) } : {}, some = r && !r.loop && q.times < .955 ? q.times : 1, wt = r && r.wait ? `waits ${fmt(r.wait / some)}` : '', ct = r ? (r.ct ? fmt(r.ct / some) : '') : `+${fmt(again.v < 1 ? again.v : Math.round(again.v))}`;
      const ww = wt ? pillW(wt, 1, 'clock') : 0, cw = ct ? width(ct, 12.4, 700) + (r ? 39 : 34) : 0, w = ww + cw + (ww && cw ? 4 : 0), nos = again ? rs.map(o => now && noOf(o.q)).filter(Boolean) : [];
      const nm = r ? [...wrap(q.name, 11.6, Math.max(w, 114) - nw, 500, 2), ...(some < 1 ? [`in ${pct(some)} of ${many(one)}`] : []), ...often(a, 1), ...(r.inside ? [`waits ${fmt(r.inside / some)} inside`] : [])] : [`${list(again.odds.map(show)) || 'some'} redone`, ...(nos.length ? [`${span(nos)} again`] : [])], full = Math.max(w, ...nm.map(t => nw + width(t, 11.6, 500)));
      // one after the other, or at the same time as what stands before it
      const along = i && r && q.begin < till - 1e-6; till = r ? Math.max(along ? till : 0, q.over) : till;
      if (i) { if (cx + 14 + full > x + room) { cx = x; cy += Math.max(54, 38 + deep * 13.6); deep = 1; out += along ? text(cx - 12, cy + 15.5, '+', 14, { w: 700, c: 'var(--flow3)' }) : ''; } else { out += along ? text(cx + 1, cy + 15.5, '+', 14, { w: 700, c: 'var(--flow3)' }) : `<path d="M${n1(cx + 2)},${n1(cy + 6)}l5,5l-5,5" fill="none" stroke="var(--flow3)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`; cx += 15; } }
      if (wt) out += pill(cx + ww / 2 + (q.waitAfter ? cw + 4 : 0), cy + 1.5, wt, { icon: 'clock', line: 'var(--wait)', over: hatch(k) });
      if (ct && r) {
        const l = cx + (ww && !q.waitAfter ? ww + 4 : 0), d = by[q.doer], kind = d ? d.kind : q.kind, who = d && whoOf(q);
        out += plank(l, cy + 1, cw, 24, 6, `fill="${k.linear([[0, 'var(--side)'], [1, 'var(--side2)']])}"`) + plank(l, cy - 1, cw, 23, 6, 'fill="var(--card)" stroke="var(--edge)" stroke-width=".8"') +
          k.stamp(`mini${d ? d.id : kind}${who && who.hat ? who.hat.job : ''}`, () => piece(k, kind, d && face(d, who), { ...(d ? d.a : {}), holders: 1 }), l + 15, cy + 17, MINI[kind] || .26) + text(l + 31, cy + 14.8, ct, 12.4, { w: 700 });
      } else if (ct) out += plank(cx, cy - 1, cw, 24, 6, 'fill="var(--card)" fill-opacity=".55" stroke="var(--flow3)" stroke-opacity=".7" stroke-width=".9" stroke-dasharray="3.5 3"') + glyph('again', cx + 14, cy + 11, 13, 'var(--mute)', 2) + text(cx + 25, cy + 15, ct, 12.4, { w: 700, c: mute });
      if (st) out += badge(cx + w - 1, cy + 1, st, 6.5);
      if (no) out += bead(cx + nw / 2 - 3, cy + 34.4, no, !was ? colour(q) : S['n:' + spot(q)] ? `var(--${S['n:' + spot(q)]})` : S['l:' + q.key] === 'added' && on[q.key] ? 'var(--added)' : 'var(--same)', .62);
      nm.forEach((t, j) => { out += text(cx + 1 + nw, cy + 38 + j * 13.6, t, 11.6, { c: mute }); }); deep = Math.max(deep, nm.length); cx += full + 10;
    }
    return { svg: out, h: cy - y + Math.max(46, 30 + deep * 13.6) };
  }
  for (const [i, r] of shown.entries()) {
    let tall = 0; const y0 = y, of = q => (q.share == null ? (q.atMost < .995 ? `share unknown, at most ${pct(q.atMost, q.digits)}` : 'share unknown') : `${pct(q.share, q.digits)} of ${many(one)}`);
    if (i) { s += `<path d="M${EDGE},${n1(y - 13)}H${W - EDGE}" stroke="var(--line)" stroke-width="1"/>`; }
    if (wide) {
      const several = r.ends.length > 1, room = slim ? W - 2 * EDGE - 40 : 188; let h = 0;
      for (const e of r.ends) {
        const st = e.end ? e.end.status : 'done', a = e.now && of(e.now), b = e.was && of(e.was), said = !was ? a : !e.now ? `${b} before, none now` : !e.was ? `${a}, new` : a === b ? a : `${a}, was ${e.was.share == null ? 'unknown' : pct(e.was.share, e.was.digits)}`, nm = wrap(e.name, 13.5, room, 700, 2);
        s += k.stamp(`end${st}`, () => piece(k, e.end ? 'end' : 'trigger', null, { status: st }), EDGE + 14, y + h + (several ? 20 : 26), several ? .36 : .46) + nm.map((t, j) => text(EDGE + 38, y + h + 12 + j * 16, t, 13.5, { w: 700 })).join('') + text(EDGE + 38, y + h + 12 + nm.length * 16, said, 12, { c: mute });
        h += nm.length * 16 + (several ? 26 : 24);
      }
      tall = h; if (slim) y += h;
    }
    for (const [q, tag] of !was || same(r) ? [[r.now, two ? 'Same' : '']] : [[r.was, 'Before'], [r.now, 'After']]) {
      if (tag) s += text(x0 - 54, y + 11.6, tag, 12, { w: 700, c: tag === 'After' ? 'var(--ink)' : mute });
      if (!q) { s += text(x0, y + 11.6, tag === 'Before' ? 'did not exist' : 'does not happen any more', 12.4, { c: mute }); y += 26; continue; }
      const p = q.p, b = bar(p, x0, y, tag !== 'Before'); s += b.svg; y += b.h + 11;
      if (p.steps.length) { const t = steps(p, x0, y, tag !== 'Before'); s += t.svg; y += t.h; }
      if (p.marks.length) { s += text(x0, y + 11, p.marks.map(q => `${q.name} after ${fmt(q.at)}`).join(' · '), 12, { w: 700, c: 'var(--ink)' }); y += 22; }
      const more = q.more.filter(w => w.total && fmt(w.total) !== fmt(p.total)); if (more.length) { const lo = fmt(Math.min(...more.map(w => w.total))), hi = fmt(Math.max(...more.map(w => w.total))), n = more.length; s += text(x0, y + 8, `The most common way is shown. ${n === 1 ? 'Another one takes' : `${n} others take`} ${lo === hi ? lo : `${lo} to ${hi}`}.`, 12, { c: mute }); y += 19; }
      y += 4;
    }
    y = Math.max(y, y0 + (slim ? 0 : tall + 4)) + 20;
  }
  // ---- what the rows leave out, and how to read them ----
  const all = shown.flatMap(r => [r.now, r.was]).filter(Boolean).map(q => q.p), pieces = [...times.values()].flatMap(c => c.main), bars = shown.reduce((t, r) => t + (!was || same(r) ? 1 : [r.now, r.was].filter(Boolean).length), 0), notes = [`${bars > 1 ? 'all bars have one scale, and hatched' : 'hatched'} is waiting`], share = rest.reduce((t, r) => t + (r.now ? r.now.mass : 0), 0);
  if (!all.some(p => p.wait)) notes[0] = bars > 1 ? 'all bars have one scale' : '';
  if (rest.length) notes.unshift(`${rest.length} more ${fold ? 'endings' : 'ways'}, ${pct(share, R.digits)} together: ${rest.map(r => r.name).join(', ')}`);
  if (pieces.some(a => a.again)) notes.push('pale is what is done again, on average');
  if ([...times.values()].some(c => c.lanes.length)) notes.push('what stands below a bar is done at the same time');
  if (wider) notes.push('very short pieces are drawn wider than they are');
  const gaps = [...new Set(R.paths.flatMap(p => p.untimed))]; if (gaps.length) notes.push(`no time yet for ${list(gaps)}`);
  if (notes.some(Boolean)) for (const t of wrap(notes.filter(Boolean).map(t => t[0].toUpperCase() + t.slice(1)).join('. ') + '.', 12, W - 2 * EDGE - 16, 500)) { s += text(EDGE, y + 4, t, 12, { c: mute }); y += 16.5; }
  return { svg: s, h: y + 12 };
}
// In a picture of a change the average can move the other way than the usual run does, so it comes with its reason: the ending
// that moved it most, by how often it happens or by how long it takes.
function shift(R, was, one) {
  if (!R.average || !was.average || fmt(R.average.total) === fmt(was.average.total)) return '';
  const before = ways(was, true), after = ways(R, true), mean = q => [q.p, ...q.more].reduce((t, p) => t + p.total * p.share, 0) / (q.share || 1), up = Math.sign(R.average.total - was.average.total), ends = [...new Set([...Object.keys(before), ...Object.keys(after)])].map(k => { const a = before[k], b = after[k], s = [a ? a.share : 0, b ? b.share : 0], t = [mean(a || b), mean(b || a)]; return { a, b, t, often: (s[1] - s[0]) * (t[0] + t[1]) / 2, long: (t[1] - t[0]) * (s[0] + s[1]) / 2 }; });
  const [q] = ends.filter(e => !(e.b || e.a).end || (e.b || e.a).end.status === 'done').sort((x, y) => up * (y.often + y.long) - up * (x.often + x.long)), end = q && (q.b || q.a).end, name = `“${end ? end.name : 'Runs to the end'}”`;
  const why = !q || up * (q.often + q.long) <= 0 ? '' : !q.a ? `${name} is new and takes ${fmt(q.t[1])}` : !q.b ? `${name} is gone, which took ${fmt(q.t[0])}` : up * q.often > up * q.long ? `${pct(q.b.share, q.b.digits)} of ${many(one)} now end in ${name}, was ${pct(q.a.share, q.a.digits)}` : `${name} takes ${fmt(q.t[1])}, was ${fmt(q.t[0])}`;
  return `On average ${fmt(was.average.total)} before, ${fmt(R.average.total)} after.${why ? ` The main reason: ${why}.` : ''}`;
}
module.exports = { timeBlock, shift, beside, narrow, EDGE };
