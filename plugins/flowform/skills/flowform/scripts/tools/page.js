// What stands around the picture: the title with the numbers people ask for first, the legend, and the whole map in words for people
// who hear it instead of seeing it. The time rows are in rows.js, the agents one by one in cast.js.
const { linkKey, byId } = require('./parse.js'), { each } = require('./path.js'), { fmt, labour, money, pct, many, volume, people } = require('./time.js'), { n1 } = require('./solid.js');
const { piece, coin, cards } = require('./pieces.js'), { LINE, look, sample, crossing } = require('./lines.js'), { text, width, wrap, esc } = require('./type.js'), { spoken, kept, ended, listed, between } = require('./tongue.js');
const { pill, pillW, badge, bead, beadW, plus, placeTag, placeOf, takes, pause, ago, show, pick, span, risky, unbound, gear, token, FREE, KIND, ENDNAME, STATUS, MARKED } = require('./nodes.js'), { beside, narrow, near, late, EDGE } = require('./rows.js'), { using } = require('./words.js');
const mute = 'var(--mute)';
const good = R => R.paths.filter(p => !p.end || p.end.status === 'done');

// ---- title on the left, numbers on the right. was: the run before the change, when there is one ----
function numbers(g, R, was) {
  const m = R.main, one = many(g.unit || 'run'), v = volume(g.volume, g.unit), out = [], pair = (f, a = was, b = R) => (a ? (f(a) === f(b) ? f(b) : `${f(a)} → ${f(b)}`) : f(b)), time = f => { const all = [was, R].filter(Boolean).map(f); return x => near(f(x), all); };
  const span = good(R).map(p => p.total), lo = fmt(Math.min(...span)), hi = fmt(Math.max(...span)), open = span.length > 1 && m.share == null && lo !== hi;
  // while some steps have no time yet, what the others take is only the least that it can be
  const least = ways => (ways.some(p => p.untimed.length) ? '+' : ''), gaps = m.untimed.length, holes = m.unwaited.length;
  const p = was && was.main.share, other = p != null && m.share != null && Math.abs(p - m.share) > .095 ? `, was ${pct(p, was.digits)}` : ''; // how many went that way before the change
  if (m.total || (was && was.main.total)) out.push([open && !was ? `${lo} to ${hi}${late([m])}` : pair(x => time(q => q.main.total)(x) + late([x.main])), (R.paths.length > 1 && m.share != null ? `for ${pct(m.share, R.digits)} of ${one}` : 'from start to finish') + other + (gaps ? `, ${gaps === 1 ? 'one step has' : `${gaps} steps have`} no time yet` : holes ? `, ${holes === 1 ? 'one wait is' : `${holes} waits are`} unknown` : R.guessed || (was && was.guessed) ? ', estimated' : '')]);
  // what the map marks as a milestone matters more than the end
  for (const q of m.marks.slice(0, 2)) { const old = was && was.main.marks.find(o => o.name === q.name); out.push([old && fmt(old.at) !== fmt(q.at) ? [old, q].map(o => near(o.at, [old.at, q.at])).join(' → ') : fmt(q.at), `until ${q.name}`]); }
  const mean = x => (x && x.average ? time(q => (q.average ? q.average.total : 0))(x) : ''), usual = pair(time(x => x.main.total)); if (!open && mean(R) && (!was || mean(was)) && pair(mean) !== usual) out[/→/.test(pair(mean)) && !/→/.test(usual) ? 'unshift' : 'push']([pair(x => mean(x) + late(x.paths)), 'on average, waiting included']); // the news comes first
  else if (!was && m.work && (m.wait || beside(m))) {
    // whose work it is, where agents or programs have a part in it that nobody gives a time for
    const by = byId(g.nodes), theirs = Math.abs(m.work - m.staff) < 1e-6 && m.items.some(x => by[x.doer] && !['person', 'role'].includes(by[x.doer].kind));
    out.push([labour(m.work) + least([m]), beside(m) ? 'of work in all, some of it side by side' : theirs ? "of that is people's work" : 'of that is work']);
  }
  const hours = x => { const t = people(x) * v.month / 60; return `${v.about ? '~' : ''}${t < 10 ? +t.toFixed(1) : Math.round(t)}h`; };
  if (v && people(R) != null && (!was || people(was) != null) && (people(R) || (was && people(was)))) out.push([pair(x => hours(x) + (v.about ? '' : least(x.paths))), "of your people's work a month"]);
  // the ways can differ in what they cost and bring in, and then no single run has this sum
  const both = [was, R].filter(Boolean); for (const what of ['cost', 'income']) { const sum = x => (x.weighed ? money(x.expected[what]) : ''), mixed = both.some(x => new Set(x.paths.map(p => JSON.stringify(p[what]))).size > 1); if (R.weighed && (!was || was.weighed) && (sum(R) || (was && sum(was)))) out.push([pair(x => (sum(x) || '0') + (what === 'cost' && x.paths.some(p => p.unpriced.length) ? '+' : '')), `${mixed ? 'average ' : ''}${what} per ${g.unit || 'run'}`]); }
  // what gets lost is called by its name, as long as there is only one way to get lost. Where nobody knows how often some of it gets
  // lost, the rest is the least that it can be
  const dead = p => p.end && p.end.status === 'dropped', lost = x => ({ open: x.finishes == null, p: +(x.finishes == null ? x.paths.filter(dead).reduce((s, p) => s + (p.share || 0), 0) : 1 - x.finishes).toFixed(6) }), names = [...new Set(both.flatMap(x => x.paths).filter(p => dead(p) && p.share !== 0).map(p => p.end.name))], named = `end as “${names[0]}”`;
  const now = lost(R), old = was ? lost(was) : now, say = x => { const q = lost(x); return q.open && !q.p ? 'unknown' : pct(q.p, x.digits) + (q.open ? '+' : ''); };
  // green when it is less than before, red when it is more, and neither when nobody can tell
  if ((!now.open || now.p) && (now.p || old.p || old.open)) out.push([pair(say), names.length === 1 && width(named, 12, 500) < 210 ? named : 'dropped, never finished', !now.open && now.p < old.p ? 'added' : (old.open || now.open) && was && !(now.p > old.p && !old.open) ? 'ink' : now.p ? 'lost' : 'added']);
  return out;
}
// Facts with a dot between them, in so many lines at most. One that has no room is left out as a whole, for “no longer…” says nothing,
// and three dots at the end say that there is more on the tile
function dotted(t, w, most) {
  const all = t.split(' · '), lines = n => wrap(kept(all.slice(0, n).join(' · ') + (n < all.length ? ' · …' : '')), 13, w, 500); let n = all.length; while (n > 1 && lines(n).length > most) n--;
  return n > 1 ? lines(n) : wrap(t, 13, w, 500, most);
}
// news: what gist() says of a picture of a change
function header(g, R, W, was, news) {
  const state = news ? ['What changes', 'drill'] : { 'as-is': ['As it works today', 'system'], proposed: ['Proposed', 'drill'] }[g.state] || (g.state ? [g.state, 'system'] : null);
  const say = numbers(g, R, was).map(([v, l, c], i) => { const z = i ? 20 : 27; return { v, l, z, c: `var(--${c || 'ink'})`, w: Math.max(width(v, z, 800), width(l, 12, 500)) }; }), halves = q => q.v.match(/^(.* → )(.*)$/) || [0, '', q.v], figure = (q, x, y) => { const [, was, now] = halves(q); return (was ? text(x, y, was.trim(), q.z, { w: 800, c: 'var(--same)' }) : '') + text(x + (was ? width(was, q.z, 800) : 0), y, now, q.z, { w: 800, c: q.c }) + text(x, y + 19, q.l, 12, { c: mute }); };
  let s = '', x = W - EDGE; const beside = !narrow(W) && W - 2 * EDGE - say.reduce((t, q) => t + q.w + 30, 0) > 260;
  if (beside) for (const q of say.slice().reverse()) { s += figure(q, x - q.w, 44); x -= q.w + 30; }
  const name = wrap(g.title || 'Process map', 24, x - EDGE - 8, 800, 2); let y = 42; for (const t of name) { s += text(EDGE, y, t, 24, { w: 800 }); y += 28; }
  y -= 28; let hx = EDGE;
  if (state || g.volume) y += 18;
  if (state) { const w = pillW(state[0]); s += pill(EDGE + w / 2, y - 6, state[0], { fill: `var(--${state[1]})`, ink: 'var(--card)', line: `var(--${state[1]})` }); hx += w + 10; }
  if (g.volume) {
    // on a phone it stands under the state when there is not enough room beside it
    const slim = narrow(W), fits = !slim || wrap(g.volume, 13, W - EDGE - hx, 500, 3).length < 3; if (!fits) { hx = EDGE; y += 23; }
    const room = slim ? W - EDGE - hx : x - hx + 24, v = wrap(g.volume, 13, Math.max(140, room), 500, fits && (slim || room > 260) ? 2 : 3); v.forEach((t, i) => { s += text(hx, y + 8 + i * 17, t, 13, { c: mute }); }); y += (v.length - 1) * 17;
  }
  if (!beside && say.length) {
    let x = EDGE; y += 50; const room = W - 2 * EDGE + 4;
    for (const q of say) {
      if (x > EDGE && x + q.w > W - EDGE + 4) { x = EDGE; y += 50; }
      if (q.w <= room) { s += figure(q, x, y); x += q.w + 28; continue; }
      // too long for a phone, as in a language with long words: what was and what is now have lines of their own
      const [, was, now] = halves(q), lines = [[was.trim(), 'var(--same)'], [now, q.c]].flatMap(([t, c]) => wrap(t, q.z, room, 800).map(t => [t, c])), under = wrap(q.l, 12, room, 500);
      for (const [i, [t, c]] of lines.entries()) { if (i) y += q.z * 1.16; s += text(EDGE, y, t, q.z, { w: 800, c }); }
      under.forEach((t, i) => { s += text(EDGE, y + 19 + i * 16, t, 12, { c: mute }); }); y += (under.length - 1) * 16; x = W;
    }
    y += 14;
  }
  if (news && news.length) {
    // a line for everything with something to say; mere names stand side by side
    y += beside ? 34 : 38; const slim = narrow(W), left = EDGE + (slim ? 23 : 96), end = W - EDGE;
    for (const [st, what, items] of news) {
      s += badge(EDGE + 8, y - 4.4, st, 8) + text(EDGE + 23, y, what, 13, { w: 700 }); if (slim) y += 19;
      let x = left, alone = false; for (const { no, name, kind, say: told } of items) {
        const say = told && spoken(told); // it is cut here, so it has to be finished
        const nw = no ? 2 * beadW(no, .6) + 7 : 0, tail = kind ? 6 + width(kind, 13, 500) : 0, above = name ? wrap(name, 13, end - left - nw - tail, 700, 3) : [], nm = above.pop() || '', bw = nm ? width(nm, 13, 700) + tail + 8 : 0, bold = { w: 700, c: st === 'removed' ? mute : undefined };
        if (x > left && (say || alone || above.length || x + nw + bw > end)) { x = left; y += 19; } alone = !!say || above.length > 0;
        if (no) s += bead(x + nw / 2 - 3, y - 4.4, no, `var(--${st === 'risk' ? 'lost' : st})`, .6); for (const t of above) { s += text(x + nw, y, t, 13, bold); y += 17; }
        if (nm) s += text(x + nw, y, nm, 13, bold) + (tail ? text(x + nw + width(nm, 13, 700) + 6, y, kind, 13, { c: mute }) : ''); x += nw + bw;
        if (say) { const room = end - x, trim = t => kept(t.replace(/^· | ·$/g, '')), first = room > 120 || !nm ? wrap(say, 13, room, 500)[0] : '', more = trim(say.slice(first.length).trim()), under = more ? dotted(more, end - left - nw, slim ? 4 : 2) : []; s += first ? text(x, y, trim(first), 13) : ''; for (const t of under) { y += 17; s += text(left + nw, y, trim(t), 13); } } else x += 12;
      }
      y += 23;
    }
    y -= 10;
  }
  return { svg: s, h: Math.max(84, y + 26) };
}
// What a change comes down to: what to look at twice, what is new, what is different and what is gone, as [status, word,
// [{ no, name, kind, say }]]. What several steps have in common is said once, and a way is only worth a word when it is between two
// who were there before and still are.
const cap = t => t.replace(/^[a-z]/, c => c.toUpperCase()), several = t => t.replace(/^(no longer )?(use|wait|cost)s\b/, '$1$2'); // of several steps: "use the login of Noa"
function gist(g, nodes, ctx) {
  const { status: S, at, by, way } = ctx, no = n => at[n.id] || '999', brief = id => (at[id] ? `step ${at[id]}` : `“${by[id].name}”`), stays = id => !['added', 'removed'].includes(S['n:' + id]) && nodes.includes(by[id]), low = t => t.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase());
  // an agent that nobody knew before is introduced where it takes over
  const who = n => { const p = by[n.a.by]; return p && p.name + (S['n:' + p.id] === 'added' && ['agent', 'supervisor'].includes(p.kind) ? ', a new agent' : ''); };
  // what is said about one of them: first who does it, then what they work with and by, then the numbers
  const facts = { risk: n => risky(S['r:' + n.id]), added: n => { const now = takes(n, ctx); return n.kind !== 'step' ? [] : [who(n) && `by ${who(n)}`, now.work, now.wait && pause(now.wait), now.price].filter(Boolean); }, removed: () => [],
    changed: n => {
      const was = S['o:' + n.id] || {}, now = takes(n, ctx), then = (k, t, what) => k in was && t && `${t}, ${ago(was[k], what)}`;
      return [was.name && `was “${was.name}”`, was.who && who(n) && `now by ${who(n)}, was ${was.who}`, was.limits != null && (unbound(ctx.known[n.id].limits) || `limits now “${ctx.known[n.id].limits}”${was.limits ? `, were “${was.limits}”` : ''}`), ...(S['d:' + n.id] || '').split('\n'), then('work', now.work, 'time') || (was.work && `was ${was.work}`), then('wait', now.wait && pause(now.wait), 'wait') || (was.wait && !now.wait && pause(was.wait, true)), then('price', now.price, 'cost')].filter(Boolean);
    } };
  const path = l => (l.from === l.to ? `second round of ${brief(l.to)}` : `way ${l.type === 'rework' ? 'back ' : ''}from ${brief(l.from)} to ${brief(l.to)}`), ways = {
    risk: l => ({ name: `the ${path(l)}`, say: risky(S['r:' + linkKey(l)]).join(' · ') }),
    changed: l => { const what = S['w:' + linkKey(l)]; return what && { name: l.label ? `“${l.label}”${by[l.from].kind === 'gate' ? ` to “${by[l.from].name}”` : ''}` : `the ${path(l)}`, say: l.a.p && /^was [~\d]/.test(what) ? `now ${show(l.a.p)}, ${what}` : what }; },
    // the same way out leads elsewhere now
    moved: l => ({ name: by[l.from].kind === 'gate' ? `“${l.label}” to “${by[l.from].name}”` : `the way from ${brief(l.from)}`, say: `now leads to ${brief(l.to)}, before to ${brief(way.moved[linkKey(l)].to)}` }),
    added: (l, now = 'now', a = 'a') => ({ name: by[l.from].kind === 'gate' && l.label ? `“${l.label}” ${now} leads ${l.type === 'rework' ? 'back ' : ''}to ${brief(l.to)}` : ['reads', 'writes'].includes(l.type) ? `${brief(l.from)} ${now} ${l.type === 'reads' ? 'reads' : 'writes to'} ${brief(l.to)}` : `${a} ${path(l)}` }),
    removed: l => ways.added(l, 'no longer', 'the') };
  return ['risk', 'added', 'changed', 'removed'].map(st => {
    const here = (t, k) => (st === 'risk' ? !!S['r:' + k] : S[t + k] === st), says = new Map(nodes.filter(n => here('n:', n.id)).sort((a, b) => no(a).localeCompare(no(b), 'en', { numeric: true })).map(n => [n, facts[st](n)])), on = [...says.keys()].filter(n => st !== 'changed' || !S['r:' + n.id] || says.get(n).length), all = new Map(), names = new Map();
    for (const n of on) if (at[n.id] && st !== 'added') for (const t of says.get(n)) all.set(t, [...(all.get(t) || []), n]);
    const same = [...all].filter(([, l]) => l.length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 3), more = n => says.get(n).filter(t => !same.some(q => q[0] === t));
    for (const [t, l] of same) { const name = cap(span(l.map(n => at[n.id]), Object.values(at))); names.set(name, [...(names.get(name) || []), several(t)]); }
    const alone = on.filter(n => more(n).length || !same.some(q => q[1].includes(n))).map(n => ({ no: at[n.id], name: n.name, kind: st === 'added' && n.kind !== 'step' ? { gate: 'a question', end: 'an end', trigger: 'a start' }[n.kind] || low(KIND[n.kind]) : '', say: more(n).join(' · ') }));
    const say = [...[...names].map(([name, l]) => ({ name, say: l.join(' · ') })), ...alone, ...[...g.links.filter(l => here('l:', linkKey(l)) && (st === 'risk' || (stays(l.from) && stays(l.to))) && !way.swapped.includes(linkKey(l)) && !way.moved[linkKey(l)]).map(l => ways[st](l)), ...(st === 'changed' ? g.links.filter(l => way.moved[linkKey(l)]).map(ways.moved) : [])].filter(Boolean).map(q => ({ ...q, name: cap(q.name) }))], most = 7;
    return say.length && [st, { risk: 'Risk', added: 'New', changed: 'Changed', removed: 'Gone' }[st], say.length > most ? [...say.slice(0, most - 1), { say: `and ${say.length - most + 1} more, marked on the map` }] : say];
  }).filter(Boolean);
}

