// The way of one piece of work through the map, told in words: what comes in, who has it, where it lies, what it has become,
// where it goes back and how it can end. If this does not sound like the call, the map shows connections and not a process.
const { tool } = require('./where.js'), { all, labour, spell, part } = require('./words.js'), { average } = require('./numbers.js');
const { FLOW, ACTORS } = tool('parse.js'), { fmt, mins, share } = tool('time.js');

const INSIDE = ['calls', 'asks', 'reads', 'writes'], STATE = { 'as-is': 'as it works today', proposed: 'as proposed' };
const STOP = { dropped: 'There it just stops', aside: 'It is set aside', done: '' };
const low = t => t.charAt(0).toLowerCase() + t.slice(1);

function story(m) {
  const { g, byId, R } = m, unit = g.unit || 'case', flow = l => FLOW.includes(l.type) && !INSIDE.includes(l.type), out = id => g.links.filter(l => l.from === id && flow(l));
  const who = n => (n.kind === 'step' ? byId[n.a.by] : ['gate', 'end', 'trigger'].includes(n.kind) ? null : n), gaps = [], told = new Map(), main = new Set(R.main ? R.main.branches : []);
  const ahead = (id, seen = new Set()) => { for (const l of out(id)) if (!seen.has(l.to)) { seen.add(l.to); ahead(l.to, seen); } return seen; }, steps = id => [id, ...ahead(id)].filter(x => !['end', 'gate'].includes(byId[x].kind)).length;
  const inside = (n, type) => g.links.filter(l => l.from === n.id && l.type === type).map(l => ({ what: l.label || undefined, thing: byId[l.to].name, share: l.a.p }));
  const wait = (n, into) => [n.a.wait, into && into.a.wait].filter(Boolean);

  // one stop on the way, as facts; `into` is the arrow it came by
  function stop(n, into) {
    const p = who(n), next = out(n.id);
    // an end is named after what came of the work, so the arrow into it needs no words
    if (n.kind === 'step') for (const l of next) if (l.type !== 'runs' && !l.label && byId[l.to].kind !== 'end') gaps.push([n.name, byId[l.to].name, l]);
    return { id: n.id, kind: n.kind, what: n.name, about: n.a.role, who: p && p !== n ? p.name : undefined, outside: (p && p.kind === 'external') || undefined, waits: wait(n, into).join(' and ') || undefined, work: n.a.ct, times: n.a.times, channel: n.a.channel, signs: n.a.review === 'human' || undefined, detail: n.a.drill, conducts: next.some(l => l.type === 'runs') || undefined, looks_up: inside(n, 'reads'), saves: inside(n, 'writes'), uses: [...inside(n, 'calls'), ...inside(n, 'asks')],
      goes_on_as: next.length === 1 && byId[next[0].to].kind !== 'end' ? next[0].label || undefined : undefined, sent_back: g.links.filter(l => l.from === n.id && l.type === 'rework').map(l => ({ to: byId[l.to].name, because: l.label || undefined, share: l.a.p ?? l.a.rework, max: l.a.max })) };
  }
  // follow the work from here until it ends, or until it gets to a place that is told elsewhere
  function follow(id, into, until = new Set()) {
    const list = [];
    for (let guard = 0; id && guard < 200; guard++) {
      const n = byId[id];
      if (told.has(id) || until.has(id)) { list.push({ joins: n.name, id }); break; }
      told.set(id, true); const s = stop(n, into), next = out(id); list.push(s);
      if (n.kind === 'end') { s.status = n.a.status || 'done'; break; }
      if (!next.length) break;
      if (next.length === 1) { [into] = next; if (n.kind === 'gate') s.ways = [{ answer: into.label || byId[into.to].name, share: into.a.p, goes_on: true }]; id = into.to; continue; }
      if (n.kind === 'gate') {
        // the story follows the way that the headline of the picture is about. Off that way it goes on where the ways meet again, or
        // else along the one most of them take. The others are told here
        const meets = next.filter(l => next.some(o => o !== l && ahead(o.to).has(l.to))), onward = (meets.length ? meets : next).filter(l => steps(l.to)), much = l => share(l.a.p) ?? 0;
        let rest = next.find(l => main.has(l)) || (onward.length ? onward.reduce((a, b) => (much(b) > much(a) || (much(b) === much(a) && steps(b.to) > steps(a.to)) ? b : a)) : null), wall = rest ? new Set([rest.to, ...ahead(rest.to)]) : new Set();
        if (rest && (until.has(rest.to) || told.has(rest.to))) rest = null; // told elsewhere, so all of them only point there
        s.ways = next.filter(l => l !== rest).map(l => ({ answer: l.label || byId[l.to].name, share: l.a.p, then: follow(l.to, l, wall) }));
        if (!rest) break;
        s.ways.push({ answer: rest.label || byId[rest.to].name, share: rest.a.p, goes_on: true }); into = rest; id = rest.to; continue;
      }
      // a conductor, or anybody who stands on the map without a step, does one thing after the other
      if (ACTORS.includes(n.kind)) { for (const l of next) list.push(...follow(l.to, l, new Set([id])).filter(x => x.id !== id)); break; }
      // several arrows out of a step: all of it happens, until the ways meet again
      const common = [...ahead(next[0].to)].concat(next[0].to).filter(x => next.every(l => l.to === x || ahead(l.to).has(x))), meet = common.find(x => common.every(y => x === y || !ahead(y).has(x) || ahead(x).has(y)));
      s.together = next.filter(l => l.to !== meet).map(l => ({ what: l.label || undefined, then: follow(l.to, l, meet ? new Set([meet, ...ahead(meet)]) : new Set()) })); if (!meet) break;
      into = null; id = meet;
    }
    return list;
  }
  const starts = g.nodes.filter(n => n.kind === 'trigger' && !g.links.some(l => l.to === n.id && flow(l))), first = starts[0] || g.nodes.find(n => out(n.id).length && !g.links.some(l => l.to === n.id && flow(l)));
  const way = first ? follow(first.id) : [], also = starts.slice(1).map(n => ({ share: (out(n.id)[0] || { a: {} }).a.p, then: follow(n.id) }));
  const lies = g.nodes.filter(n => n.a.wait && mins(n.a.wait)).sort((a, b) => mins(b.a.wait) - mins(a.a.wait))[0], a = average(m);
  const top = a.ways[R.paths.indexOf(R.main)] || a.ways[0];
  return { title: g.title, unit, state: g.state, story: way, also, takes: top && top.total ? { total: fmt(top.total), work: labour(top.work), not_all: top.open || undefined, end: R.main.end && R.main.end.name } : undefined, lies_longest: lies && { before: lies.name, wait: lies.a.wait }, gaps: gaps.map(([a, b, l]) => ({ from: a, to: b, link: `${l.from}|${l.type}|${l.to}` })) };
}

