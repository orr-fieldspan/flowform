// The race: one piece of work goes through both versions at once, on one clock. The clock speeds through long waits, slows down
// when something happens, and is honest at every moment. Work that goes on in several places at the same time is several sheets.
function createRun(app) {
  const { S, stage, Story } = app, say = Story.time, box = $('#player'), over = $('#over'), DOC = '<svg viewBox="0 0 24 24"><path d="M14 4H7v16h10V7zM14 4v3h3M10 12h4M10 15.5h4"/></svg>';
  let now = null; const stop = () => { if (now) now.stop(); };

  // The way of one version as places where the work stays and moves between them. A conductor never has it, so it is no such place. A move sets off when its sender is done, or, when
  // some runs do something else in between, as late as it arrives.
  function plan(lv, name, c, ink) {
    const to = app.moved(), all = Story.journey(lv, lv.R.main, { opened: S.opened }).filter(s => !s.leads || s.opens).map(s => (s.opens ? { ...s, start: s.arrive, leave: s.arrive } : s)), moves = [];
    // whoever leaves a step with an open map leaves from the last place in it
    const from = (id, i) => { let k = i - 1; while (k >= 0 && all[k].id !== id) k--; if (k >= 0 && all[k].opens) while (k + 1 < i && all[k + 1].id.startsWith(id + '/')) k++; return Math.max(k, 0); };
    all.forEach((s, i) => { if (!i) return; if (!s.meets.length) return moves.push({ key: null, a: i - 1, b: i, at: s.arrive }); for (const m of s.meets) { const a = from(m.from, i); moves.push({ key: to[m.key] || m.key, a, b: i, at: s.meets.length > 1 ? Math.min(all[a].leave, s.arrive) : s.arrive }); } });
    return { name, c, ink, all, moves, total: lv.R.main.total, gaps: Story.gaps(lv.R.main), end: all[all.length - 1] };
  }
  async function start() {
    stop(); const M = app.M; if (!app.pair() || !M.A.R.main.total || !M.B.R.main.total) return; const [wa, , wb] = app.words();
    app.select(null, { quiet: true }); if (!wide()) app.sheet('low'); if (S.view !== 'changes') await app.setView('changes', { ms: 500 });
    const runs = [plan(M.A, wa, 'var(--mute)', 'var(--panel)'), plan(M.B, wb, 'var(--accent)', 'var(--on)')], longest = Math.max(...runs.map(r => r.total)), EPS = longest * 1e-9 + 1e-9;
    $('#app').classList.add('busy'); stage.quiet(true);
    box.innerHTML = `<div class="race">${runs.map(r => `<div style="--c:${r.c}"><em>${bdi(r.name)}</em><s><i></i></s><b>${say(0)}</b></div>`).join('')}</div><button type="button" class="ib" data-p="pause" aria-label="${tr`Pause`}" title="${tr`Pause`}">${icon('pause')}</button><button type="button" class="ib" data-p="stop" aria-label="${tr`Close`}" title="${tr`Close`}">${icon('close')}</button>`; box.hidden = false;
    const token = (r, i) => `<div class="token${i ? '' : ' low'}" style="--c:${r.c};--t:${r.ink};visibility:hidden"><i>${DOC}</i><span></span></div>`; over.innerHTML = runs.map((r, i) => [...r.all, ...r.moves].map(() => token(r, i)).join('')).join('');
    { let n = 0; const T = [...over.children]; for (const r of runs) { r.all = r.all.map(s => ({ ...s, el: T[n++], in: 0, need: 0, gone: false })); r.moves = r.moves.map(m => ({ ...m, el: T[n++], f: -1 })); r.moves.forEach(m => r.all[m.b].need++); } }
    const row = $$('.race>div', box), dial = row.map(e => [$('b', e), $('s i', e)]), ease = t => (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2); let raf = 0, live = true, paused = false, clock = 0, last = 0, beat = null, done = false, whole = true, close = 1; // whole: all of the map is in sight, so the camera rests
    // where the work of a place lies: beside the step while it waits, next to whoever works on it, and under an open map nowhere
    const home = (s, how = 'work') => (s.opens ? null : stage.hand(s.id, how, s.kind === 'gate')) || s.pos || stage.spot(s.id);
    const along = (m, r, f) => { const p = m.key && stage.path(m.key), a = home(r.all[m.a]), b = home(r.all[m.b]); if (p) return p.at(p.length * f); return a && b ? [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] : b || a; };
    const put = (e, i, pos, label, wait) => {
      if (!pos) { if (e.style.visibility !== 'hidden') e.style.visibility = 'hidden'; return; } const W = stage.view().w, l = $('span', e), x = pos[0] * stage.cam.k + stage.cam.x + (i ? 9 : -9), y = pos[1] * stage.cam.k + stage.cam.y;
      e.style.visibility = ''; e.style.transform = `translate(${x}px,${y}px)`; if (l.textContent !== label) { l.textContent = label; e.half = l.offsetWidth / 2 + 6; } e.classList.toggle('wait', !!wait); const h = e.half || 0; l.style.setProperty('--nudge', Math.round(x < h ? h - x : x > W - h ? W - h - x : 0) + 'px');
    };
    const place = () => runs.forEach((r, i) => {
      r.at = null;
      for (const s of r.all) { const here = !s.gone && s.in >= s.need && (s.need || s === r.all[0]), rest = here && clock < s.start - EPS && s.wait; s.pos = here ? home(s, rest ? 'rest' : 'work') : s.pos; put(s.el, i, here ? s.pos : null, !here || s.pass || done ? '' : rest ? tr`waits ${say(s.wait)}` : s.ct && clock < s.leave - EPS ? `${iso(s.who)}, ${say(s.ct)}` : '', rest); if (here) r.at = s.pos; }
      // on its way, or there already and waiting for the others
      for (const m of r.moves) { const on = m.f >= 0 && (m.f < 1 || r.all[m.b].in < r.all[m.b].need), p = on ? (m.f < 1 ? along(m, r, ease(m.f)) : home(r.all[m.b])) : null; put(m.el, i, p, on && m.f >= 1 ? tr`waits for the rest` : '', on && m.f >= 1); if (p && m.f < 1) r.at = p; }
    });
    const show = () => runs.forEach((r, i) => { const v = Math.min(r.total, clock), t = say(v >= 5 || v === r.total ? v : Math.floor(v)) + (r.gaps && v === r.total ? '+' : ''); if (dial[i][0].textContent !== t) dial[i][0].textContent = t; dial[i][1].style.transform = `scaleX(${v / longest})`; });
    // How long the clock takes for a while of the process, in ms. A race with a lot in it goes faster, so that nobody waits longer than 16 s for its end
    const span = dt => Math.min(1900, 420 + 330 * Math.log10(1 + dt / 2)), MOVE = 520, moments = l => [...new Set(l)].sort((a, b) => a - b), sets = moments(runs.flatMap(r => r.moves.map(m => m.at))), pace = Math.min(1, 16000 / moments(runs.flatMap(r => r.all.flatMap(s => [s.start, s.leave])).concat(0, sets)).reduce((s, t, i, all) => s + (i ? span(t - all[i - 1]) : 0), sets.length * MOVE));
    // moves take no time of the process, so all that are due go together; otherwise the clock runs to the next thing that happens
    const next = () => {
      const due = runs.flatMap(r => r.moves.filter(m => m.f < 0 && m.at <= clock + EPS && r.all[m.a].in >= r.all[m.a].need && r.all[m.a].leave <= Math.max(clock, m.at) + EPS).map(m => [r, m])); if (due.length) { for (const [r, m] of due) { m.f = 0; r.all[m.a].gone = true; } return { dur: MOVE * pace, due, dt: 0 }; }
      const to = Math.min(...runs.flatMap(r => [...r.all.flatMap(s => (s.in >= s.need && !s.gone ? [s.start, s.leave] : [])), ...r.moves.filter(m => m.f < 0).map(m => m.at)]).filter(t => t > clock + EPS)); return to < 1 / 0 ? { dur: span(to - clock) * pace, due: [], dt: to - clock } : null;
    };
    const frame = t => {
      if (!live) return; raf = requestAnimationFrame(frame); const d = Math.min(60, t - (last || t)); last = t; if (paused) return;
      if (!beat) { beat = next(); if (!beat) return finish(); beat.p = 0; beat.t0 = clock; }
      beat.p = Math.min(1, beat.p + d / beat.dur); for (const [, m] of beat.due) m.f = beat.p; clock = beat.t0 + beat.dt * beat.p;
      if (beat.p >= 1) { for (const [r, m] of beat.due) r.all[m.b].in++; beat = null; }
      show(); place(); if (!whole) stage.chase((clock < runs[1].total - EPS ? [runs[1], runs[0]] : runs).flatMap(r => (r.at ? [r.at] : [])), close);
    };
    const finish = () => {
      cancelAnimationFrame(raf); live = false; done = true; clock = longest; for (const r of runs) { r.moves.forEach(m => { m.f = 1; }); r.all.forEach(s => { s.gone = s !== r.all[r.all.length - 1]; s.in = s.need; }); } show(); place();
      const d = runs[0].total - runs[1].total, gain = M.h.B.first; box.insertAdjacentHTML('beforeend', `<p class="won" role="status">${Story.even(runs[0].total, runs[1].total) ? (say(runs[0].total) === say(runs[1].total) ? tr`Both take the same time` : tr`Both take about the same time`) : d > 0 ? tr`${esc(runs[1].name)} is ${say(Math.abs(d))} faster` : tr`${esc(runs[1].name)} is ${say(Math.abs(d))} slower`}${runs[0].gaps === runs[1].gaps ? '' : `, ${tr`as far as the map has the times`}`}${gain ? `<span>${tied(gain)}</span>` : ''}</p>`);
      const p = $('[data-p=pause]', box); p.innerHTML = icon('play'); p.setAttribute('aria-label', tr`Play again`); p.title = tr`Play again`; app.inset(); stage.reveal([...new Set(runs.map(r => r.end.id))]);
    };
    const still = stage.still; now = { place, stop() { live = false; cancelAnimationFrame(raf); over.innerHTML = ''; box.hidden = true; $('#app').classList.remove('busy'); now = null; stage.quiet(false); app.inset(); if (still) stage.fit(500, true); } };
    box.onclick = e => { const p = pressed(e, 'p'), b = $('[data-p=pause]', box); if (p === 'stop') return stop(); if (p !== 'pause') return; if (done) return start(); paused = !paused; b.innerHTML = icon(paused ? 'play' : 'pause'); b.setAttribute('aria-label', paused ? tr`Go on` : tr`Pause`); b.title = paused ? tr`Go on` : tr`Pause`; };
    app.inset(); const me = now, first = runs[1].all[0]; if (stage.allIn || stage.still) await stage.fit(calm() ? 0 : 420, true); if (first && !stage.allIn) await stage.reveal([first.id], { near: .6 });
    if (now !== me) return; whole = stage.allIn; close = Math.min(stage.cam.k, 1); if (calm()) return finish(); raf = requestAnimationFrame(frame);
  }
  return { start, stop, place: () => now && now.place(), get on() { return !!now; } };
}
