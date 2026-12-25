// The page linked to files on this computer (flowform play). An agent, an editor or another window changes a file, and the map follows
// and shows where. What a person changes on the page is saved to the files. With `ask`, an agent waits for the answer to one question.
function createLive(app) {
  const { S, N, T, stage, data } = app, link = data.live, dot = $('#linked'), post = (to, body) => fetch(to, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  let disk = null, timer = 0, busy = false, up = false, answered = false; const on = () => S.id === 'live' && link.ask == null, all = m => N.reach(m.files, m.main);
  // what the page has and the files do not have yet
  const news = () => { const mine = all(S.after); return Object.keys(mine).filter(f => mine[f] !== has(disk.after.files, f)); };
  const sent = names => ({ files: Object.fromEntries(names.map(f => [f, S.after.files[f]])), was: Object.fromEntries(names.map(f => [f, has(disk.after.files, f)])) });

  function sign() { dot.hidden = S.id !== 'live'; const t = up ? tr`Linked to ${link.main}` : tr`The link to ${link.main} is gone. What you change stays on this page only`; dot.classList.toggle('off', !up); dot.title = t; $('.sr', dot).textContent = t; $('span:last-child', dot).textContent = link.main; }
  function hear(d) {
    if (!disk) { disk = d; const own = { id: 'live', own: true, title: '' }; if (link.ask == null) app.open({ ...own, before: d.before, after: d.after }); else { app.open({ ...own, before: null, after: d.before }, { view: 'after' }); app.talk.propose(d.after, link.ask, tr`Your agent asks`); } return sign(); }
    const old = disk; disk = d; if (S.id !== 'live' || answered || JSON.stringify(old) === JSON.stringify(d)) return;
    // what was changed here meanwhile is joined with what came from the files, line by line
    let clash = false; const join = m => { const files = { ...m.files }; for (const f of Object.keys({ ...old.after.files, ...d.after.files })) { const a = has(old.after.files, f), b = has(d.after.files, f), c = has(files, f); if (b == null || a === b) continue; if (c == null || c === a) { files[f] = b; continue; } const x = T.merge(a || '', c, b); files[f] = x.text; clash = clash || x.clash; } return { files, main: m.main }; };
    if (link.ask != null) { if (S.pending) app.follow({ pending: join(S.pending) }); return; }
    const mine = join(S.after); if (!clash) { app.follow({ after: mine, before: d.before, pending: S.pending && join(S.pending) }); return news().length ? save() : undefined; }
    // both changed the same line: the file counts, and what stood here is offered as a change to it
    app.follow({ after: { files: { ...S.after.files, ...d.after.files }, main: d.after.main }, before: d.before, pending: null }); app.talk.propose(mine, tr`${link.main} was changed while you worked on the same line. Keep your version, or discard it?`, tr`Two changes at once`);
  }
  function save(ms = 300) { if (!disk || !on()) return; clearTimeout(timer); timer = setTimeout(push, ms); }
  async function push() {
    if (busy) return save(); const names = news(); if (!names.length || !up) return; busy = true;
    try { const s = sent(names), r = await post('save', s); if (r.ok) Object.assign(disk.after.files, s.files); else if (r.status !== 409) app.toast(tr`${names.join(', ')} could not be saved`); } catch { up = false; sign(); }
    busy = false; if (up && news().length) save(600);
  }
  // the answer goes to the agent that waits for it, together with whatever the person changed first
  async function answer(kept, comment) {
    if (link.ask == null || answered) return; answered = true; const names = kept ? news() : [];
    try { const r = await post('answer', { kept, comment, ...sent(names) }); if (!r.ok) throw new Error(r.status); app.talk.show(`<p>${kept ? tr`Your agent knows that you kept it.` : tr`Your agent knows that you discarded it.`} ${tr`You can close this page.`}</p>`); } catch { answered = false; app.toast(tr`Your agent did not get the answer. Is it still waiting?`); }
  }

  const source = new EventSource('events'); source.onopen = () => { up = true; sign(); }; source.onerror = () => { if (up && !answered) app.toast(tr`The link to the files is gone`); up = false; sign(); };
  source.onmessage = e => { up = true; hear(JSON.parse(e.data)); sign(); if (on()) save(0); };
  hear(link.state); // the page comes with the map in it, so it stands even when nobody serves it any more
  return { save, answer, sign, asks: link.ask != null, get on() { return on(); } };
}
