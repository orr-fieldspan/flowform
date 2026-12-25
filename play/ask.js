// "Ask Claude": the map, the language and the request go out; an answer with a changed map comes back as a proposal to keep or discard.
function createAsk({ data, FF, look }) {
  const T = FF('text'), N = FF('nest'), check = FF('check').check;
  let sample = null, speech = null;
  const language = `THE LANGUAGE

${FF('language').sheet()}

IN THIS PAGE
- Never state a number as fact unless the map or the person says it. Mark your own guess with ?, such as ct: 10m?
- Keep every id, name, place (at:) and line that does not need to change, so the before and after picture shows only the real change. Give new nodes an at: only when their neighbours have one, on a free spot.
- To show detail inside a step, write another file and put drill: ./that-file.flow on the step.
- Names are short: people read them on a phone.
- A map says in its header which language its names are in, such as language: he, unless it is English. Write every name in that language, and unit: with its plural.`;
  const rules = `You help people draw and improve business process maps written in the .flow language. They read maps, not code.

${language}

HOW TO ANSWER
First one to three plain sentences for a busy owner: what changes and why it helps. No jargon and no headings. Say them in the language that the request is written in.
If the map changes, then give every changed or new file in full, each in its own \`\`\` block with its file name on the line before the block. If only an answer is needed, give no file.`;
  const files = m => Object.entries(m.files).map(([f, t]) => `${f}${f === m.main ? ' (the main map)' : ''}\n\`\`\`\n${t.trim() || '# nothing drawn yet: start with title:, state: and unit:'}\n\`\`\``).join('\n\n');
  const prompt = (q, { now, was, picked }) => `${rules}\n\nTHE MAP NOW\n${files(now)}${was && was.files[was.main] !== now.files[now.main] ? `\n\nTHE MAP BEFORE (for comparison, do not change it)\n${files(was)}` : ''}${picked ? `\n\nTHE PERSON HAS SELECTED\n${picked}` : ''}\n\nTHE REQUEST\n${q}`;
  // what the page would say about a set of files
  const faults = m => {
    const errors = [], lv = N.load(f => (Object.hasOwn(m.files, f) ? m.files[f] : null), m.main, { errors });
    return { errors: errors.map(e => `${e.file} line ${e.line}: ${e.text}`), notes: lv.g.nodes.length ? check(lv).filter(x => x.level === 'error').map(x => x.text) : ['the map is empty'] };
  };
  const base = f => f.replace(/^\.?\//, '').replace(/ \(.*$/, '');
  // a flowchart that somebody made from a map on the page and changed: the maps with the change in them
  function redrawn(got, now) {
    if (!got.charts || got.charts.length > 1) return null;
    for (const f of [now.main, ...Object.keys(now.files)]) { const t = FF('redraw').redraw(now.files[f], got.charts[0]); if (t != null) return { files: { ...now.files, [f]: t }, main: now.main }; }
    return null;
  }
  // an answer in words with files in it: what it says, and the map with those files in place. Plain map text without ``` counts as one file.
  function read(text, now) {
    const say = text.replace(/(^|\n)[^\n]*\.flow[^\n]*\n+(?=\s*```)/g, '\n').replace(/```[\s\S]*?(```|$)/g, '').replace(/\*\*|__|^#+\s*/gm, '').replace(/\n{3,}/g, '\n\n').trim(), got = T.unpack(text), names = Object.keys(got.files), bare = !/```/.test(text);
    if (bare && !Object.values(got.files).some(f => FF('parse').parse(f, []).nodes.length)) return { say, next: null };
    const drawn = redrawn(got, now), next = drawn || { files: { ...now.files }, main: now.main };
    if (!drawn) for (const f of names) { const same = Object.keys(now.files).find(x => x === base(f) || x.split('/').pop() === base(f).split('/').pop()); next.files[same || (names.length === 1 && !/\.flow/.test(text.split('```')[0]) ? now.main : base(f))] = got.files[f]; }
    return { say: bare ? '' : say, next: Object.keys(next.files).some(f => next.files[f].trim() !== (now.files[f] || '').trim()) ? next : null };
  }
  async function ask(q, ctx, { onText, signal } = {}) {
    const tools = [{ name: 'check_map', description: 'Reads .flow files the way the page does and lists every line that cannot be read and every gap. Use it on your files before you answer.', inputSchema: { type: 'object', properties: { files: { type: 'object', additionalProperties: { type: 'string' }, description: 'file name to full text; files you leave out keep their present text' } }, required: ['files'] }, execute: async ({ files }) => { const f = faults({ files: { ...ctx.now.files, ...Object.fromEntries(Object.entries(files || {}).map(([k, v]) => [base(k), String(v)])) }, main: ctx.now.main }); return f.errors.length || f.notes.length ? JSON.stringify(f) : 'All good: every line can be read and nothing is missing.'; } }];
    let text = prompt(q, ctx);
    for (let round = 0; ; round++) {
      const r = await sample(text, { onText, signal, tools, modelTier: 'complex' }), out = read(r.text, ctx.now), bad = out.next && faults(out.next).errors;
      if (!bad || !bad.length || round) return { ...out, cut: r.truncated };
      text = `${prompt(q, ctx)}\n\nYOUR LAST ANSWER\n${r.text}\n\nIT CANNOT BE READ YET\n${bad.join('\n')}\nAnswer again in full with these lines corrected.`;
    }
  }
  function start() {
    const c = window.claude; if (!c || !c.use) return;
    const get = (n, put) => Promise.resolve().then(() => c.use(n)).then(put, () => {});
    get('sample', x => { sample = x; look(); }); get('dictation', x => { speech = x; look(); });
  }
  // something else than a change to the map
  const say = (text, o) => sample(text, { modelTier: 'complex', ...o });
  return { start, ask, say, read, redrawn, prompt, language, faults, get on() { return !!sample; }, off() { sample = null; look(); }, get speech() { return speech; } };
}
