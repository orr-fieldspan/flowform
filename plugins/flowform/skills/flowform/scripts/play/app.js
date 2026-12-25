// The live editor: one map, the version before it, and everything a person can do to them. This file holds what is on the
// table and passes it round; the parts (panels, team, form, trip, run, tour, maps, talk) each get `app`.
(() => {
const data = JSON.parse($('#data').textContent), N = FF('nest'), T = FF('text'), P = FF('parse'), Time = FF('time'), Story = tongued(FF('story')), A = FF('api'), { linkKey } = P, STOP = { before: 0, changes: .5, after: 1 };

// ---- what is on the table ----
// a version is { files: { name: text }, main }. `before` is the map to compare with; without one, the map as it was opened.
// `pending` is a suggestion the person has not decided on yet. `rows` to `bare` are about its words in other languages (tongues.js).
const S = { id: null, own: false, title: '', before: null, start: null, after: null, home: null, pending: null, said: null, rows: [], same: [], first: '', last: '', bare: [], view: 'after', opened: new Set(), at: '', tab: 'flow', sheet: 'low', sel: null, edit: false, beat: null, file: null, doc: 0, legend: null };
let M = null, past = [], future = [], lastKey = '', lastAt = 0;
const now = () => S.pending || S.after, was = () => (S.pending ? S.after : S.before || S.start), safe = (f, or) => { try { return f(); } catch (e) { console.warn('flowform:', e.message); return or; } };
const { load } = A;
function model() {
  const a = load(was()), b = load(now()), same = M && M.D.from === a.lv && M.B === b.lv, D = same ? M.D : N.compare(a.lv, b.lv), none = { now: '', about: '', gain: '', gaps: '', kept: '', first: '', lost: '' }, seen = {}; let beats = null, ends = null; settle(b.lv.g);
  // of the version before, the way counts that goes like the usual one of now, so that the page compares like with like
  M = { A: same ? M.A : { ...a.lv, R: Time.against(a.lv.R, b.lv.R) }, B: b.lv, D, errors: { before: a.errors, after: b.errors }, seen, h: { A: none, B: none }, get beats() { return (beats ??= pair() ? safe(() => Story.change(D), []) : []); }, get ends() { return (ends ??= pair() ? safe(() => Story.outcomes(b.lv, a.lv), []) : []); } };
  M.h = { A: safe(() => Story.headline(M.A), none), B: safe(() => Story.headline(b.lv, pair() ? a.lv : null), none) };
}
// is there an earlier version worth showing? An empty map is no version.
const pair = () => !!(M && M.A.g.nodes.length && M.B.g.nodes.length && (S.before || S.pending || M.D.changes.length));
// one picture with both versions in it, or a single one
const linked = () => pair() && M.D.changes.length > 0 && (S.view === 'changes' || !!(S.pending || S.before));
const old = () => S.view === 'before' && pair(), side = () => (old() ? M.A : M.B), cur = () => (old() ? was() : now());
// the map as it was opened, and the map a suggestion is compared with, are there to be compared, not changed
const locked = () => old() && (!S.before || !!S.pending || S.id === 'live'), refuse = () => toast(S.pending ? tr`Keep or discard the suggestion first` : S.before ? tr`This is the version to compare with. Go to ${words()[2]} to change the map` : tr`This is the map as you opened it. Go to Now to change it`);
const today = () => ['as-is', undefined, ''].includes(M.A.g.state), planned = () => ['proposed', undefined, ''].includes(M.B.g.state);
const words = () => (S.pending ? [tr`Now`, tr`Changes`, tr`Suggested`] : S.before ? [today() ? tr`Today` : tr`Before`, tr`Changes`, planned() ? tr`Proposed` : tr`After`] : [tr`As opened`, tr`Changes`, tr`Now`]);
// the first and the last of them as sentences
const shown = () => (S.pending ? [tr`This is the map now`, tr`This is the suggested way`] : S.before ? [today() ? tr`This is today` : tr`This is how it was before`, planned() ? tr`This is the proposed way` : tr`This is the new way`] : [tr`This is the map as you opened it`, tr`This is the map now`]);
// what cannot be read and what to look at, for the version on screen
function look(v = old() ? 'before' : 'after') {
  if (M.seen[v]) return M.seen[v]; const lv = v === 'before' ? M.A : M.B, m = v === 'before' ? was() : now(), on = { lv, errors: M.errors[v] }, inner = f => { const l = fileLevel(lv, f); return l && l !== lv ? l.g.title || f : ''; };
  return (M.seen[v] = { errors: safe(() => A.unreadable(m, on), []), notes: lv.g.nodes.length ? safe(() => A.gaps(m, on), []).filter(x => x.level !== 'note').map(x => ({ ...x, inner: inner(x.file) })) : [] });
}
const fileLevel = (lv, f) => (lv.file === f ? lv : Object.values(lv.inside).map(m => fileLevel(m, f)).find(Boolean));
const levels = N.levels;

// ---- finding things: a picture's node "manager/supplier" is node supplier in the map inside manager ----
const last = path => path.split('/').pop(), inner = (lv, path) => path.split('/').slice(0, -1).reduce((l, id) => l && l.inside[id], lv);
function locate(path, lv0 = side()) { const lv = inner(lv0, path), n = lv && lv.g.nodes.find(n => n.id === last(path)); return n ? { lv, n, file: lv.file, line: n.line, path, pre: path.slice(0, path.length - last(path).length) } : null; }
const flat = lv => N.open(linked() ? M.D : lv || side(), S.opened, { borrowed: true }), moved = lv => flat(lv).moved;
// a line in the picture may end inside an opened map, or lead past somebody who only says who is next; `moved` and `made` know where it came from
function locateLink(key, lv0 = side()) {
  const { moved: to, made } = flat(), at = Object.keys(to).find(k => to[k] === key) || key, src = made[at] || at, pre = src.split('|')[0].replace(/[^/]*$/, ''), lv = inner(lv0, pre + 'x'), bare = src.split('|').map((x, i) => (i % 2 ? x : last(x))).join('|'), l = lv && lv.g.links.find(l => linkKey(l) === bare);
  return l ? { lv, l, file: lv.file, line: l.line, key, pre } : null;
}
const pictureKey = (pre, l) => { const k = linkKey(l).split('|').map((x, i) => (i % 2 ? x : pre + x)).join('|'); return moved()[k] || k; };
// the two places a line of the picture joins
const ends = key => key.split('|').filter((_, i) => !(i % 2));
// the way to a file in the picture: '' for the main map, null when its step is closed
const prefix = f => { const walk = (lv, pre) => { for (const [id, m] of Object.entries(lv.inside)) { if (m.file === f) return S.opened.has(pre + id) ? pre + id + '/' : null; const r = walk(m, pre + id + '/'); if (r) return r; } return null; }; return side().file === f ? '' : walk(side(), ''); };

// ---- drawing: in a worker, so the map can be moved while the next picture is made ----
let peek = null; // where the map stood before a step was picked
const stage = createStage($('#stage'), { tap, drag: () => { peek = null; if (trip.on) trip.hold(); }, mix: mixed, hover, camera: () => { if (run) run.place(); if (trip) trip.place(); }, moved: () => looked(), resize: () => { if (M && portrait() !== turned) { stage.still = true; draw({ fit: 'fit' }); } } });
// a road that runs down, with steps as wide as the screen: on every phone held upright, however little of it the map gets
const portrait = () => { const r = $('#stage'); return (!wide() && r.clientWidth < 600) || r.clientWidth / Math.max(1, r.clientHeight - (wide() ? 0 : 230)) < .95; };
let turned = false, ticket = 0, busy = false, queued = null;
const painter = (() => {
  let w = null, broken = false; const open = new Map(), mem = {};
  const settle = r => { const o = open.get(r.id); if (!o) return; open.delete(r.id); clearTimeout(o.timer); r.error ? o.no(new Error(r.error)) : o.ok(r); };
  const here = q => { let r; try { r = pictures(FF, q, mem); } catch (e) { r = { error: String((e && e.message) || e) }; } settle({ id: q.id, ...r }); };
  const giveUp = () => { broken = true; if (w) w.terminate(); w = null; for (const o of [...open.values()]) here(o.q); };
  const boot = () => {
    if (broken || !window.Worker) return;
    try {
      w = new Worker(URL.createObjectURL(new Blob([$('#engine').textContent, '\n', pictures.toString(), `\nconst mem = {}; onmessage = ({ data: q }) => { let r; try { r = pictures(FF, q, mem); } catch (e) { r = { error: String((e && e.message) || e) }; } postMessage({ id: q.id, ...r }); };`], { type: 'text/javascript' })));
      w.onmessage = e => settle(e.data); w.onerror = giveUp;
    } catch { giveUp(); }
  };
  return (q, patience = 9000) => new Promise((ok, no) => { if (!w) boot(); const timer = setTimeout(() => { if (!w) return; w.terminate(); w = null; open.delete(q.id); no(new Error('slow')); }, patience); open.set(q.id, { ok, no, q, timer }); if (w) w.postMessage(q); else here(q); });
})();
let waiting = [];
// what the painter has to know, and which of the three pictures comes first
const order = (a = now(), b = was()) => ({ doc: S.doc, now: linked() || !old() ? a : b, was: linked() ? b : null, opened: [...S.opened], portrait: portrait() }), lead = t => (!linked() ? 'after' : t < .25 ? 'before' : t > .75 ? 'after' : 'both');
// resolves when the picture is on the screen
function draw(o = {}) { queued = { ...queued, ...o }; const p = new Promise(ok => waiting.push(ok)); if (!busy && M) { busy = true; requestAnimationFrame(paint); } return p; }
async function paint() {
  const o = queued || {}, done = waiting; queued = null; waiting = []; const empty = !side().g.nodes.length; blank(); if (empty) stage.clear();
  if (!empty) {
    turned = portrait(); const two = linked(), q = order(), t = two ? o.mix ?? STOP[S.view] : 1, front = lead(t);
    // a very big map takes a while: the one before does not stay under the new name meanwhile
    let said = false; const note = setTimeout(() => { said = true; if (o.fresh) stage.clear(); toast(o.fresh ? tr`Drawing ${side().g.nodes.filter(n => n.kind === 'step').length} steps` : tr`Drawing`); clearTimeout(bye); }, 1500), drawn = () => { clearTimeout(note); if (said) hideToast(); said = false; };
    try {
      const got = await (o.early || painter({ ...q, id: ++ticket, want: [front], first: front }, o.fresh ? 45000 : 12000)); drawn(); if (!got.w) throw new Error('nothing to draw');
      if ($('#top').hidden) { $('#top').hidden = false; inset(); } stage.show(got, { ...o, mix: t }); if (o.shown) o.shown(); if (!two) mixed(STOP[S.view]);
      if (two && !queued) { const more = await painter({ ...q, id: ++ticket, want: ['before', 'both', 'after'].filter(n => n !== front), first: front }); for (const n in more.layers) { if (queued) break; stage.extend({ ...more, layers: { [n]: more.layers[n] } }); await breath(); } }
    } catch (e) { drawn(); if (e.message === 'slow') toast(o.fresh ? tr`This map is too big for a picture here. Its steps, its team and its text still work` : tr`This map is too big to redraw while you type`); else console.warn('flowform:', e.message); }
  }
  busy = false; steps(); looked(); done.forEach(f => f()); if (queued) { busy = true; requestAnimationFrame(paint); }
}
// everything that shows the map follows from here
function refresh(o = {}) {
  model(); if (o.follow) o = { ...o, show: panels.typedAt() || undefined }; const can = new Set(N.openable(M.D)); for (const p of [...S.opened]) if (!can.has(p)) S.opened.delete(p);
  if (!pair()) S.view = 'after'; talk.ideas(); head(); panel(); save(); return draw(o);
}

// ---- changing the map ----
const snap = () => ({ before: S.before, start: S.start, after: S.after, pending: S.pending, said: S.said, view: S.view });
function commit(next, { key = '', ...o } = {}) {
  if (locked()) { refuse(); panel(); return; } mine(); if (tour.on) tour.stop(); if (trip.on) trip.stop({ quiet: true });
  const t = performance.now(); if (!(key && key === lastKey && t - lastAt < 1500)) { past.push(snap()); if (past.length > 200) past.shift(); } lastKey = key; lastAt = t; future = [];
  if (!S.before && !S.pending && M.errors.before.length) S.start = next; // mending a pasted map is no change to the process
  if (old()) S.before = next; else if (S.pending) S.pending = next; else S.after = next;
  S.beat = null; refresh(o);
}
const edit = (fn, o) => { const m = cur(), files = { ...m.files }; fn(files); const F = Object.keys(files); if (F.length !== Object.keys(m.files).length || F.some(f => files[f] !== m.files[f])) commit({ files, main: m.main }, o); };
const lines = (file, fn, o) => edit(files => { const L = (files[file] || '').split('\n'); fn(L); files[file] = L.join('\n'); }, o);
function undo(again) {
  cut(); if (S.pending && again !== true && !(past.length && past[past.length - 1].pending)) { talk.show(''); decide(false); return toast(tr`Suggestion discarded`); }
  const [from, to] = again === true ? [future, past] : [past, future]; if (!from.length) return; to.push(snap()); Object.assign(S, from.pop()); lastKey = ''; S.sel = null; S.beat = null; if (S.pending) talk.offer(); else talk.show(''); refresh();
}
// an example that is changed becomes the person's own map
function mine() { if (S.own && S.id) return; S.own = true; S.id = 'm' + Date.now().toString(36); }
function suggest(next, said, agent) { S.agent = !!agent; S.back = S.view; S.cam = { ...stage.cam }; S.pending = next; S.said = said; S.sel = null; S.beat = null; S.file = null; S.view = 'after'; model(); }
// one Undo after "Keep it" leads back to the map before the suggestion, not into the middle of it
function decide(yes, comment = '') {
  cut(); const n = S.pending; if (!n) return; past = past.filter(x => !x.pending); S.pending = null; S.said = null; lastKey = ''; if (S.agent) { S.answer = yes ? 'kept' : 'discarded'; S.comment = comment; } S.agent = false;
  if (yes) { mine(); past.push({ ...snap(), view: S.back || 'after' }); future = []; if (!S.before && !P.parse(has(S.start.files, S.start.main) || '', []).nodes.length && M.A.g.nodes.length) S.start = S.after; S.after = n; S.view = 'after'; } else S.view = S.back || 'after';
  S.file = null; S.beat = null; refresh(); if (!yes && S.cam) stage.glide(S.cam); if (live) live.answer(yes, comment);
}
// Somebody else changed the map: an agent or an editor at work on the same files. Undo goes back to before that too.
function follow({ after, before, pending }) {
  const was = M.B; cut(); if (tour.on) tour.stop({ quiet: true }); if (run.on) run.stop(); past.push(snap()); future = []; lastKey = ''; if (after) S.after = after; if (before && S.before) S.before = before; if (pending !== undefined) S.pending = pending; S.beat = null;
  const D = N.compare(was, load(now()).lv), to = {}; if (!D.changes.length) return refresh(); if (S.view === 'before') S.view = pair() ? 'changes' : 'after'; if (!S.pending) talk.show('');
  const news = safe(() => Story.change(D), []), at = refresh().then(() => { const known = moved(); for (const c of D.changes) if (c.mark !== '−') to[c.at[0] === 'n' ? c.at.slice(2) : known[c.at.slice(2)] || c.at.slice(2)] = 1; const keys = Object.keys(to), nodes = keys.filter(k => !k.includes('|')), links = keys.filter(k => k.includes('|')); flash({ nodes, links }); stage.reveal(stage.gather([...nodes, ...links.flatMap(ends)]), { near: .5, far: 1, ms: 700 }); });
  const names = news.slice(0, 2).map(b => iso(b.name)).join(', '); if (news.length) toast(news.length > 2 ? tr`${news.length} changes in the files: ${names} and more` : news.length > 1 ? tr`${news.length} changes in the files: ${names}` : `${iso(news[0].name)}: ${news[0].effect || uncap(news[0].lines[0] || tr`Changed`)}`); return at;
}
// The same map in other words, every version of it at once. The map turns over like a card, and a walk goes on where it was
async function reword(v) {
  const ride = trip.on, rests = trip.resting; if (ride) trip.hold(); else cut(); tour.stop({ quiet: true }); run.stop();
  const next = { ...S, ...v }, first = lead(STOP[S.view]), early = painter({ ...order(next.pending || next.after, next.pending ? next.after : next.before || next.start), id: ++ticket, want: [first], first }, 12000); early.catch(() => {}); await stage.turn(true);
  past.push(snap()); future = []; lastKey = ''; Object.assign(S, v); S.beat = null; let round = null; const home = () => (round ??= stage.turn(false));
  await refresh({ turn: true, early, shown: home }); if (ride && trip.on) { trip.hold(rests); trip.again(); } return home();
}
let glow = 0; function flash(what) { stage.mark(what); clearTimeout(glow); glow = setTimeout(marks, 2600); }
function rebase() { past.push(snap()); future = []; mine(); S.start = S.after; S.before = null; S.view = 'after'; S.beat = null; refresh(); toast(tr`Changes count from here on`, tr`Undo`, undo); }
const rename = t => { const m = now(), v = t.trim(); if (v === (M.B.g.title || '') || S.pending) return; if (old()) S.view = 'after'; edit(files => { files[m.main] = T.setHeader(files[m.main] || '', 'title', v); }, { key: 'title' }); };

// ---- the top: name, versions, how long one run takes ----
function head() {
  const t = M.B.g.title || S.title || tr`New map`; $('#title').textContent = t; $('#menu-open').setAttribute('aria-label', tr`${t}. Maps and examples`); $('#undo').disabled = !past.length && !S.pending; $('#redo').disabled = !future.length;
  const on = pair(), n = on ? M.beats.length : 0; $('#seg').hidden = !on;
  if (on) words().forEach((w, i) => { const b = $$('#seg button')[i], html = esc(w) + (i === 1 && n ? `<b>${n}</b>` : ''); if (b.innerHTML !== html) b.innerHTML = html; b.setAttribute('aria-pressed', ['before', 'changes', 'after'][i] === S.view); });
  const paths = N.openable(M.D); while (S.at && !S.opened.has(S.at)) S.at = S.at.split('/').slice(0, -1).join('/'); const spot = S.at && locate(S.at, M.D);
  $('#levels').hidden = !paths.length; $('#levels').classList.toggle('all', !spot); $('#level').textContent = spot ? spot.n.name : tr`Whole map`; $('#up').hidden = !S.opened.size; $('#down').hidden = paths.every(p => S.opened.has(p));
  $('#tools').hidden = !side().g.nodes.length; $('#explain').hidden = !side().g.links.length; $('#explain span').textContent = trip.offer(); tongues.label(); app0.style.setProperty('--rw', $('#tools').offsetWidth + 'px'); headline(); inset();
}
// "13 min → 3 min" stands still; the version on screen decides which of the two is dark, and what the line below says
let headKey = '', headSub = '', told = 0;
function headline(t = S.pos ?? STOP[S.view]) {
  const el = $('#sum'), { A, B } = M.h, on = pair(), v = !on ? 'after' : t < .25 ? 'before' : t > .75 ? 'after' : 'changes', two = on && A.now && B.now && A.now !== B.now, one = B.now || A.now, d = B.better || 0, unit = iso(Story.unitOf(M.B.g));
  el.hidden = !one; if (!one) { headKey = ''; return; } const est = (on ? B.guessed : M.B.R.guessed) ? `<span class="est">${tr`est.`}</span>` : '', key = [two, A.now, B.now, est].join('|');
  if (key !== headKey) { headKey = key; headSub = ''; el.innerHTML = `<span class="big${long(two ? [A.now, B.now] : [one], 13)}">${two ? `<span>${esc(A.now)}</span>${icon('arrow')}<span>${esc(B.now)}</span>` : `<span class="hot">${esc(one)}</span>`}${est}</span><span class="sub"></span>`; }
  if (two) { const [a, b] = $$('.big>span:not(.est)', el); a.classList.toggle('hot', v !== 'after'); b.classList.toggle('hot', v !== 'before'); }
  const sub = v === 'before' ? A.about : v === 'after' ? B.about : B.first || (Story.even(M.A.R.main.total, M.B.R.main.total) ? (Story.time(M.A.R.main.total) === Story.time(M.B.R.main.total) ? tr`Same time per ${unit}` : tr`About the same time per ${unit}`) : d > 0 ? tr`${Story.time(d)} faster per ${unit}` : tr`${Story.time(-d)} slower per ${unit}`), line = $('.sub', el); if (headSub !== sub) { headSub = sub; line.innerHTML = tied(sub); } line.classList.toggle('news', v === 'changes' && !!B.first);
  const said = `${two ? `${words()[0]} ${A.now}, ${uncap(words()[2])} ${B.now}` : one}, ${sub}${(v === 'before' ? A : B).gaps ? `. ${(v === 'before' ? A : B).gaps}` : ''}`; el.setAttribute('aria-label', tr`${said}. Show how the work flows`); clearTimeout(told); told = setTimeout(() => { if ($('#say').textContent !== said) $('#say').textContent = said; }, 1200);
}
function mixed(t) { if (!M) return; S.pos = linked() ? t : STOP[S.view]; $('#seg').style.setProperty('--t', S.pos); headline(S.pos); }
$('#sum').onclick = () => { cut(); if (tour.on) tour.stop(); if (run.on) run.stop(); show('flow'); };

// ---- which version is on screen ----
async function setView(v, { ms = 620, film = false, tour: guided = false, redraw = false } = {}) {
  if (!pair()) v = 'after'; const ride = trip.on && v !== 'changes' && !film && !guided, rests = trip.resting; if (ride) trip.hold(); else if (!film) { if (trip.on) stage.fit(650, true); cut(); } if (!guided) { tour.stop({ quiet: true }); S.beat = null; } if (run.on) run.stop();
  const joined = linked() && stage.layers && Object.keys(stage.layers).length > 1; S.view = v; const kept = S.sel && (S.sel.node ? locate(S.sel.node) : locateLink(S.sel.link)); if (S.sel && !kept) S.sel = null;
  head(); panel(); if (!guided) marks(); save(); steps();
  if (joined && linked() && !redraw) await stage.rollTo(STOP[v], ms); else { S.pos = undefined; $('#seg').style.setProperty('--t', STOP[v]); await draw({ mix: STOP[v] }); }
  if (ride && S.view === v) { trip.hold(rests); trip.again(); }
}
// whatever plays by itself ends as soon as somebody picks something
let reel = 0; const rolling = me => me === reel;
// whoever does something first is not interrupted by the walk that starts by itself
let idle = false; for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, () => { idle = false; }, { capture: true, passive: true });
function cut() { if (trip.on) trip.stop({ quiet: true }); return ++reel; }
{ // the version switch is also a slider: drag it to fade from before to after
  const seg = $('#seg'); let hold = null, dragged = false; const at = e => { const r = seg.getBoundingClientRect(), w = r.width / 3, t = Math.max(0, Math.min(1, (e.clientX - r.left - w / 2) / (2 * w))); return leftward() ? 1 - t : t; };
  seg.addEventListener('pointerdown', e => { if (!trip.on) cut(); hold = { x: e.clientX, id: e.pointerId, live: false }; dragged = false; });
  seg.addEventListener('pointermove', e => { if (!hold || hold.id !== e.pointerId) return; if (!hold.live && Math.abs(e.clientX - hold.x) > 6 && linked() && stage.layers && Object.keys(stage.layers).length > 1) { hold.live = true; seg.setPointerCapture(e.pointerId); } if (hold.live) stage.mix(at(e)); });
  const end = e => { if (!hold) return; const live = hold.live; hold = null; if (!live) return; dragged = true; setTimeout(() => { dragged = false; }, 60); const t = at(e); setView(t < .25 ? 'before' : t > .75 ? 'after' : 'changes', { ms: 260 }); };
  seg.addEventListener('pointerup', end); seg.addEventListener('pointercancel', end); seg.addEventListener('click', e => { const v = pressed(e, 'v'); if (v && !dragged) setView(v); });
}

// ---- up and down a level ----
function toggle(path, want) {
  const on = S.opened.has(path); if (want === on || (!on && !N.openable(M.D).includes(path))) return; cut();
  if (on) { for (const p of [...S.opened]) if (p === path || p.startsWith(path + '/')) S.opened.delete(p); S.at = path.split('/').slice(0, -1).join('/'); } else { S.opened.add(path); S.at = path; }
  if (S.sel && !wide()) select(null, { quiet: true }); S.beat = null; head(); marks(); if (S.sel) panel(); if (!wide() && S.sheet !== 'low') sheet('low'); draw({ anchor: path, show: [path], force: !on, near: on ? .5 : .62, far: 1 }); save();
}
$('#down').onclick = () => { cut(); const all = N.openable(M.D).filter(p => !S.opened.has(p)), low = Math.min(...all.map(p => p.split('/').length)); all.filter(p => p.split('/').length === low).forEach(p => S.opened.add(p)); S.at = ''; marks(); head(); stage.still = true; draw(); save(); };
$('#up').onclick = () => { if (S.at) return toggle(S.at, false); cut(); const deep = Math.max(...[...S.opened].map(p => p.split('/').length)); for (const p of [...S.opened]) if (p.split('/').length === deep) S.opened.delete(p); marks(); head(); stage.still = true; draw(); save(); };
$('#level').onclick = () => { cut(); if (S.at) stage.reveal([S.at], { force: true, near: .62, far: 1 }); else stage.fit(); };

// ---- picking a step or a line ----
function tap(hit) {
  if (run.on) return; if (trip.on) return trip.tap(hit); if (hit && hit.type !== 'none') cut(); if (tour.on) { if (hit && (hit.type === 'open' || hit.type === 'close')) { tour.stop({ quiet: true }); toggle(hit.id, hit.type === 'open'); } return; }
  if (!hit || hit.type === 'none') { if (S.at || S.beat) { S.at = ''; S.beat = null; head(); marks(); } if (S.sel) select(null); else if (!wide() && S.sheet !== 'low') sheet('low'); return; }
  if (hit.type === 'open' || hit.type === 'close') return toggle(hit.id, hit.type === 'open');
  if (hit.type === 'frame') { if (S.sel) select(null); if (S.at !== hit.id) { S.at = hit.id; head(); marks(); } return; }
  select(hit.type === 'node' ? { node: hit.id } : { link: hit.key });
}
let hoverAt = 0; function hover(e) { const t = performance.now(); if (t - hoverAt < 60) return; hoverAt = t; const h = stage.under(e.clientX, e.clientY, false); $('#stage').classList.toggle('point', !!h && !['none', 'frame'].includes(h.type)); }
const aside = () => { if (!S.sel) peek = { cam: { ...stage.cam }, still: stage.still, scene: stage.scene }; };
function select(sel, { quiet, edit = false } = {}) {
  const item = $('#p-item'), had = !!S.sel; if (sel) aside(); S.sel = sel; S.edit = !!edit; S.beat = null; if (sel) { const id = sel.node || sel.link; if (S.at && !id.startsWith(S.at)) S.at = ''; } marks();
  if (!sel) { if (!had) return; item.hidden = true; item.classList.remove('show'); item.dataset.for = ''; if (!wide() && S.by === 'sel') sheet('low'); S.by = ''; panel(); head(); if (peek && !quiet) { if (peek.still) stage.fit(420, true); else if (peek.scene === stage.scene) stage.glide(peek.cam, 420); else if (S.at) stage.reveal([S.at], { force: true, near: .62, far: 1 }); } peek = null; return; }
  if (!wide() && S.sheet === 'low') { S.by = 'sel'; sheet('half'); } head(); panel(); item.scrollTop = 0;
  if (!quiet) stage.reveal(sel.node ? [sel.node] : ends(sel.link)); if (edit) form.begin(edit === true ? null : edit);
}
function marks() { const s = S.sel; if (S.lit && S.beat) return stage.mark(S.lit); stage.mark({ ...(s && (s.link ? { links: [s.link] } : { nodes: [s.node] })), within: S.at || undefined }); }
// lights up one change, opens the map it is in, and brings it to the middle
async function spotlight(b, { tour: guided = false } = {}) {
  cut(); S.sel = null; S.beat = b.key; const up = b.id.split('/').slice(0, -1).map((_, i, p) => p.slice(0, i + 1).join('/')), need = up.filter(p => !S.opened.has(p) && N.openable(M.D).includes(p)), turn = S.view !== 'changes'; need.forEach(p => S.opened.add(p)); S.at = up[up.length - 1] || ''; S.view = 'changes';
  const to = moved(M.D); S.lit = { nodes: b.ids || [b.id], near: b.nodes, links: b.links.map(k => to[k] || k), dim: true }; head(); panel(); const go = () => { if (S.beat !== b.key) return; stage.mark(S.lit); return stage.reveal(stage.gather([b.id, ...b.nodes.filter(id => id !== b.id)], wide() ? .56 : .9), { force: true, near: .7, far: 1, ms: 700, ...(!wide() && { least: 1 }) }); };
  if (need.length || !linked() || !stage.layers || !stage.layers.both) { await draw({ mix: .5, anchor: need[0] }); return go(); } if (turn || stage.mixed !== .5) stage.rollTo(.5, guided ? 900 : 500); return go();
}
const changed = () => { const to = moved(M.D); return [...new Set(M.D.changes.flatMap(c => { const k = c.at.slice(2); return c.at[0] === 'n' ? [k] : ends(to[k] || k); }))]; };

// ---- the side: tabs, and on a phone a sheet that can be pulled up ----
function panel() {
  const item = !!S.sel; $$('.pane').forEach(p => p.classList.toggle('show', item ? p.id === 'p-item' : p.id === 'p-' + S.tab)); $('#p-item').hidden = !item; $$('#tabs button').forEach(b => { const on = !item && b.dataset.tab === S.tab; b.setAttribute('aria-selected', on); b.tabIndex = b.dataset.tab === S.tab ? 0 : -1; });
  const { errors, notes } = look(), n = pair() ? M.beats.length : 0, bad = errors.length + notes.filter(x => x.level === 'error').length, soft = notes.length + errors.length - bad, [cb, kb] = [$('#t-changes b'), $('#t-check b')];
  cb.hidden = !n; cb.textContent = n; kb.hidden = !(bad || soft); kb.textContent = bad || soft; kb.className = bad ? 'bad' : 'warn'; if (S.tab === 'text' || $('#text').value) panels.text(); if (item) return form.inspect(); if (S.tab === 'flow') flow.show(); else if (S.tab === 'team') team.show(); else if (S.tab !== 'text') panels[S.tab === 'check' ? 'checks' : S.tab]();
}
const show = tab => { cut(); if (S.sel) { S.sel = null; S.by = ''; marks(); } S.tab = tab; if (!wide() && S.sheet === 'low') sheet(tab === 'text' ? 'tall' : 'half'); panel(); save(); };
const sideEl = $('#side'), app0 = $('#app'); let dragged = false;
$('#tabs').addEventListener('click', e => { const t = pressed(e, 'tab'); if (!t || dragged) return; if (!wide() && S.sheet !== 'low' && !S.sel && S.tab === t) return sheet('low'); show(t); });
$('#tabs').addEventListener('keydown', e => { const d = ({ ArrowRight: 1, ArrowLeft: -1 }[e.key] || 0) * ahead(); if (!d) return; const B = $$('#tabs button'), i = (B.indexOf(document.activeElement) + d + B.length) % B.length; B[i].focus(); show(B[i].dataset.tab); });
const tallOf = e => (e.hidden || !e.offsetParent ? 0 : e.offsetHeight), low = () => { const a = $('#ask'); return $('#grab').offsetHeight + tallOf($('#tabs')) + tallOf($('#offer')) + (a.hidden ? 10 : tallOf(a)); };
// in a low window, as with the keyboard of a phone up, there is no room for a piece of the map next to a tall sheet
const tight = () => app0.clientHeight < 450, heights = () => { const h = app0.clientHeight - 50; return { low: Math.min(h * .8, low()), half: Math.round(h * .5), tall: tight() ? h - 6 : Math.round(h * .72), full: h - 6 }; };
function sheet(to) {
  const root = document.documentElement.style; S.sheet = to; app0.classList.toggle('raised', to !== 'low'); app0.classList.toggle('tight', tight()); app0.classList.toggle('tall', to === 'tall' || to === 'full'); sideEl.classList.toggle('low', to === 'low'); if (wide()) { root.removeProperty('--sh'); sideEl.style.height = ''; return inset(); }
  const H = heights(); root.setProperty('--sh', Math.min(H[to], Math.max(H.half, H.low)) + 'px'); root.setProperty('--tb', (to === 'full' ? 90 : H[to] + (to === 'low' ? 74 : 14)) + 'px'); sideEl.style.height = H[to] + 'px'; inset();
}
// how much of the map the things on top of it hide
function inset() {
  if (!M) return; const t = $('#top').hidden || (!wide() && ['tall', 'full'].includes(S.sheet)) ? 8 : Math.max(8, $('#top').offsetHeight - 18), card = $('#player'), race = card.hidden ? 0 : card.offsetHeight + 12;
  const beside = trip.on && LOW.matches, ride = trip.on && !beside ? $('#trip').offsetHeight : 0;
  stage.insets({ t, b: wide() ? (race || (ride && ride + 14) || (tour.on || beside ? 0 : 56)) + 14 : tour.on || ride ? ride || $('#tour').offsetHeight : race ? heights().low + race + 12 : Math.min(heights()[S.sheet], Math.round((app0.clientHeight - 50) * .72)) + (S.sheet === 'low' && !app0.classList.contains('deciding') && side().g.nodes.length ? 62 : 8) }); looked();
}
{
  let d = null; const start = e => { if (wide()) return; d = { y: e.clientY, h: sideEl.offsetHeight, id: e.pointerId, t: performance.now(), v: 0, last: e.clientY }; dragged = false; };
  const move = e => { if (!d || d.id !== e.pointerId) return; const dy = d.y - e.clientY; if (!dragged && Math.abs(dy) < 6) return; if (!dragged) { dragged = true; sideEl.classList.add('drag'); sideEl.classList.remove('low'); e.currentTarget.setPointerCapture(e.pointerId); } const H = heights(), t = performance.now(); d.v = (d.last - e.clientY) / Math.max(1, t - d.t); d.t = t; d.last = e.clientY; sideEl.style.height = Math.max(H.low, Math.min(H.full, d.h + dy)) + 'px'; };
  const end = () => { if (!d) return; const v = d.v; d = null; if (!dragged) return; sideEl.classList.remove('drag'); const H = heights(), h = sideEl.offsetHeight + v * 180, to = Object.keys(H).reduce((a, b) => (Math.abs(H[b] - h) < Math.abs(H[a] - h) ? b : a)); if (to === 'low') { S.by = ''; if (S.sel) select(null); panels.ed.blur(); } sheet(to); setTimeout(() => { dragged = false; }, 30); };
  for (const el of [$('#grab'), $('#tabs')]) { el.addEventListener('pointerdown', start); el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); }
}
// while a field has the keyboard up, only the field and what belongs to it stay
sideEl.addEventListener('focusin', e => { const p = e.target.closest('.pane'); if (p && /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox') { app0.classList.add('typing'); app0.classList.toggle('form', p.id === 'p-item'); if (!wide() && p.id === 'p-item' && S.sheet === 'half') sheet('tall'); } });
sideEl.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (!(a && a.closest && a.closest('.pane') && /^(INPUT|TEXTAREA)$/.test(a.tagName))) app0.classList.remove('typing', 'form'); }, 60));
// An iPhone leaves the window as high as it was when its keyboard comes up, and pushes the page up behind it to show the field. So the
// page moves into the part that can be seen. (Chrome makes the window lower by itself.)
const eye = window.visualViewport; let covered = '0 0';
function clear() {
  const up = eye.scale < 1.05 && innerHeight - eye.height > 90, above = up ? Math.max(0, Math.round(eye.offsetTop)) : 0, below = up ? Math.max(0, Math.round(innerHeight - eye.height - above)) : 0, now = `${above} ${below}`; if (now === covered) return; covered = now;
  const root = document.documentElement.style; root.setProperty('--above', above + 'px'); root.setProperty('--below', below + 'px'); if (!up) scrollTo(0, 0); sheet(S.sheet);
}
// and what is being typed in stays in sight when its pane gets lower. In a menu it goes to the top, because what it finds or does stands below
function keep() {
  const f = document.activeElement, box = f && /^(INPUT|TEXTAREA)$/.test(f.tagName) && f.closest('.scroll,.pane,.blank,dialog'); if (!box) return; const b = box.getBoundingClientRect(), top = b.top + (box.open ? $('header', box).offsetHeight : 0) + 6, end = b.bottom - 10;
  const text = f.id === 'text', R = [text ? panels.ed.line : f.closest('.f'), f].filter(Boolean).map(e => e.getBoundingClientRect()), r = R.find(r => r.height <= end - top); if (r) box.scrollTop += (box.open && !wide()) || r.top < top ? r.top - top : Math.max(0, r.bottom - end); else if (text) box.scrollTop += R[0].bottom - end;
}
const looked = () => { const f = $('#fit'), on = !!stage.scene && !stage.allIn; if (f.hidden === on) f.hidden = !on; };