const name = x => x.replace(/[?.]$/, ''), some = v => (/^unknown$/i.test(v) ? 'nobody knows how often' : part(v));

// a line for each stop on the main way, to read on a phone. A side way that has work of its own is told in its line, too
function short(s) {
  const when = v => (/^until\b/i.test(v) ? spell(v).replace(/^until /, 'on ') : /^unknown$/i.test(v) ? 'after a wait nobody has timed' : `after ${spell(v)}`), rows = [], often = w => (w.share && w.share !== 'unknown' ? ` ${some(w.share)}` : '');
  const inner = x => (x.joins ? `then on at "${x.joins}"` : x.kind === 'gate' ? `${x.what} ${x.ways.map(w => `"${w.answer}"${often(w)}`).join(', ')}` : x.who ? `${x.who}: ${low(name(x.what))}` : `${x.kind === 'end' ? 'it ends as ' : ''}"${name(x.what)}"`);
  let on = ''; // the answer that the next line follows, when others were told in between
  const add = t => { rows.push(on ? `If "${on}": ${t}` : t); on = ''; };
  for (const x of s.story) {
    if (x.kind === 'gate') add([`${x.what} ${x.ways.map(w => `"${w.answer}"${often(w)}`).concat(x.sent_back.map(b => `"${b.because || 'no'}"${often(b)}, which goes back`)).join(', ')}`, ...x.ways.filter(w => !w.goes_on && w.then.some(y => y.kind === 'step')).map(w => `If "${w.answer}": ${w.then.map(inner).join('; ')}`)].join('. '));
    else if (x.who) add(`${x.who}: ${low(name(x.what))}${x.waits ? ` (${x.outside ? `takes ${spell(x.waits.split(' and ')[0])}` : when(x.waits.split(' and ')[0])})` : ''}`);
    else if (x.what) add(name(x.what));
    if (x.kind === 'gate' && x.ways.length > 1) on = (x.ways.find(w => w.goes_on) || {}).answer || '';
    (x.together || []).forEach((w, i) => { const l = w.then.filter(y => !y.joins).map(inner); if (l.length) rows.push(`${i ? 'Meanwhile' : 'At the same time'}: ${l.join('; ')}`); });
  }
  return rows;
}

