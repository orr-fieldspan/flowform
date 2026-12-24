// One actor on the map: the tile it stands on, the piece, its words, and where lines may touch it. Everything is measured from
// the actor's place: x in the middle, y where the main line passes.
const { Q, contrast, n1 } = require('./solid.js'), { piece, coin, token, pile, FLAT, setsOff } = require('./pieces.js'), { width, wrap, esc, text } = require('./type.js');
const { IC, glyph } = require('./icons.js'), { jobOf, isHat } = require('./hats.js'), brands = require('./brands.js');
const { facts, AGENTS: AI, readCount } = require('./parse.js'), { fmt, labour, guess } = require('./time.js');

const HALF = 84, TOP = 46, INNER = 148, LIP = 8, FEET = 28; // half a tile, how far it reaches above the line, room for words, thickness, where pieces stand
const FREE = ['trigger', 'gate', 'end'], PEOPLE = ['person', 'role'], OWN = ['agent', 'supervisor', 'model', 'system', 'store', 'knowledge'];
const KIND = { person: 'Person', role: 'Role', agent: 'AI agent', model: 'AI model', supervisor: 'AI supervisor', system: 'Software', store: 'Data store', knowledge: 'Knowledge', external: 'Outside party', item: 'Work item', resource: 'Limited capacity', queue: 'Queue', pool: 'Pool', trigger: 'Starts here', step: 'Step', gate: 'Decision', end: 'End' };
const ENDNAME = { done: 'Done', dropped: 'Dropped', aside: 'Not finished here' };
// the theme colour that names a kind
const TONE = { person: 'person', role: 'person', agent: 'agent', supervisor: 'agent', model: 'model', system: 'system', store: 'store', knowledge: 'book', external: 'outside', resource: 'system', queue: 'system', pool: 'system', item: 'system' };
const REVIEW = { rule: ['Automatic check', 'check'], model: ['Checked by AI', 'star4'], human: ['Human sign-off', 'user'] };
const STATUS = { added: ['New', 'M-4.6,0H4.6M0,-4.6V4.6'], removed: ['Removed', 'M-4.6,0H4.6'], changed: ['Changed', 'M-4.8,-2.2H4.8M-4.8,2.2H4.8'] };
// a value from a map may be any word, also one that every object knows, such as "constructor"
const pick = (table, name) => (Object.hasOwn(table, name || '') ? table[name] : undefined);
const show = v => (guess(v) ? v.replace(/\?\s*$/, '') + ' est.' : v);

// How much work something is, in words: "4m work, 6 times, 3 at once". What it costs: "costs 0.30 USD each time".
const count = v => readCount(v).v || 1, together = a => Math.min(count(a.times), count(a.parallel)); // how many work at the same time
function effort(a) {
  const n = k => count(a[k]), times = n('times'), side = together(a), rest = [times > 1 && side < times && `${show(a.times)} times`, side > 1 && `${side} at once`, n('people') > 1 && `${show(a.people)} people`, n('batch') > 1 && `for ${show(a.batch)} together`].filter(Boolean);
  return a.ct ? [`${show(a.ct)} work`, ...rest].join(', ') : '';
}
const price = a => (a.cost ? `costs ${show(a.cost).replace(/\s*\/\s*h\b/, ' an hour')}${/\/\s*h\b/.test(a.cost) || count(a.times) < 2 ? '' : ' each time'}` : '');

// ---- a map can come from anyone, so nothing in it may reach the page as markup, and nothing in it may call home ----
const colour = c => (/^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%/deg]+\))$/i.test(c || '') ? c : undefined);
const picture = u => (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(u || '') ? u : undefined);
// What identifies an actor. A picture comes first, then the mark of a tool it names, then an icon, then initials.
function emblem(n) {
  const a = n.a, image = picture(a.image); if (image) return { image };
  const tint = [a.tint, a.fg].map(colour).find(c => c && contrast(c, '#ffffff') > 1.6), letters = a.initials && { text: esc([...a.initials].slice(0, 4).join('')), c: tint };
  if (a.icon === 'none') return letters || null;
  const tool = OWN.includes(n.kind) || (n.kind === 'external' && a.form === 'system'), b = brands.find(a.icon) || (tool ? brands.find(n.name) : null);
  if (b) return { d: b.d, c: b.c, id: b.id };
  return pick(IC, a.icon) && !(letters && PEOPLE.includes(n.kind)) ? { icon: a.icon, c: tint } : letters || null;
}

