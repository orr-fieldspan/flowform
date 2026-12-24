// Flowform renderer: a parsed map -> SVG (title, zones, nodes, routed links, legend, time per path), and the diff of two maps.
const F = require('./lib.js'), { Q, K, GL, IC, actsAs, badge, floor } = F;
const { parse, linkKey, facts, FLOW, DATA } = require('./parse.js');
const { run, fmt, mins, pct, share, guess } = require('./time.js');
const { layout: place, drawn, hubOf } = require('./layout.js');
const { routeAll, placeTags } = require('./route.js');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const INK = 'var(--ink)', MUTE = 'var(--mute)', CARD = 'var(--card)', BLUE = '#3d4cf0', DATACOL = '#a16207', OUT = '#64748b';
// ---- text ----
const tw = (t, fs, bold) => [...String(t)].reduce((s, c) => s + (/[ilj.,:;'|!()\[\] ]/.test(c) ? .3 : /[mwMW@%]/.test(c) ? .9 : /[A-Z0-9]/.test(c) ? .64 : .53), 0) * fs * (bold ? 1.05 : 1);
function wrap(t, fs, max, bold) {
  const out = []; let cur = '';
  for (const w of String(t).split(/\s+/)) { const n = cur ? cur + ' ' + w : w; if (cur && tw(n, fs, bold) > max) { out.push(cur); cur = w; } else cur = n; }
  if (cur) out.push(cur);
  return out;
}
const text = (x, y, t, fs, o = {}) => `<text x="${x}" y="${y}" font-size="${fs}" font-weight="${o.w || 500}" fill="${o.c || INK}"${o.a ? ` text-anchor="${o.a}"` : ''}${o.halo ? ` paint-order="stroke" stroke="${CARD}" stroke-width="4" stroke-linejoin="round"` : ''}>${esc(t)}</text>`;
const pillW = t => tw(t, 11, 1) + 18;
const pill = (x, y, t, bg, fg = '#fff', line) => `<g transform="translate(${x},${y})"><rect width="${pillW(t)}" height="19" rx="9.5" fill="${bg}"${line ? ` stroke="${line}" stroke-width="1.3"` : ''}/>${text(pillW(t) / 2, 13.4, t, 11, { w: 700, c: fg, a: 'middle' })}</g>`;

// ---- the grammar: one look per meaning ----
const LINE = {
  hand: { name: 'hands work on', col: 'var(--edge)', w: 2.8, head: 'full', dots: 2 },
  event: { name: 'starts', col: 'var(--edge)', w: 1.7, head: 'full', dash: '6 5', dots: 1 },
  wait: { name: 'waits on', col: '#a8a29e', w: 2, head: 'open', dash: '0.1 6', dots: 0 },
  control: { name: 'asks, assigns or runs', col: BLUE, w: 1.8, head: 'open', dots: 1 },
  escalate: { name: 'escalates', col: '#c2410c', w: 2.6, head: 'full', dots: 2 },
  money: { name: 'pays', col: '#15803d', w: 2.6, head: 'full', dots: 2 },
  checks: { name: 'checks', col: '#1e293b', w: 1.6, head: 'open', dash: '2 4', dots: 0 },
  reads: { name: 'reads data', col: DATACOL, w: 1.5, head: 'open', dots: 1, data: 1 },
  writes: { name: 'writes data', col: DATACOL, w: 2.8, head: 'full', dots: 1, data: 1 },
  rework: { name: 'sent back, done again', col: 'var(--rework)', w: 2.2, head: 'full', dots: 1 },
};
const look = t => (['runs', 'calls', 'assigns', 'asks'].includes(t) ? 'control' : t);
const show = v => (guess(v) ? v.replace(/\?\s*$/, '') + ' est.' : v);
const REVIEW = { rule: ['Auto check', '#0f766e'], model: ['AI check', BLUE], human: ['Human sign-off', '#b45309'] };
const KIND = { person: 'Person', role: 'Role', agent: 'AI agent', model: 'AI model', supervisor: 'Supervisor', system: 'Software', store: 'Data store', knowledge: 'Knowledge', external: 'Outside party', item: 'Work item', resource: 'Resource', queue: 'Queue', pool: 'Pool', trigger: 'Trigger', step: 'Step', gate: 'Split: one way out', end: 'End' };
const ENDNAME = { done: 'Done', dropped: 'Dropped', aside: 'Ends elsewhere' };
const KCOL = { person: K.person, role: K.person, agent: BLUE, supervisor: BLUE, model: K.model, system: '#78766f', store: K.store, knowledge: '#8a5a2b', external: OUT };
const ST = { added: '#16a34a', removed: '#dc2626', changed: '#d97706' };
const ZONE = { cloud: ['#0284c7', 'cloud'], local: ['#78716c', 'laptop'], vendor: ['#b45309', 'user', 1], customer: ['#b45309', 'user', 1] };

// a map can come from anyone, so nothing in it may reach the page as markup
const colour = c => (/^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%/deg]+\))$/i.test(c || '') ? c : undefined);
const brand = a => {
  const icon = Object.hasOwn(IC, a.icon || '') ? a.icon : undefined, image = /^(https:\/\/|data:image\/(png|jpe?g|webp|gif|svg\+xml)[;,])[^"'<>\s]+$/i.test(a.image || '') ? a.image : undefined;
  return icon || image || a.initials ? { icon, image, text: a.initials && esc(a.initials), tint: colour(a.tint) || '#444', fg: colour(a.fg) } : null;
};
function glyph(n, x, y, by) {
  const p = n.kind === 'step' && n.a.by ? by[n.a.by] : n, a = p.a, s = +(n.a.scale || 1), o = brand(a);
  switch (p.kind) {
    case 'system': return GL.system(x, y, s, o, a.api === 'none');
    case 'external': return GL.external(x, y, s, o, a.form, a.api === 'none');
    case 'role': return GL.role(x, y, s, o, +(a.holders || 1));
    case 'resource': return GL.resource(x, y, s, o, +(a.load || 2), +(a.capacity || 4));
    case 'end': return GL.end(x, y, s, o, a.status);
    default: return GL[p.kind](x, y, s, o);
  }
}
// caption under a node: name, who does it, what it is, times, pills
function caption(n, by, opt) {
  const a = n.a, L = [], P = [], p = a.by && by[a.by], f = (opt.facts || {})[n.id] || {}, c = opt.children && opt.children[a.drill || f.drill];
  wrap(n.name, 14.5, 178, 1).forEach(t => L.push([t, 14.5, { w: 750 }]));
  const small = (t, o = {}) => wrap(t, 12.2, 182).forEach(x => L.push([x, 12.2, { c: MUTE, ...o }]));
  if (p) small(p.name + (a.channel ? `, by ${a.channel}` : ''), { c: { person: '#b93a1c', role: '#b93a1c', agent: BLUE, model: '#0f766e', external: OUT }[p.kind] || '#57534e', w: 700 });
  const kind = n.kind === 'end' ? (a.status && a.status !== 'done' ? ENDNAME[a.status] : '') : ['step', 'gate', 'trigger'].includes(n.kind) ? '' : KIND[n.kind] + (n.kind === 'external' && a.form === 'system' ? "'s system" : '');
  const lead = [n.id === opt.hub ? 'Conductor' : '', kind].filter(Boolean).join(' · ');
  small([lead, a.role || a.goal].filter(Boolean).join(': ') || '');
  // what runs the agent and which model it uses, so that agents that share them can be seen to
  if (f.runtime || (f.model && n.kind !== 'system')) small([f.runtime, f.model].filter(Boolean).map(t => t.name).join(' · '));
  const time = [a.wait && `waits ${show(a.wait)}`, a.ct ? `${show(a.ct)} work` : c && c.expected.work && `${fmt(c.expected.work)}${c.guessed ? ' est.' : ''} work inside`, c && c.expected.wait && `${fmt(c.expected.wait)}${c.guessed ? ' est.' : ''} waiting inside`].filter(Boolean).join(' · ');
  if (time) small(time, { c: INK, w: 700 });
  if (a.limits) small('Limits: ' + a.limits, { c: '#b45309', w: 600 });
  if (opt.detail) small('changed: ' + opt.detail, { c: ST.changed, w: 700 });
  const rv = a.review || { check: 'rule', judge: 'human' }[a.step];
  if (rv && REVIEW[rv]) P.push(REVIEW[rv]);
  if (a.api === 'none') P.push(['No API', '#fff', '#b91c1c', '#b91c1c']);
  if (a.mode === 'deterministic') P.push(['Scripted, no AI', '#fff', '#57534e', '#a8a29e']);
  if (opt.security && (a.as || f.as)) P.push(['acts as ' + (a.as || f.as), '#334155']);
  const lines = L.filter(l => l[0]), pw = P.reduce((s, q) => s + pillW(q[0]) + 5, -5);
  const stack = pw > 200 ? P.length : P.length ? 1 : 0;
  const h = lines.reduce((s, l) => s + (l[1] > 13 ? 17.5 : 15.5), 0) + stack * 23;
  const w = Math.max(...lines.map(l => tw(l[0], l[1], (l[2].w || 0) > 600)), stack > 1 ? Math.max(...P.map(q => pillW(q[0]))) : P.length ? pw : 0);
  return { h, w, draw(x, y) {
    let s = '', yy = y;
    for (const [t, fs, o] of lines) { yy += fs > 13 ? 17.5 : 15.5; s += text(x, yy - 4, t, fs, { a: 'middle', halo: 1, ...o }); }
    if (stack === 1) { let px = x - pw / 2; for (const q of P) { s += pill(px, yy + 3, q[0], q[1], q[2], q[3]); px += pillW(q[0]) + 5; } }
    else P.forEach((q, i) => { s += pill(x - pillW(q[0]) / 2, yy + 3 + i * 23, q[0], q[1], q[2], q[3]); });
    return s;
  } };
}
const layout = (g, opt = {}) => { const by = Object.fromEntries(g.nodes.map(n => [n.id, n])), hub = opt.hub === undefined ? hubOf(g) : opt.hub, known = facts(g); return place(g, { ...opt, hub, textHeight: n => caption(n, by, { ...opt, hub, facts: known, detail: opt.status && opt.status['d:' + n.id] }).h }); };

// words that travel with a link
function linkText(l, by) {
  const sent = l.type === 'rework' && by[l.from].kind !== 'gate' ? l.a.rework ?? l.a.p : l.a.rework, p = l.a.p && l.a.p !== sent ? (share(l.a.p) == null ? 'share unknown' : show(l.a.p)) : '';
  const head = [l.label, l.a.channel && `by ${l.a.channel}`].filter(Boolean).join(', ');
  const again = sent && !String(l.label).includes(sent) ? (share(sent) == null ? 'nobody knows how often' : `${show(sent)} redone`) : '';
  const meta = [p, l.a.wait && `waits ${show(l.a.wait)}`, l.a.ct && `${show(l.a.ct)} work`, again, l.a.review && REVIEW[l.a.review] && REVIEW[l.a.review][0].toLowerCase()].filter(Boolean).join(' · ');
  return [...wrap(head, 12, 122, 1).map(t => [t, 12, 700]), ...wrap(meta, 11.5, 122, 1).map(t => [t, 11.5, 600])].filter(x => x[0]);
}

function render(g, opt = {}) {
  const by = Object.fromEntries(g.nodes.map(n => [n.id, n])), known = facts(g), S = opt.status || {}, L = opt.layout || layout(g, opt), P = L.P, nodes = drawn(g).filter(n => P[n.id]);
  const order = opt.order || {}, W = Math.max(L.W, opt.minW ?? 1120), dx = (W - L.W) / 2, top = opt.bare ? 0 : 84, H = L.H, box = {}, art = {};
  // ---- nodes ----
  for (const n of nodes) {
    const x = P[n.id][0] + dx, y = P[n.id][1] + top, gl = glyph(n, x, y, by), cap = caption(n, by, { ...opt, hub: L.hub, facts: known, detail: S['d:' + n.id] });
    const base = n.kind === 'trigger' || n.kind === 'end' ? 24 : 32, b = gl.bb;
    art[n.id] = { x, y, gl, cap };
    box[n.id] = { cx: x, glyph: [Math.min(b[0], x - 28) - 3, b[1] - 6, Math.max(b[2] + 9, x + 28), y + base], text: [x - cap.w / 2 - 3, y + base, x + cap.w / 2 + 3, y + base + cap.h + 4] };
  }
  // ---- zones: a named panel round neighbours that run in the same place ----
  let zones = ''; const zoneTags = [];
  for (const z of g.zones) {
    const mem = nodes.filter(n => known[n.id].on === z.id), rect = ids => ids.reduce((r, i) => { const { glyph: a, text: t } = box[i]; return [Math.min(r[0], a[0], t[0]), Math.min(r[1], a[1]), Math.max(r[2], a[2], t[2]), Math.max(r[3], t[3])]; }, [1e9, 1e9, -1e9, -1e9]);
    let groups = mem.map(n => [n.id]);
    for (let go = true; go; ) {
      go = false;
      outer: for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
        const both = [...groups[i], ...groups[j]], r = rect(both);
        if (nodes.some(n => !both.includes(n.id) && [box[n.id].glyph, box[n.id].text].some(b => b[0] < r[2] + 8 && b[2] > r[0] - 8 && b[1] < r[3] + 6 && b[3] > r[1] - 26))) continue;
        groups[i] = both; groups.splice(j, 1); go = true; break outer;
      }
    }
    const [c, ic, ext] = ZONE[z.kind] || ZONE.local;
    for (const m of groups) {
      const r = rect(m), x = r[0] - 9, y = r[1] - 25, w = tw(z.name, 11.5, 1) + 34;
      zones += `<rect x="${x}" y="${y}" width="${Math.max(r[2] - r[0] + 18, w + 8)}" height="${r[3] - y + 7}" rx="14" fill="${c}" fill-opacity="${ext ? .07 : .06}" stroke="${c}" stroke-opacity=".65" stroke-width="1.4"${ext ? ' stroke-dasharray="7 5"' : ''}/>` +
        `<g transform="translate(${x},${y - 10})"><rect width="${w}" height="21" rx="10.5" fill="${c}"/><path d="${IC[ic]}" transform="translate(8,4.2) scale(.78)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>${text(26, 14.6, z.name, 11.5, { w: 700, c: '#fff' })}</g>`;
      zoneTags.push([x, y - 10, x + w, y + 11]);
    }
  }
  // ---- maps opened in place: a frame round the inner map, whose button closes it again ----
  let frames = '';
  for (const f of opt.frames || []) {
    const x = f.x0 + dx, y = f.y0 + top, w = f.x1 - f.x0, h = f.y1 - f.y0, c = ST[f.status] || '#4f46e5', nm = wrap(f.name, 13, w - 60, 1)[0], sub = f.title && f.title !== f.name ? wrap(f.title, 13, w - 74 - tw(nm, 13, 1))[0] : '';
    frames += `<g class="ff-frame" data-id="${esc(f.id)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="${CARD}" fill-opacity=".72"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="${c}" fill-opacity=".05" stroke="${c}" stroke-opacity=".7" stroke-width="1.6"${f.status === 'removed' ? ' stroke-dasharray="7 5"' : ''}/>` +
      `<g class="ff-minus" data-id="${esc(f.id)}" data-name="${esc(f.name)}"><rect x="${x}" y="${y}" width="${tw(nm, 13, 1) + tw(sub || '', 13) + (sub ? 62 : 52)}" height="38" fill="transparent"/><circle cx="${x + 21}" cy="${y + 20}" r="10" fill="${c}" stroke="#fff" stroke-width="2"/><path d="M${x + 16.5},${y + 20}h9" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>` +
      text(x + 38, y + 24.5, nm, 13, { w: 800, c }) + (sub ? text(x + 48 + tw(nm, 13, 1), y + 24.5, sub, 13, { c: MUTE }) : '') + '</g></g>';
    zoneTags.push([x, y, x + tw(nm, 13, 1) + tw(sub || '', 13) + 62, y + 34]);
  }
  // ---- links: data flows the way the arrow points, so a read runs from the store to its reader ----
  const links = [];
  for (const l of g.links) {
    if (!box[l.from] || !box[l.to]) continue;
    const ends = l.type === 'reads' ? [l.to, l.from] : [l.from, l.to], b = { l, look: LINE[look(l.type)], data: DATA.includes(l.type) };
    if (l.a.via) links.push({ ...b, from: ends[0], to: l.a.via }, { ...b, from: l.a.via, to: ends[1], quiet: 1 }); else links.push({ ...b, from: ends[0], to: ends[1] });
  }
  const frame = [14, top - 8, W - 14, top + H - 8], routes = routeAll(links, box, frame, zoneTags);
  const tags = links.map((k, i) => { const T = k.quiet ? [] : linkText(k.l, by), num = k.quiet ? '' : S['l:' + linkKey(k.l)] === 'removed' ? '' : order[linkKey(k.l)] || ''; return { i, T, num, w: T.length ? Math.max(...T.map(t => tw(t[0], t[1], 1))) + 8 : 0, h: T.length * 14.5 + 3 }; }).filter(t => t.T.length || t.num);
  const spots = placeTags(tags, routes, [...Object.values(box).flatMap(b => [b.glyph, b.text]), ...zoneTags], frame);
  let lines = '', words = '';
  links.forEach((k, i) => {
    const st = S['l:' + linkKey(k.l)], v = { ...k.look, ...(st ? { col: ST[st], ...(st === 'removed' ? { dash: '6 5', dots: 0 } : {}) } : {}) }, q = routes[i], id = `r${opt.uid || ''}${i}`, n = q.pts.length, e = q.pts[n - 1];
    const back = q.pts[Math.max(0, n - 4)], ang = Math.atan2(e[1] - back[1], e[0] - back[0]) * 180 / Math.PI, z = 6 + v.w * 1.7;
    lines += `<g class="ff-link" data-key="${esc(linkKey(k.l))}"${st === 'removed' ? ' opacity=".6"' : ''}><path id="${id}" d="${q.d}" fill="none" stroke="${CARD}" stroke-width="${v.w + 5}" stroke-opacity=".85"/><path d="${q.d}" fill="none" stroke="${v.col}" stroke-width="${v.w}" stroke-linecap="round"${v.dash ? ` stroke-dasharray="${v.dash}"` : ''}/>` +
      `<path d="M${-z},${-z * .55}L0,0L${-z},${z * .55}${v.head === 'full' ? 'Z' : ''}" transform="translate(${e[0].toFixed(1)},${e[1].toFixed(1)}) rotate(${ang.toFixed(1)})" ${v.head === 'full' ? `fill="${v.col}"` : `fill="none" stroke="${v.col}" stroke-width="${Math.max(1.8, v.w)}" stroke-linecap="round" stroke-linejoin="round"`}/>`;
    for (let d = 0; d < v.dots; d++) lines += `<circle r="${v.w > 2.5 ? 3.4 : 2.8}" fill="${v.col}" class="anim"><animateMotion dur="2.8s" begin="${(-d * 2.8 / v.dots).toFixed(2)}s" repeatCount="indefinite"><mpath href="#${id}"/></animateMotion></circle>`;
    lines += '</g>';
    k.col = v.col;
  });
  for (const t of tags) {
    const s = spots[t.i], c = links[t.i].col;
    words += `<g class="ff-words" data-key="${esc(linkKey(links[t.i].l))}">`;
    if (s.box) t.T.forEach((x, j) => { words += text(((s.box[0] + s.box[2]) / 2).toFixed(1), (s.box[1] + 12.5 + j * 14.5).toFixed(1), x[0], x[1], { w: x[2], c, a: 'middle', halo: 1 }); });
    if (t.num) { const w = Math.max(11, tw(t.num, 11.5, 1) / 2 + 5); words += `<rect x="${(s.p[0] - w).toFixed(1)}" y="${(s.p[1] - 11).toFixed(1)}" width="${(2 * w).toFixed(1)}" height="22" rx="11" fill="${CARD}" stroke="${c}" stroke-width="2"/>${text(s.p[0].toFixed(1), (s.p[1] + 4.2).toFixed(1), t.num, 11.5, { w: 800, c, a: 'middle' })}`; }
    words += '</g>';
  }
  // ---- draw nodes ----
  let body = '', under = '';
  if (L.hub && art[L.hub]) { const { x, y } = art[L.hub]; let t = ''; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r2 = i % 2 ? 60 : 65; t += `M${x + 54 * Math.cos(a)},${y + 54 * Q * Math.sin(a)}L${x + r2 * Math.cos(a)},${y + r2 * Q * Math.sin(a)}`; } under += `<ellipse cx="${x}" cy="${y}" rx="50" ry="${50 * Q}" fill="${BLUE}" fill-opacity=".1" stroke="${BLUE}" stroke-opacity=".5"/><path d="${t}" stroke="${BLUE}" stroke-opacity=".45" stroke-width="1.4"/>`; }
  for (const n of nodes) {
    const { x, y, gl, cap } = art[n.id], st = S['n:' + n.id], ell = (r, o) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * Q}" ${o}/>`;
    if (n.kind === 'step' && !st) under += `<path d="M${x},${y - 46 * Q}L${x + 46},${y}L${x},${y + 46 * Q}L${x - 46},${y}Z" fill="var(--floor)" stroke="var(--edge)" stroke-opacity=".28"/>`;
    if (st) under += ell(52, `fill="${ST[st]}" fill-opacity="${st === 'removed' ? 0 : .15}" stroke="${ST[st]}" stroke-width="2"${st === 'removed' ? ' stroke-dasharray="6 5"' : ''}`);
    const mark = st ? `<g transform="translate(${box[n.id].glyph[0] - 4},${box[n.id].glyph[1] + 8})"><circle r="12" fill="${ST[st]}"/>${text(0, 5.5, { added: '+', removed: '−', changed: '~' }[st], 17, { w: 800, c: '#fff', a: 'middle' })}</g>` : '';
    const plus = n.a.drill ? `<g class="ff-plus" transform="translate(${box[n.id].glyph[0] + 2},${y + 10})"><circle r="10" fill="#4f46e5" stroke="#fff" stroke-width="2"/><path d="M-4.5,0H4.5M0,-4.5V4.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></g>` : '';
    const b = box[n.id];
    body += `<g class="ff-node" data-id="${n.id}" data-name="${esc(n.name)}"${n.a.drill ? ` data-drill="${esc(n.a.drill)}"` : ''}><g${st === 'removed' ? ' opacity=".35" style="filter:grayscale(1)"' : ''}>${gl.svg}${cap.draw(x, y + (n.kind === 'trigger' || n.kind === 'end' ? 24 : 32))}</g>${plus}${mark}<rect class="ff-hit" x="${Math.min(b.glyph[0], b.text[0])}" y="${b.glyph[1]}" width="${Math.max(b.glyph[2], b.text[2]) - Math.min(b.glyph[0], b.text[0])}" height="${b.text[3] - b.glyph[1]}" rx="14" fill="transparent"/></g>`;
  }
  // ---- only the picture: a page that shows the title, legend and times itself ----
  if (opt.bare) {
    const w = Math.ceil(W), h = Math.ceil(top + H);
    if (opt.report) Object.assign(opt.report, { w, h, box, legend: legend(g, nodes, links, S, opt.legendW || W, by) });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(g.title || 'Process map')}">${STYLE}${F.DEFS}${frames}${zones}${under}${lines}${body}<g pointer-events="none">${words}</g></svg>`;
  }
  // ---- title ----
  const state = { 'as-is': ['As it works today', '#57534e'], proposed: ['Proposed', '#7c3aed'] }[g.state] || (g.state ? [g.state, '#57534e'] : null);
  let head = text(32, 41, g.title || 'Process map', 22, { w: 800 }), hx = 32;
  if (state) { head += pill(hx, 53, state[0], state[1]); hx += pillW(state[0]) + 10; }
  if (g.volume) head += text(hx, 67, g.volume, 13, { c: MUTE });
  // ---- legend and time ----
  const leg = legend(g, nodes, links, S, W, by), rows = (opt.ribbons || []).map(r => timeBlock(r, W, g.unit));
  let y = top + H + 6, foot = `<path d="M32,${y}H${W - 32}" stroke="var(--line)"/>` + `<g transform="translate(0,${y})">${leg.svg}</g>`;
  y += leg.h;
  for (const r of rows) { foot += `<path d="M32,${y}H${W - 32}" stroke="var(--line)"/><g transform="translate(0,${y})">${r.svg}</g>`; y += r.h; }
  if (g.source) { foot += text(32, y + 16, 'Source: ' + g.source, 11.5, { c: MUTE }); y += 28; }
  const h = Math.ceil(y + 6), w = Math.ceil(W);
  const report = { w, h, crossings: routes.reduce((s, q) => s + q.hits, 0), covered: tags.filter(t => spots[t.i].hit > 0).map(t => linkKey(links[t.i].l)), box };
  if (opt.report) Object.assign(opt.report, report);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(g.title || 'Process map')}">${STYLE}${F.DEFS}<rect width="${w}" height="${h}" fill="${CARD}"/><g><clipPath id="fl${opt.uid || ''}"><rect y="${top}" width="${w}" height="${H}"/></clipPath><g clip-path="url(#fl${opt.uid || ''})" transform="translate(0,0)">${floor(w, top + H)}</g></g>${head}${frames}${zones}${under}${lines}${body}<g pointer-events="none">${words}</g>${foot}</svg>`;
}
const STYLE = `<style>svg{--card:#fff;--ink:#151514;--mute:#6f6d67;--line:#e3e2dd;--floor:#efeee9;--grid:#f3f2ee;--edge:#1a1a19;--agent:#3d4cf0;--risk:#e5482d;--rework:#d61f69;--paper:#fbfaf7}text{font-family:"Hanken Grotesk",system-ui,sans-serif}</style>`;

