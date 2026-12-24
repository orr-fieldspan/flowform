// What stands around the picture: the title with the numbers people ask for first, the legend, and the whole map in words for people
// who hear it instead of seeing it. The time rows are in rows.js, the agents one by one in cast.js.
const { linkKey, byId } = require('./parse.js'), { fmt, labour, money, pct, many, volume, people } = require('./time.js'), { n1 } = require('./solid.js');
const { piece, coin, cards } = require('./pieces.js'), { LINE, look, sample, crossing } = require('./lines.js'), { text, width, wrap, esc } = require('./type.js');
const { pill, pillW, badge, bead, beadW, plus, placeTag, placeOf, takes, days, show, pick, span, KIND, ENDNAME, STATUS, MARKED } = require('./nodes.js'), { beside, narrow, EDGE } = require('./rows.js'), { using } = require('./words.js');
const mute = 'var(--mute)';
const good = R => R.paths.filter(p => !p.end || p.end.status === 'done');

// ---- title on the left, numbers on the right. was: the run before the change, when there is one ----
function numbers(g, R, was) {
  const m = R.main, one = many(g.unit || 'run'), v = volume(g.volume, g.unit), out = [], pair = (f, a = was, b = R) => (a ? (f(a) === f(b) ? f(b) : `${f(a)} → ${f(b)}`) : f(b));
  const span = good(R).map(p => p.total), lo = fmt(Math.min(...span)), hi = fmt(Math.max(...span)), open = span.length > 1 && m.share == null && lo !== hi;
  // while some steps have no time yet, what the others take is only the least that it can be
  const least = x => (x.main.untimed.length ? '+' : ''), gaps = m.untimed.length;
  if (m.total || (was && was.main.total)) out.push([open && !was ? `${lo} to ${hi}${least(R)}` : pair(x => fmt(x.main.total) + least(x)), (R.paths.length > 1 && m.share != null ? `for ${pct(m.share, R.digits)} of ${one}` : 'from start to finish') + (gaps ? `, ${gaps === 1 ? 'one step has' : `${gaps} steps have`} no time yet` : R.guessed || (was && was.guessed) ? ', estimated' : '')]);
  // what the map marks as a milestone matters more than the end
  for (const q of m.marks.slice(0, 2)) { const old = was && was.main.marks.find(o => o.name === q.name); out.push([old && fmt(old.at) !== fmt(q.at) ? `${fmt(old.at)} → ${fmt(q.at)}` : fmt(q.at), `until ${q.name}`]); }
  const mean = x => (x && x.average ? fmt(x.average.total) : ''), usual = pair(x => fmt(x.main.total)); if (!open && mean(R) && (!was || mean(was)) && pair(mean) !== usual) out.push([pair(mean), 'on average, waiting included']);
  else if (!was && m.work && (m.wait || beside(m))) out.push([labour(m.work), beside(m) ? 'of work in all, some of it side by side' : 'of that is work']);
  const hours = x => { const t = people(x) * v.month / 60; return `${v.about ? '~' : ''}${t < 10 ? +t.toFixed(1) : Math.round(t)}h`; };
  if (v && people(R) != null && (!was || people(was) != null) && (people(R) || (was && people(was)))) out.push([pair(hours), "of your people's work a month"]);
  for (const [what, say] of [['cost', 'cost of one'], ['income', 'income from one']]) { const sum = x => (x.weighed ? money(x.expected[what]) : ''); if (R.weighed && (!was || was.weighed) && (sum(R) || (was && sum(was)))) out.push([pair(x => sum(x) || '0'), `${say} ${g.unit || 'run'}`]); }
  const lost = x => (x.finishes == null ? null : +(1 - x.finishes).toFixed(6));
  if (R.finishes != null && (lost(R) || (was && lost(was)))) out.push([pair(x => (lost(x) == null ? 'unknown' : pct(lost(x), x.digits))), 'dropped, never finished', lost(R) ? 'lost' : 'added']);
  return out;
}
// news: what gist() says of a picture of a change
function header(g, R, W, was, news) {
  const state = news ? ['What changes', 'drill'] : { 'as-is': ['As it works today', 'system'], proposed: ['Proposed', 'drill'] }[g.state] || (g.state ? [g.state, 'system'] : null);
  const say = numbers(g, R, was).map(([v, l, c], i) => { const z = i ? 20 : 27; return { v, l, z, c: `var(--${c || 'ink'})`, w: Math.max(width(v, z, 800), width(l, 12, 500)) }; }), figure = (q, x, y) => text(x, y, q.v, q.z, { w: 800, c: q.c }) + text(x, y + 19, q.l, 12, { c: mute });
  let s = '', x = W - EDGE; const beside = !narrow(W) && W - 2 * EDGE - say.reduce((t, q) => t + q.w + 30, 0) > 260;
  if (beside) for (const q of say.slice().reverse()) { s += figure(q, x - q.w, 44); x -= q.w + 30; }
  const name = wrap(g.title || 'Process map', 24, x - EDGE - 8, 800, 2); let y = 42; for (const t of name) { s += text(EDGE, y, t, 24, { w: 800 }); y += 28; }
  y -= 28; let hx = EDGE;
  if (state || g.volume) y += 18;
  if (state) { const w = pillW(state[0]); s += pill(EDGE + w / 2, y - 6, state[0], { fill: `var(--${state[1]})`, ink: 'var(--card)', line: `var(--${state[1]})` }); hx += w + 10; }
  if (g.volume) { const v = wrap(g.volume, 13, Math.max(260, x - hx + 20), 500, 2); v.forEach((t, i) => { s += text(hx, y + 8 + i * 17, t, 13, { c: mute }); }); y += (v.length - 1) * 17; }
  if (!beside && say.length) { let x = EDGE; y += 50; for (const q of say) { if (x > EDGE && x + q.w > W - EDGE + 4) { x = EDGE; y += 50; } s += figure(q, x, y); x += q.w + 28; } y += 14; }
  if (news && news.length) {
    // a line for everything with something to say; mere names stand side by side
    y += beside ? 34 : 38; const slim = narrow(W), left = EDGE + (slim ? 23 : 96), end = W - EDGE;
    for (const [st, what, items] of news) {
      s += badge(EDGE + 8, y - 4.4, st, 8) + text(EDGE + 23, y, what, 13, { w: 700 }); if (slim) y += 19;
      let x = left, alone = false; for (const { no, name, say } of items) {
        const nw = no ? 2 * beadW(no, .6) + 7 : 0, nm = name ? wrap(name, 13, end - left - nw, 700, 1)[0] : '', bw = nm ? width(nm, 13, 700) + 8 : 0;
        if (x > left && (say || alone || x + nw + bw > end)) { x = left; y += 19; } alone = !!say;
        if (no) s += bead(x + nw / 2 - 3, y - 4.4, no, `var(--${st})`, .6); if (nm) s += text(x + nw, y, nm, 13, { w: 700, c: st === 'removed' ? mute : undefined }); x += nw + bw;
        if (say) { const room = end - x, trim = t => t.replace(/^· | ·$/g, ''), first = room > 120 || !nm ? wrap(say, 13, room, 500)[0] : '', more = trim(say.slice(first.length).trim()), under = more ? wrap(more, 13, end - left - nw, 500, 2) : []; s += first ? text(x, y, trim(first), 13) : ''; for (const t of under) { y += 17; s += text(left + nw, y, trim(t), 13); } } else x += 12;
      }
      y += 23;
    }
    y -= 10;
  }
  return { svg: s, h: Math.max(84, y + 26) };
}
// What a change comes down to: what is new, what is different and what is gone, as [status, word, [{ no, name, say }]]. What several
// steps have in common is said once, and a way is only worth a word when it is between two who were there before and still are.
function gist(g, nodes, ctx) {
  const { status: S, at, by, way } = ctx, no = n => at[n.id] || '999', brief = id => (at[id] ? `step ${at[id]}` : `“${by[id].name}”`), stays = id => !['added', 'removed'].includes(S['n:' + id]) && nodes.includes(by[id]);
  // first who does it and what they may not do any more, then the numbers
  const facts = n => {
    const was = S['o:' + n.id] || {}, now = takes(n, ctx), who = by[n.a.by], then = (k, t) => was[k] && t && `${t}, was ${days(was[k])}`;
    return [was.name && `was “${was.name}”`, was.who && who && `now by ${who.name}, was ${was.who}`, was.limits != null && `limits now “${n.a.limits || (who && who.a.limits)}”${was.limits ? `, were “${was.limits}”` : ''}`, ...(S['d:' + n.id] || '').split('\n'), then('work', now.work), then('wait', now.wait && `waits ${now.wait}`), then('price', now.price)].filter(Boolean);
  };
  const ways = st => g.links.filter(l => S['l:' + linkKey(l)] === st && stays(l.from) && stays(l.to) && !way.swapped.includes(linkKey(l))).map(l => {
    const a = brief(l.from), b = brief(l.to), what = S['w:' + linkKey(l)], back = l.type === 'rework' ? 'back ' : '', now = st === 'added' ? 'now' : 'no longer';
    if (st === 'changed') return what && { name: l.label ? `“${l.label}”${by[l.from].kind === 'gate' ? ` to “${by[l.from].name}”` : ''}` : `the way ${back}from ${a} to ${b}`, say: l.a.p && /^was [~\d]/.test(what) ? `now ${show(l.a.p)}, ${what}` : what };
    return { name: by[l.from].kind === 'gate' && l.label ? `“${l.label}” ${now} leads ${back}to ${b}` : ['reads', 'writes'].includes(l.type) ? `${a} ${now} ${l.type === 'reads' ? 'reads' : 'writes to'} ${b}` : `${st === 'added' ? 'a' : 'the'} way ${back}from ${a} to ${b}` };
  });
  return ['added', 'changed', 'removed'].map(st => {
    const on = nodes.filter(n => S['n:' + n.id] === st).sort((a, b) => no(a).localeCompare(no(b), 'en', { numeric: true })), who = new Map();
    if (st === 'changed') for (const n of on) if (at[n.id]) for (const t of facts(n)) who.set(t, [...(who.get(t) || []), n]);
    const same = [...who].filter(([, l]) => l.length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 3), more = n => (st === 'changed' ? facts(n) : []).filter(t => !same.some(q => q[0] === t));
    const all = new Map(); for (const [t, l] of same) { const name = span(l.map(n => at[n.id])); all.set(name, [...(all.get(name) || []), t]); }
    const say = [...[...all].map(([name, l]) => ({ name, say: l.join(' · ') })), ...on.filter(n => more(n).length || !same.some(q => q[1].includes(n))).map(n => ({ no: at[n.id], name: n.name, say: more(n).join(' · ') })), ...ways(st)].filter(Boolean), most = 7;
    return say.length && [st, { added: 'New', changed: 'Changed', removed: 'Gone' }[st], say.length > most ? [...say.slice(0, most - 1), { say: `and ${say.length - most + 1} more` }] : say];
  }).filter(Boolean);
}