// ---- who an agent is ----
// Its job comes first and gives it a hat. What runs it and which model it uses are facts about it, and show as small marks.
const mark = ({ id, name }, by) => {
  const n = by[id], image = n && picture(n.a.image), b = brands.find(n && n.a.icon) || brands.find(name);
  return image ? { image } : b ? { d: b.d, c: b.c, id: b.id } : { text: esc((name.match(/[\p{L}\p{N}]+/gu) || ['?']).slice(0, 2).map(w => [...w][0].toUpperCase()).join('')) };
};
// For every agent, and for every step that an agent does: { hat: { job, n }, runs, model, host }.
// runs and model are { id, name, mark }; host is the one of them on its coin. n counts the agents with the same job, so that two of
// them do not look alike.
function crew(g, hub) {
  const by = Object.fromEntries(g.nodes.map(n => [n.id, n])), known = facts(g), out = {}, worn = {}, chip = q => (q ? { ...q, mark: mark(q, by) } : null), set = n => (isHat(n.a.icon) ? n.a.icon : null);
  for (const n of g.nodes) {
    const p = n.kind === 'step' ? by[n.a.by] : n; if (!p || !AI.includes(p.kind)) continue;
    // Its line says which hat, or its name does. "Claude Code" names a product and no job, so there each step tells what it takes.
    const named = brands.rest(p.name), task = !named && n !== p ? set(n) || jobOf(n.name, true) : null, does = () => g.nodes.filter(s => s.kind === 'step' && s.a.by === p.id).map(s => jobOf(s.name, true)).find(Boolean);
    const job = set(p) || task || (p.id === hub ? 'captain' : jobOf(named) || jobOf(p.a.role, true) || jobOf(p.a.goal, true) || (named && does()) || (p.kind === 'supervisor' ? 'shield' : null));
    const same = job ? (worn[job] ??= []) : []; if (job && !same.includes(p.id)) same.push(p.id);
    const { runtime, model } = known[p.id], runs = chip(runtime), thinks = chip(model), own = brands.find(p.name) && { name: p.name, mark: mark(p, by) };
    out[n.id] = { hat: job && { job, n: same.indexOf(p.id) }, runs, model: thinks, host: runs || own || thinks };
  }
  return out;
}
// what a piece shows of its actor; `who` is its entry in crew()
function face(n, who) {
  if (!AI.includes(n.kind)) return emblem(n);
  const own = emblem(n) || {}; return { ...(own.image || own.text ? own : who && who.host ? who.host.mark : {}), hat: who && who.hat };
}

// how far each piece reaches from its foot: half its width, up, down, and how large it is drawn on a tile
function reach({ kind, a }, copies = 1) {
  switch (kind) {
    case 'agent': case 'supervisor': return copies > 1 ? [50, 90, 13, 1.06] : [33, 90, 13, 1.14];
    case 'person': return [26, 68, 14, 1.28]; case 'role': return a.holders > 1 ? [46, 68, 14, 1.2] : [26, 68, 14, 1.28];
    case 'external': return a.form === 'system' ? [39, 76, 14, 1.14] : [26, 68, 14, 1.28];
    case 'system': return [39, 76, 14, 1.14]; case 'store': return [28, 63, 16, 1.1]; case 'model': return [49, 39, 30, 1.04]; case 'knowledge': return [38, 57, 22, 1.04];
    case 'item': return [25, 78, 9, 1.08]; case 'queue': return [52, 28, 13, 1.1]; case 'pool': return [47, 42, 18, 1.1];
    case 'resource': { const n = Math.max(1, Math.min(8, +a.capacity || 4)); return [Math.ceil(n / (n > 4 ? 2 : 1)) * 10.5 + 8, 44, n > 4 ? 19 : 12, 1.1]; }
    default: return [30, 46, 17, 1.14];
  }
}