function text(s) {
  const out = [], often = v => (v ? ` (${some(v)})` : '');
  const pieces = l => l.map(x => (x.what ? `${x.what} (${x.thing})` : x.thing) + (x.share ? `, ${some(x.share)} of the time` : '')), lie = x => (x.waits && !x.outside ? `It lies there ${x.waits.split(' and ').map(w => spell(w)).join(' and ')}. ` : '');
  const line = x => {
    if (x.joins) return `goes on at "${x.joins}"`;
    if (x.kind === 'trigger') return `${name(x.what)}${x.about ? `: ${x.about}` : ''}.`;
    if (x.kind === 'end') return `${name(x.what)}${x.about ? `: ${x.about}` : ''}.${STOP[x.status] ? ` ${STOP[x.status]}.` : ''}`;
    if (x.kind === 'gate') return x.what;
    if (x.conducts) return `${name(x.what)} conducts: it starts each of the next steps, and every result comes back to it.`;
    const facts = [x.work && `${spell(x.work)} of work${x.times ? `, ${x.times} times` : ''}`, x.outside && x.waits && `takes ${x.waits.split(' and ').map(w => spell(w)).join(' and ')}`, x.channel && `by ${x.channel}`, x.signs && 'signs it off', x.about].filter(Boolean).join('; ');
    return `${lie(x)}${x.who ? `${x.who}: ${low(name(x.what))}` : name(x.what)}${facts ? ` (${facts})` : ''}.${x.looks_up.length ? ` Looks up ${all(pieces(x.looks_up))}.` : ''}${x.uses.length ? ` Uses ${all(pieces(x.uses))}.` : ''}${x.saves.length ? ` Saves ${x.saves.some(y => y.what) ? '' : 'it in '}${all(pieces(x.saves))}.` : ''}${x.goes_on_as ? ` It moves on as: ${x.goes_on_as}.` : ''}${x.sent_back.map(b => ` Goes back to "${b.to}"${often(b.share)}${b.because ? `: ${b.because}` : ''}${b.max ? `, ${b.max} time${b.max === '1' ? '' : 's'} at most` : ''}.`).join('')}${x.detail ? ` In detail: ${x.detail}.` : ''}`;
  };
  let no = 0;
  const tell = (list, pad, count) => list.forEach(x => {
    out.push(`${pad}${count ? `${String(++no).padStart(2)}. ` : '- '}${line(x)}`); const deep = pad + (count ? '    ' : '  ');
    if (x.kind === 'gate') x.sent_back.forEach(b => out.push(`${deep}- ${b.because || 'no'}${often(b.share)}: it goes back to "${b.to}"${b.max ? `, ${b.max} time${b.max === '1' ? '' : 's'} at most` : ''}.`));
    (x.ways || []).forEach(w => { if (w.goes_on) out.push(`${deep}- ${w.answer}${often(w.share)}: it goes on.`); else if (w.then.length === 1) out.push(`${deep}- ${w.answer}${often(w.share)}: ${line(w.then[0])}`); else { out.push(`${deep}- ${w.answer}${often(w.share)}:`); tell(w.then, deep + '  ', false); } });
    (x.together || []).forEach((w, i) => { out.push(`${deep}- ${i ? 'meanwhile' : 'at the same time'}${w.what ? `, ${w.what}` : ''}:`); tell(w.then, deep + '  ', false); });
  });
  out.push(`How one ${s.unit} moves${STATE[s.state] ? `, ${STATE[s.state]}` : ''}`, '');
  tell(s.story, '', true); s.also.forEach(a => { out.push('', `It can also start here${often(a.share)}:`); tell(a.then, '    ', false); });
  if (s.takes) out.push('', `${s.takes.end ? `Until "${s.takes.end}" it takes` : 'It takes'} ${s.takes.not_all ? 'at least ' : ''}${s.takes.total}, ${s.takes.work} of it people's work.${s.lies_longest ? ` It lies longest before "${s.lies_longest.before}".` : ''}`);
  if (s.gaps.length) out.push('', `The map does not say what the work has become here:`, ...s.gaps.map(x => `- from "${x.from}" to "${x.to}"`));
  return out.join('\n');
}
module.exports = { story, text, short };
