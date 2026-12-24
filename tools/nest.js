// Maps inside maps: load them, open them in place, and compare two versions at every level. Runs in Node and in a browser.
// A level is one map: { file, text, g, R, children, maps, missing, errors, inside }. inside[<node id>] is the level of the map in that node.
// Opening a node seats its map where the node stood: links into the node reach the inner start, links out leave from the
// inner end, and the rest of the picture makes room. Inner ids and numbers carry the outer ones: manager/supplier, 3b.2.
const { parse, linkKey, facts, FLOW } = require('./parse.js');
const { run, starts, mins, fmt } = require('./time.js');
const { drawn, cells } = require('./layout.js');
const ff = require('./flowform.js'), text = require('./text.js');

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
  const F = facts(g), here = new Set(drawn(g).map(n => n.id)), out = {};
  for (const n of g.nodes) if (here.has(n.id) && F[n.id].drill) out[n.id] = F[n.id].drill;
  for (const n of g.nodes) if (n.a.drill && !here.has(n.id) && !Object.values(out).includes(n.a.drill)) { const s = g.nodes.find(s => s.kind === 'step' && s.a.by === n.id && !out[s.id]); if (s) out[s.id] = n.a.drill; }
  return out;
}
// read(name) returns the text of a file, or null when there is none. With `errors`, trouble is listed there as { file, line, text, fix }.
function load(read, file, { errors, seen = [] } = {}) {
  const bad = errors && [], text = read(file) || '', g = parse(text, bad), children = {}, maps = {}, inside = {}, missing = [], door = doors(g);
  if (errors) for (const e of bad) if (!errors.some(x => x.file === file && x.line === e.line && x.text === e.text)) errors.push({ file, ...e });
  for (const n of g.nodes) if (n.a.drill) {
    const f = join(dir(file), n.a.drill), way = [...seen, file];
    if (way.includes(f)) {
      const text = 'drill loop: ' + [...way, f].map(x => x.replace(/^.*\//, '')).join(' > ');
      if (!errors) throw new Error('flowform: ' + text);
      errors.push({ file, line: n.line, text }); continue;
    }
    if (read(f) == null) { missing.push(n.a.drill); continue; }
    const m = maps[n.a.drill] = maps[n.a.drill] || load(read, f, { errors, seen: way });
    children[n.a.drill] = m.R;
  }
  for (const n of g.nodes) if (maps[door[n.id]]) inside[n.id] = maps[door[n.id]];
  return { file, text, g, R: run(g, children), children, maps, missing, errors: bad || [], inside };
}

// ---- versions: { files: { name: text }, main } ----
// the main file and every map inside it, and nothing else; read(name) returns a text, or null when there is none
function collect(read, main) {
  const out = {}, add = f => { const text = f in out ? null : read(f); if (text == null) return; out[f] = text; for (const n of parse(text, []).nodes) if (n.a.drill) add(join(dir(f), n.a.drill)); };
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
const paint = (level, st) => ({ ...level, status: Object.fromEntries([...level.g.nodes.map(n => ['n:' + n.id, st]), ...level.g.links.map(l => ['l:' + linkKey(l), st])]), changes: [], inside: Object.fromEntries(Object.entries(level.inside).map(([k, m]) => [k, paint(m, st)])) });
function compare(A, B) {
  const to = Object.fromEntries(B.g.nodes.map(n => [n.id, n.a.drill])), twin = { ...A.g, nodes: A.g.nodes.map(n => (A.maps[n.a.drill] && B.maps[to[n.id]] ? { ...n, a: { ...n.a, drill: to[n.id] } } : n)) };
  const d = ff.diff(twin, B.g), inside = {}, status = d.status, changes = d.changes.map(([mark, text, at]) => ({ mark, text, at, path: [] }));
  for (const n of d.union.nodes) {
    const a = A.inside[n.id], b = B.inside[n.id], st = status['n:' + n.id];
    if (a && b) {
      const c = inside[n.id] = compare(a, b);
      if (!c.changes.length) continue;
      const k = `${c.changes.length} change${c.changes.length > 1 ? 's' : ''} inside`;
      status['d:' + n.id] = st === 'changed' ? `${status['d:' + n.id]}, ${k}` : k;
      status['n:' + n.id] = status['n:' + n.id] || 'changed';
      changes.push(...c.changes.map(x => ({ ...x, at: x.at.replace(/^(..)(.*)$/, (_, t, key) => t + under(n.id + '/', key)), path: [n.name, ...x.path] })));
    } else if (b || a) inside[n.id] = st === 'added' || st === 'removed' ? paint(b || a, st) : b || a;
  }
  return { file: B.file, g: d.union, R: B.R, before: A.R, from: A, to: B, children: { ...A.children, ...B.children }, maps: B.maps, missing: B.missing, inside, status, changes };
}
const under = (pre, key) => (key.includes('|') ? key.split('|').map((x, i) => (i % 2 ? x : pre + x)).join('|') : pre + key);
// the nodes to open so that every change is in the picture
const changedInside = level => [...new Set((level.changes || []).flatMap(c => c.at.slice(2).split('|')[0].split('/').slice(0, -1).map((_, i, p) => p.slice(0, i + 1).join('/'))))];

// ---- open in place ----
const words = s => new Set(String(s || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []);
const alike = (a, b) => [...words(a)].filter(w => words(b).has(w)).length;
const NEAR = 60; // closer than this along an axis counts as the same row or column

// While somebody edits a map its pieces stay where they are: a changed map starts from the places it had in the picture before.
// opt.memory is an object the caller keeps from one drawing of the same document to the next.
function seating(memory, pre, g, opt) {
  if (!memory) return opt;
  const key = `${opt.portrait ? 'v' : 'h'} ${pre}`, gone = Object.keys(opt.status || {}).filter(k => opt.status[k] === 'removed'), sig = JSON.stringify([gone, g.nodes.map(n => [n.id, n.kind, n.a.at, n.a.by, n.a.on]), g.links.map(l => [l.from, l.type, l.to, l.a.via, l.a.p])]), was = memory[key];
  const prev = !was ? undefined : was.sig === sig ? was.prev : was.cells, own = { ...opt, prev };
  if (!was || was.sig !== sig) memory[key] = { sig, prev, cells: cells(g, opt.portrait ? { perRow: 14, ...own } : own) };
  return own;
}

// opened: a Set of paths. Returns { g, order, status, children, frames, layout, moved } for render().
function open(level, opened = new Set(), opt = {}, pre = '', num = '') {
  if (!drawn(level.g).length) return { g: { ...level.g, nodes: [], links: [], zones: [] }, order: {}, status: {}, children: {}, frames: [], moved: {}, layout: { P: {}, W: 0, H: 0 }, entry: null, exits: [], self: () => null, rect: [0, 0, 0, 0], room: { l: 0, r: 0, u: 0, d: 0 } };
  const { g } = level, F = facts(g), order = level.order || level.R.order, status = level.status || {}, by = Object.fromEntries(g.nodes.map(n => [n.id, n])), seats = new Set(drawn(g).map(n => n.id));
  // a picture that borrows its places from another one does not look for its own
  const kids = {}, L = opt.borrowed ? { P: Object.fromEntries([...seats].map(id => [id, [0, 0]])), W: 0, H: 0 } : ff.layout(g, seating(opt.memory, pre, g, { ...opt, children: level.children, status }));
  for (const id of seats) if (level.inside[id] && level.inside[id].g.nodes.length && opened.has(pre + id)) {
    const into = g.links.find(l => l.to === id && order[linkKey(l)]);
    kids[id] = open(level.inside[id], opened, opt, pre + id + '/', num + (into ? order[linkKey(into)] : '0') + '.');
  }
  const out = { g: { ...g, nodes: [], links: [], zones: g.zones.map(z => ({ ...z, id: pre + z.id })), hidden: (g.hidden || []).map(id => pre + id) }, order: {}, status: {}, children: {}, frames: [], moved: {} };
  for (const n of g.nodes) {
    const a = { ...n.a }, k = kids[n.id];
    if (a.by) a.by = pre + a.by;
    if (a.on) a.on = pre + a.on;
    if (a.drill) { const f = pre + a.drill; if (level.children[a.drill]) out.children[f] = level.children[a.drill]; a.drill = f; }
    // the map of somebody with several steps opens here, but its time belongs to none of them
    else if (level.inside[n.id] && !F[n.id].drill) a.drill = `${pre}inside ${n.id}`;
    out.g.nodes.push({ ...n, id: pre + n.id, a });
    for (const t of ['n:', 'd:']) if (status[t + n.id]) out.status[t + pre + n.id] = status[t + n.id];
    if (!k) continue;
    for (const f of ['nodes', 'links', 'zones', 'hidden']) out.g[f].push(...(k.g[f] || []));
    for (const f of ['order', 'status', 'children', 'moved']) Object.assign(out[f], k[f]);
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
  for (const l of g.links) {
    const to = FLOW.includes(l.type) || l.type === 'rework' ? into(l.to) : self(l.to), st = status['l:' + linkKey(l)], no = order[linkKey(l)];
    from(l).forEach((f, i) => {
      const m = { ...l, from: f, to, a: l.a.via ? { ...l.a, via: self(l.a.via) } : l.a }, key = linkKey(m), what = status['w:' + linkKey(l)];
      out.g.links.push(m);
      if (no) out.order[key] = num + no;
      if (st) out.status['l:' + key] = st;
      if (what) out.status['w:' + key] = what;
      if (!i) out.moved[under(pre, linkKey(l))] = key;
    });
  }
  // everything else steps aside: right of the opened node moves right, below moves down, and so on
  const P = Object.fromEntries([...seats].map(id => [id, [...L.P[id]]]));
  for (const o in kids) {
    const e = kids[o].room, gap = (axis, sign) => Math.min(...[...seats].map(id => sign * (L.P[id][axis] - L.P[o][axis])).filter(d => d > NEAR));
    // the opened map gets everything up to half way to its nearest neighbour, which keeps `need` for itself
    const push = (axis, sign, want, need) => { const half = gap(axis, sign) / 2, by = Math.max(0, want - half) + Math.max(0, need - half); for (const id of seats) if (sign * (L.P[id][axis] - L.P[o][axis]) > NEAR) P[id][axis] += sign * by; };
    push(0, 1, e.r, 104); push(0, -1, e.l, 104); push(1, 1, e.d, 104); push(1, -1, e.u, 140);
  }
  const box = [1e9, 1e9, -1e9, -1e9], grow = (x0, y0, x1, y1) => { box[0] = Math.min(box[0], x0); box[1] = Math.min(box[1], y0); box[2] = Math.max(box[2], x1); box[3] = Math.max(box[3], y1); };
  const bottom = L.H - Math.max(...Object.values(L.P).map(p => p[1])), all = {};
  for (const id of seats) {
    const [x, y] = P[id], k = kids[id];
    if (!k) { all[pre + id] = [x, y]; grow(x - 150, y - 128, x + 150, y + (L.P[id][1] > L.H - bottom - 60 ? bottom : 90)); continue; }
    const [ex, ey] = k.layout.P[k.entry], mx = x - ex, my = y - ey, r = k.rect, m = level.inside[id];
    for (const q in k.layout.P) all[q] = [k.layout.P[q][0] + mx, k.layout.P[q][1] + my];
    out.frames.push({ id: pre + id, name: by[id].name, title: m.g.title, status: status['n:' + id], x0: r[0] + mx, y0: r[1] + my, x1: r[2] + mx, y1: r[3] + my }, ...k.frames.map(f => ({ ...f, x0: f.x0 + mx, x1: f.x1 + mx, y0: f.y0 + my, y1: f.y1 + my })));
    grow(r[0] + mx - 28, r[1] + my - 22, r[2] + mx + 28, r[3] + my + 26);
  }
  for (const q in all) all[q] = [all[q][0] - box[0], all[q][1] - box[1]];
  for (const f of out.frames) { f.x0 -= box[0]; f.x1 -= box[0]; f.y0 -= box[1]; f.y1 -= box[1]; }
  out.layout = { P: all, W: box[2] - box[0], H: box[3] - box[1], hub: L.hub && pre + L.hub, round: L.round };
  // how the level above sees this map
  const first = starts(g).find(i => seats.has(i)) || [...seats][0], ends = g.nodes.filter(n => n.kind === 'end' && n.a.status !== 'dropped' && seats.has(n.id));
  const last = ends.length ? ends : g.nodes.filter(n => seats.has(n.id) && n.kind !== 'end' && g.links.some(l => l.to === n.id && FLOW.includes(l.type)) && !g.links.some(l => l.from === n.id && FLOW.includes(l.type) && l.type !== 'calls'));
  out.entry = into(first);
  out.exits = (last.length ? last : [by[[...seats].pop()]]).flatMap(n => (kids[n.id] ? kids[n.id].exits : [{ id: pre + n.id, name: n.name }]));
  out.self = n => { const hit = g.nodes.find(x => seats.has(x.id) && x.id === n.id) || g.nodes.find(x => seats.has(x.id) && x.name === n.name) || g.nodes.find(x => seats.has(x.id) && !['trigger', 'gate', 'end', 'store', 'knowledge'].includes(x.kind)); return hit ? self(hit.id) : out.entry; };
  const [sx, sy] = all[out.entry], rect = out.rect = [22, 6, out.layout.W - 22, out.layout.H - 18];
  out.room = { l: sx - rect[0] + 10, r: rect[2] - sx + 10, u: sy - rect[1] + 16, d: rect[3] - sy + 16 };
  return out;
}

// ---- draw ----
// One picture of a level with some of its maps open. `like` borrows the places of another opened level, so before and after line up.
function draw(level, { opened, like, ...opt } = {}) {
  const o = open(level, new Set(opened || []), like ? { ...opt, borrowed: true } : opt), places = like || o, report = {};
  const ids = new Set(o.frames.map(f => f.id)), gone = k => o.status[k] === 'removed';
  // two versions in one picture: shares, line widths and the moving boxes are those of the later one
  const R = level.to && run({ ...o.g, nodes: o.g.nodes.filter(n => !gone('n:' + n.id)), links: o.g.links.filter(l => !gone('l:' + linkKey(l))) }, o.children);
  const svg = ff.render(o.g, { ...opt, ...(R && { run: R }), layout: places.layout, frames: places.frames.filter(f => ids.has(f.id)).map(f => ({ ...f, status: (o.frames.find(x => x.id === f.id) || f).status })), order: o.order, status: o.status, children: o.children, report });
  return { svg, report, opened: o };
}

// One way through a level as the links to follow, with the time spent at each. Opened maps are walked along their main way.
function trace(level, way, opened, pre = '') {
  const o = pre ? null : open(level, opened);
  const walk = (lv, w, p) => w.items.flatMap(x => {
    const id = p + x.to, step = { at: 'l:' + (x.key ? under(p, x.key) : ''), node: id, from: x.from && p + x.from, name: x.name, who: x.who, kind: x.kind, wait: x.wait, ct: x.ct, est: x.est, quiet: x.quiet }, m = lv.inside[x.to];
    if (!x.key) delete step.at;
    if (!m || !m.g.nodes.length || !opened.has(id)) return [step];
    // the time of an opened step is spent by the steps inside it
    return [{ ...step, wait: Math.max(0, x.wait - (x.inside || 0)), ct: x.rolled ? 0 : x.ct, node: null }, ...walk(m, m.R.main, id + '/')];
  });
  return walk(level, way, '').map(s => ({ ...s, key: s.at && o.moved[s.at.slice(2)] }));
}

// What changed, in Markdown, for a pull request or a message
function summary(d, notes = []) {
  const line = R => { const m = R.main; return `${fmt(m.total)} (${fmt(m.work)} work, ${fmt(m.wait)} waiting)`; }, dl = d.R.main.total - d.before.main.total;
  const way = d.R.paths.length > 1 || d.before.paths.length > 1 ? 'Time on the main way' : 'Time for one run';
  const time = d.before.main.total || d.R.main.total ? `**${way}:** ${line(d.before)} → ${line(d.R)}, ${Math.abs(dl) < .5 ? 'no change' : (dl < 0 ? '−' : '+') + fmt(Math.abs(dl))}\n\n` : '';
  const cnt = k => d.changes.filter(c => c.mark === k).length, list = d.changes.map(c => `- **${c.mark}** ${[...c.path, c.text].join(' › ')}`).join('\n'), head = `**${cnt('+')} added · ${cnt('−')} removed · ${cnt('~')} changed**`;
  const found = notes.length ? `\n\n<details><summary>Map check: ${notes.length} to look at</summary>\n\n${notes.map(x => `- ${x.text}`).join('\n')}\n</details>` : '';
  return time + (!d.changes.length ? '_No change to the process map._' : d.changes.length > 10 ? `${head}\n\n<details><summary>All changes</summary>\n\n${list}\n</details>` : `${head}\n\n${list}`) + found;
}

module.exports = { load, join, collect, reach, pack, levels, find, openable, compare, changedInside, under, open, draw, trace, summary, mins };
