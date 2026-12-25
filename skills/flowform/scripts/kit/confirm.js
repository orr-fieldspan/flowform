// A draft of the message to the client after the first map: what nobody said and what we guessed, short enough to answer on a phone.
// Below it, for the consultant: what was left out, and the words behind every number.
// What the client reads is in the language of the map, wherever tell() says it; what the consultant reads is in English.
const { tool } = require('./where.js'), { quotes } = require('./read.js'), { an, all, spell, part, kinds, about: roundly } = require('./words.js'), { speak, speaking, tell, spoken, cue, says, often: every_ } = tool('tongue.js');
const { guess, share, mins, volume, fmt } = tool('time.js'), { FLOW, AGENTS, linkKey } = tool('parse.js'), { story, short } = require('./story.js'), { lost, average, dur } = require('./numbers.js');

// a message holds six questions at most, and those that would hardly change the picture only fill it up to four
const MOST = 6, ENOUGH = 4;
const say = v => spell(String(v).replace(/\?$/, ''), '').trim(), about = v => roundly(say(v)), cap = t => t.replace(/^[¿¡]*\p{L}/u, w => w.toUpperCase()), often = v => part(String(v).replace(/\?$/, '')), roughly = v => roundly(part(String(v).replace(/^~\s*|\s*\?$/g, '')));
const named = t => tell('"{}"', t);
// What is heard in English stands here, and in every other language under `says` in its file.
// "nobody knows", "I've never counted": asking again gives nothing, a tally does
const UNCOUNTED = /\b(nobody|no one|never|don'?t|doesn'?t|couldn'?t|not)\b.{0,24}\b(know|knows|count|counts|counted|tell|track|written)\b/i;
// the author asks for it already: what the AI can open, or its instructions
const asksHow = m => speak(m.g, () => m.asks.some(a => says('settings', a.text) || /\b(instructions|prompts?|settings)\b|\bopen\b.*\b(web|mail|files?|data)\b/i.test(a.text) || (/\b(open|looks? at|use|reach|goes? through)\b/i.test(a.text) && m.g.nodes.some(n => AGENTS.includes(n.kind) && (a.key === n.id || a.text.toLowerCase().includes(n.name.toLowerCase()))))), true);
// "in the same call", "straight away": it does not lie there first
const ATONCE = /\b(same (call|visit|moment|morning|afternoon|evening|night|day)|that (morning|afternoon|evening|night)|straight away|on the spot|right away|at once|immediately|there and then|while they (wait|are there)|no wait)\b/i;

const parts = m => speak(m.g, () => draft(m), true), english = f => speak({}, f);
function draft(m) {
  const { g, at, byId, R, asks } = m, [unit, units] = kinds(g, 'case'), v = volume(g.volume, g.unit), key = linkKey, one = speaking() === 'en' ? an(unit) : unit;
  const ask = [], minor = [], guesses = [], heard = [], waits = [], works = [], theirs = [], asked = new Set(asks.map(a => a.key).filter(Boolean));
  const who = n => byId[n.a.by], name = n => `${n.name}${who(n) ? ` (${who(n).name})` : ''}`, flow = l => FLOW.includes(l.type), words = k => (at[k] ? at[k].said : '');
  const from = (...keys) => { const q = [...new Set(keys.flatMap(k => quotes(words(k))))]; return q.length ? `. From: ${q.map(x => `"${x}"`).join(', ')}` : ''; };
  // who had it before this step: through gates, back to the last step or the start
  const before = (n, seen = new Set()) => g.links.filter(l => flow(l) && l.to === n.id && !seen.has(l.from)).flatMap(l => { seen.add(l.from); const p = byId[l.from]; return p.kind === 'gate' ? before(p, seen) : [p]; });
  // what comes in by mail, a form or a message can lie there. Someone who rings or stands at the counter does not wait to be asked how long
  const atonce = n => /^(take|answer|pick up|ring|call|phone|greet|offer|ask|tell|sign|pay|hand|note)\b/i.test(n.name);
  const lies = t => ['mail', 'chat', 'form'].includes(cue('starts', `${t.name} ${t.a.role || ''}`)) || /\b(e-?mails?|mails?|inbox|forms?|web\w*|online|whatsapp|messages?|texts?|sms|letters?|post|voicemails?|fax)\b/i.test(`${t.name} ${t.a.role || ''} ${t.a.channel || ''}`);
  // how many of the volume get to a gate and take one of its ways, and what share of all runs passes a step
  const sum = P => (P.length && P.every(p => p.share != null) ? P.reduce((t, p) => t + p.share, 0) : null), reach = n => sum(R.paths.filter(p => p.items.some(x => x.to === n.id))) ?? .5;
  const counts = ways => { const c = ways.map(l => sum(R.paths.filter(p => p.branches.includes(l)))), some = v && c.every(x => x != null) ? c.map(x => Math.round(x * v.n)) : null; return some && some.every(x => x > 0) ? some : null; };

  // a question of the author's own that already asks this: the right kind of question, and two words in common
  const LESS = ['what', 'does', 'they', 'them', 'this', 'that', 'back', 'come', 'with', 'many', 'ofte', 'stil', 'happ', 'long', 'take', 'usua', 'your', 'befo', 'afte', 'when', 'roug', 'abou'];
  const stems = t => [...new Set((String(t).toLowerCase().match(/\p{L}{4,}/gu) || []).map(w => w.slice(0, 4)))].filter(w => !LESS.includes(w)), mine = asks.map(a => [a.text, stems(a.text)]);
  const hears = ([what, re], q) => says(what, q) ?? re.test(q);
  const covered = (kind, ...t) => { const w = stems(t.join(' ')); return mine.some(([q, s]) => hears(kind, q) && s.filter(x => w.includes(x)).length > 1); };
  // it names two of the answers of a gate and something else about it, or it uses both numbers of a share
  const splits = (n, ways) => covered(SPLIT, n.name, ...ways.flatMap(l => [l.label, byId[l.to].name])) || mine.some(([q, s]) => hears(SPLIT, q) && ways.filter(l => l.label && new RegExp(`\\b${l.label.replace(/[^\w\s]/g, '.')}\\b`, 'i').test(q)).length > 1 && stems([n.name, ...ways.flatMap(l => [l.label, byId[l.to].name])].join(' ')).some(x => s.includes(x)));
  const counted = p => { const [a, b] = (String(p).match(/(\d+)\s*\/\s*(\d+)/) || []).slice(1); return !!a && mine.some(([q]) => [a, b].every(x => new RegExp(`\\b${x}\\b`).test(q))); };
  const SPLIT = ['many', /how (many|often)|what share|out of|\bof (every|ten|those)/i], LIES = ['lies', /how (long|soon).*\b(wait|lie|lies|sits?|before|until|after|get back|reach)/i], TAKES = ['long', /how (long|much)/i];

  if (!v && !asks.some(a => hears(['many', /how many/i], a.text))) ask.push(tell('How many {} do you get in a normal month?', units));
  // what the map itself calls unknown: a wait like that makes the time at the top a time with a plus, so it is asked for first of all
  const dark = (x, k) => /^unknown$/i.test(String(x.a[k] || '').trim()), lying = [], tally = [];
  for (const n of g.nodes.filter(x => x.kind === 'gate')) {
    const ways = g.links.filter(l => l.from === n.id && flow(l)), to = l => named(l.label || byId[l.to].name);
    // what is sent back is an answer too, and one answer without a share is what the others leave over
    const every = [...ways, ...g.links.filter(l => l.from === n.id && l.type === 'rework')], keys = [n.id, ...every.map(key)], blank = every.filter(l => share(l.a.p ?? l.a.rework) == null);
    const first = R.paths.length && R.paths.every(p => p.branches[0] && p.branches[0].from === n.id);
    if (blank.length && (blank.length > 1 || blank[0].a.p || every.length < 2) && !keys.some(k => asked.has(k)) && !splits(n, every)) {
      const list = every.map(to).join(', ');
      if (keys.some(k => hears(['uncounted', UNCOUNTED], words(k)))) tally.push([n.name, every.map(l => tell('how many {}', to(l))).join(', ')]);
      else ask.push(`${n.name} ${tell('Out of {}, how many go each way: {}?', first && v ? `${spoken(String(v.n))} ${units} ${every_(v.per)}` : tell('10 {} that get this far', units), list)}`);
    }
    const sure = ways.filter(l => share(l.a.p) != null && !guess(l.a.p));
    if (sure.length) heard.push(() => `${n.name} ${sure.map(l => `${to(l)} ${often(l.a.p)}`).join(', ')}${from(...ways.map(key))}`);
    const open = ways.filter(l => guess(l.a.p) && !counted(l.a.p));
    if (open.length) {
      const c = open.every(l => /\d\s*\/\s*\d/.test(l.a.p)) ? null : counts(ways), here = c && c.reduce((t, x) => t + x, 0), few = here && here < .98 * v.n;
      guesses.push([1e6 * (reach(n) || .5), `${n.name} ${open.map(l => `${to(l)} ${roughly(l.a.p)}${c ? ` (${c[ways.indexOf(l)]})` : ''}`).join(', ')}${c ? tell(few ? ', out of {} that get this far' : ', out of {}', `${spoken(String(here))} ${here === 1 ? unit : units} ${every_(v.per)}`) : ''}`]);
    }
  }
  if (tally.length) ask.push(tally.length > 1 ? `${tell('Nobody counts these yet. Could someone keep a tally for two weeks?')} ${tally.map(([q, l]) => `${q} ${cap(l)}`).join('. ')}.` : `${tally[0][0]} ${tell('Nobody counts this yet. Could someone keep a tally for two weeks: {}?', tally[0][1])}`);
  for (const n of g.nodes) {
    if (n.kind === 'gate') continue;
    const into = g.links.filter(l => l.to === n.id && flow(l)), near = g.links.filter(l => flow(l) && (l.to === n.id || l.from === n.id)), sure = [], open = [];
    if (n.a.wait && !dark(n, 'wait')) guess(n.a.wait) ? open.push(tell('it lies there {} first', about(n.a.wait))) : sure.push(() => `waits ${say(n.a.wait)} first`);
    if (n.a.ct && !dark(n, 'ct')) guess(n.a.ct) ? open.push(tell('{} of work', about(n.a.ct))) : sure.push(() => `${say(n.a.ct)} of work`);
    if (sure.length) heard.push(() => `${name(n)}: ${sure.map(f => f()).join(', ')}${from(n.id)}`);
    else if (from(n.id) && n.kind !== 'step') heard.push(() => `${n.name}${from(n.id)}`);
    // the guesses that move the totals most come first
    if (open.length) guesses.push([(guess(n.a.wait) ? mins(n.a.wait) : 0) + (guess(n.a.ct) ? 60 * mins(n.a.ct) : 0) * reach(n), `${name(n)}: ${open.join(', ')}`]);
    if (n.kind !== 'step' || n.a.drill || !into.length || asked.has(n.id)) continue;
    const p = who(n), unknown = dark(n, 'wait') || into.some(l => dark(l, 'wait')), noWait = !n.a.wait && !into.some(l => l.a.wait) && !hears(['atonce', ATONCE], `${words(n.id)} ${n.a.role || ''}`), noWork = (!n.a.ct || dark(n, 'ct')) && !near.some(l => l.a.ct && !dark(l, 'ct'));
    const nearby = [name(n), ...before(n).map(name)];
    if (unknown && !covered(LIES, ...nearby)) (p && p.kind === 'external' ? theirs : lying).push(name(n));
    if (p && p.kind === 'external') { if (noWait && noWork && !covered(LIES, ...nearby)) theirs.push(name(n)); }
    else if (!p || ['person', 'role'].includes(p.kind)) {
      if (noWork && !covered(TAKES, name(n))) works.push(name(n));
      // it changes hands inside the business, or it has just come in: that is where things lie. What an outsider sends back has its time on their step
      if (noWait && !atonce(n) && !covered(LIES, ...nearby) && before(n).length && before(n).every(b => (b.kind === 'trigger' ? lies(b) : b.a.by !== n.a.by && !(who(b) && ['external', 'system', 'agent'].includes(who(b).kind))))) waits.push(name(n));
    }
  }
  // the first thing anybody asks about an AI on a map: what can it open, what does it go through, where is that written down?
  const does = n => [n, ...g.nodes.filter(s => s.kind === 'step' && s.a.by === n.id)].map(x => m.facts[x.id]), ai = g.state === 'proposed' || asksHow(m) ? [] : g.nodes.filter(n => AGENTS.includes(n.kind));
  const blind = ai.filter(n => { const u = m.facts[n.id].uses; return !u || u.said === 'unknown'; }), mute = ai.filter(n => !does(n).some(f => f.way || f.links || f.drill));
  // they know their AI by the name of the program, such as ChatGPT, and never heard ours for its jobs. Where one program has
  // several jobs here, the steps say which of them is meant
  const runs = n => (m.facts[n.id].runtime || {}).name, jobs = r => g.nodes.filter(n => AGENTS.includes(n.kind) && runs(n) === r).length, steps = (r, l) => g.nodes.filter(s => s.kind === 'step' && l.some(n => runs(n) === r && s.a.by === n.id)).map(s => named(s.name));
  const them = l => [...new Set(l.map(n => runs(n) || named(n.name)))].map(r => (jobs(r) > 1 && steps(r, l).length ? tell('{} (for {})', r, all(steps(r, l))) : r)), called = l => all(them(l)), some = l => them(l).length > 1;
  if (blind.length) ask.push([tell(some(blind) ? 'What can {} open by themselves, such as the web, your mail or your files?' : 'What can {} open by itself, such as the web, your mail or your files?', called(blind)), mute.length && (mute.length === blind.length ? tell('And may I see the instructions?') : tell('And may I see the instructions of {}?', called(mute)))].filter(Boolean).join(' '));
  else if (mute.length) ask.push(`${tell(some(mute) ? 'What do {} look at before they are done?' : 'What does {} look at before it is done?', called(mute))} ${tell('May I see the instructions?')}`);
  // about one step, or about several in one question. A question about the unit has it as its last value
  const these = (to, l, single, more, ...what) => l.length && to.push(l.length > 1 ? tell(more, l.join('; '), ...what) : `${l[0].replace(/^(.*?)( \([^()]*\))?$/, (m, a, b = '') => named(a) + b)}: ${tell(single, ...what)}`);
  for (const l of g.links) if (l.type === 'rework' && dark(l, 'wait') && !asked.has(key(l))) theirs.push(name(byId[l.to]));
  these(ask, [...new Set(theirs)], 'how long does it usually take until this comes back?', 'How long does it usually take until each of these comes back: {}?');
  for (const [to, l] of [[ask, lying], [minor, waits]]) these(to, l, 'how long does {} usually lie there before this starts?', 'How long does {2} usually lie there before each of these starts: {1}?', one);
  these(minor, works, 'how much hands-on work is this for a normal {}?', 'How much hands-on work is each of these for a normal {2}: {1}?', unit);
  for (const l of g.links) {
    const ends = [byId[l.from].name, byId[l.to].name];
    const again = l.type === 'rework' && (l.a.p ?? l.a.rework);
    if (again) guess(again) ? guesses.push([5e5, tell('From {} to {}: {} go back', ...ends, roughly(again))]) : heard.push(() => `${often(again)} go back from ${ends.join(' to ')}${from(key(l))}`);
    else if (l.a.wait && !dark(l, 'wait')) guess(l.a.wait) ? guesses.push([mins(l.a.wait), tell('From {} to {}: it lies there {}', ...ends, about(l.a.wait))]) : heard.push(() => `From ${ends.join(' to ')}: waits ${say(l.a.wait)}${from(key(l))}`);
  }
  const own = asks.map(a => cap(a.text)), G = guesses.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const first = [...own, ...ask.slice(0, Math.max(0, MOST - own.length))], fill = minor.slice(0, Math.max(0, ENOUGH - first.length)), start = g.nodes.find(n => n.kind === 'trigger'), end = R.main && R.main.end;
  return { title: g.title, unit, way: start && end ? [start.name, end.name] : null, lost: lost(m), from: (!g.source || hears(['call', /\b(call|calls|talk|talked|meeting|interview|visit|conversation|chat)\b/i], g.source)) && !/\bno call\b/i.test(g.source || '') ? 'our call' : 'what you sent me', story: g.nodes.some(n => n.kind === 'step') ? english(() => short(story(m))) : [], questions: [...first, ...fill], guesses: G.slice(0, MOST), left_out: [...ask, ...minor].filter(x => !first.includes(x) && !fill.includes(x)).concat(G.slice(MOST)), said: english(() => heard.map(f => f())) };
}

const list = l => l.map(t => `- ${t}`).join('\n'), numbered = l => l.map((t, i) => `${i + 1}. ${t}`).join('\n');
const ASK = { 'our call': ['What I could not tell from our call', 'One thing I could not tell from our call'], 'what you sent me': ['What I could not tell from what you sent me', 'One thing I could not tell from what you sent me'] };
const confirm = m => speak(m.g, () => message(m), true);
function message(m) {
  const { title, unit, from, way: ends, story: way, lost: gone, questions: q, guesses, left_out: rest, said } = parts(m), out = [tell('Hi [name],'), tell('This is how I understood "{}". The picture is attached.', title)];
  if (way.length) out.push(`[Two or three sentences of your own: how one ${unit} moves${ends ? `, from "${ends[0]}" to "${ends[1]}"` : ''}. The list below the line has the facts, and is too long to send]`);
  // the three biggest; the picture has the others
  const top = [...gone].sort((a, b) => b.share - a.share).slice(0, 3), brief = x => (x.per === top[0].per ? x.count : x.often);
  if (top.length) out.push(tell('By these numbers, {}.', all(top.map((x, i) => (i ? tell('{} as "{}"', brief(x), x.end) : tell('{} end as "{}"', x.often, x.end))))));
  if (q.length) out.push(`${tell(ASK[from][q.length > 1 ? 0 : 1])}\n${numbered(q)}`);
  if (guesses.length) out.push(`${tell('My own guesses. Correct any that are off')}\n${list(guesses)}`);
  out.push(tell('If anything else looks wrong, just tell me.'), tell('[your name]'));
  out.push('----- For you, not for the message -----');
  if (way.length) out.push(`How one ${unit} moves; the numbers are the ones on the picture\n${list(way)}`);
  if (q.length > MOST) out.push(`${q.length} questions are a lot for one message. Keep the ones that would change the picture.`);
  if (rest.length) out.push(`Left out, because nobody answers a long list\n${list(rest)}`);
  if (said.length) out.push(`Behind the numbers we took as said\n${list(said)}`);
  return out.join('\n\n');
}

// What the client's corrections do to the numbers they have seen already: the times at the top of the picture, and what gets lost
function news(was, m) {
  const a = was.R.main || {}, b = m.R.main || {}, at = (x, n) => ((x.marks || []).find(k => k.name === n) || {}).at, times = [...(b.marks || []).map(k => [k.name, at(a, k.name), k.at]), [b.end && b.end.name, a.total, b.total]].filter(t => t[0] && t[1] && t[2]);
  const gone = x => Object.fromEntries(lost(x).map(e => [e.end, e.often])), [p, q] = [gone(was), gone(m)];
  return { times: times.map(([until, before, now]) => ({ until, before: fmt(before), now: fmt(now) })), lost: [...new Set([...Object.keys(p), ...Object.keys(q)])].filter(e => p[e] !== q[e]).map(e => ({ end: e, before: p[e] || 'none', now: q[e] || 'none' })) };
}

// The reply to a client who corrected the map. was: the map they got, m: the corrected one, diff: what is different, in words
function reply(was, m, diff) {
  const now = news(was, m), [top] = now.times, a = average(m), avg = top && (a.marks.find(k => k.name === top.until) || a.ends.find(e => e.name === top.until)), mean = avg && avg.total && avg.total[0] === avg.total[1] && dur(avg.total[0]);
  return speak(m.g, () => answer(was, m, diff, now, mean), true);
}
function answer(was, m, diff, { times: [top], lost: gone }, mean) {
  const old = parts(was), { questions: q, left_out: rest } = parts(m), known = [...old.questions, ...old.left_out], fresh = q.filter(x => !known.includes(x)), open = q.filter(x => old.questions.includes(x));
  const long = t => spell(`~${t.replace(/^(\d+d) \d+h$/, '$1')}`), hints = '[What is different on the picture because of them, in two or three sentences of your own, from the list below the line]', rows = [...diff.changed, ...diff.new.map(x => `New: ${x}`), ...diff.gone.map(x => `Gone: ${x}`), ...gone.map(x => `"${x.end}": ${x.now}, it was ${x.before}`)], out = [tell('Hi [name],'), `${tell('Thank you.')} ${hints}`];
  if (top) out.push(top.before === top.now ? tell('The time stays as it was: {} from the start until "{}".', long(top.now), top.until) : tell('From the start until "{}" it usually takes {} now. On the last picture it was {}.', top.until, long(top.now), long(top.before)));
  out.push('[What they asked you: an answer to each. Where nobody has settled it, such as a price, say what it depends on, or that you will find out]', '[What this does to the proposal, if it does anything]');
  if (fresh.length) out.push(`${tell(fresh.length > 1 ? 'What I still do not know' : 'One thing I still do not know')}\n${numbered(fresh)}`);
  out.push(tell('[your name]'), '----- For you, not for the message -----', rows.length ? `Different from the map they got\n${list(rows)}` : 'Nothing is different from the map they got. Did their answers go into this file?');
  if (top) out.push(`The time is the usual way, as at the top of the picture.${mean && mean !== top.now ? ` On average over all ways, the slow ones too, it is ${mean}; that is the other number that "numbers" shows. Tell them one kind only.` : ''}`);
  if (open.length) out.push(`Asked before, and still open on the map. Did they answer it? Then take the question out. If not, ask again only for what would change the picture\n${list(open)}`);
  out.push('Carry each correction over into the proposal as well: look proposed.flow ends with everything that is different from today\'s map. Then make the page again.');
  return out.join('\n\n');
}
module.exports = { confirm, reply, news, parts, asksHow };
