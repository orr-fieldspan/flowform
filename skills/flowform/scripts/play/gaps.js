// What a map does not say yet, asked as questions with the answer right beside them: who does a step, how often a decision goes each
// way, how long a step takes. They stand on top of the Check tab. A flowchart from elsewhere leaves out all three.
function createGaps(app) {
  const { linkKey, FLOW } = app.P, MANY = 20, el = $('#p-check'); let long = false;
  // every map on the page with its place, also inside a step that is closed
  const all = () => { const out = [], walk = (lv, pre) => { out.push({ lv, pre }); for (const [id, m] of Object.entries(lv.inside)) walk(m, pre + id + '/'); }; walk(app.side(), ''); return out; };
  const open = l => (l.a.p ?? l.a.rework) == null;
  function find() {
    if (app.locked()) return { who: [], ways: [], times: [], count: 0 };
    const bad = app.look().errors, fine = lv => n => !bad.some(e => e.file === lv.file && e.line === n.line), each = f => all().flatMap(({ lv, pre }) => f(lv, pre).map(x => ({ lv, pre, at: pre + x.n.id, ...x })));
    const who = each(lv => lv.g.nodes.filter(n => n.kind === 'step' && !n.a.by).filter(fine(lv)).map(n => ({ n })));
    const ways = each(lv => lv.g.nodes.filter(n => n.kind === 'gate').map(n => ({ n, out: lv.g.links.filter(l => l.from === n.id && FLOW.concat('rework').includes(l.type)) })).filter(x => x.out.length > 1 && x.out.some(open)));
    const times = each(lv => { const none = new Set(lv.R.paths.flatMap(p => p.untimed)); return lv.g.nodes.filter(n => n.kind === 'step' && none.has(n.name) && n.a.ct !== 'unknown').map(n => ({ n })); });
    return { who, ways, times, count: who.length + ways.length };
  }
  // the findings that these questions stand for
  const asks = (g, text) => (g.who.length > 0 && /has no performer/.test(text)) || (g.ways.length > 0 && /has no share/.test(text));
  const row = (label, html) => `<label class="f"><span dir="auto">${label}</span>${html}</label>`, more = l => (l.length > MANY ? `<p class="muted">${tr`${l.length - MANY} more come after these.`}</p>` : '');
  const left = x => (app.look().notes.map(q => q.file === x.lv.file && q.text.startsWith(`gate "${x.n.name}"`) && q.text.match(/the others leave ([\d.]+%)/)).find(Boolean) || [])[1];
  // an example for each way: together they make 100%
  const eg = (x, l) => { const o = x.out.filter(open), i = o.indexOf(l); return left(x) || (o.length < x.out.length ? '20%' : i ? `${Math.round(30 / (o.length - 1))}%` : '70%'); };
  const box = (x, k, ph, tail = '') => `<input dir="auto" data-k="${k}" data-at="${esc(x.at)}" placeholder="${ph}" autocomplete="off"${tail}>`, to = (lv, l) => l.label || (lv.g.nodes.find(n => n.id === l.to) || {}).name || l.to;
  const html = g => `${g.who.length ? `<h3>${g.who.length > 1 ? tr`Who does these ${g.who.length} steps?` : tr`Who does this step?`}</h3><div class="gaps">${g.who.slice(0, MANY).map(x => row(esc(x.n.name), app.form.whoField(x.lv, '', x.at))).join('')}</div>${more(g.who)}` : ''}
    ${g.ways.length ? `<h3>${tr`How often does it go each way?`}</h3><p class="muted">${tr`A guess is fine. It is marked as one.`}</p>${g.ways.slice(0, MANY).map(x => `<div class="gaps" role="group" aria-label="${esc(x.n.name)}"><p dir="auto">${esc(x.n.name)}</p>${x.out.map(l => row(esc(to(x.lv, l)), open(l) ? box(x, 'p', eg(x, l), ` inputmode="decimal" data-l="${esc(linkKey(l))}"`) : `<b>${esc(l.a.p ?? l.a.rework)}</b>`)).join('')}</div>`).join('')}${more(g.ways)}` : ''}
    ${g.times.length ? `<details class="gaps"${long ? ' open' : ''}><summary>${g.times.length > 1 ? tr`How long do ${g.times.length} steps take?` : tr`How long does one step take?`}</summary>${g.times.slice(0, MANY).map(x => row(esc(x.n.name), box(x, 'ct', spoken('15 min')))).join('')}${more(g.times)}</details>` : ''}`;

  // where there is a keyboard, the next question gets the focus
  const next = () => { if (wide()) requestAnimationFrame(() => { const f = $('.gaps select,.gaps input', el); if (f) f.focus({ preventScroll: true }); }); };
  el.addEventListener('toggle', e => { if (e.target.matches('details.gaps')) long = e.target.open; }, true);
  el.addEventListener('input', e => { if (!e.target.dataset.at) return; e.target.removeAttribute('aria-invalid'); const why = $('.why', e.target.parentElement); if (why) why.remove(); });
  el.addEventListener('change', e => {
    const f = e.target, at = f.dataset.at, k = f.dataset.k; if (!at) return; if (k !== 'by' && !f.value.trim()) return;
    if (k === 'by' && f.value[0] === '+') return app.form.setField(f, { node: at }, true);
    app.form.setField(f, { node: at }, true); if (f.isConnected && f.getAttribute('aria-invalid')) return;
    if (k === 'p') rest(at); next();
  });
  // the last way of a decision takes what the others leave
  function rest(at) { const w = app.locate(at), x = w && app.look().notes.filter(q => q.file === w.file && q.fix && /has no share; the others leave/.test(q.text) && q.text.includes(`gate "${w.n.name}"`)); if (x && x.length === 1) app.edit(files => { files[w.file] = FF('check').mend(files[w.file], x.map(q => ({ ...q, fix: { ...q.fix, new: q.fix.new.replace(/(\d%?)$/, '$1?') } }))); }); }
  el.addEventListener('focusout', e => { if (e.target.dataset.k === 'newby' && !e.target.value) setTimeout(() => app.panels.checks()); });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.at && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } });

  return { find, asks, html };
}
