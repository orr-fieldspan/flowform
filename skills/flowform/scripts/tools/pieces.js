// The pieces: every kind of actor as a small solid object standing at the origin, on its own shadow.
// One kind is one shape and one colour, so a reader who learns a piece once knows it on every map.
// The tool's own mark sits on the object (a screen, a chip, a label). An agent wears the hat of its job, and carries the mark of
// what runs it as a coin.
const S = require('./solid.js'), { Q, tone, mix, ramp, contrast, luminance, apart, rgb, disc, diamond, block, n1 } = S, { IC, SOLID } = require('./icons.js'), { wear } = require('./hats.js'), { back, cue } = require('./tongue.js');

// five tones each, from deep shade to catch-light
const C = {
  person: ['#9c2f1a', '#d2452a', '#f3623f', '#ff9676', '#ffd6c8'],
  agent: ['#232b66', '#3a4494', '#5a67c4', '#97a3e6', '#dfe4fb'],
  model: ['#06564e', '#0a7c70', '#13a393', '#55cfc0', '#c4f4ec'],
  system: ['#353843', '#5b5f6c', '#8b8f9c', '#c3c6ce', '#f4f5f7'],
  store: ['#8f5a08', '#c27e05', '#eda90f', '#fbcd57', '#ffefc0'],
  book: ['#5b2f12', '#8a4b1c', '#b86a2b', '#dd9a5b', '#f7dcc0'],
  outside: ['#36425a', '#526079', '#7485a0', '#a9b6c8', '#e2e8f0'],
  paper: ['#9c988e', '#cbc7bd', '#e7e4dc', '#f7f5f1', '#ffffff'],
  ink: ['#08090d', '#171922', '#2b2e3a', '#585d6e', '#aab0c0'],
  ok: ['#0b5529', '#13793a', '#1fa855', '#5dd28b', '#c4f4d6'],
  risk: ['#7f180e', '#b9291a', '#e23e2b', '#ff8576', '#ffd5cf'],
  aside: ['#3b3f4a', '#5a5f6d', '#7f8593', '#b0b5c1', '#e6e8ed'],
  spark: ['#9a5b00', '#d98a00', '#ffb81c', '#ffd668', '#fff3cc'],
  kraft: ['#7d4d1c', '#b3763a', '#dba05c', '#f0c68f', '#fbe6c6'],
};


