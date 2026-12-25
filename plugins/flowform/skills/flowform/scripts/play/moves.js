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
// the first corner after so much of the way
const after = (w, s) => { const A = w.at; let lo = 0, hi = A.length; while (lo < hi) { const m = (lo + hi) >> 1; if (A[m][0] <= s) lo = m + 1; else hi = m; } return lo; };
const along = (w, s) => { const A = w.at, hi = Math.min(A.length - 1, Math.max(1, after(w, s))), a = A[hi - 1], b = A[hi], f = b[0] > a[0] ? Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0]))) : 1; return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
// A movement that starts and stops softly, cut where the road turns. Every part of such a curve is a curve of the same kind.
// stops: which share of the way is done at each turn. Returns [when a part begins, how it goes on] for every part
function parts([x1, y1, x2, y2], stops) {
  const b = (p, q, u, v, w) => p * (u * (1 - v) * (1 - w) + (1 - u) * v * (1 - w) + (1 - u) * (1 - v) * w) + q * (u * v * (1 - w) + u * (1 - v) * w + (1 - u) * v * w) + u * v * w, X = (u, v, w) => b(x1, x2, u, v, w), Y = (u, v, w) => b(y1, y2, u, v, w);
  const U = [0, ...stops.map(y => { let lo = 0, hi = 1; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (Y(m, m, m) < y) lo = m; else hi = m; } return (lo + hi) / 2; }), 1], to1 = v => +Math.min(1, Math.max(0, v)).toFixed(5);
  return U.slice(1).map((v, i) => { const u = U[i], x = X(u, u, u), y = Y(u, u, u), w = X(v, v, v) - x, h = Y(v, v, v) - y; return [x, w > 1e-6 && h > 1e-6 ? `cubic-bezier(${to1((X(u, u, v) - x) / w)},${+((Y(u, u, v) - y) / h).toFixed(5)},${to1((X(u, v, v) - x) / w)},${+((Y(u, v, v) - y) / h).toFixed(5)})` : 'linear']; });
}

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
  const F = [], put = (t, s, easing) => { const [x, y] = along(w, s); F.push({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`, offset: Math.min(1, Math.max(F.length ? F[F.length - 1].offset : 0, t)), easing }); };
  for (let i = 1; i < T.length; i++) {
    const a0 = P[i - 1] * w.len, b0 = P[i] * w.len, dt = T[i] - T[i - 1], back = b0 < a0; if (Math.abs(b0 - a0) <= .5 || !(dt > 0)) { put(T[i - 1], a0, 'linear'); continue; }
    const lo = Math.min(a0, b0), hi = Math.max(a0, b0), turns = []; for (let k = after(w, lo); k < w.at.length && w.at[k][0] < hi; k++) turns.push(w.at[k][0]); if (back) turns.reverse(); const share = turns.map(s => (s - a0) / (b0 - a0));
    (E[i - 1].join() === '0,0,1,1' ? [0, ...share].map(y => [y, 'linear']) : parts(E[i - 1], share)).forEach(([t, how], k) => put(T[i - 1] + dt * t, k ? turns[k - 1] : a0, how));
  }
  put(T[T.length - 1], P[P.length - 1] * w.len, 'linear'); return out(F);
}

// Takes over what moves in a picture. at: what the clock says now, in ms. Only what moves for the first time, and only where somebody
// looks: most of a big map, and most pictures of an earlier version, are never looked at. It is done in small portions, so that the
// page does not stand still meanwhile, and all of it begins when the last one is ready.
function createMoves(svg, at) {
  const moves = [], says = [], ways = {}, rest = new Map(), home = new Map(), here = h => !h || !h.away; let left = 0, shown = [], on = false, job = 0, timer = 0;
  for (const a of svg.querySelectorAll(MOVING)) { const h = a.closest('[data-at]'); if (!rest.has(h)) rest.set(h, []); rest.get(h).push(a); }
  svg.pauseAnimations();
  function take(a, h) {
    const r = read(a, svg, ways), up = a.parentNode; if (!r) { left++; return; } a.remove(); if (r.on) { shown.push(up); return; } if (r.href) { says.push({ ...r, e: up, now: 0 }); return; }
    const m = up.animate(r.frames, { duration: r.ms, iterations: Infinity }); m.pause(); m.begin = r.begin; moves.push(m); if (!home.has(h)) home.set(h, []); home.get(h).push(m);
  }
  function prepare(all) {
    job = 0; const end = performance.now() + 6;
    for (const [h, list] of rest) { if (!here(h)) continue; while (list.length) { if (!all && performance.now() > end) { job = setTimeout(prepare); return; } take(list.shift(), h); } rest.delete(h); }
    for (const e of shown) e.setAttribute('opacity', '1'); shown = []; if (on) begin();
  }
  // which picture a paper shows: it gets one more line with every step
  const say = () => { const t = at(); for (const s of says) { const f = (((t - s.begin) % s.ms) + s.ms) % s.ms / s.ms; let i = s.T.length - 1; while (i && s.T[i] > f) i--; if (i !== s.now) { s.now = i; s.e.setAttribute('href', s.href[i]); } } };
  const start = m => { if (m.on) return; m.on = true; m.currentTime = at() - m.begin; m.play(); }, stop = m => { if (m.on) { m.on = false; m.pause(); } };
  function begin() {
    say(); for (const [h, l] of home) if (here(h)) l.forEach(start); clearInterval(timer); if (says.length) timer = setInterval(say, 300);
    if (left) { svg.setCurrentTime(at() / 1000); svg.unpauseAnimations(); }
  }
  const ready = () => { for (const h of rest.keys()) if (here(h)) return false; return true; };
  return {
    // left: how much the picture still has to move itself
    get left() { return left; }, moves,
    go(all) { on = true; if (all) { clearTimeout(job); prepare(true); } else if (!job) { if (ready()) begin(); else job = setTimeout(prepare); } },
    hold() { on = false; clearInterval(timer); moves.forEach(stop); if (left) svg.pauseAnimations(); },
    // a piece of the map came near the window, or is out of sight
    piece(e, yes) { if (!on) return; if (yes && rest.has(e) && !job) job = setTimeout(prepare); (home.get(e) || []).forEach(yes ? start : stop); },
    end() { on = false; clearTimeout(job); clearInterval(timer); for (const m of moves) m.cancel(); },
  };
}