// ---- keyboard and screen readers ----
function steps() {
  const sc = stage.scene, lv = side(), html = !sc ? '' : Object.keys(sc.box).map(id => [id, locate(id, lv)]).filter(x => x[1]).map(([id, w]) => { const b = pair() && M.beats.find(b => b.id === id), up = w.pre && locate(w.pre.slice(0, -1), lv); return `<li><button type="button" data-node="${esc(id)}">${esc([w.n.name, uncap(form.KIND[w.n.kind]), b && uncap(marked(b.mark)), b && b.effect, up && tr`inside ${up.n.name}`, w.lv.inside[w.n.id] && !S.opened.has(id) && tr`has a map inside`].filter(Boolean).join(', '))}</button></li>`; }).join('');
  const el = $('#steps'); if (el.contains(document.activeElement)) { el.dataset.late = '1'; return; } if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
}
$('#steps').addEventListener('focusin', e => { const id = e.target.dataset.node; if (id) { stage.mark({ nodes: [id] }); stage.reveal([id]); } });
$('#steps').addEventListener('focusout', () => setTimeout(() => { if (!$('#steps').contains(document.activeElement)) { marks(); steps(); } }));
$('#steps').addEventListener('click', e => { const id = pressed(e, 'node'); if (id) { select({ node: id }); const b = $('#p-item button.btn') || $('#p-item button'); if (b) b.focus({ preventScroll: true }); } });
$('#surface').addEventListener('keydown', e => { const k = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key]; if (e.metaKey || e.ctrlKey) return; cut(); if (k) stage.pan(...k); else if (e.key === '+' || e.key === '=') stage.by(1.3); else if (e.key === '-') stage.by(1 / 1.3); else if (e.key === '0') stage.fit(); else if (e.key === 'Escape') { if (run.on) run.stop(); else select(null); } else return; e.preventDefault(); });
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ') && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) { e.preventDefault(); undo(e.shiftKey); } });
for (const [a, b] of [['#undo', '#redo'], ['#redo', '#undo']]) $(a).onclick = () => { cut(); undo(a === '#redo'); if ($(a).disabled && !$(b).disabled) $(b).focus({ preventScroll: true }); };
$('#fit').onclick = () => { cut(); if (S.at) { S.at = ''; head(); marks(); } stage.fit(); };
$('#add').onclick = () => form.palette(S.sel && S.sel.node && locate(S.sel.node) ? { after: locate(S.sel.node) } : {});
$('#explain').onclick = () => { const v = S.view; cut(); if (v === 'changes') tour.start(); else trip.start(); };