// a colour that can be seen on a surface: neutral marks flip to black or white, the rest move only as far as they must
function legible(c, on, min = 2.4) {
  if (contrast(c, on) >= min) return c;
  const dark = contrast('#ffffff', on) > contrast('#000000', on), [r, g, b] = rgb(c), far = dark ? '#ffffff' : '#101114';
  if (Math.max(r, g, b) - Math.min(r, g, b) < 28) return far;
  for (let t = .08; t < 1; t += .08) { const m = mix(c, far, t); if (contrast(m, on) >= min) return m; }
  return far;
}
// A brand as the app icon people know: its colour as the ground and the mark on it. A maker whose colour would drown in the
// shell around it, or that is white itself, gets a white ground and a coloured mark.
function appIcon(c, shell) {
  if (apart(c, shell) < .19 || luminance(c) > .8) return ['#ffffff', legible(c, '#ffffff', 2.4)];
  return [c, contrast('#ffffff', c) >= 2 ? '#ffffff' : '#15161b'];
}
// what identifies one actor: a brand mark, an icon, a picture or initials, fitted to a square of side s
function emblem(k, m, x, y, s, on, squash = 1, min = 2.4) {
  if (!m) return '';
  const place = z => `transform="translate(${n1(x)},${n1(y)})${back()}${squash === 1 ? '' : ` scale(1,${squash})`} scale(${+z.toFixed(3)})`;
  if (m.d) return `<path d="${m.d}" ${place(s / 24)} translate(-12,-12)" fill="${legible(m.c, on, min)}"/>`;
  if (m.image) { const r = s * .22, q = s / 2; return `<g ${place(1)}"><rect x="${-q - 1.5}" y="${-q - 1.5}" width="${s + 3}" height="${s + 3}" rx="${r + 1.5}" fill="#fff"/><image href="${m.image}" x="${-q}" y="${-q}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid meet" clip-path="${k.clip(`M${-q + r},${-q}h${s - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${s - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${2 * r - s}a${r},${r} 0 0 1 ${-r},${-r}v${2 * r - s}a${r},${r} 0 0 1 ${r},${-r}Z`)}"/></g>`; }
  const c = legible(m.c || (contrast('#ffffff', on) > 4 ? '#ffffff' : '#23252e'), on, Math.max(3, min));
  if (m.icon) return `<path d="${IC[m.icon]}" ${place(s * .94 / 16)} translate(-8,-8)" fill="${SOLID[m.icon] ? c : 'none'}" stroke="${c}" stroke-width="${m.icon === 'dots4' ? 3.4 : 1.7}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const f = s * ([.9, .78, .6][[...m.text].length - 1] || .46);
  return `<text ${place(1)}" y="${n1(f * .355)}" text-anchor="middle" font-size="${n1(f)}" font-weight="800" fill="${c}">${m.text}</text>`;
}

const ball = (k, r, x, y, R, hot) => `<circle cx="${x}" cy="${y}" r="${R}" fill="${k.radial([[0, hot || r[4]], [.17, r[3]], [.54, r[2]], [.87, r[1]], [1, r[0]]], .5, .5, .56, .33, .22)}"/>`;

// ---- two ways to stand on the floor ----
// A plate turned 30 degrees, so that it has a face, an edge and a top. draw(W, H) fills the face in its own flat coordinates;
// `cut` takes a corner off, as on a sheet of paper.
function plate(k, W, H, d, rad, r, draw, cut = 0) {
  const a = 30, ux = Math.cos(a * Math.PI / 180), uy = Math.sin(a * Math.PI / 180) * Q, bx = Math.sin(a * Math.PI / 180) * d, by = -Math.cos(a * Math.PI / 180) * d * Q;
  const x0 = -W * ux / 2 - bx / 2, y0 = -H - W * uy / 2 - by / 2, at = (u, v, z = 0) => [x0 + u * ux + z * bx, y0 + v + u * uy + z * by];
  // the edge you can see: from the top left corner over the top and down to the bottom right, where the outline turns away
  const arc = (cx, cy, from, to) => Array.from({ length: 7 }, (_, i) => { const t = (from + (to - from) * i / 6) * Math.PI / 180; return [cx + rad * Math.cos(t), cy + rad * Math.sin(t)]; });
  const path = [...arc(rad, rad, 221, 270), ...(cut ? [[W - cut, 0], [W, cut]] : arc(W - rad, rad, 270, 360)), ...arc(W - rad, H - rad, 0, 41)], p = z => path.map(([u, v]) => at(u, v, z).map(n1).join());
  const [cx, cy] = at(W - rad * .3, (cut || rad) * .3), g = cut ? cut * .8 : 9;
  const edge = k.keep(`e${cx},${cy},${r}`, i => `<linearGradient id="${i}" gradientUnits="userSpaceOnUse" x1="${n1(cx - g * .7)}" y1="${n1(cy - g * .5)}" x2="${n1(cx + g * .4)}" y2="${n1(cy + g)}"><stop offset="0" stop-color="${r[4]}"/><stop offset=".45" stop-color="${r[3]}"/><stop offset="1" stop-color="${r[1]}"/></linearGradient>`);
  return `<path d="M${p(0).join('L')}L${p(1).reverse().join('L')}Z" fill="url(#${edge})" stroke="${r[0]}" stroke-opacity=".35" stroke-width=".6" stroke-linejoin="round"/>` +
    `<g transform="matrix(${ux.toFixed(4)} ${uy.toFixed(4)} 0 1 ${n1(x0)} ${n1(y0)})">${draw(W, H)}</g>`;
}
// A sign facing you. From this camera an upright face looks .816 as high as it is, and its thickness shows on top.
// `shape` draws the face as a path moved down by dy, and knows its ends: left and right edge, and how high those are.
const UP = .816;
const stand = (k, shape, d, face, edge, mark) => `<path d="${shape(-d)}M${n1(shape.l)},${n1(shape.y - d)}H${n1(shape.r)}V${n1(shape.y)}H${n1(shape.l)}Z" fill="${k.linear([[0, edge[0]], [.5, edge[1]], [1, edge[2]]])}"/><path d="${shape(0)}" fill="${face}"/>` +
  `<path d="${shape(.6)}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".9" clip-path="${k.clip(shape(0))}"/>${mark}`;
const round = (R, y) => Object.assign(dy => `M${-R},${n1(y + dy)}a${R},${n1(R * UP)} 0 1 1 ${2 * R},0a${R},${n1(R * UP)} 0 1 1 ${-2 * R},0Z`, { l: -R, r: R, y });
// straight sides with round corners, from corner points; q is where the rounding starts, y the height of the widest place
const poly = (pts, q, y) => {
  const at = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * q / L, a[1] + (b[1] - a[1]) * q / L]; };
  const P = pts.map((p, i) => [at(p, pts[(i + pts.length - 1) % pts.length]), p, at(p, pts[(i + 1) % pts.length])]), xs = P.map(([a, p, b]) => (a[0] + 2 * p[0] + b[0]) / 4).concat(P.flatMap(([a, , b]) => [a[0], b[0]]));
  return Object.assign(dy => P.map(c => c.map(([x, y]) => `${n1(x)},${n1(y + dy)}`)).map(([a, p, b], i) => `${i ? 'L' : 'M'}${a}Q${p} ${b}`).join('') + 'Z', { l: Math.min(...xs), r: Math.max(...xs), y });
};

