// A run on the map. Two versions run on one clock: it speeds through long waits, slows down when something happens, and is
// honest at every moment.
function createRun(app) {
  const { S, stage, N, Story } = app, say = Story.time, DOC = '<svg viewBox="0 0 24 24"><path d="M14 4H7v16h10V7zM14 4v3h3M10 12h4M10 15.5h4"/></svg>', box = $('#player'), over = $('#over');
  let now = null; const stop = () => { if (now) now.stop(); };

  // way: which of the ways of the version on screen; null lets both versions race along their main ways
  async function start(way = null) {
    stop(); const M = app.M, both = way == null && app.pair() && M.A.R.main.total && M.B.R.main.total, side = app.side(), [wa, , wb] = app.words(), unit = M.B.g.unit || 'run';
    app.select(null, { quiet: true }); if (!wide()) app.sheet('low'); if (both && S.view !== 'changes') await app.setView('changes', { ms: 500 });
    const nameOf = (lv, id) => (app.locate(id, lv) || { n: {} }).n.name;
    // the run as pieces of time: a move along a line (with the waiting at its end) or work at a step
    const plan = (lv, name, c, t) => {
      const seg = [];
      for (const s of N.trace(lv, way == null ? lv.R.main : lv.R.paths[way], S.opened)) {
        const own = s.from && s.who === nameOf(lv, s.from), work = { ms: s.ct, say: `${iso(s.who)}, ${say(s.ct)}` };
        if (s.ct && own) seg.push({ at: s.from, ...work }); if (s.key || s.node) seg.push({ key: s.key, to: s.node, from: s.from, ms: s.wait, say: s.wait ? `waits ${say(s.wait)}` : '' }); if (s.ct && !own) seg.push({ at: s.node, ...work });
      }
      const last = seg[seg.length - 1] || {}; return { name, c, ink: t, seg, end: last.to || last.at, i: 0, f: 0, t: 0, total: seg.reduce((a, s) => a + s.ms, 0), pos: null };
    };
    const runs = both ? [plan(M.A, wa, 'var(--mute)', 'var(--panel)'), plan(M.B, wb, 'var(--accent)', 'var(--on)')] : [plan(side, cap(unit), 'var(--accent)', 'var(--on)')], longest = Math.max(1, ...runs.map(r => r.total)); if (!runs.some(r => r.seg.length)) return;
    $('#app').classList.add('busy'); stage.quiet(true);
    box.innerHTML = `<div class="race">${runs.map(r => `<div style="--c:${r.c}"><em>${bdi(r.name)}</em><s><i></i></s><b>${say(0)}</b></div>`).join('')}</div><button type="button" class="ib" data-p="pause" aria-label="Pause" title="Pause">${icon('pause')}</button><button type="button" class="ib" data-p="stop" aria-label="Close" title="Close">${icon('close')}</button>`; box.hidden = false;
    over.innerHTML = runs.map((r, i) => `<div class="token${both && !i ? ' low' : ''}" style="--c:${r.c};--t:${r.ink};opacity:0"><i>${DOC}</i><span></span></div>`).join('');
    const tok = $$('.token', over), row = $$('.race>div', box), dial = row.map(e => [$('b', e), $('s i', e)]); let raf = 0, live = true, paused = false, T0 = 0, last = 0, beat = null, done = false;
    const along = (key, f) => { const p = key && stage.path(key); if (!p) return null; const q = p.getPointAtLength(p.getTotalLength() * f); return [q.x, q.y]; }, spot = id => { const p = id && stage.spot(id); return p && [p[0], p[1] - 34]; }, ease = t => (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    const put = r => {
      const s = r.seg[Math.min(r.i, r.seg.length - 1)], over = r.i >= r.seg.length, f = over ? 1 : r.f; if (!s) return;
      if (s.at) r.pos = spot(s.at) || r.pos; else { const a = spot(s.from) || r.pos, b = spot(s.to), g = ease(Math.min(1, s.ms ? f / .45 : f)); r.pos = along(s.key, g) || (a && b && [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g]) || b || r.pos; }
      r.say = over ? '' : s.say; r.wait = !over && !!s.ms && !s.at;
    };
    const place = () => { const W = stage.view().w; runs.forEach((r, i) => {
      if (!r.pos) return; const e = tok[i], l = $('span', e), x = r.pos[0] * stage.cam.k + stage.cam.x + (both ? (i ? 9 : -9) : 0), y = r.pos[1] * stage.cam.k + stage.cam.y; e.style.opacity = 1; e.style.transform = `translate(${x}px,${y}px)`;
      if (l.textContent !== r.say) { l.textContent = r.say || ''; r.half = l.offsetWidth / 2 + 6; } e.classList.toggle('wait', r.wait); if (r.half) l.style.setProperty('--nudge', Math.round(x < r.half ? r.half - x : x > W - r.half ? W - r.half - x : 0) + 'px');
    }); };
    const show = () => runs.forEach((r, i) => { const v = Math.min(r.total, r.t), t = say(v >= 5 || v === r.total ? v : Math.floor(v)); if (dial[i][0].textContent !== t) dial[i][0].textContent = t; dial[i][1].style.transform = `scaleX(${v / longest})`; });
    // one beat: moves that take no process time happen at once; otherwise the clock runs to the next event
    const next = () => {
      const on = runs.filter(r => r.i < r.seg.length); if (!on.length) return null; const still = on.filter(r => !r.seg[r.i].ms); if (still.length) return { dur: 520, who: still.map(r => [r, 0]), dt: 0 };
      const dt = Math.min(...on.map(r => r.seg[r.i].ms * (1 - r.f))); return { dur: Math.min(1900, 420 + 330 * Math.log10(1 + dt / 2)), who: on.map(r => [r, r.f]), dt };
    };
    const frame = t => {
      if (!live) return; raf = requestAnimationFrame(frame); const d = Math.min(60, t - (last || t)); last = t; if (paused) return;
      if (!beat) { beat = next(); if (!beat) return finish(); beat.p = 0; beat.t0 = T0; }
      beat.p = Math.min(1, beat.p + d / beat.dur);
      for (const [r, f0] of beat.who) { r.f = beat.dt ? Math.min(1, f0 + beat.dt / r.seg[r.i].ms * beat.p) : beat.p; put(r); if (beat.dt) r.t = beat.t0 + beat.dt * beat.p; }
      if (beat.p >= 1) { T0 = beat.t0 + beat.dt; for (const [r] of beat.who) if (r.f > .9999) { r.i++; r.f = 0; } beat = null; }
      show(); place(); const lead = runs.filter(r => r.i < r.seg.length && r.pos).pop(); if (lead && !stage.allIn) stage.follow(lead.pos[0], lead.pos[1], .06);
    };
    const finish = () => {
      cancelAnimationFrame(raf); live = false; done = true; runs.forEach(r => { r.t = r.total; r.i = r.seg.length; put(r); }); show(); place(); const d = both && runs[0].total - runs[1].total, gain = both && M.h.B.gain;
      box.insertAdjacentHTML('beforeend', `<p class="won" role="status">${both ? (Math.abs(d) < .5 ? 'Both take the same time' : `${esc(runs[1].name)} is ${say(Math.abs(d))} ${d > 0 ? 'faster' : 'slower'}`) : `${say(runs[0].total) || 'Done'}, start to finish`}${gain ? `<span>${esc(gain)}</span>` : ''}</p>`);
      const p = $('[data-p=pause]', box); p.innerHTML = icon('play'); p.setAttribute('aria-label', 'Play again'); p.title = 'Play again'; app.inset(); stage.reveal([...new Set(runs.map(r => r.end).filter(Boolean))]);
    };
    const home = stage.still; now = { place, stop() { live = false; cancelAnimationFrame(raf); over.innerHTML = ''; box.hidden = true; $('#app').classList.remove('busy'); now = null; stage.quiet(false); app.inset(); if (home) stage.fit(500, true); } };
    box.onclick = e => { const p = pressed(e, 'p'), b = $('[data-p=pause]', box); if (p === 'stop') return stop(); if (p !== 'pause') return; if (done) return start(way); paused = !paused; b.innerHTML = icon(paused ? 'play' : 'pause'); b.setAttribute('aria-label', paused ? 'Go on' : 'Pause'); b.title = paused ? 'Go on' : 'Pause'; };
    app.inset(); const me = now, first = runs[runs.length - 1].seg[0]; if (stage.allIn || stage.still) await stage.fit(calm() ? 0 : 420, true); if (first && !stage.allIn) await stage.reveal([first.from || first.at || first.to].filter(Boolean), { near: .6 });
    if (now !== me) return; if (calm()) return finish(); raf = requestAnimationFrame(frame);
  }
  return { start, stop, place: () => now && now.place(), get on() { return !!now; } };
}
