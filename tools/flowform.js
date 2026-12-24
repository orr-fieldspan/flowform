// Flowform renderer: a parsed map -> SVG. Everything stands on one floor: zones are sunk into it, lines run across it, whoever
// works stands on a raised tile. What surrounds the picture is in page.js, what is on it in nodes.js and lines.js.
const { parse, linkKey, facts, DATA } = require('./parse.js'), { run, fmt, mins, pct, many } = require('./time.js');
const { layout: place, drawn, hubOf, U } = require('./layout.js'), { routeAll, placeTags } = require('./route.js');
const { studio, Q, n1 } = require('./solid.js'), { look, dress, track, trunks, gaps, linkText, put } = require('./lines.js');
const { header, legend, timeBlock, describe, ST } = require('./page.js'), { diff } = require('./diff.js'), { play, signal, drop } = require('./motion.js');
const { text, width, wrap, esc } = require('./type.js'), { actor, crew, slab, tray, badge, plus, pick } = require('./nodes.js'), { glyph, IC } = require('./icons.js'), { JOBS } = require('./hats.js'), brands = require('./brands.js'), theme = require('./theme.js');

const ZONE = { cloud: ['cloud', 'cloud'], local: ['local', 'laptop'], vendor: ['theirs', 'building'], customer: ['theirs', 'user'] };
// The typeface, and what moves by itself: on paper and for readers who asked their system for less motion it stands still.
// Work that waits stands in a row in a still picture, and comes and goes in one that moves.
const STYLE = '.ff text{font-family:"Hanken Grotesk",ui-sans-serif,system-ui,-apple-system,"Segoe UI","Liberation Sans",Arial,sans-serif;unicode-bidi:plaintext}';
const moving = at => `@keyframes ff-float{to{transform:translateY(-3px)}}@keyframes ff-blink{0%,95%,100%{transform:scaleY(1)}97.5%{transform:scaleY(.08)}}${at} .ff-float{animation:ff-float 1.7s ease-in-out infinite alternate}${at} .ff-eye{animation:ff-blink 4.3s infinite;transform-box:fill-box;transform-origin:center}${at} .still{display:none}@media print,(prefers-reduced-motion:reduce){${at} .anim{display:none}${at} .still{display:inline}${at} .ff-float,${at} .ff-eye{animation:none}}`;
// the same map always gets the same ids, and two pictures on one page get different ones
const hash = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (4294967296 * (2097151 & (b ^ (a >>> 15))) + ((a ^ (b >>> 13)) >>> 0)).toString(36); };

const context = (g, opt) => {
  const by = Object.fromEntries(g.nodes.map(n => [n.id, n])), R = opt.run || (opt.ribbons && opt.ribbons.length && opt.ribbons[opt.ribbons.length - 1].R) || run(g, opt.children || {}), all = many(g.unit || 'run');
  // how often each end is reached, and how much of the work passes along each line
  const ends = {}, flow = {}, mass = R.paths.reduce((t, p) => t + p.mass, 0) || 1;
  for (const p of R.paths) { if (p.end) { const e = (ends[p.end.id] ??= { s: 0, known: true }); e.s += p.share || 0; if (p.share == null) e.known = false; } for (const k of new Set(p.items.map(x => x.key))) if (k) flow[k] = (flow[k] || 0) + p.mass / mass; }
  // where work waits, and for how long; a picture of what changes leaves this and the piles out
  const rest = {}; for (const p of R.paths) for (const x of p.items) if (x.wait && !(x.link && DATA.includes(x.link.type))) rest[x.to] = Math.max(rest[x.to] || 0, x.wait / x.turns);
  const known = facts(g), hub = opt.layout ? opt.layout.hub : opt.hub === undefined ? hubOf(g) : opt.hub;
  return { by, opt, R, flow, hub, round: opt.layout ? opt.layout.round : !!hub && !g.nodes.some(n => n.a.at), known, crew: crew(g, hub), unit: g.unit, rest: n => (opt.status ? 0 : rest[n.id] || 0), sheets: n => (!opt.status && R.paths.length > 1 && ends[n.id] && ends[n.id].known ? Math.max(1, Math.round(24 * ends[n.id].s)) : 0), z: opt.portrait ? 1.3 : 1, status: opt.status || {}, share: n => (n.kind === 'end' && R.paths.length > 1 && ends[n.id] && ends[n.id].known ? `${pct(ends[n.id].s, R.digits)} of ${all}` : '') };
};
const layout = (g, opt = {}) => {
  const ctx = context(g, opt), zones = new Set(g.zones.map(z => z.id));
  return place(g, { ...opt, hub: ctx.hub,
    size: n => { const a = actor(n, ctx), z = zones.has(ctx.known[n.id].on) ? 14 : 0; return { l: a.l + z, r: a.r + z, t: a.t + (z && 34 * (ctx.z + 1) / 2), b: a.b + z }; },
    room: l => { const k = linkKey(l), t = linkText(l, ctx.z, { st: ctx.status['l:' + k], what: ctx.status['w:' + k] }), w = Math.max(t.head.w, t.meta.w); return { w: opt.portrait ? Math.min(124, w + 16) : w ? Math.min(136, w + 30) : 60, h: t.head.h + t.meta.h + 40 }; } });
};

