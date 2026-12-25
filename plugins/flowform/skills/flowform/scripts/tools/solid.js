// Solids for Flowform pictures: one camera, one light, plain SVG paths. No filters, no images, nothing to download, so that
// slides, design tools and printers draw the same picture as a browser.
// Camera: orthographic, looking down 35.26 degrees, so a circle on the floor is an ellipse Q times as high as it is wide.
// Light: from the upper left, a little in front. Floor coordinates are [x right, y towards the viewer]; heights are screen pixels.
const Q = 0.577;
const n1 = v => +v.toFixed(1);

// ---- colour, mixed in OKLab so that a shaded tint stays clean ----
const lin = c => ((c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
const gam = c => Math.round(255 * Math.min(1, Math.max(0, c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055)));
const NAMED = { white: '#ffffff', black: '#000000', red: '#e5402d', green: '#1fa855', blue: '#1a73e8', orange: '#f97316', purple: '#7c3aed', grey: '#78716c', gray: '#78716c', teal: '#0fa39c', yellow: '#eab308', pink: '#db2777', brown: '#92400e', navy: '#1e3a8a' };
function rgb(c) {
  let h = String(NAMED[String(c).toLowerCase()] || c).replace('#', '');
  if (/^[0-9a-f]{3,4}$/i.test(h)) h = [...h].map(x => x + x).join('');
  if (!/^[0-9a-f]{6,8}$/i.test(h)) { const m = String(c).match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i); return m ? m.slice(1, 4).map(Number) : [68, 68, 68]; }
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}
function lab(c) {
  const [r, g, b] = rgb(c).map(lin), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function hex([L, a, b]) {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => gam(v).toString(16).padStart(2, '0')).join('');
}
// how different two colours look: 0 the same, .2 clearly two colours
const apart = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const mixed = new Map(); // the same few colours are mixed again and again
const mix = (a, b, t) => { const k = `${a} ${b} ${t}`; let c = mixed.get(k); if (!c) { const p = lab(a), q = lab(b); c = hex(p.map((v, i) => v + (q[i] - v) * t)); if (mixed.size > 9999) mixed.clear(); mixed.set(k, c); } return c; };
// the same colour, further round the colour wheel
const turn = (c, deg) => { const [L, a, b] = lab(c), q = deg * Math.PI / 180; return hex([L, a * Math.cos(q) - b * Math.sin(q), a * Math.sin(q) + b * Math.cos(q)]); };
const luminance = c => { const [r, g, b] = rgb(c).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
// five steps from deep shade to catch-light, for any base colour
function ramp(base) {
  const [L, a, b] = lab(base), at = (l, c) => hex([Math.min(.985, Math.max(.12, l)), a * c, b * c]);
  return [at(L - .25, .85), at(L - .12, 1), at(L, 1), at(L + (1 - L) * .36, .86), at(L + (1 - L) * .8, .4)];
}
const tone = (r, v) => { v = Math.min(1, Math.max(0, v)) * (r.length - 1); const i = Math.min(r.length - 2, Math.floor(v)); return mix(r[i], r[i + 1], v - i); };

// ---- footprints: convex outlines with round corners, as [centre x, centre y, radius, first angle, last angle] ----
// Angles run clockwise on screen from the right: 0 right, 90 towards the viewer, 180 left, 270 away.
const disc = r => [[0, 0, r, 0, 360]];
const diamond = (a, r = 5) => { const c = a - r * Math.SQRT2; return [[c, 0, r, -45, 45], [0, c, r, 45, 135], [-c, 0, r, 135, 225], [0, -c, r, 225, 315]]; };
const block = (w, d, r = 8) => { const x = w / 2 - r, y = d / 2 - r; return [[x, y, r, 0, 90], [-x, y, r, 90, 180], [-x, -y, r, 180, 270], [x, -y, r, 270, 360]]; };
const cos = d => Math.cos(d * Math.PI / 180), sin = d => Math.sin(d * Math.PI / 180);
const on = ([x, y, r], d, dx, dy) => `${n1(dx + x + r * cos(d))},${n1(dy + (y + r * sin(d)) * Q)}`;
const arc = (c, to, dir, dx, dy) => `A${n1(c[2])},${n1(c[2] * Q)} 0 0 ${dir} ${on(c, to, dx, dy)}`;
function outline(f, x, y) {
  if (f.length === 1) { const r = f[0][2]; return `M${n1(x - r)},${n1(y)}a${n1(r)},${n1(r * Q)} 0 1 1 ${n1(2 * r)},0a${n1(r)},${n1(r * Q)} 0 1 1 ${n1(-2 * r)},0Z`; }
  return f.map((c, i) => `${i ? 'L' : 'M'}${on(c, c[3], x, y)}${arc(c, c[4], 1, x, y)}`).join('') + 'Z';
}
// the half that faces the viewer, from the right end round to the left end
const front = f => f.map(c => [c[0], c[1], c[2], Math.max(0, c[3]), Math.min(180, c[4])]).filter(c => c[4] > c[3]);
const run = (f, x, y, back) => (back ? front(f).slice().reverse().map((c, i) => `${i ? 'L' : ''}${on(c, c[4], x, y)}${arc(c, c[3], 0, x, y)}`) : front(f).map((c, i) => `${i ? 'L' : ''}${on(c, c[3], x, y)}${arc(c, c[4], 1, x, y)}`)).join('');
const wall = (f, x, y, h) => `M${run(f, x, y)}L${run(f, x, y - h, 1)}Z`;
// how light a wall is when it faces (nx, ny); gloss adds a soft streak and a rim
const lit = (nx, ny, gloss = 0) => .43 - .29 * nx + .03 * ny + gloss * (.26 * Math.exp(-(((nx + .52) / .2) ** 2)) + .1 * Math.max(0, (nx - .8) / .2));

// One drawing's worth of shared parts. `id` keeps ids apart when several pictures share a page.
function studio(id = '') {
  const parts = new Map();
  const keep = (key, make) => { let p = parts.get(key); if (!p) { p = { id: `${id}k${parts.size}` }; parts.set(key, p); p.svg = make(p.id); } return p.id; };
  const stops = list => list.map(([o, c, a]) => `<stop offset="${+o.toFixed(3)}" stop-color="${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('');
  const linear = (list, x1 = 0, y1 = 0, x2 = 1, y2 = 0) => `url(#${keep(`l${x1},${y1},${x2},${y2}${list}`, i => `<linearGradient id="${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`)})`;
  const radial = (list, cx = .5, cy = .5, r = .5, fx = cx, fy = cy) => `url(#${keep(`r${cx},${cy},${r},${fx},${fy}${list}`, i => `<radialGradient id="${i}" cx="${cx}" cy="${cy}" r="${r}" fx="${fx}" fy="${fy}">${stops(list)}</radialGradient>`)})`;
  const clip = d => `url(#${keep('c' + d, i => `<clipPath id="${i}"><path d="${d}"/></clipPath>`)})`;
  // a drawing at the origin that is used more than once: its id, and one use of it
  const mould = (key, draw) => keep('u' + key, i => `<g id="${i}">${draw()}</g>`);
  const stamp = (key, draw, x, y, s = 1) => `<use href="#${mould(key, draw)}" transform="translate(${n1(x)},${n1(y)})${s === 1 ? '' : ` scale(${+s.toFixed(3)})`}"/>`;
  function side(f, r, gloss) {
    const pts = []; let lo = 1e9, hi = -1e9;
    for (const c of front(f)) for (let i = 0, n = Math.max(2, Math.ceil((c[4] - c[3]) / 22)); i <= n; i++) { const a = c[3] + (c[4] - c[3]) * i / n, x = c[0] + c[2] * cos(a); pts.push([x, lit(cos(a), sin(a), gloss)]); lo = Math.min(lo, x); hi = Math.max(hi, x); }
    pts.sort((p, q) => p[0] - q[0]);
    return linear(pts.map(([x, v]) => [(x - lo) / (hi - lo || 1), tone(r, v)]));
  }
  // a footprint pushed up by h: wall, top, a catch-light on the front edge and one fine outline
  function solid(f, x, y, h, r, o = {}) {
    const t = y - h, top = outline(f, x, t);
    return `<path d="${wall(f, x, y, h)}" fill="${o.side || side(f, r, o.gloss)}"/>` +
      `<path d="${top}" fill="${o.top || linear([[0, tone(r, o.hi ?? .95)], [1, tone(r, o.lo ?? .8)]], 0, 0, 1, 1)}"/>` +
      `<path d="M${run(f, x, t + .1)}" fill="none" stroke="${tone(r, 1)}" stroke-opacity="${o.edge ?? .75}" stroke-width=".8"/>` +
      (o.line === 0 ? '' : `<path d="${wall(f, x, y, h)}${top}" fill="none" stroke="${tone(r, 0)}" stroke-opacity="${o.line ?? .22}" stroke-width=".7" stroke-linejoin="round"/>`);
  }
  // ---- shadows: always two, one close under the thing and a soft one that falls to the lower right ----
  const ink = l => l.map(([o, a]) => [o, 'var(--shade)', a]);
  // on the floor under a round thing of radius r; `flat` < 1 for something thin that stands facing the reader
  const shade = (x, y, r, a = 1, flat = 1) => `<ellipse cx="${n1(x + r * .5)}" cy="${n1(y + r * .16 * flat)}" rx="${n1(r * 1.38)}" ry="${n1(r * 1.3 * Q * flat)}" fill="${radial(ink([[0, .27 * a], [.4, .2 * a], [.7, .075 * a], [1, 0]]))}"/>` +
    `<ellipse cx="${n1(x + 1)}" cy="${n1(y + 1)}" rx="${n1(r * 1.12)}" ry="${n1(r * 1.1 * Q * flat)}" fill="${radial(ink([[0, .36 * a], [.72, .3 * a], [1, 0]]))}"/>`;
  // under a plate that stands on edge, turned like the plate itself; r is half its length
  const foot = (x, y, r, a = 1) => `<g transform="translate(${n1(x)},${n1(y)}) rotate(18.4)"><ellipse cx="${n1(r * .3)}" cy="${n1(r * .06)}" rx="${n1(r * 1.3)}" ry="${n1(r * .5)}" fill="${radial(ink([[0, .27 * a], [.4, .2 * a], [.7, .075 * a], [1, 0]]))}"/><ellipse cx="1" cy="-1" rx="${n1(r * 1.1)}" ry="${n1(r * .24)}" fill="${radial(ink([[0, .4 * a], [.7, .34 * a], [1, 0]]))}"/></g>`;
  // beside a plate that lies on the floor: only what the plate itself does not cover. x, y, w, h: where the shadow falls; b: how soft
  const FADE = [[0, 1], [.2, .92], [.4, .68], [.6, .35], [.8, .1], [1, 0]];
  function cast(x, y, w, h, b, a) {
    const list = ink(FADE.map(([o, v]) => [o, +(v * a).toFixed(3)])), r = n1(2 * b), X = x + w - b, Y = y + h - b, box = (x, y, w, h, f) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="${f}"/>`;
    return box(X, y + b, r, h - 2 * b, linear(list)) + box(x + r, Y, w - 3 * b, r, linear(list, 0, 0, 0, 1)) + box(X, Y, r, r, radial(list, 0, 0, 1)) + box(x, Y, r, r, radial(list, 1, 0, 1)) + box(X, y - b, r, r, radial(list, 0, 1, 1));
  }
  return { id, linear, radial, clip, mould, stamp, solid, side, shade, foot, cast, keep, defs: () => `<defs>${[...parts.values()].map(p => p.svg).join('')}</defs>` };
}
module.exports = { Q, mix, turn, apart, luminance, contrast, ramp, tone, rgb, disc, diamond, block, outline, front, run, wall, lit, studio, n1 };
