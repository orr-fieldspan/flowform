// Who does the work: every AI job with its hat, in groups by what runs them or by the model they think with, and the people. One
// Claude Code with six hats is one group of six jobs, and each of them can be opened as a process of its own.
function createTeam(app) {
  const { S, stage, Story } = app, { team, shares } = FF('team'), say = Story.time, el = $('#p-team'), K = { runtime: ['Runs on', 'runs'], model: ['Thinks with', 'is the model of'] };
  let by = 'runtime', groups = [], jobs = [], people = [];
  const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`, plural = l => l.filter(j => !j.gone && j.mark !== 'removed');

  function read() {
    const top = app.pair() && S.view !== 'before' ? app.M.D : app.side(), all = team(top, Story.minutes); jobs = all.filter(j => j.agent); people = all.filter(j => !j.agent); groups = shares(jobs, by);
  }
  // one sentence for somebody who reads nothing else
  function gist() {
    const J = plural(jobs), P = plural(people), big = k => shares(J, k).filter(g => g.key && g.jobs.length > 1)[0], r = big('runtime'), m = big('model');
    const all = (g, w) => (g.jobs.length === J.length ? `${bdi(g.name)} ${w} all of them` : `${bdi(g.name)} ${w} ${g.jobs.length} of them`);
    return `${[J.length && count(J.length, 'AI job'), P.length && count(P.length, 'person or team', 'people or teams')].filter(Boolean).join(' and ')} do this work.${r ? ` ${all(r, 'runs')}.` : ''}${m ? ` ${g2(m, J)}.` : ''}`;
  }
  const g2 = (m, J) => (m.jobs.length === J.length ? `All of them think with ${bdi(m.name)}` : `${m.jobs.length} think with ${bdi(m.name)}`);
  const row = j => {
    const other = by === 'runtime' ? j.model : j.runtime, w = j.was, swap = w && ['runtime', 'model'].filter(k => (w[k] || {}).name !== (j[k] || {}).name).map(k => `${K[k][0].toLowerCase()} ${j[k] ? iso(j[k].name) : 'nothing named'}, before ${w[k] ? iso(w[k].name) : 'nothing named'}`);
    const does = j.steps.map(p => (app.locate(p, app.M.B) || app.locate(p, app.M.A) || { n: {} }).n.name).filter(n => n && n !== j.name);
    return `<li><button type="button" data-job="${esc(j.at)}"${j.mark === 'removed' ? ' class="gone"' : ''}><span class="face">${app.form.portrait(j.at, j.mark === 'removed')}</span><span class="nm"><strong dir="auto">${j.mark ? mark(j.mark) : ''}${esc(j.name)}</strong>${does.length ? `<small dir="auto">${esc(does.join(', '))}</small>` : ''}${j.agent && other ? `<small>${by === 'runtime' ? 'thinks with' : 'runs on'} ${bdi(other.name)}</small>` : ''}${swap && swap.length ? `<small class="was" dir="auto">${esc(cap(swap.join('; ')))}</small>` : ''}${j.inside.length ? `<small dir="auto">Inside ${esc(j.inside.join(', '))}</small>` : ''}</span><span class="tm">${j.minutes ? say(j.minutes) : ''}</span></button></li>`;
  };
  function show() {
    if (!app.side().g.nodes.length) { el.innerHTML = '<h3>Nobody is on the team yet</h3><p class="muted">Everybody who does something on the map shows up here, people and AI agents.</p>'; return; }
    read(); const lit = S.beat && String(S.beat).startsWith('team:') ? S.beat : '';
    el.innerHTML = `<p class="lead">${jobs.length + people.length ? gist() : 'Nobody is named for the work yet.'}</p>
      ${jobs.length ? `<div class="pick" role="group" aria-label="Group the AI jobs by">${Object.entries(K).map(([k, [t]]) => `<button type="button" data-by="${k}" aria-pressed="${k === by}">${t}</button>`).join('')}</div>
      ${groups.map(g => `<section class="crew"><button type="button" class="gh${lit === `team:${by}:${g.key}` ? ' lit' : ''}" data-group="${esc(g.key)}"${g.jobs.length ? '' : ' disabled'}>${g.key ? app.form.badge(g.name, g.id) : '<span class="coin none">?</span>'}<strong>${g.key ? bdi(g.name) : by === 'runtime' ? 'Nobody said what runs them' : 'Nobody said which model'}</strong><small>${count(plural(g.jobs).length, 'job')}</small></button><ul>${g.jobs.map(row).join('')}</ul></section>`).join('')}` : ''}
      ${people.length ? `<section class="crew"><div class="gh"><strong>People</strong><small>${count(plural(people).length, 'seat')}</small></div><ul>${people.map(row).join('')}</ul></section>` : ''}`;
  }
  // everybody in a group lights up on the map
  function light(k, key) {
    const g = shares(jobs, k).find(g => g.key === key); if (!g) return; const id = `team:${k}:${key}`; if (S.beat === id) { S.beat = null; app.marks(); show(); return; } if (S.sel) app.select(null, { quiet: true });
    const seen = [...new Set(g.jobs.flatMap(j => j.nodes))].filter(n => stage.spot(n)); if (!seen.length) return; S.beat = id; S.lit = { nodes: seen, dim: true }; if (!wide() && S.sheet !== 'half') app.sheet('half'); app.marks(); stage.reveal(seen, { force: true, near: .4, far: 1, ms: 650 }); if (S.tab === 'team') show();
  }
  el.addEventListener('click', e => { const b = pressed(e, 'by'), g = pressed(e, 'group'), j = pressed(e, 'job'); if (b) { by = b; if (S.beat) { S.beat = null; app.marks(); } show(); } else if (g != null) light(by, g); else if (j) app.select({ node: j }); });
  // the others that a job shares its runtime or its model with
  const mates = (at, k) => { read(); const g = shares(jobs, k).find(g => g.jobs.some(j => j.at === at)); return g && g.key ? { ...g, others: g.jobs.filter(j => j.at !== at).length } : null; };
  return { show, light, mates };
}
