// The way of one piece of work through the map, told in words: what comes in, who has it, where it lies, what it has become,
// where it goes back and how it can end. The order, the numbers and the ways are those of the picture and of the live page, since
// all of them come from journey() in tools/story.js. The words are the client's own, as they stand in the map.
// If this does not sound like the call, the map shows connections and not a process.
const { tool } = require('./where.js'), { all, labour, spell, part, stop } = require('./words.js'), { average } = require('./numbers.js');
const { journey, turn } = tool('story.js'), { FLOW, linkKey } = tool('parse.js'), { fmt, mins } = tool('time.js'), { tongue } = tool('tongue.js');

const STATE = { 'as-is': 'as it works today', proposed: 'as proposed' }, STOP = { dropped: 'There it just stops', aside: 'It is set aside', done: '' };
// a name inside a sentence begins small, except for an abbreviation and in a language that writes its nouns large
const inside = s => t => ((tongue(s.language) || {}).nouns ? t : t.replace(/^\p{Lu}(?!\p{Lu})/u, c => c.toLowerCase())), name = x => x.replace(/[?.]$/, ''), some = v => (/^unknown$/i.test(v) ? 'nobody knows how often' : part(v));
const steps = m => m.g.nodes.some(n => n.kind === 'step');

// arrows that take the work on without a word about what it has become. An end is named after what came of the work, so the arrow into it needs none
const gaps = ({ g, byId }) => g.links.filter(l => FLOW.includes(l.type) && !['calls', 'asks', 'runs'].includes(l.type) && byId[l.from].kind === 'step' && byId[l.to].kind !== 'end' && !l.label).map(l => ({ from: byId[l.from].name, to: byId[l.to].name, link: `${l.from}|${l.type}|${l.to}` }));

function story(m) {
  const { g, byId, R } = m, level = { g, R, inside: {} }, link = Object.fromEntries(g.links.map(l => [linkKey(l), l])), told = new Set(), no = {};
  const raw = (key, k) => (link[key] ? link[key].a[k] : undefined), both = (a, b) => [a, b].filter(Boolean).join(' and ') || undefined, much = t => (t > .01 ? fmt(t) : undefined);

  // one stop as facts
  function stop(s) {
    const n = byId[s.id], step = s.kind === 'step', use = (...how) => s.uses.filter(u => how.includes(u.how)).map(u => ({ what: u.words || undefined, thing: u.name, share: raw(u.key, 'p') }));
    const x = {
      id: s.id, no: s.no || undefined, kind: s.kind, what: s.name, about: n.a.role, who: s.doer !== s.id ? s.who : undefined, outside: s.by === 'external' || undefined, meanwhile: s.aside || undefined,
      needs: s.meets.length > 1 ? s.meets.map(q => q.words || q.name) : undefined, conducts: s.leads && s.leads.map(q => q.name), before_that: s.led && { who: s.led.name, takes: much(s.led.ct + s.led.wait) },
      waits: both(n.a.wait, raw(s.key, 'wait')), work: n.a.ct || (['trigger', 'gate', 'end'].includes(s.kind) ? undefined : much(s.ct / s.turns)), times: n.a.times, channel: n.a.channel, signs: n.a.review === 'human' || undefined, detail: n.a.drill,
      looks_up: use('reads'), saves: use('writes'), uses: use('calls', 'asks'), goes_on_as: step && s.split < 2 && s.gives ? s.gives : undefined,
      only_some: s.side.map(q => ({ what: q.name, who: q.who !== q.name ? q.who : undefined, share: raw(q.key, 'p') || raw(q.key, 'rework'), work: much(q.ct / q.n), waits: much(q.wait / q.n), back_to: q.then })),
      sent_back: s.back.map(b => ({ to: b.name, no: no[b.to], because: b.words || undefined, share: raw(b.key, 'p') || raw(b.key, 'rework'), max: b.max, work: raw(b.key, 'ct'), waits: raw(b.key, 'wait') })),
    };
    for (const k of ['looks_up', 'saves', 'uses', 'only_some', 'sent_back']) if (!x[k].length) delete x[k];
    if (s.kind === 'end') x.status = n.a.status || 'done';
    return x;
  }
  // stops in the order of the run; at a decision the other answers are followed too, until they end or get to a place that is told already
  function tell(list, way) {
    for (const s of list) { told.add(s.id); no[s.id] = s.no; }
    return list.map((s, i) => {
      const x = stop(s), next = list.slice(i + 1).filter(q => q.meets.some(e => e.from === s.id)); if (s.split > 1 && next.length > 1) x.together = next.map(q => (q.meets.find(e => e.from === s.id).words || q.name));
      // two answers of one gate can both lie on the main way, when one of them only makes a loop
      if (s.kind === 'gate') x.ways = [...s.ways].sort((a, b) => a.taken - b.taken).map((w, _, all) => ({ answer: w.words || w.name, share: raw(w.key, 'p'), ...(w.taken ? { goes_on: true, ...(all.filter(y => y.taken).length > 1 && { at: `${no[w.to] ? `${no[w.to]} ` : ''}"${w.name}"` }) } : { then: other(way, s.id, w) }) }));
      return x;
    });
  }
  function other(way, gate, w) {
    const alt = turn(R, way, w.key), list = alt ? journey(level, alt) : [], mine = new Set([gate]), fresh = [], again = [];
    for (const s of list.slice(list.findIndex(s => s.id === gate) + 1)) {
      if (!mine.has(s.from) && !s.meets.some(q => mine.has(q.from))) continue; // it goes on meanwhile, and has nothing to do with this answer
      if (!told.has(s.id)) { mine.add(s.id); fresh.push(s); } else if (!again.some(q => q.id === s.id)) again.push(s.kind === 'end' ? { id: s.id, kind: 'end', what: s.name, status: byId[s.id].a.status || 'done', again: true } : { id: s.id, joins: s.name, no: no[s.id] || undefined });
    }
    return list.length ? [...tell(fresh, alt), ...again] : [{ id: w.to, joins: w.name }];
  }
  const start = p => { const x = p.items[0] || {}; return x.link ? x.from : x.to; }, way = R.main && R.main.items.length ? tell(journey(level, R.main), R.main) : [];
  // a map can begin in more than one place: the other ways in are told until they come to a stop that was told already
  const whole = R.paths.reduce((t, p) => t + p.mass, 0) || 1, also = [];
  for (const id of new Set(R.paths.map(start))) if (id && !told.has(id)) {
    const P = R.paths.filter(p => start(p) === id), top = P.reduce((a, b) => (b.mass > a.mass ? b : a)), list = journey(level, top), at = list.findIndex(s => told.has(s.id)), join = at < 0 ? null : list[at];
    also.push({ share: P.reduce((t, p) => t + p.mass, 0) / whole, then: [...tell(at < 0 ? list : list.slice(0, at), top), ...(join ? [{ id: join.id, joins: join.name, no: no[join.id] || undefined }] : [])] });
  }
  const lies = g.nodes.filter(n => n.a.wait && mins(n.a.wait)).sort((a, b) => mins(b.a.wait) - mins(a.a.wait))[0], a = average(m), top = a.ways[R.paths.indexOf(R.main)] || a.ways[0];
  return { title: g.title, unit: g.unit || 'case', language: g.language, state: g.state, story: way, also, takes: top && top.total ? { total: fmt(top.total), work: labour(top.work), not_all: top.open || undefined, end: R.main.end && R.main.end.name } : undefined, lies_longest: lies && { before: lies.name, wait: lies.a.wait }, gaps: gaps(m) };
}