const bounds = list => list.reduce((r, b) => [Math.min(r[0], b[0]), Math.min(r[1], b[1]), Math.max(r[2], b[2]), Math.max(r[3], b[3])], [1e9, 1e9, -1e9, -1e9]);
// neighbours that run in the same place share a tray, unless somebody else stands between them
function trays(g, nodes, box, known, z) {
  const out = [], pad = r => [r[0] - 14, r[1] - 32 * (z + 1) / 2, r[2] + 14, r[3] + 13], area = q => (q[2] - q[0]) * (q[3] - q[1]);
  for (const zone of g.zones) {
    const rect = ids => pad(bounds(ids.map(i => box[i].all))); let groups = nodes.filter(n => known[n.id].on === zone.id).map(n => [n.id]);
    for (let go = true; go; ) {
      go = false;
      outer: for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
        const both = [...groups[i], ...groups[j]], r = rect(both);
        if (area(r) > 1.6 * (area(rect(groups[i])) + area(rect(groups[j])))) continue; // too far apart
        if (nodes.some(n => { const b = box[n.id].all; return !both.includes(n.id) && b[0] < r[2] + 4 && b[2] > r[0] - 4 && b[1] < r[3] + 4 && b[3] > r[1] - 4; })) continue;
        groups[i] = both; groups.splice(j, 1); go = true; break outer;
      }
    }
    const [c, icon] = pick(ZONE, zone.kind) || ZONE.local; for (const m of groups) out.push({ r: rect(m), c, icon, name: zone.name, ids: m });
  }
  return out;
}

