// What an agent can ask of a map, as data: what it says, what is wrong with it, what changed. The page hands these out as
// functions and as WebMCP tools, and the command line prints them with --json, so an agent meets the same words everywhere.
// A version is { files: { name: text }, main }.
const N = require('./nest.js'), T = require('./text.js'), Story = require('./story.js'), { check, mend } = require('./check.js'), { icons } = require('./flowform.js'), { team, shares } = require('./team.js'), { using } = require('./words.js'), Read = require('./read.js'), Jobs = require('./jobs.js');

const load = m => { const errors = []; return { lv: N.load(f => (Object.hasOwn(m.files, f) ? m.files[f] : null), m.main, { errors }), errors }; };
const round = n => Math.round(n * 10) / 10, time = w => ({ minutes: round(w.total), work: round(w.work), waiting: round(w.wait) });

// how long one run takes, and the ways it can go
const times = lv => ({ unit: lv.g.unit || 'run', one_run: { ...time(lv.R.main), estimated: !!lv.R.guessed }, ways: lv.R.paths.map(w => ({ ends: w.end ? w.end.name : null, share: w.share == null ? null : round(w.share * 100) / 100, minutes: round(w.total) })) });

// What is wrong with a version and what to look at: { level, file, line, text, fix }. A fix is an edit to the file as in check.js:
// { line, old, new } replaces old by new in that line, { after: line, new } puts in a new line. mend(text, list) makes them.
// First the lines that cannot be read, in words.
function unreadable(m, { lv, errors } = load(m)) {
  const all = N.levels(lv);
  return [...new Set(errors.map(e => e.file))].flatMap(f => T.faults(m.files[f] || '', errors.filter(x => x.file === f), (all.find(l => l.file === f) || lv).g).map(({ line, text, fix }) => ({ level: 'error', file: f, line, text, ...(fix && { fix }) })));
}
// Then gaps, shares that do not add up, guesses, in this map and in every map inside it. Each map speaks for itself.
function gaps(m, { lv } = load(m)) {
  const one = l => check({ ...l, maps: {}, errors: [], base: null, text: m.files[l.file] }, { icons }).map(({ level, line, text, fix }) => ({ level, file: l.file, ...(line && { line }), text, ...(fix && { fix }) }));
  return lv.g.nodes.length ? N.levels(lv).flatMap(one) : [];
}
const findings = (m, loaded = load(m)) => [...unreadable(m, loaded), ...gaps(m, loaded)];
// Every repair that the check offers, until none is left: one can bring up the next, and one that is `alone` is made by itself.
// A line for a name that nothing has comes last, because the name may be in a line that cannot be read yet.
// Returns the files as they are then, and what was repaired.
function repair(m) {
  const files = { ...m.files }, made = new Map();
  for (let i = 0; i < 99; i++) {
    const all = findings({ ...m, files }).filter(x => x.fix), turn = list => {
      let moved = false;
      for (const f of new Set(list.map(x => x.file))) {
        let one = false; const due = list.filter(x => x.file === f && (!x.fix.alone || (!one && (one = true)))), text = mend(files[f] || '', due); if (text === files[f]) continue;
        files[f] = text; moved = true; for (const x of due) made.set(JSON.stringify([f, x.fix]), x);
      }
      return moved;
    };
    if (!turn(all.filter(x => x.fix.after == null)) && !turn(all)) break;
  }
  return { files, made: [...made.values()] };
}
// the way of one piece of work in words, one line for each stop, with the maps inside told where they belong
const journey = lv => Story.itinerary(lv, lv.R.main, { opened: new Set(N.openable(lv)) });

// Who does the work, in this map and in every map inside it. An agent is one job; what runs it and the model it thinks with are
// facts about the job, so the jobs that share one stand together under shared.
function workers(lv) {
  const all = team(lv, Story.minutes), name = p => { const at = N.find(lv, p); return at ? at.x.name : p; }, KIND = { job: 'agent', people: 'person', tool: 'tool', outside: 'outside' };
  const both = k => shares(all, k).filter(g => g.key && g.jobs.length > 1).map(g => ({ [k]: g.name, jobs: g.jobs.map(j => j.name) }));
  return {
    team: all.map(j => ({ id: j.at, name: j.name, is: KIND[j.type], ...(j.goal && { goal: j.goal }), ...(j.limits && { limits: j.limits }), ...(j.runtime && { runtime: j.runtime.name }), ...(j.model && { model: j.model.name }), ...(j.uses && { can_use: using(j.uses) }), ...(j.way && { how: j.way.map(p => p.text) }), ...(j.links && { instructions: j.links.map(l => l.href || l.file || l.name) }), does: j.steps.map(name), minutes: round(j.minutes), ...(j.opens.length && { opens: j.opens }) })),
    shared: [...both('runtime'), ...both('model')],
  };
}
// What one of them has to know to do the job, as text: goal, limits, steps, where the work comes from and where it goes.
function brief(lv, who) {
  const all = team(lv, Story.minutes), low = String(who).trim().toLowerCase(), j = all.find(j => j.at === who || j.id === who) || all.find(j => j.name.toLowerCase() === low) || all.find(j => j.name.toLowerCase().includes(low));
  if (!j) return null; const at = N.find(lv, j.at); return { id: j.at, name: j.name, brief: Read.brief(Read.read(at.level), at.x.id).text };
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

// A new version in which a product that does several steps under its own name is as many agents as it has jobs, in this map and in
// every map inside it: { next, made, say }, or null when every agent is one job already
function split(m) {
  const files = { ...m.files }, made = [];
  for (const f of Object.keys(N.reach(m.files, m.main))) { const r = Jobs.split(files[f]); if (r) { files[f] = r.text; made.push(...r.made); } }
  return made.length ? { next: { files, main: m.main }, made, say: Jobs.told(made) } : null;
}

module.exports = { load, times, journey, workers, brief, unreadable, gaps, findings, mend, repair, changes, revise, split };
