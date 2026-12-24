// How a job is done: what somebody goes through, what they can open or use, and where their skill is written down. The card of a
// step and the walk both show it from here, and the form asks here which line of the map a fact about it belongs to.
function createHow(app) {
  const { S, N, P } = app, { facts, online, AGENTS } = P, known = new WeakMap(), of = (lv, id) => { if (!known.has(lv)) known.set(lv, facts(lv.g)); return known.get(lv)[id] || {}; };
  // what a tool looks like: by what it is on the map, else by the words in its name
  const SHAPE = { store: 'data', knowledge: 'book', external: 'team' }, WORDS = [['find', /search|look ?up/i], ['globe', /brows|web|internet|site/i], ['mail', /mail|inbox|message|chat|sms/i], ['image', /image|picture|photo|video|draw|design/i], ['time', /calendar|schedul/i], ['data', /data|table|sheet|record|crm|list|issues/i], ['new', /file|folder|doc|pdf|drive|note/i], ['text', /code|terminal|shell|script/i]];
  const shape = (t, lv) => { const n = t.id && lv.g.nodes.find(n => n.id === t.id); return (n && SHAPE[n.kind]) || (WORDS.find(([, r]) => r.test(t.name)) || ['tool'])[0]; };
  // "read only" says more than the arrow that it reads
  const note = t => t.note || (t.how || []).filter(h => h !== 'uses').join(', ');

  // A file beside the map opens from this computer when the page is linked to it, or from where the maker of the page said that the
  // maps stand on the web. The map itself can only name an https address: it may come from a stranger.
  function reach(l, file) {
    const dir = file.replace(/[^/]*$/, ''); if (l.href || !l.file) return l.href;
    return app.live ? `file?path=${encodeURIComponent(N.join(dir, l.file))}` : S.home ? online(l, { root: S.home.root, dir: `${S.home.dir || ''}/${dir}` }).href : '';
  }

  // everything about the way of working at a place of the map, or of another version of it; null when nobody works there
  function read(path, top) {
    const w = app.locate(path, top); if (!w) return null; const { n, lv, file } = w, who = n.kind === 'step' ? lv.g.nodes.find(x => x.id === n.a.by) : n, ai = !!who && AGENTS.includes(who.kind); if (!ai && n.kind !== 'step') return null;
    const f = of(lv, n.id); return { n, lv, who, ai, way: f.way || [], uses: f.uses, links: (f.links || []).map(l => ({ ...l, at: reach(l, file) })) };
  }
  // The same in the earlier version, to mark what is new about it and what is gone. When somebody else does the job now, that is the news.
  const earlier = (h, path, all) => { const o = h && app.pair() && (all || S.view !== 'before') ? read(path, app.M.A) : null; return o && (o.who || {}).id === (h.who || {}).id ? o : null; };
  // One list out of two, with what is gone where it stood: [[entry, 'added' | 'removed' | '']]. What was not said before is no news.
  function merge(now, was, key, none) {
    const old = was.map(key), cur = now.map(key), out = now.map(x => [x, (old.length || none) && !old.includes(key(x)) ? 'added' : '']);
    old.forEach((k, i) => { if (cur.includes(k)) return; const at = out.findLastIndex(([x]) => old.indexOf(key(x)) > -1 && old.indexOf(key(x)) < i); out.splice(at + 1, 0, [was[i], 'removed']); });
    return out;
  }
  function list(h, o, k) {
    if (k === 'uses') return merge(h.uses ? h.uses.all : [], o && h.uses && o.uses ? o.uses.all : [], t => `${P.same(t.name)} ${note(t)}`, o && o.uses && o.uses.said === 'none');
    // a job that was described without a skill had none
    return k === 'way' ? merge(h.way, o && h.way.length ? o.way : [], p => p.text) : merge(h.links, o ? o.links : [], l => l.file || l.href || l.name, o && (o.way.length || o.uses));
  }
  const NONE = { none: 'Works only with what it gets', unknown: 'Nobody knows yet what it can use' };
  const asks = way => way.length > 0 && way.every(p => p.question), said = m => (m ? `<span class="sr">${m === 'added' ? 'New: ' : 'Gone: '}</span>` : ''), sign = m => (m ? mark(m) : ''), cl = (m, more = '') => (m || more ? ` class="${[more, m].filter(Boolean).join(' ')}"` : '');
  const points = l => `<ol class="way">${l.map(([p, m]) => `<li dir="auto"${cl(m)}>${said(m)}${esc(p.text)}</li>`).join('')}</ol>`;
  const link = ([l, m]) => (l.at && m !== 'removed' ? `<a${cl(m)} href="${esc(l.at)}" target="_blank" rel="noopener noreferrer">${sign(m)}${icon('book')}<span>${bdi(l.name)}</span>${icon('out')}</a>` : `<span${cl(m, 'as')}>${sign(m)}${icon('book')}<span>${bdi(l.file || l.name)}</span></span>`);
  const tool = ([t, m], h, still) => { const s = `${sign(m)}${icon(shape(t, h.lv))}<span>${bdi(t.name)}${note(t) ? ` <em>${esc(note(t))}</em>` : ''}</span>`; return `<li>${t.id && m !== 'removed' && !still ? `<button type="button"${cl(m)} data-go="${esc(t.id)}">${s}</button>` : `<span${cl(m, 'as')}>${s}</span>`}</li>`; };
  // the part of a card that says it all; `free` when the person can fill in what is missing
  function card(path, free) {
    const h = read(path), o = earlier(h, path); if (!h || !(h.ai || h.way.length || h.links.length)) return '';
    if (!h.way.length && !h.links.length && !h.uses) return free ? `<div class="unsaid"><p>The map does not say how ${bdi(h.who.name)} does this: what it checks, what it can use and which skill it follows.</p><button type="button" class="btn" data-do="how">${icon('pen')}Say how</button></div>` : '';
    const u = h.uses, can = list(h, o, 'uses'), skill = h.links.every(l => l.skill);
    return `<section class="how">${h.way.length ? `<h3>${asks(h.way) ? 'What it checks' : 'How it is done'}</h3>${points(list(h, o, 'way'))}` : ''}
      ${h.ai ? `<h3>What it can use</h3>${u && can.length ? `<ul class="kit">${can.map(t => tool(t, h)).join('')}</ul>` : ''}${!u ? '<p class="muted">Not on the map yet</p>' : !u.all.length ? `<p class="muted">${NONE[u.said]}</p>` : u.said === 'unknown' ? '<p class="muted">Nobody knows yet what else</p>' : ''}` : ''}
      ${h.links.length ? `<h3>${!skill ? 'Its instructions' : h.links.length > 1 ? 'Its skills' : 'Its skill'}</h3><ul class="kit">${list(h, o, 'links').map(l => `<li>${link(l)}</li>`).join('')}</ul>` : ''}</section>`;
  }
  // the same in a few lines, for somebody on the way; every point after a press on "more". What is only an arrow on the map stays with
  // the arrows, which the card tells by itself.
  function short(path, all) {
    const h = read(path), o = earlier(h, path), u = h && h.ai && h.uses, can = u ? list(h, o, 'uses').filter(([t]) => !t.how || t.note) : [], tells = can.length || (u && u.said && u.said !== 'listed'); if (!h || !(tells || h.way.length || h.links.length)) return '';
    const way = list(h, o, 'way'), n = all || way.length < 5 ? way.length : 3, end = [way.length - n && `<button type="button" class="link" data-f="all">${way.length - n} more</button>`, ...list(h, o, 'links').map(link)].filter(Boolean);
    return `<section class="how">${tells ? `<p class="can">${can.length ? `<span class="k">Can use</span>${can.map(([t, m]) => `<span${cl(m, 't')}>${sign(m)}${icon(shape(t, h.lv))}<span>${bdi(t.name)}${note(t) ? ` <em>${esc(note(t))}</em>` : ''}</span></span>`).join('')}` : ''}${u.said !== 'listed' && u.said ? `<span class="k">${can.length ? 'and nobody knows yet what else' : NONE[u.said]}</span>` : ''}</p>` : ''}${way.length ? points(way.slice(0, n)) : ''}${end.length ? `<div class="row">${end.join('')}</div>` : ''}</section>`;
  }
  // Only what is new and what is gone, for the story of a change; and the lines of that story, which the marks say as well.
  const LINE = { uses: 'tools', way: 'how', links: 'instructions' };
  function news(path) {
    const h = read(path, app.M.B), o = earlier(h, path, true); if (!o) return ''; const only = k => list(h, o, k).filter(([, m]) => m), can = only('uses').filter(([t]) => !t.how || t.note), way = only('way'), to = only('links');
    return can.length || way.length || to.length ? `<div class="how">${can.length ? `<ul class="kit">${can.map(t => tool(t, h, true)).join('')}</ul>` : ''}${way.length ? points(way) : ''}${to.length ? `<ul class="kit">${to.map(l => `<li>${link(l)}</li>`).join('')}</ul>` : ''}</div>` : '';
  }
  function told(path, all) {
    const h = read(path, app.M.B), o = earlier(h, path, all); if (!o) return [];
    return Object.entries(LINE).filter(([k]) => list(h, o, k).some(([, m]) => m)).flatMap(([, k]) => [...(h.who ? [[o.who, h.who]] : []), ...(h.who === h.n ? [] : [[o.n, h.n]])].flatMap(([a, b]) => app.Story.manner({ [k]: a.a[k] }, { [k]: b.a[k] })));
  }

  // Where a fact about the way of working is written: on the step when it says so itself, else on the line of the agent that does
  // it. What an agent can use always stands with the agent.
  function seat({ n, lv }, k) {
    const who = n.kind === 'step' && lv.g.nodes.find(x => x.id === n.a.by), ai = who && AGENTS.includes(who.kind); if (n.kind !== 'step' || (k !== 'tools' && (n.a[k] || !ai))) return k === 'tools' && !AGENTS.includes(n.kind) ? null : n;
    return !ai ? null : k === 'tools' || who.a[k] || tasks(lv, who) === 1 ? who : n;
  }
  const tasks = (lv, who) => lv.g.nodes.filter(x => x.kind === 'step' && x.a.by === who.id).length;
  // `how:` as people type it, one point on each line, and back
  const lines = v => P.points(v).map(p => p.text).join('\n'), text = v => app.Story.inOne(v.split('\n').map(s => s.trim()).filter(Boolean));
  return { card, short, news, told, seat, tasks, lines, text, shape, note };
}