// ---- the actors ----
// An AI agent looks back at you. All of them are the same robot; m = { hat: its job, and the mark of what runs it }
function agent(k, m) {
  const r = C.agent, R = 28, cy = -45, v = `M-22.5,${cy + 1}C-22.5,${cy - 10} -15,${cy - 13.6} 0,${cy - 13.6}S22.5,${cy - 10} 22.5,${cy + 1}S15,${cy + 15.8} 0,${cy + 15.8}S-22.5,${cy + 12} -22.5,${cy + 1}Z`, hat = m && m.hat;
  return `<ellipse rx="33" ry="${n1(33 * Q)}" fill="${k.radial([[0, r[3], .55], [.5, r[3], .24], [1, r[3], 0]])}"/><ellipse rx="13" ry="${n1(13 * Q)}" fill="${r[0]}" fill-opacity=".22"/><g class="ff-float">` +
    (hat ? '' : `<path d="M0,${cy - R + 2}V${cy - R - 6}" stroke="${r[1]}" stroke-width="3"/><circle cy="${cy - R - 8}" r="4.4" fill="${k.radial([[0, '#fff'], [.4, r[3]], [1, r[1]]], .5, .5, .5, .36, .3)}"/>`) +
    `<rect x="${-R - 5}" y="${cy - 7}" width="10" height="17" rx="5" fill="${k.linear([[0, r[3]], [1, r[1]]])}"/><rect x="${R - 5}" y="${cy - 7}" width="10" height="17" rx="5" fill="${k.linear([[0, r[2]], [1, r[0]]])}"/>` +
    ball(k, r, 0, cy, R, '#f1f3ff') + `<path d="${v}" fill="${k.linear([[0, '#343757'], [1, '#13162f']], 0, 0, 0, 1)}" stroke="${r[0]}" stroke-opacity=".8" stroke-width="1.3"/>` +
    [-10.4, 4.6].map(x => `<rect class="ff-eye" x="${x}" y="${cy + (hat ? -1.8 : -4.6)}" width="5.8" height="${hat ? 10.6 : 11.4}" rx="2.9" fill="#d5e4ff"/>`).join('') +
    (hat ? wear(k, hat) : `<path d="M-19,${cy - 2.4}C-18,${cy - 8.4} -12,${cy - 10.8} -4,${cy - 11.4}" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="1.6" stroke-linecap="round"/>`) +
    (m && (m.d || m.image || m.text || m.icon) ? `<g class="ff-coin">${coin(k, m, 23, -22)}</g>` : '') + '</g>';
}
// copies of one agent that work side by side wear the same hat
const agents = (k, m, n) => (n > 1 ? [[-25, -7], [25, -7]].slice(0, n - 1).map(([x, y]) => k.stamp(`copy${m && m.hat ? m.hat.job + m.hat.c : ''}`, () => agent(k, { hat: m && m.hat }), x, y, .8)).join('') : '') + agent(k, m);
// a mark on a white coin
// m.turn: it is the second, or the third, with this mark. Theirs lies on a dark coin, and on one in the colour of the mark.
function coin(k, m, x, y, r = 11) {
  const c = m.d ? m.c : m.c || C.agent[1], [ground, rim, ink] = !m.turn ? ['#ffffff', '#d9deea', c] : m.turn % 2 ? ['#1b1f36', '#aab2cf', c] : [legible(c, '#ffffff', 3), '#ffffff', '#ffffff'];
  return `<g transform="translate(${n1(x)},${n1(y)})"><circle cx=".8" cy="1.8" r="${r}" fill="#1b1f36" fill-opacity=".22"/><circle r="${r}" fill="${ground}" stroke="${rim}" stroke-width="${n1(r / 11)}"/>${emblem(k, { ...m, c: ink }, 0, 0, r * (m.d ? 1.24 : m.image ? 1.2 : 1.12), ground)}</g>`;
}

function person(k, m, r = C.person, badge) {
  const b = `M-26,-1V-10C-26,-27 -16,-36.5 0,-36.5S26,-27 26,-10V-1A26,${n1(26 * Q)} 0 0 1 -26,-1Z`;
  let s = k.shade(0, 0, 27) + `<path d="${b}" fill="${k.linear([[0, tone(r, .66)], [.24, tone(r, .8)], [.56, r[2]], [.86, tone(r, .28)], [1, tone(r, .16)]])}"/><ellipse cx="1.5" cy="-35" rx="11.5" ry="5.4" fill="${k.radial([[0, r[0], .7], [.5, r[0], .4], [1, r[0], 0]])}"/>`;
  if (badge) s += `<path d="M-9.5,-35L0,-14L9.5,-35" fill="none" stroke="#fff" stroke-opacity=".92" stroke-width="2"/><rect x="-12.5" y="-15.5" width="25" height="21" rx="3.8" fill="#fff" stroke="${r[0]}" stroke-opacity=".35" stroke-width=".8"/>` + (m ? emblem(k, { ...m, c: m.d ? m.c : r[0] }, 0, -5, 16.5, '#ffffff') : `<circle cx="-5" cy="-7.2" r="2.9" fill="${r[1]}"/><path d="M-9.1,1a4.1,4.1 0 0 1 8.2,0z" fill="${r[1]}"/><path d="M2.4,-7.8h6.4M2.4,-3.4h6.4M2.4,.8h4.2" stroke="${r[1]}" stroke-width="1.8" stroke-linecap="round"/>`);
  else if (m) s += `<circle cy="-10" r="12" fill="#fff"/>` + emblem(k, { ...m, c: m.d ? m.c : r[0] }, 0, -10, 15.5, '#ffffff');
  return s + ball(k, r, 0, -52.5, 15.5, mix(r[4], '#ffffff', .5));
}
// a role is a seat: it wears a name badge, and a seat that several people fill shows them
const role = (k, m, holders = 1, r = C.person) => {
  const back = r.map((c, i) => mix(c, r[Math.max(0, i - 1)], .55)), who = (x, y) => `<g transform="translate(${x},${y}) scale(.84)">${person(k, null, back)}</g>`;
  return (holders > 2 ? who(-24, -9) : '') + (holders > 1 ? who(24, -9) : '') + person(k, m, r, 1);
};