// What to look at twice in a change, in words, each thing once with all the places it holds for
function risks(g, nodes, S, name = id => byId(g.nodes)[id].name, say = t => t) {
  const all = new Map();
  for (const [k, where] of [...nodes.map(n => [n.id, name(n.id)]), ...g.links.map(l => [linkKey(l), between(name(l.from), name(l.to))])]) for (const t of risky(S['r:' + k])) all.set(t, [...(all.get(t) || []), where]);
  return [...all].map(([t, where]) => `${say(t)} (${where.join(', ')})`);
}

// ---- only what this map uses and does not already say in words ----
function legend(g, nodes, links, ctx, W, k, { said = 0 } = {}) {
  const { status: S, crew, known, way, by, R, apart, place, opt } = ctx, items = [], roads = links.filter(q => q.road && !q.quiet);
  const news = ['added', 'changed'].filter(s => Object.values(S).includes(s)), some = n => cards(k, news.length ? [MARKED.same, MARKED[news[0]]] : ['#cc7a00', '#db3a8c'], 4, n, true, 10 + (n - 1) * 2, 10.5, .55);
  const mean = news.map(s => ({ added: 'green when it is new', changed: 'blue when it changed' }[s])).join(', '), whole = `the work: each step fills in a line${mean && `, ${mean}`}`, fits = 26 + width(whole, 12.2, 500) <= W - 2 * EDGE + 4;
  if (roads.some(q => by[q.from].kind !== 'gate')) items.push(...(fits ? [whole] : ['the work: each step fills in a line', mean]).map(t => [t, 26, some(1)]));
  if (roads.some(q => q.row)) items.push(['work that waits: more cards, a longer wait', 36, some(3)]);
  if (apart.filter(t => t.fork).length && said < apart.length) items.push(['a split without a question: all at the same time', 44, crossing()]);
  if (roads.some(q => q.flow > .001 && q.flow < .9) && R.paths.every(p => p.share != null)) items.push([`the wider the road, the more ${many(g.unit || 'run')}`, 44, crossing(true)]);
  if (roads.some(q => q.s && q.st !== 'removed' && by[q.from].kind === 'gate' && each(q.s).some(t => /^unknown$/i.test((t.first || t.l).a.p)))) items.push(['a share that nobody knows yet', 27, text(1, 4.6, '?%', 13, { w: 700 })]);
  for (const t of Object.keys(LINE)) if (links.some(q => !q.road && look(q.l.type) === t && q.st !== 'removed')) items.push([LINE[t].name, 51, sample(LINE[t])]);
  // one product can do several jobs, and one model can stand behind several agents: that is said here, because on the map each has a tile
  const here = nodes.filter(n => crew[n.id] && S['n:' + n.id] !== 'removed'), team = {};
  for (const n of here) { const c = crew[n.id]; for (const [as, q] of [['runs', c.host === c.model ? null : c.host], ['model', c.model]]) if (q) { const t = team[as + (q.id || q.name)] ??= { as, q, jobs: new Set(), steps: 0 }; t.jobs.add(`${n.a.by || n.id} ${c.hat ? c.hat.job : ''}`); t.steps++; } }
  const one = here.find(n => crew[n.id].hat); if (one) items.push(["an agent's hat shows its job", 27, `<g transform="translate(10,11) scale(.29)">${piece(k, 'agent', { hat: crew[one.id].hat })}</g>`]);
  const teams = Object.values(team), told = q => (q.name.includes(',') ? `“${q.name}”` : q.name); for (const { as, q, jobs, steps } of teams) if (jobs.size > 1 || teams.length < 4) items.push([as === 'runs' ? `${told(q)} does ${jobs.size > 1 ? `${jobs.size} jobs` : 'this job'}${steps > jobs.size ? ` in ${steps} steps` : ''}` : `${told(q)} is the model of ${jobs.size > 1 ? `${jobs.size} agents` : 'this agent'}`, 27, coin(k, q.mark, 10, 0, 9.5), `class="ff-team" data-${as === 'runs' ? 'runtime' : 'model'}="${esc(q.id || q.name)}"`]);
  const where = {}; for (const n of nodes) { const z = S['n:' + n.id] !== 'removed' && g.zones.find(q => q.id === known[n.id].on); if (z) (where[placeOf(z.kind)[1]] ??= { kind: z.kind, names: new Set() }).names.add(z.name); }
  // the signs in the last row of a tile; a picture of a change shows them only on what is new
  const signs = nodes.filter(n => !FREE.includes(n.kind) && (!opt.status || S['n:' + n.id] === 'added')).flatMap(n => gear(n, ctx)); for (const [as, t] of [['tool', 'what it can use'], ['skill', 'written instructions that it follows']]) { const one = signs.find(q => q.as === as); if (one) items.push([t, 27, `<g transform="translate(10,0) scale(.86)">${token(k, one, 0, 0)}</g>`]); }
  const apiece = Object.keys(place).length; for (const { kind, names } of Object.values(where)) items.push([`${apiece ? 'runs on' : 'all of it runs on'}: ${[...names].join(', ')}`, 27, `<g transform="translate(10,0) scale(.86)">${placeTag(0, 0, kind)}</g>`]);
  if (nodes.some(n => known[n.id].drill)) items.push(['has a map inside', 27, `<g transform="translate(10,0) scale(.86)">${plus(0, 0)}</g>`]);
  for (const s of ['added', 'changed', 'removed']) if (Object.entries(S).some(([key, v]) => v === s && /^[nl]:/.test(key))) items.push([STATUS[s][0].toLowerCase(), 27, badge(10, 0, s, 9)]);
  let x = EDGE, y = 20, svg = '';
  for (const [t, w, d, more = ''] of items) { const full = w + width(t, 12.2, 500); if (x > EDGE && x + full > W - EDGE + 4) { x = EDGE; y += 31; } svg += `<g ${more} transform="translate(${n1(x)},${y})">${d}${text(w, 4.3, t, 12.2, { c: mute })}</g>`; x += full + 28; }
  return { svg, h: items.length ? y + 24 : 0 };
}