// Only what this map uses, in one or more rows
function legend(g, nodes, links, S, W, by) {
  const items = [], kinds = [...new Set(nodes.map(n => (n.kind === 'step' && n.a.by ? by[n.a.by] : n)).map(n => (n.kind === 'end' ? 'end:' + (n.a.status || 'done') : n.kind === 'external' && n.a.form === 'system' ? 'external:system' : n.kind)))];
  for (const k of kinds) {
    const [kd, st] = k.split(':'), s = .4;
    const gl = kd === 'end' ? GL.end(0, 6, s, null, st) : kd === 'external' ? GL.external(0, 11, s, null, st) : GL[kd](0, 11, s, {});
    items.push([kd === 'end' ? ENDNAME[st] : KIND[kd] + (st ? "'s system" : ''), 38, `<g transform="translate(15,3)">${gl.svg}</g>`]);
  }
  for (const k of Object.keys(LINE)) if (links.some(l => look(l.l.type) === k)) {
    const v = LINE[k], z = 5 + v.w * 1.2;
    items.push([v.name, 46, `<path d="M0,0H34" stroke="${v.col}" stroke-width="${v.w}" stroke-linecap="round"${v.dash ? ` stroke-dasharray="${v.dash}"` : ''}/><path d="M${38 - z},${-z * .55}L38,0L${38 - z},${z * .55}${v.head === 'full' ? 'Z' : ''}" ${v.head === 'full' ? `fill="${v.col}"` : `fill="none" stroke="${v.col}" stroke-width="1.8"`}/>`]);
  }
  if (nodes.some(n => n.a.drill)) items.push(['opens a map inside', 24, `<circle cx="9" r="8" fill="#4f46e5"/><path d="M5.4,0H12.6M9,-3.6V3.6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`]);
  for (const s of ['added', 'removed', 'changed']) if (Object.values(S).includes(s)) items.push([s, 24, `<circle cx="9" r="8" fill="${ST[s]}"/>`]);
  let x = 32, y = 28, svg = '';
  for (const [t, w, d] of items) { const full = w + tw(t, 12.2) + 24; if (x + full > W - 20) { x = 32; y += 34; } svg += `<g transform="translate(${x},${y})">${d}${text(w, 4.3, t, 12.2, { c: MUTE })}</g>`; x += full; }
  return { svg, h: y + 26 };
}

