// The map on screen: drag, pinch and fly, and glide from one picture to the next. It knows pictures and places, not .flow.
// A scene is { w, h, z, box, boxes, frames, layers, loops }: up to three pictures drawn on the same places, called before, both and
// after. mix 0 shows before, .5 shows both with the changes marked, 1 shows after. A scene with one layer ignores mix.
// z: how much larger the cards on the road are drawn, for a phone.
// mirror: a map in a language that is read from the right. Its pictures are drawn as ever, with their words turned round, and are shown in
// a mirror. All places here are places on the screen, so what a picture says of its own places is turned once, where it comes in.

// Runs in the worker, and on the page when there is no worker. `keep` is an object that lives as long as the caller.
function pictures(FF, q, keep) {
  if (keep.doc !== q.doc) { keep.doc = q.doc; keep.cells = {}; }
  const N = FF('nest'), load = m => FF('api').load(m).lv;
  const opt = { where: true, bare: true, mirror: true, minW: 0, theme: 'page', portrait: q.portrait, memory: keep.cells }, opened = new Set(q.opened), out = { layers: {}, boxes: {}, loops: {}, rects: {}, box: {}, z: q.portrait ? 1.2 : 1 };
  const B = load(q.now), A = q.was && load(q.was), D = !A ? A : keep.D && keep.D.from === A && keep.D.to === B ? keep.D : (keep.D = N.compare(A, B)), U = D && N.open(D, opened, opt);
  const flip = (w, b) => b && [w - b[2], b[1], w - b[0], b[3]], turn = (w, b) => ({ ...b, cx: w - b.cx, ...Object.fromEntries(['glyph', 'text', 'all'].filter(k => b[k]).map(k => [k, flip(w, b[k])])), ...Object.fromEntries(['work', 'rest'].filter(k => b[k]).map(k => [k, [w - b[k][0], b[k][1]]])) });
  for (const name of q.want) {
    const r = N.draw({ before: A, both: D, after: B }[name], { ...opt, opened, like: U, motion: name === 'both' ? false : undefined, uid: { before: 'a', both: 'b', after: 'c' }[name] + q.id + '_' }), p = r.report, { w, mirror } = p, box = mirror ? Object.fromEntries(Object.entries(p.box).map(([id, b]) => [id, turn(w, b)])) : p.box;
    out.layers[name] = r.svg; out.rects[name] = mirror ? flip(w, r.rect) : r.rect; out.boxes[name] = box; out.loops[name] = p.loop; out.box = { ...box, ...out.box };
    if (!out.w || name === q.first) Object.assign(out, { w, h: p.h, mirror });
    out.frames = (U || r.opened).frames.map(({ id, x0, y0, x1, y1 }) => (mirror ? { id, x0: w - x1, y0, x1: w - x0, y1 } : { id, x0, y0, x1, y1 }));
  }
  return out;
}