// Software is a window. Its title bar takes the brand colour; without an API somebody has to click, so it gets a cursor.
// Somebody else's software is slate all over, like everybody from outside.
function system(k, m, noapi, theirs) {
  const r = theirs ? C.outside : C.system, bar = theirs ? '#435176' : m && m.c ? legible(m.c, '#ffffff', 1.7) : '#3f4456', soft = theirs ? '#ffffff' : '#b7bbc8';
  return k.foot(2, -1, 35) + plate(k, 82, 61, 9, 7, r, (W, H) => {
    let u = `<rect width="${W}" height="${H}" rx="7" fill="${theirs ? k.linear([[0, '#8b9aba'], [1, '#5a698e']], 0, 0, .7, 1) : k.linear([[0, '#ffffff'], [.45, '#fbfcfe'], [1, '#dfe5f0']], 0, 0, .7, 1)}"/><path d="M0,14.5V7a7,7 0 0 1 7,-7H${W - 7}a7,7 0 0 1 7,7v7.5Z" fill="${bar}"/>` + [8, 14.4, 20.8].map(x => `<circle cx="${x}" cy="7.4" r="1.9" fill="#fff" fill-opacity=".85"/>`).join('') + `<rect x="33" y="4.6" width="${W - 42}" height="5.6" rx="2.8" fill="#fff" fill-opacity=".28"/>`;
    u += m ? (theirs && (m.d || m.image) ? `<rect x="${W / 2 - 18}" y="19.5" width="36" height="34" rx="7" fill="#fff"/>${emblem(k, m, W / 2, 36.5, 25, '#ffffff')}` : emblem(k, theirs ? { ...m, c: '#ffffff' } : m, W / 2, 36, 28, theirs ? '#5a698e' : '#ffffff'))
      : `<rect x="6" y="20" width="19" height="${H - 27}" rx="3" fill="${soft}" fill-opacity=".28"/>` + [25, 31, 37, 43].map((y, i) => `<rect x="9" y="${y}" width="${[13, 10, 12, 8][i]}" height="2.6" rx="1.3" fill="${soft}"/>`).join('') + `<rect x="30" y="20" width="21" height="14" rx="3" fill="${theirs ? '#ffffff' : r[2]}"/><rect x="54" y="20" width="22" height="14" rx="3" fill="${theirs ? '#ffffff' : r[3]}" fill-opacity=".6"/>` + [40, 46, 52].map((y, i) => `<rect x="30" y="${y}" width="${[45, 39, 27][i]}" height="2.8" rx="1.4" fill="${soft}" fill-opacity=".75"/>`).join('');
    return u + (noapi ? `<path d="M0,0V25.4L6.1,20L10.2,29.4L15.5,27.1L11.4,17.8H19.4Z" transform="translate(${W - 27},25.5) scale(1.06)" fill="#1d2130" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>` : '') +
      `<rect x=".35" y=".35" width="${W - .7}" height="${H - .7}" rx="6.7" fill="none" stroke="${r[0]}" stroke-opacity=".3" stroke-width=".7"/>`;
  });
}
// a sheet of paper with a folded corner; `hue` colours its heading
const leaf = (k, W, H, d, cut, hue, m) => plate(k, W, H, d, W * .09, ['#7c86a4', '#a7b0c9', '#c7cede', '#e3e7f0', '#ffffff'], () => {
  const q = W * .09, line = (y, w, c = '#c1c7d6') => `<rect x="${n1(W * .15)}" y="${n1(H * y)}" width="${n1(W * w)}" height="${n1(H * .048)}" rx="${n1(H * .024)}" fill="${c}"/>`;
  return `<path d="M${n1(q)},0H${n1(W - cut)}L${W},${cut}V${n1(H - q)}a${n1(q)},${n1(q)} 0 0 1 ${n1(-q)},${n1(q)}H${n1(q)}a${n1(q)},${n1(q)} 0 0 1 ${n1(-q)},${n1(-q)}V${n1(q)}a${n1(q)},${n1(q)} 0 0 1 ${n1(q)},${n1(-q)}Z" fill="${k.linear([[0, '#ffffff'], [.5, '#f9fafd'], [1, '#dbe1ee']], 0, 0, .6, 1)}" stroke="#7c86a4" stroke-opacity=".45" stroke-width=".7"/>` +
    `<path d="M${n1(W - cut)},0V${n1(cut * .78)}a${n1(cut * .22)},${n1(cut * .22)} 0 0 0 ${n1(cut * .22)},${n1(cut * .22)}H${W}Z" fill="${k.linear([[0, '#eef1f8'], [1, '#a9b3cc']], .2, 1, .8, .2)}"/>` +
    (m ? emblem(k, m, W / 2, H * .5, W * .5, '#ffffff') + line(.8, .7, '#d3d8e4') : line(.17, .34, hue) + line(.36, .7) + line(.49, .7) + line(.62, .7) + line(.75, .42));
}, cut);
const item = (k, m) => k.foot(1, -1, 24) + leaf(k, 54, 68, 5, 17, C.agent[2], m);