const at = x => (x.no ? `${x.no} ` : ''), round = b => { const t = [b.work && `${spell(b.work)} of work`, b.waits && `${spell(b.waits)} of waiting`].filter(Boolean); return t.length ? `, ${all(t)} each time` : ''; };
const back = b => `${at(b)}"${b.to}"${b.max ? `, ${b.max} time${b.max === '1' ? '' : 's'} at most` : ''}${round(b)}`, ends = x => `it ends as "${name(x.what)}"`;

// a line for each stop on the main way, to read on a phone. The number in front of a step is the one it has on the picture
function short(s) {
  const low = inside(s), when = v => (/^until\b/i.test(v) ? spell(v).replace(/^until /, 'on ') : /^unknown$/i.test(v) ? 'after a wait nobody has timed' : `after ${spell(v)}`), rows = [], often = w => (w.share && w.share !== 'unknown' ? ` ${some(w.share)}` : ''), one = v => v.split(' and ')[0];
  const inner = x => (x.joins ? `then on at ${at(x)}"${x.joins}"` : x.kind === 'gate' ? `${x.what} ${x.ways.map(w => `"${w.answer}"${often(w)}`).join(', ')}` : x.kind === 'end' ? ends(x) : `${x.no ? `(${x.no}) ` : ''}${x.who ? `${x.who}: ${low(name(x.what))}` : name(x.what)}`);
  let on = ''; // the answer that the next line follows, when others were told in between
  const add = (t, x) => { rows.push(`${on ? `If "${on}": ` : ''}${x && x.no ? `(${x.no}) ` : ''}${t}`); on = ''; };
  for (const x of s.story) {
    if (x.kind === 'gate') add([`${x.what} ${x.ways.map(w => `"${w.answer}"${often(w)}${w.at ? ` to ${w.at}` : ''}`).concat((x.sent_back || []).map(b => `"${b.because || 'no'}"${often(b)}, which goes back to ${at(b)}"${b.to}"`)).join(', ')}`, ...x.ways.filter(w => !w.goes_on && w.then.some(y => y.kind === 'step')).map(w => `If "${w.answer}": ${w.then.map(inner).join('; ')}`)].join('. '));
    else if (x.conducts) add(`${name(x.what)} directs ${all(x.conducts.map(low))}`, x);
    else add(`${x.meanwhile ? 'Meanwhile, ' : ''}${x.who ? `${x.who}: ${low(name(x.what))}` : name(x.what)}${x.waits ? ` (${x.outside ? `takes ${spell(one(x.waits))}` : when(one(x.waits))})` : ''}`, x);
    if (x.kind === 'gate' && x.ways.length > 1) { const main = x.ways.filter(w => w.goes_on); on = main.length === 1 ? main[0].answer : ''; }
  }
  return rows;
}