// ---- an empty map asks how the work gets done ----
function blank() {
  const el = $('#blank'), on = !!M && !side().g.nodes.length; el.hidden = !on; if (!on) { el.innerHTML = ''; return; } $('#top').hidden = !pair(); const can = talk.ask.on, key = [can, document.documentElement.lang].join(); if (el.dataset.key === key && el.innerHTML) return; el.dataset.key = key;
  el.innerHTML = `<h2>${tr`How does the work get done?`}</h2><p>${can ? tr`Tell Claude below, in your own words, who does what. Or start by hand.` : tr`Name it, then add what starts the work, who does it and where it ends.`}</p><label class="f"><span>${tr`What is this process called?`}</span><input id="call" dir="auto" autocomplete="off" placeholder="${tr`Pay a supplier bill`}" value="${esc(M.B.g.title || '')}"></label><div class="btns" style="justify-content:center"><button type="button" class="btn main" data-b="seed">${tr`Give me a rough draft`}</button><button type="button" class="btn" data-b="first">${icon('plus')}${tr`First step`}</button></div>`;
}
$('#blank').addEventListener('change', e => { if (e.target.id === 'call') rename(e.target.value); });
$('#blank').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'call') e.target.blur(); });
$('#blank').addEventListener('click', e => {
  const b = pressed(e, 'b'); if (b === 'first') return form.palette({}); if (b !== 'seed') return; const t = ($('#call') || {}).value;
  edit(f => { f[now().main] = `title: ${(t || '').trim() || tr`How we do it`}\n${M.B.g.language ? `language: ${M.B.g.language}\n` : ''}unit: ${within(Tongue.foreign) ? runs().join(' / ') : 'case'}\n\nrole team "${tr`The team`}"\n\ntrigger ask "${tr`Somebody asks`}"\nstep look "${tr`Look at it`}"  by: team  ct: 10m?\ngate ok "${tr`Can we do it?`}"\nstep make "${tr`Do it`}"  by: team  ct: 1h?\nend done "${tr`Done`}"  status: done\nend no "${tr`Turned down`}"  status: aside\n\nask starts look\nlook -> ok "${tr`what they need`}"\nok -> make "${tr`yes`}"  p: 80%?\nok -> no "${tr`no`}"  p: 20%?\nmake -> done "${tr`finished work`}"\n`; }, { fit: 'fit' });
});