// One row per way the run can go. Boxes are steps, not to scale: hatched is waiting, solid is work.
function timeBlock({ R, title, hl = {}, seq = 0 }, W, unit) {
  const one = unit || 'run'; title = title || `Time for one ${one}`;
  const rows = R.paths, many = rows.length > 1, LW = many ? 236 : 0, RW = 150, x0 = 32 + LW, room = W - 64 - LW - RW, max = Math.max(1, ...rows.map(r => r.steps.length)), cw = Math.min(210, room / max), pid = 'ht' + title.replace(/\W/g, '') + seq;
  let s = `<defs><pattern id="${pid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--floor)"/><path d="M0,0V6" stroke="#c4c0b8" stroke-width="2"/></pattern></defs>`;
  const m = R.main, big = [];
  if (!rows.some(r => r.steps.length)) return { svg: s + text(32, 30, `${title}: no times recorded yet`, 14, { w: 700, c: MUTE }), h: 50 };
  const ok = rows.filter(r => !r.end || r.end.status === 'done').map(r => r.total), lo = fmt(Math.min(...ok)), hi = fmt(Math.max(...ok)), spread = many && m.share == null && ok.length && lo !== hi;
  big.push([!ok.length ? `${fmt(m.total)} per ${one}` : many && m.share != null ? `${pct(m.share)} finish in ${fmt(m.total)}` : spread ? `${lo} to ${hi} end to end` : `${fmt(m.total)} end to end`, 1]);
  if (!many) big.push([`${m.work ? fmt(m.work) + ' work' : 'work not recorded'}, ${m.wait ? fmt(m.wait) + ' waiting' : 'no waiting recorded'}`]);
  if (R.average) big.push([`average ${fmt(R.average.total)} per finished ${one}`]);
  if (R.finishes != null && R.finishes < .9995) big.push(R.dropped ? [`${pct(1 - R.finishes)} not recorded as finished`, 2] : [`${pct(1 - R.finishes)} end elsewhere`]);
  if (many && R.finishes === 1) big.push(['no work dropped']);
  s += text(32, 32, title, 14.5, { w: 800 }) + (R.guessed ? pill(32 + tw(title, 14.5, 1) + 14, 18.5, 'Includes estimates to confirm', '#fff', '#b45309', '#d97706') : '') + `<text x="${W - 32}" y="32" text-anchor="end" font-size="14.5" fill="${MUTE}">${big.map(([t, k], i) => `<tspan font-weight="${k ? 800 : 500}" fill="${k === 1 ? INK : k ? '#b91c1c' : MUTE}">${i ? ' · ' : ''}${esc(t)}</tspan>`).join('')}</text>`;
  let y = 48;
  const twin = r => rows.filter(q => q.end && r.end && q.end.id === r.end.id).length > 1;
  for (const r of rows) {
    const col = r.end ? { done: K.ok, dropped: K.risk, aside: '#78716c' }[r.end.status] || K.ok : '#78716c';
    if (many) {
      const br = r.branches.map(l => `${R.names[l.from]} ${l.label}`), nm = twin(r) && br.length ? br.join(', ') : r.end ? r.end.name : 'Runs to the end';
      const L2 = wrap(nm, 13, LW - 24, 1).slice(0, 2);
      s += `<circle cx="38" cy="${y + 13}" r="5.5" fill="${col}"/>` + L2.map((t, i) => text(51, y + 17 + i * 15, t, 13, { w: 700 })).join('') + text(51, y + 17 + L2.length * 15, r.share == null ? (r.atMost < 1 ? `share unknown, at most ${pct(r.atMost)}` : 'share unknown') : `${pct(r.share)} of ${one}s`, 11.8, { c: MUTE });
    }
    r.steps.forEach((x, i) => {
      const cx = x0 + i * cw, w = cw - 5, a = x.wait ? (x.ct ? .5 : 1) : 0, c = KCOL[x.kind] || '#78766f', ring = hl[x.key];
      s += `<rect x="${cx}" y="${y}" width="${w}" height="26" rx="6" fill="${c}"/>` + (a ? `<path d="M${cx + 6},${y}H${cx + w * a - (a === 1 ? 6 : 0)}${a === 1 ? `a6,6 0 0 1 6,6v14a6,6 0 0 1 -6,6` : 'v26'}H${cx + 6}a6,6 0 0 1 -6,-6v-14a6,6 0 0 1 6,-6Z" fill="url(#${pid})"/>` : '') + (ring ? `<rect x="${cx}" y="${y}" width="${w}" height="26" rx="6" fill="none" stroke="${ring}" stroke-width="3"/>` : '');
      // the longest wording that fits its half of the box
      const fit = (room, ...t) => t.find(v => tw(v, 11.5, 1) <= room - 6) || t[t.length - 1], est = x.est ? ' est.' : '';
      if (a) s += text(cx + w * a / 2, y + 17.5, fit(w * a, `wait ${fmt(x.wait)}${est}`, `wait ${fmt(x.wait)}`, fmt(x.wait)), 11.5, { w: 700, c: '#44423d', a: 'middle', halo: 1 });
      if (x.ct) s += text(cx + w * (1 + a) / 2, y + 17.5, fit(w * (1 - a), fmt(x.ct) + (est || ' work'), fmt(x.ct)), 11.5, { w: 700, c: '#fff', a: 'middle' });
      const num = R.order[x.key]; let nm = (num ? num + ' ' : '') + x.name;
      const two = wrap(nm, 11.2, w - 2); if (two.length > 2) { two.length = 2; two[1] = two[1].replace(/.?$/, '…'); }
      two.forEach((t, k) => { s += text(cx + 1, y + 40 + k * 13, t, 11.2, { c: MUTE }); });
    });
    if (!r.steps.length) s += text(x0, y + 17, 'no times recorded on this way', 12, { c: MUTE });
    s += text(W - 32, y + 14, r.steps.length ? fmt(r.total) : '', 14.5, { w: 800, a: 'end' }) + (r.steps.length ? text(W - 32, y + 31, r.work ? `${fmt(r.work)} work` : 'work not recorded', 11.8, { c: MUTE, a: 'end' }) : '');
    y += 62;
    if (r.marks.length) { s += text(x0, y - 1, r.marks.map(k => `${k.name} after ${fmt(k.at)}`).join(' · '), 12, { w: 700, c: '#15803d' }); y += 16; }
  }
  const gaps = [...new Set(rows.flatMap(r => r.untimed))], notes = ['Boxes show order, not length'];
  if (R.rework.length) notes.push(`repeat work is included (${R.rework.map(l => show(l.a.rework ?? l.a.p)).join(', ')} sent back)`);
  if (gaps.length) notes.push(`no time recorded for: ${gaps.join(', ')}`);
  for (const t of wrap(notes.map(t => t[0].toUpperCase() + t.slice(1)).join('. ') + '.', 11.8, W - 80)) { s += text(32, y + 8, t, 11.8, { c: MUTE }); y += 16; }
  return { svg: s, h: y + 12 };
}

