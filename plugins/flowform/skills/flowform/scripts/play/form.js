// The selected step or line: first a card to read, then a form to change it. Adding, removing and going deeper live here too.
function createForm(app) {
  const { S, stage, N, T, P, Time, Story } = app, { ends } = app, { linkKey, KINDS, VERBS, FLOW, AGENTS, facts: factsOf } = P, { studio, contrast } = FF('solid'), { coin } = FF('pieces'), { figure, crew, hue, REVIEW } = FF('nodes'), { read, brief } = FF('read'), say = Story.time;
  const KIND = lazy({ person: 'Person', role: 'Role or team', agent: 'AI agent', model: 'AI model', supervisor: 'AI supervisor', system: 'Software', store: 'Data store', knowledge: 'Knowledge', external: 'Outside party', item: 'Work item', resource: 'Resource', queue: 'Queue', pool: 'Pool of cases', trigger: 'What starts it', step: 'Step', gate: 'Decision', end: 'End' });
  const SAY = lazy({ '->': 'hands work to', starts: 'starts', runs: 'runs', calls: 'uses', assigns: 'gives work to', asks: 'asks', escalates: 'escalates to', reads: 'reads', writes: 'writes to', back: 'sends back to', waits: 'waits for', pays: 'pays', checks: 'checks' }), VERB = Object.fromEntries(Object.entries(VERBS).filter(([v]) => v !== 'hands').map(([v, t]) => [t, v]));
  // the other side of an arrow that takes no work on, said by the one at its end
  const BY = lazy({ reads: 'read by', writes: 'written by', calls: 'used by', asks: 'asked by', checks: 'checked by', money: 'paid by' });
  const WAS = lazy({ added: 'new', removed: 'gone', changed: 'changed' }), FREE = ['trigger', 'gate', 'end'], isFlow = l => FLOW.includes(l.type), isWay = l => isFlow(l) || l.type === 'rework'; // a way out of a decision can also lead back
  const el = $('#p-item'); let no = 0;

  // A small picture of a participant, from the same pieces as the map; `who` is its entry in crew(): the hat it wears.
  // The same one can stand in a list sixty times: it is drawn once, and its colours are mixed once, in a picture of their own (#inks)
  const drawn = new WeakMap(), mixed = new Map();
  function share(k, svg) { const defs = k.defs(), all = svg + defs, own = s => s.replaceAll('art_k', `art${mixed.get(all)}k`); if (!mixed.has(all)) { mixed.set(all, ++no); $('#inks').insertAdjacentHTML('beforeend', own(defs)); } return own(svg); }
  function art(n, who) {
    let mine = drawn.get(n); if (!mine) drawn.set(n, mine = new Map()); if (mine.has(who)) return mine.get(who); let html = '';
    try { const k = studio('art_'); html = within(() => { const { box: [l, t, r, b], draw } = figure({ name: '', ...n }, who); return `<svg class="gl" viewBox="${l - 8} ${t - 8} ${r - l + 16} ${b - t + 18}" aria-hidden="true">${share(k, draw(k))}</svg>`; }); } catch { /* a part that cannot be drawn */ }
    mine.set(who, html); return html;
  }
  const worn = new WeakMap(), crewOf = lv => { if (!worn.has(lv)) worn.set(lv, within(() => crew(lv.g, FF('path').conductors(lv.g)))); return worn.get(lv); };
  // whoever has the work at a place of the map: for a step, the one who does it
  function doer(path, gone) {
    const w = (gone ? null : app.locate(path)) || app.locate(path, app.M.A) || app.locate(path, app.M.B); if (!w) return null; const { n, lv } = w; return [(n.kind === 'step' && lv.g.nodes.find(x => x.id === n.a.by)) || n, crewOf(lv)[n.id]];
  }
  const portrait = (path, gone) => { const w = doer(path, gone); return w ? art(...w) : ''; };
  // the colour of a stop, as on the map, and its number there
  const tint = path => { const w = doer(path); return !w || w[0].kind === 'step' ? '#4a5062' : hue(...w); };
  const bead = s => { const c = s.no && tint(s.id); return c ? `<i class="nr" style="--c:${c};--t:${contrast(c, '#ffffff') > 2.9 ? '#fff' : '#16171d'}">${esc(s.no)}</i>` : ''; };
  // the coin of what runs an agent, or of the model it thinks with
  function badge(name, id) {
    for (const lv of app.levels(app.side())) for (const c of Object.values(crewOf(lv))) for (const q of [c.runs, c.model]) if (q && (q.name === name || (id && q.id === id)) && q.mark) { const k = studio('art_'); return `<svg class="coin" viewBox="-14 -14 29 30" aria-hidden="true">${share(k, coin(k, q.mark, 0, 0, 13))}</svg>`; } return '';
  }
  // who does a step: somebody on the map, or somebody new, whose name is asked for next; at: the place on the map when it is not the one picked
  const whoField = (lv, by, at = '') => `<select data-k="by"${at && ` data-at="${esc(at)}"`}>${opts([['', tr`Nobody yet`], ...lv.g.nodes.filter(x => ![...FREE, 'step', 'item'].includes(x.kind)).map(x => [x.id, x.name])], by)}<optgroup label="${tr`Somebody new`}">${opts(Object.entries(NEWBY).map(([k, t]) => ['+' + k, t]), '')}</optgroup></select>`;
  const opts = (list, v) => list.map(([k, n]) => `<option value="${esc(k)}"${k === (v ?? '') ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const field = (label, html) => `<label class="f"><span>${label}</span>${html}</label>`, sel = (k, list, v) => `<select data-k="${k}">${opts(list, v)}</select>`;
  const clock = v => (v && Time.mins(v) > 0 ? say(Time.mins(v)) : bare(v));
  const inp = (k, v, ph = '', more = '') => `<input dir="auto" data-k="${k}" value="${esc(v || '')}" placeholder="${esc(ph)}" autocomplete="off" ${more}>`, bare = v => (v || '').replace(/\s*\?\s*$/, '');
  const REV = () => [['', tr`Nobody`], ['rule', tr`An automatic check`], ['model', tr`An AI check`], ['human', tr`A person signs off`]];
  const shut = () => `<button type="button" class="ib" data-do="close" aria-label="${tr`Close`}" title="${tr`Close`}">${icon('close')}</button>`;

  // Where the time of a step is written: on the step, on the `runs` line that starts it, or on the one line it hands on.
  // Writing it in a second place would count it twice.
  function clockOf(lv, n) {
    if (n.a.ct) return { x: n };
    const run = lv.g.links.find(l => l.to === n.id && l.type === 'runs'); if (run) return { x: run };
    const own = lv.g.links.filter(l => l.from === n.id && l.a.ct && l.type !== 'runs'); return own.length > 1 ? { many: own } : { x: own[0] || n };
  }
  const odds = l => l.a.p ?? l.a.rework, leads = (lv, l) => (l.type === 'rework' ? tr`back to ${bdi(name(lv, l.to))}` : tr`to ${bdi(name(lv, l.to))}`);
  const waitOf = (lv, n) => { if (n.a.wait) return { x: n }; const into = lv.g.links.filter(l => l.to === n.id && isFlow(l) && l.a.wait); return into.length > 1 ? { many: into } : { x: into[0] || n }; };

  function inspect() {
    const s = S.sel, id = JSON.stringify([s, S.view, S.edit]), act = document.activeElement;
    if (el.contains(act) && act.dataset.k && el.dataset.for === id) { late = true; return; } // do not pull a field from under a typing finger
    late = false; const at = el.dataset.for === id && el.contains(act) && [...act.attributes].find(x => /^data-/.test(x.name)), top = el.dataset.for === id ? el.scrollTop : 0; el.dataset.for = id;
    if (s.link) card2(s.link); else card1(s.node);
    el.scrollTop = top; if (at) { const n = el.querySelector(`[${at.name}="${CSS.escape(at.value)}"]`); if (n) n.focus({ preventScroll: true }); }
  }
  const status = (key, path) => { const pre = path.split('/').slice(0, -1), lv = pre.reduce((l, id) => l && l.inside[id], app.M.D); return app.pair() && lv && lv.status ? lv.status[key] : null; };
  const name = (lv, id) => (lv.g.nodes.find(x => x.id === id) || {}).name || id;

  // ---- a step ----
  function card1(path) {
    const w = app.locate(path), old = !w && app.locate(path, S.view === 'before' ? app.M.B : app.M.A); if (!w && !old) return app.select(null);
    const { n, lv, pre } = w || old, a = n.a, st = status('n:' + n.id, path), inn = pre && app.locate(pre.slice(0, -1), w ? undefined : app.M.A), free = !app.locked() && w, by = Object.fromEntries(lv.g.nodes.map(x => [x.id, x]));
    const head = `<header>${portrait(path, !w)}<div><strong>${bdi(n.name)}</strong><span class="muted">${[n.kind === 'step' && by[a.by] ? tr`Step by ${bdi(by[a.by].name)}` : KIND[n.kind], st && WAS[st], inn && tr`inside ${bdi(inn.n.name)}`].filter(Boolean).join(', ')}</span></div>${shut()}</header>`;
    if (S.edit && free) return edit1(w, head);
    const beat = st && (app.M.beats.find(b => b.key === path) || app.M.beats.find(b => b.id === path)), R = lv.R, m = Story.minutes(lv)[n.id], c = lv.inside[n.id], links = lv.g.links.filter(l => l.from === n.id || l.to === n.id), out = links.filter(l => l.from === n.id), into = links.filter(l => l.to === n.id && l.from !== n.id);
    const facts = [m && !FREE.includes(n.kind) ? tr`${say(m)} of work` : a.ct ? Story.works(a.ct) : '', a.wait ? Story.waits(a.wait) : '', a.review && REVIEW[a.review] ? spoken(REVIEW[a.review][0]) : '', +a.holders > 1 ? tr`${a.holders} people` : '', a.on ? tr`runs in ${iso((lv.g.zones.find(z => z.id === a.on) || {}).name || a.on)}` : '', a.as ? tr`logs in as ${iso(a.as)}` : '', a.api === 'none' ? tr`no way in for software` : '', a.cost ? tr`costs ${spoken(a.cost)}` : '', a.income ? tr`brings in ${spoken(a.income)}` : '', a.data ? tr`holds ${iso(spoken(a.data))} data` : '', R.guessed && [a.ct, a.wait, ...out.map(l => l.a.ct)].some(Time.guess) ? tr`times are guesses` : ''].filter(Boolean);
    const limits = a.limits || (n.kind === 'step' && by[a.by] ? by[a.by].a.limits : ''), shown = beat && w ? app.how.told(path) : [], news = beat ? beat.lines.filter(l => !shown.includes(l)) : [];
    const goes = l => {
      if (['hand', 'event'].includes(l.type)) return `${l.label ? bdi(cap(l.label)) : cap(tr`the work`)} <em>${tr`goes to ${bdi(name(lv, l.to))}`}</em>`;
      if (!['runs', 'assigns'].includes(l.type)) return `${esc(cap(Story.does(l, by)))}${l.label && ['money', 'wait', 'rework'].includes(l.type) ? ` <em>${leads(lv, l)}</em>` : ''}`;
      const to = by[l.to] || { a: {} }, who = by[to.a.by] || to; return `${cap(tr`gives work to ${bdi(who.name || l.to)}`)} <em>${[who !== to && bdi(to.name), l.label && bdi(l.label)].filter(Boolean).join(', ')}</em>`;
    };
    const comes = l => (BY[l.type] ? `${cap(BY[l.type])} ${bdi(name(lv, l.from))}${l.label ? ` <em>${bdi(l.label)}</em>` : ''}` : `${l.label ? bdi(l.label) : tr`gets work`} <em>${tr`from ${bdi(name(lv, l.from))}`}</em>`);
    const row = (l, mine) => `<li><button type="button" data-link="${esc(linkKey(l))}"><span>${mine ? goes(l) : comes(l)}</span>${icon('go')}</button></li>`, stop = x => `<li><button type="button" data-go="${esc(x.id)}"><span>${bdi(x.name)}${x.a.ct ? ` <em>${say(Time.mins(x.a.ct))}</em>` : ''}</span>${icon('go')}</button></li>`;
    const ways = n.kind === 'gate' ? out.filter(isWay) : [], who = n.kind === 'step' ? by[a.by] : n, ai = who && AGENTS.includes(who.kind) ? who : null, tasks = lv.g.nodes.filter(x => x.kind === 'step' && x.a.by === n.id && n.kind !== 'step');
    // a list, a program or a model is there for those who work with it, by an arrow or because it runs them
    const serves = lv.g.nodes.filter(x => ['runtime', 'model'].some(k => x.a[k] === n.id)), used = into.every(l => BY[l.type]) && !['person', 'role', 'step', ...AGENTS].includes(n.kind);
    // what holds for the agent holds wherever it works: what runs it and what it thinks with are shared with other jobs
    const shared = ai ? ['runtime', 'model'].map(k => [k, factsOf(lv.g)[ai.id][k], app.team.mates(pre + ai.id, k)]).filter(x => x[1]).map(([k, t, g]) => `<button type="button" class="chip" data-mates="${k}:${esc(g ? g.key : '')}"${g ? '' : ' disabled'}>${badge(t.name, t.id)}<span>${k === 'runtime' ? tr`Runs on` : tr`Thinks with`} <b>${bdi(t.name)}</b>${!g || !g.others ? '' : g.others > 1 ? `, ${tr`like ${g.others} other jobs`}` : `, ${tr`like 1 other job`}`}</span></button>`).join('') : '';
    el.innerHTML = `${head}${a.role ? `<p dir="auto">${esc(cap(a.role))}</p>` : ''}${ai && ai.a.goal ? `<p><span class="muted">${tr`Goal`}:</span> ${bdi(ai.a.goal)}</p>` : ''}
      ${facts.length || limits ? `<ul class="facts">${facts.map(f => `<li>${esc(f)}</li>`).join('')}${limits ? `<li class="warn">${Story.bounds(limits, bdi)}</li>` : ''}</ul>` : ''}
      ${beat && w && st === 'changed' && (beat.effect || news.length) ? `<div class="gist">${beat.effect ? `<b>${esc(beat.effect)}</b>` : ''}${news.map(l => `<div class="small">${esc(l)}</div>`).join('')}</div>` : ''}
      ${w ? app.how.card(path, free) : ''}${shared ? `<div class="shares">${shared}</div>` : ''}
      ${!w ? `<p>${S.view === 'before' ? tr`This step is new, so it is not in this version.` : tr`This step is gone in the later version.`}</p>` : ''}
      <div class="btns">${w && c && c.g.nodes.length ? `<button type="button" class="btn main" data-do="open">${icon(S.opened.has(path) ? 'outside' : 'inside')}${S.opened.has(path) ? tr`Close the map inside` : tr`Open the map inside`}</button>` : ''}
        ${free ? `<button type="button" class="btn${c ? '' : ' main'}" data-do="edit">${icon('pen')}${tr`Edit`}</button>${!tasks.length && !serves.length && !['end', 'store', 'knowledge', 'item'].includes(n.kind) ? `<button type="button" class="btn" data-do="next">${icon('plus')}${tr`Add what comes next`}</button>` : ''}${!a.drill && ![...FREE, 'store', 'knowledge', 'item', 'external'].includes(n.kind) ? `<button type="button" class="btn" data-do="inside">${icon('inside')}${tr`Draw what happens inside`}</button>` : ''}` : ''}${w && ai ? `<button type="button" class="btn" data-do="brief">${icon('copy')}${tr`Copy its brief`}</button>` : ''}
        ${!w && !app.locked() && S.view !== 'before' ? `<button type="button" class="btn main" data-do="restore">${tr`Put it back`}</button>` : ''}</div>
      ${ways.length ? `<h3>${tr`The ways out`}</h3><ul class="links">${ways.map(l => { const p = Time.share(odds(l)); return `<li><button type="button" data-link="${esc(linkKey(l))}"><span><strong>${p == null ? tr`Nobody knows how often` : cap(Story.often(p))}</strong>${Time.guess(odds(l)) ? ` <small class="muted">${tr`est.`}</small>` : ''} ${l.label ? `${bdi(l.label)} ` : ''}<em>${leads(lv, l)}</em></span>${icon('go')}</button></li>`; }).join('')}</ul>` : ''}${tasks.length ? `<h3>${tasks.length > 1 ? tr`Its steps` : tr`Its step`}</h3><ul class="links">${tasks.map(stop).join('')}</ul>` : ''}${!ways.length && out.length ? `<h3>${tasks.length ? tr`What it does besides` : tr`What it does`}</h3><ul class="links">${out.map(l => row(l, true)).join('')}</ul>` : ''}
      ${into.length || serves.length ? `<h3>${used ? tr`Who works with it` : tr`What it gets`}</h3><ul class="links">${into.map(l => row(l)).join('')}${serves.map(stop).join('')}</ul>` : ''}
      ${!links.length && !tasks.length && !serves.length && free && n.kind !== 'trigger' && lv.g.nodes.length > 1 ? `<h3>${tr`Not connected yet`}</h3>${field(tr`It comes after`, sel('after', [['', tr`Choose a step`], ...lv.g.nodes.filter(x => x.id !== n.id && x.kind !== 'end').map(x => [x.id, x.name])], ''))}` : ''}`;
  }
  // a program or a model by its name; those on the map, and a few that everybody knows, are offered
  const named = (lv, k, v, id) => { const list = T.named(lv.g, k), t = v && list.find(x => x.text === v), from = !v && factsOf(lv.g)[id][k]; return `<input dir="auto" data-k="${k}" value="${esc(t && t.label ? t.label : v || '')}" list="${k}s" placeholder="${from ? esc(from.name) : k === 'runtime' ? 'Claude Code' : 'Claude Opus'}" autocomplete="off"><datalist id="${k}s">${list.map(x => `<option value="${esc(x.label || x.text)}"></option>`).join('')}</datalist>`; };
  const guessBox = xs => (xs.some(x => x.a.ct || x.a.wait) ? `<label class="guess"><input type="checkbox" data-k="guess"${xs.some(x => Time.guess(x.a.ct) || Time.guess(x.a.wait)) ? ' checked' : ''}>${tr`These times are a guess`}</label>` : '');
  // how the job is done. With an agent that does several steps this holds for all of them, so the form says so
  function manner(w) {
    const { n, lv } = w, H = app.how, at = k => H.seat(w, k); if (n.kind !== 'step' && !AGENTS.includes(n.kind)) return ''; const ai = !!at('tools'), v = k => at(k).a[k] || '', shared = ['how', 'tools', 'instructions'].map(k => at(k)).find(x => x && x !== n && H.tasks(lv, x) > 1), how = H.lines(v('how'));
    return `${field(ai ? tr`What it goes through, one point on each line` : tr`What they go through, one point on each line`, `<textarea dir="auto" data-k="how" rows="${Math.max(3, how.split('\n').length + 1)}" placeholder="${tr`Is there a source?`}&#10;${tr`Does it say the same?`}">${esc(how)}</textarea>`)}
      ${ai ? field(tr`Everything it can open or use`, inp('tools', v('tools'), tr`web browser, mail (read only)`)) : ''}${field(ai ? tr`Its skill or instructions` : tr`Where this is written down`, inp('instructions', v('instructions'), ai ? 'skills/fact-check/SKILL.md' : 'https://'))}${shared ? `<p class="muted small">${tr`${bdi(shared.name)} does ${H.tasks(lv, shared)} steps. This holds for all of them.`}</p>` : ''}`;
  }
  function edit1(w, head) {
    const { n, lv } = w, a = n.a, actor = ![...FREE, 'step'].includes(n.kind), work = clockOf(lv, n), wait = waitOf(lv, n), many = list => list.map(l => `${say(Time.mins(l.a.ct || l.a.wait))} ${l.label ? iso(l.label) : tr`to ${iso(name(lv, l.to))}`}`).join(', '), ways = n.kind === 'gate' ? lv.g.links.filter(l => l.from === n.id && isWay(l)) : [];
    const sum = ways.reduce((s, l) => s + (Time.share(odds(l)) || 0), 0), open = ways.some(l => Time.share(odds(l)) == null), all = spoken(`${+(sum * 100).toFixed(1)}%`);
    el.innerHTML = `${head}
      ${field(tr`Name`, inp('name', n.name))}
      ${ways.length ? `<fieldset class="f"><legend>${tr`How often each way is taken`}</legend><div class="ways">${ways.map(l => `<label for="p-${esc(linkKey(l))}" dir="auto">${l.label ? `${esc(l.label)} ` : ''}<span class="muted">${leads(lv, l)}</span></label>${inp('p', bare(odds(l)), '40%', `id="p-${esc(linkKey(l))}" data-l="${esc(linkKey(l))}" inputmode="decimal"`)}`).join('')}</div><p class="${!open && Math.abs(sum - 1) > .005 ? 'why' : 'muted small'}">${open ? tr`Adds up to ${all} so far, the rest is not known` : Math.abs(sum - 1) > .005 ? tr`Adds up to ${all}, it should be ${spoken('100%')}` : tr`Adds up to ${all}`}</p></fieldset>` : ''}
      <div class="two">${field(tr`What it is`, sel('kind', KINDS.map(k => [k, KIND[k]]), n.kind))}${n.kind === 'end' ? field(tr`How it ended`, sel('status', [['done', tr`Done`], ['dropped', tr`Dropped`], ['aside', tr`Ends elsewhere`]], a.status || 'done')) : n.kind === 'step' && born.has(w.pre + a.by) ? field(tr`Who does it`, inp('doer', name(lv, a.by), tr`Bill reader`)) : n.kind === 'step' ? field(tr`Who does it`, whoField(lv, a.by)) : ['gate', 'trigger'].includes(n.kind) ? '' : field(tr`Checked by`, sel('review', REV(), a.review))}</div>
      ${FREE.includes(n.kind) ? '' : `<div class="two">${work.many ? `<div class="f"><span>${tr`Working time`}</span><p class="small muted">${esc(many(work.many))}. ${tr`Tap a line of this step to change it`}.</p></div>` : field(tr`Working time`, inp('ct', clock(work.x.a.ct), spoken('15 min')))}${wait.many ? `<div class="f"><span>${tr`Waiting before it`}</span><p class="small muted">${esc(many(wait.many))}</p></div>` : field(tr`Waiting before it`, inp('wait', clock(wait.x.a.wait), spoken('1 day')))}</div>${guessBox([work.x, wait.x].filter(Boolean))}`}
      ${AGENTS.includes(n.kind) ? `${field(tr`Its goal`, inp('goal', a.goal, tr`every bill is typed in, without mistakes`))}<div class="two">${field(tr`Runs on`, named(lv, 'runtime', a.runtime, n.id))}${field(tr`Thinks with`, named(lv, 'model', a.model, n.id))}</div>` : ''}
      ${['agent', 'model', 'supervisor'].includes(n.kind) ? field(tr`What it may not do alone`, inp('limits', a.limits, tr`never pays, only drafts`)) : ''}
      ${manner(w)}
      ${actor || n.kind === 'trigger' ? field(tr`In a few words`, inp('role', a.role, tr`what it does here`)) : ''}
      ${n.kind === 'role' ? field(tr`How many people`, inp('holders', a.holders, '1', 'inputmode="numeric"')) : ''}
      ${lv.g.zones.length && actor ? field(tr`Where it runs`, sel('on', [['', tr`Not said`], ...lv.g.zones.map(z => [z.id, z.name])], a.on)) : ''}
      <div class="btns"><button type="button" class="btn main" data-do="read">${icon('check')}${tr`Done`}</button><button type="button" class="btn" data-do="line">${icon('text')}${tr`Show in the text`}</button><button type="button" class="btn risk" data-do="delete">${icon('bin')}${tr`Delete`}</button></div>`;
  }

  // ---- a line from one step to another ----
  function card2(key) {
    const w = app.locateLink(key), old = !w && app.locateLink(key, S.view === 'before' ? app.M.B : app.M.A); if (!w && !old) return app.select(null);
    const { l, lv, pre } = w || old, a = l.a, free = !app.locked() && w, gate = (lv.g.nodes.find(x => x.id === l.from) || {}).kind === 'gate', who = lv.g.nodes.map(x => [x.id, x.name]), st = status('l:' + linkKey(l), pre + 'x'), p = Time.share(a.p);
    const facts = [gate ? (p == null ? tr`nobody knows how often` : Story.of(p, Story.unitOf(app.M.B.g))) : '', a.ct ? Story.works(a.ct) : '', a.wait ? Story.waits(a.wait) : '', l.type === 'rework' && (a.p ?? a.rework) ? (a.max ? tr`${spoken(bare(a.p ?? a.rework))} sent back, ${a.max} times at most` : tr`${spoken(bare(a.p ?? a.rework))} sent back`) : '', a.review && REVIEW[a.review] ? spoken(REVIEW[a.review][0]) : '', a.channel ? spoken(`by ${iso(a.channel)}`) : '', [a.ct, a.wait, a.p, a.rework].some(Time.guess) ? tr`a guess` : ''].filter(Boolean);
    const head = `<header><div><strong${l.label ? ' dir="auto"' : ''}>${esc(l.label || cap(SAY[VERB[l.type]] || l.type))}</strong><span class="muted">${bdi(name(lv, l.from))} ${SAY[VERB[l.type]] || l.type} ${bdi(name(lv, l.to))}${st ? `, ${WAS[st]}` : ''}</span></div>${shut()}</header>`;
    if (!w) { el.innerHTML = `${head}<p>${S.view === 'before' ? tr`This line is new, so it is not in this version.` : tr`This line is gone in the later version.`}</p>`; return; }
    if (!S.edit || !free) {
      el.innerHTML = `${head}${facts.length ? `<ul class="facts">${facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}${free ? `<div class="btns"><button type="button" class="btn main" data-do="edit">${icon('pen')}${tr`Edit`}</button><button type="button" class="btn" data-do="between">${icon('plus')}${tr`Put a step in between`}</button></div>` : ''}
        <ul class="links">${[l.from, l.to].map(id => `<li><button type="button" data-go="${esc(id)}"><span>${bdi(name(lv, id))} <em>${esc(KIND[(lv.g.nodes.find(x => x.id === id) || {}).kind] || '')}</em></span>${icon('go')}</button></li>`).join('')}</ul>`; return;
    }
    el.innerHTML = `${head}
      ${field(tr`What moves`, inp('label', l.label, tr`the approved bill`))}
      ${field(tr`How`, sel('verb', Object.values(VERB).map(v => [v, `${cap(SAY[v] || v)} (${tr(T.WHAT.verb[v])})`]), VERB[l.type]))}
      <div class="two">${field(tr`From`, sel('from', who, l.from))}${field(tr`To`, sel('to', who, l.to))}</div>
      <div class="two">${field(tr`Working time`, inp('ct', clock(a.ct), spoken('15 min')))}${field(tr`Waiting time`, inp('wait', clock(a.wait), spoken('1 day')))}</div>${guessBox([l])}
      <div class="two">${gate ? field(tr`How often`, inp('p', spoken(bare(a.p)), '40%', 'inputmode="decimal"')) : l.type === 'rework' ? field(tr`How many come back`, inp('p', spoken(bare(a.p ?? a.rework)), '10%', 'inputmode="decimal"')) : ''}${field(tr`Checked by`, sel('review', REV(), a.review))}</div>
      <div class="btns"><button type="button" class="btn main" data-do="read">${icon('check')}${tr`Done`}</button><button type="button" class="btn" data-do="line">${icon('text')}${tr`Show in the text`}</button><button type="button" class="btn risk" data-do="delete">${icon('bin')}${tr`Delete`}</button></div>`;
  }

  // ---- writing a field back into its line ----
  function refuse(f, why) { f.setAttribute('aria-invalid', 'true'); let p = f.parentElement.querySelector('.why'); if (!p) { p = document.createElement('p'); p.className = 'why'; p.setAttribute('role', 'alert'); f.after(p); } p.textContent = why; }
  // the first name somebody gives a new step also becomes its short id, so the text reads well
  function baptize(w, name) {
    if (!born.delete(w.path) || !/[a-z]{2}/i.test(name)) return; const { n, lv, pre } = w, used = usable(lv); used.delete(n.id); const id = T.freshId(used, name); if (id === n.id) return;
    if (S.sel && S.sel.node === w.path) { S.sel = { node: pre + id }; el.dataset.for = JSON.stringify([S.sel, S.view, S.edit]); app.marks(); }
    app.edit(files => { files[w.file] = T.setId(files[w.file], n.id, id); }, { key: `form:${w.path}:name` });
  }
  function setField(f, s = S.sel, done) {
    const k = f.dataset.k; if (!k || !s) return; const w = s.link ? app.locateLink(s.link) : app.locate(s.node); if (!w) return;
    const key = `form:${s.link || s.node}:${k}${f.dataset.l || ''}`, put = (line, fn, o = {}) => app.lines(w.file, L => { L[line - 1] = fn(L[line - 1]); }, { key, ...o }), x = w.l || w.n; let v = f.type === 'checkbox' ? f.checked : f.value.trim();
    if (k === 'name') { if (!v) return refuse(f, tr`It needs a name`); put(w.line, r => T.setName(r, v)); return done && baptize(w, v); }
    if (k === 'doer') { if (!v) return refuse(f, tr`Give it a name`); const p = w.lv.g.nodes.find(x => x.id === w.n.a.by); if (!p) return; put(p.line, r => T.setName(r, v)); return done && baptize({ ...w, n: p, path: w.pre + p.id }, v); }
    if (k === 'by' && v[0] === '+') {
      const kind = v.slice(1); f.outerHTML = `<input dir="auto" data-k="newby" data-kind="${kind}"${f.dataset.at ? ` data-at="${esc(f.dataset.at)}"` : ''} placeholder="${CALLED[kind]}" aria-label="${tr`Name`}" autocomplete="off">`;
      const box = $(`[data-k="newby"]${f.dataset.at ? `[data-at="${CSS.escape(f.dataset.at)}"]` : ''}`); if (box) box.focus(); return;
    }
    if (k === 'newby') { if (!v) return; const id = T.freshId(usable(w.lv), v); return app.lines(w.file, L => { L[w.line - 1] = T.setAttr(L[w.line - 1], 'by', id); enrol(w.lv, L, `${f.dataset.kind} ${id} "${v.replace(/"/g, "'")}"`); }, { key }); }
    if (k === 'label') return put(w.line, r => T.setLabel(r, v));
    if (k === 'kind') return put(w.line, r => T.setKind(r, v));
    if (k === 'after') return v && app.lines(w.file, L => L.push(`${v} -> ${w.n.id}`));
    if (k === 'verb' || k === 'from' || k === 'to') { put(w.line, r => (k === 'verb' ? T.setVerb(r, v) : T.setEnd(r, k, v))); const lv = app.fileLevel(app.side(), w.file), l = lv && lv.g.links.find(l => l.line === w.line); if (l) { S.sel = { link: app.pictureKey(w.pre, l) }; app.marks(); inspect(); } return; }
    if (['ct', 'wait', 'guess'].includes(k)) {
      const at = w.l ? { ct: { x }, wait: { x } } : { ct: clockOf(w.lv, x), wait: waitOf(w.lv, x) }, sure = !['ct', 'wait'].some(q => at[q].x && Time.guess(at[q].x.a[q])) && ['ct', 'wait'].some(q => at[q].x && at[q].x.a[q]);
      if (k === 'guess') return app.lines(w.file, L => { for (const q of ['ct', 'wait']) { const y = at[q].x; if (y && y.a[q]) L[y.line - 1] = T.setAttr(L[y.line - 1], q, bare(y.a[q]) + (v ? '?' : '')); } });
      const t = T.duration(within(() => Tongue.heard(v))); if (t == null) return refuse(f, tr`Write a time such as 15 min, 2 hours or 3 days`); return put(at[k].x.line, r => T.setAttr(r, k, t && t + (sure && !/\?\s*$/.test(v) ? '' : '?')));
    }
    if (k === 'p') { const t = T.portion(within(() => Tongue.heard(v))), y = f.dataset.l ? w.lv.g.links.find(l => linkKey(l) === f.dataset.l) : x; if (t == null) return refuse(f, tr`Write a share such as 40%`); return y && put(y.line, r => T.setAttr(y.a.rework != null ? T.setAttr(r, 'rework', '') : r, k, t && t + ((f.dataset.at || Time.guess(y.a.p ?? y.a.rework)) && t !== 'unknown' ? '?' : ''))); }
    // the short name when the map has a line for it, else the name itself
    if (k === 'runtime' || k === 'model') { const t = T.named(w.lv.g, k).find(x => (x.label || x.text).toLowerCase() === v.toLowerCase()); return put(w.line, r => T.setAttr(r, k, t ? t.text : v)); }
    if (['how', 'tools', 'instructions'].includes(k)) { const at = app.how.seat(w, k); return at && put(at.line, r => T.setAttr(r, k, k === 'how' ? app.how.text(v) : v)); }
    if (k === 'holders' && v && !/^\d+$/.test(v)) return refuse(f, tr`Write a number`);
    put(w.line, r => T.setAttr(r, k, v));
  }
  // A change is saved after the pointer or the Tab key has arrived, so the press that ends the typing still counts.
  let typing = 0, late = false, down = false; addEventListener('pointerdown', () => { down = true; }, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { down = false; }, true);
  const settled = fn => (down ? addEventListener('pointerup', () => setTimeout(fn), { once: true }) : setTimeout(fn)), LIVE = ['name', 'doer', 'label', 'role', 'limits', 'goal', 'how', 'tools', 'instructions'];
  el.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); const why = e.target.parentElement.querySelector('.why[role]'); if (why) why.remove(); if (LIVE.includes(e.target.dataset.k)) { clearTimeout(typing); const t = e.target, s = S.sel; typing = setTimeout(() => setField(t, s), 240); } });
  el.addEventListener('change', e => { clearTimeout(typing); const t = e.target, s = S.sel; settled(() => setField(t, s, true)); });
  el.addEventListener('focusout', e => { const empty = e.target.dataset.k === 'newby' && !e.target.value; settled(() => { if ((late || empty) && S.sel) inspect(); }); });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } if (e.key === 'Escape') { e.preventDefault(); if (S.edit) { S.edit = false; e.target.blur(); inspect(); } else { app.select(null); $('#surface').focus({ preventScroll: true }); } } });
  el.addEventListener('click', e => {
    const s = S.sel; if (!s) return; const w = s.link ? app.locateLink(s.link) : app.locate(s.node), old = !w && (s.link ? app.locateLink(s.link, app.M.A) : app.locate(s.node, app.M.A)), link = pressed(e, 'link'), go = pressed(e, 'go'), a = pressed(e, 'do'), mates = pressed(e, 'mates'), here = w || old; if (!here) return; if (mates) { const i = mates.indexOf(':'); return app.team.light(mates.slice(0, i), mates.slice(i + 1)); }
    if (link) { const l = here.lv.g.links.find(l => linkKey(l) === link); return l && app.select({ link: app.pictureKey(here.pre, l) }); }
    if (go) return app.select({ node: here.pre + go });
    const does = { close: () => app.select(null), edit: () => begin(), read: () => { S.edit = false; inspect(); }, how: () => begin('how'), line: () => app.panels.toLine(w.file, w.line, wide()), open: () => app.toggle(s.node), restore: () => restore(s.node), next: () => palette({ after: w }), between: () => palette({ on: w }), inside: () => inside(w), brief: () => hand(here), delete: () => { if (!s.link) return remove(w); app.select(null, { quiet: true }); app.lines(w.file, L => L.splice(w.line - 1, 1)); app.toast(tr`Line removed`, tr`Undo`, app.undo); } }[a]; if (does) does();
  });
  // to the form, with the cursor in the field that matters
  function begin(k) { S.edit = true; inspect(); if (!wide() && S.sheet === 'half') app.sheet('tall'); const f = k && $(`[data-k="${k}"]`, el); if (f) { f.focus({ preventScroll: false }); if (f.select) f.select(); } else el.scrollTop = 0; if (!wide()) stage.reveal(S.sel.node ? [S.sel.node] : ends(S.sel.link)); }

  // ---- adding, removing, going deeper ----
  const born = new Set(), ID = { trigger: 'start', end: 'done', gate: 'split', step: 'work', person: 'somebody', role: 'team', agent: 'bot', model: 'ai', supervisor: 'watch', external: 'partner', system: 'app', store: 'data', knowledge: 'know' };
  const NEW = lazy({ person: 'New person', role: 'New role', agent: 'AI helper', model: 'AI model', system: 'Software', store: 'Data store', knowledge: 'What people know', external: 'Outside party', step: 'New step', gate: 'A question?', end: 'Done', trigger: 'What starts it', supervisor: 'AI supervisor' });
  const GROUPS = () => [[tr`Who does it`, ['person', 'role', 'agent', 'external', 'supervisor']], [tr`What happens`, ['trigger', 'step', 'gate', 'end']], [tr`What they use`, ['system', 'store', 'knowledge', 'model']]];
  const usable = lv => new Set(lv.g.nodes.map(n => n.id).concat(lv.g.zones.map(z => z.id))), DOERS = ['person', 'role', 'agent', 'supervisor', 'external'], HINT = lazy({ trigger: 'an order, a mail, a date', gate: 'the work goes one way or the other', end: 'where the work ends', system: 'a program it works in', store: 'a place data lives', knowledge: 'what people know' }), NEWBY = lazy({ agent: 'AI agent', role: 'Person or team', external: 'Outside party', system: 'Software' }), CALLED = lazy({ agent: 'Bill reader', role: 'Bookkeeper', external: 'Supplier', system: 'Payment system' });
  // a decision with nothing said yet starts with yes, then no; one that so far only sends work back with a no goes on with yes
  const answer = ({ n, lv }) => { const said = lv.g.links.filter(l => l.from === n.id && isWay(l)).map(l => l.label.toLowerCase()), [yes, no] = [tr`yes`, tr`no`], only = (...w) => said.length === 1 && w.includes(said[0]); return !said.length || only('no', no) ? yes : only('yes', yes) ? no : tr`another way`; };
  function palette(where = {}) {
    if (app.locked()) return app.refuse(); const { after, on } = where, d = $('#palette'), lv = (after || on || {}).lv || app.side(), empty = !lv.g.nodes.length;
    const no = k => (on && ['end', 'trigger'].includes(k)) || (after && k === 'trigger'), flows = n => [...FREE, 'step'].includes(n.kind) || lv.g.links.some(l => isFlow(l) && [l.from, l.to].includes(n.id)), near = after ? lv.g.nodes.filter(n => n.id !== after.n.id && n.kind !== 'trigger' && flows(n) && !lv.g.links.some(l => l.from === after.n.id && l.to === n.id)) : [];
    // a map written in steps goes on in steps, each done by somebody; one of hand-overs between people goes on with people
    const stepwise = empty || lv.g.nodes.some(n => n.kind === 'step'), doers = lv.g.nodes.filter(n => DOERS.includes(n.kind) || (n.kind !== 'step' && lv.g.nodes.some(s => s.a.by === n.id))), pick = (k, v, svg, t, small) => `<button type="button" data-${k}="${esc(v)}">${svg}${t}<small>${small}</small></button>`;
    const groups = !stepwise ? GROUPS() : [[tr`Or`, empty ? ['trigger'] : ['gate', 'end', 'trigger']], ...(empty ? [] : [[tr`What it uses`, ['system', 'store', 'knowledge']]])];
    d.innerHTML = `<div class="dlg"><header><h2>${after ? tr`After ${bdi(after.n.name)}` : on ? tr`A step in between` : empty ? tr`The first step` : tr`Add to the map`}</h2><button type="button" class="ib" data-x aria-label="${tr`Close`}" title="${tr`Close`}">${icon('close')}</button></header>
      ${near.length ? field(tr`Connect to a step that is there`, `<select id="there">${opts([['', tr`Choose a step`], ...near.map(n => [n.id, n.name])], '')}</select>`) : ''}${near.length ? `<h3>${tr`Or add a new one`}</h3>` : ''}
      ${stepwise ? `<h3>${tr`A step, done by`}</h3><div class="kinds">${doers.map(n => pick('doer', n.id, art(n, crewOf(lv)[n.id]), bdi(n.name), KIND[n.kind])).join('')}${Object.entries(NEWBY).map(([k, t]) => pick('new', k, art({ kind: k, a: {} }), t, k === 'agent' ? tr`New, for one job` : tr`New`)).join('')}</div>` : ''}
      ${groups.map(([t, ks]) => `<h3>${t}</h3><div class="kinds">${ks.filter(k => !no(k)).map(k => pick('kind', k, art({ kind: k, a: {} }), KIND[k], esc((stepwise && HINT[k]) || tr(T.WHAT.kind[k])))).join('')}</div>`).join('')}</div>`;
    d.onclick = e => { if (e.target === d || e.target.closest('[data-x]')) return d.close(); const k = pressed(e, 'kind'), by = pressed(e, 'doer'), kind = pressed(e, 'new'); if (!k && !by && !kind) return; d.close(); if (k) place(k, where); else place('step', where, by ? { by } : { kind }); };
    d.onchange = e => { if (e.target.id !== 'there' || !e.target.value) return; const to = e.target.value; d.close(); app.lines(after.lv.file, L => L.push(`${after.n.id} -> ${to}${after.n.kind === 'gate' ? ` "${answer(after)}" p: unknown` : ''}`)); app.toast(tr`Connected`, tr`Undo`, app.undo); };
    d.showModal(); d.scrollTop = 0;
  }
  // somebody new stands with the others, above the steps; L: the lines of the map, all of them where they were so far
  function enrol(lv, L, line, i = L.length) {
    const [team, work] = [false, true].map(q => lv.g.nodes.filter(n => [...FREE, 'step'].includes(n.kind) === q).map(n => n.line)), at = team.length ? Math.max(...team) : work.length ? Math.min(...work) - 1 : i;
    L.splice(at, 0, line, ...(team.length ? [] : ['']));
  }
  // who: { by: a participant that is there } or { kind: of a new one }, for a step
  function place(kind, { after, on } = {}, who) {
    const lv = (after || on || {}).lv || app.side(), used = usable(lv), id = T.freshId(used, ID[kind] || kind), pre = (after || on || {}).pre || '', data = ['store', 'knowledge'].includes(kind) || (kind === 'system' && after && after.n.kind === 'step'), first = who && !lv.g.nodes.length; used.add(id);
    const by = who && (who.by || T.freshId(used, ID[who.kind])), line = `${kind} ${id} "${NEW[kind] || KIND[kind]}"${by ? `  by: ${by}` : ''}${kind === 'end' ? ' status: done' : ''}`;
    app.aside(); S.sel = { node: pre + id }; S.edit = true; born.add(pre + id); if (who && who.kind) born.add(pre + by);
    app.lines(lv.file, L => {
      // the old line now ends at the new step, and what it said about the way stays with it
      const cut = (l, to) => { L[l.line - 1] = T.setEnd(L[l.line - 1], 'to', id); L.splice(l.line, 0, `${id} -> ${to}`); };
      if (on) cut(on.l, on.l.to);
      else if (after) {
        const outs = lv.g.links.filter(l => l.from === after.n.id && isFlow(l) && l.type !== 'calls'), gate = after.n.kind === 'gate';
        if (data) L.push(`${after.n.id} reads ${id}`); else if (gate) L.splice(outs.length ? outs[outs.length - 1].line : L.length, 0, `${after.n.id} -> ${id} "${answer(after)}" p: unknown`); else if (outs.length === 1 && kind !== 'end') cut(outs[0], outs[0].to); else L.push(`${after.n.id} ${after.n.kind === 'trigger' ? 'starts' : '->'} ${id}`);
      }
      const nodes = lv.g.nodes, near = after || (on && { n: nodes.find(n => n.id === on.l.from) }), i = near ? near.n.line : nodes.length ? Math.max(...nodes.map(n => n.line)) : L.length; L.splice(i, 0, line);
      // a first step gets something that starts it
      if (first) { L.splice(i, 0, `trigger start "${NEW.trigger}"`); L.push('', `start starts ${id}`); }
      if (who && who.kind) enrol(lv, L, `${who.kind} ${by} "${NEW[who.kind]}"`, i);
    }, { show: [pre + id], near: .7 });
    app.select({ node: pre + id }, { quiet: true, edit: wide() ? 'name' : true });
  }
  function remove(w) {
    const { n, lv } = w, L0 = lv.g.links, ins = L0.filter(l => l.to === n.id), outs = L0.filter(l => l.from === n.id && isFlow(l)), flowIn = ins.filter(isFlow), back = ins.filter(l => l.type === 'rework' && l.from !== n.id), kind = id => (lv.g.nodes.find(x => x.id === id) || {}).kind;
    app.select(null, { quiet: true });
    app.lines(w.file, L => {
      // one way out: close the gap instead of cutting the run in two. Work that was sent back to it then goes back to the step after it
      const heal = outs.length === 1 && outs[0].to !== n.id && n.kind !== 'gate' ? [...flowIn, ...(kind(outs[0].to) === 'step' ? back : [])] : [], drop = new Set([n.line, ...L0.filter(l => l.from === n.id || l.to === n.id).filter(l => !heal.includes(l)).map(l => l.line)]);
      for (const l of heal) if (l.from === outs[0].to || L0.some(x => x !== l && x.from === l.from && x.to === outs[0].to && x.type === l.type)) drop.add(l.line); else L[l.line - 1] = T.setEnd(L[l.line - 1], 'to', outs[0].to);
      for (const x of lv.g.nodes) if (x.a.by === n.id) L[x.line - 1] = T.setAttr(L[x.line - 1], 'by', '');
      for (const l of L0) if (l.a.via === n.id && !drop.has(l.line)) L[l.line - 1] = T.setAttr(L[l.line - 1], 'via', '');
      const keep = L.filter((_, i) => !drop.has(i + 1)); L.length = 0; L.push(...keep);
    });
    app.toast(tr`${iso(n.name)} removed`, tr`Undo`, app.undo);
  }
  function restore(path) {
    const o = app.locate(path, app.M.A), pre = path.split('/').slice(0, -1), lv = pre.reduce((l, id) => l && l.inside[id], app.M.B); if (!o || !lv) return; const ids = new Set(lv.g.nodes.map(n => n.id)), src = (has(app.was().files, o.file) || '').split('\n');
    app.select(null, { quiet: true }); app.lines(lv.file, L => { const i = lv.g.nodes.length ? Math.max(...lv.g.nodes.map(n => n.line)) : L.length; L.splice(i, 0, src[o.line - 1]); for (const l of o.lv.g.links) if ((l.from === o.n.id && ids.has(l.to)) || (l.to === o.n.id && ids.has(l.from))) L.push(src[l.line - 1]); }); app.toast(tr`${iso(o.n.name)} is back`, tr`Undo`, app.undo);
  }
  // the map inside is about the same thing as the one around it, in the same language
  const same = g => { const [one, many] = [g.unit || runs()[0], g.units || runs()[1]]; return `${g.language ? `language: ${g.language}\n` : ''}unit: ${one}${many !== one && (g.units || g.language) ? ` / ${many}` : ''}\n`; };
  function inside(w) {
    const { n } = w, m = app.cur(); let f = `${n.id}.flow`, k = 2; while (has(m.files, f) != null) f = `${n.id}-${k++}.flow`;
    const who = n.kind === 'step' ? (n.a.by && w.lv.g.nodes.find(x => x.id === n.a.by)) || { kind: 'role', id: 'worker', name: tr`Who does it` } : n;
    S.sel = null; S.opened.add(w.path); S.at = w.path;
    const own = factsOf(w.lv.g)[who.id] || {}; let line = `${who.kind} ${who.id} "${who.name}"`; for (const k of ['runtime', 'model']) if (own[k]) line = T.setAttr(line, k, own[k].name); if (who.a && who.a.limits) line = T.setAttr(line, 'limits', who.a.limits);
    app.edit(files => { files[f] = `title: ${tr`Inside ${n.name}`}\n${same(w.lv.g)}\n${line}\n\ntrigger start "${tr`Work arrives`}"\nstep first "${tr`First step`}"  by: ${who.id}\nend done "${tr`Ready for the next step`}"  status: done\n\nstart starts first\nfirst -> done "${tr`the result`}"\n`; const L = files[w.file].split('\n'), up = w.file.split('/').slice(0, -1).map(() => '../').join(''); L[w.line - 1] = T.setAttr(L[w.line - 1], 'drill', (up || './') + f); files[w.file] = L.join('\n'); }, { anchor: w.path, show: [w.path] });
    app.toast(tr`This is the map inside. Add its steps`);
  }

  // everything one agent has to know, ready to paste where it runs
  function hand({ n, lv }) { const id = n.kind === 'step' ? n.a.by : n.id; app.copy(brief(read(lv), id).text, tr`Brief copied. Give it to the agent`); }

  return { inspect, palette, begin, setField, whoField, art, portrait, badge, bead, tint, KIND, WAS };
}