// a data store is a drum of three discs; its label is a round plate on the front
function store(k, m, r = C.store) {
  let s = k.shade(0, 0, 28);
  for (let i = 0; i < 3; i++) s += k.solid(disc(27), 0, -i * 16.5, 14, r, { gloss: 1, hi: i > 1 ? .97 : .45, lo: i > 1 ? .78 : .25 }) + `<circle cx="18.5" cy="${n1(-i * 16.5 + 3.2)}" r="1.6" fill="#fff" fill-opacity=".95"/><circle cx="13.6" cy="${n1(-i * 16.5 + 5.2)}" r="1.6" fill="#fff" fill-opacity=".45"/>`;
  return s + (m ? `<circle cx="-2" cy="-12.6" r="14.6" fill="${r[0]}" fill-opacity=".35"/><circle cx="-3" cy="-14" r="14.2" fill="#fff"/>${emblem(k, m, -3, -14, m.d ? 17 : 15.5, '#ffffff')}` : '');
}
// an AI model is a chip, and its cap is the app icon of its maker
function model(k, m, r = C.model) {
  let s = k.shade(0, 0, 40);
  for (let i = 1; i <= 5; i++) { const f = i / 6, a = 43; s += `<path d="M${n1(-a + a * f)},${n1(a * Q * f + .5)}l-5.2,3v4.6M${n1(a * f)},${n1(a * Q * (1 - f) + .5)}l5.2,3v4.6" fill="none" stroke="#b9a26a" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>`; }
  const [ground, ink] = !m || m.image ? ['#ffffff', r[1]] : appIcon(m.c || r[1], r[2]), cap = luminance(ground) > .8 ? C.paper : ramp(ground);
  s += k.solid(diamond(46, 6), 0, 0, 12, r, { hi: .9, lo: .74 }) + k.solid(diamond(32, 5), 0, -12, 6, cap, luminance(ground) > .8 ? { hi: 1, lo: .84 } : { hi: .62, lo: .5 });
  return s + emblem(k, !m ? { icon: 'star4', c: r[1] } : m.image ? m : { ...m, c: ink }, 0, -18, m && !m.d ? 23 : 25, ground, n1(Q * 1.12), 1);
}
// knowledge is written down: a stack of books, seen from a corner, pages to the right
function knowledge(k, m) {
  const r = C.book, book = (dx, y, a, h, c, band) => {
    const wall = (t, z) => `${n1(dx + a * t)},${n1(y + a * Q * (1 - t) - z)}`, spine = (t, z) => `${n1(dx - a * t)},${n1(y + a * Q * (1 - t) - z)}`;
    return k.solid(diamond(a, 2.6), dx, y, h, c, { hi: .92, lo: .74 }) + `<path d="M${wall(.09, 2.4)}L${wall(.93, 2.4)}L${wall(.93, h - 2.2)}L${wall(.09, h - 2.2)}Z" fill="${k.linear([[0, '#fffaf0'], [1, '#d9c9a4']])}"/><path d="M${wall(.09, h * .4)}L${wall(.93, h * .4)}M${wall(.09, h * .62)}L${wall(.93, h * .62)}" stroke="#a98f5c" stroke-opacity=".5" stroke-width=".7"/>` +
      `<path d="M${spine(.24, .4)}L${spine(.24, h - .4)}M${spine(.76, .4)}L${spine(.76, h - .4)}" stroke="${band}" stroke-width="2.6" stroke-opacity=".92"/>`;
  };
  return k.shade(0, 1, 32) + book(0, 0, 38, 13, r, '#ffe2b5') + book(2, -13, 35, 11, C.store, '#fff3cf') + book(-1.5, -24, 36, 12, r.map(c => mix(c, '#7a1f1f', .34)), '#ffe2b5') +
    (m ? emblem(k, { ...m, c: m.d ? m.c : '#ffffff' }, -1.5, -36, 20, r[1], n1(Q * 1.1)) : `<path d="M10,-41.6l9,-5.2v-3.4" fill="none"/>`);
}
// limited capacity: a rack with one place for each unit, and something standing in the places that are taken
function resource(k, m, load = 2, cap = 4) {
  const n = Math.max(1, Math.min(8, Math.round(cap) || 1)), on = Math.min(n, Math.round(load / cap * n)), rows = n > 4 ? 2 : 1, cols = Math.ceil(n / rows), W = cols * 21 + 15, D = rows * 26 + 14, unit = load >= cap ? C.risk : C.paper;
  let s = k.shade(0, 2, Math.max(24, W * .46), .9, rows > 1 ? .9 : .7) + k.solid(block(W, D, 13), 0, 0, 11, C.ink, { hi: .74, lo: .56 });
  for (let i = 0; i < n; i++) {
    const x = (i % cols - (cols - 1) / 2) * 21, y = (Math.floor(i / cols) - (rows - 1) / 2) * 26 * Q - 11;
    s += `<path d="${S.outline(disc(8.6), x, y)}" fill="${C.ink[0]}"/><path d="M${S.run(disc(8.6), x, y)}" fill="none" stroke="${C.ink[4]}" stroke-opacity=".55" stroke-width=".9"/>` + (i < on ? k.solid(disc(7.2), x, y - .5, 19, unit, { gloss: .8, hi: .98, lo: .7 }) : '');
  }
  return s + (m ? `<circle cx="${n1(-W / 2 + 9)}" cy="-2" r="12.5" fill="#fff" stroke="${C.ink[3]}" stroke-width=".8"/>${emblem(k, m, n1(-W / 2 + 9), -2, 15, '#ffffff')}` : '');
}