// ---- small labels with a round end ----
// look: ink on white, white on ink, or white on the colour of a change; the pattern says that nothing happens here
const pillW = (t, z = 1, icon) => width(t, 11 * z) + 18 * z + (icon ? 13.5 * z : 0);
function pill(x, y, t, { icon, fill = 'var(--card)', ink = 'var(--ink)', line = ink, over, z = 1 } = {}) {
  const w = pillW(t, z, icon), h = 19 * z, l = x - w / 2, r = f => `<rect x="${n1(l)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(h / 2)}" ${f}/>`;
  const mark = !icon ? '' : icon[0] === 'M' ? `<path d="${icon}" transform="translate(${n1(l + 13 * z)},${n1(y + h / 2)}) scale(${n1(8.4 * z) / 10})" fill="none" stroke="${ink}" stroke-width="2.3" stroke-linecap="round"/>` : glyph(icon, l + 13 * z, y + h / 2, 11 * z, ink);
  return r(`fill="${fill}"`) + (over ? r(`fill="${over}"`) : '') + r(`fill="none" stroke="${line}" stroke-width="1.2"`) + mark + text(l + (icon ? 20.5 : 9) * z, y + 13.3 * z, t, n1(11 * z), { w: 700, c: ink });
}
const waits = (k, t, z) => ({ t, o: { icon: 'clock', line: 'var(--wait)', over: hatch(k), z } });
const hatch = k => `url(#${k.keep('hatch', i => `<pattern id="${i}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0V6" stroke="var(--wait)" stroke-opacity=".34" stroke-width="2"/></pattern>`)})`;

