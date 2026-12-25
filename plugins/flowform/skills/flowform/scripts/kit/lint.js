// The house rules of a map for a client: every number has words behind it, it reads at a glance, and a proposal stays honest.
// The tools' own check (flowform check) finds what is wrong with the map itself; `findings` puts the two together.
// Returns [{ level: 'fix' | 'look' | 'note', line, text, fix }]: fix = the picture says something false; look = judge it; note = good to know.
const fs = require('fs'), path = require('path');
const { tool } = require('./where.js'), { read, isLink } = require('./read.js'), { gaps } = require('./story.js'), { asksHow } = require('./confirm.js');
const { guess, share, volume, many, mins, fmt, run } = tool('time.js'), { mend } = tool('check.js'), { an, count } = require('./words.js'), { reach, lost, average } = require('./numbers.js'), { rates } = require('./call.js');
const { diff } = tool('diff.js'), { risks } = tool('page.js'), { linkKey, AGENTS, VERBS } = tool('parse.js');

const PEOPLE = ['person', 'role', 'external'];
// words that admit a guess, in a comment behind a number that is not marked as one
const ADMITS = /\b(guess|guessed|guessing|assum\w*|estimat\w*|made up|not said|nobody said|no idea|placeholder)\b/i;
const MOST = { things: 18, ways: 6, name: 30, role: 70, arrow: 34 };
// a key that stands behind the #, where nothing reads it
const BEHIND = /(?:^|[\s;,.])(role|by|channel|mark|status|people|batch|times|max|ct|wait|p|limits|goal|tools|how|instructions|review|drill)\s*:\s+(?=\S)/, SPOKEN = /^(ct|wait|p|people|batch|times|max)$/;
// the same in a comment that has a line to itself: a key with its text in quotation marks, or a time
const ALONE = /(?:^|\s{2,}|[;,.]\s+)(role|by|channel|mark|limits|goal|tools|how|instructions|review|ct|wait|times|batch|people)\s*:\s+(?:"_+"|~?\d+(?:\.\d+)?(?:mo|[mhdws])\??(?=\s|$))/;
// what they have tried and what came of it, and the things that such an attempt is made of
const TRIED = /\b(switched|turned) (it |that |them )?off\b|\b(gave (it |that )?|given (it |that )?)up\b|\bgot no (reply|answer)|\b(tried|ran|sent|rang|had|used)\b.{0,90}\b(nobody|no one|not one|none|never|without|no (reply|answer|effect))\b|\b(did(n't| not)|never) (work|help)(ed)?\b/i;
const MEANS = { mail: /\b(e-?mails?|mails?|newsletters?)\b/i, 'text message': /\b(texts?|sms|whatsapp|text messages?)\b/i, reminder: /\bremind(s|er|ers|ing)?\b/i, call: /\b(calls?|ring(s|ing)?|rang|phones?)\b/i, letter: /\bletters?\b/i, app: /\bapps?\b/i, chatbot: /\b(chat ?bots?|bots?)\b/i, form: /\bforms?\b/i, list: /\b(lists?|sheets?|spreadsheets?|excel)\b/i, calendar: /\bcalendars?\b/i, survey: /\bsurveys?\b/i, discount: /\bdiscounts?\b/i, fee: /\bfees?\b/i };
const DIFFERENT = /\b(this time|differen(t|ce|tly)|unlike|other than (last|the)|last time|not (another|a second|the same))\b/i;
// a list or a program that nobody goes by any more, in the author's own words
const UNUSED = /\b(out of date|outdated|not (used|looked at|opened|kept|up to date)|(nobody|no one) (uses|opens|looks|reads|keeps|goes)|never (used|opened|looked at|updated)|no longer (used|kept|updated)|stopped using|given up|hardly (used|looked at|opened))\b/i;

// "Check fit, write reply" and "Fit check and reply" are two jobs; "Check names and dates" and "Price and stock checker" are one
const JOB = /^(check|compar|classif|decid|draft|(re)?writ|answer|repl|sort|send|translat|scor|rank|summar|extract|publish|review|edit|approv|forward|transcri|schedul|research|pay|pick|choos|propos|verif)/i, THING = /^(quote|price|book|post|fix|rate|test|label|file|plan|estimate|order|call|mark|flag)$/i;
const jobs = (name, step) => name.split(/,\s*(?:and\s+|then\s+)?|\s+(?:and|&|\+|then)\s+(?:then\s+)?/i).map(p => p.trim().split(/\s+/)).filter(w => (step ? JOB.test(w[0]) || (THING.test(w[0]) && /^(it|them|the|each|every|an?)$/i.test(w[1])) : JOB.test(w[w.length - 1]))).length;

// The first key in the comment of a line that the line itself does not have, with the line as it was meant: { key, says, fix }
function behind(row, a) {
  const said = row.said.replace(/["“][^"”]*["”]/g, m => '_'.repeat(m.length)), keys = [...said.matchAll(new RegExp(BEHIND, 'g'))].filter(m => !a[m[1]]).map(m => ({ key: m[1], from: m.index + m[0].search(/\w/), start: m.index + m[0].length })); if (!keys.length) return null;
  const [{ key, from, start }, next] = keys, gap = said.slice(start).search(/\s{2,}/), quoted = row.said.slice(start).match(/^["“]([^"”]*)["”]/), to = quoted ? start + quoted[0].length : Math.min(next ? next.from : said.length, gap < 0 ? said.length : start + gap);
  const v = (quoted ? quoted[1] : row.said.slice(start, to)).replace(/"/g, "'").replace(/[\s;,]+$/, '');
  // "was wait: 3d" and "not ct: 2h" tell of another number, and "p: the rest" is a remark
  if (!v || (SPOKEN.test(key) && !/^(~?\d\S*|until .+|unknown)$/.test(v)) || /\b(was|were|today|before|instead of|not?|now)\W*$/i.test(said.slice(0, from))) return null;
  const says = `${key}: ${SPOKEN.test(key) ? v : `"${v}"`}`, rest = row.raw.trim().slice(row.code.length).replace(row.said.slice(from, to), () => ' ').replace(/^\s*#\s*/, '').replace(/^[\s;,.]+|[\s;,]+$/g, '').replace(/[;,]?\s{2,}/g, '  ');
  return { key, says, fix: { line: row.no, old: row.raw.trim(), new: `${row.code}  ${says}${rest ? `   # ${rest}` : ''}` } };
}

// "back check papers": the verb stands between the two
function first(m) {
  const ids = new Set(m.text.split('\n').map(l => (l.match(/^\s*[a-z]+\s+(\w+)\s+"/) || [])[1]).filter(Boolean));
  return m.text.split('\n').flatMap((raw, i) => { const x = raw.trim().match(/^(\w+)\s+(\w+)\s+(?:to\s+|->\s*)?(\w+)\b(.*)$/), to = x && VERBS[x[1]] && !ids.has(x[1]) && ids.has(x[2]) && ids.has(x[3]) && `${x[2]} ${x[1]} ${x[3]}${x[4]}`; return to ? [{ level: 'fix', line: i + 1, text: `the verb stands between the two: ${to}`, fix: { line: i + 1, old: raw.trim(), new: to } }] : []; });
}

// how many end there, in the words behind an end: "nine or ten a month"
const counted = (m, id) => rates([(m.at[id] || {}).said || '', ...m.notes.filter(x => x.key === id).map(x => x.text)].join(' . '))[0];
// what a share of all of them comes to, in a week or whatever they count by: "about 14 tenders a week"
const pace = (g, part, per) => { const all = volume(g.volume, g.unit), one = volume(`1 ${g.unit} a ${per}`, g.unit); return all && one && one.month ? `about ${count(Math.round(all.month * part / one.month), g.unit)} a ${per}` : ''; };

function lint(file) {
  const m = read(file, { tolerant: true }), { g, at, byId, R } = m, out = [], proposed = g.state === 'proposed';
  if (Object.values(m.maps).concat(m).some(x => x.errors.length)) return { m, base: null, out: first(m) }; // half a map says nothing
  const say = (level, key, text) => out.push({ level, line: at[key] && at[key].no, text });
  const nm = id => (byId[id] ? byId[id].name : id), keyOf = linkKey;
  const isPlace = n => PEOPLE.includes(n.kind) || ['agent', 'system', 'model', 'supervisor'].includes(n.kind), steps = g.nodes.filter(n => n.kind === 'step');
  const from = proposed && g.baseline && path.join(path.dirname(file), g.baseline), base = from && fs.existsSync(from) ? read(from) : null;

  // ---- the first lines ----
  if (!g.state) say('fix', 'title:', 'state: is missing; write state: as-is for how it works today, or state: proposed');
  if (!g.unit) say('look', 'title:', 'no unit: line. Say what one run of the process is about, such as unit: request, unit: order, unit: patient');
  if (!g.source) say('look', 'title:', 'no source: line. Say where the facts come from, such as source: call with the owner, 3 Dec 2026');
  if (!g.volume) say('note', 'title:', 'no volume: line. "~40 requests a month" lets numbers work out hours a month');
  // "40 pedidos a week" in a Spanish map: counted all the same, and half in English on the picture. "per week" is Dutch too
  const theirs = (tool('tongue.js').tongue(g.language) || {}).rates, rhythm = k => (theirs ? theirs[k].split('|')[0] : `a ${k}`), foreign = theirs && String(g.volume).match(/\b(?:(?:a|an|per|each|every) (day|week|month|quarter|year)|(daily|weekly|monthly|quarterly|yearly))\b/i);
  const beat = foreign && (foreign[1] || foreign[2].replace(/ly$/, '').replace('dai', 'day')).toLowerCase();
  if (beat && !new RegExp(`^(?:${theirs[beat]})$`, 'i').test(foreign[0])) {
    const turned = g.volume.replace(foreign[0], () => rhythm(beat)), size = (g.volume.match(/~?\d[\d.,]*/) || ['~40'])[0];
    say('look', 'volume:', `"${foreign[0]}" stands in English on a picture in another language: write "${rhythm(beat)}", as in volume: ${!g.unit || volume(turned, g.unit) ? turned : `${size} ${many(g.unit)} ${rhythm(beat)}`}`);
  }
  else if (g.volume && g.unit && /\d/.test(g.volume) && !volume(g.volume, g.unit)) say('look', 'volume:', `volume: does not say how many ${many(g.unit)} there are in a day, a week or a month, so nothing can be worked out for a month. ${new RegExp(`\\d.*\\b(${many(g.unit)}|${g.unit})\\b`, 'i').test(g.volume) ? `The number has to stand right before "${many(g.unit)}", and "${rhythm('month')}" right behind it; what else you know goes behind a #` : 'Use the word of the unit: line'}: volume: ~40 ${many(g.unit)} ${rhythm('month')}`);

  // ---- who stands on the picture ----
  const touched = new Set(g.links.flatMap(l => [l.from, l.to])), performs = new Set(g.nodes.map(n => n.a.by).concat(g.links.map(l => l.a.via)).filter(Boolean));
  const told = new Set(Object.values(m.facts).flatMap(f => [f.runtime && f.runtime.id, f.model && f.model.id]));
  for (const n of g.nodes) {
    if (!touched.has(n.id) && !performs.has(n.id) && !told.has(n.id) && !['step', 'gate', 'end', 'trigger'].includes(n.kind)) say('fix', n.id, `"${n.name}" does nothing here, so it would float alone in the picture. ${
      !PEOPLE.includes(n.kind) ? 'Give it a step, link it, or delete the line'
        : base && base.byId[n.id] ? 'Does this person still sign something off, or take the cases that a machine cannot do? Then give them that step. If not, delete the line, and say when you hand over what they now have time for'
          : `If they only send the request or get the result, delete the line and name them in the trigger's or the end's role:. If the work waits for them, give them a step, or write by: ${n.id} on the gate they decide`}`);
    else if (performs.has(n.id) && touched.has(n.id) && isPlace(n) && g.links.some(l => (l.from === n.id || l.to === n.id) && !['reads', 'writes', 'calls', 'runs'].includes(l.type) && !(isPlace(byId[l.from]) && isPlace(byId[l.to])))) say('note', n.id, `"${n.name}" performs steps and also stands on the map by itself. If that is not on purpose, link the step instead`);
  }

  // ---- a role: or a time that stands behind the #, where nothing reads it ----
  for (const x of [...g.nodes.map(n => [n.id, n.a]), ...g.links.map(l => [keyOf(l), l.a])]) {
    const f = at[x[0]] && behind(at[x[0]], x[1]); if (!f) continue;
    say('fix', x[0], `${f.key}: stands behind the # here, so it is a comment and not on the map. Write it in front of the #, or let look --fix do it: ${f.says.length > 80 ? `${f.says.slice(0, f.says.lastIndexOf(' ', 80))} ..."` : f.says}`); out[out.length - 1].fix = f.fix;
  }

  // "# note: Tom looks them over  role: "throws the silly ones out"": which line it was meant for, nobody can tell but the author
  for (const x of [...m.notes, ...m.asks]) {
    const k = x.text.replace(/["“][^"”]*["”]/g, q => `"${'_'.repeat(q.length - 2)}"`).match(ALONE); if (!k) continue;
    out.push({ level: 'look', line: x.no, text: `${k[1]}: stands in a comment here, so no picture shows it. Write it on the line of the step or the person it speaks of, in front of the #` });
  }

  // ---- does it show how the work moves, or only who is connected with whom? ----
  if (!steps.length && g.links.length) say('fix', 'title:', `there is no step on this map, so it shows who is connected with whom, and not how one ${g.unit || 'run'} moves. Follow one ${g.unit || 'of them'} from start to end, and write what happens to it: step check "Check the order" by: office`);
  // the work goes to somebody and comes out again, and the map does not say what they did to it
  else for (const n of g.nodes.filter(isPlace)) {
    const into = g.links.find(l => l.to === n.id && ['hand', 'event'].includes(l.type)), next = into && g.links.find(l => l.from === n.id && l.type === 'hand');
    if (next) say('look', keyOf(into), `the work goes to "${n.name}" here, and the map does not say what they do with it. Write that as a step: step ${n.id}_does "Check the order" by: ${n.id}`);
  }
  const silent = gaps(m);
  if (silent.length) say('look', silent[0].link, `the map does not say what the work has become when it leaves ${silent.map(x => `"${x.from}"`).join(', ')}. Write on the arrow what the next one gets in hand: -> "signed form"`);

  // ---- names and size ----
  const made = l => [['step', 'step'], ['gate', 'gate'], ['end', 'end'], ['trigger', 'start']].map(([k, w]) => [l.filter(n => n.kind === k).length, w]).concat([[l.filter(n => !['step', 'gate', 'end', 'trigger'].includes(n.kind)).length, 'tool or person standing on it']]).filter(x => x[0]).map(([n, w]) => `${n} ${n === 1 ? w : w.startsWith('tool') ? 'tools and people standing on it' : w + 's'}`).join(', ');
  const drawn = g.nodes.filter(n => !((performs.has(n.id) || told.has(n.id)) && !touched.has(n.id)));
  // a long process, twelve to fourteen steps on two full rows, may hold a few more
  const things = Math.max(MOST.things, Math.min(14, steps.length) + 8);
  if (drawn.length > things) say('look', 'title:', `${drawn.length} things on one picture is a lot to take in (${made(drawn)}); up to ${things} read well${things > MOST.things ? ` with ${steps.length} steps` : ''}. Leave out tools that do not matter to the story, join steps that one person does in one go and ends that mean the same, or move the detail of a step into its own map with drill: ./detail.flow. Is each of them needed? Then a few more are fine: never leave out what hurts to make it fit`);
  if (R.paths.length > MOST.ways) say('look', 'title:', `${R.paths.length} ways through this map (every mix of answers is one), and each gets its own row of times. ${drawn.filter(n => n.kind === 'gate').length > 3 ? 'Keep the two or three gates that change the story; a fourth only where work gets lost that nothing else shows' : 'Join answers that lead to the same place and ends that mean the same'}. A small difference fits inside a step: if one in three needs 5 minutes more, that is 2 minutes on average`);
  for (const n of drawn) {
    if (n.name.length > MOST.name) say('look', n.id, `"${n.name}" is long for a picture; aim for 2 to 4 words and put the rest in role:`);
    if (n.kind === 'gate' && !/\?$/.test(n.name)) say('look', n.id, `name the gate as a question whose answers are the words on its arrows: "${n.name}?"`);
    if ((n.a.role || '').length > MOST.role) say('look', n.id, `role: on "${n.name}" is ${n.a.role.length} letters; keep it under 60 so that it stays readable`);
  }
  for (const l of g.links) if (l.label.length > MOST.arrow) say('look', keyOf(l), `"${l.label}" is long for an arrow; aim for 1 to 4 words`);
  const placed = drawn.filter(n => n.a.at);
  if (placed.length) say('look', placed[0].id, `${placed.length === drawn.length ? 'everything has' : `${placed.length} of ${drawn.length} things have`} a fixed place (at:), and one is enough to switch off the arranging for the whole map. Delete every at: and look at the picture again; it is nearly always better`);

  // ---- what the client will ask about first ----
  // the big time at the top counts to the first good ending on the map: "nothing free that day" after ten minutes is not what they work for
  const to = id => { const all = R.paths.filter(p => p.end && p.end.id === id); return { id, share: all.reduce((t, p) => t + p.share, 0), steps: Math.max(...all.map(p => p.steps.length)) }; }, goal = R.main && R.main.end && R.paths.every(p => p.share != null) && to(R.main.end.id);
  const real = goal && g.nodes.filter(n => n.kind === 'end' && (n.a.status || 'done') === 'done' && R.paths.some(p => p.end && p.end.id === n.id)).map(n => to(n.id)).filter(e => e.steps > goal.steps && e.share > goal.share).sort((a, b) => b.share - a.share)[0], of = e => `${Math.round(100 * e.share)}%`;
  if (real) say('look', goal.id, `the big time at the top of the picture counts to "${nm(goal.id)}", because that ending comes first on the map. Only ${of(goal)} end there, and ${of(real)} go further, to "${nm(real.id)}". Is that the one they work for? Then put its line in front of the other endings`);
  for (const n of drawn) if (n.kind === 'end' && n.a.status === 'dropped' && !n.a.role) say('look', n.id, `"${n.name}" does not say why work gets lost there. Put the reason in role:, in their words, such as role: nothing shows which ones are still open`);
  for (const n of steps) { const p = byId[n.a.by], t = p && p.kind === 'system' && !guess(n.a.ct) && mins(n.a.ct); if (t >= 10) say('look', n.id, `"${p.name}" works on "${n.name}" by itself, so for the business that is waiting and nobody's work: wait: ${n.a.ct}. ct: is right only if somebody has to stand there`); }
  // a limit that stands only in the instructions is a request; one that stands in what it can open is a lock
  for (const n of g.nodes) {
    const own = /\b(never|not|nothing|no)\b[^,;.]*\bsend|\bsends? (nothing|no)\b|\bdrafts? only\b/i.test(n.a.limits || ''), can = own && ((m.facts[n.id] || {}).uses || { all: [] }).all.find(t => /\b(e-?mail|mail|mailbox|gmail|outlook|inbox|whatsapp|sms|telegram|slack|teams)\b/i.test(t.name) && !/\b(drafts?|read|only|never|no|not|cannot|can't)\b/i.test(t.note || ''));
    if (can) say('look', n.id, `"${n.name}" must not send, and it can use "${can.name}". If it is able to send there, only its instructions hold it back. Write what it is really allowed to do, such as tools: "${can.name} (drafts only)", and ask when nobody knows`);
  }
  // the picture of a change shows a login in red, as a risk, and an account of its own is none
  for (const x of [...g.nodes, ...g.links]) {
    const w = x.a.as && byId[x.a.as]; if (!w || PEOPLE.includes(w.kind)) continue;
    say('look', x.id || keyOf(x), `as: names the person whose login ${x.id ? `"${x.name}"` : 'this'} uses, and "${w.name}" is nobody. Does it have an account of its own? Then leave as: out, and say in tools: what it can open there. Does it use somebody's? Then write as: with that person`);
  }
  // what a lead does itself it does not run: it would stand there twice, at the head of its team and on the step
  for (const l of g.links.filter(x => x.type === 'runs' && byId[x.to].kind === 'step' && byId[x.to].a.by === x.from)) say('look', keyOf(l), `"${nm(l.to)}" is a step of "${nm(l.from)}" itself, and runs is for the steps of its helpers. Leave out ${l.from} runs ${l.to}, or it stands on the picture twice there`);
  // two arrows out of a step: both happen. A run is counted once, at the end that it reaches last
  const on = id => g.links.filter(l => l.from === id && l.type === 'hand').map(l => l.to), ends = (id, seen = new Set()) => { if (!seen.has(id)) { seen.add(id); on(id).forEach(i => ends(i, seen)); } return new Set([...seen].filter(i => byId[i].kind === 'end')); };
  for (const n of steps) {
    const to = [...new Set(on(n.id))].map(id => ({ id, ends: ends(id) })), all = new Set(to.flatMap(t => [...t.ends])), miss = to.length > 1 && [...all].filter(e => to.some(t => t.ends.size && !t.ends.has(e)));
    if (miss && miss.length) say('fix', n.id, `after "${n.name}" ${to.map(t => `"${nm(t.id)}"`).join(' and ')} both happen, and they lead to different ends (${[...all].map(e => `"${nm(e)}"`).join(', ')}). The picture counts each ${g.unit || 'run'} once, at the end it reaches last, so the shares at these ends are wrong. Let both ways end at the same place, or do one after the other`);
  }
  // sent back out of a gate, a run meets the same question again, and some of those leave it by the other answers then
  for (const n of g.nodes.filter(x => x.kind === 'gate')) {
    const back = g.links.filter(l => l.from === n.id && l.type === 'rework'), ways = g.links.filter(l => l.from === n.id && l.type === 'hand'), sum = f => R.paths.filter(f).reduce((t, p) => t + p.share, 0);
    if (back.length !== 1 || ways.length < 2 || !R.paths.every(p => p.share != null) || ![...back, ...ways].every(l => share(l.a.p ?? l.a.rework) > 0)) continue;
    const met = sum(p => p.branches.some(l => l.from === n.id)), real = ways.map(l => sum(p => p.branches.includes(l)) / met), good = ways.reduce((a, l, i) => (R.main && R.main.branches.includes(l) ? i : a), 0), off = ways.map((l, i) => i).filter(i => i !== good && real[i] - share(ways[i].a.p) > .02 && real[i] > 1.1 * share(ways[i].a.p));
    if (!off.length) continue;
    const came = g.links.filter(l => l.to === n.id && l.type === 'hand' && byId[l.from].kind === 'step'), p = back[0].a.p ?? back[0].a.rework, of = ways.concat(back).map(l => String(l.a.p ?? l.a.rework).match(/^~?(\d+)\s*\/\s*(\d+)\??$/)), one = of.every(x => x && x[2] === of[0][2]) && +of[0][2];
    const left = one ? `${one - off.concat(ways.map((l, i) => i).filter(i => i !== good && !off.includes(i))).reduce((t, i) => t + +of[i][1], 0)}/${one}` : `${+(100 * (1 - ways.reduce((t, l, i) => t + (i === good ? 0 : share(l.a.p)), 0))).toFixed(1)}%`, l = ways[off[0]];
    say('look', keyOf(l), `"${l.label || nm(l.to)}" is ${l.a.p} here and ${Math.round(100 * real[off[0]])}% on the picture, because the ${p} that are sent back meet "${n.name}" again, and some of them leave it this way then. Were these counted over all ${many(g.unit || 'run')}, once each was over? ${came.length === 1
      ? `Then let the way back start one step earlier, and give the answers what comes out in the end: ${came[0].from} back ${back[0].to} "${back[0].label || 'changes'}" p: ${p}, and out of the gate "${ways[good].label || nm(ways[good].to)}" p: ${left}, ${ways.filter((x, i) => i !== good).map(x => `"${x.label || nm(x.to)}" p: ${x.a.p}`).join(', ')}` : `Then let the way back start before this gate, and give its answers what comes out in the end`}`);
  }
  // without a time of its own, what is sent back takes as long as the first time, again and again
  if (!proposed && R.main && R.main.total) for (const l of g.links.filter(x => x.type === 'rework' && !x.a.ct && !x.a.wait && !m.asks.some(a => a.key === keyOf(x) || (!a.key && /\b(second|next|extra|another) (round|time)\b|\bagain\b|\b(comes?|sent|goes|gets?) back\b|\bmissing\b/i.test(a.text))))) {
    const without = run({ ...g, links: g.links.filter(x => x !== l) }, m.children).main, more = R.main.total - (without ? without.total : 0);
    if (more >= 1440 && more >= .25 * R.main.total) say('look', keyOf(l), `what is sent back here has no time of its own, so the picture does everything from "${nm(l.to)}" to "${nm(l.from)}" once more in full, each time, and that is ${fmt(more)} of the ${fmt(R.main.total)} at the top. What did they say about the second round? "Another three days" is wait: 3d on this line, "a quarter of an hour, I go through it again" is ct: 15m. It comes back once at most? Then max: 1 as well. Nobody said? Then write # ask: right below it`);
  }
  // an AI agent is one job. Two in one go: nobody sees which of them went wrong
  for (const n of g.nodes.filter(x => AGENTS.includes(x.kind))) {
    const s = steps.find(x => x.a.by === n.id && jobs(x.name, true) > 1); if (!s && jobs(n.name) < 2) continue;
    const rt = (m.facts[n.id] || {}).runtime; say('look', (s || n).id, `"${(s || n).name}" is two jobs for one AI agent. Could the first go wrong and nobody see it, or does something happen in between, such as putting some aside? Then give each job its own agent line${rt ? ` (runtime: ${rt.id || rt.name} on both)` : ''} and its own step, with the question between them. Is it one job after all? Then name it after what comes out of it`);
  }
  // "How does the screen decide?": screen is a short name in this file, and the client has never heard it
  for (const x of [...m.asks, ...m.notes]) { const n = g.nodes.find(y => AGENTS.includes(y.kind) && new RegExp(`\\bthe ${y.id}\\b`, 'i').test(x.text) && !new RegExp(`\\b${y.id}`, 'i').test(y.name)), rt = n && (m.facts[n.id] || {}).runtime; if (n) out.push({ level: 'look', line: x.no, text: `"the ${n.id}" is your short name for "${n.name}", and the client never heard it. Call it what they call it${rt ? `, such as ${rt.name}` : ''}` }); }
  // "nine or ten a month", in their words behind an end: do the shares on the way there come to that? A number that is far off counts something else
  const load = !proposed && volume(g.volume, g.unit), month = (x, per) => volume(`${x} ${g.unit} a ${per}`, g.unit).month;
  if (load) for (const e of ['done', 'dropped', 'aside'].flatMap(s => lost(m, s))) {
    const n = g.nodes.find(x => x.kind === 'end' && x.name === e.end), c = n && counted(m, n.id); if (!c) continue; // a run can also stop without an end
    const got = e.share * load.month, [lo, hi] = [Math.min(...c.of), Math.max(...c.of)].map(x => month(x, c.per)), off = got / Math.min(hi, Math.max(lo, got));
    if (Math.max(off, 1 / off) > 1.3 && Math.max(off, 1 / off) < 5) say('look', n.id, `by the shares on this map ${pace(g, e.share, c.per)} get to "${n.name}", and the words behind it say "${c.words}". ${off > 1 ? 'Where do the others go? Look in the call first, for something like "take one of the two": that place needs a question with two answers, and their count gives its share. Or a share on the way is too high' : 'Then a share on the way is too low, or some get there by a way that is not on the map yet'}. Nothing in the call about it? Ask what happens between the two numbers, and not for the count again`);
  }
  // more hours than a week has: a time or a count is too high, or some of the work never gets done
  const all = volume(g.volume, g.unit); if (all && R.paths.length) for (const [who, mean] of average(m).each) {
    const n = g.nodes.find(x => PEOPLE.includes(x.kind) && x.name === who), many_ = Math.max(1, +(n && n.a.holders) || 1), week = mean ? mean[0] * all.month / 60 / 4.33 / many_ : 0; if (!n || week < 42) continue;
    const by = {}; for (const p of R.paths) for (const x of p.steps) if (x.who === who) by[x.name] = (by[x.name] || 0) + (p.share ?? 1 / R.paths.length) * x.work;
    const [top, part] = Object.entries(by).sort((a, b) => b[1] - a[1])[0] || [];
    say('look', n.id, `"${who}" has about ${Math.round(week)}h of work a week on this map${many_ > 1 ? `, each of the ${many_}` : ''}, and nobody has that much time. ${top ? `"${top}" alone is ${Math.round(part * all.month / 60 / 4.33 / many_)}h of it. ` : ''}${proposed ? 'Who takes the rest over in the proposal? Or is a number too high?' : `Do ${many_ > 1 ? 'more' : 'several'} people do this? Then write holders: ${many_ + 1} on this line. If not, a time or a count is too high, or part of the work does not get done: ask that first`}`);
  }
  // "Wednesdays and Saturdays" behind a step: it waits for the next of them, and that is time as well
  if (!proposed) for (const n of steps.filter(x => !x.a.wait && !(+x.a.batch > 1) && !g.links.some(l => l.to === x.id && /^until\b/i.test(l.a.wait || '')))) {
    const said = `${(at[n.id] || {}).said || ''} ${n.a.role || ''}`, days = [...said.matchAll(/\b(?:(?:every|each) (mon|tue|wed|thu|fri|sat|sun)[a-z]*day|(mon|tue|wed|thu|fri|sat|sun)[a-z]*days)\b/gi)];
    if (days.length) say('look', n.id, `"${n.name}" waits for fixed days, by the words on this line (${days.map(d => d[0]).join(', ')}), and the map does not count that. Write wait: until ${[...new Set(days.map(d => (d[1] || d[2]).toLowerCase()))].join(', ')}, which is half the time between two of them. Is it the day for something else? Then leave it`);
  }
  // twenty invoices in one go: the first of them has been lying there for a while
  for (const n of steps) { const p = byId[n.a.by]; if (p && ['person', 'role'].includes(p.kind) && +n.a.batch > 1 && !n.a.wait && !proposed && !/\b(all|already) (of them )?(there|at once)\b|\bno wait\b/i.test((at[n.id] || {}).said || '') && !steps.some(x => x.a.batch === n.a.batch && (x.a.wait || g.links.some(l => l.to === x.id && l.a.wait)))) say('look', n.id, `"${n.name}" takes ${n.a.batch} at a time, and the map has no wait before it. Do they pile up until then? Every Friday is wait: until fri, once a month is wait: 15d, half a month on average. If they are all there at once, say so in the comment: # all there when it starts`); }
  // a fixed day after another fixed day is a known number of days away, not half a week on average
  const day = n => n && /^until\b/i.test(n.a.wait || ''), twice = new Set();
  for (const p of R.paths) { const l = [...new Set(p.items.map(x => byId[x.to]).filter(day))]; l.slice(1).forEach((n, i) => twice.add(`${l[i].id} ${n.id}`)); }
  for (const x of twice) { const [a, b] = x.split(' ').map(i => byId[i]); say('look', b.id, `"${a.name}" and "${b.name}" both wait for a fixed day, and those days are counted twice. If the later one decides when it goes on, take the wait off "${a.name}"; if not, write the days between the two on "${b.name}", such as wait: 2d`); }

  // "Insurer or owner" pays after 30 days: do both? Whoever has several steps is the customer, by whatever name
  for (const n of steps) { const p = byId[n.a.by], t = [n, ...g.links.filter(l => l.to === n.id)].find(x => x.a.wait && mins(x.a.wait) >= 1440); if (t && p && / or |\//.test(p.name) && steps.filter(x => x.a.by === p.id).length < 2) say('look', n.id, `"${p.name}" are two, and wait: ${t.a.wait} counts for both of them here. Was it said of both? If it holds for one, put it on the arrow of that answer, and ask about the other`); }
  // an arrow says that the step goes by it. What nobody goes by is worth a note, and often a finding
  for (const l of g.links) if (l.type === 'reads' && g.state !== 'proposed') { const t = byId[l.to], why = [t.a.role, (at[t.id] || {}).said, (at[keyOf(l)] || {}).said].find(x => UNUSED.test(x || '')); if (why) say('look', keyOf(l), `"${nm(l.from)}" reads "${t.name}" here, and the map says of it: ${why.replace(/^["“]|["”]$/g, '').slice(0, 60)}. If they do not go by it, delete this arrow and say so in the role: of the step or in a # note:`); }
  const lying = steps.filter(n => ['person', 'role'].includes((byId[n.a.by] || {}).kind) && n.a.wait && !n.a.ct && !n.a.drill && !g.links.some(l => l.a.ct && (l.to === n.id || l.from === n.id)));
  if (lying.length && !proposed) say('note', lying[0].id, `${lying.map(n => `"${n.name}"`).join(', ')} ${lying.length > 1 ? 'have' : 'has'} a wait and no work time (ct:), so the hours of work on the picture are too low. Did somebody say how long it takes? If not, confirm asks`);

  // a check after weeks, or a customer who thinks it over, is not what they mean by "how long does it take"; a map that is about getting paid means it
  const top = R.main && R.main.total ? R.main.items.filter(x => x.wait) : [], last = top[top.length - 1], lies = last && byId[last.to], own = lies && lies.kind === 'step' && byId[lies.a.by] && byId[lies.a.by].kind !== 'external';
  if (lies && !own && last.wait >= 10080 && last.wait >= .25 * R.main.total && !g.nodes.some(n => n.a.mark) && !/\b(paid|pay|payment|invoice|bill)/i.test(g.title || '')) say('look', last.to, `the wait at "${lies.name}" makes up ${fmt(last.wait)} of the ${fmt(R.main.total)} at the top of the picture. If the part that people wait for is over before that, name the moment on its step, such as mark: "Offer is out" or mark: "Handed over". The picture then shows both times`);

  // ---- numbers: said, worked out, or guessed ----
  if (proposed && !g.baseline) say('fix', 'state:', 'a proposal needs baseline: ./today.flow, or nothing can be compared with today');
  else if (proposed && !base) say('fix', 'baseline:', `baseline: ${g.baseline} is not there`);
  const every = [...g.nodes.map(n => ({ key: n.id, a: n.a, what: `"${n.name}"` })), ...g.links.map(l => ({ key: keyOf(l), a: l.a, what: `${nm(l.from)} to ${nm(l.to)}` }))], bare = [];
  const was = (key, k) => { const x = isLink(key) ? base.g.links.find(l => keyOf(l) === key) : base.byId[key], a = x ? x.a : {}; return a[k] ?? (key.includes('|rework|') && ['p', 'rework'].includes(k) ? a.p ?? a.rework : undefined); };
  for (const { key, a, what } of every) for (const k of ['ct', 'wait', 'p', 'rework']) {
    const v = a[k]; if (!v || guess(v) || v === 'unknown' || (k === 'p' && share(v) === 1) || /^0+\s*[a-z%]*$/.test(v)) continue;
    // the same share of the same gate, now leading somewhere better, is still today's number
    const carried = k === 'p' && base && base.g.links.some(l => l.from === key.split('|')[0] && share(l.a.p) === share(v));
    // the last way out of a gate is what the others leave over
    const [gate] = key.split('|'), others = k === 'p' && isLink(key) ? g.links.filter(l => l.from === gate && keyOf(l) !== key && l.a.p) : [];
    const rest = others.length && others.every(l => !guess(l.a.p) && share(l.a.p) != null && at[keyOf(l)] && at[keyOf(l)].said.length > 3) && Math.abs(others.reduce((t, l) => t + share(l.a.p), share(v)) - 1) < .001;
    if (proposed) { const old = base && was(key, k); if (base && old !== v && !carried) say('fix', key, old ? `${k}: ${v} on ${what} is ${old} in today's map. Did the client correct that one? Then write ${k}: ${old} here too. Is it your target? Then mark it: ${v}?` : `${k}: ${v} on ${what} is new, and nobody has measured it yet. Mark it as a target: ${v}?`); }
    else if (at[key] && !rest && !a.source) {
      const said = at[key].said, words = said.replace(/["“][^"”]*["”]/g, '').trim();
      if (said.length < 4 || (said === words && !/\s/.test(said))) bare.push([at[key].no, `${what} ${k}: ${v}`]);
      else if (said === words && ADMITS.test(words)) say('fix', key, `${k}: ${v} stands as fact, but the comment calls it a guess. Mark it: ${v}?`);
    }
  }
  // a target that is worse than today, on a step where nothing else is new: today's map was corrected since, and the proposal was not
  const does = (x, id) => JSON.stringify([x.g.links.filter(l => l.from === id && ['reads', 'writes', 'calls'].includes(l.type)).map(keyOf).sort(), ...['name', 'by', 'role', 'channel', 'review'].map(k => (k === 'name' ? x.byId[id].name : x.byId[id].a[k]) || '')]);
  if (base) for (const { key, a, what } of every) for (const k of ['ct', 'wait']) {
    const old = was(key, k); if (!guess(a[k]) || !old || old === 'unknown' || mins(a[k]) <= mins(old) * 1.05 || m.notes.some(n => n.key === key)) continue;
    if (isLink(key) || does(m, key) === does(base, key)) say('look', key, `${k}: ${a[k]} on ${what} is more than today's ${old}, and nothing else changes there. Did the client correct today's map? Then write ${k}: ${old} here too. Does it really take longer in the proposal? Then say why, in a # note: right below this line`);
  }
  // a reason that is new in the proposal: a note that today's map does not have
  const fresh = base ? m.notes.filter(n => !base.notes.some(o => o.text === n.text)) : [];
  // fewer get lost, and everything that happens before is as it is today
  const alike = id => base.byId[id] && does(m, id) === does(base, id) && ['wait', 'ct', 'times'].every(k => (byId[id].a[k] || '') === (base.byId[id].a[k] || '')), into = (x, id) => JSON.stringify(x.g.links.filter(l => l.to === id && l.type !== 'rework').map(l => [keyOf(l), l.a.wait || '']).sort());
  if (base) for (const l of g.links.filter(x => x.type === 'hand' && byId[x.from].kind === 'gate' && byId[x.to].a.status === 'dropped')) {
    const key = keyOf(l), old = was(key, 'p'), before = new Set([l.from]); if (!guess(l.a.p) || !(share(l.a.p) < .9 * share(old))) continue;
    for (const id of before) g.links.filter(x => x.to === id && ['hand', 'event'].includes(x.type)).forEach(x => before.add(x.from));
    if ((byId[l.to].a.role || '') === ((base.byId[l.to] || { a: {} }).a.role || '') && [...before].every(id => alike(id) && into(m, id) === into(base, id)) && !fresh.some(n => !n.key || [key, l.to, ...before].includes(n.key))) say('look', key, `${l.a.p} get lost here instead of ${old}, and everything before "${nm(l.from)}" is as it is today. What will be done about it, such as a reminder the day before, or a quicker answer? Put it on the map where it happens: a step of its own, or the role: of the step it belongs to. It is the first thing they will ask`);
  }
  // the wait that makes today so long, before a step that they do themselves, is there as before
  if (base) {
    const often = (x, id) => reach(x, id) ?? 1, ahead = (x, n) => (n && n.a.wait && !/unknown/.test(n.a.wait) ? mins(n.a.wait) * often(x, n.id) : 0), theirs = n => ((base.byId[n.a.by] || {}).kind !== 'external');
    const waits = base.g.nodes.filter(n => n.kind === 'step').map(n => ({ n, w: ahead(base, n) })).filter(x => x.w), [top] = waits.filter(x => theirs(x.n)).sort((x, y) => y.w - x.w), n = top && byId[top.n.id];
    if (n && top.w >= waits.reduce((a, x) => a + x.w, 0) / 3 && ahead(m, n) >= .8 * top.w && mins(n.a.wait) >= .9 * mins(top.n.a.wait) && !fresh.some(x => (x.key ? x.key === n.id || x.key.endsWith(`|${n.id}`) : x.text.toLowerCase().includes(n.name.toLowerCase())))) say('look', n.id, `the longest wait of today, ${top.n.a.wait} before "${nm(n.id)}", is as long in the proposal, and nothing says why. It is the first thing they will ask. Can it get shorter? If not, or not yet, say why in a # note: right below this line`);
  }
  // fewer come back, and nothing on that stretch is done differently
  if (base) for (const l of g.links.filter(x => x.type === 'rework')) {
    const key = keyOf(l), p = l.a.p ?? l.a.rework, old = was(key, 'p'), near = [l.from, l.to, ...g.links.filter(x => x.to === l.to && x.type === 'hand').map(x => x.from)];
    if (guess(p) && share(p) < .9 * share(old) && !fresh.some(n => n.key === key || near.includes(n.key)) && near.every(id => base.byId[id] && does(m, id) === does(base, id))) say('look', key, `${p} come back here instead of ${old}, and nothing on the map says why. What will be done differently? Put it where it happens: a step of its own, or the role: of "${nm(l.to)}". It is the first thing they will ask`);
  }
  for (const n of m.notes) if (n.text.length > 220) out.push({ level: 'look', line: n.no, text: `this note has ${n.text.length} letters, and the client reads it below the picture. One or two short sentences will do; the rest can wait for the next talk` });
  if (bare.length) out.push({ level: 'fix', line: bare[0][0], text: `${bare.length} number${bare.length > 1 ? 's stand' : ' stands'} as fact with no words behind ${bare.length > 1 ? 'them' : 'it'}. End the line with what was said (ct: 90m  # "an hour and a half") or how you worked it out (p: 45%  # the other 18 of 40), or mark the number as a guess (ct: 90m?):${bare.map(b => `\n         line ${b[0]}  ${b[1]}`).join('')}` });

  // ---- a proposal must stay honest about people and what it leaves out ----
  if (proposed) {
    const ai = g.nodes.filter(n => n.kind === 'agent');
    if (ai.length && !steps.some(n => byId[n.a.by] && ['person', 'role'].includes(byId[n.a.by].kind)) && ![...g.nodes, ...g.links].some(x => x.a.review === 'human')) say('look', ai[0].id, 'no person checks anything the AI does here. Say who signs off, with review: human, or who gets the cases it cannot do');
    if (base) {
      const old = Object.fromEntries(base.g.nodes.map(n => [n.name.toLowerCase(), n]));
      for (const n of g.nodes) { const o = old[n.name.toLowerCase()]; if (o && o.id !== n.id && !base.byId[n.id]) say('fix', n.id, `"${n.name}" was called ${o.id} in today's map. Keep that id, or the comparison shows one thing removed and another added`); }
      if (JSON.stringify(g.links.map(keyOf).sort()) === JSON.stringify(base.g.links.map(keyOf).sort()) && g.nodes.every(n => base.byId[n.id])) say('note', 'title:', 'the steps are the same as today; only times or people change');
      const same = n => { const o = base.byId[n.id]; return o && o.name === n.name && o.a.by === n.a.by && !['ct', 'wait', 'review', 'channel'].some(k => (o.a[k] || '') !== (n.a[k] || '')); }, did = l => ['step', 'gate', 'end'].includes(l.kind);
      const now = g.nodes.filter(did), kept = now.filter(same).length, both = new Set([...now, ...base.g.nodes.filter(did)].map(n => n.id)).size;
      if (both > 5 && kept / both < .35) say('look', 'title:', `only ${kept} of ${both} steps, gates and ends stay as they are today, so nobody can follow what changes. Keep the order, the names and the ids of today, make the two or three changes that matter most, and leave the rest for later`);
      // the same means as something they have tried without effect: the first thing the owner will say
      const olds = [...base.notes.map(n => n.text), ...base.g.nodes.flatMap(n => [n.a.role, (base.at[n.id] || {}).said]), ...base.g.links.map(l => (base.at[keyOf(l)] || {}).said)].filter(t => t && TRIED.test(t));
      const news = [...g.nodes.map(n => { const o = base.byId[n.id] || { a: {} }; return { key: n.id, text: [n.name !== o.name && n.name, n.a.role !== o.a.role && n.a.role, n.a.channel !== o.a.channel && n.a.channel].filter(Boolean).join(', ') }; })].filter(x => x.text), told_ = [...m.notes.map(n => n.text), ...news.map(x => x.text)].some(t => DIFFERENT.test(t));
      for (const [what, re] of told_ ? [] : Object.entries(MEANS)) { const o = olds.find(t => re.test(t)), n = o && news.find(x => re.test(x.text)); if (n) { say('look', n.key, `today's map says what they have tried: "${o.length > 130 ? `${o.slice(0, o.lastIndexOf(' ', 130))} ...` : o}" And here comes ${an(what)} again. Say what is different this time in a # note: right below this line, or propose something else; it is the first thing they will ask`); break; } }
      // what the picture of the change marks as a risk: a sign-off or a limit that is gone, somebody else's login
      const d = diff(base.g, g), S = d.status, told = s => risks(d.union, d.union.nodes, s), words = t => t.slice(0, t.lastIndexOf(' ('));
      // a note of the proposal that names the thing is the answer; one that today's map has too was written about something else
      const noted = t => (t.slice(t.lastIndexOf(' (') + 2, -1).toLowerCase().match(/[\p{L}\d]{4,}/gu) || []).some(w => m.notes.some(n => n.text.toLowerCase().includes(w) && !base.notes.some(o => o.text === n.text)));
      for (const t of told(S)) if (!noted(t)) { const key = Object.keys(S).find(k => k.startsWith('r:') && told({ [k]: S[k] }).some(x => words(x) === words(t))); say('look', key.slice(2), `this makes the work less safe than today, and the picture of the change says so: ${t}. Put it back, or name it in a # note: and say why this is all right`); }
      const lost = base.g.nodes.filter(n => n.kind === 'end' && n.a.status === 'dropped' && !byId[n.id]);
      if (lost.length && base.R.paths.length > R.paths.length) say('look', 'title:', `today some work ends at "${lost[0].name}". The proposal has no such way out and one way fewer; show where those cases go now`);
    }
  }
  return { m, base, out };
}

// makes the kit's own repairs in the file, after those of the tools, and returns them: [{ line, old, new }]
// turn: only the verbs that come first, and before the tools do theirs, which would make a verb of the next word
function repair(file, turn) {
  const made = [];
  for (let i = 0; i < 9; i++) {
    const l = (turn ? first(read(file, { tolerant: true })) : lint(file).out).filter(x => x.fix), text = fs.readFileSync(file, 'utf8'), now = l.length ? mend(text, l) : text; if (now === text) break;
    fs.writeFileSync(file, now); made.push(...l.map(x => x.fix));
  }
  return made;
}

const LEVEL = { error: 'fix', warn: 'look', note: 'note' };
// A client must never see these: work that never happens or never ends, and a product or "AI assistant" where a job should stand.
const SERIOUS = /^nothing leads to|^a run can stop after|which does not say what it does|Say which job it does there/;
// Said better above, or answered by the words behind the numbers, which the tools do not read.
const SAID = /takes no part in anything|have neither a source: nor|^baseline: .* is not there/;
function findings(file, plain) {
  const r = lint(file), c = plain('check', file, '--json');
  let own; try { own = JSON.parse(c.stdout); } catch { own = [{ level: 'error', text: c.stderr.trim().split('\n').pop() || 'the map cannot be drawn' }]; }
  const named = t => t.replace(/\b(\w+)\|(\w+)\|(\w+)\b/g, (x, a, v, b) => (r.m.byId[a] && r.m.byId[b] ? `"${r.m.byId[a].name}" to "${r.m.byId[b].name}"` : x));
  // an AI job that reads five things at once costs nobody's time, so there is no ct: to put anywhere
  const { g, at, byId } = r.m, person = id => PEOPLE.includes((byId[byId[id].a.by] || byId[id]).kind), here = (key, x) => (at[key] || {}).no === x.line;
  const free = x => /has no time or cost to count/.test(x.text) && g.nodes.some(n => n.kind === 'step' && here(n.id, x) && !person(n.id));
  // How an AI does its job: today that is a question for the client, and the message asks it. In a proposal it is ours to say,
  // but for one of theirs that the proposal leaves as it is
  const HOW = /^the map does not say (how|what) .*(does its job|do their jobs|can open or use);/, proposed = g.state === 'proposed', does = (m, id) => JSON.stringify(m && m.byId[id] ? ['kind', 'how', 'tools', 'instructions'].map(k => (k === 'kind' ? m.byId[id].kind : m.byId[id].a[k])) : id);
  const asIs = proposed && r.base && g.nodes.filter(n => AGENTS.includes(n.kind) && !(n.a.how || n.a.instructions)).every(n => does(r.m, n.id) === does(r.base, n.id)), ours = proposed && !asIs, level = x => (HOW.test(x.text) && ours ? 'look' : LEVEL[x.level]);
  const short = x => { const l = /lie on top of something else/.test(x.text) && g.links.find(l => (at[linkKey(l)] || {}).no === x.line); return l && l.label.length < 14; };
  // how many get as far as the question that nobody has an answer to: what comes out at the end says the rest
  const known = x => {
    const gates = g.nodes.filter(n => n.kind === 'gate' && x.text.includes(`"${n.name}"`)), v = volume(g.volume, g.unit), share = !proposed && gates.length === 1 && v && reach(r.m, gates[0].id), end = r.m.R.main && r.m.R.main.end, count = Math.round(share * (v || {}).n);
    return share && end && count > 1 ? `. About ${count} ${many(g.unit)} a ${v.per} get that far. Did they say how many end as "${end.name}"? Then the shares follow` : '';
  };
  const more = x => (HOW.test(x.text) && !ours ? `${x.text}. ${asIs ? 'Today\'s map does not say it either: ask the client for its instructions' : 'Did nobody say? Leave it out, and confirm asks the client'}` : short(x) ? x.text.replace('write fewer of them', 'they are short already, so make room: shorten the names on both sides of it, or take away a tool that stands there')
    : /^"\w+" is declared twice$/.test(x.text) ? `${x.text}. Steps, agents, people and ends share one list of short names. Rename one of the two, here and on every arrow that means it`
    : /^nobody knows how often a run takes each way out of/.test(x.text) ? `${x.text}${known(x)}` : /^the limits on /.test(x.text) ? `${x.text}. Keep the one or two things it must never do alone; the rest belongs in its instructions` : x.text);
  // a line that cannot be read takes its short name with it; every arrow that uses the name would be reported as well
  const lines = r.m.text.split('\n'), gone = new Set(own.filter(x => x.level === 'error' && x.line).map(x => (lines[x.line - 1].match(/^\s*[a-z]+\s+(\w+)\s+"/) || [])[1]).filter(Boolean));
  const after = x => gone.has((x.text.match(/^link names unknown actor "(\w+)"/) || [])[1]);
  // and so would every way out, ending or step that has its arrow there: "needs at least two ways out", "nothing leads to it"
  const dead = r.m.errors.filter(e => e.lost && (/^link names /.test(e.text) || !/ names (unknown actor )?"/.test(e.text))).map(e => e.line), there = new Set(dead.flatMap(n => (lines[n - 1] || '').replace(/"[^"]*"/g, ' ').match(/\w+/g) || []));
  const follows = x => {
    const by = x.text.match(/ names .* cannot be read: line (\d+)$/), wrong = r.m.errors.filter(e => e.line === x.line); if (by) return dead.includes(+by[1]);
    if (!dead.length || !x.line || wrong.some(e => e.text === x.text)) return false; if (/^nothing leads to /.test(x.text)) return true; if (/has no performer/.test(x.text) && wrong.some(e => / names /.test(e.text))) return true;
    return (lines[x.line - 1].replace(/"[^"]*"/g, ' ').match(/\w+/g) || []).slice(0, 3).some(w => byId[w] && there.has(w));
  };
  // by: owner? is a guess at who does it. A name takes no question mark, and the step has somebody after all
  const maybe = x => (x.text.match(/^by: on "\w+" names unknown actor "(\w+)\?"/) || [])[1], unsure = own.filter(maybe).map(x => x.line);
  for (const x of own) if (maybe(x)) x.text = `a name takes no question mark. Write who it most likely is, and ask right below the line: by: ${maybe(x)}, and then # ask: who does this?`;
  own = own.filter(x => !(unsure.includes(x.line) && /has no performer/.test(x.text)));
  // "2 days or less" on the answer of a gate is what it decides by, and no time that is missing
  const rule = x => /has a time in its words/.test(x.text) && g.links.some(l => byId[l.from] && byId[l.from].kind === 'gate' && here(linkKey(l), x));
  // said better above: how to put the verb between the two
  const turned = new Set(r.m.errors.length ? r.out.filter(x => x.fix).map(x => x.line) : []); own = own.filter(x => !(turned.has(x.line) && x.level === 'error'));
  for (const x of own) if ((!SAID.test(x.text) || !r.out.length) && !free(x) && !rule(x) && !after(x) && !follows(x) && !(HOW.test(x.text) && !ours && asksHow(r.m))) r.out.push({ level: SERIOUS.test(x.text) ? 'fix' : level(x), ...(x.line ? { line: x.line } : {}), text: named(more(x)), ...(x.fix ? { fix: x.fix } : {}) });
  // while a line cannot be read, whatever is said about the rest of the map is a guess
  const broken = r.m.errors.length > 0, all = broken && r.out.some(x => x.level === 'fix') ? r.out.filter(x => x.level === 'fix') : r.out;
  return { ...r, broken, all: all.sort((x, y) => 'fln'.indexOf(x.level[0]) - 'fln'.indexOf(y.level[0]) || (x.line || 0) - (y.line || 0)) };
}
module.exports = { lint, findings, repair, counted, pace };
