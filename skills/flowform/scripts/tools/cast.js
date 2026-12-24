// How everybody does their job, under a picture that nobody can click: one card for each agent, with what it can use, what it goes
// through and the skill it follows. A page that can be clicked shows the same for the step that is open.
const { byId } = require('./parse.js'), { n1 } = require('./solid.js'), { piece, coin } = require('./pieces.js'), { text, width, wrap, esc } = require('./type.js');
const { emblem, face, hue, slab, bead, beadW, token, KIND } = require('./nodes.js'), { signOf } = require('./gear.js');
const EDGE = 32, mute = 'var(--mute)', LINE = 17, GAP = 8, LEFT = 74; // LEFT: where the answers begin, right of the figure and the questions

// Steps that are done in the same way by the same one share a card: [{ p, who, f, steps }]
function parts(nodes, { by, at, crew, known }) {
  const out = byId(); for (const n of nodes) {
    const p = n.kind === 'step' ? by[n.a.by] : n, f = known[n.id]; if (!p || !(f.way || f.links || (at[n.id] ? f.uses : f.uses && f.uses.said))) continue;
    (out[JSON.stringify([p.id, f.way, f.links])] ??= { p, f, who: crew[n.id], steps: [] }).steps.push(n.id);
  }
  const no = id => (at[id] || '').padStart(5, '0'); return Object.values(out).map(c => ({ ...c, steps: c.steps.sort((a, b) => no(a).localeCompare(no(b))) })).sort((a, b) => no(a.steps[0]).localeCompare(no(b.steps[0])));
}
function cast(k, nodes, ctx, W) {
  const all = parts(nodes, ctx), slim = W < 700; if (!all.some(c => c.f.way || (c.f.uses && c.f.uses.said))) return { svg: '', h: 0 };
  const most = Math.max(1, Math.floor((W - 2 * EDGE + 20) / 380)), cols = all.length === 4 && most === 3 ? 2 : Math.min(most, all.length), w = Math.min(520, (W - 2 * EDGE - (cols - 1) * 20) / cols), room = w - LEFT - 16;
  let svg = text(EDGE, 32, all.every(c => c.who) ? 'How each agent does its job' : 'How each one does the job', 16, { w: 800 }), y = 54;
  const card = ({ p, f, who, steps }) => {
    const c = hue(p, who), beads = steps.map(id => ctx.at[id]).filter(Boolean).slice(0, 6), runs = who ? [who.runs, who.model].filter((q, i, l) => q && l.indexOf(q) === i && !p.name.toLowerCase().includes(q.name.toLowerCase())) : []; let y = 27, s = '', x = LEFT;
    for (const t of wrap(p.name, 14.5, room - beads.reduce((t, b) => t + 2 * beadW(b, .7) + 6, 0), 800, 1)) { s += text(LEFT, y, t, 14.5, { w: 800 }); x += width(t, 14.5, 800) + 8; }
    for (const b of beads) { const r = beadW(b, .7); s += bead(x + r, y - 5, b, c, .7); x += 2 * r + 6; }
    // what runs it, and what it thinks with
    x = LEFT; for (const q of runs) { const t = wrap(q.name, 12, LEFT + room - x - 16, 500, 1)[0]; if (!t) break; s += coin(k, q.mark, x + 6.5, y + 14.5, 6.5) + text(x + 17, y + 18.6, t, 12, { c: mute }); x += 17 + width(t, 12, 500) + 14; }
    if (!runs.length) s += text(LEFT, y + 18.6, wrap(p.a.role || KIND[p.kind], 12, room, 500, 1)[0], 12, { c: mute });
    y += 49;
    const row = (name, draw) => { s += text(16, y, name, 11.6, { c: mute, w: 600 }); y = draw(y) + GAP; }, lines = (t, y, x = LEFT, o = {}) => { for (const q of wrap(t, 12.4, LEFT + room - x, 500, 9)) { s += text(x, y, q, 12.4, o); y += LINE; } return y; };
    if (f.uses) row('Can use', y => {
      const u = f.uses, open = u.said === 'unknown'; let x = LEFT;
      if (!u.all.length) return lines(open ? 'nobody knows yet' : 'no tools, only what comes in', y, LEFT, open ? { c: 'var(--wait)' } : {});
      for (const { id, name, note, how } of u.all) {
        const own = id && ctx.by[id], more = [note, ...(how || []).filter(h => h !== 'uses')].filter(Boolean).join(', '), t = wrap(name, 12.4, room - 24, 500, 1)[0], a = width(t, 12.4, 500), m = more ? wrap(more, 11.6, Math.max(40, room - 30 - a), 500, 1)[0] : '', full = 22 + a + (m ? 5 + width(m, 11.6, 500) : 0);
        if (x > LEFT && x + full > LEFT + room) { x = LEFT; y += 22; }
        s += token(k, { as: 'tool', sign: (own && emblem(own)) || signOf(name, own && own.kind) }, x + 8, y - 4.2, 8.4) + text(x + 21, y, t, 12.4) + (m ? text(x + 25 + a, y, m, 11.6, { c: mute }) : ''); x += full + 14;
      }
      return y + 20;
    });
    if (f.way) row('How', y => { for (const q of f.way) { s += `<circle cx="${LEFT + 3}" cy="${n1(y - 4.2)}" r="2.3" fill="${c}"/>`; y = lines(q.text, y, LEFT + 13); } return y; });
    if (f.links) row(f.links.every(l => l.skill) ? (f.links.length > 1 ? 'Skills' : 'Skill') : 'Follows', y => {
      for (const l of f.links) {
        // nobody can follow a link in a picture, so it also says where the file is
        const t = wrap(l.name, 12.4, room - 22, 600, 1)[0], body = text(LEFT + 21, y, t, 12.4, { w: 600, c: 'var(--ask)' }), file = (l.file || '').replace(/^\.\//, ''), x = LEFT + 29 + width(t, 12.4, 600);
        s += token(k, { as: 'skill', sign: { icon: 'book' } }, LEFT + 8, y - 4.2, 8.4) + (l.href ? `<a href="${esc(l.href)}">${body}</a>` : body) + (file && file !== l.name ? text(x, y, wrap(file, 11.6, LEFT + room - x, 500, 1)[0] || '', 11.6, { c: mute }) : ''); y += 20;
      }
      return y;
    });
    if (f.limits) row('Limits', y => { s += token(k, { as: 'skill', sign: { icon: 'shield' } }, LEFT + 8, y - 4.2, 8.4); return lines(f.limits, y, LEFT + 21) + 2; });
    const at = [p.kind, face(p, who)];
    return { h: y - 5, draw: (x, top, h) => `<g transform="translate(${n1(x)},${n1(top)})">${slab(k, 0, 0, w, h, { lip: 5, r: 14, shade: .1 })}<g transform="translate(36,53) scale(.45)">${piece(k, at[0], at[1], { ...p.a, copies: 1, holders: 1 })}</g>${s}</g>` };
  };
  for (let i = 0; i < all.length; i += cols) { const line = all.slice(i, i + cols).map(card), h = Math.max(...line.map(c => c.h)); line.forEach((c, j) => { svg += c.draw(EDGE + j * (w + 20), y, h); }); y += h + 24; }
  return { svg, h: y + 8 };
}
module.exports = { cast };