// what is written under a piece; z enlarges the type, for phones
function words(n, ctx) {
  const { by, opt, hub, z = 1 } = ctx, a = n.a, p = a.by && by[a.by], c = opt.children && opt.children[ctx.known[n.id].drill], rows = [], free = FREE.includes(n.kind), st = ctx.status['n:' + n.id], what = ctx.status['d:' + n.id], gone = st === 'removed', who = ctx.crew && ctx.crew[n.id];
  const line = (t, size, o = {}, most = 9) => { const mark = o.icon || o.coin ? 16 * z : 0; if (t) for (const [i, s] of wrap(t, size * z, (free ? 160 : INNER) - mark, o.w, most).entries()) rows.push({ t: s, size: size * z, h: (size * .82 + 5.5) * z, w: width(s, size * z, o.w) + mark, o: { ...o, icon: i ? null : o.icon, coin: i ? null : o.coin } }); };
  const small = (t, o, most) => line(t, 12, { c: 'var(--mute)', ...o }, most), pills = [];
  if (st) pills.push({ first: 1, t: STATUS[st][0], o: gone ? { icon: STATUS[st][1], fill: 'var(--card)', ink: 'var(--removed)' } : { icon: STATUS[st][1], fill: `var(--${st})`, ink: 'var(--card)', line: `var(--${st})` } });
  line(n.name, 15, { w: 700, c: gone ? 'var(--removed)' : 'var(--ink)', strike: gone }, 4);
  const news = x => (x && !(p || n).name.toLowerCase().includes(x.name.toLowerCase()) ? x : null), runs = who && news(who.runs), model = who && news(who.model);
  if (p) small(p.name + (runs ? ` on ${runs.name}` : '') + (a.channel ? `, by ${a.channel}` : ''), { w: 600 });
  // the piece already says person or role; what it cannot say is how many, or that a system belongs to somebody else
  const over = n.kind === 'end' && a.status !== 'done' && pick(ENDNAME, a.status), kind = n.kind === 'end' ? (over && !n.name.toLowerCase().includes(over.toLowerCase()) ? over : '') : n.kind === 'trigger' ? KIND.trigger : free || (n.kind === 'step' && p) || PEOPLE.includes(n.kind) ? '' : n.kind === 'external' && a.form === 'system' ? 'Outside software' : runs ? KIND[n.kind].replace('AI', runs.name).replace(/(agent) agent$/i, '$1') : KIND[n.kind];
  small([n.id === hub ? 'Conductor' : '', kind, +a.holders > 1 ? `${a.holders} people` : '', n.kind === 'resource' && a.capacity ? `${a.load ?? 0} of ${a.capacity} in use` : ''].filter(Boolean).join(' · '), a.status === 'dropped' && !gone ? { c: 'var(--lost)', w: 700 } : {});
  if (model) small(model.name, { coin: model.mark });
  small(a.role || (a.goal && `Goal: ${a.goal}`), {}, 4);
  if (free && p) small(`decided by ${p.name}`);
  const share = ctx.share && ctx.share(n);
  small(share, { c: 'var(--ink)', w: 700 });
  if (what) small(what, { c: `var(--${st || 'changed'})`, w: 700 }, 4);
  const about = (t, what) => t + (c.guesses[what] ? ' est.' : '');
  small(effort(a) || (c && c.expected.work ? `${about(labour(c.expected.work), 'work')} work` : ''), { c: 'var(--ink)', w: 600 });
  small(price(a), { c: 'var(--ink)', w: 600 });
  small(ctx.known[n.id].limits, { icon: 'shield', c: 'var(--ink)' }, 5);
  const wait = a.wait ? show(a.wait) : c && c.expected.wait ? about(fmt(c.expected.wait), 'wait') : '', rv = a.review || pick({ check: 'rule', judge: 'human' }, a.step);
  if (wait) pills.push({ wait: `waits ${wait}` });
  if (pick(REVIEW, rv)) pills.push({ t: REVIEW[rv][0], o: rv === 'human' ? { icon: REVIEW[rv][1], fill: 'var(--ink)', ink: 'var(--card)', line: 'var(--ink)' } : { icon: REVIEW[rv][1] } });
  if (a.api === 'none') pills.push({ t: 'By hand, no API', o: { ink: 'var(--mute)' } });
  if (a.mode === 'deterministic') pills.push({ t: 'Fixed rules, no AI', o: { ink: 'var(--mute)' } });
  const login = opt.security && ctx.known[n.id].as; if (login) pills.push({ t: 'acts as ' + (by[login] ? by[login].name : login), o: { icon: 'key', ink: 'var(--mute)' } });
  // pills share a row while they fit
  const size = q => pillW(q.wait || q.t, z, q.wait || q.o.icon), group = list => { const out = []; for (const q of list) { const r = out[out.length - 1], w = size(q); if (r && r.w + 5 + w <= INNER) { r.w += 5 + w; r.q.push(q); } else out.push({ w, q: [q], h: 19 * z + 5 }); } return out; };
  const all = [...group(pills.filter(q => q.first)), ...rows, ...group(pills.filter(q => !q.first))];
  return { h: all.reduce((s, r) => s + r.h, 0) + (all.some(r => r.q && !r.q[0].first) ? 3 : 0), w: Math.max(0, ...all.map(r => r.w)), draw(k, x, y) {
    let s = '', yy = y, low = 0;
    for (const r of all) {
      if (r.q) { if (!r.q[0].first && !low) { low = 1; yy += 4; } let l = x - r.w / 2; for (const q of r.q) { const w = size(q), v = q.wait ? waits(k, q.wait, z) : q; s += pill(l + w / 2, n1(yy), v.t, { ...v.o, z }); l += w + 5; } yy += r.h; continue; }
      yy += r.h; const cx = x + (r.w > width(r.t, r.size, r.o.w) + 1 ? 8 * z : 0), t = text(cx, yy - 4.4 * z, r.t, n1(r.size), { w: r.o.w, c: r.o.c, a: 'middle', strike: r.o.strike });
      if (r.o.icon) s += glyph(r.o.icon, x - r.w / 2 + 6 * z, yy - 8.2 * z, 12.5 * z, 'var(--mute)');
      s += r.o.coin ? `<g class="ff-model">${coin(k, r.o.coin, x - r.w / 2 + 6 * z, yy - 8.6 * z, 6.6 * z)}${t}</g>` : t;
    }
    return s;
  } };
}