// ---- diff ----
const sig = o => JSON.stringify(Object.entries(o).sort());
const HINTS = ['at', 'icon', 'tint', 'fg', 'image', 'initials', 'scale'];
const real = a => Object.fromEntries(Object.entries(a).filter(([k]) => !HINTS.includes(k)));
function diff(a, b) {
  const S = {}, changes = [], U = { ...b, title: b.title || a.title, zones: [...b.zones], nodes: [], links: [] };
  const an = Object.fromEntries(a.nodes.map(n => [n.id, n])), bn = Object.fromEntries(b.nodes.map(n => [n.id, n])), nm = id => (bn[id] || an[id]).name, none = v => v ?? 'none';
  for (const n of b.nodes) {
    U.nodes.push(n); const o = an[n.id];
    if (!o) { S['n:' + n.id] = 'added'; changes.push(['+', `${n.kind} ${n.name}`, 'n:' + n.id]); continue; }
    const x = real(o.a), y = real(n.a), keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => x[k] !== y[k]);
    if (o.kind !== n.kind) keys.unshift('kind'); if (o.name !== n.name) keys.unshift('name');
    if (!keys.length) continue;
    S['n:' + n.id] = 'changed'; S['d:' + n.id] = keys.slice(0, 2).join(', ');
    changes.push(['~', `${n.name}: ` + keys.map(k => (k === 'kind' ? `${o.kind} → ${n.kind}` : k === 'name' ? `"${o.name}" → "${n.name}"` : `${k} ${none(x[k])} → ${none(y[k])}`)).join('; '), 'n:' + n.id]);
  }
  for (const n of a.nodes) if (!bn[n.id]) { U.nodes.push(n); S['n:' + n.id] = 'removed'; changes.push(['−', `${n.kind} ${n.name}`, 'n:' + n.id]); }
  for (const z of a.zones) if (!U.zones.some(x => x.id === z.id)) U.zones.push(z);
  const al = Object.fromEntries(a.links.map(l => [linkKey(l), l])), bl = Object.fromEntries(b.links.map(l => [linkKey(l), l]));
  const vb = { hand: 'hands to', event: 'starts', wait: 'waits on', escalate: 'escalates to', money: 'pays', rework: 'sends back to' }, say = l => `${nm(l.from)} ${vb[l.type] || l.type} ${nm(l.to)}`;
  for (const l of b.links) {
    U.links.push(l); const o = al[linkKey(l)];
    if (!o) { S['l:' + linkKey(l)] = 'added'; changes.push(['+', say(l) + (l.label ? ` "${l.label}"` : ''), 'l:' + linkKey(l)]); }
    else if (o.label !== l.label || sig(o.a) !== sig(l.a)) { S['l:' + linkKey(l)] = 'changed'; changes.push(['~', `${say(l)}: ` + [o.label !== l.label ? `"${o.label}" → "${l.label}"` : '', ...Object.keys({ ...o.a, ...l.a }).filter(k => o.a[k] !== l.a[k]).map(k => `${k} ${none(o.a[k])} → ${none(l.a[k])}`)].filter(Boolean).join('; '), 'l:' + linkKey(l)]); }
  }
  for (const l of a.links) if (!bl[linkKey(l)]) { U.links.push(l); S['l:' + linkKey(l)] = 'removed'; changes.push(['−', say(l), 'l:' + linkKey(l)]); }
  return { union: U, status: S, changes };
}
module.exports = { parse, layout, render, diff, run, fmt, pct, mins, ST, esc };
