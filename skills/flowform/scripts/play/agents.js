// The way in for AI agents: one set of functions to read the map, check it, list what changed and put a new version in front of
// the person, who keeps or discards it. An agent that can run script in the page calls them as flowform.<name>({ ... }); a browser
// that speaks WebMCP gets the same functions as tools. Every answer is plain JSON with ok: true or false.
function createAgents(app, talk) {
  const { S, N, T, stage, data } = app, A = FF('api'), str = d => ({ type: 'string', description: d }), obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
  const FILES = { type: 'object', additionalProperties: { type: 'string' }, description: 'File name, such as map.flow, to the full text of that file. A Mermaid flowchart becomes a map. Files you leave out stay as they are.' }, EDITS = { type: 'array', description: 'Small changes: each replaces one exact piece of text, spaces included.', items: obj({ file: str('File name; the main map when left out'), old_text: str('The exact text that stands there now. It must occur once.'), new_text: str('The text to put in its place; empty removes it') }, ['old_text', 'new_text']) };
  const version = m => ({ main: m.main, files: N.reach(m.files, m.main) }), no = (error, more) => ({ ok: false, error, ...more }), soft = m => A.findings(m).filter(x => x.level !== 'note'), SHOWN = { before: 'before', changes: 'changes', after: 'now' };
  const stop = () => { app.cut(true); app.run.stop(); app.tour.stop({ quiet: true }); };
  // what keeps a map from being shown: lines nobody can read
  const broken = m => { const r = A.load(m); return r.errors.length ? A.unreadable(m, r).slice(0, 20) : r.lv.g.nodes.length ? [] : [{ level: 'error', file: m.main, line: 1, text: 'The map is empty.' }]; };

  // a step by its way ("manager/supplier"), its id or its name, in any map inside
  function where(step) {
    const lv = app.side(), want = String(step).trim(); if (N.find(lv, want) && !want.includes('|')) return want; const all = [], walk = (l, pre) => { for (const n of l.g.nodes) all.push([pre + n.id, n]); for (const [id, m] of Object.entries(l.inside)) walk(m, pre + id + '/'); }; walk(lv, '');
    const low = want.toLowerCase(), hit = all.find(([, n]) => n.id === want) || all.find(([, n]) => n.name.toLowerCase() === low) || all.find(([, n]) => n.name.toLowerCase().includes(low)); return hit && hit[0];
  }

  const TOOLS = [
    { name: 'read_map', reads: true, input: obj({}), about: 'Returns the map on the page: the .flow text of the main map and of every map inside it, the earlier version it is compared with, the way of one piece of work from start to end, who does what, which jobs share a runtime or a model, how long one run takes, what the person has picked, and whether the change you proposed was kept, with what the person wrote to you about it.',
      run() {
        const M = app.M, m = app.now(), s = S.sel, at = s && (s.node ? app.locate(s.node) : app.locateLink(s.link));
        return { title: M.B.g.title || S.title, ...version(m), earlier: app.pair() ? version(app.was()) : null, shown: SHOWN[S.view], picked: at ? { file: at.file, line: at.line, text: (has(app.cur().files, at.file) || '').split('\n')[at.line - 1].trim() } : null, journey: A.journey(M.B), ...A.workers(M.B), time: A.times(M.B), proposal: S.pending ? 'waiting' : S.answer || 'none', ...(!S.pending && S.comment && { comment: S.comment }) };
      } },
    { name: 'read_brief', reads: true, input: obj({ who: str('The agent, person or team: its id or its name') }, ['who']), about: 'Returns what one agent has to know to do its job on this map, as text to start it with: its goal and limits, its steps, where its work comes from, what it hands on and to whom, and who checks it.',
      run({ who }) { const lv = app.M.B, b = A.brief(lv, who || ''); return b || no(`Nobody on this map is called "${who}". There are ${A.workers(lv).team.map(t => t.name).join(', ') || 'no names yet'}.`); } },
    { name: 'read_language', reads: true, input: obj({}), about: 'Returns the .flow language: every kind of line, and the rules that make a map add up. Read it before you write or change a map.',
      run: () => ({ language: talk.ask.language, example: data.examples[0] && data.examples[0].after.files }) },
    { name: 'check_map', reads: true, input: obj({ files: FILES, edits: EDITS, main: str('Which file is the main map, when it is not the one on the page'), repair: { type: 'boolean', description: 'Make every repair the check offers, one after the other. The answer then lists them under repaired and has the corrected files, which you can hand to propose_change' } }), about: 'Checks a map without showing it. Lists lines that cannot be read, decisions that do not add up to 100%, ways that stop without an end, and guesses to confirm, each with its file, its line and, when it is clear, the corrected line. Without input it checks the map on the page; with files or edits it checks the map as it would be.',
      run(q) {
        let { next, wrong, loose } = A.revise(app.now(), q); if (!q.main && loose.length && loose.length === Object.keys(next.files).filter(f => next.files[f] !== has(app.now().files, f)).length) next = { ...next, main: loose[0] }; // another map altogether
        if (wrong.length) return no(wrong.join('. ')); const mended = q.repair && A.repair(next); if (mended) next = { ...next, files: mended.files };
        const found = A.findings(next); return { ok: !found.some(x => x.level === 'error'), findings: found, ...(mended && { repaired: mended.made.map(({ file, text, fix }) => ({ file, text, fix })), files: N.reach(next.files, next.main) }) };
      } },
    { name: 'list_changes', reads: true, input: obj({}), about: 'Returns what differs between the earlier version and the one on the page: in words, as the keys that differ with their value before and after, and with the file and line of each. Also the time one run takes in both, and under risks what makes the change less safe, such as a limit that is gone.',
      run: () => (app.pair() ? A.changes(app.was(), app.now()) : { headline: '', changes: [] }) },
    { name: 'propose_change', input: obj({ reason: str('One or two plain sentences for a busy owner: what changes and why it helps'), files: FILES, edits: EDITS }, ['reason']), about: 'Puts a new version of the map in front of the person: a picture with the changes marked, your reason, and two buttons, keep or discard. Give files, edits, or both. It answers at once with what the page made of your change; read_map tells you later whether the person kept it.',
      run(q) {
        if (S.pending && !S.agent) return no('The person is still deciding on another suggestion. Try again when read_map says that none is waiting.');
        if (!q.files && !q.edits) return no('Give files, edits, or both.'); const base = S.pending ? S.after : app.now(), { next, wrong, loose } = A.revise(base, q); if (wrong.length) return no(wrong.join('. '));
        if (loose.length) return no(`No step opens ${loose.join(' or ')}. The main map is ${base.main}; to put a map inside a step, write drill: ./${loose[0]} on that step.`);
        const bad = broken(next); if (bad.length) return no(`${bad.length > 1 ? `${bad.length} lines cannot be read` : 'One line cannot be read'}, so nothing was shown. Correct ${bad.length > 1 ? 'them' : 'it'} and propose again.`, { findings: bad });
        if (Object.keys(next.files).every(f => next.files[f] === base.files[f])) return no('This is the same as the map on the page.');
        stop(); if (S.sel) app.select(null, { quiet: true }); if (S.pending) app.decide(false); S.answer = null; S.comment = ''; talk.propose(next, String(q.reason || '').trim(), 'An agent suggests', true);
        return { shown: true, ...A.changes(base, next), findings: soft(next) };
      } },
    { name: 'open_map', input: obj({ files: { ...FILES, description: 'File name, such as map.flow, to the full text of that file: the map, every map inside it and, if there is one, the earlier version. A Mermaid flowchart becomes a map.' }, main: str('Which file is the main map; the first one when left out'), before: str('Which file holds the earlier version, when there is one') }, ['files']), about: 'Opens another map in place of the one on the page, which stays under "Your maps". With an earlier version, both are shown as one picture with the changes marked.',
      run({ files, main, before }) {
        const u = typeof files === 'string' ? T.unpack(files) : { files: files || {} }, at = f => f && N.join('', f), first = at(main) || u.main || Object.keys(u.files)[0]; if (!first) return no('Give the text of the map in files.');
        if (!u.main) { const order = Object.keys(u.files).sort((a, b) => (at(b) === at(before)) - (at(a) === at(before))), maps = T.asMaps(order.map(f => String(u.files[f]))); u.files = Object.fromEntries(order.map((f, i) => [f, maps[i]])); }
        const old = at(before) || u.before || [at(app.P.parse(has(u.files, first) || '', []).baseline)].find(f => f && has(u.files, f)); for (const f of [first, old]) if (f && has(u.files, f) == null) return no(`There is no file ${f} in files.`);
        const part = f => ({ main: f, files: N.reach(u.files, f) }), after = part(first), bad = broken(after); if (bad.length) return no('This map cannot be read yet, so it was not opened.', { findings: bad });
        stop(); app.open({ id: null, own: true, title: '', after, before: old ? part(old) : null }); return { title: app.M.B.g.title, findings: soft(after) };
      } },
    { name: 'translate_map', input: obj({ language: { type: 'string', enum: FF('translate').ALL.map(l => l.code), description: 'The language to show the map in' }, words: { type: 'object', additionalProperties: { type: 'string' }, description: 'Each text as it stands on the map, to its translation. Leave it out first: the answer lists the texts and the rules' } }, ['language']), about: 'Shows the map and the page in another language, for a person who does not read this one. Only the words change: steps, times, shares and short names stay, so it is the same process, and the person can go back with one press. The answer has the texts that still need words; call it again with them. Where all are known already, the map is shown at once.',
      async run({ language, words }) {
        if (data.live) return no(`This page is linked to files, which keep their language. In a shell, flowform translate ${data.live.main} --to ${language} makes the same map in the other language beside them.`); if (!FF('translate').ALL.some(l => l.code === language)) return no(`language is one of ${FF('translate').ALL.map(l => l.code).join(', ')}.`);
        const r = await app.tongues.serve(language, words); return r.error ? no(r.error) : r;
      } },
    { name: 'show_on_map', input: obj({ step: str('A step, an agent, a decision or an end: its id or its name. For one inside another map also the way to it, such as manager/supplier'), view: { type: 'string', enum: ['before', 'changes', 'now'], description: 'Which version to show' } }), about: 'Points the person to something: brings a step to the middle and lights it up, opens the maps it is in, or switches between the earlier version, the changes and the new version. Without input it shows the whole map.',
      async run({ step, view }) {
        stop(); if (view && !app.pair()) return no('There is only one version of this map.'); if (view) await app.setView(view === 'now' ? 'after' : view); if (!step) { if (!view) { app.select(null, { quiet: true }); stage.fit(); } return { ok: true }; }
        const path = where(step); if (!path) return no(`Nothing on this map is called "${step}".`); const up = path.split('/').slice(0, -1).map((_, i, p) => p.slice(0, i + 1).join('/')).filter(p => !S.opened.has(p)); if (up.length) { up.forEach(p => S.opened.add(p)); app.head(); await app.draw({ anchor: up[0] }); }
        app.select({ node: path }); const at = app.locate(path); return { ok: true, step: at.n.name, file: at.file, line: at.line };
      } },
  ];
  const api = {}; for (const t of TOOLS) api[t.name] = async input => { try { return { ok: true, ...(await t.run(input && typeof input === 'object' ? input : {})) }; } catch (e) { return no(String((e && e.message) || e)); } };
  api.help = () => `# Flowform live editor, for agents\n\nThis page shows a business process map to a person and lets you work on it together. The map is .flow text. Every function takes one object and returns a promise of plain JSON with ok: true or false.\n\n${TOOLS.map(t => `## flowform.${t.name}(${Object.keys(t.input.properties).length ? `{ ${Object.entries(t.input.properties).map(([k]) => (t.input.required.includes(k) ? k : k + '?')).join(', ')} }` : ''})\n${t.about}\n${Object.entries(t.input.properties).map(([k, p]) => `- ${k}: ${p.enum ? p.enum.join(' | ') + '. ' : ''}${p.description}${p.items ? ` Each is { ${Object.keys(p.items.properties).join(', ')} }.` : ''}`).join('\n')}`).join('\n\n')}\n\n## A good way to work\n1. read_language once, then read_map. Its journey tells you how the work moves.\n2. check_map with your new text until it finds no errors.\n3. propose_change with a short reason. The person decides.\nAn agent on the map is one job. Claude Code with six jobs is six agent lines that share one runtime.\n`;
  // the same functions for a browser that offers a page's tools to its agent
  const ctx = document.modelContext || navigator.modelContext;
  if (ctx && ctx.registerTool) for (const t of TOOLS) try { Promise.resolve(ctx.registerTool({ name: t.name, description: t.about, inputSchema: t.input, annotations: { readOnlyHint: !!t.reads, untrustedContentHint: !!t.reads }, execute: async input => JSON.stringify(await api[t.name](input)) })).catch(() => {}); } catch { /* not allowed in this frame */ }
  return api;
}
