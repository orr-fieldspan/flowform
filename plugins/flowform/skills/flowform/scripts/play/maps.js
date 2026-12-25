// Where maps come from and go to: the person's own maps, the examples, pasted text and files, copies and pictures.
function createMaps(app) {
  const { S, N, T, P, Story, data } = app, d = $('#menu'), KEY = 'flowform-maps', OLD = 'flowform-draft' + (data.start ? '-' + data.start.id : ''); let saver = null, all = false;
  const kept = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return null; } };

  // ---- the person's own maps, on this device ----
  const mine = () => (kept(KEY) || []).filter(m => m && m.id && m.after && m.after.files);
  const titleOf = m => { const v = m && (m.after || m), t = v && has(v.files, v.main); return (t && P.parse(t, []).title) || (m && m.title) || tr`Map without a name`; };
  function keep(state) {
    const list = mine().filter(m => m.id !== state.id); list.unshift({ ...state, title: titleOf(state), at: Date.now() });
    while (list.length && !kept(KEY, list.slice(0, 40)) && list.length > 1) list.pop(); // full: the oldest goes first
  }
  const ago = t => { const m = (Date.now() - t) / 60000; return m < 1.5 ? tr`just now` : m < 60 ? tr`${Math.round(m)} minutes ago` : m < 90 ? tr`1 hour ago` : m < 1440 ? tr`${Math.round(m / 60)} hours ago` : m < 2880 ? tr`yesterday` : tr`${Math.round(m / 1440)} days ago`; };

  // ---- one text for a map and everything in it ----
  const asText = m => T.oneText(N.pack(m));
  const bothText = exact => T.oneText(N.pack(app.now(), app.pair() && (S.before || S.pending) ? app.was() : null), exact);

  // ---- the menu ----
  const head = (t, back) => `<header>${back ? `<button type="button" class="ib" data-a="${back === true ? 'home' : back}" aria-label="${tr`Back`}" title="${tr`Back`}" style="margin-inline-start:-12px">${icon('back')}</button>` : ''}<h2 style="margin-inline-end:auto">${t}</h2><button type="button" class="ib" data-a="close" aria-label="${tr`Close`}" title="${tr`Close`}">${icon('close')}</button></header>`;
  const card = e => `<button type="button" data-ex="${esc(e.id)}"><strong>${esc(e.title)}</strong>${e.short ? `<em>${tied(e.short)}</em>` : ''}<small>${esc([e.industry, e.summary].filter(Boolean).map(cap).join('. '))}</small></button>`;
  const cards = q => { const w = (q || '').toLowerCase().split(/\s+/).filter(Boolean), hit = data.examples.filter(e => w.every(x => `${e.title} ${e.industry} ${e.summary}`.toLowerCase().includes(x))), few = !all && !w.length && hit.length > 7 ? hit.slice(0, 6) : hit; return (few.map(card).join('') || `<p class="muted">${tr`No example has these words.`}</p>`) + (few.length < hit.length ? `<button type="button" class="btn" data-a="all">${tr`Show all ${hit.length}`}</button>` : ''); };
  // A page on a server can be sent with the map in its address; the part behind the # never reaches the server. The address is made when
  // the menu opens, because a phone copies and sends only in the moment of a tap.
  const sent = /^https?:$/.test(location.protocol) && !window.claude && !data.live, phone = matchMedia('(pointer: coarse)').matches, APPLE = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); let link = { text: '', at: '' };
  const address = async () => { const text = bothText(true), page = location.href.split('#')[0]; if (link.text !== text) link = { text, at: `${page}#${window.CompressionStream ? 'z=' + await FF('link').write(text) : 'flow=' + encodeURIComponent(text)}` }; return link.at; };
  const linked = use => (link.at && link.text === bothText(true) ? use(link.at) : address().then(use));
  const act = (a, i, t) => `<button type="button" class="btn" data-a="${a}">${icon(i)}<span>${t}</span></button>`;
  const PAGES = {
    home() {
      const own = mine().filter(m => m.id !== S.id), some = app.M.B.g.nodes.length;
      return `${head(tr`Maps`)}<div class="acts">${act('blank', 'new', tr`New map`)}${act('paste', 'open', tr`Paste or open a map`)}</div>
        <h3>${tr`This map`}</h3><label class="f"><span>${tr`Name`}</span><input id="named" dir="auto" value="${esc(app.M.B.g.title || '')}" placeholder="${tr`Pay a supplier bill`}" autocomplete="off"></label>
        ${some ? `<div class="acts">${sent && phone && navigator.share ? act('send', 'send', tr`Send it`) : ''}${act('picture', 'save', tr`Save the picture`)}${act('copy', 'copy', tr`Copy it as text`)}${act('mermaid', 'copy', tr`Copy it as a Mermaid flowchart`)}${sent ? act('link', 'link', tr`Copy a link to it`) : ''}${act('agents', 'talk', tr`Work with an AI agent`)}${data.live ? '' : act('tongues', 'globe', tr`Another language`)}${act('help', 'key', tr`How to read a map`)}</div>` : `<div class="acts">${act('help', 'key', tr`How to read a map`)}</div>`}
        ${own.length ? `<h3>${tr`Your maps on this device`}</h3><ul class="cards">${own.map(m => `<li><button type="button" data-mine="${esc(m.id)}"><strong>${bdi(m.title)}</strong><small>${tr`Changed ${ago(m.at)}`}</small></button><button type="button" class="ib" data-drop="${esc(m.id)}" aria-label="${tr`Delete ${esc(m.title)}`}" title="${tr`Delete`}">${icon('bin')}</button></li>`).join('')}</ul>` : ''}
        ${data.examples.length ? `<h3>${tr`Examples, all made up`}</h3>${data.examples.length > 7 ? `<label class="f"><span class="sr">${tr`Find an example`}</span><input id="find" type="search" placeholder="${tr`Find an example: invoices, clinic, returns`}" autocomplete="off"></label>` : ''}<div class="cards" id="cards">${cards()}</div>` : ''}`;
    },
    // three ways to an agent, by where it lives; whatever it suggests arrives as a change to keep or to discard
    agents: () => { const way = (t, say, more) => `<section class="wayin"><h3>${t}</h3><p>${say}</p>${more}</section>`, two = (...b) => `<div class="btns">${b.join('')}</div>`, live = data.live && esc(data.live.main); return `${head(tr`Work with an AI agent`, true)}<p class="muted">${tr`Whatever an agent suggests is drawn on the map as a change. You keep it or discard it.`}</p>
      ${way(tr`In a chat`, tr`Any AI chat, on a phone too. Paste the brief, say what you want, then bring the whole answer back.`, two(act('brief', 'copy', tr`Copy the brief`), act('paste', 'open', tr`Paste the answer`)))}
      ${way(tr`In your browser`, tr`An agent that can use this page reads the map, checks it and suggests changes by itself.`, two(act('tell', 'copy', tr`Copy what to tell it`)))}
      ${way(tr`In a project folder`, live ? tr`This page is linked to ${`<code>${live}</code>`}. Let Claude Code, Codex or Gemini CLI edit that file, and the map follows.` : tr`Claude Code, Codex or Gemini CLI edit the file, and the map follows while they work.`, live ? '' : `<pre><code>flowform play map.flow</code></pre>${two(act('cmd', 'copy', tr`Copy the command`))}`)}`; },
    cut: () => `${head(tr`This link is not whole`)}<p class="muted">${tr`Part of it got lost on the way to you, so its map cannot be shown. Ask for the link again, or for the map as a file.`}</p><div class="btns"><button type="button" class="btn main" data-a="close">${tr`Look at an example`}</button></div>`,
    paste: () => `${head(tr`Paste or open a map`, true)}<p class="muted">${tr`Paste a map, a Mermaid flowchart or a whole chat answer. An answer about the map on the page becomes a suggestion; a map of today and a proposal become before and after.`}</p><textarea class="big wide" id="paste" aria-label="${tr`The map as text`}" placeholder="title: Pay a supplier bill" spellcheck="false" autocapitalize="off"></textarea><div class="btns"><button type="button" class="btn main" data-a="take">${tr`Show the map`}</button><button type="button" class="btn" data-a="files">${icon('open')}${tr`Open files`}</button></div><input type="file" id="pick" multiple accept=".flow,.txt,.md,text/plain" hidden>`,
    help() {
      const { art } = app.form, sign = m => mark(m), row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`, small = (kind, a = {}) => `<span style="display:block;width:52px">${art({ kind, a }).replace('class="gl"', 'class="gl" width="52" height="48"')}</span>`;
      return `${head(tr`How to read a map`, true)}<dl class="read">${row(small('role'), tr`people`)}${row(small('agent'), tr`an AI agent. Each one is one job; the small coin on it is what runs it`)}${row(small('system'), tr`software`)}${row(small('store'), tr`a place data lives`)}${row(small('gate'), tr`a decision: the work goes one way or the other`)}${row(small('end'), tr`where the work ends`)}
        ${row(icon('plus'), tr`there is a map inside. Tap it to open, tap the minus to close`)}${row('<span class="no">1</span> <span class="no">2</span>', tr`the order in which the work gets there`)}${row(tr`est.`, tr`a guess that somebody still has to confirm`)}${row(sign('added'), tr`new`)}${row(sign('changed'), tr`changed`)}${row(sign('removed'), tr`gone`)}</dl>
        <h3>${tr`Writing one`}</h3><p class="muted">${tr`First who takes part, then the steps, then how the work moves from step to step.`}</p><dl class="read code">${[['agent reader "Bill reader" runtime: claude', tr`an AI job, and what runs it`], ['role clerk "Bookkeeper"', tr`a person or a team`], ['step read "Read the bill" by: reader ct: 2m', tr`a step, who does it, and how long it takes`], ['read -> pay "bill as data"', tr`where the work goes next, and what it is by then`], ['right -> pay "yes" p: 80%', tr`out of a decision: the answer, and how often`], ['right back read "no" p: 20%', tr`the work goes back`], ['wait: 2h?', tr`waiting time. The ? marks a guess`], ['drill: ./pay.flow', tr`the map inside this step`]].map(([a, b]) => `<dt><code>${esc(a)}</code></dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
    },
  };
  function menu(page = 'home') { if (sent && page === 'home' && app.M.B.g.nodes.length) address(); all = page === 'home' ? all : false; d.innerHTML = `<div class="dlg">${PAGES[page]()}</div>`; if (!d.open) d.showModal(); d.scrollTop = 0; if (page === 'paste' && wide()) $('#paste').focus(); }
  const DO = {
    close: () => d.close(), home: () => menu(), paste: () => menu('paste'), help: () => menu('help'), agents: () => menu('agents'), files: () => $('#pick').click(), all: () => { all = true; $('#cards').innerHTML = cards(); },
    take: () => { const t = $('#paste').value; if (t.trim()) { d.close(); openText(t); } else $('#paste').focus(); }, blank: () => { d.close(); fresh(); },
    copy: () => { d.close(); app.copy(bothText(), S.before || S.pending ? tr`Both versions copied` : tr`Map copied`); }, mermaid: () => { d.close(); app.copy(FF('mermaid').toMermaid(app.side().g), tr`Flowchart copied. GitHub and many wikis draw it`); }, picture: () => { d.close(); picture(); },
    link: () => { d.close(); linked(url => app.copy(url, tr`Link copied. The whole map is in it`)); },
    send: () => { d.close(); linked(url => navigator.share({ title: app.M.B.g.title || tr`A map`, url }).catch(e => { if (e.name !== 'AbortError') app.copy(url, tr`Link copied. The whole map is in it`); })); },
    brief: () => { d.close(); app.copy(app.ask.prompt('Read the map above, then ask me what I want to change.', { now: app.now(), was: S.before && !S.pending ? S.before : null }), tr`Copied. Paste it into your AI chat`); },
  };
  DO.tell = () => { d.close(); app.copy(`The page "${document.title}" in my browser shows a process map. Run await flowform.help() in that page to see its functions. Read the map with flowform.read_map() and put your changes in front of me with flowform.propose_change(). I keep or discard them.`, tr`Copied. Paste it to your agent`); };
  DO.cmd = () => app.copy('flowform play map.flow', tr`Copied`, d);
  $('#menu-open').onclick = () => { all = false; menu(); };
  d.addEventListener('click', e => {
    if (e.target === d) return d.close(); const x = pressed(e, 'ex'), m = pressed(e, 'mine'), k = pressed(e, 'drop'), a = pressed(e, 'a');
    if (x) { d.close(); return example(x); } if (m) { d.close(); return open(mine().find(q => q.id === m)); }
    if (k) { const list = mine(), gone = list.find(q => q.id === k); kept(KEY, list.filter(q => q.id !== k)); menu(); return app.toast(tr`${iso(gone.title)} deleted`, tr`Undo`, () => { kept(KEY, [gone, ...mine()].sort((p, q) => q.at - p.at)); if (d.open) menu(); }, d); }
    if (a) DO[a]();
  });
  d.addEventListener('input', e => { if (e.target.id === 'find') $('#cards').innerHTML = cards(e.target.value); });
  d.addEventListener('change', e => { if (e.target.id === 'pick') { const F = [...e.target.files]; d.close(); openFiles(F); } if (e.target.id === 'named') app.rename(e.target.value); });
  d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'named') { e.preventDefault(); app.rename(e.target.value); d.close(); } });

  // ---- opening ----
  // a second look at the same map is no reason to lose the first: what was changed is kept under "Your maps"
  // "newsletter-he" is the example in Hebrew, where its words are there in that language
  const named = h => { const [, id, lang] = h.match(/^(.+)-(\w\w)$/) || [], e = data.examples.find(e => e.id === h), o = !e && Tongue.tongue(lang) && data.examples.find(e => e.id === id); return e ? [e] : o ? [o, Tongue.tongue(lang).code] : []; };
  const example = h => { const [e = data.examples[0], lang] = named(h || ''); return app.open(e, { lang }); };
  const open = m => m && app.open(m, { opened: m.opened || [], view: m.view });
  // a new map starts in the language of the one before it
  const fresh = () => { const { language } = app.M ? app.M.B.g : {}; app.open({ id: null, title: '', after: { files: { 'map.flow': language ? `language: ${language}\n` : '' }, main: 'map.flow' } }); };
  async function openFiles(F) { const files = {}; for (const f of F.slice(0, 40)) if (f.size < 400000) files[f.name] = await f.text(); const n = Object.keys(files); if (n.length) openText(n.length > 1 ? n.map(f => `${/\.flow$/.test(f) ? f : f.replace(/\.\w+$/, '') + '.flow'}\n\`\`\`\n${files[f]}\n\`\`\``).join('\n\n') : files[n[0]], n.length === 1 && /\.flow$/.test(n[0]) ? n[0] : ''); }
  function openText(t, name) {
    const u = T.unpack(t); if (name && Object.keys(u.files).length === 1) { u.files = { [name]: u.files[u.main] }; u.main = name; }
    const maps = Object.values(u.files).map(f => P.parse(f, [])), parts = maps.flatMap(g => g.nodes), here = new Map((app.M ? N.levels(app.M.B) : []).flatMap(l => l.g.nodes.map(n => [n.id, n.name])));
    if (!parts.length && app.tongues.hear(t)) return; if (!parts.length) { app.toast(tr`There is no map in this text`); if (!$('#paste') || !d.open) { menu('paste'); $('#paste').value = t; } return; }
    // An answer about the map on the page is a suggestion, not another map. "paid" is a short name in many maps, so the full
    // names have to be the same too, or the title.
    const titled = !!app.M && maps.some(g => g.title && P.same(g.title) === P.same(app.M.B.g.title)), known = parts.filter(n => here.has(n.id) && (titled || P.same(n.name) === P.same(here.get(n.id))));
    const drawn = !name && !u.before && !S.pending && here.size && app.ask.redrawn(u, app.now());
    if (drawn || (!name && !u.before && !S.pending && here.size && !u.charts && known.length >= parts.length / 2)) { const { say, next } = app.ask.read(t, app.now()); if (!next) return app.toast(tr`This is the map on the page`); app.talk.propose(next, say || (drawn ? tr`This is what the flowchart changes. All that a flowchart has no room for stays as it is.` : tr`Here is the map you pasted, compared with the one on the page.`), tr`Pasted from a chat`); return; }
    // each version gets its own files, so a change to one never reaches the other
    const part = f => ({ files: N.reach(u.files, f), main: f }), after = part(u.main), before = u.before && part(u.before), rest = Object.keys(u.files).filter(f => !(f in after.files) && !(before && f in before.files));
    app.open({ id: null, own: true, title: '', after, before }); const wrong = app.look('after').errors.length, inner = Object.keys(after.files).length - 1;
    // a flowchart seldom says who does a step, so that is the first question
    const idle = app.levels(app.side()).flatMap(l => l.g.nodes.filter(n => n.kind === 'step' && !n.a.by)).length;
    if (wrong || (u.charts && idle && !before)) app.show('check'); else if (u.charts && before) app.show('changes'); app.toast(u.charts ? `${tr`Read from a Mermaid flowchart.`} ${idle > 1 ? tr`It does not say who does ${idle} of the steps` : idle ? tr`It does not say who does one of the steps` : ''}`.trim() : [before ? tr`Before and after` : tr`One map`, inner > 1 ? tr`${inner} maps inside` : inner ? tr`1 map inside` : '', wrong > 1 ? tr`${wrong} lines need a look` : wrong ? tr`1 line needs a look` : '', rest.length ? tr`left out: ${rest.map(iso).join(', ')}` : ''].filter(Boolean).join(', '));
  }
  for (const t of ['dragover', 'drop']) document.addEventListener(t, e => { if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); if (t === 'drop') openFiles([...e.dataTransfer.files]); });

  // ---- the picture, as PNG for slides and chats ----
  async function png(svg) {
    const font = $$('style').map(x => (x.textContent.match(/@font-face\{[^}]*\}/) || [''])[0]).find(Boolean) || '', [, w, h] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), k = Math.min(2, Math.sqrt(16e6 / (w * h)), 8000 / Math.max(w, h)), img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<style>', `<style>${font}`)); await img.decode(); if (font) await new Promise(ok => setTimeout(ok, 60)); // Safari reads the font a moment later
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('empty'))), 'image/png'));
  }
  async function picture() {
    const M = app.M, two = app.pair() && S.view === 'changes', lv = two ? M.D : app.side(), ribbons = two ? [{ R: M.A.R }, { R: M.B.R, hl: FF('diff').marks(M.A.R, M.B.R) }] : [{ R: lv.R }];
    const flat = FF('flowform').flat(N.draw(lv, { opened: S.opened, ribbons, motion: false, theme: 'light' }).svg, 'light'), name = (titleOf(app.now()) || 'map').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'map';
    let blob = null, ext = 'png'; try { blob = await png(flat); } catch { blob = new Blob([flat], { type: 'image/svg+xml' }); ext = 'svg'; }
    if (saver) try { await saver.save({ filename: `${name}.${ext}`, data: blob }); return app.toast(tr`Picture saved`); } catch (e) { if (e && e.code === 'dismissed') return; }
    if (window.claude) return app.copy(flat, tr`Saving is blocked here, so the picture was copied as SVG`);
    const file = new File([blob], `${name}.${ext}`, { type: blob.type }), down = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); app.toast(tr`Picture saved`); };
    // An iPhone puts what is saved where few people look. Its own sheet puts the picture among the photos, or sends it. It opens only right after a tap, so a picture that took long asks for another one
    if (!APPLE || !navigator.canShare || !navigator.canShare({ files: [file] })) return down(); const hand = late => navigator.share({ files: [file] }).catch(e => { if (e.name === 'AbortError') return; if (late || e.name !== 'NotAllowedError') down(); else app.toast(tr`The picture is ready`, tr`Send it`, () => hand(true)); }); return hand();
  }

  return { menu, PAGES, DO, head, act, example, named, fresh, openText, keep, mine, kept, asText, OLD, png, set saver(x) { saver = x; } };
}
