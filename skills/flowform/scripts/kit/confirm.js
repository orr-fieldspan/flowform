// A draft of the message to the client after the first map: what nobody said and what we guessed, short enough to answer on a phone.
// Below it, for the consultant: what was left out, and the words behind every number.
const { tool } = require('./where.js'), { quotes } = require('./read.js'), { an, many, spell, part } = require('./words.js');
const { guess, share, mins, volume } = tool('time.js'), { FLOW, AGENTS } = tool('parse.js'), { list } = tool('words.js'), { story, short } = require('./story.js'), { lost } = require('./numbers.js');

// a message holds six questions at most, and those that would hardly change the picture only fill it up to four
const MOST = 6, ENOUGH = 4;
const say = v => spell(String(v).replace(/\?$/, ''), '').trim(), about = v => `about ${say(v)}`, cap = t => t.charAt(0).toUpperCase() + t.slice(1), often = v => part(String(v).replace(/\?$/, ''));
// "nobody knows", "I've never counted": asking again gives nothing, a tally does
const UNCOUNTED = /\b(nobody|no one|never|don'?t|doesn'?t|couldn'?t|not)\b.{0,24}\b(know|knows|count|counts|counted|tell|track|written)\b/i;
// the author asks for it already: what the AI can open, or its instructions
const asksHow = m => m.asks.some(a => /\b(instructions|prompts?|settings)\b|\bopen\b.*\b(web|mail|files?|data)\b/i.test(a.text));
// "in the same call", "straight away": it does not lie there first
const ATONCE = /\b(same (call|visit|moment|morning|afternoon|evening|night|day)|that (morning|afternoon|evening|night)|straight away|on the spot|right away|at once|immediately|there and then|while they (wait|are there)|no wait)\b/i;

function parts(m) {
  const { g, at, byId, R, asks } = m, unit = g.unit || 'case', v = volume(g.volume, g.unit), key = l => `${l.from}|${l.type}|${l.to}`;
  const ask = [], minor = [], guesses = [], heard = [], waits = [], works = [], theirs = [], asked = new Set(asks.map(a => a.key).filter(Boolean));
  const who = n => byId[n.a.by], name = n => `${n.name}${who(n) ? ` (${who(n).name})` : ''}`, flow = l => FLOW.includes(l.type), words = k => (at[k] ? at[k].said : '');
  const from = (...keys) => { const q = [...new Set(keys.flatMap(k => quotes(words(k))))]; return q.length ? `. From: ${q.map(x => `"${x}"`).join(', ')}` : ''; };
  // who had it before this step: through gates, back to the last step or the start
  const before = (n, seen = new Set()) => g.links.filter(l => flow(l) && l.to === n.id && !seen.has(l.from)).flatMap(l => { seen.add(l.from); const p = byId[l.from]; return p.kind === 'gate' ? before(p, seen) : [p]; });
  // what comes in by mail, a form or a message can lie there. Someone who rings or stands at the counter does not wait to be asked how long
  const atonce = n => /^(take|answer|pick up|ring|call|phone|greet|offer|ask|tell|sign|pay|hand|note)\b/i.test(n.name);
  const lies = t => /\b(e-?mails?|mails?|inbox|forms?|web\w*|online|whatsapp|messages?|texts?|sms|letters?|post|voicemails?|fax)\b/i.test(`${t.name} ${t.a.role || ''} ${t.a.channel || ''}`);
  // how many of the volume get to a gate and take one of its ways, and what share of all runs passes a step
  const sum = P => (P.length && P.every(p => p.share != null) ? P.reduce((t, p) => t + p.share, 0) : null), reach = n => sum(R.paths.filter(p => p.items.some(x => x.to === n.id))) ?? .5;
  const counts = ways => { const c = ways.map(l => sum(R.paths.filter(p => p.branches.includes(l)))), some = v && c.every(x => x != null) ? c.map(x => Math.round(x * v.n)) : null; return some && some.every(x => x > 0) ? some : null; };

  // a question of the author's own that already asks this: the right kind of question, and two words in common
  const LESS = ['what', 'does', 'they', 'them', 'this', 'that', 'back', 'come', 'with', 'many', 'ofte', 'stil', 'happ', 'long', 'take', 'usua', 'your', 'befo', 'afte', 'when', 'roug', 'abou'];
  const stems = t => [...new Set((String(t).toLowerCase().match(/[a-z]{4,}/g) || []).map(w => w.slice(0, 4)))].filter(w => !LESS.includes(w)), mine = asks.map(a => [a.text, stems(a.text)]);
  const covered = (kind, ...t) => { const w = stems(t.join(' ')); return mine.some(([q, s]) => kind.test(q) && s.filter(x => w.includes(x)).length > 1); };
  // it names two of the answers of a gate and something else about it, or it uses both numbers of a share
  const splits = (n, ways) => covered(SPLIT, n.name, ...ways.flatMap(l => [l.label, byId[l.to].name])) || mine.some(([q, s]) => SPLIT.test(q) && ways.filter(l => l.label && new RegExp(`\\b${l.label.replace(/[^\w\s]/g, '.')}\\b`, 'i').test(q)).length > 1 && stems([n.name, ...ways.flatMap(l => [l.label, byId[l.to].name])].join(' ')).some(x => s.includes(x)));
  const counted = p => { const [a, b] = (String(p).match(/(\d+)\s*\/\s*(\d+)/) || []).slice(1); return !!a && mine.some(([q]) => [a, b].every(x => new RegExp(`\\b${x}\\b`).test(q))); };
  const SPLIT = /how (many|often)|what share|out of|\bof (every|ten|those)/i, LIES = /how (long|soon).*\b(wait|lie|lies|sits?|before|until|after|get back|reach)/i, TAKES = /how (long|much)/i;

  if (!v && !asks.some(a => /how many/i.test(a.text))) ask.push(`How many ${many(unit)} do you get in a normal month?`);
  const tally = [];
  for (const n of g.nodes.filter(x => x.kind === 'gate')) {
    const ways = g.links.filter(l => l.from === n.id && flow(l)), to = l => `"${l.label || byId[l.to].name}"`;
    // what is sent back is an answer too, and one answer without a share is what the others leave over
    const every = [...ways, ...g.links.filter(l => l.from === n.id && l.type === 'rework')], keys = [n.id, ...every.map(key)], blank = every.filter(l => share(l.a.p ?? l.a.rework) == null);
    const first = R.paths.length && R.paths.every(p => p.branches[0] && p.branches[0].from === n.id);
    if (blank.length && (blank.length > 1 || blank[0].a.p || every.length < 2) && !keys.some(k => asked.has(k)) && !splits(n, every)) {
      const list = every.map(to).join(', ');
      if (keys.some(k => UNCOUNTED.test(words(k)))) tally.push([n.name, every.map(l => `how many ${to(l)}`).join(', ')]);
      else ask.push(`${n.name} Out of ${first && v ? `${v.n} ${many(unit)} a ${v.per}` : `10 ${many(unit)} that get this far`}, how many go each way: ${list}?`);
    }
    const sure = ways.filter(l => share(l.a.p) != null && !guess(l.a.p));
    if (sure.length) heard.push(`${n.name} ${sure.map(l => `${to(l)} ${often(l.a.p)}`).join(', ')}${from(...ways.map(key))}`);
    const open = ways.filter(l => guess(l.a.p) && !counted(l.a.p));
    if (open.length) {
      const c = open.every(l => /\d\s*\/\s*\d/.test(l.a.p)) ? null : counts(ways), here = c && c.reduce((t, x) => t + x, 0), few = here && here < .98 * v.n;
      guesses.push([1e6 * (reach(n) || .5), `${n.name} ${open.map(l => `${to(l)} about ${often(l.a.p)}${c ? ` (${c[ways.indexOf(l)]})` : ''}`).join(', ')}${c ? `, out of ${here} ${here === 1 ? unit : many(unit)} a ${v.per}${few ? ' that get this far' : ''}` : ''}`]);
    }
  }
  if (tally.length) ask.push(tally.length > 1 ? `Nobody counts these yet. Could someone keep a tally for two weeks? ${tally.map(([q, l]) => `${q} ${cap(l)}`).join('. ')}.` : `${tally[0][0]} Nobody counts this yet. Could someone keep a tally for two weeks: ${tally[0][1]}?`);
  for (const n of g.nodes) {
    if (n.kind === 'gate') continue;
    const into = g.links.filter(l => l.to === n.id && flow(l)), near = g.links.filter(l => flow(l) && (l.to === n.id || l.from === n.id)), sure = [], open = [];
    if (n.a.wait) (guess(n.a.wait) ? open : sure).push(guess(n.a.wait) ? `it lies there ${about(n.a.wait)} first` : `waits ${say(n.a.wait)} first`);
    if (n.a.ct) (guess(n.a.ct) ? open : sure).push(`${guess(n.a.ct) ? about(n.a.ct) : say(n.a.ct)} of work`);
    if (sure.length) heard.push(`${name(n)}: ${sure.join(', ')}${from(n.id)}`);
    else if (from(n.id) && n.kind !== 'step') heard.push(`${n.name}${from(n.id)}`);
    // the guesses that move the totals most come first
    if (open.length) guesses.push([(guess(n.a.wait) ? mins(n.a.wait) : 0) + (guess(n.a.ct) ? 60 * mins(n.a.ct) : 0) * reach(n), `${name(n)}: ${open.join(', ')}`]);
    if (n.kind !== 'step' || n.a.drill || !into.length || asked.has(n.id)) continue;
    const p = who(n), noWait = !n.a.wait && !into.some(l => l.a.wait) && !ATONCE.test(`${words(n.id)} ${n.a.role || ''}`), noWork = !n.a.ct && !near.some(l => l.a.ct);
    const nearby = [name(n), ...before(n).map(name)];
    if (p && p.kind === 'external') { if (noWait && noWork && !covered(LIES, ...nearby)) theirs.push(name(n)); }
    else if (!p || ['person', 'role'].includes(p.kind)) {
      if (noWork && !covered(TAKES, name(n))) works.push(name(n));
      // it changes hands inside the business, or it has just come in: that is where things lie. What an outsider sends back has its time on their step
      if (noWait && !atonce(n) && !covered(LIES, ...nearby) && before(n).length && before(n).every(b => (b.kind === 'trigger' ? lies(b) : b.a.by !== n.a.by && !(who(b) && ['external', 'system', 'agent'].includes(who(b).kind))))) waits.push(name(n));
    }
  }
  // the first thing anybody asks about an AI on a map: what can it open, what does it go through, where is that written down?
  const does = n => [n, ...g.nodes.filter(s => s.kind === 'step' && s.a.by === n.id)].map(x => m.facts[x.id]), ai = g.state === 'proposed' || asksHow(m) ? [] : g.nodes.filter(n => AGENTS.includes(n.kind));
  const blind = ai.filter(n => { const u = m.facts[n.id].uses; return !u || u.said === 'unknown'; }), mute = ai.filter(n => !does(n).some(f => f.way || f.links || f.drill)), them = l => (l.length > 1 ? list(l.map(n => `"${n.name}"`), 'and') : `"${l[0].name}"`);
  if (blind.length) ask.push(`What can ${them(blind)} open by ${blind.length > 1 ? 'themselves' : 'itself'}, such as the web, your mail or your files?${mute.length ? ` And may I see the instructions${mute.length === blind.length ? '' : ` of ${them(mute)}`}?` : ''}`);
  else if (mute.length) ask.push(`What ${mute.length > 1 ? 'do' : 'does'} ${them(mute)} look at before ${mute.length > 1 ? 'they are' : 'it is'} done? May I see the instructions?`);
  const these = (to, l, one, more) => l.length && to.push(l.length > 1 ? `${more}: ${l.join('; ')}?` : `${l[0].replace(/^(.*?)( \([^()]*\))?$/, '"$1"$2')}: ${one}?`);
  these(ask, theirs, 'how long does it usually take until this comes back', 'How long does it usually take until each of these comes back');
  these(minor, waits, `how long does ${an(unit)} usually lie there before this starts`, `How long does ${an(unit)} usually lie there before each of these starts`);
  these(minor, works, `how much hands-on work is this for a normal ${unit}`, `How much hands-on work is each of these for a normal ${unit}`);
  for (const l of g.links) {
    const ends = `${byId[l.from].name} to ${byId[l.to].name}`;
    const again = l.type === 'rework' && (l.a.p ?? l.a.rework);
    if (again) guess(again) ? guesses.push([5e5, `From ${ends}: about ${often(again)} go back`]) : heard.push(`${often(again)} go back from ${ends}${from(key(l))}`);
    else if (l.a.wait) guess(l.a.wait) ? guesses.push([mins(l.a.wait), `From ${ends}: it lies there ${about(l.a.wait)}`]) : heard.push(`From ${ends}: waits ${say(l.a.wait)}${from(key(l))}`);
  }
  const own = asks.map(a => cap(a.text)), G = guesses.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const first = [...own, ...ask.slice(0, Math.max(0, MOST - own.length))], fill = minor.slice(0, Math.max(0, ENOUGH - first.length));
  return { title: g.title, unit, lost: lost(m), from: /\b(call|calls|talk|talked|meeting|interview|visit|conversation|chat)\b/i.test(g.source || 'call') && !/\bno call\b/i.test(g.source || '') ? 'our call' : 'what you sent me', story: g.nodes.some(n => n.kind === 'step') ? short(story(m)) : [], questions: [...first, ...fill], guesses: G.slice(0, MOST), left_out: [...ask, ...minor].filter(x => !first.includes(x) && !fill.includes(x)).concat(G.slice(MOST)), said: heard };
}

function confirm(m) {
  const { title, unit, from, story: way, lost: gone, questions: q, guesses, left_out: rest, said } = parts(m), list = t => t.map(x => `- ${x}`).join('\n'), out = ['Hi [name],', `This is how I understood "${title}". The picture is attached.`];
  if (way.length) out.push(`How one ${unit} moves; the numbers are the ones on the picture\n${list(way)}`);
  if (gone.length) out.push(`By these numbers, ${gone.map(x => `${x.often} end as "${x.end}"`).join(' and ')}.`);
  if (q.length) out.push(`${q.length > 1 ? 'What' : 'One thing'} I could not tell from ${from}\n${q.map((t, i) => `${i + 1}. ${t}`).join('\n')}`);
  if (guesses.length) out.push(`My own guesses. Correct any that are off\n${list(guesses)}`);
  out.push('If anything else looks wrong, just tell me.', '[your name]');
  out.push('----- For you, not for the message -----');
  if (q.length > MOST) out.push(`${q.length} questions are a lot for one message. Keep the ones that would change the picture.`);
  if (rest.length) out.push(`Left out, because nobody answers a long list\n${list(rest)}`);
  if (said.length) out.push(`Behind the numbers we took as said\n${list(said)}`);
  return out.join('\n\n');
}
module.exports = { confirm, parts, asksHow };