// ---- plates on the floor ----
const plank = (x, y, w, h, r, more) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(r)}" ry="${n1(r * Q)}" ${more}/>`;
// Raised: a soft shadow, a side, a face. Its corners are quarter circles seen from the same angle as everything else.
function slab(k, x, y, w, h, o = {}) {
  const t = o.lip ?? LIP, r = o.r ?? 16;
  return k.cast(x, y + t, w, h, 12, o.shade ?? .2) + plank(x, y + (h > 40 ? h - 40 : 0), w, t + Math.min(h, 40), r, `fill="${o.side || k.linear([[0, 'var(--side)'], [1, 'var(--side2)']], 0, 0, 1, .2)}"`) +
    plank(x, y, w, h, r, `fill="${o.face || k.linear([[0, 'var(--card)'], [.5, 'var(--card)'], [1, 'var(--card2)']], 0, 0, .7, 1)}"${o.cls ? ` class="${o.cls}"` : ''}`) + plank(x + .4, y + .4, w - .8, h - .8, r - .4, `fill="none" stroke="${o.line || 'var(--edge)'}" stroke-opacity="${o.line ? 1 : .8}" stroke-width="${o.wide || .8}"`);
}
// Sunk in: darker than the floor, its upper and left walls in shade, the lower right edge catching the light
function tray(k, x, y, w, h, fill, r = 20) {
  const ry = r * Q, inside = k.clip(`M${n1(x + r)},${n1(y)}H${n1(x + w - r)}a${r},${n1(ry)} 0 0 1 ${r},${n1(ry)}V${n1(y + h - ry)}a${r},${n1(ry)} 0 0 1 ${-r},${n1(ry)}H${n1(x + r)}a${r},${n1(ry)} 0 0 1 ${-r},${n1(-ry)}V${n1(y + ry)}a${r},${n1(ry)} 0 0 1 ${r},${n1(-ry)}Z`);
  const fade = (x2, y2) => k.linear([[0, 'var(--shade)', .2], [.35, 'var(--shade)', .08], [1, 'var(--shade)', 0]], 0, 0, x2, y2);
  return plank(x, y, w, h, r, `fill="${fill}"`) + `<g clip-path="${inside}"><rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="13" fill="${fade(0, 1)}"/><rect x="${n1(x)}" y="${n1(y)}" width="8" height="${n1(h)}" fill="${fade(1, 0)}"/></g>` +
    plank(x + .3, y + .3, w - .6, h - .6, r, `fill="none" stroke="${k.linear([[0, 'var(--shade)', .3], [.42, 'var(--shade)', .05], [.5, 'var(--glow)', 0], [.75, 'var(--glow)', .6], [1, 'var(--glow)', .95]], 0, 0, .5, 1)}" stroke-width="1"`);
}

// how the pieces without a tile sit on the line: how far down their foot is, half width, up, down
const SIGN = { gate: [33, 35, 39, 31], done: [23, 28, 31, 26], dropped: [23, 27, 30, 25], aside: [21, 31, 25, 23], trigger: [9, 29, 60, 27] };
// Where work stands on a tile: those that wait in a row on the side they come from, the first of them next to the piece, and the
// one that is being worked on across from them. `wide` is half the piece; all for work that comes from the left.
const ROW = { max: 5, dx: 5, dy: 2.6 };
const spots = wide => { const x = Math.max(50, Math.min(62, wide + 8)); return { row: [-x, 9], last: [-x - (ROW.max - 1) * ROW.dx, 9 - (ROW.max - 1) * ROW.dy], work: [Math.max(62, Math.min(68, wide + 13)), 9] }; };
const PILE = [47, 19]; // where the pile of an outcome stands, seen from its sign
// how many stand in the row of a picture that does not move: more, the longer they wait
const queued = m => (m <= 0 ? 0 : m < 60 ? 1 : m < 1440 ? 2 : m < 10080 ? 3 : 4);

