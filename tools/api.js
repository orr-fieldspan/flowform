// What an agent can ask of a map, as data: what it says, what is wrong with it, what changed. The page hands these out as
// functions and as WebMCP tools, and the command line prints them with --json, so an agent meets the same words everywhere.
// A version is { files: { name: text }, main }.
const N = require('./nest.js'), T = require('./text.js'), Story = require('./story.js'), { check } = require('./check.js');

const load = m => { const errors = []; return { lv: N.load(f => (Object.hasOwn(m.files, f) ? m.files[f] : null), m.main, { errors }), errors }; };
const round = n => Math.round(n * 10) / 10, time = w => ({ minutes: round(w.total), work: round(w.work), waiting: round(w.wait) });

// how long one run takes, and the ways it can go
const times = lv => ({ unit: lv.g.unit || 'run', one_run: { ...time(lv.R.main), estimated: !!lv.R.guessed }, ways: lv.R.paths.map(w => ({ ends: w.end ? w.end.name : null, share: w.share == null ? null : round(w.share * 100) / 100, minutes: round(w.total) })) });

// Lines of a version that cannot be read, in words. A fix is an edit to the file: { line, old, new } replaces old by new in that
// line, { after: line, new } puts in a new line.
function unreadable(m, { lv, errors } = load(m)) {
  const all = N.levels(lv);
  return [...new Set(errors.map(e => e.file))].flatMap(f => { const text = m.files[f] || '', L = text.split('\n'); return T.faults(text, errors.filter(x => x.file === f), (all.find(l => l.file === f) || lv).g).map(e => ({ level: 'error', file: f, line: e.line, text: e.say.text, ...(e.say.fix != null ? { fix: { line: e.line, old: L[e.line - 1], new: e.say.fix } } : e.say.add ? { fix: { after: Math.max(0, L.findIndex(l => T.scan(l).type === 'link')), new: e.say.add } } : {}) })); });
}
// Those lines, and everything else to look at in a version and the maps inside it: gaps, shares that do not add up, guesses
function findings(m, loaded = load(m)) {
  const { lv } = loaded, named = (l, t) => (l.g.nodes.find(n => n.name === (t.match(/"([^"]+)"/) || [])[1]) || {}).line;
  return [...unreadable(m, loaded), ...(lv.g.nodes.length ? N.levels(lv).flatMap(l => check(l).map(({ level, text, line = named(l, text), fix }) => ({ level, file: l.file, ...(line && { line }), text, ...(fix && { fix }) }))) : [])];
}
// a file with some fixes made; what is said about later lines keeps its place
function mend(text, fixes) {
  const L = text.split('\n'), put = {};
  for (const f of fixes) if (f.after != null) (put[f.after] ??= []).push(f.new); else if (L[f.line - 1] != null) L[f.line - 1] = f.old ? L[f.line - 1].replace(f.old, () => f.new) : T.append(L[f.line - 1], f.new);
  return [...(put[0] || []), ...L.flatMap((l, i) => [l, ...(put[i + 1] || [])])].join('\n');
}

const MARK = { '+': 'added', '−': 'removed', '~': 'changed' };
// What became of each part from one version to the next, with the place where it stands (for something that is gone, where it stood)
function changes(before, after) {
  const A = load(before).lv, B = load(after).lv, D = N.compare(A, B), h = Story.headline(B, A);
  const list = D.changes.map(c => {
    const gone = c.mark === '−', key = c.at.slice(2), at = N.find(gone ? A : B, key);
    return { change: MARK[c.mark], what: c.at[0] === 'n' ? (at ? at.x.kind : 'node') : 'link', id: key, text: c.text, ...(c.path.length && { inside: c.path }), ...(at && { [gone ? 'was_in' : 'file']: at.level.file, line: at.x.line }) };
  });
  return { headline: [h.was && h.now && h.was !== h.now ? `${h.was} → ${h.now} per ${h.unit}` : h.now && `${h.now} per ${h.unit}`, h.gain].filter(Boolean).join('. '), before: times(A), after: times(B), changes: list };
}

// A new version from whole files, from edits that replace exact text, or from both. Files that are not named stay as they are.
function revise(m, { files, edits, main } = {}) {
  const out = { ...m.files }, wrong = [], clean = f => N.join('', String(f).trim()) || m.main;
  if (typeof files === 'string') { const u = T.unpack(files), k = Object.keys(u.files); files = k.length === 1 ? { [m.main]: u.files[k[0]] } : u.files; }
  for (const [f, t] of Object.entries(files || {})) { if (typeof t !== 'string') wrong.push(`${f}: give the whole text of the file as a string`); else out[clean(f)] = t; }
  for (const [i, e] of (Array.isArray(edits) ? edits : []).entries()) {
    const f = e && e.file ? clean(e.file) : m.main, t = out[f], old = e && e.old_text, n = t == null || !old ? 0 : t.split(old).length - 1, say = `edit ${i + 1}, ${f}: `;
    if (t == null) wrong.push(`${say}there is no such file; the files are ${Object.keys(m.files).join(', ')}`);
    else if (typeof old !== 'string' || typeof e.new_text !== 'string' || (!old && t.trim())) wrong.push(`${say}give old_text, the exact text that stands there now, and new_text`);
    else if (!old) out[f] = e.new_text;
    else if (n !== 1) wrong.push(n ? `${say}old_text stands there ${n} times; add more of the text around it` : `${say}old_text is not there; it must match exactly, spaces included`);
    else out[f] = t.replace(old, () => e.new_text);
  }
  const given = Object.keys(files || {}).map(clean).filter(f => Object.hasOwn(out, f)), used = f => Object.hasOwn(N.reach(out, f), f) && N.reach(out, f);
  const to = main ? clean(main) : m.main, all = used(to); if (!all) wrong.push(`there is no file ${to}`);
  // files that no step of the map opens
  return { next: { files: out, main: to }, wrong, loose: given.filter(f => !all || !Object.hasOwn(all, f)) };
}

module.exports = { load, times, unreadable, findings, mend, changes, revise };