function render(g, opt = {}) {
  const ctx = context(g, opt), { by, R, status: S, z, known } = ctx, L = opt.layout || layout(g, opt), P = L.P, nodes = drawn(g).filter(n => P[n.id]), order = opt.order || {}, rows = opt.ribbons || [], was = rows.length > 1 ? rows[0].R : null;
  const k = studio(`f${opt.uid ?? hash(JSON.stringify([g, S, P, order, opt.theme, opt.portrait, opt.bare, opt.motion, opt.security, rows.length]))}-`);
  const snap = v => Math.round(v / U) * U, W = Math.max(L.W, opt.minW ?? (opt.portrait ? 540 : 1120)), dx = snap((W - L.W) / 2), big = opt.portrait ? 1.35 : 1, page = W / big, head = opt.bare ? { svg: '', h: 0 } : header(g, R, page, was, !!opt.status), top = Math.ceil(head.h * big / U) * U, H = L.H;
  // ---- who stands where ----
  const art = {}, box = {};
  for (const n of nodes) {
    const x = snap(P[n.id][0] + dx), y = snap(P[n.id][1] + top), a = actor(n, ctx), at = b => [b[0] + x, b[1] + y, b[2] + x, b[3] + y];
    art[n.id] = { ...a, x, y, hit: a.hit.map(at), ports: a.ports.map(p => ({ ...p, x: p.x + x, y: p.y + y })), centre: [a.centre[0] + x, a.centre[1] + y] };
    const out = bounds(a.hit), on = ([p, q]) => [p + x, q + y]; box[n.id] = { cx: x, glyph: at(a.card ? out : a.piece), text: at(a.text), all: at(out), ...(a.spots && { rest: on(a.spots.row), work: on(a.spots.work) }) };
  }
  // ---- zones and opened maps. A line may cross their rims, but not run along them ----
  const tags = [], soft = [], rims = [], edges = r => [[r[0] - 5, r[1], r[0] + 5, r[3], 5], [r[2] - 5, r[1], r[2] + 5, r[3], 5], [r[0], r[1] - 5, r[2], r[1] + 5, 5], [r[0], r[3] - 5, r[2], r[3] + 9, 5]];
  const size = n1(12.2 * (z + 1) / 2), wells = trays(g, nodes, box, known, z); let ground = '', names = '';
  for (const { r, c, name, ids } of wells) { const t = tray(k, r[0], r[1], r[2] - r[0], r[3] - r[1], `var(--${c})`); ground += ids.every(i => art[i].st === 'removed') ? `<g opacity=".45">${t}</g>` : t; soft.push([r[0] + 8, r[1] + 6, r[0] + 36 + Math.min(width(name, size), r[2] - r[0] - 50), r[1] + 14 + size, 6]); rims.push(...edges(r)); soft.push(...edges(r)); }
  let frames = ''; const buttons = []; // a map opened in place lies on a sheet of its own, with a button that closes it again
  for (const f of opt.frames || []) {
    const x = f.x0 + dx, y = f.y0 + top, w = f.x1 - f.x0, h = f.y1 - f.y0, c = f.status ? `var(--${f.status})` : 'var(--drill)', nm = wrap(f.name, 13, w - 60, 700, 1)[0], sub = f.title && f.title !== f.name ? wrap(f.title, 13, w - 74 - width(nm, 13), 500, 1)[0] : '', tw = width(nm, 13) + (sub ? width(sub, 13) + 62 : 52);
    frames += `<g class="ff-frame" data-id="${esc(f.id)}">${slab(k, x, y, w, h, { lip: 7, r: 24, line: c, wide: 1.6, side: c, face: 'var(--sheet)', cls: 'ff-rim', shade: .14 })}` +
      `<g class="ff-minus" data-id="${esc(f.id)}" data-name="${esc(f.name)}"><rect x="${x}" y="${y}" width="${n1(tw)}" height="38" fill="none" pointer-events="all"/><circle cx="${x + 22}" cy="${y + 20}" r="10.5" fill="${c}"/><path d="M${x + 17.4},${y + 20}h9.2" stroke="var(--card)" stroke-width="2.3" stroke-linecap="round"/>` + text(x + 39, y + 24.6, nm, 13, { w: 800, c }) + (sub ? text(x + 49 + width(nm, 13), y + 24.6, sub, 13, { c: 'var(--mute)' }) : '') + '</g></g>';
    buttons.push([x, y, x + tw, y + 34]); tags.push([x, y, x + tw, y + 34]); rims.push(...edges([x, y, x + w, y + h])); soft.push(...edges([x, y, x + w, y + h]));
  }
  // ---- lines. Data flows the way the arrow points, so a read runs from the store to its reader ----
  const main = new Set(R.main.items.map(x => x.key)), links = [], forks = id => by[id].kind !== 'gate' && g.links.filter(l => l.from === id && look(l.type) === 'hand' && box[l.to] && S['l:' + linkKey(l)] !== 'removed').length > 1;
  for (const l of g.links) {
    if (!box[l.from] || !box[l.to] || l.from === l.to) continue;
    const key = linkKey(l), st = S['l:' + key], v = dress(l.type, ctx.flow[key], st), ends = l.type === 'reads' ? [l.to, l.from] : [l.from, l.to], spoke = L.round && !v.data && l.type !== 'rework' && (l.from === L.hub || l.to === L.hub);
    const rank = st === 'removed' ? 4 : ['rework', 'checks'].includes(l.type) ? 3 : v.data || l.type === 'calls' ? 2 : main.has(key) ? 0 : 1, b = { l, key, st, v, flow: ctx.flow[key] || 0, direct: spoke, rank, faint: st === 'removed', fork: st !== 'removed' && look(l.type) === 'hand' && forks(l.from), trunk: st !== 'removed' && look(l.type) === 'hand' && forks(l.from) ? l.from : by[l.from].kind === 'gate' && rank && !v.data ? l.from : null };
    if (l.a.via && box[l.a.via]) links.push({ ...b, from: ends[0], to: l.a.via }, { ...b, from: l.a.via, to: ends[1], quiet: 1, trunk: null }); else links.push({ ...b, from: ends[0], to: ends[1] });
  }
  if (L.round && art[L.hub]) { const h = art[L.hub]; soft.push([h.x - 158, h.y - 74, h.x + 158, h.y + 102, 30]); }
  const rim = opt.portrait ? 18 : 12, frame = [rim, top + 2, W - rim, top + H - 4], routes = routeAll(links, art, frame, [...tags, ...soft], (opt.frames || []).map(f => ({ b: [f.x0 + dx - 4, f.y0 + top - 4, f.x1 + dx + 4, f.y1 + top + 8], has: id => id.startsWith(f.id + '/') })));
  // work that comes from the right waits on the right, and work from above or below on the side away from where it goes next
  const mostly = (end, id) => links.map((q, i) => ({ q, r: routes[i] })).filter(({ q }) => q[end] === id && !q.v.data && q.l.type !== 'rework').sort((a, b) => b.q.flow - a.q.flow).map(({ r }) => (end === 'to' ? r.e : r.s)[0] - art[id].x)[0] || 0;
  for (const id in art) { const a = mostly('to', id), b = mostly('from', id); art[id].side = a > 40 || (a > -40 && b < -40) ? -1 : 1; }
  // the name of a tray stands in its top left corner, and gives way to a line that enters there
  const strokes = routes.flatMap(q => q.seg.map(([a, b, c, d]) => [Math.min(a, c) - 14, Math.min(b, d) - 7, Math.max(a, c) + 14, Math.max(b, d) + 7])), wide = t => Math.max(...[t].flat().map(q => width(q, size))); tags.length = 0;
  for (const { r, c, icon, name } of wells) {
    const room = r[2] - r[0] - 20, y = r[1] + 9 + size, ink = `var(--${c}-ink)`, two = wrap(name, size, Math.max(width(name, size) * .62, ...name.split(' ').map(q => width(q, size) + 1)), 700, 2), tries = [[0, 20, name], [1, 20, name], [0, 0, name], [1, 0, name], [0, 20, two], [0, 0, two], [1, 0, two], ...[.6, .45].map(f => [0, 0, wrap(name, size, room * f, 700, 2)]), ...[.6, .45].map(f => [0, 0, wrap(name, size, room * f, 700, 1)[0]])].filter(t => t[1] + wide(t[2]) <= room);
    const at = ([right, icon, t]) => { const w = icon + wide(t), x = right ? r[2] - 13 - w : r[0] + 13; return { x, icon, t: [t].flat(), b: [x - 2, r[1] + 7, x + w + 2, r[1] + 13 + size * [t].flat().length] }; }, free = b => !strokes.some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1]);
    const all = (tries.length ? tries : [[0, 0, wrap(name, size, room, 700, 1)[0] || '']]).map(at), q = all.find(t => free(t.b)) || all[0];
    names += (q.icon ? glyph(icon, q.x + 7, y - 4.6, 14, ink) : '') + q.t.map((t, i) => text(q.x + q.icon, y + (q.t.length > 1 ? (i - .28) * size * 1.08 : 0), t, size, { w: 700, c: ink })).join('');
    tags.push(q.b);
  }
  tags.push(...buttons);
  // ---- the words on the lines ----
  const disc = 10.5 * z, none = { t: [], w: 0, h: 0 }, words = links.map((q, i) => {
    const t = q.quiet ? { head: none, meta: none } : linkText(q.l, z, { st: q.st, what: S['w:' + q.key] }), num = q.quiet || q.st === 'removed' ? '' : order[q.key] || '';
    return { i, ...t, num, nw: num ? Math.max(disc, width(num, 11.5 * z) / 2 + 5) : 0, early: by[q.l.from].kind === 'gate' };
  }).filter(t => t.head.t.length || t.meta.t.length || t.num);
  const spots = placeTags(words, routes, [...Object.values(art).flatMap(a => a.hit), ...tags], [4, frame[1], W - 4, frame[3]], disc, rims);
  // words that found no room inside the picture get some: the same drawing once more, on a wider sheet
  const boxes = spots.flatMap(s => s.boxes), out = [Math.max(0, 4 - Math.min(4, ...boxes.map(b => b[0]))), Math.max(0, Math.max(W - 4, ...boxes.map(b => b[2])) - W + 4)].map(v => Math.ceil(v / U) * U);
  if ((out[0] || out[1]) && !opt.wider) return render(g, { ...opt, wider: 1, layout: { ...L, W: L.W + out[0] + out[1], P: Object.fromEntries(Object.entries(P).map(([i, p]) => [i, [p[0] + out[0], p[1]]])) }, frames: (opt.frames || []).map(f => ({ ...f, x0: f.x0 + out[0], x1: f.x1 + out[0] })) });
  // ---- draw: the lesser lines first, so that the way most of the work takes lies on top ----
  const under = gaps(routes, links.map(q => q.v)), stems = trunks(links, routes), sorted = links.map((q, i) => i).sort((a, b) => (links[a].v.gone ? 0 : 1) - (links[b].v.gone ? 0 : 1) || links[a].v.w - links[b].v.w);
  const lines = sorted.map(i => `<g class="ff-link" data-key="${esc(links[i].key)}">${track(routes[i], links[i].v, under[i])}${stems[i] || ''}</g>`).join('');
  let said = '';
  for (const t of words) {
    const s = spots[t.i], q = links[t.i], c = `var(--${q.v.col})`, plain = s.over ? (t.num ? s.boxes.slice(0, -1) : s.boxes).map(b => `<rect x="${n1(b[0] - 3)}" y="${n1(b[1])}" width="${n1(b[2] - b[0] + 6)}" height="${n1(b[3] - b[1] + 1)}" rx="5" fill="var(--bed)" fill-opacity=".94"/>`).join('') : '';
    said += `<g class="ff-words" data-key="${esc(q.key)}">${plain}${put(k, t.head, s.head, z)}${put(k, t.meta, s.meta, z)}` + (t.num ? `<rect x="${n1(s.dot[0] - t.nw)}" y="${n1(s.dot[1] - disc)}" width="${n1(2 * t.nw)}" height="${n1(2 * disc)}" rx="${n1(disc)}" fill="var(--card)" stroke="${c}" stroke-width="2"/>${text(s.dot[0], s.dot[1] + 4.1 * z, t.num, n1(11.5 * z), { w: 800, a: 'middle' })}` : '') + '</g>';
  }
  const M = opt.motion === false ? null : play({ g, R, links, routes, art, k, words: boxes }), sortedNodes = nodes.slice().sort((a, b) => art[a.id].y - art[b.id].y);
  let tiles = '', body = '';
  for (const n of sortedNodes) {
    const a = art[n.id], b = box[n.id].all, card = a.card, place = `transform="translate(${a.x},${a.y})"`, tile = a.tile(k, M && M.busy[n.id] && a.st !== 'removed' ? signal(M.busy[n.id], M.loop) : '', a.side);
    // who runs an agent, which model it uses and what its job is, for pages and programs that read the picture
    const { drill } = known[n.id], c = ctx.crew[n.id], says = c ? Object.entries({ job: c.hat && c.hat.job, runtime: c.runs && (c.runs.id || c.runs.name), model: c.model && (c.model.id || c.model.name) }).map(([q, v]) => (v ? ` data-${q}="${esc(v)}"` : '')).join('') : '';
    if (tile) tiles += `<g class="ff-tile" data-id="${n.id}"${says} ${place}>${tile}</g>`;
    body += `<g class="ff-node" data-id="${n.id}" data-name="${esc(n.name)}" data-kind="${n.kind}"${says}${drill ? ` data-drill="${esc(drill)}"` : ''}><g ${place}>${a.draw(k)}${M && a.top && M.land[n.id] ? drop(k, a.top, M.land[n.id], M.loop, g.unit, n.a.status) : ''}${drill ? plus(card ? card[2] - 15 : a.half - 4, card ? card[1] + 14 : 24) : ''}</g>` +
      `<rect class="ff-hit" x="${b[0] - 2}" y="${b[1] - 2}" width="${b[2] - b[0] + 4}" height="${b[3] - b[1] + 4}" rx="16" fill="none" pointer-events="all"/></g>`;
  }
  const w = Math.ceil(W), id = `ff${k.id}`, report = { w, crossings: routes.reduce((s, q) => s + (q.hits ? 1 : 0), 0), covered: words.filter(t => spots[t.i].hit > 0).map(t => links[t.i].key), over: words.filter(t => spots[t.i].over).map(t => links[t.i].key), box, loop: M ? M.loop : 0 };
  const open = h => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" class="ff ${id}" role="img" aria-labelledby="${id}t" aria-describedby="${id}d"><title id="${id}t">${esc(g.title || 'Process map')}</title><desc id="${id}d">${esc(describe(g, nodes, R, S))}</desc><style>${opt.theme === 'page' ? '' : theme.css(opt.theme || 'light', '.' + id)}${STYLE}${M ? moving('.' + id) : ''}</style>`;
  const scene = `${frames}${ground}${names}${L.round && art[L.hub] ? dial(k, art[L.hub]) : ''}${lines}${tiles}${M ? `<g class="anim" aria-hidden="true">${M.parcels}</g>` : ''}${body}<g pointer-events="none">${said}</g>`;
  // only the picture: a page that shows the title, legend and times itself
  if (opt.bare) {
    const h = Math.ceil(top + H);
    if (opt.report) Object.assign(opt.report, report, { h, legend: legend(g, nodes, links, ctx, opt.legendW || W, k) });
    return `${open(h)}${scene}${k.defs()}</svg>`;
  }
  let y = top + H, foot = ''; const zoom = big === 1 ? '' : ` scale(${big})`, add = t => { foot += `<g transform="translate(0,${n1(y)})${zoom}">${t.svg}</g>`; y += t.h * big; };
  add(legend(g, nodes, links, ctx, page, k));
  // two runs are the same map before and after: one block that sets them side by side
  if (was) add(timeBlock(k, rows[rows.length - 1], page, g.unit, by, was, ctx.crew)); else for (const r of rows) add(timeBlock(k, r, page, g.unit, by, null, ctx.crew));
  if (g.source) { const t = wrap('Source: ' + g.source, 12, page - 64, 500, 3); add({ svg: t.map((s, i) => text(32, 8 + i * 16, s, 12, { c: 'var(--mute)' })).join(''), h: 6 + t.length * 16 }); }
  const h = Math.ceil(y + 8), floor = `<rect width="${w}" height="${h}" fill="${k.linear([[0, 'var(--floor)'], [.55, 'var(--floor2)'], [1, 'var(--floor3)']], 0, 0, .8, 1)}"/><rect width="${w}" height="${h}" fill="${k.radial([[0, 'var(--glow)', .95], [1, 'var(--glow)', 0]], .4, .22, .6)}"/>`;
  if (opt.report) Object.assign(opt.report, report, { h });
  return `${open(h)}${floor}${zoom ? `<g transform="${zoom.slice(1)}">${head.svg}</g>` : head.svg}${scene}${foot}${k.defs()}</svg>`;
}
// the round table under a conductor
function dial(k, a) {
  const r = 158, y = a.y + 14, at = (q, r) => `${n1(a.x + r * Math.cos(q))},${n1(y + r * Q * Math.sin(q))}`, ring = (r, y, more) => `<ellipse cx="${a.x}" cy="${y}" rx="${r}" ry="${n1(r * Q)}" ${more}/>`; let t = '';
  for (let i = 0; i < 60; i++) t += `M${at(i * Math.PI / 30, r)}L${at(i * Math.PI / 30, r - (i % 5 ? 7 : 13))}`;
  return ring(r + 24, y + 13, `fill="${k.radial([[0, 'var(--shade)', .2], [.8, 'var(--shade)', .16], [1, 'var(--shade)', 0]])}"`) + ring(r + 8, y + 8, `fill="${k.linear([[0, 'var(--side)'], [1, 'var(--side2)']])}"`) + ring(r + 8, y, `fill="${k.linear([[0, 'var(--card)'], [1, 'var(--card2)']], 0, 0, .7, 1)}" stroke="var(--edge)" stroke-width=".8"`) + `<path d="${t}" stroke="var(--agent)" stroke-opacity=".5" stroke-width="1.3"/>`;
}
module.exports = { parse, layout, render, diff, run, fmt, pct, many, mins, ST, esc, css: theme.css, flat: theme.flat, icons: [...new Set([...Object.keys(JOBS), ...Object.keys(IC), 'none', ...brands.names])] };
