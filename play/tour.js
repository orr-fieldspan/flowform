// "Explain the changes": the change told as a few cards, one for everybody whose work changes, with the map following along.
function createTour(app) {
  const { S, stage, Story } = app, card = $('#tour'), say = Story.time; let beats = null, i = 0, home = null;

  function script() {
    const M = app.M, h = M.h, [wa, , wb] = app.words(), unit = M.B.g.unit || 'run', many = Story.many(unit);
    if (!app.pair() || !M.beats.length) return [];
    const A = M.A, vol = M.B.g.volume || A.g.volume, open = A.R.main.items.filter(x => !x.meanwhile).reduce((a, b) => (b.ct + b.wait > a.ct + a.wait ? b : a), { ct: 0, wait: 0 });
    // the one thing to remember stands out, what it rests on comes small below it
    const long = open.ct + open.wait && `The biggest part: ${iso(open.name)}, ${say(open.ct + open.wait)}`, month = h.B.month && `${h.B.month.before} → ${h.B.month.after} of work a month, at ${Math.round(h.B.month.n).toLocaleString('en')} ${iso(many)}`, same = h.A.now === h.B.now, much = (Story.dropped(A).share || 0) >= .05;
    return [
      { view: 'before', title: h.A.now ? `${wa}, one ${iso(unit)} takes ${h.A.now}` : `This is ${wa.toLowerCase()}`, fx: much ? h.A.lost : long, lines: [much ? long : h.A.lost], small: [h.A.about && cap(h.A.about), h.A.gaps, vol && cap(vol)] },
      ...M.beats.map(b => ({ ...b, view: 'changes', title: b.name, fx: b.effect })),
      { view: 'after', last: true, title: h.A.now && h.B.now && !same ? '' : `This is ${wb.toLowerCase() === 'now' ? 'the map now' : `the ${wb.toLowerCase()} way`}`, huge: h.A.now && h.B.now && !same ? [h.A.now, h.B.now] : null, fx: h.B.first, lines: [h.B.first === h.B.kept ? h.B.gain : h.B.kept], small: [month, h.B.odd && `${wa} has no time yet for ${h.B.odd}`, h.B.about && `${cap(iso(unit))}: ${h.B.about}`.replace(/^[^:]*: (for|per) /, (_, w) => cap(w) + ' '), h.B.gaps, h.B.guessed && 'Some of these numbers are guesses, still to be confirmed.'] },
    ];
  }
  function draw() {
    // what somebody can use and goes through is a list with marks, and everything else a sentence
    const b = beats[i], way = b.key ? app.how.news(b.key) : '', told = way ? app.how.told(b.key, true) : [], n = beats.length, end = i === n - 1, race = b.last && app.M.A.R.main.total && app.M.B.R.main.total;
    card.innerHTML = `<div class="at">${dashes(n, i)}<span class="sr">${i + 1} of ${n}</span><button type="button" class="ib" data-t="stop" aria-label="Close" title="Close">${icon('close')}</button></div>
      <div class="said" tabindex="-1">${b.inside && b.inside.length ? `<p class="inn">Inside ${bdi(b.inside.join(', '))}</p>` : ''}${b.huge ? `<p class="huge${b.huge.join('').length > 14 ? ' long' : ''}"><s>${esc(b.huge[0])}</s>${icon('arrow')}<span>${esc(b.huge[1])}</span></p>` : ''}${b.title ? `<h2 dir="auto">${b.mark ? mark(b.mark) : ''}<span>${esc(b.title)}</span></h2>` : ''}${b.fx ? `<p class="fx" dir="auto">${tied(b.fx)}</p>` : ''}${way}<ul>${(b.lines || []).filter(l => l && !told.includes(l)).map(l => `<li dir="auto">${tied(l)}</li>`).join('')}${(b.small || []).filter(Boolean).map(l => `<li class="muted small" dir="auto">${tied(l)}</li>`).join('')}</ul></div>
      <div class="go2">${i ? `<button type="button" class="btn" data-t="back" aria-label="Back" title="Back">${icon('back')}</button>` : ''}${end ? `${race ? `<button type="button" class="btn" data-t="race">${icon('play')}Race them</button>` : ''}<button type="button" class="btn main" data-t="stop">Done</button>` : `<button type="button" class="btn main" data-t="next">${i ? 'Next' : beats[1] && beats[1].mark ? 'What changes' : 'Next'}${icon('go')}</button>`}</div>`;
  }
  async function go(k) {
    if (!beats || k < 0 || k >= beats.length) return; i = k; const b = beats[k]; draw(); app.inset(); fade($('.said', card)); $('.said', card).focus({ preventScroll: true });
    if (b.view === 'changes') return app.spotlight(b, { tour: true });
    S.beat = null; stage.mark({}); stage.fit(900, true); app.setView(b.view, { tour: true, ms: 900 });
  }
  function start() {
    if (beats) return stop(); if (app.run.on) app.run.stop(); app.trip.stop({ quiet: true }); app.select(null, { quiet: true }); if (S.sheet !== 'low' && !wide()) app.sheet('low');
    const list = script(); if (!list.length) return; home = { view: S.view, opened: [...S.opened], at: S.at }; beats = list; card.hidden = false; $('#app').classList.add('touring'); go(0);
  }
  function stop({ quiet } = {}) {
    if (!beats) return; const back = home, last = beats[i].last; beats = null; card.hidden = true; card.innerHTML = ''; $('#app').classList.remove('touring'); S.beat = null; if (quiet) return app.inset();
    // everything as it was before the walk, but after the last card the later version stays
    S.opened = new Set(back.opened); S.at = back.at; app.marks(); app.inset(); stage.still = true; app.setView(last ? 'after' : back.view, { redraw: true }); if (wide()) $('#explain').focus({ preventScroll: true });
  }
  card.addEventListener('click', e => { const t = pressed(e, 't'); if (t === 'next') go(i + 1); else if (t === 'back') go(i - 1); else if (t === 'stop') stop(); else if (t === 'race') { stop({ quiet: true }); app.marks(); app.run.start(); } });
  addEventListener('keydown', e => { if (!beats || e.metaKey || e.ctrlKey || e.altKey) return; const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); go(i + k); } else if (e.key === 'Escape') stop(); }, true);
  // a swipe turns the card
  let x0 = null; card.addEventListener('pointerdown', e => { x0 = e.pointerType === 'mouse' ? null : [e.clientX, e.clientY]; }); card.addEventListener('pointerup', e => { if (!x0) return; const dx = e.clientX - x0[0], dy = e.clientY - x0[1]; x0 = null; if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(dy)) go(i + (dx < 0 ? 1 : -1)); });
  return { start, stop, get on() { return !!beats; } };
}