// ---- only what this map uses and does not already say in words ----
function legend(g, nodes, links, { status: S, crew, known, way, by, R, rest, apart, place }, W, k, { said = 0 } = {}) {
  const items = [], roads = links.filter(q => q.road && !q.quiet);
  const news = ['added', 'changed'].filter(s => Object.values(S).includes(s)), some = n => cards(k, news.length ? [MARKED.same, MARKED[news[0]]] : ['#cc7a00', '#db3a8c'], 4, n, true, 10 + (n - 1) * 2, 10.5, .55);
  if (roads.some(q => by[q.from].kind !== 'gate')) items.push([`the work: each step fills in a line${news.length ? `, ${news.map(s => ({ added: 'green when it is new', changed: 'blue when it changed' }[s])).join(', ')}` : ''}`, 26, some(1)]);
  if (roads.some(q => rest(by[q.to]))) items.push(['work that waits: more cards, a longer wait', 36, some(3)]);
  if (apart.filter(t => t.fork).length && said < apart.length) items.push(['a split without a question: all at the same time', 44, crossing()]);
  if (roads.some(q => q.flow > .001 && q.flow < .9) && R.paths.every(p => p.share != null)) items.push([`the wider the road, the more ${many(g.unit || 'run')}`, 44, crossing(true)]);
  for (const t of Object.keys(LINE)) if (links.some(q => !q.road && look(q.l.type) === t && q.st !== 'removed')) items.push([LINE[t].name, 51, sample(LINE[t])]);
  // one product can do several jobs, and one model can stand behind several agents: that is said here, because on the map each has a tile
  const here = nodes.filter(n => crew[n.id] && S['n:' + n.id] !== 'removed'), team = {};
  for (const n of here) { const c = crew[n.id]; for (const [as, q] of [['runs', c.host === c.model ? null : c.host], ['model', c.model]]) if (q) (team[as + (q.id || q.name)] ??= { as, q, jobs: new Set() }).jobs.add(`${n.a.by || n.id} ${c.hat ? c.hat.job : ''}`); }
  const one = here.find(n => crew[n.id].hat); if (one) items.push(["an agent's hat shows its job", 27, `<g transform="translate(10,11) scale(.29)">${piece(k, 'agent', { hat: crew[one.id].hat })}</g>`]);
  const teams = Object.values(team); for (const { as, q, jobs } of teams) if (jobs.size > 1 || teams.length < 4) items.push([as === 'runs' ? `${q.name} does ${jobs.size > 1 ? `${jobs.size} jobs` : 'this job'}` : `${q.name} is the model of ${jobs.size > 1 ? `${jobs.size} agents` : 'this agent'}`, 27, coin(k, q.mark, 10, 0, 9.5), `class="ff-team" data-${as === 'runs' ? 'runtime' : 'model'}="${esc(q.id || q.name)}"`]);
  const where = {}; for (const n of nodes) { const z = S['n:' + n.id] !== 'removed' && g.zones.find(q => q.id === known[n.id].on); if (z) (where[placeOf(z.kind)[1]] ??= { kind: z.kind, names: new Set() }).names.add(z.name); }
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
  const { R, way, by, at, on, status: S, known } = ctx, zone = Object.fromEntries(g.zones.map(z => [z.id, z.name])), mark = key => (S[key] ? STATUS[S[key]][0] + ': ' : ''), some = list => list.filter(Boolean).join(', '), also = list => list.filter(Boolean).map(t => ', ' + t).join('');
  const nm = id => `${at[id] ? at[id] + ' ' : ''}${by[id].name}`, every = list => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`), leads = id => way.segments.filter(s => s.from === id), mine = new Set([...way.segments, ...(way.gone || [])].flatMap(s => s.keys));
  // in the order of the numbers, and what has none, such as a gate, right after the stop before it
  const back = g.links.filter(l => l.type === 'rework' && !mine.has(linkKey(l)) && way.segments.some(s => s.to === l.from)), turn = [...new Set([...way.segments, ...back].map(s => s.from))];
  const no = (id, seen = []) => { if (at[id]) return at[id]; const own = leads(id).find(s => on[s.key]), before = way.segments.find(s => s.to === id && !seen.includes(s.from)); return own ? on[own.key] : before ? `${no(before.from, [...seen, id])}~` : ''; }, place = Object.fromEntries(turn.map(id => [id, no(id)]));
  const story = turn.sort((a, b) => place[a].localeCompare(place[b], 'en', { numeric: true })).map(id => {
    const n = by[id], who = n.kind === 'step' && by[n.a.by], cost = takes(n, ctx), gate = n.kind === 'gate', out = leads(id);
    // arrows that all come in one run: here it goes on when the last of them is done
    const into = way.segments.filter(s => s.to === id), met = into.length > 1 && R.paths.map(p => into.filter(s => p.items.some(x => x.key === s.key))).find(q => q.length > 1);
    const goes = out.map(s => { const l = gate && s.first ? s.first : s.l; return `${mark('l:' + s.key)}${gate ? `if ${l.label || 'so'}${l.a.p ? ` (${show(l.a.p)})` : ''} ` : ''}it goes to ${nm(s.to)}${!gate && s.name ? ` as "${s.name}"` : ''}`; });
    const again = back.filter(l => l.from === id).map(l => { const p = l.a.p ?? l.a.rework; return `${mark('l:' + linkKey(l))}${gate || l.label ? `if ${l.label || 'not'}${p ? ` (${show(p)})` : ''} ` : p ? `in ${show(p)} of cases ` : ''}it goes back to ${nm(l.to)}`; });
    return `${mark('n:' + id)}${nm(id)}${met ? `, once ${every(met.map(s => at[s.from] || by[s.from].name))} are done` : ''}${at[id] ? also([who && `by ${who.name}`, cost.work, cost.price, cost.wait && `waits ${cost.wait}`]) : ''}: ${[...goes, ...again].join('; ')}${!gate && new Set(out.map(s => s.to)).size > 1 ? '; all at the same time' : ''}.`;
  });
  const lead = way.stages.map(({ id, on: team }) => `${by[id].name} runs ${every(team.map(nm))}.`);
  const besides = g.links.filter(l => !mine.has(linkKey(l)) && !back.includes(l) && !way.told.includes(l)).map(l => `${mark('l:' + linkKey(l))}${by[l.from].name} ${{ reads: 'reads', writes: 'writes to', rework: 'sends back to', checks: 'checks', money: 'pays', calls: 'uses', runs: 'runs', asks: 'asks', assigns: 'assigns', escalate: 'escalates to', event: 'starts' }[l.type] || 'hands to'} ${by[l.to].name}${also([l.label && `"${l.label}"`, l.a.p && show(l.a.p)])}.`);
  const who = nodes.filter(n => !['trigger', 'gate', 'end', 'step'].includes(n.kind)).map(n => n.id), all = [...new Set([...nodes.filter(n => n.kind === 'step' && by[n.a.by]).map(n => n.a.by), ...who])].map(id => by[id]).map(n => `${mark('n:' + n.id)}${n.name} (${some([n.kind === 'external' && n.a.form === 'system' ? 'outside software' : KIND[n.kind].replace(/^AI|^[A-Z]/, c => (c === 'AI' ? c : c.toLowerCase())), known[n.id].runtime && `run by ${known[n.id].runtime.name}`, known[n.id].model && `model: ${known[n.id].model.name}`, +n.a.holders > 1 && `${n.a.holders} people`, zone[known[n.id].on], n.a.goal && `goal: ${n.a.goal}`, known[n.id].uses && `can use: ${using(known[n.id].uses).join(', ')}`, known[n.id].way && `how: ${known[n.id].way.map(p => p.text).join(' ')}`, n.a.limits && `limits: ${n.a.limits}`, n.a.api === 'none' && 'by hand, no API'])})`);
  const ways = R.paths.filter(p => p.end).map(p => `${p.end.name}${p.end.status === 'done' ? '' : ` (${(pick(ENDNAME, p.end.status) || p.end.status || 'end').toLowerCase()})`}${p.share == null ? '' : `, ${pct(p.share, R.digits)}`}${p.total ? `, ${fmt(p.total)}${p.wait ? ` of which ${fmt(p.wait)} is waiting` : ''}` : ''}`);
  return [`Process map${{ 'as-is': ', as it works today', proposed: ', proposed' }[g.state] || ''}.`, story.length ? `How the work goes: ${[...story, ...lead].join(' ')}` : '', ways.length ? `How it ends: ${ways.join('; ')}.` : '', besides.length ? `Besides that: ${besides.join(' ')}` : '', all.length ? `Who and what takes part: ${all.join('; ')}.` : ''].filter(Boolean).join(' ');
}
module.exports = { header, gist, legend, describe, numbers, ST };
