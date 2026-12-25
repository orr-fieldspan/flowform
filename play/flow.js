// The first tab: how one piece of work gets from start to end. A line runs down the page through everybody who has it. On the line
// stands what the work is by then, and the line is broken where the work only lies and waits.
function createFlow(app) {
  const { S, Story } = app, say = Story.time, el = $('#p-flow'), { ENDS } = app;

  // how long one run takes, in work and in waiting, on one scale for both versions
  function bar(R, name, max) {
    const m = R.main; if (!m.total) return `<div class="barrow"><span>${esc(name)}</span><small>${tr`no times yet`}</small></div>`;
    const part = m.items.filter(x => !x.meanwhile).map(x => (x.wait ? `<i class="w" style="flex:${x.wait}"></i>` : '') + (x.ct ? `<i style="flex:${x.ct};--c:${tone(x.kind)}"></i>` : '')).join('');
    return `<div class="barrow"><span>${esc(name)}</span><b>${Story.least(m)}${R.guessed ? ` <small>${tr`est.`}</small>` : ''}</b><div class="stack" aria-hidden="true"><div style="width:${Math.max(3, m.total / max * 100)}%">${part}</div></div><small>${[m.total - m.wait > .001 && (Story.slack(m) ? tr`at least ${say(m.total - m.wait)} of work` : tr`${say(m.total - m.wait)} of work`), m.wait && (Story.lies(m) ? tr`at least ${say(m.wait)} of waiting` : tr`${say(m.wait)} of waiting`)].filter(Boolean).join(', ')}</small></div>`;
  }
  // one stop: what brought the work, who has it, how long, and what else happens there
  function row(s, i, u, lacks) {
    if (s.pass) return ''; const alone = s.who === s.name, who = s.kind === 'trigger' ? s.role : s.kind === 'gate' ? tr`a decision` : s.kind === 'end' ? '' : alone ? app.form.KIND[s.by] : s.who, was = s.was && [s.was.other && iso(s.was.who), s.was.longer && [s.was.ct && say(s.was.ct), s.was.wait && tr`waited ${say(s.was.wait)}`].filter(Boolean).join(', ')].filter(Boolean).join(', ');
    const more = Story.tell({ ...s, wait: 0, ways: [], uses: [] }, u), uses = s.uses.map(x => `${Story.used(x)}`), into = s.answer || (s.gets && s.gets !== s.last ? s.gets : '');
    return `<li class="${[s.gone && 'gone', s.aside && 'aside', s.depth && 'deep'].filter(Boolean).join(' ')}" data-at="${esc(s.id)}" style="--c:${tone(s.by)}">
      ${s.key || s.wait ? `<div class="leg">${into ? `<span class="${s.answer ? 'ans' : 'is'}" dir="auto">${esc(into)}</span>` : ''}${s.wait ? `<span class="lies">${tr`waits ${say(s.wait)}`}${s.estWait ? est() : ''}</span>` : ''}</div>` : ''}
      <button type="button" data-stop="${esc(s.id)}"><span class="face">${app.form.portrait(s.id, s.gone)}${s.gone ? '' : app.form.bead(s)}</span><span class="nm">${s.aside ? `<small>${tr`Meanwhile`}</small>` : ''}<strong dir="auto">${s.mark ? mark(s.mark) : ''}${esc(s.name)}</strong>${who ? `<small dir="auto">${esc(cap(who))}</small>` : ''}${was ? `<small class="was">${tr`Before: ${esc(was)}`}</small>` : ''}</span><span class="tm">${s.kind === 'end' ? (s.leave ? say(s.leave) : '') : s.ct ? say(s.ct / s.turns) : ''}${s.est && s.ct && s.kind !== 'end' ? `<small>${tr`est.`}</small>` : ''}${lacks ? `<small>${tr`no time yet`}</small>` : ''}</span></button>
      ${s.gone ? '' : `${uses.length || more.length ? `<ul>${[...uses.map(cap), ...more].map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}${s.ways.length > 1 ? `<div class="forks">${s.ways.map((w, k) => `<button type="button" data-turn="${esc(w.key)}"${w.taken ? ' class="on" aria-current="true"' : ''}${s.depth ? ' disabled' : ''}><b>${w.p == null ? '?' : esc(Story.often(w.p))}</b> <span dir="auto">${esc(w.words || w.name)}</span></button>`).join('')}</div>` : ''}`}</li>`;
  }
  function show() {
    const M = app.M, two = app.pair(), [wa, , wb] = app.words(), lv = app.side(), R = lv.R, u = Story.unitOf(M.B.g), at = app.trip.way(lv), h = M.h.B, race = two && M.A.R.main.total && M.B.R.main.total;
    if (!lv.g.nodes.length) { el.innerHTML = `<h3>${tr`Nothing flows yet`}</h3><p class="muted">${tr`Say what starts the work, who does it and where it ends. The way of one piece of work then stands here, step by step.`}</p>`; return; }
    if (!at.items.length) { el.innerHTML = `<h3>${tr`Nothing flows yet`}</h3><p class="muted">${tr`Connect the steps, so the work can move from one to the next.`}</p>`; return; }
    const max = Math.max(two ? M.A.R.main.total : 0, two ? M.B.R.main.total : R.main.total, 1), ways = R.paths, off = at !== R.main, name = w => w.end ? w.end.name : tr`Runs on without an end`, twice = new Set(ways.map(name)).size < ways.length;
    // what the change is good for: work that no longer gets lost, and hours of people's work
    const gain = h.gain ? `<b>${tied(h.gain)}</b>${h.month ? `<span class="muted">${tr`${tied(tr`${h.month.before} → ${h.month.after}`)}, at ${count(h.month.n)} ${bdi(Story.many(u))} a month`}</span>` : ''}${h.odd ? `<span class="muted">${tr`${esc(wa)} has no time yet for ${esc(h.odd)}`}</span>` : ''}` : '', kept = h.kept ? `<b>${tied(h.kept)}</b>` : '';
    el.innerHTML = `${R.main.total || race ? `<div class="bars">${two ? bar(M.A.R, wa, max) : ''}${bar(two ? M.B.R : R, two ? wb : tr`One ${iso(u)}`, max)}</div><div class="keyline"><span><i></i>${tr`work`}</span><span><i class="w"></i>${tr`waiting`}</span></div>` : ''}${two && h.first ? `<p class="gain">${(h.first === h.kept ? kept + gain : gain + kept) || `<b>${tied(h.first)}</b>`}</p>` : ''}
      <div class="btns"><button type="button" class="btn main" data-do="follow">${icon('play')}<span>${tr`Follow one ${bdi(u)}`}</span></button>${race ? `<button type="button" class="btn" data-do="race">${tr`Race them`}</button>` : ''}</div>
      <h3>${off ? tr`When it ends with ${bdi(name(at))}` : tr`One ${bdi(u)}, step by step`}${two ? `<small>${esc(S.view === 'before' ? wa : wb)}</small>` : ''}</h3><ol class="rail">${app.trip.stops().map((s, i, l) => row({ ...s, last: i && l[i - 1].name }, i, u, Story.lacks(at, s))).join('')}</ol>
      ${ways.length > 1 ? `<h3>${tr`${ways.length} ways it can go`}</h3><ul class="list outs">${ways.map((w, i) => `<li><button type="button" data-way="${i}"${w === at ? ' class="lit" aria-current="true"' : ''}><span class="dot" style="--c:${ENDS[w.end ? w.end.status : 'aside'] || ENDS.done}"></span><strong>${bdi(name(w))}${twice && w.branches.length ? ` <small>${bdi(w.branches.map(b => b.label).filter(Boolean).join(', '))}</small>` : ''}</strong><em>${Story.least(w)}</em><small>${w.share == null ? tr`nobody knows how often` : cap(Story.of(w.share, u))}</small></button></li>`).join('')}</ul>` : ''}
      ${R.guessed ? `<p class="muted small">${tr`Numbers marked est. are guesses. Confirm them with the people who do the work.`}</p>` : ''}`;
    if (app.trip.on) now(app.trip.list[app.trip.i].id);
  }
  // the stop that the work is at
  function now(id) {
    const all = $$('.rail>li', el), at = id && all.findIndex(li => li.dataset.at === id); all.forEach((li, i) => { li.classList.toggle('now', i === at); li.classList.toggle('done', !!id && i < at); }); const li = id && all[at]; if (!li || !el.classList.contains('show') || !wide()) return;
    const y = li.offsetTop - el.offsetTop, h = el.clientHeight; if (y < el.scrollTop + 60 || y + li.offsetHeight > el.scrollTop + h - 60) el.scrollTo({ top: Math.max(0, y - h * .3), behavior: calm() ? 'auto' : 'smooth' });
  }
  el.addEventListener('click', e => {
    const d = pressed(e, 'do'), s = pressed(e, 'stop'), t = pressed(e, 'turn'), w = pressed(e, 'way');
    if (d === 'follow') return app.trip.start(); if (d === 'race') { app.trip.stop({ quiet: true }); return app.run.start(); } if (t) return app.trip.choose(t); if (w != null) return app.trip.take(app.side().R.paths[w]);
    if (s) { if (app.trip.on) return app.trip.jump(s); app.select({ node: s }); }
  });
  return { show, now };
}
