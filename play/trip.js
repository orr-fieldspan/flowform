// "Follow one bill": one piece of work goes through the map from start to end, and the map goes along. At every stop a card says
// who has it, how long it lies and takes, and what it has become. On the map it is the same sheet of paper that stands on the road:
// it gets a line in the colour of everybody who has done something to it.
function createTrip(app) {
  const { S, stage, Story } = app, { linkKey } = app.P, say = Story.time, card = $('#trip'), over = $('#over'), ease = t => (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2), unit = () => Story.unitOf(app.M.B.g);
  let T = null, run = 0, turns = [];

  // ---- which way it goes ----
  // `turns` are the ways somebody took at the decisions; a map that changes meanwhile keeps as many of them as still fit
  const taken = w => w.branches.map(linkKey);
  function way(lv = app.side()) {
    const { paths, main } = lv.R, most = l => (l.includes(main) ? main : l.reduce((a, b) => (b.mass > a.mass ? b : a))), same = paths.find(w => taken(w).join() === turns.join()); if (same) return same;
    for (let n = turns.length; n; n--) { const l = paths.filter(w => { const k = taken(w); return turns.slice(0, n).every(t => k.includes(t)); }); if (l.length) return most(l); }
    return main;
  }
  // every stop on that way; next to an earlier version also what is new there, what was different, and what is gone
  const stops = () => { const o = { opened: S.opened }; return app.pair() && S.view !== 'before' ? Story.journeys(app.M.D, way(app.M.B), o) : Story.journey(app.side(), way(), o); };
  // the stops to call at, each with the lines of the picture that lead there. Nothing happens where an opened map begins and ends.
  function plan() {
    const to = app.moved(), key = k => to[k] || k, out = []; let via = [];
    for (const s of stops()) { if (s.gone) continue; if (s.key) via.push({ key: key(s.key), from: s.from, to: s.id }); if (s.pass) continue; out.push({ ...s, via, lines: { uses: s.uses.map(u => key(u.key)), back: s.back.map(b => key(b.key)), side: s.side.map(x => key(x.key)), ways: s.ways.map(w => key(w.key)), meets: s.meets.map(m => key(m.key)) } }); via = []; }
    return out;
  }

  // ---- the sheet of paper ----
  const spot = (s, how) => (s.opens ? null : stage.hand(s.id, how, s.kind === 'gate')), along = (key, f) => { const p = stage.path(key); return p && p.at(p.length * f); };
  // every numbered stop is a line on it, once
  const filled = l => [...new Set(l.filter(s => s.no && !s.opens).map(s => s.id))].map(app.form.tint), paper = () => { const k = FF('solid').studio('go'), svg = FF('pieces').card(k, filled(T.list.slice(0, T.i + (T.done ? 1 : 0))), filled(T.list).length); return `<svg viewBox="-19 -43 40 52">${svg}${k.defs()}</svg>`; };
  function sheet(label, { wait = false } = {}) {
    if (!over.firstChild || !over.firstChild.matches('.sheet')) over.innerHTML = '<div class="token sheet"><i></i><span></span></div>';
    const e = over.firstChild, html = paper(); if (T.paper !== html || !$('i', e).firstChild) $('i', e).innerHTML = T.paper = html; const l = $('span', e); if (l.textContent !== label) { l.textContent = label; T.half = l.offsetWidth / 2 + 6; } e.classList.toggle('wait', wait); place();
  }
  function place() { const e = T && T.pos && over.firstChild; if (!e) return; const { cam } = stage, W = stage.view().w, x = T.pos[0] * cam.k + cam.x, y = T.pos[1] * cam.k + cam.y; e.style.transform = `translate(${x}px,${y}px)`; e.style.setProperty('--z', Math.max(.8, Math.min(1.3, cam.k * (stage.scene ? stage.scene.z : 1) / 1.1)).toFixed(3)); $('span', e).style.setProperty('--nudge', Math.round(x < T.half ? T.half - x : x > W - T.half ? W - T.half - x : 0) + 'px'); }

  // ---- one stop after the other ----
  // f(0..1) while ms go by: it stands still while the trip is paused and ends when something newer has begun
  const act = (ms, f, me) => new Promise(ok => {
    if (me !== run) return ok(false); if (calm() || ms < 20) { f(1); return ok(true); } let t = 0, last = 0;
    const step = now => { if (me !== run) return ok(false); if (last && !T.paused) t += Math.min(60, now - last); last = now; f(Math.min(1, t / ms)); if (t < ms) requestAnimationFrame(step); else ok(true); }; requestAnimationFrame(step);
  });
  // exact where it stops; on the way there no seconds that nobody can read
  const clock = (m, exact = true) => { T.at = m; const e = $('.clk', card), t = m < .5 / 60 ? '' : exact || m < 1 ? say(m) : m < 120 ? say(Math.floor(m)) : m < 2880 ? spoken(`${Math.floor(m / 60)} h`) : spoken(`${Math.floor(m / 1440)} days`); if (e && e.textContent !== t) e.textContent = t; }, phase = p => { card.dataset.on = p; };
  // everything it has passed stays lit, the rest of the map steps back
  function light(uses = 99) {
    const past = T.list.slice(0, T.i + 1), s = past[T.i], used = s.uses.slice(0, uses), staff = (s.leads || []).map(x => x.id);
    stage.mark({ nodes: [s.id], near: [...past.map(p => p.id), ...staff, ...used.map(u => u.to), ...s.side.map(x => x.id), ...s.back.map(b => b.to)], links: [...past.flatMap(p => [...p.via.map(v => v.key), ...p.lines.meets]), ...s.lines.uses.slice(0, uses), ...s.lines.back, ...s.lines.side, ...s.lines.ways], dim: true });
  }
  const words = () => (card.innerText || '').split(/\s+/).length;
  async function go(k, { jump = false } = {}) {
    const t = T; if (!t || k < 0 || k >= t.list.length) return; const me = ++run, s = t.list[k], on = !jump && k === t.i + 1 && t.pos, born = performance.now(); t.i = k; t.done = false; t.at = s.arrive; draw(); phase('way'); light(0); app.flow.now(s.id);
    // the map stands still when all of it can be read at once; else it comes along at one size
    stage.reveal(stage.gather([s.id, ...(on && s.from ? [s.from] : []), ...(s.leads || []).map(x => x.id), ...s.uses.map(u => u.to)], .8), { ms: calm() ? 0 : 850, near: .8, far: 1.05, ...(!wide() && { least: 1 }), force: !stage.allIn || stage.cam.k < .7 });
    const from = t.pos, aloof = s.leads && !s.opens, goal = aloof ? null : spot(s, s.wait ? 'rest' : 'work'), glide = (a, b, ms) => act(ms, p => { const e = ease(p); t.pos = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e]; place(); }, me);
    if (on) {
      sheet(aloof ? '' : iso(s.work)); for (const v of aloof ? [] : s.via) { const a = along(v.key, 0); if (!a) continue; if (Math.hypot(a[0] - t.pos[0], a[1] - t.pos[1]) > 4 && !(await glide(t.pos, a, 200))) return; const n = stage.path(v.key).length * stage.cam.k; if (!(await act(Math.max(480, Math.min(1150, 260 + n * 2.6)), p => { t.pos = along(v.key, ease(p)) || t.pos; place(); }, me))) return; }
      clock(s.arrive); if (goal && !(await glide(t.pos, goal, 240))) return;
    } else { clock(s.arrive); t.pos = goal || (s.via.length && along(s.via[s.via.length - 1].key, aloof ? 0 : 1)) || from; sheet(''); if (from && t.pos && !(await glide(from, t.pos, 320))) return; }
    if (me !== run) return; light(0);
    if (s.wait) { phase('wait'); sheet('', { wait: true }); // how long stands on the map and on the card
      if (!(await act(950, p => clock(s.arrive + (s.start - s.arrive) * p, p === 1), me))) return; }
    if (s.wait && spot(s) && !aloof) { sheet(''); if (!(await glide(t.pos, spot(s), 320))) return; }
    if (s.ct || s.uses.length) { phase('work'); sheet(''); let lit = 0; if (!(await act(620 + 260 * Math.min(5, s.uses.length), p => { clock(s.start + (s.leave - s.start) * p, p === 1); over.firstChild.style.setProperty('--p', p); const n = Math.ceil(p * s.uses.length); if (n !== lit) light(lit = n); }, me))) return; }
    t.done = true; phase('out'); light(); clock(s.leave); over.firstChild.style.setProperty('--p', 0); sheet('');
    // time to read, then on to the next one; the button fills up meanwhile
    if (calm() || k === t.list.length - 1) return; const b = $('[data-f=next]', card), rest = Math.max(700, 700 + words() * 170 - (performance.now() - born)); if (await act(rest, p => { if (b) b.style.setProperty('--p', p); }, me)) go(k + 1);
  }

  // ---- the card ----
  const EMPTY = { wait: 0, ways: [], turns: 1 }; // the card shows these in its own way
  function draw() {
    const { list, i } = T, s = list[i], n = list.length, end = i === n - 1, two = app.pair() && S.view !== 'before', u = unit(), alone = s.who === s.name, wasIt = s.was, M = app.M, at = !s.opens && !S.opened.has(s.id) && app.locate(s.id), inside = at && at.lv.inside[at.n.id] && at.lv.inside[at.n.id].g.nodes, inner = inside ? inside.filter(n => n.kind === 'step').length : 0;
    const by = [s.runtime && tr`runs on ${bdi(s.runtime)}`, s.model && tr`thinks with ${bdi(s.model)}`].filter(Boolean).join(', '), was = !wasIt ? '' : [wasIt.other && tr`by ${iso(wasIt.who)}`, wasIt.longer && [wasIt.ct && say(wasIt.ct), wasIt.wait && (wasIt.ct ? tr`after waiting ${say(wasIt.wait)}` : tr`waiting ${say(wasIt.wait)}`)].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    const took = [s.wait && `<li class="lies">${icon('time')}${tr`waits ${s.waitText ? bdi(Story.until(s.waitText)) : say(s.each.wait)}`}${s.waitText ? ` <small>${tr`about ${say(s.each.wait)}`}</small>` : s.estWait ? ` <small>${tr`est.`}</small>` : ''}</li>`, s.ct && `<li class="does">${tr`${say(s.each.ct)} of work`}${s.est ? ` <small>${tr`est.`}</small>` : ''}</li>`, Story.lacks(way(), s) && `<li class="none">${tr`no time yet`}</li>`, (s.ct || s.wait) && !s.back.length && s.turns > 1.07 && `<li>${tr`${Math.round(s.turns * 10) / 10} rounds on average`}</li>`].filter(Boolean).join('');
    const sub = s.kind === 'trigger' ? [s.role, M.B.g.volume].filter(Boolean).map(t => esc(cap(t))).join('. ') || tr`This is where one ${bdi(u)} begins` : s.kind === 'gate' ? (s.ways.length + s.back.length > 2 ? tr`The work goes one of ${s.ways.length + s.back.length} ways` : tr`The work goes one way or the other`) : s.kind === 'end' ? '' : [alone ? esc(app.form.KIND[s.by] || '') : `<b>${bdi(s.who)}</b>`, by].filter(Boolean).join(', ');
    const more = Story.tell({ ...s, ...EMPTY, waitText: s.wait ? '' : s.waitText, meets: s.meets.length > 1 ? s.meets : [] }, u), ways = s.kind === 'gate' && s.ways.length > 1 ? s.ways : [], parts = Story.shares(ways.map(w => w.p)), turnsInto = !['gate', 'end', 'trigger'].includes(s.kind) && s.gives && s.gives !== s.work;
    // a word at the start on which of the ways this is
    // (several ways can lead to the same end, and the map counts them together there)
    const alike = !i && way().end ? app.side().R.paths.filter(w => w.end && w.end.id === way().end.id).reduce((t, w) => (t == null || w.share == null ? null : t + w.share), 0) : null;
    const sort = alike != null && alike < .995 ? tr`This one ends with ${iso(way().end.name)}, as ${Story.often(alike)} do` : '';
    const others = end && s.kind === 'end' ? Story.elsewhere(app.side().R, s.id.split('/').pop()) : [], rest = Story.shares(others.map(e => e.share)), h = M.h, faster = end && two && h.A.now && h.B.now && h.A.now !== h.B.now && way() === app.side().R.main;
    card.innerHTML = `<div class="at">${dashes(n, i)}<span class="sr">${tr`Stop ${i + 1} of ${n}.`}</span><b class="clk" title="${tr`Since the start`}"></b><button type="button" class="ib" data-f="stop" aria-label="${tr`Close`}" title="${tr`Close`}">${icon('close')}</button></div>
      <div class="said"${T.first ? '' : ' aria-live="polite"'}><div class="who"><span class="face">${app.form.portrait(s.id)}${app.form.bead(s)}</span><div>${s.aside ? `<em>${tr`Meanwhile`}</em>` : ''}<h2 dir="auto">${s.mark ? mark(s.mark) : ''}<span>${esc(s.name)}</span></h2>${sub ? `<p>${sub}</p>` : ''}${was ? `<p class="was">${tr`Before: ${tied(was)}`}</p>` : ''}</div></div>
        ${end && s.leave ? `<p class="huge${faster ? long([h.A.now, h.B.now], 14) : ''}">${faster ? `<s>${esc(h.A.now)}</s>${icon('arrow')}<span>${esc(h.B.now)}</span>` : `<span>${Story.least(way())}</span>`}</p><p class="${faster && h.B.first ? 'fx' : 'muted'}">${faster && h.B.first ? tied(h.B.first) : way().total - way().wait > .01 && way().wait ? tr`from start to end, ${say(way().total - way().wait)} of it work` : tr`from start to end`}</p>` : took ? `<ul class="took">${took}</ul>` : ''}
        ${end && s.leave && Story.gaps(way()) ? `<p class="more">${esc(Story.gaps(way()))}</p>` : ''}
        ${sort ? `<p class="more">${esc(sort)}</p>` : ''}
        ${turnsInto ? `<p class="into"><span dir="auto">${esc(s.work)}</span>${icon('arrow')}<b dir="auto">${esc(s.gives)}</b></p>` : ''}
        ${more.length ? `<ul class="more">${more.map(l => `<li>${tied(l)}</li>`).join('')}</ul>` : ''}
        ${at && at.n.kind === 'step' ? app.how.short(s.id, T.all === s.id) : ''}
        ${inside && inside.length ? `<button type="button" class="chip dive" data-f="dive">${icon('inside')}<span>${inner > 1 ? tr`Follow it through the ${inner} steps inside` : tr`Follow it inside`}</span></button>` : ''}
        ${ways.length ? `<ul class="fork">${ways.map((w, k) => `<li><button type="button" data-w="${k}"${w.taken ? ' class="on" aria-current="true"' : ''}${s.depth ? ' disabled' : ''}><b>${esc(parts[k] || '?')}</b><span dir="auto">${esc(w.words || w.name)}</span>${w.words ? `<small dir="auto">${esc(w.name)}</small>` : ''}</button></li>`).join('')}</ul>` : ''}
        ${others.length ? `<ul class="fork ends">${others.slice(0, 5).map(({ way: w }, k) => `<li><button type="button" data-end="${esc(taken(w).join(' '))}"><b>${esc(rest[k] || '?')}</b><span dir="auto">${esc(w.end.name)}</span>${w.total ? `<small>${Story.least(w)}</small>` : ''}</button></li>`).join('')}</ul>` : ''}</div>
      <div class="go2">${i ? `<button type="button" class="btn sq" data-f="back" aria-label="${tr`Back`}" title="${tr`Back`}">${icon('back')}</button>` : ''}${end ? `${two && M.beats.length ? `<button type="button" class="btn main" data-f="changes">${tr`What changed`}</button>` : ''}<button type="button" class="btn${two && M.beats.length ? '' : ' main'}" data-f="stop">${tr`Done`}</button>` : `${calm() ? '' : `<button type="button" class="btn sq" data-f="pause"></button>`}<button type="button" class="btn main" data-f="next">${tr`Next`}${icon('go')}</button>`}</div>`;
    hold(T.paused); clock(T.at || 0); app.inset(); fade($('.said', card));
  }
  // stands still, or goes on
  function hold(v = true) { if (!T) return; T.paused = v; const b = $('[data-f=pause]', card), t = v ? tr`Go on` : tr`Pause`; if (b) { b.innerHTML = icon(v ? 'play' : 'pause'); b.setAttribute('aria-label', t); b.title = t; } }

  // ---- setting off and ending ----
  async function start({ first = false, id } = {}) {
    if (T) stop({ quiet: true }); if (app.run.on) app.run.stop(); if (app.tour.on) app.tour.stop({ quiet: true }); if (S.sel) app.select(null, { quiet: true }); S.beat = null; if (S.view === 'changes') await app.setView('after', { ms: 500 }); if (!wide()) app.sheet('low'); else if (S.tab !== 'flow') app.show('flow');
    const list = plan(); if (!list.length) return; T = { list, i: -1, first, paused: false, pos: null, at: 0, half: 0, done: false }; card.hidden = false; $('#app').classList.add('going'); stage.quiet(true);
    go(Math.max(0, id ? list.findIndex(s => s.id === id) : 0), { jump: true });
  }
  function stop({ quiet } = {}) {
    if (!T) return; T = null; run++; over.innerHTML = ''; card.hidden = true; card.innerHTML = ''; $('#app').classList.remove('going'); stage.quiet(false); app.marks(); app.flow.now(null); app.inset(); if (quiet) return; stage.fit(650, true); if (wide()) $('#explain').focus({ preventScroll: true });
  }
  // the same stop after something changed around it: the version on screen, the way it takes, a map that was opened
  function again(step = 0) {
    if (!T) return; const id = T.list[Math.max(0, T.i)].id, i = T.i, list = plan(); if (!list.length) return stop({ quiet: true }); T.list = list; const at = list.findIndex(s => s.id === id), k = at < 0 ? Math.min(i, list.length - 1) : at; T.i = k; go(Math.min(k + step, list.length - 1), { jump: !step });
  }
  const jump = id => { const k = T ? T.list.findIndex(s => s.id === id) : -1; if (k >= 0) go(k, { jump: true }); };
  // from a decision on along another way
  function choose(key) { const w = Story.turn(app.side().R, way(), key); if (!w) return; turns = taken(w); app.flow.show(); if (T) { T.paused = false; again(1); } else start(); }
  function take(w) { turns = taken(w); app.flow.show(); start(); }
  async function dive(id) { const t = T; hold(true); S.opened.add(id); app.head(); await app.draw({ anchor: id, show: [id], near: .5 }); if (T !== t) return; hold(false); again(1); }
  // a press on the map while it is on the way: a stop to go to, a way to take, or a rest
  function tap(hit) {
    if (!T) return; const s = T.list[T.i]; if (!hit || hit.type === 'none' || hit.type === 'frame') return hold(!T.paused); if (hit.type === 'close') return app.toggle(hit.id, false);
    if (hit.type === 'open') { const k = T.list.findIndex(q => q.id === hit.id); if (k < 0) return app.toggle(hit.id, true); T.i = k; return dive(hit.id); }
    if (hit.type === 'link') { const k = s.lines.ways.indexOf(hit.key); if (k >= 0 && !s.depth) return choose(s.ways[k].key); return; }
    const k = T.list.findIndex(q => q.id === hit.id || q.uses.some(u => u.to === hit.id)); if (k >= 0) go(k, { jump: true }); else { const w = s.ways.find(w => w.to === hit.id); if (w && !s.depth) choose(w.key); }
  }
  const DO = { stop: () => stop(), next: () => { hold(false); go(T.i + 1); }, back: () => go(T.i - 1, { jump: true }), pause: () => hold(!T.paused), dive: () => dive(T.list[T.i].id), all: () => { hold(true); T.all = T.list[T.i].id; draw(); }, changes: () => { stop({ quiet: true }); app.tour.start(); } };
  card.addEventListener('click', e => { if (!T) return; if (e.target.closest('a')) return hold(true); const f = pressed(e, 'f'), w = pressed(e, 'w'), end = pressed(e, 'end'); if (f) DO[f](); else if (w != null) choose(T.list[T.i].ways[w].key); else if (end) { const p = app.side().R.paths.find(p => taken(p).join(' ') === end); if (p) take(p); } });
  addEventListener('keydown', e => { if (!T || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || $('dialog[open]')) return; const f = { [leftward() ? 'ArrowLeft' : 'ArrowRight']: 'next', [leftward() ? 'ArrowRight' : 'ArrowLeft']: 'back', Escape: 'stop', ' ': e.target.tagName === 'BUTTON' ? '' : 'pause' }[e.key]; if (!f) return; e.preventDefault(); e.stopPropagation(); DO[f](); }, true);
  let x0 = null; card.addEventListener('pointerdown', e => { x0 = e.pointerType === 'mouse' ? null : [e.clientX, e.clientY]; }); card.addEventListener('pointerup', e => { if (!x0 || !T) return; const dx = e.clientX - x0[0], dy = e.clientY - x0[1]; x0 = null; if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(dy)) DO[dx * ahead() < 0 ? 'next' : 'back'](); });

  // what the button on the map says
  function offer() { if (S.view === 'changes' && app.pair()) return tr`What changes`; const t = tr`Follow one ${iso(unit())}`; return t.length < 24 ? t : tr`Follow it`; }
  return { start, stop, hold, tap, jump, place, again, choose, take, way, stops, offer, clear() { turns = []; }, get on() { return !!T; }, get resting() { return !!T && T.paused; }, get i() { return T ? T.i : -1; }, get list() { return T && T.list; } };
}