function createStage(root, on = {}) {
  const NAMES = ['after', 'before', 'both'], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2), smooth = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, still = () => calm() || document.hidden;
  const world = root.querySelector('.world'), floor = root.querySelector('.grid').style, cam = { x: 0, y: 0, k: 1 }, pad = { l: 0, r: 0, t: 0, b: 0 }, pts = new Map();
  let scene = null, els = null, laid = 1, t = 1, settle = 0, flight = 0, fling = 0, roll = 0, rolled = null, goal = 1, landed = null, gone = [], touched = false, hush = false;

  // ---- camera ----
  const paint = () => {
    world.style.transform = `translate3d(${cam.x}px,${cam.y}px,0) scale(${cam.k / laid})`;
    const dot = 24 * cam.k * (cam.k < .3 ? 4 : cam.k < .62 ? 2 : 1); floor.backgroundPosition = `${cam.x}px ${cam.y}px`; floor.backgroundSize = `${dot}px ${dot}px`; // on the ground alone: what the stage hands down, every piece of the map would have to look up again
    near(); if (on.camera) on.camera(cam);
  };
  // Safari paints all of a picture again for every movement in it, unless the picture has an edge that cuts it off. It gets one a little way outside, where nothing is drawn: whole pixels, so that the picture stays where it was
  const brim = () => Math.ceil(40 * laid), edge = svg => { const [x, y, w, h] = svg.whole ??= svg.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number), m = brim() / laid; svg.setAttribute('viewBox', [x - m, y - m, w + 2 * m, h + 2 * m].join(' ')); };
  const size = () => { for (const s of world.querySelectorAll('.scene')) { s.style.width = s.w * laid + 'px'; s.style.height = s.h * laid + 'px'; s.style.setProperty('--brim', brim() + 'px'); s.querySelectorAll(':scope>.pic').forEach(edge); if (s.shift) s.style.transform = `translate(${s.shift[0] * laid}px,${s.shift[1] * laid}px)`; } };
  // at rest the picture is laid out at its real size, so lines and letters are sharp
  const relay = () => { settle = 0; if (!els || pts.size || flight) return; near(true); motion(true); if (Math.abs(cam.k / laid - 1) > .01) { laid = cam.k; size(); paint(); } };
  const later = () => { clearTimeout(settle); settle = setTimeout(relay, 140); if (on.moved) on.moved(); };
  // While a picture is put in, its window does not change: asking again would make the browser lay out the new picture right there
  let asked = null; const once = f => (...a) => { asked = view(); try { return f(...a); } finally { asked = null; } };
  const view = () => { if (asked) return asked; const r = root.getBoundingClientRect(); return { w: Math.max(80, r.width - pad.l - pad.r), h: Math.max(80, r.height - pad.t - pad.b), x: pad.l, y: pad.t, left: r.left, top: r.top }; };
  const keep = () => {
    if (!scene) return; const v = view(), m = Math.min(90, v.w / 4);
    cam.x = clamp(cam.x, v.x + m - scene.w * cam.k, v.x + v.w - m); cam.y = clamp(cam.y, v.y + m - scene.h * cam.k, v.y + v.h - m);
  };
  // One clock for all pictures, so that a paper does not jump when a picture is drawn again. The papers stand still while the map itself moves
  let ran = 0, since = 0; const clock = () => ran + (since ? performance.now() - since : 0);
  const motion = go => {
    go = go && !hush && !calm(); if (go && !since) since = performance.now(); else if (!go && since) { ran = clock(); since = 0; } if (!els) return;
    for (const n in els) { const s = els[n], live = go && s.style.display !== 'none'; if (s.live === live) continue; s.live = live; if (live) s.moves.go(); else s.moves.hold(); }
  };

  // ---- only what is near the window is there ----
  // A phone shows three steps of sixty, and the other fifty-seven would cost as much whenever something changes
  const ALIVE = '.ff-float,.ff-eye';
  const there = (svg, p, yes) => { p.away = p.e.away = !yes; p.e.style.display = yes ? '' : 'none'; svg.moves.piece(p.e, yes); };
  const flip = sc => (sc.mirror ? x => sc.w - x : x => x); // from a place in the drawing to one on the screen, and back
  const room = { w: 0, h: 0 }, touches = (p, w, dx = 0, dy = 0) => p.x1 + dx > w[0] && p.x0 + dx < w[2] && p.y1 + dy > w[1] && p.y0 + dy < w[3];
  // The picture says itself where each of its pieces is. What stands in a hidden <g> is still worked out, robots hover in it and all; in a hidden <a> it is not
  function stock(svg, sc) {
    svg.stock = []; svg.seen = null; const X = flip(sc);
    for (const g of svg.querySelectorAll('[data-at]')) {
      const [a, y0, b, y1] = g.dataset.at.split(' ').map(Number), [x0, x1] = [X(a), X(b)].sort((p, q) => p - q); if (!(a <= b && y0 <= y1)) continue; let e = g;
      if (g.localName === 'g') { e = document.createElementNS(g.namespaceURI, 'a'); for (const a of g.attributes) e.setAttribute(a.name, a.value); e.append(...g.childNodes); g.replaceWith(e); }
      svg.stock.push(e.stock = { e, away: false, x0, y0, x1, y1 });
    }
  }
  function near(again) {
    if (!els || !room.w) return; const { k } = cam, w = room.w / k, h = room.h / k, x = -cam.x / k, y = -cam.y / k;
    for (const n in els) {
      const s = els[n], o = s.seen; if (!s.stock || s.style.display === 'none' || (o && !again && x >= o[0] && y >= o[1] && x + w <= o[2] && y + h <= o[3])) continue;
      const mx = w * .3 + 20, my = h * .4 + 20, win = s.seen = [x - mx, y - my, x + w + mx, y + h + my], turn = s.stock.filter(p => p.away === touches(p, win));
      for (const p of turn) there(s, p, p.away);
    }
  }
  const halt = () => { cancelAnimationFrame(flight); cancelAnimationFrame(fling); flight = fling = 0; if (landed) { landed(false); landed = null; } };
  function glide(to, ms = 520) {
    halt(); if (still() || ms < 20) { Object.assign(cam, to); paint(); later(); return Promise.resolve(true); }
    const v = view(), cx = v.x + v.w / 2, cy = v.y + v.h / 2, a = { k: cam.k, u: (cx - cam.x) / cam.k, v: (cy - cam.y) / cam.k }, b = { k: to.k, u: (cx - to.x) / to.k, v: (cy - to.y) / to.k }, t0 = performance.now();
    motion(false);
    return new Promise(ok => {
      landed = ok; const step = now => {
        const p = clamp((now - t0) / ms, 0, 1), e = ease(p), k = Math.exp(Math.log(a.k) + (Math.log(b.k) - Math.log(a.k)) * e);
        // moving the middle in step with the zoom keeps the path straight on screen
        const s = Math.abs(a.k - b.k) < 1e-4 ? e : (1 / a.k - 1 / k) / (1 / a.k - 1 / b.k);
        cam.k = k; cam.x = cx - (a.u + (b.u - a.u) * s) * k; cam.y = cy - (a.v + (b.v - a.v) * s) * k; paint();
        if (p < 1) flight = requestAnimationFrame(step); else { flight = 0; landed = null; later(); ok(true); }
      };
      flight = requestAnimationFrame(step);
    });
  }
  const limits = () => { const v = view(); return [Math.min(.25, .7 * Math.min(v.w / (scene?.w || 1), v.h / (scene?.h || 1))), 3]; };
  function zoom(f, sx, sy) { const [lo, hi] = limits(), k = clamp(cam.k * f, lo, hi); cam.x = sx - (sx - cam.x) * k / cam.k; cam.y = sy - (sy - cam.y) * k / cam.k; cam.k = k; }
  // what is really drawn, without the empty margins
  function bounds() {
    const R = (els.before || els.after ? ['before', 'after'] : ['both']).filter(n => els[n]).map(n => scene.rects[n] || [0, 0, scene.w, scene.h]);
    return R.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  }
  // the whole map when its names stay readable or when little is missing, else its full width from the top
  function fitted(whole) {
    const v = view(), r = bounds(), small = v.w < 640, m = small ? 12 : 36, w = r[2] - r[0], h = r[3] - r[1], across = (v.w - 2 * m) / w, all = Math.min(across, (v.h - 2 * m) / h, 1.1), near = Math.min(across, small ? .95 : 1);
    const k = whole || all >= (small ? .56 : .62) || all > near * .8 ? all : Math.max(all, near), y = h * k > v.h - 2 * m ? v.y + m : v.y + (v.h - h * k) / 2;
    return { k, x: v.x + (v.w - w * k) / 2 - r[0] * k, y: y - r[1] * k };
  }
  const isFit = f => Math.abs(cam.k / f.k - 1) < .02 && Math.abs(cam.x - f.x) < 6 && Math.abs(cam.y - f.y) < 6;
  // a second press goes from "as much as reads well" to "all of it" and back
  function fit(ms, plain) { if (!scene) return Promise.resolve(true); const a = fitted(false), b = fitted(true); touched = false; return glide(isFit(a) && !plain ? b : a, ms); }
  // how tall a piece is depends on the picture: the one of the change tells more. So it counts which one is in front, or will be in a moment
  const spotOf = id => (scene.boxes[leadName(scene.layers, rolled ? goal : t)] || scene.box)[id] || scene.box[id];
  const rectOf = ids => {
    const r = [1e9, 1e9, -1e9, -1e9], add = b => { r[0] = Math.min(r[0], b[0]); r[1] = Math.min(r[1], b[1]); r[2] = Math.max(r[2], b[2]); r[3] = Math.max(r[3], b[3]); };
    for (const id of ids) { const f = scene.frames.find(f => f.id === id), b = spotOf(id); if (f) add([f.x0, f.y0, f.x1, f.y1 + 8]); else if (b) add(b.all); }
    return r[0] > r[2] ? null : r;
  };
  // the first place and as many of the others, nearest first, as fit on the screen at a scale that can be read
  function gather(ids, k = .56) {
    if (!scene) return ids; const v = view(), m = v.w < 640 ? 14 : 40, c = id => at(scene, id), a = c(ids[0]); if (!a) return ids; const out = [ids[0]], d = id => Math.hypot(c(id)[0] - a[0], c(id)[1] - a[1]);
    for (const id of ids.slice(1).filter(c).sort((x, y) => d(x) - d(y))) { const r = rectOf([...out, id]); if ((r[2] - r[0]) * k <= v.w - 2 * m && (r[3] - r[1]) * k <= v.h - 2 * m) out.push(id); } return out;
  }
  // Brings places into view, and moves only when it must. near: how close to come at least; force: also when they are in sight already;
  // least: no smaller than this, even if a part is then out of sight; what stays in sight is the figure of the first place. On a phone a step is always as wide as the screen
  function reveal(ids, { ms = 520, near = .62, far = 1.2, least = !wide() && ids.length === 1 ? 1 : Math.min(near, .5), force } = {}) {
    const r = scene && rectOf(ids); if (!r) return Promise.resolve(true);
    const v = view(), m = v.w < 640 ? 14 : 40, bw = r[2] - r[0], bh = r[3] - r[1], [lo] = limits(), at = [r[0] * cam.k + cam.x, r[1] * cam.k + cam.y, r[2] * cam.k + cam.x, r[3] * cam.k + cam.y];
    if (!force && cam.k >= near * .7 && at[0] >= v.x + m && at[1] >= v.y + m && at[2] <= v.x + v.w - m && at[3] <= v.y + v.h - m) return Promise.resolve(true);
    const k = Math.max(lo, Math.min(force ? far : Math.max(cam.k, near), (v.w - 2 * m) / bw, Math.max((v.h - 2 * m) / bh, least), far)), all = bounds(); touched = true;
    // no need to push the map off centre when all of it fits across
    const x = v.x + v.w / 2 - ((all[2] - all[0]) * k <= v.w - 20 ? (all[0] + all[2]) / 2 : (r[0] + r[2]) / 2) * k, fig = (spotOf(ids[0]) || {}).glyph, low = fig ? Math.max(0, fig[3] + 6 - r[1] - (v.h - 2 * m) / k) : 0;
    const y = bh * k > v.h - 2 * m ? v.y + m - (r[1] + low) * k : v.y + v.h / 2 - (r[1] + r[3]) / 2 * k;
    return glide({ k, x, y }, ms);
  }

  // ---- from one picture to the next ----
  const pick = (svg, cls) => new Map([...svg.querySelectorAll(cls)].map(e => [e.dataset.id || e.dataset.key, e]));
  const at = (s, id) => { const b = s.box[id]; if (b) return [b.cx, b.glyph[3]]; const f = s.frames.find(f => f.id === id); return f && [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2]; };
  function build(sc) {
    const wrap = document.createElement('div'), out = {}; Object.assign(wrap, { className: `scene${sc.mirror ? ' mirror' : ''}`, w: sc.w, h: sc.h, pics: out });
    sc.box = Object.assign(Object.create(null), sc.box); // an id can be any word, "constructor" too
    for (const n of NAMES) if (sc.layers[n]) addLayer(wrap, out, n, sc.layers[n], sc); return [wrap, out];
  }
  function addLayer(wrap, out, name, text, sc) {
    const box = document.createElement('template'); box.innerHTML = text; const svg = box.content.querySelector('svg');
    // a map can come from anyone: what the renderer lets through is still checked here
    for (const e of svg.querySelectorAll('script,foreignObject,iframe,a')) e.remove();
    if (/[\s"'/]on[a-z]+\s*=/i.test(text)) for (const e of svg.querySelectorAll('*')) for (const a of [...e.attributes]) if (/^on/i.test(a.name)) e.removeAttribute(a.name);
    stock(svg, sc);
    for (const e of svg.children) if (!e.matches('defs,title,desc,style,.anim,.ff-node,.ff-tile,.ff-link,.ff-shared,.ff-frame,.ff-minus') && !e.querySelector('.ff-words')) e.classList.add('ff-loose'); // stages, zones and shadows
    // Copies of something that hovers would have to be worked out again for every frame: each gets a body of its own
    // What is only there to be copied is not laid out.
    const store = document.createElementNS('http://www.w3.org/2000/svg', 'defs'), moulds = [...svg.querySelectorAll('defs>g[id]')], alive = new Map(moulds.filter(m => m.querySelector(ALIVE)).map(m => ['#' + m.id, m])); store.style.display = 'none'; store.append(...moulds); svg.append(store);
    if (alive.size) for (const u of svg.querySelectorAll('use')) { const m = alive.get(u.getAttribute('href')); if (!m || u.hasAttribute('x') || u.hasAttribute('y')) continue; const g = m.cloneNode(true); g.removeAttribute('id'); for (const a of u.attributes) if (a.name !== 'href') g.setAttribute(a.name, a.value); u.replaceWith(g); }
    // the tile somebody stands on lies below the lines, in a group of its own, and moves along; so does the name of an opened map
    for (const [a, b] of [['.ff-node', '.ff-tile'], ['.ff-frame', '.ff-minus']]) { const more = pick(svg, b); for (const [id, e] of pick(svg, a)) e.tile = more.get(id); }
    // the middle of every line, once, however many layers it is drawn in. Past a conductor several arrows are one stretch of the road
    const ways = svg.ways = {}, same = {}; svg.kin = {};
    for (const e of svg.querySelectorAll('.ff-link')) { const p = e.querySelector('path'), k = e.dataset.key; if (!p) continue; const d = p.getAttribute('d'), w = ways[k] ??= { parts: [], half: 0 }; if (!w.parts.some(q => q.getAttribute('d') === d)) w.parts.push(p); for (const x of e.querySelectorAll('[stroke-width]')) w.half = Math.max(w.half, Math.min(24, x.getAttribute('stroke-width')) / 2); (same[d] ??= new Set()).add(k); }
    for (const l of Object.values(same)) for (const k of l) svg.kin[k] = [...new Set([...(svg.kin[k] || []), ...l])];
    for (const a of ['width', 'height', 'role']) svg.removeAttribute(a); edge(svg);
    svg.setAttribute('aria-hidden', 'true'); svg.classList.add('pic', 'pic-' + name); wrap.append(svg); out[name] = svg; svg.moves = createMoves(svg, clock);
  }
  // A line from end to end, as something to move along. One that takes a detour past a tool is drawn as two.
  function path(key) {
    const w = els && lead(els).ways[key]; if (!w) return null; if (w.joined) return w.joined; const P = w.parts.map(p => ({ p, n: p.getTotalLength() })), end = (q, f) => q.p.getPointAtLength(q.n * f), off = (a, b) => { const p = end(a, 1), q = end(b, 0); return Math.hypot(p.x - q.x, p.y - q.y); };
    if (P.length === 2 && off(P[1], P[0]) < off(P[0], P[1])) P.reverse(); const all = P.reduce((s, q) => s + q.n, 0), X = flip(scene);
    return (w.joined = { length: all, at: s => { let i = 0; while (i < P.length - 1 && s > P[i].n) s -= P[i++].n; const q = P[i].p.getPointAtLength(s); return [X(q.x), q.y]; } });
  }
  // layers that were still being drawn when the scene came up
  const extend = once(more => {
    if (!scene) return; const w = world.querySelector('.scene.now');
    // each goes where it belongs. A picture that is there stays where it is: moved, all in it would begin to move anew
    const had = { ...els }; for (const n of NAMES) if (more.layers[n] && !had[n]) { addLayer(w, els, n, more.layers[n], scene); const above = NAMES.slice(NAMES.indexOf(n) + 1).find(x => had[x]); els[n].style.display = 'none'; if (above) w.insertBefore(els[n], had[above]); }
    Object.assign(scene.boxes, more.boxes); Object.assign(scene.rects, more.rects); scene.box = { ...more.box, ...scene.box }; mix(t); mark();
    if (!touched && !flight) { const f = fitted(false); if (!isFit(f)) glide(f, 420); }
  });
  const away = wrap => { if (!wrap) return; for (const n in wrap.pics) wrap.pics[n].moves.end(); wrap.remove(); };
  function clear() { for (const a of gone) try { a.finish(); } catch { a.cancel(); } gone = []; world.querySelectorAll('.scene.old').forEach(away); }

  // opt.anchor: the node that keeps its place on the screen. opt.fit: start over with this map. opt.show: nodes to bring into view.
  const show = once((next, opt = {}) => {
    clear();
    const was = scene, old = world.querySelector('.scene.now'), prev = els, front = prev && lead(prev), [wrap, layers] = build(next);
    scene = next; els = layers; if (opt.mix != null) t = opt.mix; wrap.classList.add('now');
    if (!was || opt.fit) {
      halt(); away(old); touched = false; Object.assign(cam, fitted(false)); laid = cam.k; mix(t); world.append(wrap); size(); paint(); mark(); if (!still() && !opt.turn) enter(lead(layers)); if (opt.show && rectOf(opt.show)) reveal(opt.show, { ms: 0, near: opt.near, far: opt.far }); later(); return;
    }
    const v = view(), shared = Object.keys(next.box).concat(next.frames.map(f => f.id)).filter(id => at(was, id) && at(next, id));
    const mid = [(v.x + v.w / 2 - cam.x) / cam.k, (v.y + v.h / 2 - cam.y) / cam.k], far = id => { const p = at(was, id); return Math.hypot(p[0] - mid[0], p[1] - mid[1]); };
    let hold = opt.anchor && at(was, opt.anchor) && at(next, opt.anchor) ? opt.anchor : null;
    if (!hold && opt.anchor && at(was, opt.anchor)) hold = shared.find(id => id.startsWith(opt.anchor + '/')) || null;
    if (!hold && shared.length) hold = shared.reduce((a, b) => (far(b) < far(a) ? b : a));
    const p0 = hold ? at(was, hold) : [was.w / 2, 0], p1 = hold ? at(next, hold) : [next.w / 2, 0], shift = [p1[0] - p0[0], p1[1] - p0[1]];
    cam.x -= shift[0] * cam.k; cam.y -= shift[1] * cam.k; mix(t); world.append(wrap);
    if (old) { old.classList.remove('now'); old.classList.add('old'); old.shift = shift; }
    size(); paint(); mark();
    if (!still() && old && !opt.turn) change(was, next, old, front, lead(layers), shift, opt); else away(old);
    // a map that filled the view before still does; otherwise stay with what the person was looking at
    if (opt.show && rectOf(opt.show)) reveal(opt.show, { ms: opt.ms || 560, near: opt.near, far: opt.far, force: opt.force }); else if (!touched) { const f = fitted(false); if (!isFit(f)) glide(f, opt.turn ? 0 : 560); else later(); } else later();
  });
  // The map is turned over like a card, to show it in other words: away until only its edge is seen, and round to the other side
  const leaf = world.parentNode; let leaning = null;
  function turn(out) {
    if (leaning) leaning.cancel(); leaning = null; if (still()) return Promise.resolve(); const side = d => `perspective(1500px) rotateY(${d}deg)`, d = document.documentElement.dir === 'rtl' ? -90 : 90;
    leaning = leaf.animate(out ? [{ transform: side(0) }, { transform: side(d) }] : [{ transform: side(-d) }, { transform: side(0) }], { duration: out ? 230 : 460, easing: out ? 'cubic-bezier(.5,0,.9,.5)' : 'cubic-bezier(.12,.6,.24,1)', fill: out ? 'forwards' : 'none' }); return leaning.finished.catch(() => {});
  }
  const leadName = (l = els, m = t) => (m < .25 && l.before ? 'before' : m > .75 && l.after ? 'after' : l.both ? 'both' : l.after ? 'after' : 'before'), lead = l => l[leadName(l)];
  // translate and scale, not transform: a card has its place in a transform of its own, and that one has to stay
  const go = (e, frames, o) => { if (e.tile) go(e.tile, frames, o); if (e.away) return; const a = e.animate(frames, { fill: 'backwards', easing: 'cubic-bezier(.22,.8,.24,1)', ...o }); gone.push(a); return a; };
  const about = (e, p, sc) => { for (const x of [e, e.tile]) if (x) x.style.transformOrigin = `${flip(sc)(p[0])}px ${p[1]}px`; }, by_ = (sc, dx, dy) => `${sc.mirror ? -dx : dx}px ${dy}px`; // so far on the screen, as the picture sees it
  const LINES = '.ff-link,.ff-shared,.ff-words,.ff-loose,:scope>.anim', IN = [{ opacity: 0 }, {}];
  // the first picture arrives in the order of the run
  function enter(svg) {
    const rank = e => { const b = scene.box[e.dataset.id]; return b ? b.glyph[1] + flip(scene)(b.cx) * .4 : 0; }, nodes = [...svg.querySelectorAll('.ff-node')].sort((a, b) => rank(a) - rank(b)), gap = Math.min(45, 500 / nodes.length);
    nodes.forEach((e, i) => go(e, [{ opacity: 0, translate: '0 18px' }, { opacity: 1, translate: '0 0' }], { duration: 480, delay: i * gap }));
    svg.querySelectorAll(LINES + ',.ff-frame').forEach(e => go(e, IN, { duration: 420, delay: 260 + nodes.length * gap * .6 }));
  }
  function change(was, next, old, oldSvg, svg, shift, opt) {
    const nodes = pick(svg, '.ff-node'), before = pick(oldSvg, '.ff-node'), links = pick(svg, '.ff-link'), oldLinks = pick(oldSvg, '.ff-link'), ms = opt.ms || 520, delta = Object.create(null); let moved = 0;
    for (const [id] of nodes) if (was.box[id]) { const a = at(was, id), b = at(next, id); delta[id] = [a[0] + shift[0] - b[0], a[1] + shift[1] - b[1]]; moved = Math.max(moved, Math.hypot(...delta[id])); }
    const parent = id => { const p = id.split('/').slice(0, -1).join('/'); return p && (was.box[p] || was.frames.some(f => f.id === p)) ? p : null; };
    const grow = (e, id) => {
      const p = parent(id), b = at(next, id), a = p ? at(was, p) : null, d = a ? [a[0] + shift[0] - b[0], a[1] + shift[1] - b[1]] : [0, 12]; about(e, b, next);
      go(e, [{ opacity: 0, translate: by_(next, ...d), scale: a ? '.3' : '.8' }, { opacity: 1, translate: '0 0', scale: '1' }], { duration: ms });
    };
    if (moved < 1 && next.frames.length === was.frames.length) {
      // nothing moved: only what is new fades in, so typing does not make the map blink
      away(old); for (const [id, e] of nodes) if (!before.has(id)) grow(e, id); for (const [k, e] of links) if (!oldLinks.has(k)) go(e, IN, { duration: 300 }); return;
    }
    // what leaves the window for its new place is seen leaving
    for (const [id, e] of nodes) if (delta[id] && svg.seen) for (const x of [e, e.tile]) if (x && x.away && touches(x.stock, svg.seen, ...delta[id])) there(svg, x.stock, true);
    for (const [id, e] of nodes) if (!delta[id]) grow(e, id); else if (Math.hypot(...delta[id]) > .5) go(e, [{ translate: by_(next, ...delta[id]) }, { translate: '0 0' }], { duration: ms });
    for (const e of svg.querySelectorAll('.ff-frame')) {
      const f = next.frames.find(f => f.id === e.dataset.id), g = was.frames.find(x => x.id === f.id), a = g ? [(g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2] : at(was, f.id), c = [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2], s = g ? [(g.x1 - g.x0) / (f.x1 - f.x0), (g.y1 - g.y0) / (f.y1 - f.y0)] : [.12, .12];
      if (!a) { go(e, IN, { duration: ms }); continue; } about(e, c, next);
      go(e, [{ opacity: g ? 1 : 0, translate: by_(next, a[0] + shift[0] - c[0], a[1] + shift[1] - c[1]), scale: `${s[0]} ${s[1]}` }, { opacity: 1, translate: '0 0', scale: '1 1' }], { duration: ms });
    }
    svg.querySelectorAll(LINES).forEach(e => go(e, IN, { duration: ms * .55, delay: ms * .5 }));
    for (const [id, e] of before) {
      if (nodes.has(id)) { for (const x of [e, e.tile]) if (x) x.style.visibility = 'hidden'; continue; }
      // a closed step takes its inner steps back in
      const p = id.split('/').slice(0, -1).map((_, i, x) => x.slice(0, i + 1).join('/')).find(p => next.box[p]), a = at(was, id), b = p && at(next, p); about(e, a, was);
      go(e, [{ opacity: 1, translate: '0 0', scale: '1' }, { opacity: 0, translate: b ? by_(was, b[0] - shift[0] - a[0], b[1] - shift[1] - a[1]) : '0 0', scale: b ? '.3' : '.8' }], { duration: ms * .6, fill: 'both' });
    }
    oldSvg.querySelectorAll(LINES + ',.ff-frame').forEach(e => go(e, [{}, { opacity: 0 }], { duration: ms * .3, fill: 'both' }));
    const last = go(old, [{ opacity: 1 }, { opacity: 1 }], { duration: ms * .62 }); last.onfinish = () => away(old);
  }

  // ---- before, both, after: old lines go, the pieces change over, new lines come, so the picture is never a tangle of two ----
  function mix(v) {
    t = v; if (!els) return; const three = els.before && els.both && els.after, only = three ? null : lead(els);
    const o = three && { before: [1 - smooth(.2, .4, v), 1 - smooth(.02, .18, v)], both: [smooth(.16, .36, v) * (1 - smooth(.62, .82, v)), smooth(.3, .48, v) * (1 - smooth(.54, .68, v))], after: [smooth(.6, .8, v), smooth(.76, .94, v)] };
    for (const n in els) { const [a, l] = o ? o[n] : els[n] === only ? [1, 1] : [0, 1], s = els[n].style; s.opacity = a === 1 ? '' : a; s.display = a ? '' : 'none'; if (l === 1) s.removeProperty('--l'); else s.setProperty('--l', l.toFixed(3)); }
    const rest = !three || v === 0 || v === .5 || v === 1; root.classList.toggle('rolling', !rest); near(); motion(!flight && !pts.size && rest); if (on.mix) on.mix(v);
  }
  // resolves true when it got there, false when something else took over
  function rollTo(v, ms = 900) {
    cancelAnimationFrame(roll); if (rolled) rolled(false); rolled = null; const a = t, t0 = performance.now(); if (still() || a === v) { mix(v); return Promise.resolve(true); }
    goal = v; return new Promise(ok => { rolled = ok; const step = now => { const p = clamp((now - t0) / ms, 0, 1); if (p >= 1) { rolled = null; mix(v); return ok(true); } mix(a + (v - a) * (p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2)); roll = requestAnimationFrame(step); }; roll = requestAnimationFrame(step); });
  }

  // ---- marks: what is picked, what the talk is about (the rest steps back), and the opened step somebody is in ----
  let marks = { nodes: [], links: [] };
  function mark(m) {
    if (m) marks = { nodes: [], links: [], ...m }; if (!els) return; const inn = marks.within, near = new Set(marks.near || []);
    for (const n in els) {
      const s = els[n], here = new Set(marks.links.flatMap(k => s.kin[k] || [k])), lit = k => here.has(k) || (!!inn && k.split('|').some((x, i) => i !== 1 && x.startsWith(inn + '/'))); s.classList.toggle('dim', !!marks.dim || !!inn);
      for (const e of s.querySelectorAll('.ff-node,.ff-tile,.ff-frame,.ff-minus')) { const id = e.dataset.id; e.classList.toggle('on', marks.nodes.includes(id)); e.classList.toggle('lit', marks.nodes.includes(id) || near.has(id) || (!!inn && (id === inn || id.startsWith(inn + '/')))); }
      for (const e of s.querySelectorAll('.ff-link,.ff-words')) { const keys = (e.dataset.keys || e.dataset.key).split(' '); e.classList.toggle('on', keys.some(k => here.has(k))); e.classList.toggle('lit', keys.some(lit)); }
      for (const e of s.querySelectorAll('.ff-shared')) e.classList.toggle('lit', e.dataset.keys.split(' ').some(lit));
      if (s.glow) s.glow.remove(); const ways = marks.dim ? [] : [...new Set([...here].flatMap(k => (s.ways[k] ? s.ways[k].parts.map(p => `<path d="${p.getAttribute('d')}" stroke-width="${2 * s.ways[k].half + 7}"/>`) : [])))]; s.glow = null; if (!ways.length) continue;
      const g = (s.glow = document.createElementNS('http://www.w3.org/2000/svg', 'g')); g.setAttribute('class', 'ff-glow'); g.innerHTML = ways.join(''); s.insertBefore(g, s.querySelector(':scope>.ff-shared,:scope>.ff-link'));
    }
  }

  // ---- what is under a finger ----
  function under(cx, cy, touch) {
    if (!els) return null; const svg = lead(els), r = svg.parentNode.getBoundingClientRect(), k = r.width / scene.w, x = (cx - r.left) / k, y = (cy - r.top) / k, slack = touch ? 22 : 12, boxes = scene.boxes[leadName()] || scene.box;
    let best = null; const try_ = (d, hit) => { if (d < slack && (!best || d < best.d)) best = { d, ...hit }; };
    for (const e of svg.querySelectorAll('.ff-plus')) { const b = e.getBoundingClientRect(); if (b.width) try_(Math.hypot(cx - (b.left + b.right) / 2, cy - (b.top + b.bottom) / 2) - b.width / 2, { type: 'open', id: e.closest('.ff-node').dataset.id }); }
    for (const e of svg.querySelectorAll('.ff-minus')) { const b = e.getBoundingClientRect(); if (b.width) try_(Math.hypot(Math.max(b.left - cx, 0, cx - b.right), Math.max(b.top - cy, 0, cy - b.bottom)), { type: 'close', id: e.dataset.id }); }
    if (best) return best;
    const node = Object.entries(boxes).filter(([, b]) => x > b.all[0] - 4 && x < b.all[2] + 4 && y > b.all[1] - 4 && y < b.all[3] + 4).map(([id, b]) => [Math.hypot(x - b.cx, y - (b.all[1] + b.all[3]) / 2), id]).sort((a, b) => a[0] - b[0])[0];
    if (node) return { type: 'node', id: node[1] };
    const reach = (touch ? 18 : 9) / k, X = flip(scene)(x); let link = null; // lines and words are asked for in the drawing itself
    for (const e of svg.querySelectorAll('.ff-words')) if (!e.away) { const b = e.getBBox(); if (b.width && X > b.x - 4 && X < b.x + b.width + 4 && y > b.y - 4 && y < b.y + b.height + 4) return { type: 'link', key: e.dataset.key }; }
    for (const key in svg.ways) { const { parts, half } = svg.ways[key], far = Math.max(reach, half); for (const p of parts) { if (p.parentNode.away) continue; const b = p.getBBox(); if (X < b.x - far || X > b.x + b.width + far || y < b.y - far || y > b.y + b.height + far) continue; for (let s = 0, n = p.getTotalLength(); s <= n; s += 9) { const q = p.getPointAtLength(s), d = Math.hypot(q.x - X, q.y - y); if (d < far && (!link || d < link.d - .01)) link = { d, type: 'link', key }; } } }
    if (link) return link;
    const f = scene.frames.filter(f => x > f.x0 && x < f.x1 && y > f.y0 && y < f.y1).sort((a, b) => b.id.length - a.id.length)[0]; return f ? { type: 'frame', id: f.id } : { type: 'none' };
  }

  // ---- fingers, mouse and keys ----
  let g0 = null, trail = [], tap = null, lastTap = null;
  const local = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, surface = root.querySelector('.surface');
  const grip = () => { const p = [...pts.values()], c = [0, 1].map(i => p.reduce((s, q) => s + q[i], 0) / p.length); return { c, d: p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0, x: cam.x, y: cam.y, k: cam.k }; };
  surface.addEventListener('pointerdown', e => {
    if (e.button || !scene) return; if (on.touch) on.touch(); halt(); clearTimeout(settle);
    try { surface.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    pts.set(e.pointerId, local(e)); g0 = grip(); trail = [[performance.now(), ...g0.c]]; tap = pts.size === 1 ? { x: e.clientX, y: e.clientY, at: performance.now() } : null; motion(false);
  });
  surface.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse' && on.hover) on.hover(e); return; }
    pts.set(e.pointerId, local(e)); if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > (e.pointerType === 'mouse' ? 4 : 9)) { tap = null; g0 = grip(); if (on.drag) on.drag(); }
    if (tap) return; const g = grip(), [lo, hi] = limits(), k = g0.d ? clamp(g0.k * g.d / g0.d, lo * .8, hi * 1.2) : g0.k; touched = true;
    cam.k = k; cam.x = g.c[0] - (g0.c[0] - g0.x) * k / g0.k; cam.y = g.c[1] - (g0.c[1] - g0.y) * k / g0.k; keep(); paint(); trail.push([performance.now(), ...g.c]); if (trail.length > 8) trail.shift(); root.classList.add('moving');
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return; root.classList.remove('moving'); if (pts.size) { g0 = grip(); trail = []; return; }
    if (tap && e.type === 'pointerup') { const now = performance.now(), twice = lastTap && now - lastTap.at < 320 && Math.hypot(lastTap.x - tap.x, lastTap.y - tap.y) < 30, was = tap; tap = null; lastTap = twice ? null : { ...was, at: now }; motion(true); press(was, twice, e.pointerType !== 'mouse'); return; }
    tap = null; const now = performance.now(), past = trail.filter(p => now - p[0] < 90), a = past[0], b = past[past.length - 1];
    if (a && b && b[0] - a[0] > 12 && !calm()) {
      let vx = (b[1] - a[1]) / (b[0] - a[0]), vy = (b[2] - a[2]) / (b[0] - a[0]), last = now;
      if (Math.hypot(vx, vy) > .15) { const step = n => { const dt = Math.min(40, n - last), f = Math.exp(-dt / 300); last = n; cam.x += vx * dt; cam.y += vy * dt; vx *= f; vy *= f; keep(); paint(); if (Math.hypot(vx, vy) > .02) fling = requestAnimationFrame(step); else { fling = 0; later(); } }; fling = requestAnimationFrame(step); return; }
    }
    later();
  };
  surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
  const steer = (f, sx, sy, ms) => { const a = { ...cam }; touched = true; zoom(f, sx, sy); const to = { ...cam }; Object.assign(cam, a); return glide(to, ms); };
  function press(p, twice, touch) {
    const hit = under(p.x, p.y, touch), r = root.getBoundingClientRect();
    if (twice && (!hit || ['none', 'frame'].includes(hit.type))) return cam.k < .75 ? steer(.95 / cam.k, p.x - r.left, p.y - r.top, 340) : fit();
    if (on.tap) on.tap(hit, twice);
  }
  surface.addEventListener('wheel', e => {
    if (!scene) return; e.preventDefault(); if (on.touch) on.touch(); if (on.drag) on.drag(); halt(); touched = true; const [sx, sy] = local(e), u = e.deltaMode ? 24 : 1;
    if (e.ctrlKey || e.metaKey) zoom(Math.exp(-clamp(e.deltaY * u, -60, 60) * .011), sx, sy); else { cam.x -= e.deltaX * u; cam.y -= e.deltaY * u; } keep(); paint(); motion(false); later();
  }, { passive: false });
  const by = f => { const v = view(); steer(f, v.x + v.w / 2, v.y + v.h / 2, 260); }, pan = (dx, dy) => { touched = true; glide({ k: cam.k, x: cam.x + dx, y: cam.y + dy }, 200); };

  // ---- the lie of the land ----
  function insets(p) { asked = null; const was = view(); Object.assign(pad, p); const now = view(); if (scene && !touched && (Math.abs(was.w - now.w) > 1 || Math.abs(was.h - now.h) > 1)) glide(fitted(false), 320); }
  const measured = () => { room.w = root.clientWidth; room.h = root.clientHeight; near(); }; measured();
  new ResizeObserver(() => { measured(); if (scene && !touched) { Object.assign(cam, fitted(false)); paint(); later(); } if (on.resize) on.resize(); }).observe(root);
  const follow = (x, y, soft = .08) => { // keep a moving point in the middle part of the view
    const v = view(), sx = x * cam.k + cam.x, sy = y * cam.k + cam.y, mx = v.w * .16, my = v.h * .16, dx = sx < v.x + mx ? v.x + mx - sx : sx > v.x + v.w - mx ? v.x + v.w - mx - sx : 0, dy = sy < v.y + my ? v.y + my - sy : sy > v.y + v.h - my ? v.y + v.h - my - sy : 0;
    if (!pts.size && !flight && (dx || dy)) { touched = true; cam.x += dx * soft; cam.y += dy * soft; paint(); }
  };
  // Keeps several moving points in sight: steps back while they are far apart, and comes as close as `close` again when they meet.
  // When even a step back is not enough, the first one counts
  const chase = (P, close, soft = .07) => {
    if (pts.size || flight || !P.length) return; const v = view(), m = [v.w * .16, v.h * .16], box = i => [Math.min(...P.map(p => p[i])), Math.max(...P.map(p => p[i]))], B = [box(0), box(1)], room = [v.w - 2 * m[0], v.h - 2 * m[1]];
    const fits = Math.min(...B.map(([a, b], i) => room[i] / Math.max(1, b - a))), far = Math.min(close, .24), k = clamp(fits, far, close); if (fits < far && P.length > 1) return chase(P.slice(0, 1), far, soft);
    const to = cam.k * (k / cam.k) ** soft, mid = B.map(([a, b]) => (a + b) / 2), on = ['x', 'y']; touched = true;
    on.forEach((c, i) => { cam[c] += mid[i] * (cam.k - to); }); cam.k = to;
    on.forEach((c, i) => { const lo = v[c] + m[i], hi = lo + room[i], [a, b] = B[i].map(p => p * cam.k + cam[c]); cam[c] += (b - a > hi - lo ? (lo + hi - a - b) / 2 : a < lo ? lo - a : b > hi ? hi - b : 0) * soft; });
    paint(); if (!settle && Math.abs(k / cam.k - 1) < .02 && Math.abs(cam.k / laid - 1) > .01) later();
  };
  return {
    show, turn, extend, mix, rollTo, fit, gather, reveal, mark, by, pan, insets, follow, chase, glide, view, cam, under, world,
    path, spot: id => scene && at(scene, id),
    // where the work lies while it waits for a step (rest) and while somebody has it (work); beside a sign that has no tile
    hand: (id, how = 'work', left) => { const b = scene && scene.box[id]; return b ? b[how] || [!!left !== !!scene.mirror ? b.glyph[0] - 8 : b.glyph[2] + 8, (b.glyph[1] + b.glyph[3]) / 2 + 4] : scene && at(scene, id); },
    // is all that is drawn in sight?
    get allIn() { if (!scene) return true; const v = view(), r = bounds(); return r[0] * cam.k + cam.x > v.x - 4 && r[1] * cam.k + cam.y > v.y - 4 && r[2] * cam.k + cam.x < v.x + v.w + 4 && r[3] * cam.k + cam.y < v.y + v.h + 4; },
    clear() { clear(); world.querySelectorAll('.scene').forEach(away); scene = els = null; }, quiet(v) { hush = v; motion(!v && !flight); },
    get mixed() { return t; }, get scene() { return scene; }, get layers() { return els; }, get still() { return !touched; }, set still(v) { touched = !v; },
  };
}