function text(s) {
  const out = [], low = inside(s), often = v => (v ? ` (${some(v)})` : ''), waits = v => v.split(' and ').map(w => spell(w)).join(' and ');
  const pieces = l => l.map(x => (x.what ? `${x.what} (${x.thing})` : x.thing) + (x.share ? `, ${some(x.share)} of the time` : ''));
  const line = x => {
    if (x.joins) return `it goes on at ${at(x)}"${x.joins}".`; if (x.again) return ends(x) + '.';
    if (x.kind === 'end') return `${name(x.what)}${x.about ? `: ${x.about}` : ''}.${STOP[x.status] ? ` ${STOP[x.status]}.` : ''}`;
    if (x.kind === 'gate') return x.what;
    const then = `${x.together ? ` From here it goes on in ${x.together.length} places at the same time${new Set(x.together).size > 1 ? `: ${all(x.together)}` : `, in each of them as: ${x.together[0]}`}.` : ''}`; if (x.kind === 'trigger') return `${name(x.what)}${x.about ? `: ${x.about}` : ''}.${then}`;
    const facts = [x.work && `${spell(x.work)} of work${x.times ? `, ${x.times} times` : ''}`, x.outside && x.waits && `takes ${waits(x.waits)}`, x.channel && `by ${x.channel}`, x.signs && 'signs it off', x.about].filter(Boolean).join('; '), more = facts ? ` (${facts})` : '';
    if (x.conducts) return `${name(x.what)}${more} directs the next steps and gets every result back: ${all(x.conducts)}.`;
    return [
      x.meanwhile && 'Meanwhile:', x.needs && `Starts when everything is in: ${all(x.needs)}.`, x.before_that && `${x.before_that.who} needs ${spell(x.before_that.takes || 'unknown')} before that.`, x.waits && !x.outside && `It lies there ${waits(x.waits)}.`,
      `${x.who ? `${x.who}: ${low(name(x.what))}` : `${name(x.what)}${x.kind === 'step' ? '' : ' has it'}`}${more}.`, x.looks_up && `Looks up ${all(pieces(x.looks_up))}.`, x.uses && `Uses ${all(pieces(x.uses))}.`, x.saves && `Saves ${x.saves.some(y => y.what) ? '' : 'it in '}${all(pieces(x.saves))}.`,
      ...(x.only_some || []).map(y => `Only for ${y.share ? some(y.share) : 'some'}: ${y.who ? `${y.who}, ` : ''}${low(name(y.what))}${y.work ? `, ${spell(y.work)} of work` : ''}${y.waits ? `, after ${spell(y.waits)}` : ''}${y.back_to ? `, then back to "${y.back_to}"` : ''}.`),
      x.goes_on_as && stop(`It moves on as: ${x.goes_on_as}`), ...(x.sent_back || []).map(b => `Goes back to ${back(b)}${often(b.share)}${b.because ? `: ${b.because}` : ''}.`), x.detail && `In detail: ${x.detail}.`,
    ].filter(Boolean).join(' ') + then;
  };
  // in the margin the number that a step has on the picture
  const margin = x => ({ trigger: 'start', gate: '?', end: 'end' }[x.kind] || x.no || '-').padStart(6) + '  ';
  const tell = (list, pad, main) => list.forEach(x => {
    out.push(main ? margin(x) + line(x) : `${pad}- ${x.no && !x.joins ? `(${x.no}) ` : ''}${line(x)}`); const deep = main ? ' '.repeat(8) : pad + '  ';
    if (x.kind === 'gate') (x.sent_back || []).forEach(b => out.push(`${deep}- ${b.because || 'no'}${often(b.share)}: it goes back to ${back(b)}.`));
    (x.ways || []).forEach(w => { if (w.goes_on) out.push(`${deep}- ${w.answer}${often(w.share)}: it goes on${w.at ? ` at ${w.at}` : ''}.`); else if (w.then.length === 1) out.push(`${deep}- ${w.answer}${often(w.share)}: ${line(w.then[0])}`); else { out.push(`${deep}- ${w.answer}${often(w.share)}:`); tell(w.then, deep + '  '); } });
  });
  out.push(`How one ${s.unit} moves${STATE[s.state] ? `, ${STATE[s.state]}` : ''}`, '');
  tell(s.story, '', true); s.also.forEach(a => { out.push('', `It can also start here (${+(a.share * 100).toFixed(0)}%):`); tell(a.then, '      '); });
  if (s.takes) out.push('', `${s.takes.end ? `Until "${s.takes.end}" it takes` : 'It takes'} ${s.takes.not_all ? 'at least ' : ''}${s.takes.total}, ${s.takes.work} of it people's work.${s.lies_longest ? ` It lies longest before "${s.lies_longest.before}".` : ''}`);
  if (s.gaps.length) out.push('', `The map does not say what the work has become here:`, ...s.gaps.map(x => `- from "${x.from}" to "${x.to}"`));
  return out.join('\n');
}
module.exports = { story, text, short, gaps, steps };