// Geometry and drawing of one actor, still at the origin.
function actor(n, ctx) {
  const p = n.kind === 'step' && n.a.by ? ctx.by[n.a.by] : n, m = face(p, ctx.crew && ctx.crew[n.id]), w = words(n, ctx), st = ctx.status['n:' + n.id], gone = st === 'removed';
  const stand = (k, kind, a, x, y, s) => `<g class="ff-piece"${gone ? ' opacity=".38"' : ''} transform="translate(${x},${n1(y)})${s === 1 ? '' : ` scale(${s})`}">${piece(k, kind, m, a)}</g>`;
  if (FREE.includes(n.kind)) {
    const gate = n.kind === 'gate', above = gate || (n.kind === 'trigger' && ctx.round), [dy, half, high, low] = pick(SIGN, n.kind === 'end' ? n.a.status || 'done' : n.kind) || SIGN.done, a = n.kind === 'trigger' ? { ...n.a, sign: setsOff(n) } : n.a;
    const ty = above ? -high - 7 - w.h : low + 5, side = Math.max(half, w.w / 2) + 2, hit = [[-half, -high, half, low], [-w.w / 2 - 3, ty, w.w / 2 + 3, ty + w.h + 2]];
    // a gate has its answers right and below; ways out below share one line until they part. Under a start, a conducted run begins
    // everything that ended here lies beside the sign, out of the way of the lines
    const sheets = n.kind === 'end' && ctx.sheets ? ctx.sheets(n) : 0, right = sheets ? PILE[0] + 13 : half; if (sheets) hit[0][2] = right;
    const ports = [{ x: right - 1, y: 0, dx: 1, dy: 0, tuck: 12, cost: sheets ? 90 : 0 }, { x: -half + 1, y: 0, dx: -1, dy: 0, tuck: 12 },
      { x: 0, y: above ? ty - 2 : -high - 1, dx: 0, dy: -1, in: above ? 14 : 4, out: above ? 150 : 18 },
      above ? { x: 0, y: low, dx: 0, dy: 1, in: 12, tuck: 8 } : { x: 0, y: ty + w.h + 2, dx: 0, dy: 1, cost: 60 }];
    return { l: side, r: Math.max(side, right + 2), t: Math.max(high, -ty), b: Math.max(low, ty + w.h), hit, ports, centre: [0, 0], half, piece: [-half, -high, half, low], text: hit[1], card: null, st, mid: [0, 0], top: sheets ? [PILE[0], PILE[1] - sheets * FLAT] : null,
      tile: () => '', draw: k => (sheets ? `<g transform="translate(${PILE})">${pile(k, sheets, ctx.unit, n.a.status)}</g>` : '') + stand(k, p.kind, a, 0, dy, 1) + w.draw(k, 0, ty) };
  }
  const copies = AI.includes(p.kind) ? together(n.a) : 1, [pw, ph, pd, s] = reach(p, copies), foot = FEET - pd * s, rise = foot - ph * s, ty = FEET + 5, h = TOP + ty + w.h + 10, b = h - TOP, wide = pw * s;
  const tall = Math.min(rise, -TOP), hub = n.id === ctx.hub, drill = !!ctx.known[n.id].drill, base = b + LIP + (drill ? 6 : 0);
  const sides = [0, 24, -24, 48, 72].filter(y => y > -TOP + 14 && y < b - 12), feet = [0, 24, -24, 60, -60];
  const ports = [...sides.flatMap(y => [{ x: HALF, y, dx: 1, dy: 0, cost: Math.abs(y) * .6 }, { x: -HALF, y, dx: -1, dy: 0, cost: Math.abs(y) * .6 }]),
    ...feet.map(x => ({ x, y: base, dx: 0, dy: 1, cost: Math.abs(x) * .4, in: 12, tuck: 14 })),
    { x: 0, y: tall - 3, dx: 0, dy: -1, in: 4, out: 30, tuck: -TOP + 10 - tall }, ...(wide < 54 ? (drill ? [-60] : [60, -60]).map(x => ({ x, y: -TOP, dx: 0, dy: -1, cost: 22, tuck: 8 })) : [])];
  const at = spots(wide), row = queued(ctx.rest ? ctx.rest(n) : 0), rows = (k, side) => (row ? `<g class="still">${Array.from({ length: row }, (_, i) => row - 1 - i).map(i => k.stamp('token', () => token(k, ctx.unit), side * (at.row[0] - i * ROW.dx), at.row[1] - i * ROW.dy)).join('')}</g>` : '');
  return { l: HALF, r: HALF, t: -tall, b: base, spots: at, mid: [0, n1((rise + FEET) / 2)], hit: [[-HALF, -TOP, HALF, base], ...(tall < -TOP ? [[-wide, tall, wide, -TOP]] : [])], ports, centre: [0, 8], half: HALF, piece: [-wide, rise, wide, FEET], text: [-HALF + 6, ty, HALF - 6, b], card: [-HALF, -TOP, HALF, b + LIP], st,
    tile(k, beat, side = 1) {
      const green = st && !gone ? `var(--${st})` : hub ? 'var(--agent)' : '';
      if (gone) return plank(-HALF + .5, -TOP + .5, 2 * HALF - 1, h - 1, 15.5, 'fill="var(--card)" fill-opacity=".45" stroke="var(--removed)" stroke-width="1.2" stroke-dasharray="6 5"');
      // a map inside shows as a second tile underneath
      const under = drill ? slab(k, -HALF + 7, -TOP + 14, 2 * HALF - 14, h - 8, { lip: 6, shade: .16 }) : '', hue = TONE[p.kind] || 'system';
      return under + slab(k, -HALF, -TOP, 2 * HALF, h, { side: green, line: green, wide: green ? 1.8 : 0 }) + (beat ? glow(beat, plank(-HALF - 2, -TOP - 2, 2 * HALF + 4, h + LIP + 3, 18, `fill="var(--${hue})" fill-opacity=".07" stroke="var(--${hue})" stroke-width="2"`)) : '') + rows(k, side);
    },
    draw: k => stand(k, p.kind, { ...p.a, copies }, 0, foot, s) + w.draw(k, 0, ty) };
}
// lights up while a parcel is worked on
const glow = (beat, shape) => `<g class="anim" opacity="0"><animate attributeName="opacity" repeatCount="indefinite" ${beat}/>${shape}</g>`;
const badge = (x, y, st, r = 11) => `<g transform="translate(${n1(x)},${n1(y)}) scale(${+(r / 11).toFixed(3)})"><circle r="11" fill="var(--${st})" stroke="var(--card)" stroke-width="2"/><path d="${STATUS[st][1]}" fill="none" stroke="var(--card)" stroke-width="2.6" stroke-linecap="round"/></g>`;
// opens the map inside
const plus = (x, y) => `<g class="ff-plus" transform="translate(${n1(x)},${n1(y)})"><circle r="11" fill="var(--drill)" stroke="var(--card)" stroke-width="2"/>${glyph('search', .3, .3, 11.5, 'var(--card)', 2.6)}</g>`;
module.exports = { actor, words, effort, price, emblem, face, crew, slab, tray, plank, pill, pillW, glyph, hatch, badge, plus, show, pick, ROW, KIND, ENDNAME, TONE, REVIEW, STATUS };
