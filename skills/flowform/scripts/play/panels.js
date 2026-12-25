// The tabs for what changed, for what to look at, and for the text.
function createPanels(app) {
  const { S, stage, N, T, P, Time, Story } = app, { linkKey } = P, { mend } = FF('check'), say = Story.time;

  // ---- changes: one entry for everybody whose part in the work changes ----
  function changes() {
    const el = $('#p-changes'), B = app.M.beats;
    if (!app.pair() || !B.length) {
      const had = !!(S.before || S.pending), empty = !app.M.B.g.nodes.length;
      el.innerHTML = `<h3>${had ? tr`Both versions are the same` : tr`Nothing has changed yet`}</h3><p class="muted">${had ? tr`Change one of them and the difference shows up here and on the map.` : empty ? tr`Once there is a map, every change to it is listed here and marked on the picture.` : tr`Change the map by hand or ask Claude. Every difference is then listed here and marked on the picture.`}</p>`; return;
    }
    el.innerHTML = `${risks(app.risks())}<ul class="list">${B.map((b, i) => `<li><button type="button" data-beat="${i}"${S.beat === b.key ? ' class="lit" aria-current="true"' : ''}>${mark(b.mark)}<strong>${bdi(b.name)}</strong><em>${esc(b.effect)}</em>${b.inside.length ? `<small>${tr`Inside ${bdi(b.inside.join(', '))}`}</small>` : ''}${b.lines.map(l => `<small>${esc(l)}</small>`).join('')}</button></li>`).join('')}</ul>
      <div class="btns"><button type="button" class="btn" data-do="summary">${icon('copy')}${tr`Copy the summary`}</button>${S.pending ? '' : `<button type="button" class="btn" data-do="rebase">${tr`Compare from here on`}</button>`}</div>`;
  }
  $('#p-changes').addEventListener('click', e => {
    const i = pressed(e, 'beat'), a = pressed(e, 'do');
    if (a === 'summary') return app.copy(N.summary(app.M.D, app.look('after').notes), tr`Summary copied`);
    if (a === 'rebase') return app.rebase();
    if (i != null) { if (!wide() && S.sheet !== 'half') app.sheet('half'); app.spotlight(app.M.beats[i]); }
  });

  // ---- check: lines nobody can read, gaps in the map, guesses to confirm ----
  // The check speaks to whoever writes the map. Here is what a person sees who does not: without the keys, and in the language of the
  // map. What is rare stays as the check puts it.
  const each = t => listed([...t.matchAll(/"([^"]*)"/g)].map(m => `“${iso(m[1])}”`)), SAID = [
    [/^"([^"]*)" takes no part in anything on this map/, a => tr`“${a}” takes no part in anything on this map`],
    [/^agent "([^"]*)" has no limits:/, a => tr`Agent “${a}” has no limits. Say what it may not do alone`],
    [/^agent "([^"]*)" is named after a product/, a => tr`Agent “${a}” is named after a product, which does not say what it does. An agent is one job`],
    [/^agent "([^"]*)" has a name that fits any agent/, a => tr`Agent “${a}” has a name that fits any agent, which does not say what it does. An agent is one job`],
    [/^"([^"]*)" checks its own work: it does "([^"]*)" and then "([^"]*)"/, (a, b, c) => tr`“${a}” checks its own work: it does “${b}” and then “${c}”. Give the checking to somebody else, best with another model`],
    [/^step "([^"]*)" has no performer/, a => tr`Step “${a}” has nobody doing it`],
    [/^gate "([^"]*)" needs at least two ways out/, a => tr`Decision “${a}” needs at least two ways out`],
    [/^gate "([^"]*)": shares add to (\S+%)/, (a, n) => tr`Decision “${a}”: shares add to ${spoken(n)}, not 100%`],
    [/^gate "([^"]*)": way to "([^"]*)" has no share/, (a, b) => tr`Decision “${a}”: way to “${b}” has no share`],
    [/^gate "([^"]*)": the other ways already make up 100%, so nothing is left for the way to "([^"]*)"/, (a, b) => tr`Decision “${a}”: the other ways already make up 100%, so nothing is left for the way to “${b}”`],
    [/^every arrow out of "([^"]*)" has a share, but they/, a => tr`Every arrow out of “${a}” has a share, but nobody chooses there. Put a decision behind it`],
    [/^end "([^"]*)" has work after it/, a => tr`“${a}” is an end, but work goes on after it`],
    [/^nothing says what sets a run off/, () => tr`Nothing says what sets a run off`],
    [/^a run can stop after (".*") without an end/, l => tr`A run can stop after ${each(l)} without an end`],
    [/^the map does not say how often work goes back from "([^"]*)" to "([^"]*)"/, (a, b) => tr`The map does not say how often work goes back from “${a}” to “${b}”`],
    [/^drill map not found: (.+)/, f => tr`The map inside is missing: ${f}`],
    [/^unit: (.+) needs its plural behind it/, a => tr`“${a}” needs its plural behind it, as in “${'Rechnung / Rechnungen'}”`],
    [/^nothing leads to "([^"]*)", so it never happens/, a => tr`Nothing leads to “${a}”, so it never happens`],
  ];
  const human = t => { for (const [re, say] of SAID) { const m = t.match(re); if (m) return say(...m.slice(1).map(w => (w[0] === '"' ? w : iso(w)))); } return cap(t); };
  // the piece of the picture that a finding is about
  const target = w => { const lv = app.fileLevel(app.side(), w.file), n = lv && w.line && (lv.g.nodes.find(n => n.line === w.line) || lv.g.links.find(l => l.line === w.line)); return n ? { lv, n } : null; };
  const GUESS = { ct: v => tr`${v} work`, wait: v => tr`${v} waiting`, p: v => tr`${v} of them`, times: v => tr`${v} times`, people: v => tr`${v} people`, batch: v => tr`${v} together`, cost: v => tr`${v} each time` };
  function guesses() {
    return app.levels(app.side()).flatMap(lv => { const nm = id => (lv.g.nodes.find(n => n.id === id) || {}).name || id; return [...lv.g.nodes.map(n => [n, n.name, n.a]), ...lv.g.links.map(l => [l, l.label ? `${iso(nm(l.from))}: ${iso(l.label)}` : within(() => Tongue.between(iso(nm(l.from)), iso(nm(l.to)))), l.a])].flatMap(([x, name, a]) => Object.keys(GUESS).filter(k => Time.guess(a[k])).map(k => ({ lv, x, k, file: lv.file, line: x.line, value: a[k].replace(/\s*\?$/, ''), say: GUESS[k](/^\d/.test(a[k]) && ['ct', 'wait'].includes(k) ? say(Time.mins(a[k])) : spoken(a[k].replace(/\s*\?$/, ''))), what: name }))); });
  }
  const LUMP = /^agent .* (is named after a product|has a name that fits any agent)/;
  function checks() {
    const el = $('#p-check'), { errors: E, notes: W } = app.look(), ready = [...E, ...W].filter(x => x.fix).length, does = x => (x.fix && x.fix.after != null ? tr`Add it` : tr`Fix it`), files = app.cur().files, est = guesses(), free = !app.locked(), heap = free && W.some(w => LUMP.test(w.text)) && app.team.lumps();
    if (!app.side().g.nodes.length && !E.length) { el.innerHTML = `<h3>${tr`Nothing to check yet`}</h3><p class="muted">${tr`Once there is a map, gaps and guesses show up here.`}</p>`; return; }
    const gaps = app.gaps.find(), asked = w => app.gaps.asks(gaps, w.text), look = W.filter(w => !asked(w)).length;
    el.innerHTML = `${app.gaps.html(gaps)}
      ${!E.length && !W.length ? `<h3>${tr`The map adds up`}</h3><p class="muted">${tr`Every line can be read, every decision adds to 100%, and every way has an end.`}</p>` : ''}
      ${E.length ? `<h3>${E.length > 1 ? tr`${E.length} lines the map cannot read` : tr`One line the map cannot read`}</h3><ul class="list">${E.map((e, i) => `<li><div><span class="mk bad" aria-hidden="true">!</span><span class="more"><span dir="auto">${esc(e.text)}</span><small dir="auto">${tr`Line ${e.line}: ${esc((has(files, e.file) || '').split('\n')[e.line - 1] || '')}`}</small><span class="row2">${free && e.fix ? `<button type="button" class="btn main" data-fix="${i}">${does(e)}</button>` : ''}<button type="button" class="btn" data-line="${i}">${tr`Show in the text`}</button></span></span></div></li>`).join('')}</ul>` : ''}
      ${look ? `<h3>${tr`${look} to look at`}</h3><ul class="list">${W.map((w, i) => (asked(w) ? '' : `<li><div><span class="mk ${w.level === 'error' ? 'bad' : 'warn'}" aria-hidden="true">!</span><span class="more"><span dir="auto">${esc(human(w.text))}</span>${w.inner ? `<small>${tr`Inside ${bdi(w.inner)}`}</small>` : ''}${target(w) || (free && w.fix) ? `<span class="row2">${heap && LUMP.test(w.text) ? `<button type="button" class="btn main" data-do="split">${tr`Make each job an agent`}</button>` : ''}${free && w.fix ? `<button type="button" class="btn main" data-note="${i}">${does(w)}</button>` : ''}${target(w) ? `<button type="button" class="btn" data-see="${i}">${tr`Show on the map`}</button>` : ''}</span>` : ''}</span></div></li>`)).join('')}</ul>` : ''}
      ${est.length ? `<h3>${est.length > 1 ? tr`${est.length} guesses to confirm` : tr`One guess to confirm`}</h3><p class="muted">${tr`Ask the people who do the work.`}</p><ul class="list">${est.map((g, i) => `<li><div><span class="mk tbc" aria-hidden="true">?</span><span class="more"><strong>${esc(g.say)}</strong><small dir="auto">${esc(g.what)}</small>${free ? `<span class="row2"><button type="button" class="btn" data-sure="${i}">${icon('check')}${tr`Confirmed`}</button><button type="button" class="btn" data-guess="${i}">${tr`Change`}</button></span>` : ''}</span></div></li>`).join('')}</ul>` : ''}
      <div class="btns">${free && ready > 1 ? `<button type="button" class="btn main" data-do="all">${icon('check')}${tr`Fix all ${ready}`}</button>` : ''}<button type="button" class="btn" data-do="chat">${icon('copy')}${tr`Copy for a chat with an AI`}</button></div>`;
  }
  // makes the repairs that come with some findings, in every file they are about
  const repair = list => app.edit(files => { for (const f of new Set(list.map(x => x.file))) files[f] = mend(files[f] || '', list.filter(x => x.file === f)); });
  $('#p-check').addEventListener('click', e => {
    const on = (k, f) => { const v = pressed(e, k); if (v != null) f(v); }, L = app.look();
    on('fix', i => repair([L.errors[i]])); on('note', i => { repair([L.notes[i]]); app.toast(tr`Done`, tr`Undo`, app.undo); }); on('line', i => toLine(L.errors[i].file, L.errors[i].line, wide()));
    on('sure', i => { const g = guesses()[i]; app.lines(g.file, l => { l[g.line - 1] = T.setAttr(l[g.line - 1], g.k, g.value); }); app.toast(tr`Confirmed`, tr`Undo`, app.undo); });
    on('guess', i => { const g = guesses()[i], pre = app.prefix(g.file); if (pre == null) return toLine(g.file, g.line, wide()); app.select(g.x.from ? { link: app.pictureKey(pre, g.x) } : { node: pre + g.x.id }, { edit: g.k }); });
    on('see', i => { const t = target(L.notes[i]), pre = app.prefix(t.lv.file); if (pre == null) toLine(t.lv.file, t.n.line); else app.select(t.n.from ? { link: app.pictureKey(pre, t.n) } : { node: pre + t.n.id }); });
    on('do', what => { if (what === 'split') return app.team.split(); if (what !== 'all') return app.copy(forChat(), tr`Copied. Paste it into your chat`); const all = FF('api').repair(app.cur()); app.edit(files => Object.assign(files, all.files)); app.toast(all.made.length === 1 ? tr`One repair made` : tr`${all.made.length} repairs made`, tr`Undo`, app.undo); });
  });
  const forChat = () => { const { errors, notes } = app.look(); return `${errors.length ? 'The Flowform editor cannot read these lines:\n' + errors.map(e => `- ${e.file} line ${e.line}: ${e.text}`).join('\n') + '\n\n' : ''}${notes.length ? 'It also found:\n' + notes.map(w => '- ' + w.text).join('\n') + '\n\n' : ''}${app.asText(app.cur())}`; };

  // ---- text ----
  // the places of the line under the caret, so the map follows the typing
  const lineOf = n => { const lv = app.fileLevel(app.side(), S.file), pre = lv && app.prefix(lv.file); if (!lv || pre == null) return null; const x = lv.g.nodes.find(x => x.line === n), l = lv.g.links.find(x => x.line === n); return x ? { nodes: [pre + x.id], ids: [pre + x.id] } : l ? { links: [app.pictureKey(pre, l)], ids: [pre + l.from, pre + l.to] } : null; };
  const ed = createEditor($('#p-text'), T, {
    change(t) { app.edit(files => { files[S.file] = t; }, { key: 'type:' + S.file, follow: true }); },
    line(n) { const at = lineOf(n); stage.mark(at || {}); if (at && at.nodes) stage.reveal(at.ids); },
    fix(e) { repair([e]); app.toast(tr`Fixed`, tr`Undo`, app.undo); if (wide()) ed.go(e.line, { focus: true }); },
    paste(t) { const chart = !!T.unpack(t).charts; if (chart) app.maps.openText(t); return chart; },
    undo: again => app.undo(again), focus(on) { if (on && !wide() && ['low', 'half'].includes(S.sheet)) app.sheet('tall'); if (!on) app.marks(); },
  });
  const typedAt = () => { const t = $('#text'), at = lineOf(t.value.slice(0, t.selectionStart).split('\n').length); return at && at.ids; };
  function text() {
    const m = app.cur(), lv0 = app.side(), used = Object.keys(N.reach(m.files, m.main)), names = [m.main, ...Object.keys(m.files).filter(f => f !== m.main && used.includes(f))]; if (!S.file || !names.includes(S.file)) S.file = m.main;
    const label = f => { const lv = app.fileLevel(lv0, f), up = lv && lv !== lv0 && app.levels(lv0).flatMap(l => l.g.nodes.filter(n => l.inside[n.id] === lv))[0]; return f === m.main ? tr`Main map` : up ? tr`Inside ${iso(up.name)}` : f; }, two = app.pair(), word = S.view === 'before' ? app.words()[0] : app.words()[2];
    $('#files').hidden = names.length < 2 && !two;
    $('#files').innerHTML = (two ? `<span>${esc(word)}</span>` : '') + (names.length > 1 ? names.map(f => `<button type="button" data-f="${esc(f)}" aria-pressed="${f === S.file}">${esc(label(f))}</button>`).join('') : '');
    const lv = app.fileLevel(lv0, S.file), dl = two && lv && app.levels(app.M.D).find(l => (S.view === 'before' ? l.from && l.from.file : l.file) === S.file && l.status), mk = {};
    if (dl) { for (const n of lv.g.nodes) if (dl.status['n:' + n.id]) mk[n.line] = dl.status['n:' + n.id]; for (const l of lv.g.links) if (dl.status['l:' + linkKey(l)]) mk[l.line] = dl.status['l:' + linkKey(l)]; }
    ed.lock(app.locked()); ed.set(m.files[S.file] || ''); ed.info(app.look().errors.filter(e => e.file === S.file), mk);
  }
  $('#files').addEventListener('click', e => { const f = pressed(e, 'f'); if (f) { S.file = f; text(); $('.scroll').scrollTop = 0; } });
  const toLine = (file, line, focus) => { S.sel = null; S.file = file; S.tab = 'text'; app.marks(); if (!wide() && S.sheet !== 'full') app.sheet('tall'); app.panel(); requestAnimationFrame(() => ed.go(line, { flash: true, focus })); };

  return { changes, checks, text, toLine, typedAt, guesses, ed };
}