// a cardboard box, for things that wait in a queue or a pool
const parcel = (k, x, y, a = 11, h = 12) => k.solid(diamond(a, 1.6), x, y, h, C.kraft, { hi: .88, lo: .7, line: .5 }) + `<path d="M${n1(x - a / 2)},${n1(y - h - a * Q / 2)}L${n1(x + a / 2)},${n1(y - h + a * Q / 2)}v${n1(h * .42)}" fill="none" stroke="#fffaf0" stroke-width="${n1(a * .24)}"/>`;
// a small sheet with less on it than the large one, and edges that show on white as well as on a dark floor
const slip = (k, band, paper, ink, edge) => { const W = 24, H = 30, cut = 7.4, q = 2.6, o = `M${q},0H${W - cut}L${W},${cut}V${H - q}a${q},${q} 0 0 1 ${-q},${q}H${q}a${q},${q} 0 0 1 ${-q},${-q}V${q}a${q},${q} 0 0 1 ${q},${-q}Z`; return plate(k, W, H, 3.6, q, edge, () => `<path d="${o}" fill="${paper}"/><path d="M0,8.6H${W}V${cut}L${W - cut},0H${q}a${q},${q} 0 0 0 ${-q},${q}Z" fill="${band}"/><path d="M4.4,13.6H19.6M4.4,18.4H19.6M4.4,23.2H13.4" stroke="${ink}" stroke-opacity=".42" stroke-width="1.7" stroke-linecap="round"/><path d="${o}" fill="none" stroke="${ink}" stroke-width=".9"/>`, cut); };
// The work itself: a form with one line for every step of the usual way. Each step fills in the next one, in its own colour, so the
// card shows how far the work has come and who has had it. fills: the colours so far; all: how many lines there are. Its foot is at
// the origin.
function card(k, fills, all, blank) {
  const n = Math.max(1, fills.length, Math.min(24, all)), cols = n > 12 ? 3 : n > 6 ? 2 : 1, rows = Math.max(4, Math.ceil(n / cols)), W = 29, H = 38, cut = cols > 1 ? 5.5 : 8, q = 2.8, x0 = 4, y0 = cols > 1 ? 7 : 5, w = W - 2 * x0, h = H - y0 - 4.5, step = h / rows, bar = Math.min(4.6, step * .68), cell = (w - (cols - 1) * 2) / cols;
  const o = `M${q},0H${W - cut}L${W},${cut}V${H - q}a${q},${q} 0 0 1 ${-q},${q}H${q}a${q},${q} 0 0 1 ${-q},${-q}V${q}a${q},${q} 0 0 1 ${q},${-q}Z`;
  const line = i => { const c = Math.floor(i / rows), r = i % rows, x = x0 + c * (cell + 2), y = y0 + r * step, long = cols < 2 && y < cut + 1 ? cell - Math.max(0, cut - y) - .5 : cell; return `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(long)}" height="${n1(bar)}" rx="${n1(bar / 2)}" fill="${fills[i] || '#d5dae6'}"/>`; };
  return k.foot(1, -1, 13) + plate(k, W, H, 4, q, blank ? ['#8891ad', '#a7b0c9', '#bcc4d6', '#cfd5e4', '#e3e7f0'] : ['#3f4763', '#6d7694', '#8891ad', '#a7b0c9', '#cfd5e4'], () => `<path d="${o}" fill="${blank ? '#eef0f6' : '#ffffff'}"/>${blank ? '' : `<path d="M${W - cut},0V${cut - 1.6}a1.6,1.6 0 0 0 1.6,1.6H${W}Z" fill="#c9d0e0"/>${Array.from({ length: n }, (_, i) => line(i)).join('')}`}<path d="${o}" fill="none" stroke="${blank ? '#a7b0c9' : '#56607f'}" stroke-width=".9"/>`, cut);
}
// Work that waits stands in a row, one card behind the other: n of them around the origin, across the page or along it. It is one piece
// of work, so only the first has something on it and the others are its echo.
const PITCH = [8, 7];
const cards = (k, fills, all, n, flat, x, y, size = 1) => Array.from({ length: n }, (_, i) => { const at = flat ? (n - 1) / 2 - i : i - (n - 1) / 2; const last = i === n - 1; return k.stamp(last ? `card${fills}/${all}` : `blank${all > 6}`, () => card(k, fills, all, !last), x + (flat ? at * PITCH[0] * size : 0), y + (flat ? 0 : at * PITCH[1] * size), size); }).join('');
// data on its way to or from a store, drawn around its middle
const record = k => `<g transform="translate(0,8) scale(.58)">${k.foot(1, -1, 11)}${slip(k, '#985d06', '#ffedc4', '#985d06', ['#6d4205', '#985d06', '#c98a1e', '#e2ad4f', '#ffe3a8'])}</g>`;
// Once it is over the same thing lies flat, with a mark in the colour of its outcome, and those that ended alike lie on one pile:
// the piles of a map are as high as its shares are large.
const FLAT = 2.1, OVER = { done: 'ok', dropped: 'risk', aside: 'aside' };
const flat = (k, status) => { const c = C[Object.hasOwn(OVER, status || '') ? OVER[status] : 'ok'][2]; return k.solid(diamond(10.5, 1.2), 0, 0, FLAT - .2, ['#7c86a4', '#a7b0c9', '#c7cede', '#e3e7f0', '#ffffff'], { hi: 1, lo: .92, line: .3 }) + `<path d="M-5.4,-1.5l5,-2.9M-2,.5l5,-2.9" stroke="${c}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`; };
const pile = (k, n, status) => k.shade(0, 0, 9, .8) + Array.from({ length: n }, (_, i) => k.stamp(`flat${status}`, () => flat(k, status), 0, -i * FLAT)).join('');
const queue = k => k.shade(0, 4, 40, .8, .7) + k.solid(block(100, 34, 17), 0, 3, 8, C.outside, { hi: .8, lo: .66 }) + `<path d="${S.outline(block(88, 22, 11), 0, -5)}" fill="${C.outside[1]}" fill-opacity=".4"/>` + [-30, 0, 30].map(x => parcel(k, x, -4)).join('');
const pool = k => k.shade(0, 3, 40, .8) + k.solid(block(92, 62, 16), 0, 0, 8, C.outside, { hi: .84, lo: .7 }) + `<path d="${S.outline(block(80, 50, 11), 0, -8)}" fill="${C.outside[1]}" fill-opacity=".34"/>` + [[-8, -19], [22, -16], [-26, -9], [4, -5], [28, -2], [-12, 3]].map(([x, y]) => parcel(k, x, y - 4, 9.5, 10)).join('');

