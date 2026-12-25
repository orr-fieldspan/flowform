// How everybody does their job, under a picture that nobody can click: one card for each agent, with what it can use, what it goes
// through and the skill it follows. A page that can be clicked shows the same for the step that is open.
// Under a picture of a change it is the change of the agents themselves: only who is new or works in another way has a card, and on
// it a plus stands before what is new, a line through what is gone and a pencil before what is different or said for the first time.
const { byId, online } = require('./parse.js'), { n1 } = require('./solid.js'), { piece, coin } = require('./pieces.js'), { text, width, wrap, esc } = require('./type.js'), { spoken, kept } = require('./tongue.js');
const { emblem, face, hue, slab, bead, beadW, badge, pill, pillW, token, KIND, STATUS, unbound } = require('./nodes.js'), { signOf } = require('./gear.js'), { beside } = require('./story.js');
const EDGE = 32, mute = 'var(--mute)', LINE = 17, GAP = 8, LEFT = 74; // LEFT: where the answers begin, right of the figure and the questions

// What there is to tell about a job, f as facts() in parse.js says it, and beside it what an earlier version said, o:
// [[entry, 'added' | 'removed' | 'changed' | '']]. A tool that can do more or less than before has one entry, with { was } on it.
const PARTS = ['uses', 'way', 'links', 'limits'], entries = (f, k) => (k === 'uses' ? (f.uses ? f.uses.all : []) : k === 'limits' ? (unbound(f.limits) ? '' : f.limits || '').split(/\s*;\s*/).filter(Boolean).map(text => ({ text })) : f[k] || []);
const extra = t => [t.note, ...(t.how || []).filter(h => h !== 'uses' && !(h === 'reads' && t.note))].filter(Boolean).join(', '); // "read only" says that it reads
function told(f, o, k) {
  const now = entries(f, k), was = o ? entries(o, k) : []; if (!o) return now.map(e => [e, '']);
  if (k === 'limits') { const not = (l, e) => !l.some(q => q.text === e.text); return [...was.filter(e => not(now, e)).map(e => [e, 'removed']), ...now.map(e => [e, not(was, e) ? 'added' : ''])]; }
  const all = beside(f, o, k); if (all.length && !was.length && all.every(([, st]) => !st)) return all.map(([e]) => [e, 'changed']);
  if (k !== 'uses') return all;
  const twin = (e, st) => (all.find(([q, s]) => s === st && q.name === e.name) || [])[0]; return all.filter(([e, st]) => st !== 'removed' || !twin(e, 'added')).map(([e, st]) => { const old = st === 'added' && twin(e, 'removed'); return old ? [{ ...e, was: extra(old) || 'everything' }, 'changed'] : [e, st]; });
}
// Steps that are done in the same way by the same one share a card: [{ p, who, f, steps, o, st }]. o: how it was done before; st: how
// new all of it is
function parts(nodes, { by, at, crew, known, status, before }) {
  const out = byId(); for (const n of nodes) {
    const p = n.kind === 'step' ? by[n.a.by] : n, f = known[n.id]; if (!p || status['n:' + n.id] === 'removed' || !(f.way || f.links || (at[n.id] ? f.uses : f.uses && f.uses.said))) continue;
    // the same step before, when the same one did it, or else whatever this one did
    const old = before && (before.by[n.id] && (n.kind !== 'step' || before.by[n.id].a.by === p.id) ? before.f[n.id] : before.f[p.id]), o = old && old.who === f.who ? old : null, name = q => q && q.name;
    const st = !before ? '' : !o ? 'added' : PARTS.some(k => told(f, o, k).some(([, st]) => st)) || ['runtime', 'model'].some(k => name(f[k]) !== name(o[k])) ? 'changed' : null; if (st == null) continue;
    (out[JSON.stringify([p.id, f.way, f.links, o && [o.way, o.links]])] ??= { p, f, o, st, who: crew[n.id], steps: [] }).steps.push(n.id);
  }
  const no = id => (at[id] || '').padStart(5, '0'); return Object.values(out).map(c => ({ ...c, steps: c.steps.sort((a, b) => no(a).localeCompare(no(b))) })).sort((a, b) => no(a.steps[0]).localeCompare(no(b.steps[0])));
}
function cast(k, nodes, ctx, W) {
  const all = parts(nodes, ctx), slim = W < 700, news = !!ctx.before; if (!all.some(c => c.f.way || (c.f.uses && c.f.uses.said) || c.o)) return { svg: '', h: 0 };
  const most = Math.max(1, Math.floor((W - 2 * EDGE + 20) / 380)), cols = all.length === 4 && most === 3 ? 2 : Math.min(most, all.length), w = Math.min(520, (W - 2 * EDGE - (cols - 1) * 20) / cols), room = w - LEFT - 16;
  const name = wrap(news ? 'What changes in how the job is done' : all.every(c => c.who) ? 'How each agent does its job' : 'How each one does the job', 16, W - 2 * EDGE, 800, 2); let svg = name.map((t, i) => text(EDGE, 32 + 20 * i, t, 16, { w: 800 })).join(''), y = 34 + 20 * name.length;
  // how an entry looks: what is new or gone has its sign in front of it, and what stays the same steps back
  const sign = (st, x, y) => badge(x, y - 4.2, st, 6.2), look = (st, quiet) => (st === 'removed' ? { c: 'var(--removed)', strike: true } : quiet && !st ? { c: mute } : {});
  const card = ({ p, f, o, st, who, steps }) => {
    const c = st ? `var(--${st})` : hue(p, who), beads = steps.map(id => ctx.at[id]).filter(Boolean).slice(0, 6), calm = !!o; let y = 27, s = '', x = LEFT;
    const tag = st ? pillW(STATUS[st][0], .9, STATUS[st][1]) : 0; if (tag) s += pill(w - 14 - tag / 2, y - 14, STATUS[st][0], { icon: STATUS[st][1], z: .9, fill: c, ink: 'var(--card)', line: c });
    for (const t of wrap(p.name, 14.5, room - (tag ? tag + 6 : 0) - beads.reduce((t, b) => t + 2 * beadW(b, .7) + 6, 0), 800, 1)) { s += text(LEFT, y, t, 14.5, { w: 800 }); x += width(t, 14.5, 800) + 8; }
    for (const b of beads) { const r = beadW(b, .7); s += bead(x + r, y - 5, b, c, .7); x += 2 * r + 6; }
    // what runs it, and what it thinks with; a change of these says what it was
    const same = q => p.name.toLowerCase().includes(q.name.toLowerCase()), runs = who ? [[who.runs, 'runtime'], [who.model, 'model']].filter(([q], i, l) => q && l.findIndex(z => z[0] === q) === i && !same(q)) : [], turn = ([q, as]) => { const b = f[as] && f[as].name, a = o && o[as] && o[as].name; return a && b && a !== b ? a : ''; };
    x = LEFT; let low = y + 18.6; const put = (t, draw, more) => { const long = more + width(t, 12, 500); if (x > LEFT && x + long > LEFT + room) { x = LEFT; low += LINE; } const [q] = wrap(t, 12, LEFT + room - x - more, 500, 1); if (q) s += draw(x, low, q); x += more + width(q || '', 12, 500) + 14; };
    for (const q of runs) { const a = turn(q), lead = a ? 18 : 0; put(q[0].name, (x, y, t) => (a ? sign('changed', x + 6.5, y) : '') + coin(k, q[0].mark, x + lead + 6.5, y - 4.1, 6.5) + text(x + lead + 17, y, t, 12, a ? {} : { c: mute }), 17 + lead); if (a) put(a, (x, y, t) => text(x, y, t, 12, { c: 'var(--removed)', strike: true }), 0); }
    if (!runs.length) s += text(LEFT, low, wrap(p.a.role || KIND[p.kind], 12, room, 500, 1)[0], 12, { c: mute });
    y = low + 30.4;
    const row = (name, draw) => { s += text(16, y, name, 11.6, { c: mute, w: 600 }); y = draw(y) + GAP; }, lines = (t, y, x = LEFT, o = {}) => { for (const q of wrap(t, 12.4, LEFT + room - x, 500, 9)) { s += text(x, y, q, 12.4, o); y += LINE; } return y; };
    const uses = told(f, o, 'uses'), way = told(f, o, 'way'), links = told(f, o, 'links'), limits = told(f, o, 'limits'), none = unbound(f.limits);
    if (f.uses || uses.length) row('Can use', y => {
      const u = f.uses || {}, open = u.said === 'unknown'; let x = LEFT;
      for (const [e, st] of uses) {
        const { id, name } = e, own = id && ctx.by[id], more = e.was ? kept(`${spoken(e.was)} → ${spoken(extra(e) || 'everything')}`) : extra(e), lead = st ? 17 : 0, t = wrap(name, 12.4, room - 24 - lead, 500, 1)[0], a = width(t, 12.4, 500), m = more ? wrap(more, 11.6, Math.max(40, room - 30 - a - lead), 500, 1)[0] : '', full = 22 + lead + a + (m ? 5 + width(m, 11.6, 500) : 0);
        if (x > LEFT && x + full > LEFT + room) { x = LEFT; y += 22; }
        s += (st ? sign(st, x + 6.5, y) : '') + token(k, { as: 'tool', sign: (own && emblem(own)) || signOf(name, own && own.kind) }, x + lead + 8, y - 4.2, 8.4) + text(x + lead + 21, y, t, 12.4, look(st, calm)) + (m ? text(x + lead + 25 + a, y, m, 11.6, e.was ? { c: 'var(--changed)', w: 600 } : { c: mute }) : ''); x += full + 14;
      }
      return u.said && !(u.all || []).length ? lines(open ? 'nobody knows yet' : 'no tools, only what comes in', y + (uses.length ? 20 : 0), LEFT, open ? { c: 'var(--wait)' } : {}) : y + 20;
    });
    if (way.length) row('How', y => { const lead = way.some(([, st]) => st) ? 18 : 13; for (const [q, st] of way) { s += st ? sign(st, LEFT + 6.5, y) : `<circle cx="${n1(LEFT + lead / 2 - 2.5)}" cy="${n1(y - 4.2)}" r="2.3" fill="${calm ? mute : c}"/>`; y = lines(q.text, y, LEFT + lead, look(st, calm)); } return y; });
    if (links.length) row(links.every(([l]) => l.skill) ? (links.length > 1 ? 'Skills' : 'Skill') : 'Follows', y => {
      for (const [l, st] of links) {
        // nobody can follow a link in a picture, so it also says where the file is
        const { href } = online(l, ctx.opt.home), lead = st ? 18 : 0, t = wrap(l.name, 12.4, room - 22 - lead, 600, 1)[0], body = text(LEFT + lead + 21, y, t, 12.4, { w: 600, c: 'var(--ask)', ...look(st) }), file = (l.file || '').replace(/^\.\//, ''), x = LEFT + lead + 29 + width(t, 12.4, 600);
        s += (st ? sign(st, LEFT + 6.5, y) : '') + token(k, { as: 'skill', sign: { icon: 'book' } }, LEFT + lead + 8, y - 4.2, 8.4) + (href ? `<a href="${esc(href)}">${body}</a>` : body) + (file && file !== l.name ? text(x, y, wrap(file, 11.6, LEFT + room - x, 500, 1)[0] || '', 11.6, { c: mute }) : ''); y += 20;
      }
      return y;
    });
    if (limits.length || none) row('Limits', y => { if (!limits.length) return lines(none, y, LEFT, look('', calm)) + 2; if (!limits.some(([, st]) => st)) { s += token(k, { as: 'skill', sign: { icon: 'shield' } }, LEFT + 8, y - 4.2, 8.4); return lines(f.limits, y, LEFT + 21, look('', calm)) + 2; } for (const [q, st] of limits) { s += st ? sign(st, LEFT + 6.5, y) : ''; y = lines(q.text, y, LEFT + 18, look(st, calm)); } return y + 2; });
    const at = [p.kind, face(p, who)];
    return { h: y - 5, draw: (x, top, h) => `<g transform="translate(${n1(x)},${n1(top)})">${slab(k, 0, 0, w, h, { lip: 5, r: 14, shade: .1, ...(st === 'added' ? { line: c, side: c, wide: 1.4 } : {}) })}<g transform="translate(36,53) scale(.45)">${piece(k, at[0], at[1], { ...p.a, copies: 1, holders: 1 })}</g>${s}</g>` };
  };
  for (let i = 0; i < all.length; i += cols) { const line = all.slice(i, i + cols).map(card), h = Math.max(...line.map(c => c.h)); line.forEach((c, j) => { svg += c.draw(EDGE + j * (w + 20), y, h); }); y += h + 24; }
  return { svg, h: y + 8 };
}
module.exports = { cast };
