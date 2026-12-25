// Talking to Claude about the map: the request, the answer as it arrives, and a suggestion to keep or to discard.
function createTalk(app) {
  const { S, stage, N, T, data } = app, form = $('#ask'), q = $('#q'), mic = $('#mic'), box = $('#offer');
  const ask = createAsk({ data, FF, look: () => { form.hidden = !ask.on; mic.hidden = !ask.speech; ideas(); app.sheet(S.sheet); app.blank(); } });
  const IDEAS = () => [[tr`Where would AI help most?`, 'Where in this process would an AI agent save the most time? Change the map to show it, with clear limits on what the agent may not do alone and a person who signs off.'], [tr`Add a human check`, 'Add a check by a person at the riskiest point of this process.'], [tr`Show what happens inside`, 'Pick the step that hides the most work and draw the map inside it.'], [tr`What can go wrong?`, 'Add the ways this process can fail in real life, with where each case ends.'], [tr`Halve the waiting`, 'Change the process so that the waiting time drops by at least half, without adding people.']];
  const FIRST = () => [[tr`An invoice from a supplier`, 'Draw how a small company usually handles an invoice from a supplier, from the email to the payment. Mark every number as a guess.'], [tr`A new customer`, 'Draw how a small service company usually takes on a new customer, from the first call to the first delivery. Mark every number as a guess.'], [tr`A complaint`, 'Draw how a small online shop usually handles a complaint, from the message to the refund or the answer. Mark every number as a guess.']];
  let thinking = null, warm = 0, list = [];
  function ideas() { const empty = !!app.M && !app.M.B.g.nodes.length; list = empty ? FIRST() : IDEAS(); $('#ideas').innerHTML = list.map(([t], i) => `<button type="button" data-i="${i}">${esc(t)}</button>`).join(''); q.placeholder = empty ? tr`Who does what, step by step?` : tr`Ask Claude for a change`; q.setAttribute('aria-label', empty ? tr`Tell Claude how the work gets done` : tr`Ask Claude to change this map`); if (S.pending && told && told !== app.tongues.now() && $('[data-o=keep]', box)) again(); }
  const hot = on => { if (form.classList.contains('hot') === on) return; form.classList.toggle('hot', on); if (!wide() && S.sheet === 'low') app.sheet('low'); };
  form.addEventListener('focusin', () => { clearTimeout(warm); hot(true); }); form.addEventListener('focusout', () => { clearTimeout(warm); warm = setTimeout(() => hot(false), 180); });
  // a press on a button here leaves the cursor where it is. Else the row of ideas comes up and moves the button away from under the finger
  form.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  $('#ideas').addEventListener('click', e => { const i = pressed(e, 'i'); if (i != null) send(list[i][1], list[i][0]); });
  form.addEventListener('submit', e => { e.preventDefault(); if (thinking) return thinking.abort(); const t = q.value.trim(); if (t) { q.value = ''; grow(); send(t); } });
  const grow = () => { q.style.height = '44px'; q.style.height = Math.min(132, q.scrollHeight) + 'px'; if (!wide() && S.sheet === 'low') app.sheet('low'); };
  q.addEventListener('input', grow); q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });

  // what stands above the question box: progress, an answer, or a suggestion with its two buttons
  function show(html, { deciding = false } = {}) { box.innerHTML = html || ''; box.hidden = !html; $('#app').classList.toggle('deciding', deciding); app.sheet(!wide() && (deciding || html) ? 'low' : S.sheet); }
  const busy = on => { const b = $('#send'), t = on ? tr`Stop` : tr`Send`; b.innerHTML = icon(on ? 'stop' : 'send'); b.setAttribute('aria-label', t); b.title = t; };
  // One thing at a time is asked of Claude. It says how far it is, can be stopped, and can be tried again when it did not work
  async function work(asked, first, job, anew) {
    if (thinking || !ask.on) return; if (!wide()) { q.blur(); app.select(null); } hot(false); app.cut(true); app.tour.stop(); app.run.stop(); thinking = new AbortController(); busy(true);
    show(`<p class="asked" dir="auto">${esc(asked)}</p><div class="think"><i></i><span id="live" aria-live="off">${first}</span></div>`, { deciding: !!S.pending });
    let again = false;
    try { await job({ signal: thinking.signal, tell: t => { const live = $('#live'); if (live) live.textContent = t; } }); } catch (e) {
      if (thinking.signal.aborted) { show(''); if (S.pending) offer(); } else if (e && e.code === 'not_granted') { show(''); ask.off(); app.toast(tr`Claude is not available on this page`); } else { again = true; show(`<p class="asked" dir="auto">${esc(asked)}</p><p>${e && e.code === 'rate_limited' ? tr`Claude is busy. Wait a minute, then try again.` : tr`That did not work. Try again, or word it another way.`}</p><div class="btns"><button type="button" class="btn main" data-o="again">${tr`Try again`}</button><button type="button" class="btn" data-o="ok">${tr`Close`}</button></div>`); }
    }
    thinking = null; busy(false); retry = again ? anew : null;
  }
  function send(text, short) {
    const asked = short || text, s = S.sel, at = s && (s.node ? app.locate(s.node) : app.locateLink(s.link)), line = at && (has(app.cur().files, at.file) || '').split('\n')[at.line - 1], ctx = { now: app.now(), was: S.before && !S.pending ? S.before : null, picked: line && `${at.file}: ${line.trim()}` };
    return work(asked, tr`Claude is reading the map`, async ({ signal, tell }) => {
      const r = await ask.ask(text, ctx, { signal, onText: ({ text: t }) => { const said = t.split('```')[0].trim(); tell(/```/.test(t) ? tr`Drawing the change` : said ? '…' + said.slice(-90) : tr`Claude is thinking`); } });
      if (r.next) propose(r.next, r.say, asked); else { show(`<p class="asked" dir="auto">${esc(asked)}</p><p dir="auto">${esc(r.say || tr`Claude had no change to suggest.`)}</p><div class="btns"><button type="button" class="btn" data-o="ok">${tr`Close`}</button></div>`); if (S.pending) offer(); }
      if (r.cut) app.toast(tr`The answer was cut short. Try a smaller change.`);
    }, () => send(text, short));
  }
  let retry = null;
  // A suggestion is shown as before and after until the person decides. An agent that waits for the answer can also get a word with it.
  const waits = () => S.agent || (!!data.live && data.live.ask != null);
  let told = '';
  const offer = () => { const { q: asked, text, agent } = S.said || {}, by = agent ? tr`An agent suggests` : asked; told = app.tongues.now(); show(`${by ? `<p class="asked" dir="auto">${esc(by)}</p>` : ''}<p dir="auto">${esc(text || tr`Claude changed the map.`)}</p>${risks(app.risks(), 3)}${waits() ? `<input id="why" type="text" maxlength="4000" dir="auto" autocomplete="off" enterkeyhint="done" aria-label="${tr`What your agent should know`}" placeholder="${tr`What your agent should know`}" hidden>` : ''}<div class="btns"><button type="button" class="btn main" data-o="keep">${icon('check')}${tr`Keep it`}</button><button type="button" class="btn" data-o="drop">${tr`Discard`}</button>${waits() ? `<button type="button" class="btn" data-o="why">${tr`Say why`}</button>` : ''}</div>`, { deciding: true }); };
  // the map is in another language now, and so is the card. What somebody has typed on it stays
  const again = () => { const why = $('#why'), word = why && !why.hidden && why.value; offer(); if (word) { $('[data-o=why]', box).click(); $('#why').value = word; } };
  async function propose(next, text, asked, agent) {
    app.suggest(next, { q: asked, text, agent: !!agent }, agent); offer(); const two = app.pair(); if (two) for (const p of N.changedInside(app.M.D)) S.opened.add(p);
    if (!two) return app.refresh({ fit: 'fit', mix: 1 });
    S.view = 'before'; const me = app.cut(), nap = ms => new Promise(ok => setTimeout(ok, ms)); await app.refresh({ mix: 0 }); if (!app.rolling(me)) return;
    const ids = app.changed(); await nap(120); if (app.rolling(me)) stage.reveal(stage.gather(ids, .5), { near: .5, far: 1, ms: 900 }); await nap(920); if (app.rolling(me)) app.setView('changes', { ms: 900, film: true });
  }
  const back = () => { if (wide()) q.focus({ preventScroll: true }); };
  box.addEventListener('click', async e => {
    const o = pressed(e, 'o'); if (!o) return; const was = S.pending, said = S.said, agent = S.agent;
    if (o === 'ok') return show(''); if (o === 'again') return retry && retry(); const why = $('#why'), word = why ? why.value.trim() : '';
    if (o === 'why') { why.hidden = false; e.target.closest('button').hidden = true; app.sheet('low'); return why.focus(); }
    // the card goes at once, and a big map follows in the next frame
    show(''); await breath(); app.decide(o === 'keep', word); back(); if (app.live && app.live.asks) return; if (o === 'keep') app.toast(tr`Kept`, tr`Undo`, app.undo); else app.toast(tr`Discarded`, tr`Bring it back`, () => propose(was, said && said.text, said && said.q, agent));
  });

  // ---- speaking instead of typing ----
  let heard = '', wired = null;
  mic.onclick = () => {
    const d = ask.speech; if (!d) return; if (mic.classList.contains('live')) { d.stop(); return; } heard = q.value ? q.value.trimEnd() + ' ' : '';
    const go = d.start(); // straight from the click, or the browser refuses
    if (wired !== d) { wired = d; d.onPartial(({ text }) => { q.value = heard + text; grow(); }); d.onFinal(({ text }) => { heard += text.trim() + ' '; q.value = heard; grow(); }); d.onState(({ state }) => { const on = state === 'listening', t = on ? tr`Stop listening` : tr`Speak`; mic.classList.toggle('live', on); mic.setAttribute('aria-label', t); mic.title = t; }); }
    Promise.resolve(go).catch(e => { if (!e || e.code !== 'dismissed') mic.hidden = true; });
  };
  const halt = () => thinking && thinking.abort();
  return { ask, ideas, send, work, halt, offer, propose, show, get open() { return !box.hidden; } };
}
