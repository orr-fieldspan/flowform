// The papers on the road, moved by the browser itself. A picture says how they move in SVG's own way, and a page has to work that out
// again for every frame, with the whole map. As animations of the browser they cost nothing once they run, which saves a phone's battery.
// What this does not know stays as it is.
const MOVING = 'animate,animateMotion,animateTransform,set';

// The corners of a road and how far along they are; the round ones as a few short pieces. null: a path this cannot read
function traced(d) {
  const at = []; let len = 0, x = 0, y = 0; const to = (a, b) => { if (at.length) len += Math.hypot(a - x, b - y); x = a; y = b; at.push([len, x, y]); };
  for (const [, c, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const v = (rest.match(/-?[\d.]+/g) || []).map(Number); if (v.some(Number.isNaN)) return null;
    if ((c === 'M' && !at.length) || c === 'L') { if (!v.length || v.length % 2) return null; for (let i = 0; i < v.length; i += 2) to(v[i], v[i + 1]); }
    else if (c === 'A' && at.length && v.length === 7) { // always a quarter of the way round, between a level and an upright stretch
      const [rx, ry, , , sweep, a, b] = v, x0 = x, y0 = y, flat = sweep ? (a - x0) * (b - y0) > 0 : (a - x0) * (b - y0) < 0, cx = flat ? x0 : a, cy = flat ? b : y0;
      if (!rx || !ry || Math.abs(Math.abs(a - x0) - rx) > .3 || Math.abs(Math.abs(b - y0) - ry) > .3) { to(a, b); continue; }
      for (let i = 1; i <= 5; i++) { const t = Math.PI / 10 * i, s = Math.sin(t), c1 = Math.cos(t); if (i === 5) to(a, b); else if (flat) to(cx + (a - cx) * s, cy + (y0 - cy) * c1); else to(cx + (x0 - cx) * c1, cy + (b - cy) * s); }
    } else return null;
  }
  return at.length > 1 && len ? { at, len } : null;
}
const along = (w, s) => { const A = w.at; let lo = 0, hi = A.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m][0] <= s) lo = m; else hi = m; } const a = A[lo], b = A[hi], f = b[0] > a[0] ? Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0]))) : 1; return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
// when a movement that starts and stops softly has done the share y of its way
const when = ([x1, y1, x2, y2], y) => { const f = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3; let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (f(y1, y2, m) < y) lo = m; else hi = m; } return f(x1, x2, (lo + hi) / 2); };

