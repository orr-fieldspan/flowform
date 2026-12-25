// Who does the work: every AI job with its hat, in groups by what runs them, by the model they think with or by what they can open,
// and the people. One Claude Code with six hats is one group of six jobs, and each of them can be opened as a process of its own.
function createTeam(app) {
  const { S, stage, Story, P } = app, A = FF('api'), { team, shares } = FF('team'), say = Story.time, el = $('#p-team'), K = () => ({ runtime: tr`Runs on`, model: tr`Thinks with`, uses: tr`Can use` }), LAST = () => ({ runtime: tr`Nobody said what runs them`, model: tr`Nobody said which model`, uses: tr`No tools` });
  let by = 'runtime', groups = [], jobs = [], people = [], rest = [];
  const jobsOf = n => (n === 1 ? tr`1 job` : tr`${n} jobs`), here = l => l.filter(j => j.mark !== 'removed');

  function read() {
    const top = app.pair() && S.view !== 'before' ? app.M.D : app.side(), all = team(top, Story.minutes); [jobs, people, rest] = [['job'], ['people'], ['tool', 'outside']].map(t => all.filter(j => t.includes(j.type))); groups = shares(jobs, by);
  }
  // one sentence for somebody who reads nothing else
  function gist() {
    const J = here(jobs), P = here(people), [T, X] = ['tool', 'outside'].map(t => here(rest).filter(j => j.type === t)), n = J.length, of = k => shares(J, k).filter(g => g.key), all = x => (x !== n ? x : n === 2 ? tr`both jobs` : tr`all ${n} jobs`), R = of('runtime'), M = of('model'); if (!n && !P.length && !T.length && !X.length) return '';
    const who = listed([n && (n === 1 ? tr`1 AI job` : tr`${n} AI jobs`), ...(P.length > 2 ? [tr`${P.length} people and teams`] : P.map(p => bdi(p.name))), T.length && (T.length === 1 ? tr`1 tool` : tr`${T.length} tools`), ...X.map(p => bdi(p.name))].filter(Boolean)), one = n + P.length + T.length + X.length === 1;
    // the one that leads the others, if there is one
    const lead = J.reduce((a, j) => (j.crew.length > (a ? a.crew.length : 0) ? j : a), null), crew = lead ? names(lead.crew) : [], k = crew.length, leads = !k ? '' : k < 3 ? tr`${bdi(lead.name)} gives work to ${listed(crew.map(bdi))}.` : k === n - 1 && J.every(j => j === lead || lead.crew.includes(j.at)) ? tr`${bdi(lead.name)} gives work to the other ${k}.` : tr`${bdi(lead.name)} gives work to ${k} of them.`;
    const runs = n > 1 && R.length && R[0].jobs.length > 1 ? (R.length === 2 ? tr`${bdi(R[0].name)} runs ${all(R[0].jobs.length)}, ${bdi(R[1].name)} ${R[1].jobs.length}.` : tr`${bdi(R[0].name)} runs ${all(R[0].jobs.length)}.`) : '';
    const think = n < 2 || !M.length || M[0].jobs.length < 2 ? '' : M[0].jobs.length === n ? (n === 2 ? tr`Both think with ${bdi(M[0].name)}.` : tr`They all think with ${bdi(M[0].name)}.`) : M.length > 3 ? tr`They think with ${M.length} models.` : `${cap(listed(M.map(({ jobs: { length: k }, name }, i) => (i ? tr`${k} with ${bdi(name)}` : k > 1 ? tr`${k} think with ${bdi(name)}` : tr`${k} thinks with ${bdi(name)}`))))}.`;
    return [one ? tr`${who} does this work.` : tr`${who} do this work.`, leads, runs, think].filter(Boolean).join(' ');
  }
  const names = l => l.map(at => [...jobs, ...people, ...rest].find(j => j.at === at)).filter(j => j && j.mark !== 'removed').map(j => j.name);
  // in a group, whoever gets work from one of them stands below that one: [[job, how deep, the lines that tie them]]
  const tree = l => {
    const out = [], put = (j, d) => { if (out.some(([x]) => x === j)) return; out.push([j, d]); for (const k of l) if (k.boss === j.at) put(k, d + 1); }; for (const j of l) if (!l.some(k => k.at === j.boss)) put(j, 0); for (const j of l) put(j, 0);
    return out.map(([j, d], i) => { const next = out.slice(i + 1).find(([, e]) => e <= d); return [j, d, [out[i + 1] && out[i + 1][1] > d && 'boss', d && 'under', d && next && next[1] === d && 'goes'].filter(Boolean).join(' ')]; });
  };
  // what somebody can do with a tool, and whether that is new
  const reach = (j, g) => {
    if (!g.key) return j.uses ? tr`Works only with what it gets` : tr`Nobody said what it can use`; const own = u => u && u.all.find(t => P.same(t.name) === g.key), t = own(j.uses);
    return [app.how.note(t), j.was && !own(j.was.uses) && tr`new`].filter(Boolean).join(', ');
  };
  const row = ([j, deep, cls], g) => {
    const other = by === 'uses' ? null : by === 'runtime' ? j.model : j.runtime, can = by === 'uses' && j.type === 'job' ? reach(j, g) : '', w = j.was, swap = w && ['runtime', 'model'].filter(k => (w[k] || {}).name !== (j[k] || {}).name).map(k => { const [x, y] = [j, w].map(q => (q[k] ? iso(q[k].name) : tr`nothing named`)); return k === 'runtime' ? tr`runs on ${x}, before ${y}` : tr`thinks with ${x}, before ${y}`; });
    const crew = names(j.crew), boss = !deep && j.boss ? names([j.boss])[0] : '', ties = by === 'uses' ? [] : [crew.length && tr`gives work to ${listed(crew.map(iso))}`, boss && tr`gets work from ${iso(boss)}`].filter(Boolean).map(cap);
    const does = j.steps.map(p => (app.locate(p, app.M.B) || app.locate(p, app.M.A) || { n: {} }).n.name).filter(n => n && n !== j.name);
    return `<li${cls ? ` class="${cls}" style="--deep:${Math.min(deep, 3)}"` : ''}><button type="button" data-job="${esc(j.at)}"${j.mark === 'removed' ? ' class="gone"' : ''}><span class="face">${app.form.portrait(j.at, j.mark === 'removed')}</span><span class="nm"><strong dir="auto">${j.mark ? mark(j.mark) : ''}${esc(j.name)}</strong>${does.length ? `<small dir="auto">${esc(does.join(', '))}</small>` : ''}${ties.map(t => `<small class="tie">${esc(t)}</small>`).join('')}${j.type === 'job' && other ? `<small>${by === 'runtime' ? tr`thinks with ${bdi(other.name)}` : tr`runs on ${bdi(other.name)}`}</small>` : ''}${can ? `<small dir="auto">${esc(can)}</small>` : ''}${swap && swap.length ? `<small class="was">${esc(cap(swap.join('; ')))}</small>` : ''}${j.inside.length ? `<small>${tr`Inside ${esc(j.inside.join(', '))}`}</small>` : ''}</span><span class="tm">${j.minutes ? say(j.minutes) : ''}</span></button></li>`;
  };
  // a product that does steps under its own name; one press makes every job of it an agent, shown as a suggestion
  const lumps = () => (S.view === 'before' || S.pending || app.locked() ? null : A.split(app.cur()));
  function split() { const r = lumps(); if (r) app.talk.propose(r.next, r.say, tr`Make each job an agent of its own`); }
  function lump(made) {
    const names = [...new Set(made.map(m => m.product))], n = made.reduce((s, m) => s + m.jobs.length, 0), one = names.length < 2;
    const all = listed(names.map(x => `<strong>${bdi(x)}</strong>`)), what = one ? (n > 1 ? tr`${all} is a product and not a job. Here it does ${n} jobs under one name.` : tr`${all} is a product and not a job. Here it does 1 job.`) : n > names.length ? tr`${all} are products and not jobs. Here they do ${n} jobs under their own names.` : tr`${all} are products and not jobs. Here they do ${n} jobs.`;
    return `<div class="tip"><p>${what}</p><button type="button" class="btn main" data-do="split">${n > 1 ? tr`Make each job an agent` : tr`Name the job`}</button></div>`;
  }
  function show() {
    if (!app.side().g.nodes.length) { el.innerHTML = `<h3>${tr`Nobody is on the team yet`}</h3><p class="muted">${tr`Everybody who does something on the map shows up here, people and AI agents.`}</p>`; return; }
    read(); const lit = S.beat && String(S.beat).startsWith('team:') ? S.beat : '';
    const heap = lumps(); el.innerHTML = `<p class="lead">${gist() || tr`Nobody is named for the work yet.`}</p>${heap ? lump(heap.made) : ''}
      ${jobs.length ? `<div class="pick" role="group" aria-label="${tr`Group the AI jobs by`}">${Object.entries(K()).map(([k, t]) => `<button type="button" data-by="${k}" aria-pressed="${k === by}">${t}</button>`).join('')}</div>
      ${groups.map(g => `<section class="crew"><button type="button" class="gh${lit === `team:${by}:${g.key}` ? ' lit' : ''}" data-group="${esc(g.key)}"${g.jobs.length ? '' : ' disabled'}>${by === 'uses' ? `<span class="coin tool">${icon(g.key ? app.how.shape(g, app.side()) : 'close')}</span>` : g.key ? app.form.badge(g.name, g.id) : '<span class="coin none">?</span>'}<strong>${g.key ? bdi(cap(g.name)) : LAST()[by]}</strong><small>${here(g.jobs).length ? jobsOf(here(g.jobs).length) : tr`not any more`}</small></button><ul>${tree(g.jobs).map(j => row(j, g)).join('')}</ul></section>`).join('')}` : ''}
      ${[[tr`People`, people], [tr`Tools that do a step by themselves`, rest.filter(j => j.type === 'tool')], [tr`Outside your company`, rest.filter(j => j.type === 'outside')]].map(([t, l]) => (l.length ? `<section class="crew"><div class="gh"><strong>${t}</strong><small>${here(l).length}</small></div><ul>${tree(l).map(j => row(j)).join('')}</ul></section>` : '')).join('')}`;
  }
  // everybody in a group lights up on the map
  function light(k, key) {
    const g = shares(jobs, k).find(g => g.key === key); if (!g) return; const id = `team:${k}:${key}`; if (S.beat === id) { S.beat = null; app.marks(); show(); return; } by = k; if (S.sel) app.select(null, { quiet: true });
    const seen = [...new Set(g.jobs.flatMap(j => j.nodes))].filter(n => stage.spot(n)); if (!seen.length) return; S.beat = id; S.lit = { nodes: seen, dim: true }; if (!wide() && S.sheet !== 'half') app.sheet('half'); app.marks(); stage.reveal(seen, { force: true, near: .4, far: 1, ms: 650 }); if (S.tab === 'team') show();
  }
  el.addEventListener('click', e => { if (pressed(e, 'do') === 'split') return split(); const b = pressed(e, 'by'), g = pressed(e, 'group'), j = pressed(e, 'job'); if (b) { by = b; if (S.beat) { S.beat = null; app.marks(); } show(); } else if (g != null) light(by, g); else if (j) app.select({ node: j }); });
  // the others that a job shares its runtime or its model with
  const mates = (at, k) => { read(); const g = shares(jobs, k).find(g => g.jobs.some(j => j.at === at)); return g && g.key ? { ...g, others: g.jobs.filter(j => j.at !== at).length } : null; };
  return { show, light, mates, lumps, split };
}