const ST = { added: '#15803d', removed: '#6f7687', changed: '#166534' };

// ---- the map in words: how the work goes, how it can end, and who takes part ----
function describe(g, nodes, ctx) {
  const { R, way, by, at, on, status: S, known } = ctx, zone = Object.fromEntries(g.zones.map(z => [z.id, z.name])), say = spoken, mark = key => (S[key] ? say(STATUS[S[key]][0]) + ': ' : ''), some = list => list.filter(Boolean).map(say).join(', '), also = list => list.filter(Boolean).map(t => ', ' + say(t)).join(''), odds = p => (p ? ` (${say(show(p))})` : '');
  const nm = id => `${at[id] ? at[id] + ' ' : ''}${by[id].name}`, leads = id => way.segments.filter(s => s.from === id), mine = new Set([...way.segments, ...(way.gone || [])].flatMap(s => s.keys));
  // in the order of the numbers, and what has none, such as a gate, right after the stop before it
  const back = g.links.filter(l => l.type === 'rework' && !mine.has(linkKey(l)) && way.segments.some(s => s.to === l.from)), turn = [...new Set([...way.segments, ...back].map(s => s.from))];
  const no = (id, seen = []) => { if (at[id]) return at[id]; const own = leads(id).find(s => on[s.key]), before = way.segments.find(s => s.to === id && !seen.includes(s.from)); return own ? on[own.key] : before ? `${no(before.from, [...seen, id])}~` : ''; }, place = Object.fromEntries(turn.map(id => [id, no(id)]));
  const story = turn.sort((a, b) => place[a].localeCompare(place[b], 'en', { numeric: true })).map(id => {
    const n = by[id], who = n.kind === 'step' && by[n.a.by], cost = takes(n, ctx), gate = n.kind === 'gate', out = leads(id);
    // arrows that all come in one run: here it goes on when the last of them is done
    const into = way.segments.filter(s => s.to === id), met = into.length > 1 && R.paths.map(p => into.filter(s => way.along(p).some(q => q[1] === s))).find(q => q.length > 1);
    const goes = out.map(s => { const l = gate && s.first ? s.first : s.l; return `${mark('l:' + s.key)}${gate ? `${say(`if ${l.label || 'so'}`)}${odds(l.a.p)} ` : ''}${say(`it goes to ${nm(s.to)}${!gate && s.name ? ` as "${s.name}"` : ''}`)}`; });
    const again = back.filter(l => l.from === id).map(l => { const p = l.a.p ?? l.a.rework; return `${mark('l:' + linkKey(l))}${gate || l.label ? `${say(`if ${l.label || 'not'}`)}${odds(p)} ` : p ? `${say(`in ${show(p)} of cases`)} ` : ''}${say(`it goes back to ${nm(l.to)}`)}`; });
    const pairs = gate ? [] : out.flatMap((s, i) => out.slice(0, i).filter(o => o.to !== s.to && R.paths.some(p => [s, o].every(q => way.along(p).some(r => r[1] === q)))).map(o => way.inTurn(s, o))), how = !pairs.length ? '' : pairs.every(Boolean) ? 'one after the other' : pairs.some(Boolean) ? '' : 'all at the same time';
    return `${mark('n:' + id)}${nm(id)}${met ? `, ${say(`once ${listed(met.map(s => at[s.from] || by[s.from].name))} are done`)}` : ''}${at[id] ? also([who && `by ${who.name}`, cost.work, cost.price, cost.wait && pause(cost.wait)]) : ''}: ${[...goes, ...again].join('; ')}${how && `; ${say(how)}`}.`;
  });
  const lead = way.stages.map(({ id, runs }) => `${say(`${by[id].name} runs ${listed(runs.filter(i => by[i].kind !== 'gate').map(nm))}`)}.`);
  const besides = g.links.filter(l => !mine.has(linkKey(l)) && !back.includes(l) && !way.told.includes(l)).map(l => `${mark('l:' + linkKey(l))}${by[l.from].name} ${say({ reads: 'reads', writes: 'writes to', rework: 'sends back to', checks: 'checks', money: 'pays', calls: 'uses', runs: 'runs', asks: 'asks', assigns: 'assigns', escalate: 'escalates to', event: 'starts' }[l.type] || 'hands to')} ${by[l.to].name}${also([l.label && `"${l.label}"`, l.a.p && show(l.a.p)])}.`);
  const who = nodes.filter(n => !['trigger', 'gate', 'end', 'step'].includes(n.kind)).map(n => n.id), all = [...new Set([...nodes.filter(n => n.kind === 'step' && by[n.a.by]).map(n => n.a.by), ...who])].map(id => by[id]).map(n => `${mark('n:' + n.id)}${n.name} (${some([n.kind === 'external' && n.a.form === 'system' ? 'outside software' : KIND[n.kind].replace(/^AI|^[A-Z]/, c => (c === 'AI' ? c : c.toLowerCase())), known[n.id].runtime && `run by ${known[n.id].runtime.name}`, known[n.id].model && `model: ${known[n.id].model.name}`, +n.a.holders > 1 && `${n.a.holders} people`, zone[known[n.id].on], n.a.goal && `goal: ${n.a.goal}`, known[n.id].uses && `can use: ${kept(using(known[n.id].uses).map(say).join(', '))}`, known[n.id].way && `how: ${known[n.id].way.map(p => p.text).join(' ')}`, unbound(n.a.limits) || (n.a.limits && `limits: ${n.a.limits}`), n.a.api === 'none' && 'by hand, no API'])})`);
  const ways = R.paths.filter(p => p.end).map(p => `${p.end.name}${p.end.status === 'done' ? '' : ` (${say((pick(ENDNAME, p.end.status) || p.end.status || 'end').toLowerCase())})`}${also([p.share != null && pct(p.share, R.digits), p.total && `${fmt(p.total)}${p.wait ? ` of which ${fmt(p.wait)} is waiting` : ''}`])}`);
  const risk = risks(g, nodes, S, nm, say), part = (head, body) => (body ? `${say(head)}: ${body}` : '');
  return ended([`${say('Process map')}${say({ 'as-is': ', as it works today', proposed: ', proposed' }[g.state] || '')}.`, part('Risk', risk.length && risk.join('; ') + '.'), part('How the work goes', story.length && [...story, ...lead].join(' ')), part('How it ends', ways.length && ways.join('; ') + '.'), part('Besides that', besides.join(' ')), part('Who and what takes part', all.length && all.join('; ') + '.')].filter(Boolean).join(' '));
}
module.exports = { header, gist, risks, legend, describe, numbers, ST };