// ---- the marks along the way ----
const BOLT = 'M4.6,-22L-10.4,3.2H-1.2L-5,22L11.4,-5.2H1.6Z';
// what sets a run off, when its words say so: a letter, a call, the clock, a message. Otherwise a spark.
const SETS_OFF = [['mail', /\b(?:e-?)?mails?\b|\bmailbox\b|\binbox\b|\bletter\b|\bpost\b/i], ['phone', /\b(phone|calls?|called|rings?)\b/i], ['chat', /\b(whatsapp|chat|sms|texts?|messages?|slack|dm)\b/i],
  ['clock', /\b(every|each|daily|nightly|weekly|monthly|yearly|hourly|schedule|deadline|monday|tuesday|wednesday|thursday|friday|month end|end of (the )?(day|week|month|year)|\d{1,2}(:\d\d)? ?(am|pm))\b/i], ['form', /\b(form|website|web shop|online|portal|app)\b/i]];
const setsOff = n => { const says = `${n.name} ${n.a.role || ''}`; return n.a.icon && SETS_OFF.some(s => s[0] === n.a.icon) ? n.a.icon : cue('starts', says) || (SETS_OFF.find(s => s[1].test(says)) || ['spark'])[0]; };
const SIGN = {
  spark: k => `<ellipse cx="1" cy="1" rx="9" ry="4.4" fill="${C.spark[0]}" fill-opacity=".45"/><g transform="translate(0,-25)">${[-4, -2].map(y => `<path d="${BOLT}" transform="translate(0,${y})" fill="${C.spark[y < -3 ? 1 : 0]}" stroke="${C.spark[y < -3 ? 1 : 0]}" stroke-width="3" stroke-linejoin="round"/>`).join('')}<path d="${BOLT}" fill="${k.linear([[0, C.spark[4]], [.35, C.spark[3]], [1, C.spark[2]]], 0, 0, 1, 1)}" stroke="${C.spark[2]}" stroke-width="2.4" stroke-linejoin="round"/></g>`,
  mail: k => plate(k, 50, 34, 4, 3.6, ['#7c86a4', '#a7b0c9', '#c7cede', '#e3e7f0', '#ffffff'], (W, H) => `<rect width="${W}" height="${H}" rx="3.6" fill="${k.linear([[0, '#ffffff'], [1, '#dbe1ee']], 0, 0, .6, 1)}" stroke="#7c86a4" stroke-opacity=".5" stroke-width=".7"/><path d="M2,${H - 2}L18,16M${W - 2},${H - 2}L${W - 18},16" stroke="#b4bcd0" stroke-width="1.6" stroke-linecap="round"/><path d="M1.6,2.4L${W / 2},20.5L${W - 1.6},2.4" fill="#fff" stroke="#7583a6" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${W / 2}" cy="19" r="4.6" fill="${C.person[1]}"/>`),
  phone: k => plate(k, 27, 47, 5, 5.5, C.ink, (W, H) => `<rect width="${W}" height="${H}" rx="5.5" fill="#1c1f2b"/><rect x="2.4" y="5" width="${W - 4.8}" height="${H - 11}" rx="2.4" fill="${k.linear([[0, '#d9fbe5'], [1, '#8fe3ae']], 0, 0, 0, 1)}"/><path d="${IC.phone}" transform="translate(${W / 2 - 8.4},${H / 2 - 9.4}) scale(1.05)" fill="${C.ok[1]}"/><rect x="${W / 2 - 4}" y="2" width="8" height="1.4" rx=".7" fill="#5b6072"/><rect x="${W / 2 - 4.6}" y="${H - 3.8}" width="9.2" height="1.6" rx=".8" fill="#8b90a3"/>`),
  chat: k => `<path d="M-9,-9L-15,4L1,-6Z" fill="${C.ok[1]}"/>` + plate(k, 46, 34, 4.5, 9, C.ok, (W, H) => `<rect width="${W}" height="${H}" rx="9" fill="${k.linear([[0, C.ok[3]], [1, C.ok[1]]], 0, 0, .6, 1)}"/>${[13, 23, 33].map(x => `<circle cx="${x}" cy="17" r="3.3" fill="#fff"/>`).join('')}`),
  clock: k => stand(k, round(23, -20), 7, k.linear([[0, '#ffffff'], [1, '#dfe4ef']], .2, 0, .8, 1), ['#c3c9dc', '#747b94', '#30333f'], `<ellipse cy="-20" rx="20" ry="${n1(20 * UP)}" fill="none" stroke="#3a3f52" stroke-width="2.6"/><path d="M0,-31.5V-20L8.5,-15.6" fill="none" stroke="#23252e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`),
  form: k => leaf(k, 36, 44, 4, 11, C.ok[2]),
};
const trigger = (k, sign = 'spark') => k.shade(0, 0, 28) + k.solid(disc(28), 0, 0, 7, C.ink, { hi: .72, lo: .5 }) + k.solid(disc(21), 0, -7, 5, C.spark, { hi: .86, lo: .62, gloss: .6 }) + `<g transform="translate(0,-13)">${SIGN[sign](k)}</g>`;
// a gate is a road sign: one way in, exactly one way out
function gate(k, m) {
  const r = C.ink, a = 38, y = -33, face = poly([[0, y - a * UP], [a, y], [0, y + a * UP], [-a, y]], 9, y);
  return k.shade(1, -2, 20, .85, .6) + stand(k, face, 8, k.linear([[0, '#565c72'], [.4, '#30343f'], [1, '#191b23']], .2, 0, .8, 1), ['#c9cfe0', '#7b829b', '#3a3e4c'],
    m ? emblem(k, m, 0, y, 25, r[1], UP) : `<g transform="translate(0,${y})${back()} scale(1,.9)"><path d="M-7.8,-7C-7.8,-17.4 9.2,-17.8 9.2,-7.2C9.2,-.2 .6,-1 .6,6.6" fill="none" stroke="#fff" stroke-width="5.4" stroke-linecap="round"/><circle cx=".6" cy="15.4" r="3.4" fill="#fff"/></g>`);
}
// Three ways to end, told apart by outline: a round tick, an eight-sided stop, and a road sign that points elsewhere. Where one of
// several good ends is what the whole thing is for, the others are ticked off as well, but in a low voice.
const ENDS = {
  done: { c: 'ok', y: -23, d: 'M-11,.4l7.6,7.4l14,-15', shape: y => round(28, y) },
  dropped: { c: 'risk', y: -23, d: 'M-8.6,-8.4l17.2,16.8M8.6,-8.4l-17.2,16.8', shape: y => { const a = 27, b = 11.2; return poly([[-b, -a], [b, -a], [a, -b], [a, b], [b, a], [-b, a], [-a, b], [-a, -b]].map(([u, v]) => [u, y + v * UP]), 3, y); } },
  aside: { c: 'aside', y: -21, d: 'M-17,0h23M-2,-7.6l8,7.6l-8,7.6', shape: y => poly([[-30, y - 17], [12, y - 17], [32, y], [12, y + 17], [-30, y + 17]], 4, y) },
};
function end(k, m, status, quiet) {
  const e = ENDS[status] || ENDS.done, r = C[e.c], low = quiet && e === ENDS.done;
  return k.shade(1, -2, 23, .85, .55) + stand(k, e.shape(e.y), 8, k.linear(low ? [[0, '#fafffb'], [1, '#d9efe1']] : [[0, r[3]], [.45, r[2]], [1, r[1]]], .15, 0, .8, 1), low ? ['#ffffff', '#b5dcc4', '#4f9a6b'] : [r[4], r[3], r[0]], `<path d="${e.d}" transform="translate(0,${e.y})${e === ENDS.done ? back() : ''} scale(1,.9)" fill="none" stroke="${low ? r[1] : '#fff'}" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/>`);
}
const step = k => k.shade(0, 0, 32) + k.solid(diamond(29, 4), 0, 0, 28, C.paper, { hi: .95, lo: .8 });

// one door for all of them. a = the node's attributes, m = its emblem
function piece(k, kind, m, a = {}) {
  switch (kind) {
    case 'person': return person(k, m);
    case 'role': return role(k, m, +(a.holders || 1));
    case 'external': return a.form === 'system' ? system(k, m, a.api === 'none', 1) : person(k, m, C.outside);
    case 'agent': case 'supervisor': return agents(k, m, +(a.copies || 1));
    case 'model': return model(k, m);
    case 'system': return system(k, m, a.api === 'none');
    case 'store': return store(k, m);
    case 'knowledge': return knowledge(k, m);
    case 'item': return item(k, m);
    case 'resource': return resource(k, m, +(a.load ?? 2), +(a.capacity || 4));
    case 'queue': return queue(k);
    case 'pool': return pool(k);
    case 'trigger': return trigger(k, a.sign);
    case 'gate': return gate(k, m);
    case 'end': return end(k, m, a.status, a.quiet);
    default: return step(k);
  }
}
module.exports = { piece, emblem, coin, legible, parcel, card, cards, PITCH, record, flat, pile, FLAT, setsOff, C, IC };
