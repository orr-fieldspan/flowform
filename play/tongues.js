// The map in another language, for somebody who does not read this one. Only its words change (see tools/translate.js). They come from
// what was translated before, from Claude where it is on this page, or from any AI chat: the words go there and the answer comes back.
// S.rows and S.same hold what was translated before, S.first the language the map was written in, S.last the one it had before this one,
// and S.bare the languages in which a person wants to see it although some words are missing.
function createTongues(app) {
  const { S, maps } = app, X = FF('translate'), KEYS = ['before', 'start', 'after', 'pending'], btn = $('#tongue'), ASKED = 'flowform-words';
  const own = code => (X.ALL.find(l => l.code === code) || {}).own || code, name_ = code => (X.ALL.find(l => l.code === code) || {}).name || code, codeOf = l => (Tongue.tongue(l || 'en') || { code: l }).code, now = (d = S) => (d === S && app.M ? codeOf(app.M.B.g.language) : X.languageOf(d.pending || d.after)), name = code => `<span lang="${code}" dir="auto">${esc(own(code))}</span>`;
  const alike = (a, b) => a === b || (a.main === b.main && JSON.stringify(a.files) === JSON.stringify(b.files)), each = d => [...new Set(KEYS.map(k => d[k]).filter(Boolean))];
  // words that came back and are not on the map yet, so that nobody is asked twice
  const heard = new Map(), at = (p, key) => `${p.from}>${p.to}|${key}`;

  // What it takes to show all versions of a map in a language: the words that are known, and the texts that have none yet
  function plan(d, to) {
    const { rows = [], same = [] } = d, is = now(d), was = each(d), twin = m => (same.find(e => e[is] && e[d.first] && alike(e[is], m)) || {})[d.first];
    // out of the language it was written in, as long as nothing was changed in this one
    const first = [is, to].includes(d.first) ? [] : was.map(twin), from = first.length && first.every(Boolean) ? d.first : is, all = from === is ? was : first, twins = X.twins(same, from, to), texts = X.list(all, twins), p = { to, from, was, all, twins, words: X.known(rows, texts, from, to) };
    for (const x of texts) if (!p.words.has(x.key) && heard.has(at(p, x.key))) p.words.set(x.key, heard.get(at(p, x.key))); return { ...p, texts, left: texts.filter(x => !p.words.has(x.key)) };
  }
  // the versions with those words in them, and what that teaches
  function turned(d, { to, from, was, all, twins, words }) {
    const made = all.map(m => X.put(m, words, to, twins)), rows = (d.rows || []).map(r => ({ ...r })), same = (d.same || []).map(e => ({ ...e }));
    all.forEach((m, i) => { X.learn(rows, m, made[i], words, from, to); let e = same.find(e => e[from] && alike(e[from], m)); if (!e) same.unshift((e = { [from]: m })); e[to] = made[i]; });
    return { ...Object.fromEntries(KEYS.filter(k => d[k]).map(k => [k, made[was.indexOf(d[k])]])), rows, same: same.slice(0, 12) };
  }
  // a map that is not on the table yet, such as an example, where all its words are there
  function dress(d, to) { const p = plan({ first: now(d), ...d }, to); return p.from === to || p.left.length ? d : { ...d, ...turned(d, p), first: d.first || p.from, last: p.from }; }

  async function show(p) {
    const n = p.left.length; await app.reword({ ...turned(S, p), last: now() });
    app.toast(n > 1 ? tr`${n} texts are still as they were` : n ? tr`One text is still as it was` : tr`Only the words have changed`);
  }
  let to = ''; // the language that somebody wants
  async function go(code) {
    if (S.id === 'live' || code === now()) return; to = code; const p = plan(S, code);
    if (!p.left.length) return show(p); if (app.ask.on) return ask(code); if (S.bare.includes(code)) return show(p); maps.menu('words');
  }
  const take = (p, answer) => { const got = X.read(answer, p.left); for (const [k, v] of got.words) heard.set(at(p, k), v); return got; };
  const ask = code => app.talk.work(own(code), tr`Claude is reading the map`, async ({ signal, tell }) => {
    const all = plan(S, code).left.length; let odd = [], lines = 0;
    for (let round = 0; round < 3; round++) {
      const p = plan(S, code); if (!p.left.length) break; const had = all - p.left.length;
      // what has arrived so far is kept, also when it is stopped
      const { text } = await app.ask.say(X.request(p.left, code, { from: p.from, title: app.M.B.g.title, odd }), { signal, onText: ({ text: t }) => { const n = t.split('\n').length; if (n === lines) return; lines = n; tell(tr`Claude is translating: ${Math.min(all, had + take(p, t.slice(0, t.lastIndexOf('\n') + 1)).words.size)} of ${all}`); } });
      const got = take(p, text); odd = got.odd; if (!got.words.size) { if (round) break; throw new Error('no words'); }
    }
    app.talk.show(''); if (S.pending) app.talk.offer(); await show(plan(S, code));
  }, () => go(code));

  // The same for an agent, which translates by itself: the texts without words, or the map with them
  async function serve(code, given) {
    if (code === now()) return { error: `The map is in ${name_(code)} already.` }; const got = given && take(plan(S, code), given), p = plan(S, code);
    if (p.left.length) return { shown: false, language: code, texts: p.left.map(x => ({ text: x.text, what: X.USES[x.use] })), ...(got && { wrong: got.odd.map(({ text, said, why }) => ({ text, said, why })) }), rules: X.rules(code) };
    app.talk.show(''); if (S.pending) app.talk.offer(); await show(p); return { shown: true, language: code, title: app.M.B.g.title };
  }

  // ---- the pages of the menu ----
  const { PAGES, DO, head, act } = maps;
  PAGES.tongues = () => `${head(tr`Another language`, true)}<p class="muted">${tr`Only the words change. The process stays the same.`}</p><div class="tongues">${X.ALL.map(({ code }) => { const here = code === now(); return `<button type="button" data-l="${code}"${here ? ' aria-current="true"' : ''}><strong>${name(code)}</strong>${here ? icon('check') : plan(S, code).left.length ? `<small>${app.ask.on ? tr`Claude translates it` : tr`with any AI chat`}</small>` : ''}</button>`; }).join('')}</div>`;
  // The way for a page without Claude. A few words, such as a name that was changed by hand, can be typed. For more there is any AI chat.
  let open = null;
  PAGES.words = () => {
    const p = (open = plan(S, to)), n = p.texts.length, m = n - p.left.length, few = p.left.length < 5, copy = act('words', 'copy', tr`Copy the words`), go = `<button type="button" class="btn main" data-a="said">${tr`Show the map`}</button>`, bare = `<button type="button" class="btn" data-a="bare">${tr`Show it as it is`}</button>`;
    const say = few ? tr`This is still missing. Type it here, or ask any AI chat.` : m ? tr`${m} of ${n} are there. Copy the rest, paste them into any AI chat, then bring the whole answer back.` : tr`Any AI chat can translate the map. Copy its words, paste them into your chat, then bring the whole answer back.`;
    return `${head(name(to), 'tongues')}<p class="muted">${say}</p>${few ? p.left.map((x, i) => `<label class="f"><span dir="auto">${esc(x.text)}</span><input data-w="${i}" dir="auto" autocomplete="off"></label>`).join('') + `<div class="btns">${go}${copy}${bare}</div>` : `<div class="btns">${copy}</div><textarea class="big wide" id="said" aria-label="${tr`The answer from your chat`}" placeholder="7 | …" spellcheck="false" autocapitalize="off"></textarea><div class="btns">${go}${bare}</div>`}`;
  };
  DO.tongues = () => maps.menu('tongues');
  // a phone may close the page while somebody is in the chat, so it is written down which words were asked for
  DO.words = () => { const p = plan(S, to); maps.kept(ASKED, { from: p.from, to, left: p.left }); app.copy(X.request(p.left, to, { from: p.from, title: app.M.B.g.title }), tr`Copied. Paste it into your AI chat`, $('#menu')); };
  DO.said = () => {
    const box = $('#said'), F = $$('#menu [data-w]'); if (box) { if (!box.value.trim()) box.focus(); else if (!hear(box.value, true)) app.toast(tr`There are no translated words in this text`, '', null, $('#menu')); return; }
    F.forEach((f, i) => take(open, { [open.left[i].text]: f.value })); const p = plan(S, to), none = F.filter((f, i) => p.left.some(x => x.key === open.left[i].key));
    F.forEach(f => f.setAttribute('aria-invalid', none.includes(f))); if (none.length) return none[0].focus(); $('#menu').close(); show(p);
  };
  DO.bare = () => { $('#menu').close(); S.bare = [...new Set([...S.bare, to])]; show(plan(S, to)); };
  // An answer from a chat, wherever it was pasted. Outside of the box for it a numbered list can be anything
  function hear(text, box) {
    if (!box && !text.includes('|')) return false;
    const was = maps.kept(ASKED), q = was && was.left && (!to || was.to === to) ? was : to ? plan(S, to) : null; if (!q || !take(q, text).words.size) return false;
    to = q.to; const p = plan(S, to); if (p.left.length) maps.menu('words'); else { $('#menu').close(); show(p); } return true;
  }
  $('#menu').addEventListener('click', e => { const l = pressed(e, 'l'); if (l) { $('#menu').close(); go(l); } });
  // an answer from a chat is read as soon as it is pasted, and nothing is left to press
  $('#menu').addEventListener('paste', e => { const t = (e.clipboardData && e.clipboardData.getData('text')) || '', box = e.target.id === 'said'; if ((box || e.target.dataset.w) && hear(t, box)) e.preventDefault(); });
  $('#menu').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.w) { e.preventDefault(); DO.said(); } });

  // ---- the button on top: the language one tap away, or all of them ----
  let wait = 0, near = '', doc = 0;
  const sign = () => { btn.classList.toggle('named', !!near); btn.innerHTML = near ? name(near) : icon('globe'); const t = tr`Another language`; btn.setAttribute('aria-label', near ? own(near) : t); btn.title = near ? '' : t; };
  // that is the one it came from, else the one of this browser where all the words are there
  function label() {
    btn.hidden = S.id === 'live'; clearTimeout(wait); const is = now(), mine = (Tongue.tongue(navigator.language) || {}).code; if (doc !== S.doc) near = ''; doc = S.doc; near = S.last && S.last !== is ? S.last : near === mine && near !== is ? near : ''; sign();
    if (!near && mine && mine !== is && (S.rows.length || S.same.length)) wait = setTimeout(() => { if (now() !== is || plan(S, mine).left.length) return; near = mine; sign(); }, 250);
  }
  btn.onclick = () => (near ? go(near) : maps.menu('tongues'));
  // what is kept with a map: of the lines only those of the versions on the table
  const memo = () => { const is = now(), was = each(S); return { rows: S.rows, same: S.same.filter(e => e[is] && was.some(m => alike(e[is], m))), first: S.first, last: S.last, bare: S.bare }; };
  return { go, serve, dress, label, hear, memo, now, alike };
}