// ---- small things ----
async function copy(t, say, on) {
  try { await navigator.clipboard.writeText(t); toast(say, '', null, on); } catch { // the old way: a field that nobody sees. It cannot be written in, so no keyboard comes up, and an iPhone wants to be told what is chosen in it
    const a = document.createElement('textarea'), was = document.activeElement; a.value = t; a.readOnly = true; a.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; (on || document.body).append(a); a.select(); a.setSelectionRange(0, t.length); const ok = document.execCommand && document.execCommand('copy'); a.remove(); if (was) was.focus({ preventScroll: true }); toast(ok ? say : tr`Copying is blocked here`, '', null, on);
  }
}
// a dialog that shows a message may be filled anew, and then the message is not in the page any more
const bubble = $('#toast'); let bye = 0; const hideToast = () => { const e = bubble; if (e.contains(document.activeElement)) { bye = setTimeout(hideToast, 1500); return; } e.classList.remove('up'); bye = setTimeout(() => { e.innerHTML = ''; }, 300); };
// `on` puts the message over an open dialog, which would cover it otherwise
function toast(t, act, fn, on) { const e = bubble; (on || document.body).append(e); e.innerHTML = `<span>${esc(t)}</span>${act ? ` <button type="button">${esc(act)}</button>` : ''}`; if (act) $('button', e).onclick = () => { clearTimeout(bye); e.classList.remove('up'); e.innerHTML = ''; fn(); }; void e.offsetWidth; e.classList.add('up'); clearTimeout(bye); bye = setTimeout(hideToast, act ? 6000 : 2800); }

