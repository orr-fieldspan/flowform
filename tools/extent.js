// Where every piece of a picture is, worked out from its text. A page can then leave out what is far from its window before the browser
// has to lay it out: of a map with sixty steps a phone shows three.
const { width } = require('./type.js');
const PIECE = /(?:^|\s)ff-(?:node|tile|link|shared|words|frame|minus)(?:\s|$)/, NUM = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/iy, TAG = /<(\/)?([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/)?>([^<]*)/g;
const attr = (s, k) => { const i = s.indexOf(` ${k}="`); return i < 0 ? '' : s.slice(i + k.length + 3, s.indexOf('"', i + k.length + 3)); }, num = (s, k) => +attr(s, k) || 0;
const box = () => [Infinity, Infinity, -Infinity, -Infinity], add = (b, x, y) => { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; };

// ---- shapes ----
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const moved = s => [...s.matchAll(/(\w+)\(([^)]*)\)/g)].reduce((m, [, f, v]) => {
  const a = v.trim().split(/[\s,]+/).map(Number), r = (a[0] * Math.PI) / 180, [c, d] = [Math.cos(r), Math.sin(r)], [x, y] = [a[1] || 0, a[2] || 0];
  return mul(m, f === 'translate' ? [1, 0, 0, 1, a[0], a[1] || 0] : f === 'scale' ? [a[0], 0, 0, a[1] ?? a[0], 0, 0] : f === 'rotate' ? [c, d, -d, c, x - x * c + y * d, y - x * d - y * c] : f === 'matrix' ? a : [1, 0, 0, 1, 0, 0]);
}, [1, 0, 0, 1, 0, 0]);
// ends and handles of a path; a round corner stays inside its two ends, any other arc may go as far as it is wide
const LONG = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7 }, known = new Map();
function traced(d) {
  if (known.has(d)) return known.get(d); const b = box(); let i = 0, x = 0, y = 0, sx = 0, sy = 0, c = '';
  const skip = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; }, next = flag => { skip(); if (flag) return +d[i++]; NUM.lastIndex = i; const m = NUM.exec(d); if (!m) { i = d.length; return 0; } i = NUM.lastIndex; return +m[0]; };
  for (skip(); i < d.length; skip()) {
    if (/[a-zA-Z]/.test(d[i])) { c = d[i++]; if (/z/i.test(c)) { x = sx; y = sy; continue; } } else if (!c || /z/i.test(c)) break;
    const C = c.toUpperCase(), n = LONG[C], rel = c !== C; if (!n) break; const v = Array.from({ length: n }, (_, k) => next(C === 'A' && (k === 3 || k === 4))), X = rel ? x : 0, Y = rel ? y : 0, [x0, y0] = [x, y];
    if (C === 'H') x = v[0] + X; else if (C === 'V') y = v[0] + Y; else { for (let k = C === 'A' ? 5 : 0; k + 1 < n; k += 2) { x = v[k] + X; y = v[k + 1] + Y; if (k + 2 < n) add(b, x, y); } }
    if (C === 'M') { sx = x; sy = y; c = rel ? 'l' : 'L'; } if (C !== 'M') add(b, x0, y0); add(b, x, y);
    if (C === 'A') { const [w, h] = [Math.abs(x - x0), Math.abs(y - y0)]; if (Math.abs(w - v[0]) > .3 || Math.abs(h - v[1]) > .3) { const r = [v[0], v[1]].map(q => Math.min(q, 2 * Math.max(w, h))); add(b, Math.min(x, x0) - r[0] / 2, Math.min(y, y0) - r[1] / 2); add(b, Math.max(x, x0) + r[0] / 2, Math.max(y, y0) + r[1] / 2); } }
  }
  if (known.size > 4000) known.clear(); known.set(d, b); return b;
}
const plain = s => s.replace(/&(?:amp|lt|gt|quot|#\d+);/g, '.');

// Reads the tags of a picture in their order. seen(box) is called with what every group in `watch` has inside it
function walk(text, moulds, start) {
  const stack = [{ m: [1, 0, 0, 1, 0, 0], into: [], off: false }]; let word = null;
  for (const t of text.matchAll(TAG)) {
    const [, close, name, a, self, inner] = t, up = stack[stack.length - 1];
    if (close) {
      stack.pop(); if (!word) continue; if (name !== 'text') { word.w += width(plain(inner), word.size, word.weight); continue; }
      const { x, y, w, size, anchor, on } = word, x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x; word = null; if (w) put(on, [x0, y - size * .98, x0 + w, y + size * .3]); continue;
    }
    const cls = attr(a, 'class'), tr = attr(a, 'transform'), here = { m: tr ? mul(up.m, moved(tr)) : up.m, into: up.into, off: up.off || /(?:^|\s)still(?:\s|$)/.test(cls), light: /(?:^|\s)ff-light(?:\s|$)/.test(cls) }, mine = start(name, cls, a, t.index, stack.length, up); if (mine) here.into = [...here.into, ...mine]; if (!self) stack.push(here);
    if (here.off || !here.into.length) continue;
    if (name === 'path') put(here, traced(attr(a, 'd'))); else if (name === 'rect' || name === 'image') { const x = num(a, 'x'), y = num(a, 'y'); put(here, [x, y, x + num(a, 'width'), y + num(a, 'height')]); }
    else if (name === 'circle' || name === 'ellipse') { const x = num(a, 'cx'), y = num(a, 'cy'), rx = num(a, 'r') || num(a, 'rx'), ry = num(a, 'r') || num(a, 'ry'); put(here, [x - rx, y - ry, x + rx, y + ry]); }
    else if (name === 'use') { const b = moulds.get(attr(a, 'href').slice(1)); if (b) put(here, b); }
    else if (name === 'text') { const size = num(a, 'font-size') || 14, weight = num(a, 'font-weight') || 500; word = { x: num(a, 'x'), y: num(a, 'y'), size, weight, anchor: attr(a, 'text-anchor'), w: width(plain(inner), size, weight), on: here }; if (self) word = null; }
    else if (name === 'tspan' && word) word.w += width(plain(inner), num(a, 'font-size') || word.size, num(a, 'font-weight') || word.weight);
  }
}
function put({ m, into }, [x0, y0, x1, y1]) { if (x0 > x1) return; for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { const X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5]; for (const b of into) add(b, X, Y); } }

// svg: a picture. Returns { svg, rect }: the same picture with data-at="x0 y0 x1 y1" on every node, tile, line and label, and the box
// of all that is drawn, without the empty margins
function extent(svg) {
  const cut = svg.lastIndexOf('<defs>'), head = cut < 0 ? svg : svg.slice(0, cut), store = cut < 0 ? '' : svg.slice(cut), moulds = new Map();
  if (store) for (let round = 0; round < 2; round++) walk(store, moulds, (name, cls, a, i, deep) => { if (name !== 'g' || deep !== 2 || !attr(a, 'id')) return null; const b = box(); moulds.set(attr(a, 'id'), b); return [b]; }); // a mould can hold another one
  const all = box(), found = [];
  walk(head, moulds, (name, cls, a, i, deep, up) => {
    const piece = PIECE.test(cls) || (name === 'path' && up.light), out = []; if (piece) { const b = box(); found.push([i + 1 + name.length, b]); out.push(b); }
    // tiles throw shadows, and what moves is somewhere else a moment later
    if (deep === 2 ? name !== 'defs' && !/(?:^|\s)(?:anim|ff-tile|ff-shared)(?:\s|$)/.test(cls) && (cls || !attr(a, 'pointer-events')) : /(?:^|\s)ff-words(?:\s|$)/.test(cls) && !up.into.includes(all)) out.push(all);
    return out.length ? out : null;
  });
  let out = '', at = 0; for (const [i, b] of found) { if (b[0] > b[2]) continue; out += `${head.slice(at, i)} data-at="${b.map(v => +v.toFixed(1)).join(' ')}"`; at = i; }
  return { svg: out + head.slice(at) + store, rect: all[0] < all[2] ? all : null };
}
module.exports = { extent };
