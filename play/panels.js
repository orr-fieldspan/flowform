// The tabs: what changed, how long it takes, what to look at, and the text.
function createPanels(app) {
  const { S, stage, N, T, P, Time, Story } = app, { linkKey } = P, say = Story.time;

  // ---- changes: one entry for everybody whose part in the work changes ----
  function changes() {
    const el = $('#p-changes'), B = app.M.beats;
    if (!app.pair() || !B.length) {
      const had = !!(S.before || S.pending), empty = !app.M.B.g.nodes.length;
      el.innerHTML = `<h3>${had ? 'Both versions are the same' : 'Nothing has changed yet'}</h3><p class="muted">${had ? 'Change one of them and the difference shows up here and on the map.' : empty ? 'Once there is a map, every change to it is listed here and marked on the picture.' : 'Change the map by hand or ask Claude. Every difference is then listed here and marked on the picture.'}</p>`; return;
    }
    el.innerHTML = `<ul class="list">${B.map((b, i) => `<li><button type="button" data-beat="${i}"${S.beat === b.id ? ' class="lit" aria-current="true"' : ''}>${mark(b.mark)}<strong>${bdi(b.name)}</strong><em>${esc(b.effect)}</em>${b.inside.length ? `<small>Inside ${bdi(b.inside.join(', '))}</small>` : ''}${b.lines.map(l => `<small dir="auto">${esc(l)}</small>`).join('')}</button></li>`).join('')}</ul>
      <div class="btns"><button type="button" class="btn" data-do="summary">${icon('copy')}Copy the summary</button>${S.pending ? '' : `<button type="button" class="btn" data-do="rebase">Compare from here on</button>`}</div>`;
  }
  $('#p-changes').addEventListener('click', e => {
    const i = pressed(e, 'beat'), a = pressed(e, 'do');
    if (a === 'summary') return app.copy(N.summary(app.M.D, app.look('after').notes), 'Summary copied');
    if (a === 'rebase') return app.rebase();
    if (i != null) { if (!wide() && S.sheet !== 'half') app.sheet('half'); app.spotlight(app.M.beats[i]); }
  });

  // ---- time ----
  const COL = { person: 'person', role: 'person', agent: 'agent', supervisor: 'agent', model: 'model', store: 'store', external: 'outside' }, ENDC = { done: 'added', dropped: 'removed', aside: 'mute' };
  const colour = kind => `var(--p-${COL[kind] || 'system'})`;
  function bar(R, name, max) {
    const m = R.main; if (!m.total) return `<div class="barrow"><span>${esc(name)}</span><small>no times yet</small></div>`;
    return `<div class="barrow"><span>${esc(name)}</span><b>${say(m.total)}${R.guessed ? ' <small>est.</small>' : ''}</b><div class="stack" aria-hidden="true"><div style="width:${Math.max(3, m.total / max * 100)}%">${m.steps.map(s => (s.wait ? `<i class="w" style="flex:${s.wait}"></i>` : '') + (s.ct ? `<i style="flex:${s.ct};--c:${colour(s.kind)}"></i>` : '')).join('')}</div></div><small>${[m.work && say(m.work) + ' of work', m.wait && say(m.wait) + ' of waiting'].filter(Boolean).join(', ')}</small></div>`;
  }
  function time() {
    const M = app.M, two = app.pair(), [wa, , wb] = app.words(), unit = M.B.g.unit || 'run', lv = app.side(), R = lv.R, ways = R.paths, max = Math.max(two ? M.A.R.main.total : 0, two ? M.B.R.main.total : R.main.total, 1), el = $('#p-time');
    if (!lv.g.nodes.length) { el.innerHTML = '<h3>No times yet</h3><p class="muted">Times you put on the steps add up here.</p>'; return; }
    const h = M.h.B, ids = new Set(ways.filter(w => w.end).map(w => w.end.id)), race = two && M.A.R.main.total && M.B.R.main.total;
    el.innerHTML = `<h3>One ${bdi(unit)}, start to finish</h3><div class="bars">${two ? bar(M.A.R, wa, max) : ''}${bar(two ? M.B.R : R, two ? wb : 'Now', max)}</div>${R.main.total || race ? '<div class="keyline"><span><i></i>work</span><span><i class="w"></i>waiting</span></div>' : ''}
      ${two && h.gain ? `<div class="gist" style="margin-top:14px"><b>${esc(h.gain)}</b>${h.month ? `<span class="muted">${Story.effort(h.month.before)} → ${Story.effort(h.month.after)} of people's work, at ${Math.round(h.month.n).toLocaleString('en')} ${bdi(Story.many(unit))} a month</span>` : ''}</div>` : ''}
      ${R.main.items.length ? `<div class="btns"><button type="button" class="btn main" data-run="${race ? 'race' : 'main'}">${icon('play')}${race ? 'Race them' : 'Play it on the map'}</button></div>` : ''}
      <h3>${ways.length > 1 ? `${ways.length} ways it can go${two ? ', ' + esc((S.view === 'before' ? wa : wb).toLowerCase()) : ''}` : 'Step by step'}</h3>${ways.map((w, i) => `<details class="way"${w === R.main || ways.length === 1 ? ' open' : ''}><summary><span class="dot" style="--c:var(--p-${ENDC[w.end ? w.end.status : 'aside'] || 'added'})"></span><span class="nm">${bdi(w.end ? w.end.name : 'Runs on without an end')}${w.branches.length && ids.size < ways.length ? ` <small>(${bdi(w.branches.map(b => b.label).filter(Boolean).join(', '))})</small>` : ''}<br><small>${w.share == null ? 'nobody knows how often' : cap(Story.of(w.share, unit))}</small></span><span class="tt">${w.total ? say(w.total) : ''}</span>${icon('down', 'tw')}</summary><ol>${wayList(w, R, lv)}</ol>${ways.length > 1 ? `<button type="button" class="btn" data-run="${i}">${icon('play')}Play this way</button>` : ''}</details>`).join('')}
      ${R.guessed ? '<p class="muted small" style="margin-top:12px">Numbers marked est. are guesses. Confirm them with the people who do the work.</p>' : ''}`;
  }
  const wayList = (w, R) => w.items.filter(x => !(x.quiet && !x.wait && !x.ct)).map(x => `<li><button type="button" data-node="${esc(x.link && x.ct && x.link.a.ct && x.link.type !== 'runs' ? x.from : x.to)}"><span class="no">${esc(R.order[x.key] || '')}</span><span>${bdi(x.name)}${x.who !== x.name ? `<br><small>${bdi(x.who)}</small>` : ''}</span><span class="tm">${x.ct ? say(x.ct) + (x.est ? ' <small style="display:inline">est.</small>' : '') : ''}${x.wait ? `<small>waits ${say(x.wait)}</small>` : ''}</span></button></li>`).join('');
  $('#p-time').addEventListener('click', e => { const n = pressed(e, 'node'), r = pressed(e, 'run'); if (n) app.select({ node: n }); if (r) app.run.start(r === 'race' ? null : r === 'main' ? app.side().R.paths.indexOf(app.side().R.main) : +r); });

  // ---- check: lines nobody can read, gaps in the map, guesses to confirm ----
  const human = t => cap(t.replace(/^gate /, 'decision ').replace(/; write p: 40% or p: unknown/, '').replace(/has no limits:; say what it may not do alone/, 'has no limits. Say what it may not do alone').replace(/has no performer; add by:/, 'has nobody doing it').replace(/^drill map not found: /, 'the map inside is missing: ').replace(/drop the ct and let it roll up/, 'remove the time on the step and let the inside count'));
  const target = w => { const lv = app.fileLevel(app.side(), w.file), q = (w.text.match(/"([^"]+)"/) || [])[1], n = lv && q && lv.g.nodes.find(n => n.name === q); return n ? { lv, n } : null; };
  const NM = { ct: 'work', wait: 'waiting', p: 'of them', rework: 'sent back' };
  function guesses() {
    return app.levels(app.side()).flatMap(lv => { const nm = id => (lv.g.nodes.find(n => n.id === id) || {}).name || id; return [...lv.g.nodes.map(n => [n, n.name, n.a]), ...lv.g.links.map(l => [l, l.label ? `${iso(nm(l.from))}: ${iso(l.label)}` : `${iso(nm(l.from))} to ${iso(nm(l.to))}`, l.a])].flatMap(([x, name, a]) => Object.keys(NM).filter(k => Time.guess(a[k])).map(k => ({ lv, x, k, file: lv.file, line: x.line, value: a[k].replace(/\s*\?$/, ''), say: `${/^\d/.test(a[k]) && k !== 'p' && k !== 'rework' ? say(Time.mins(a[k])) : a[k].replace(/\s*\?$/, '')} ${NM[k]}`, what: name }))); });
  }
  function checks() {
    const el = $('#p-check'), { errors: E, notes: W } = app.look(), files = app.cur().files, est = guesses(), free = !app.locked();
    if (!app.side().g.nodes.length && !E.length) { el.innerHTML = '<h3>Nothing to check yet</h3><p class="muted">Once there is a map, gaps and guesses show up here.</p>'; return; }
    el.innerHTML = `${!E.length && !W.length ? `<h3>The map adds up</h3><p class="muted">Every line can be read, every decision adds to 100%, and every way has an end.</p>` : ''}
      ${E.length ? `<h3>${E.length > 1 ? `${E.length} lines` : 'One line'} the map cannot read</h3><ul class="list">${E.map((e, i) => `<li><div><span class="mk bad" aria-hidden="true">!</span><span class="more">${esc(e.say.text)}<small dir="auto">Line ${e.line}: ${esc((has(files, e.file) || '').split('\n')[e.line - 1] || '')}</small><span class="row2">${free && (e.say.fix != null || e.say.add) ? `<button type="button" class="btn main" data-fix="${i}">${e.say.add ? 'Add it' : 'Fix it'}</button>` : ''}<button type="button" class="btn" data-line="${i}">Show in the text</button></span></span></div></li>`).join('')}</ul>` : ''}
      ${W.length ? `<h3>${W.length} to look at</h3><ul class="list">${W.map((w, i) => `<li><div><span class="mk ${w.level === 'error' ? 'bad' : 'warn'}" aria-hidden="true">!</span><span class="more">${esc(human(w.text))}${w.inner ? `<small>Inside ${bdi(w.inner)}</small>` : ''}${target(w) ? `<span class="row2"><button type="button" class="btn" data-see="${i}">Show on the map</button></span>` : ''}</span></div></li>`).join('')}</ul>` : ''}
      ${est.length ? `<h3>${est.length > 1 ? `${est.length} guesses` : 'One guess'} to confirm</h3><p class="muted">Ask the people who do the work.</p><ul class="list">${est.map((g, i) => `<li><div><span class="mk tbc" aria-hidden="true">?</span><span class="more"><strong>${esc(g.say)}</strong><small dir="auto">${esc(g.what)}</small>${free ? `<span class="row2"><button type="button" class="btn" data-sure="${i}">${icon('check')}Confirmed</button><button type="button" class="btn" data-guess="${i}">Change</button></span>` : ''}</span></div></li>`).join('')}</ul>` : ''}
      <div class="btns"><button type="button" class="btn" data-do="chat">${icon('copy')}Copy for a chat with an AI</button></div>`;
  }
  const mend = e => app.lines(e.file, L => {
    if (e.say.add) { let i = L.findIndex(l => T.scan(l).type === 'link'); if (i < 0) i = L.length; while (i > 0 && !L[i - 1].trim()) i--; L.splice(i, 0, e.say.add); } else L[e.line - 1] = e.say.fix;
  });
  $('#p-check').addEventListener('click', e => {
    const on = (k, f) => { const v = pressed(e, k); if (v != null) f(v); }, L = app.look();
    on('fix', i => mend(L.errors[i])); on('line', i => toLine(L.errors[i].file, L.errors[i].line, wide()));
    on('sure', i => { const g = guesses()[i]; app.lines(g.file, l => { l[g.line - 1] = T.setAttr(l[g.line - 1], g.k, g.value); }); app.toast('Confirmed', 'Undo', app.undo); });
    on('guess', i => { const g = guesses()[i], pre = app.prefix(g.file); if (pre == null) return toLine(g.file, g.line, wide()); app.select(g.x.from ? { link: app.pictureKey(pre, g.x) } : { node: pre + g.x.id }, { edit: g.k }); });
    on('see', i => { const t = target(L.notes[i]), pre = app.prefix(t.lv.file); if (pre == null) toLine(t.lv.file, t.n.line); else app.select({ node: pre + t.n.id }); });
    on('do', () => app.copy(forChat(), 'Copied. Paste it into your chat'));
  });
  const forChat = () => { const { errors, notes } = app.look(); return `${errors.length ? 'The Flowform editor cannot read these lines:\n' + errors.map(e => `- ${e.file} line ${e.line}: ${e.say.text}`).join('\n') + '\n\n' : ''}${notes.length ? 'It also found:\n' + notes.map(w => '- ' + w.text).join('\n') + '\n\n' : ''}${app.asText(app.cur())}`; };

  // ---- text ----
  // the places of the line under the caret, so the map follows the typing
  const lineOf = n => { const lv = app.fileLevel(app.side(), S.file), pre = lv && app.prefix(lv.file); if (!lv || pre == null) return null; const x = lv.g.nodes.find(x => x.line === n), l = lv.g.links.find(x => x.line === n); return x ? { nodes: [pre + x.id], ids: [pre + x.id] } : l ? { links: [app.pictureKey(pre, l)], ids: [pre + l.from, pre + l.to] } : null; };
  const ed = createEditor($('#p-text'), T, {
    change(t) { app.edit(files => { files[S.file] = t; }, { key: 'type:' + S.file, follow: true }); },
    line(n) { const at = lineOf(n); stage.mark(at || {}); if (at && at.nodes) stage.reveal(at.ids); },
    fix(e) { mend(e); app.toast('Fixed', 'Undo', app.undo); if (wide()) ed.go(e.line, { focus: true }); },
    undo: again => app.undo(again), focus(on) { if (on && !wide() && ['low', 'half'].includes(S.sheet)) app.sheet('tall'); if (!on) app.marks(); },
  });
  const typedAt = () => { const t = $('#text'), at = lineOf(t.value.slice(0, t.selectionStart).split('\n').length); return at && at.ids; };
  function text() {
    const m = app.cur(), lv0 = app.side(), used = Object.keys(N.reach(m.files, m.main)), names = [m.main, ...Object.keys(m.files).filter(f => f !== m.main && used.includes(f))]; if (!S.file || !names.includes(S.file)) S.file = m.main;
    const label = f => { const lv = app.fileLevel(lv0, f), up = lv && lv !== lv0 && app.levels(lv0).flatMap(l => l.g.nodes.filter(n => l.inside[n.id] === lv))[0]; return f === m.main ? 'Main map' : up ? 'Inside ' + iso(up.name) : f; }, two = app.pair(), word = S.view === 'before' ? app.words()[0] : app.words()[2];
    $('#files').hidden = names.length < 2 && !two;
    $('#files').innerHTML = (two ? `<span>${esc(word)}</span>` : '') + (names.length > 1 ? names.map(f => `<button type="button" data-f="${esc(f)}" aria-pressed="${f === S.file}">${esc(label(f))}</button>`).join('') : '');
    const lv = app.fileLevel(lv0, S.file), dl = two && lv && app.levels(app.M.D).find(l => (S.view === 'before' ? l.from && l.from.file : l.file) === S.file && l.status), mk = {};
    if (dl) { for (const n of lv.g.nodes) if (dl.status['n:' + n.id]) mk[n.line] = dl.status['n:' + n.id]; for (const l of lv.g.links) if (dl.status['l:' + linkKey(l)]) mk[l.line] = dl.status['l:' + linkKey(l)]; }
    ed.lock(app.locked()); ed.set(m.files[S.file] || ''); ed.info(app.look().errors.filter(e => e.file === S.file), mk);
  }
  $('#files').addEventListener('click', e => { const f = pressed(e, 'f'); if (f) { S.file = f; text(); $('.scroll').scrollTop = 0; } });
  const toLine = (file, line, focus) => { S.sel = null; S.file = file; S.tab = 'text'; app.marks(); if (!wide() && S.sheet !== 'full') app.sheet('tall'); app.panel(); requestAnimationFrame(() => ed.go(line, { flash: true, focus })); };

  return { changes, time, checks, text, toLine, typedAt, guesses, ed };
}
