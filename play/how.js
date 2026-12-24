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
    if (app.live) { const p = N.join(dir, l.file); return p.startsWith('..') ? '' : `file/${p.split('/').map(encodeURIComponent).join('/')}`; }
    return S.home ? online(l, { root: S.home.root, dir: `${S.home.dir || ''}/${dir}` }).href : '';
  }
  const link = l => (l.at ? `<a href="${esc(l.at)}" target="_blank" rel="noopener noreferrer">${icon('book')}<span>${bdi(l.name)}</span>${icon('out')}</a>` : `<span class="as">${icon('book')}<span>${bdi(l.file || l.name)}</span></span>`);

  // everything about the way of working at a place of the map; null when nobody works there
  function read(path) {
    const w = app.locate(path); if (!w) return null; const { n, lv, file } = w, who = n.kind === 'step' ? lv.g.nodes.find(x => x.id === n.a.by) : n, ai = !!who && AGENTS.includes(who.kind); if (!ai && n.kind !== 'step') return null;
    const f = of(lv, n.id); return { lv, pre: w.pre, who, ai, way: f.way || [], uses: f.uses, links: (f.links || []).map(l => ({ ...l, at: reach(l, file) })) };
  }
  const asks = way => way.length > 0 && way.every(p => p.question), points = (way, n = way.length) => `<ol class="way">${way.slice(0, n).map(p => `<li dir="auto">${esc(p.text)}</li>`).join('')}</ol>`;
  const tool = (t, h, press) => { const s = `${icon(shape(t, h.lv))}<span>${bdi(t.name)}${note(t) ? ` <em>${esc(note(t))}</em>` : ''}</span>`; return `<li>${t.id && press ? `<button type="button" data-go="${esc(t.id)}">${s}</button>` : `<span class="as">${s}</span>`}</li>`; };
  function kit(h, press) {
    const u = h.uses, all = u ? u.all : []; if (!u) return '<p class="muted">Not on the map yet</p>';
    return `${all.length ? `<ul class="kit">${all.map(t => tool(t, h, press)).join('')}</ul>` : `<p class="muted">${u.said === 'none' ? 'Nothing. It works with what it gets' : 'Nobody knows yet'}</p>`}${all.length && u.said === 'unknown' ? '<p class="muted">Nobody knows yet what else</p>' : ''}`;
  }
  // the part of a card that says it all; `free` when the person can fill in what is missing
  function card(path, free) {
    const h = read(path); if (!h || !(h.ai || h.way.length || h.links.length)) return '';
    if (!h.way.length && !h.links.length && !h.uses) return free ? `<div class="unsaid"><p>The map does not say how ${bdi(h.who.name)} does this: what it checks, what it can use and which skill it follows.</p><button type="button" class="btn" data-do="how">${icon('pen')}Say how</button></div>` : '';
    return `<section class="how">${h.way.length ? `<h3>${asks(h.way) ? 'What it checks' : 'How it is done'}</h3>${points(h.way)}` : ''}${h.ai ? `<h3>What it can use</h3>${kit(h, true)}` : ''}${h.links.length ? `<h3>${h.links.every(l => l.skill) ? (h.links.length > 1 ? 'Its skills' : 'Its skill') : 'Its instructions'}</h3><ul class="kit">${h.links.map(l => `<li>${link(l)}</li>`).join('')}</ul>` : ''}</section>`;
  }
  // the same in a few lines, for somebody on the way; all of it after a press on "more"
  function short(path, all) {
    const h = read(path); if (!h || !(h.way.length || h.links.length || (h.uses && (h.uses.said || h.uses.all.length)))) return ''; const n = all || h.way.length < 5 ? h.way.length : 3, rest = h.way.length - n;
    return `<section class="how">${h.way.length ? `${points(h.way, n)}${rest ? `<button type="button" class="link" data-f="all">${rest} more</button>` : ''}` : ''}${(h.ai && h.uses) || h.links.length ? `<div class="row">${h.ai && h.uses ? kit(h) : ''}${h.links.length ? `<ul class="kit">${h.links.map(l => `<li>${link(l)}</li>`).join('')}</ul>` : ''}</div>` : ''}</section>`;
  }

  // Where a fact about the way of working is written: on the step when it says so itself, else on the line of the agent that does
  // it. What an agent can use always stands with the agent.
  function seat({ n, lv }, k) {
    const who = n.kind === 'step' && lv.g.nodes.find(x => x.id === n.a.by), ai = who && AGENTS.includes(who.kind); if (n.kind !== 'step' || (k !== 'tools' && (n.a[k] || !ai))) return k === 'tools' && !AGENTS.includes(n.kind) ? null : n;
    return !ai ? null : k === 'tools' || who.a[k] || tasks(lv, who) === 1 ? who : n;
  }
  const tasks = (lv, who) => lv.g.nodes.filter(x => x.kind === 'step' && x.a.by === who.id).length;
  // `how:` as people type it, one point on each line, and back
  const lines = v => P.points(v).map(p => p.text).join('\n'), text = v => v.split('\n').map(s => s.trim()).filter(Boolean).reduce((s, p) => (s ? `${s}${/[?\u061f\uff1f]$/.test(s) ? ' ' : '; '}${p}` : p), '');
  return { card, short, read, seat, tasks, lines, text };
}
