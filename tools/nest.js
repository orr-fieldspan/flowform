// Maps inside maps: load them, open them in place, and compare two versions at every level. Runs in Node and in a browser.
// A level is one map: { file, text, g, R, children, maps, missing, errors, inside }. inside[<node id>] is the level of the map in that node.
// Opening a node seats its map where the node stood: links into the node reach the inner start, links out leave from the
// inner end, and the rest of the picture makes room. Inner ids and numbers carry the outer ones: manager/supplier, 3b.2.
const { parse, linkKey, facts, byId, FLOW } = require('./parse.js');
const { run, against, starts, mins, fmt } = require('./time.js');
const { drawn, cells } = require('./layout.js'), { path } = require('./path.js');
const ff = require('./flowform.js'), text = require('./text.js'), { risks: told } = require('./page.js'), { extent } = require('./extent.js');

// ---- load ----
const dir = f => f.replace(/[^/]*$/, '');
const join = (from, f) => {
  const out = [];
  for (const p of (f.startsWith('/') ? f : from + f).split('/')) { if (p === '..' && out.length && out[out.length - 1] !== '..') out.pop(); else if (p && p !== '.') out.push(p); }
  return (f.startsWith('/') || from.startsWith('/') ? '/' : '') + out.join('/');
};
// Which piece of the picture opens which map. A step opens its own, or that of the agent that does it; an agent that is drawn only
// on several steps opens on the first of them.
function doors(g) {
  const F = facts(g), here = new Set(drawn(g).map(n => n.id)), out = byId();
  for (const n of g.nodes) if (here.has(n.id) && F[n.id].drill) out[n.id] = F[n.id].drill;
  for (const n of g.nodes) if (n.a.drill && !here.has(n.id) && !Object.values(out).includes(n.a.drill)) { const s = g.nodes.find(s => s.kind === 'step' && s.a.by === n.id && !out[s.id]); if (s) out[s.id] = n.a.drill; }
  return out;
}
// read(name) returns the text of a file, or null when there is none. With `errors`, trouble is listed there as { file, line, text, fix }.
function load(read, file, { errors, seen = [], outer = [] } = {}) {
  const bad = errors && [], text = read(file) || '', g = Object.assign(parse(text, bad), { outer }), children = {}, maps = {}, inside = byId(), missing = [], door = doors(g);
  if (errors) for (const e of bad) if (!errors.some(x => x.file === file && x.line === e.line && x.text === e.text)) errors.push({ file, ...e });
  for (const n of g.nodes) if (n.a.drill) {
    const f = join(dir(file), n.a.drill), way = [...seen, file];
    if (way.includes(f)) {
      const text = 'drill loop: ' + [...way, f].map(x => x.replace(/^.*\//, '')).join(' > ');
      if (!errors) throw new Error('flowform: ' + text);
      errors.push({ file, line: n.line, text }); continue;
    }
    if (read(f) == null) { missing.push(n.a.drill); continue; }
    const m = maps[n.a.drill] = maps[n.a.drill] || load(read, f, { errors, seen: way, outer: [...g.nodes.filter(x => ['system', 'model'].includes(x.kind)), ...outer] });
    children[n.a.drill] = m.R;
  }
  for (const n of g.nodes) if (maps[door[n.id]]) inside[n.id] = maps[door[n.id]];
  return { file, text, g, R: run(g, children), children, maps, missing, errors: bad || [], inside };
}

// ---- versions: { files: { name: text }, main } ----
// the main file and every map inside it, and nothing else; read(name) returns a text, or null when there is none
function collect(read, main) {
  const out = {}, add = f => { const text = Object.hasOwn(out, f) ? null : read(f); if (text == null) return; out[f] = text; for (const n of parse(text, []).nodes) if (n.a.drill) add(join(dir(f), n.a.drill)); };
  add(main); return out;
}
const reach = (files, main) => collect(f => (Object.hasOwn(files, f) ? files[f] : null), main);
// Two versions as one set of files, the later one naming the earlier as its baseline. A file that both have under one name but
// with other text gets a second name in the earlier version.
function pack(after, before) {
  const files = reach(after.files, after.main); if (!before) return { files, main: after.main };
  const old = reach(before.files, before.main), to = {};
  for (const f in old) { let n = f, k = 1; while (Object.hasOwn(files, n) && files[n] !== old[f]) n = f.replace(/(\.\w+)?$/, (_, x) => `-before${k > 1 ? k : ''}${x || ''}`), k++; to[f] = n; }
  // a file whose text is the same in both versions still needs its own copy when a map inside it got another name
  const aim = f => { const L = old[f].split('\n'); for (const n of parse(old[f], []).nodes) { const t = n.a.drill && join(dir(f), n.a.drill); if (t && to[t] && to[t] !== t) L[n.line - 1] = text.setAttr(L[n.line - 1], 'drill', n.a.drill.replace(/[^/]*$/, to[t].replace(/^.*\//, ''))); } return L.join('\n'); };
  for (let again = true; again;) { again = false; for (const f in old) if (to[f] === f && files[f] === old[f] && aim(f) !== old[f]) { to[f] = f.replace(/(\.\w+)?$/, (_, x) => `-before${x || ''}`); again = true; } }
  const up = dir(after.main).split('/').filter(Boolean).map(() => '../').join('');
  files[after.main] = text.setHeader(files[after.main] || '', 'baseline', (up || './') + to[before.main]);
  for (const f in old) files[to[f]] ??= aim(f);
  return { files, main: after.main, before: to[before.main] };
}

// ---- finding things ----
// every map in a level, itself first, each file once
const levels = (level, seen = new Set()) => (seen.has(level.file) ? [] : (seen.add(level.file), [level, ...Object.values(level.inside).flatMap(m => levels(m, seen))]));
const last = path => path.split('/').pop();
// "manager/supplier" is node supplier of the map inside manager: { level, x } or null. A link is found by its key, with the way to its map in front of both ids.
function find(level, at) {
  const link = at.includes('|'), lv = at.split('|')[0].split('/').slice(0, -1).reduce((l, id) => l && l.inside[id], level), bare = link ? at.split('|').map((x, i) => (i % 2 ? x : last(x))).join('|') : last(at);
  const x = lv && (link ? lv.g.links.find(l => linkKey(l) === bare) : lv.g.nodes.find(n => n.id === bare)); return x ? { level: lv, x } : null;
}
// every node that has a map inside, as paths such as "manager" and "manager/supplier", outermost first
function openable(level, pre = '') {
  return Object.entries(level.inside).filter(([, m]) => m.g.nodes.length).flatMap(([id, m]) => [pre + id, ...openable(m, pre + id + '/')]);
}

// ---- compare ----
// The same step in two versions: its status, and what changed inside it. A child map that moved to another file is still the same map.
const paint = (level, st) => ({ ...level, status: Object.fromEntries([...level.g.nodes.map(n => ['n:' + n.id, st]), ...level.g.links.map(l => ['l:' + linkKey(l), st])]), changes: [], inside: byId(Object.entries(level.inside).map(([id, m]) => ({ id, m })), q => paint(q.m, st)) });
function compare(A, B) {
  const to = byId(B.g.nodes, n => n.a.drill), twin = { ...A.g, nodes: A.g.nodes.map(n => (A.maps[n.a.drill] && B.maps[to[n.id]] ? { ...n, a: { ...n.a, drill: to[n.id] } } : n)) };
  const d = ff.diff(twin, B.g), inside = byId(), status = d.status, changes = d.changes.map(([mark, text, at, of = at, keys = []]) => ({ mark, text, at, of, keys, path: [] }));
  for (const n of d.union.nodes) {
    const a = A.inside[n.id], b = B.inside[n.id], st = status['n:' + n.id];
    if (a && b) {
      const c = inside[n.id] = compare(a, b);
      if (!c.changes.length) continue;
      const k = `${c.changes.length} change${c.changes.length > 1 ? 's' : ''} inside`;
      status['d:' + n.id] = [status['d:' + n.id], k].filter(Boolean).join('\n');
      status['n:' + n.id] = status['n:' + n.id] || 'changed';
      const deep = at => at.replace(/^(..)(.*)$/, (_, t, key) => t + under(n.id + '/', key)); changes.push(...c.changes.map(x => ({ ...x, at: deep(x.at), of: deep(x.of), path: [n.name, ...x.path] })));
    } else if (b || a) inside[n.id] = st === 'added' || st === 'removed' ? paint(b || a, st) : b || a;
  }
  return { file: B.file, g: d.union, R: B.R, before: against(A.R, B.R), from: A, to: B, children: { ...A.children, ...B.children }, maps: B.maps, missing: B.missing, inside, status, changes };
}
const under = (pre, key) => (key.includes('|') ? key.split('|').map((x, i) => (i % 2 ? x : pre + x)).join('|') : pre + key);
// the nodes to open so that every change is in the picture
const changedInside = level => [...new Set((level.changes || []).flatMap(c => c.at.slice(2).split('|')[0].split('/').slice(0, -1).map((_, i, p) => p.slice(0, i + 1).join('/'))))];

// ---- open in place ----
const words = s => new Set(String(s || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []);
const alike = (a, b) => [...words(a)].filter(w => words(b).has(w)).length;
const NEAR = 60, U = 12; // closer than this along an axis counts as the same row or column; the lattice that everything stands on
// the room around a whole map, and inside the sheet of one that is opened in place: left, top, right, bottom
const EDGE = [36, 28, 36, 36], SHEET = [26, 48, 26, 26];

// While somebody edits a map its pieces stay where they are: a changed map starts from the places it had in the picture before.
// opt.memory is an object the caller keeps from one drawing of the same document to the next.
function seating(memory, pre, g, opt) {
  if (!memory) return opt;
  const gone = Object.keys(opt.status || {}).filter(k => opt.status[k] === 'removed'), sig = JSON.stringify([gone, g.nodes.map(n => [n.id, n.kind, n.a.at, n.a.by, n.a.on]), g.links.map(l => [l.from, l.type, l.to, l.a.via, l.a.p])]), was = memory[pre];
  const prev = !was ? undefined : was.sig === sig ? was.prev : was.cells, own = { ...opt, prev };
  if (!was || was.sig !== sig) memory[pre] = { sig, prev, cells: cells(g, own) };
  return own;
}

// The way of the work through one map, as path.js tells it. A comparison has that of the later version, and with not: 'added' the
// one of the earlier version.
function wayOf({ g, R, status = {} }, not = 'removed') {
  const stays = k => status[k] !== not, left = { ...g, nodes: g.nodes.filter(n => stays('n:' + n.id)), links: g.links.filter(l => stays('l:' + linkKey(l))) };
  return left.nodes.length ? path(left, R) : { at: {}, on: {}, segments: [], stages: [], told: [] };
}
// What render() has to know about an opened level. Two versions in one picture: shares, the road and the moving cards are those of the
// later one, and the earlier one only says which way the work went. Where the map inside a step ends, the work goes on in the map around it.
function drawing(level, o) {
  const runs = (not, { stages }) => {
    const gone = k => o.status[k] === not, left = o.g.links.filter(l => !gone('l:' + linkKey(l))), on = new Set(left.filter(l => FLOW.includes(l.type)).map(l => l.from));
    // a step that both versions have names whoever does it now, also if that is somebody new, and an arrow from outside leads to the
    // start that an opened map has now
    const does = new Set([...o.g.nodes.filter(n => !gone('n:' + n.id)).flatMap(n => [n.a.by, n.a.on]), ...left.flatMap(l => [l.from, l.to])]);
    // an end in the map of somebody who works on a stage is not where the work ends either: whoever gave the order goes on
    const goes = n => n.kind === 'end' && (on.has(n.id) || (n.a.status !== 'dropped' && stages.some(q => q.on.includes(n.id))));
    return run({ ...o.g, nodes: o.g.nodes.filter(n => !gone('n:' + n.id) || does.has(n.id)).map(n => (goes(n) ? { ...n, kind: 'trigger' } : n)), links: left }, o.children);
  };
  return { run: runs('removed', o.led), ...(level.status && o.frames.length ? { earlier: runs('added', o.led.was) } : {}), numbers: { at: o.at, on: o.on }, led: o.led, status: level.status && o.status, children: o.children };
}
// opened: a Set of paths. Returns { g, numbers, led, status, children, frames, layout, moved, made } for render(). led: who leads whom, and
// the arrows that only tell somebody to start, as path() takes them; was: the same in the earlier version. moved: { arrow of the map: the
// road that shows it }, made: { road that has no arrow of its own: the arrow it ends with }
// num: what stands in front of the numbers in this map, or null when they get none. shared: the programs and models that the maps
// around this one declare, by the names they are called here
function open(level, opened = new Set(), opt = {}, pre = '', num = '', shared = byId()) {
  if (!drawn(level.g).length) return { g: { ...level.g, nodes: [], links: [], zones: [] }, at: {}, on: {}, led: { stages: [], told: [], was: { stages: [], told: [] } }, status: {}, children: {}, frames: [], moved: {}, made: {}, brief: {}, turn: {}, layout: { P: {}, W: 0, H: 0 }, entry: null, exits: [], self: () => null, rect: [0, 0, 0, 0], room: { l: 0, r: 0, t: 0, b: 0 } };
  const { g } = level, F = facts(g), way = wayOf(level), was = level.status && wayOf({ ...level, R: level.before || level.R }, 'added'), { at, on } = way, status = level.status || {}, by = byId(g.nodes), seats = new Set(drawn(g).map(n => n.id)), names = byId([...Object.keys(shared).map(id => ({ id, full: shared[id] })), ...g.nodes.filter(n => ['system', 'model'].includes(n.kind)).map(n => ({ id: n.id, full: pre + n.id }))], q => q.full);
  // a picture that borrows its places from another one does not look for its own, and on a phone all maps stand in one column
  const called = o => byId(num == null ? [] : Object.keys(o).map(id => ({ id })), ({ id }) => num + o[id]), kids = byId(), flat = f => byId([...seats].map(id => ({ id })), f), L = opt.borrowed || opt.portrait ? { P: flat(() => [0, 0]), S: flat(() => ({ l: 0, r: 0, t: 0, b: 0 })), W: 0, H: 0 } : ff.layout(g, seating(opt.memory, pre, g, { ...opt, ...(pre ? { minW: 0, numbers: { at: called(at), on: called(on) } } : {}), ribbons: undefined, run: level.R, children: level.children, status: level.status, versions: [level.from, level.to].filter(Boolean).map(v => ({ g: v.g, children: v.children, run: v.R })) })); // each map by its own main way; and one inside another has no page around it, and longer numbers
  for (const id of seats) if (level.inside[id] && level.inside[id].g.nodes.length && opened.has(pre + id)) {
    // somebody who does several things has a number on each of them, and none on the tile; a conductor has none at all
    const no = at[id] || Object.keys(on).filter(k => k.startsWith(id + '|')).map(k => on[k])[0]; kids[id] = open(level.inside[id], opened, opt, pre + id + '/', no && num != null ? `${num}${no}.` : null, names);
  }
  const out = { g: { ...g, nodes: [], links: [], zones: g.zones.map(z => ({ ...z, id: pre + z.id })), hidden: (g.hidden || []).map(id => pre + id) }, at: byId(), on: {}, status: {}, children: {}, frames: [], moved: {}, made: {}, brief: {}, turn: {} };
  for (const n of g.nodes) {
    const a = { ...n.a }, k = kids[n.id];
    if (a.by) a.by = pre + a.by;
    if (a.on) a.on = pre + a.on;
    for (const k of ['runtime', 'model']) if (names[a[k]]) a[k] = names[a[k]];
    if (a.drill) { const f = pre + a.drill; if (level.children[a.drill]) out.children[f] = level.children[a.drill]; a.drill = f; }
    // the map of somebody with several steps opens here, but its time belongs to none of them
    else if (level.inside[n.id] && !F[n.id].drill) a.drill = `${pre}inside ${n.id}`;
    out.g.nodes.push({ ...n, id: pre + n.id, a });
    for (const t of ['n:', 'd:', 'o:', 'r:']) if (status[t + n.id]) out.status[t + pre + n.id] = status[t + n.id];
    if (at[n.id] && num != null) out.at[pre + n.id] = num + at[n.id];
    if (!k) continue;
    out.g.hidden.push(pre + n.id); for (const f of ['nodes', 'links', 'zones', 'hidden']) out.g[f].push(...(k.g[f] || [])); // its map takes its place
    for (const f of ['at', 'on', 'status', 'children', 'moved', 'made', 'brief', 'turn']) Object.assign(out[f], k[f]);
  }
  // where a link of the outer map meets an opened one
  const into = id => (kids[id] ? kids[id].entry : pre + id), self = id => (kids[id] ? kids[id].self(by[id]) : pre + id);
  const from = l => {
    const k = kids[l.from];
    if (!k) return [pre + l.from];
    if (!FLOW.includes(l.type) || l.type === 'calls') return [self(l.from)];
    const ways = g.links.filter(x => x.from === l.from && FLOW.includes(x.type) && x.type !== 'calls');
    if (ways.length < 2) return k.exits.map(e => e.id);
    const best = k.exits.map(e => [alike(e.name, `${l.label} ${by[l.to].name}`), e.id]).sort((a, b) => b[0] - a[0])[0];
    return [best[0] ? best[1] : k.exits[0].id];
  };
  // The work goes past a conductor from one of its staff to the next. When its map is open, only what comes from outside the stage
  // goes through that map, and the others hand over directly.
  const lead = byId(way.stages, q => q.on), skip = new Set(), real = new Set(g.links.map(linkKey));
  for (const w of [way, was]) if (w) {
    for (const s of w.segments) if (!real.has(s.key)) out.made[under(pre, s.key)] = under(pre, linkKey(s.via.at(-1)));
    const stage = byId(w.stages.filter(q => kids[q.id]), q => q.on); w.told.filter(l => stage[l.from]).forEach(l => skip.add(linkKey(l)));
    for (const s of w === was ? w.segments.filter(s => s.keys.some(k => status['l:' + k] === 'removed')) : w.segments) {
      // everybody it goes by, and the arrows between them. When nobody hands it back, there is none to the first conductor
      const back = s.via[0].from === s.from, by_ = [s.from, ...(back ? [] : [s.via[0].from]), ...s.via.map(l => l.to)], arrows = [...(back ? [] : [null]), ...s.via], past = i => i < by_.length - 1 && !!stage[by_[i]] && stage[by_[i]].includes(s.from);
      for (let i = 0, k; i < arrows.length; i = k) {
        for (k = i + 1; past(k);) k++; if (k === i + 1) continue;
        const mine = arrows.slice(i, k).filter(Boolean), last = mine.at(-1), passed = by_.slice(i + 1, k), keys = s.keys.filter(q => { const [a, , b] = q.split('|'); return passed.includes(a) || passed.includes(b); }), st = keys.map(q => status['l:' + q]).find(Boolean), gate = by[by_[i]].kind === 'gate';
        from({ ...mine[0], from: by_[i] }).forEach((f, j) => {
          const a = Object.assign({}, ...mine.map(l => (l.type === 'runs' ? { ...l.a, ct: undefined } : l.a)), k === arrows.length && s.l.a.wait ? { wait: s.l.a.wait } : {}), l = { ...last, nth: undefined, type: 'hand', from: f, to: into(by_[k]), label: gate ? mine[0].label : s.name, a: Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined)) };
          for (let n = 2; out.g.links.some(o => linkKey(o) === linkKey(l)); n++) l.nth = n;
          const key = linkKey(l), n = last.type === 'runs' && last.a.ct && out.g.nodes.find(n => n.id === l.to); if (n) n.a.ct ??= last.a.ct;
          out.g.links.push(l); if (st) out.status['l:' + key] = st; for (const q of keys) { skip.add(q); if (!j) out.moved[under(pre, q)] ??= key; if (on[q] && num != null) out.on[key] ??= num + on[q]; }
          if (!j && k === arrows.length) out.moved[under(pre, s.key)] = key;
        });
      }
    }
  }
  for (const l of g.links) {
    if (skip.has(linkKey(l))) continue;
    // the work waits before an opened step as it does before a closed one, so its wait stands on the way in
    const to = FLOW.includes(l.type) || l.type === 'rework' ? into(l.to) : self(l.to), st = status['l:' + linkKey(l)], no = num != null && on[linkKey(l)], due = kids[l.to] && FLOW.includes(l.type) && l.type !== 'calls' && by[l.to].a.wait;
    from(l).forEach((f, i) => {
      const m = { ...l, from: f, to, a: { ...(due ? { wait: due } : {}), ...l.a, ...(l.a.via ? { via: self(l.a.via) } : {}) } }, key = linkKey(m), what = status['w:' + linkKey(l)], risk = status['r:' + linkKey(l)];
      out.g.links.push(m);
      if (no) out.on[key] = num + no;
      if (st) out.status['l:' + key] = st;
      if (what) out.status['w:' + key] = what;
      if (risk) out.status['r:' + key] = risk;
      if (L.brief && L.brief[linkKey(l)]) out.brief[key] = true;
      if (pre && L.bent && L.bent[linkKey(l)] && !kids[l.from] && !kids[l.to]) out.turn[key] = L.bent[linkKey(l)]; // others stand beside it now, but it turns as before
      if (!i) out.moved[under(pre, linkKey(l))] = key;
    });
  }
  // Who leads whom in the whole picture. Whoever stands on a stage brings the map along that is open there
  const whole = id => [pre + id, ...(kids[id] ? drawn(kids[id].g).map(n => n.id) : [])], led = (w, part) => ({ stages: [...w.stages.map(q => ({ id: pre + q.id, on: q.on.flatMap(whole), runs: q.runs.map(i => pre + i), in: q.in && pre + q.in })), ...Object.values(kids).flatMap(k => part(k.led).stages)], told: [...w.told.map(linkKey).filter(k => !skip.has(k)).map(k => out.moved[under(pre, k)]).filter(Boolean), ...Object.values(kids).flatMap(k => part(k.led).told)] });
  out.led = { ...led(way, q => q), was: led(was || way, q => q.was) };
  // how the level above sees this map; in a comparison, how it sees what is still there in the later version
  const stay = g.nodes.filter(n => seats.has(n.id) && status['n:' + n.id] !== 'removed'), here = stay.length ? stay : g.nodes.filter(n => seats.has(n.id)), is = new Set(here.map(n => n.id));
  const now = stay.length ? { ...g, nodes: here, links: g.links.filter(l => status['l:' + linkKey(l)] !== 'removed') } : g, first = starts(now).find(i => is.has(i)) || here[0].id, ends = here.filter(n => n.kind === 'end' && n.a.status !== 'dropped');
  const last = ends.length ? ends : here.filter(n => n.kind !== 'end' && now.links.some(l => l.to === n.id && FLOW.includes(l.type)) && !now.links.some(l => l.from === n.id && FLOW.includes(l.type) && l.type !== 'calls'));
  out.entry = into(first);
  out.exits = (last.length ? last : here.slice(-1)).flatMap(n => (kids[n.id] ? kids[n.id].exits : [{ id: pre + n.id, name: n.name }]));
  out.self = n => { const hit = here.find(x => x.id === n.id) || here.find(x => x.name === n.name) || here.find(x => !['trigger', 'gate', 'end', 'store', 'knowledge'].includes(x.kind)); return hit ? self(hit.id) : out.entry; };
  // every opened map lies on a sheet of its own, the inner ones on top
  const sheet = id => ({ id: pre + id, name: by[id].name, title: level.inside[id].g.title, no: at[id] && num != null ? num + at[id] : '', on: (lead[id] || []).map(i => pre + i), status: status['n:' + id] });
  if (opt.portrait) {
    for (const id of seats) if (kids[id]) out.frames.push(sheet(id), ...kids[id].frames);
    if (pre || opt.borrowed) return out;
    const all = drawn(out.g).map(n => n.id), pair = [level.from, level.to].filter(Boolean); out.layout = ff.layout(out.g, { ...opt, ...drawing(level, out), frames: out.frames, versions: pair.map(v => { const o = open(v, opened, { ...opt, borrowed: true }); return { g: o.g, ...drawing(v, o) }; }), maps: out.frames.map(({ id, on }) => ({ id, on: all.filter(i => i.startsWith(id + '/')), staff: all.filter(i => on.some(o => i === o || i.startsWith(o + '/'))) })) });
    for (const f of out.frames) Object.assign(f, out.layout.rects[f.id]); out.views = new Map(pair.map((v, i) => [v, out.layout.versions[i]])); return out;
  }
  // the map of a conductor begins right above the first one it conducts
  for (const { id, on } of way.stages) { const first = kids[id] && on.find(i => L.P[i]); if (first) L.P[id] = [L.P[first][0], L.P[id][1]]; }
  // The opened node has grown to the size of its map. Everything else steps aside, whole rows and columns of it, and keeps its distance.
  const P = byId([...seats].map(id => ({ id })), q => [...L.P[q.id]]), size = id => (kids[id] ? kids[id].room : L.S[id]);
  const push = (o, axis, sign, far, near, meets) => {
    const on = id => sign * (L.P[id][axis] - L.P[o][axis]) > NEAR, gap = id => Math.max(48, Math.min(150, sign * (L.P[id][axis] - L.P[o][axis]) - L.S[o][far] - L.S[id][near]));
    const by = Math.max(0, ...[...seats].filter(id => on(id) && meets(id)).map(id => size(o)[far] + gap(id) + size(id)[near] - sign * (P[id][axis] - P[o][axis]))); for (const id of seats) if (on(id)) P[id][axis] += sign * Math.ceil(by / U) * U;
  };
  for (const o in kids) for (const [sign, far, near] of [[1, 'r', 'l'], [-1, 'l', 'r']]) push(o, 0, sign, far, near, id => Math.abs(L.P[id][1] - L.P[o][1]) <= NEAR);
  for (const o in kids) for (const [sign, far, near] of [[1, 'b', 't'], [-1, 't', 'b']]) push(o, 1, sign, far, near, id => P[id][0] - size(id).l < P[o][0] + size(o).r + 20 && P[id][0] + size(id).r > P[o][0] - size(o).l - 20);
  const box = [1e9, 1e9, -1e9, -1e9], all = byId(), tall = byId();
  for (const id of seats) {
    const [x, y] = P[id], q = size(id), k = kids[id]; [x - q.l, y - q.t, x + q.r, y + q.b].forEach((v, i) => { box[i] = (i < 2 ? Math.min : Math.max)(box[i], v); });
    if (!k) { all[pre + id] = [x, y]; if (L.tall) tall[pre + id] = L.tall[id]; continue; }
    const [ex, ey] = k.layout.P[k.entry], mx = x - ex, my = y - ey, r = k.rect;
    for (const q in k.layout.P) all[q] = [k.layout.P[q][0] + mx, k.layout.P[q][1] + my]; Object.assign(tall, k.layout.tall);
    out.frames.push({ ...sheet(id), x0: r[0] + mx, y0: r[1] + my, x1: r[2] + mx, y1: r[3] + my }, ...k.frames.map(f => ({ ...f, x0: f.x0 + mx, x1: f.x1 + mx, y0: f.y0 + my, y1: f.y1 + my })));
  }
  // words at the edges that made the page of this map wider need that room on its sheet as well
  const [l, r_] = L.wider || [0, 0]; box[0] -= l; box[2] += r_ + (L.spare || 0);
  const edge = pre ? SHEET.map(v => v + 6) : EDGE, dx = Math.floor((box[0] - edge[0]) / U) * U, dy = Math.floor((box[1] - edge[1]) / U) * U;
  for (const q in all) all[q] = [all[q][0] - dx, all[q][1] - dy];
  for (const f of out.frames) { f.x0 -= dx; f.x1 -= dx; f.y0 -= dy; f.y1 -= dy; }
  // with nothing open it is the picture as it has been tried
  if (pre || out.frames.length) out.layout = { P: all, tall, brief: out.brief, turn: out.turn, W: box[2] - dx + edge[2], H: box[3] - dy + edge[3] }; else { out.layout = L; out.views = new Map([level.from, level.to].filter(Boolean).map((v, i) => [v, (L.versions || [])[i]])); }
  const [sx, sy] = all[out.entry], r = out.rect = [box[0] - dx - SHEET[0], box[1] - dy - SHEET[1], box[2] - dx + SHEET[2], box[3] - dy + SHEET[3]];
  out.room = { l: sx - r[0], r: r[2] - sx, t: sy - r[1], b: r[3] - sy };
  return out;
}

// ---- draw ----
// One picture of a level with some of its maps open. `like` borrows the places of another opened level, so before and after line up.
// `where` writes on every piece of the picture where it is, for a page that shows only what is near its window.
function draw(level, { opened, like, where, ...opt } = {}) {
  const o = open(level, new Set(opened || []), like ? { ...opt, borrowed: true } : opt), places = like || o, report = {}, ids = new Set(o.frames.map(f => f.id));
  const svg = ff.render(o.g, { ...opt, ...drawing(level, o), layout: { ...places.layout, ...(places.views && places.views.get(level)) }, frames: places.frames.filter(f => ids.has(f.id)).map(f => ({ ...f, status: (o.frames.find(x => x.id === f.id) || f).status })), report });
  return { ...(where ? extent(svg) : { svg }), report, opened: o };
}

// What to look at twice in a change, in this map and in those inside it
const risks = (d, say) => [...told(d.g, drawn(d.g), d.status || {}, undefined, say), ...Object.values(d.inside).flatMap(x => risks(x, say))].filter((t, i, all) => all.indexOf(t) === i);
// What changed, in Markdown, for a pull request or a message
function summary(d, notes = []) {
  const line = R => { const m = R.main; return `${fmt(m.total)} (${fmt(m.work)} work, ${fmt(m.wait)} waiting)`; }, dl = d.R.main.total - d.before.main.total;
  const way = d.R.paths.length > 1 || d.before.paths.length > 1 ? 'Time on the main way' : 'Time for one run';
  const time = d.before.main.total || d.R.main.total ? `**${way}:** ${line(d.before)} → ${line(d.R)}, ${Math.abs(dl) < .5 ? 'no change' : (dl < 0 ? '−' : '+') + fmt(Math.abs(dl))}\n\n` : '';
  const cnt = k => d.changes.filter(c => c.mark === k).length, list = d.changes.map(c => `- **${c.mark}** ${[...c.path, c.text].join(' › ')}`).join('\n'), head = `**${cnt('+')} added · ${cnt('−')} removed · ${cnt('~')} changed**`;
  const found = notes.length ? `\n\n<details><summary>Map check: ${notes.length} to look at</summary>\n\n${notes.map(x => `- ${x.text}`).join('\n')}\n</details>` : '';
  const risk = risks(d).join(' · ');
  return time + (risk && `**Risk:** ${risk}\n\n`) + (!d.changes.length ? '_No change to the process map._' : d.changes.length > 10 ? `${head}\n\n<details><summary>All changes</summary>\n\n${list}\n</details>` : `${head}\n\n${list}`) + found;
}

module.exports = { load, join, collect, reach, pack, levels, find, openable, compare, changedInside, under, open, draw, risks, summary, mins };