// One SVG animation as [property frames, how long it takes, when it began], { href } for a picture that is exchanged, or null
function read(a, svg, ways) {
  const get = k => a.getAttribute(k), list = k => (get(k) || '').split(';').filter(s => s.trim()), secs = k => (/^-?[\d.]+s$/.test(get(k) || '') ? parseFloat(get(k)) * 1000 : NaN), what = get('attributeName'), up = a.parentNode;
  if (a.localName === 'set') return what === 'opacity' && get('to') === '1' ? { on: true } : null;
  const ms = secs('dur'), begin = get('begin') ? secs('begin') : 0, T = list('keyTimes').map(Number); if (!(ms > 0) || Number.isNaN(begin) || get('repeatCount') !== 'indefinite' || T.length < 2 || T.some((t, i) => !(t >= (T[i - 1] || 0) && t <= 1))) return null;
  const V = list('values'), same = V.length === T.length, out = frames => ({ frames, ms, begin });
  if (a.localName === 'animate' && what === 'opacity' && same && !get('calcMode')) return out(V.map((v, i) => ({ opacity: +v, offset: T[i] })));
  if (a.localName === 'animate' && what === 'href' && same && get('calcMode') === 'discrete' && V.every(v => v[0] === '#')) return { href: V, T, ms, begin };
  if (up.getAttribute('transform')) return null;
  if (a.localName === 'animateTransform' && get('type') === 'translate' && same && !get('calcMode')) { const P = V.map(v => v.trim().split(/[\s,]+/).map(Number)); return P.every(p => p.length === 2 && p.every(Number.isFinite)) ? out(P.map(([x, y], i) => ({ transform: `translate(${x}px,${y}px)`, offset: T[i] }))) : null; }
  if (a.localName !== 'animateMotion' || get('calcMode') !== 'spline') return null;
  const ref = a.querySelector('mpath'), id = ref && (ref.getAttribute('href') || '').slice(1), P = list('keyPoints').map(Number), E = list('keySplines').map(s => s.trim().split(/[\s,]+/).map(Number)); if (!id || P.length !== T.length || E.length !== T.length - 1 || E.some(e => e.length !== 4)) return null;
  if (!(id in ways)) { const p = svg.querySelector('#' + CSS.escape(id)); ways[id] = p && traced(p.getAttribute('d') || ''); } const w = ways[id]; if (!w) return null;
  const F = [], put = (t, s) => { const [x, y] = along(w, s); F.push({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`, offset: Math.min(1, Math.max(F.length ? F[F.length - 1].offset : 0, t)) }); };
  put(T[0], P[0] * w.len);
  for (let i = 1; i < T.length; i++) {
    const a0 = P[i - 1] * w.len, b0 = P[i] * w.len, dt = T[i] - T[i - 1], ease = E[i - 1], even = ease.join() === '0,0,1,1'; if (Math.abs(b0 - a0) > .5 && dt > 0) {
      const back = b0 < a0, stops = w.at.map(q => q[0]).filter(s => (back ? s < a0 && s > b0 : s > a0 && s < b0)); const N = Math.min(18, Math.max(6, Math.ceil(Math.abs(b0 - a0) / 24))); if (!even) for (let n = 1; n < N; n++) stops.push(a0 + (b0 - a0) * (1 - Math.cos(Math.PI * n / N)) / 2); // closer together where it starts and stops
      for (const s of stops.sort((p, q) => (back ? q - p : p - q))) { const y = (s - a0) / (b0 - a0); put(T[i - 1] + dt * (even ? y : when(ease, y)), s); }
    } put(T[i], b0);
  }
  return out(F);
}

// Takes over what moves in a picture. at: what the clock says now, in ms. all: nothing was left for the picture to move itself
function createMoves(svg, at) {
  const moves = [], says = [], ways = {}, home = new Map(); let left = 0, timer = 0, on = false, taken = false;
  // only when something moves for the first time: most pictures of an earlier version are never looked at
  const take = () => { taken = true; for (const a of [...svg.querySelectorAll(MOVING)]) {
    const r = read(a, svg, ways), up = a.parentNode; if (!r) { left++; continue; } a.remove();
    if (r.on) up.setAttribute('opacity', '1');
    else if (r.href) says.push({ ...r, e: up, now: 0 });
    else { const m = up.animate(r.frames, { duration: r.ms, iterations: Infinity }); m.pause(); m.begin = r.begin; const h = up.closest('.ff-tile,.ff-node'); if (h) { if (!home.has(h)) home.set(h, []); home.get(h).push(m); m.home = h; } moves.push(m); }
  } };
  // which picture a paper shows: it gets one more line with every step
  const say = () => { const t = at(); for (const s of says) { const f = (((t - s.begin) % s.ms) + s.ms) % s.ms / s.ms; let i = s.T.length - 1; while (i && s.T[i] > f) i--; if (i !== s.now) { s.now = i; s.e.setAttribute('href', s.href[i]); } } };
  const start = m => { m.currentTime = at() - m.begin; m.play(); };
  return {
    get left() { return !taken || left; }, moves,
    go() { on = true; if (!taken) take(); say(); for (const m of moves) if (!m.home || !m.home.away) start(m); clearInterval(timer); if (says.length) timer = setInterval(say, 300); },
    hold() { on = false; clearInterval(timer); for (const m of moves) m.pause(); },
    // a piece of the map came near the window, or is out of sight
    piece(e, yes) { if (on) for (const m of home.get(e) || []) if (yes) start(m); else m.pause(); },
    end() { clearInterval(timer); for (const m of moves) m.cancel(); },
  };
}