// ---- the parts ----
const app = { ENDS: { done: 'var(--p-added)', dropped: 'var(--bad)', aside: 'var(--mute)' }, S, data, stage, N, T, P, Time, Story, get M() { return M; }, now, was, cur, side, pair, risks: () => (pair() ? safe(() => within(() => N.risks(M.D, Tongue.spoken)), []) : []), linked, locked, refuse, words, shown, look, levels, fileLevel, locate, locateLink, pictureKey, moved, ends, prefix, changed, refresh, reword, draw, head, edit, lines, undo, suggest, decide, follow, rebase, rename, setView, cut, rolling, toggle, select, aside, marks, spotlight, panel, show, sheet, inset, blank, copy, toast, open, asText: m => maps.asText(m) };
const panels = app.panels = createPanels(app), how = app.how = createHow(app), form = app.form = createForm(app), gaps = app.gaps = createGaps(app), flow = app.flow = createFlow(app), team = app.team = createTeam(app), trip = app.trip = createTrip(app), run = app.run = createRun(app), tour = app.tour = createTour(app), maps = app.maps = createMaps(app), talk = app.talk = createTalk(app); app.ask = talk.ask; const tongues = app.tongues = createTongues(app); let live = null;

// ---- opening a map, and keeping it ----
const slim = m => m && { files: Object.fromEntries(Object.entries(m.files).map(([f, t]) => [f, T.squeeze(t)])), main: m.main };
function open(d, { opened = [], view, lang } = {}) {
  if (!wide() && !d.at && !d.start) d = { ...d, before: slim(d.before), after: slim(d.after) }; if (lang) d = tongues.dress(d, lang); if (run) run.stop(); if (tour) tour.stop({ quiet: true }); cut();
  const old = S.own && S.after ? M.B.g.title || tr`Your map` : ''; Object.assign(S, { id: d.id, own: !!d.own, title: d.title || '', before: d.before || null, after: d.after, start: d.start || d.after, home: d.home || null, pending: null, said: null, rows: d.rows || [], same: d.same || [], first: d.first || tongues.now(d), last: d.last || '', bare: d.bare || [], agent: false, answer: null, comment: '', opened: new Set(opened), at: '', sel: null, beat: null, edit: false, file: null, pos: undefined, doc: S.doc + 1 });
  past = []; future = []; lastKey = ''; talk.halt(); talk.show(''); S.view = view || 'after'; S.tab = 'flow'; trip.clear(); if (d.own && !d.id) { S.own = false; mine(); } if (live) live.sign(); if (!wide()) sheet('low');
  stage.still = true; mixed(STOP[S.view]); const up = refresh({ fit: 'fit', mix: STOP[S.view], fresh: true }); if (old && !d.start) toast(tr`${iso(old)} is under Your maps`); if (!view && !calm()) { const me = reel; idle = true; up.then(() => setTimeout(() => { if (idle && rolling(me) && !S.sel && !S.pending && !$('#menu').open) trip.start({ first: true }); }, 1100)); } return up;
}
const state = () => ({ v: 2, id: S.id, own: S.own, title: S.title, before: S.before, start: S.start, after: S.after, home: S.home, pending: S.pending, said: S.said, ...tongues.memo(), view: S.view, opened: [...S.opened], tab: S.tab }); let saving = 0;
function save() { if (S.id === 'live') return live && live.save(); clearTimeout(saving); saving = setTimeout(() => { const s = state(); maps.kept(maps.OLD, s); if (S.own && S.after && M.B.g.nodes.length + M.A.g.nodes.length) maps.keep({ id: S.id, own: true, before: S.before, start: S.start, after: S.after, home: S.home, ...tongues.memo(), view: S.pending ? 'after' : S.view, opened: s.opened }); }, 400); }
// The address can hold a map, as it is (#flow=...) or made small (#z=...), or name an example (#garage-approvals). Whoever went on with
// that map gets their own version back.
let small = { code: '', text: '' }, broken = false;
const behind = () => { const [, how, s] = location.hash.match(/^#(flow|z)(?:=|%3D)(.*)/s) || []; return how === 'z' ? { code: s, text: small.code === s ? small.text : '' } : { text: how ? safe(() => decodeURIComponent(s), '') : null }; };
const unfold = then => { const { code } = behind(); if (!code || code === small.code) return then(); FF('link').read(code).then(t => { small = { code, text: t || '' }; then(); }); };
function visit(last) {
  const h = location.hash.slice(1), { text } = behind(), [ex] = maps.named(h), u = text && T.unpack(text), to = ex ? ex.after : u && u.main && { files: N.reach(u.files, u.main), main: u.main }; if (text != null && !to) broken = true;
  // also where they have looked at it in another language since
  const was = last && last.own && last.start, began = was ? [was, ...(last.same || []).map(e => Object.values(e)).filter(l => l.some(m => tongues.alike(m, was))).flat()] : [];
  if (!to || began.some(m => JSON.stringify(slim(m)) === JSON.stringify(slim(to)))) return; if (ex) maps.example(h); else maps.openText(text);
}
function start(hot) {
  if (data.live) { live = app.live = createLive(app); return begin(); } let d = hot && hot.after ? hot : null; if (!d) visit(maps.kept(maps.OLD)); addEventListener('hashchange', () => unfold(() => { visit(); lost(); }));
  if (!S.after && !d) { const s = maps.kept(maps.OLD), ex = s && data.examples.find(e => e.id === s.id); if (s && s.after && s.after.files && (s.own || s.pending || !ex || JSON.stringify(slim(ex.after)) !== JSON.stringify(slim(s.after)))) d = s; }
  if (!S.after && d) { open({ ...d, start: d.start || d.after, own: d.own }, { opened: d.opened || [], view: d.view === 'before' && !d.before ? 'after' : d.view || 'after' }); if (d.pending) { suggest(d.pending, d.said); S.view = pair() ? 'changes' : 'after'; talk.offer(); refresh(); } S.tab = { time: 'flow' }[d.tab] || d.tab || S.tab; panel(); if (!hot) toast(tr`Your last map is back`, data.start ? tr`Open it as it was` : tr`Open the example`, () => (data.start ? open(data.start) : maps.example(location.hash.slice(1)))); }
  if (!S.after) { if (data.start) open(data.start); else if (data.examples.length) maps.example(); else maps.fresh(); }
  begin(); lost();
}
// a link that lost a part of itself says so, over whatever the page shows instead
function lost() { if (broken) maps.menu('cut'); broken = false; }
function begin() {
  sheet(S.sheet); talk.ask.start(); if (window.claude && window.claude.use) Promise.resolve().then(() => window.claude.use('downloads')).then(x => { maps.saver = x; }, () => {});
  SIDE.addEventListener('change', () => sheet(wide() ? 'low' : S.sheet)); addEventListener('resize', () => sheet(S.sheet));
  if (eye) for (const t of ['resize', 'scroll']) eye.addEventListener(t, clear); const lower = new ResizeObserver(keep); for (const e of [$('.panes'), $('#blank'), $('#menu'), $('#palette')]) lower.observe(e);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { panels.ed.paint(); inset(); });
}
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(state);
// in a frame on another page of the same artifact nobody calls back, so there the page starts by itself
if (hot && hot.ready && !window.frameElement) hot.ready(d => unfold(() => start(d))); else unfold(() => start(hot && hot.data));
window.flowform = { ...createAgents(app, talk), app };
})();
