// The house rules of a map for a client: every number has words behind it, it reads at a glance, and a proposal stays honest.
// The tools' own check (flowform check) finds what is wrong with the map itself; `findings` puts the two together.
// Returns [{ level: 'fix' | 'look' | 'note', line, text, fix }]: fix = the picture says something false; look = judge it; note = good to know.
const fs = require('fs'), path = require('path');
const { tool } = require('./where.js'), { read, isLink } = require('./read.js'), { gaps } = require('./story.js'), { asksHow } = require('./confirm.js');
const { guess, share, volume, many, mins, fmt } = tool('time.js');

const PEOPLE = ['person', 'role', 'external'];
// words that admit a guess, in a comment behind a number that is not marked as one
const ADMITS = /\b(guess|guessed|guessing|assum\w*|estimat\w*|made up|not said|nobody said|no idea|placeholder)\b/i;
const MOST = { things: 18, ways: 6, name: 30, role: 70, arrow: 34, limits: 54 };
// a list or a program that nobody goes by any more, in the author's own words
const UNUSED = /\b(out of date|outdated|not (used|looked at|opened|kept|up to date)|(nobody|no one) (uses|opens|looks|reads|keeps|goes)|never (used|opened|looked at|updated)|no longer (used|kept|updated)|stopped using|given up|hardly (used|looked at|opened))\b/i;

function lint(file) {
  const m = read(file, { tolerant: true }), { g, at, byId, R } = m, out = [], proposed = g.state === 'proposed';
  if (Object.values(m.maps).concat(m).some(x => x.errors.length)) return { m, base: null, out }; // half a map says nothing
  const say = (level, key, text) => out.push({ level, line: at[key] && at[key].no, text });
  const nm = id => (byId[id] ? byId[id].name : id), keyOf = l => `${l.from}|${l.type}|${l.to}`;
  const isPlace = n => PEOPLE.includes(n.kind) || ['agent', 'system', 'model', 'supervisor'].includes(n.kind), steps = g.nodes.filter(n => n.kind === 'step');
  const from = proposed && g.baseline && path.join(path.dirname(file), g.baseline), base = from && fs.existsSync(from) ? read(from) : null;

  // ---- the first lines ----
  if (!g.state) say('fix', 'title:', 'state: is missing; write state: as-is for how it works today, or state: proposed');
  if (!g.unit) say('look', 'title:', 'no unit: line. Say what one run of the process is about, such as unit: request, unit: order, unit: patient');
  if (!g.source) say('look', 'title:', 'no source: line. Say where the facts come from, such as source: call with the owner, 3 Dec 2026');
  if (!g.volume) say('note', 'title:', 'no volume: line. "~40 requests a month" lets numbers work out hours a month');
  else if (g.unit && /\d/.test(g.volume) && !volume(g.volume, g.unit)) say('look', 'volume:', `volume: does not say how many ${many(g.unit)} there are in a day, a week or a month, so nothing can be worked out for a month. Use the word of the unit: line: volume: ~40 ${many(g.unit)} a month`);

  // ---- who stands on the picture ----
  const touched = new Set(g.links.flatMap(l => [l.from, l.to])), performs = new Set(g.nodes.map(n => n.a.by).concat(g.links.map(l => l.a.via)).filter(Boolean));
  const told = new Set(Object.values(m.facts).flatMap(f => [f.runtime && f.runtime.id, f.model && f.model.id]));
  for (const n of g.nodes) {
    if (!touched.has(n.id) && !performs.has(n.id) && !told.has(n.id) && !['step', 'gate', 'end', 'trigger'].includes(n.kind)) say('fix', n.id, `"${n.name}" does nothing here, so it would float alone in the picture. ${
      !PEOPLE.includes(n.kind) ? 'Give it a step, link it, or delete the line'
        : base && base.byId[n.id] ? 'Does this person still sign something off, or take the cases that a machine cannot do? Then give them that step. If not, delete the line, and say when you hand over what they now have time for'
          : "If they only send the request or get the result, delete the line and name them in the trigger's or the end's role:. If the work waits for them, give them a step, or write by: ${n.id} on the gate they decide"}`);
    else if (performs.has(n.id) && touched.has(n.id) && isPlace(n) && g.links.some(l => (l.from === n.id || l.to === n.id) && !['reads', 'writes', 'calls', 'runs'].includes(l.type) && !(isPlace(byId[l.from]) && isPlace(byId[l.to])))) say('note', n.id, `"${n.name}" performs steps and also stands on the map by itself. If that is not on purpose, link the step instead`);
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
  if (drawn.length > things) say('look', 'title:', `${drawn.length} things on one picture is a lot to take in (${made(drawn)}); up to ${things} read well${things > MOST.things ? ` with ${steps.length} steps` : ''}. Leave out tools that do not matter to the story, join steps that one person does in one go and ends that mean the same, or move the detail of a step into its own map with drill: ./detail.flow`);
  if (R.paths.length > MOST.ways) say('look', 'title:', `${R.paths.length} ways through this map, and each gets its own row of times. ${drawn.filter(n => n.kind === 'gate').length > 3 ? 'Keep the two or three gates that change the story; a fourth only where work gets lost that nothing else shows' : 'Join answers that lead to the same place and ends that mean the same'}. A small difference fits inside a step: if one in three needs 5 minutes more, that is 2 minutes on average`);
  for (const n of drawn) {
    if (n.name.length > MOST.name) say('look', n.id, `"${n.name}" is long for a picture; aim for 2 to 4 words and put the rest in role:`);
    if (n.kind === 'gate' && !/\?$/.test(n.name)) say('look', n.id, `name the gate as a question whose answers are the words on its arrows: "${n.name}?"`);
    if ((n.a.role || '').length > MOST.role) say('look', n.id, `role: on "${n.name}" is ${n.a.role.length} letters; keep it under 60 so that it stays readable`);
  }
  for (const n of g.nodes) if ((n.a.limits || '').length > MOST.limits) say('look', n.id, `limits: on "${n.name}" is ${n.a.limits.length} letters, and the picture has room for about 50. Keep the one or two things it must never do alone; the rest belongs in its instructions`);
  for (const l of g.links) if (l.label.length > MOST.arrow) say('look', keyOf(l), `"${l.label}" is long for an arrow; aim for 1 to 4 words`);
  const placed = drawn.filter(n => n.a.at);
  if (placed.length) say('look', placed[0].id, `${placed.length === drawn.length ? 'everything has' : `${placed.length} of ${drawn.length} things have`} a fixed place (at:), and one is enough to switch off the arranging for the whole map. Delete every at: and look at the picture again; it is nearly always better`);

  // ---- what the client will ask about first ----
  for (const n of drawn) if (n.kind === 'end' && n.a.status === 'dropped' && !n.a.role) say('look', n.id, `"${n.name}" does not say why work gets lost there. Put the reason in role:, in their words, such as role: nothing shows which ones are still open`);
  for (const n of steps) { const p = byId[n.a.by], t = p && p.kind === 'system' && !guess(n.a.ct) && mins(n.a.ct); if (t >= 10) say('look', n.id, `"${p.name}" works on "${n.name}" by itself, so for the business that is waiting and nobody's work: wait: ${n.a.ct}. ct: is right only if somebody has to stand there`); }
  // a limit that stands only in the instructions is a request; one that stands in what it can open is a lock
  for (const n of g.nodes) {
    const own = /\b(never|not|nothing|no)\b[^,;.]*\bsend|\bsends? (nothing|no)\b|\bdrafts? only\b/i.test(n.a.limits || ''), can = own && ((m.facts[n.id] || {}).uses || { all: [] }).all.find(t => /\b(e-?mail|mail|mailbox|gmail|outlook|inbox|whatsapp|sms|telegram|slack|teams)\b/i.test(t.name) && !/\b(drafts?|read|only|never|no|not|cannot|can't)\b/i.test(t.note || ''));
    if (can) say('look', n.id, `"${n.name}" must not send, and it can use "${can.name}". If it is able to send there, only its instructions hold it back. Write what it is really allowed to do, such as tools: "${can.name} (drafts only)", and ask when nobody knows`);
  }
  // a fixed day after another fixed day is a known number of days away, not half a week on average
  const day = n => n && /^until\b/i.test(n.a.wait || ''), twice = new Set();
  for (const p of R.paths) { const l = [...new Set(p.items.map(x => byId[x.to]).filter(day))]; l.slice(1).forEach((n, i) => twice.add(`${l[i].id} ${n.id}`)); }
  for (const x of twice) { const [a, b] = x.split(' ').map(i => byId[i]); say('look', b.id, `"${a.name}" and "${b.name}" both wait for a fixed day, and those days are counted twice. If the later one decides when it goes on, take the wait off "${a.name}"; if not, write the days between the two on "${b.name}", such as wait: 2d`); }

  // "Insurer or owner" pays after 30 days: do both?
  for (const n of steps) { const p = byId[n.a.by], t = [n, ...g.links.filter(l => l.to === n.id)].find(x => x.a.wait && mins(x.a.wait) >= 1440); if (t && p && / or |\//.test(p.name)) say('look', n.id, `"${p.name}" are two, and wait: ${t.a.wait} counts for both of them here. Was it said of both? If it holds for one, put it on the arrow of that answer, and ask about the other`); }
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
    if (proposed) { if (base && was(key, k) !== v && !carried) say('fix', key, `${k}: ${v} on ${what} is new, and nobody has measured it yet. Mark it as a target: ${v}?`); }
    else if (at[key] && !rest && !a.source) {
      const said = at[key].said, words = said.replace(/["“][^"”]*["”]/g, '').trim();
      if (said.length < 4 || (said === words && !/\s/.test(said))) bare.push([at[key].no, `${what} ${k}: ${v}`]);
      else if (said === words && ADMITS.test(words)) say('fix', key, `${k}: ${v} stands as fact, but the comment calls it a guess. Mark it: ${v}?`);
    }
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
      const lost = base.g.nodes.filter(n => n.kind === 'end' && n.a.status === 'dropped' && !byId[n.id]);
      if (lost.length && base.R.paths.length > R.paths.length) say('look', 'title:', `today some work ends at "${lost[0].name}". The proposal has no such way out and one way fewer; show where those cases go now`);
    }
  }
  return { m, base, out };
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
  // How an AI does its job: today that is a question for the client, and the message asks it. In a proposal it is ours to say
  const HOW = /^the map does not say (how|what) .*(does its job|do their jobs|can open or use);/, ours = g.state === 'proposed', level = x => (HOW.test(x.text) && ours ? 'look' : LEVEL[x.level]);
  const short = x => { const l = /lie on top of something else/.test(x.text) && g.links.find(l => (at[`${l.from}|${l.type}|${l.to}`] || {}).no === x.line); return l && l.label.length < 14; };
  const more = x => (HOW.test(x.text) && !ours ? `${x.text}. Did nobody say? Leave it out, and confirm asks the client` : short(x) ? x.text.replace('write fewer of them', 'they are short already, so make room: shorten the names on both sides of it, or take away a tool that stands there') : x.text);
  // a line that cannot be read takes its short name with it; every arrow that uses the name would be reported as well
  const lines = fs.readFileSync(file, 'utf8').split('\n'), gone = new Set(own.filter(x => x.level === 'error' && x.line).map(x => (lines[x.line - 1].match(/^\s*[a-z]+\s+(\w+)\s+"/) || [])[1]).filter(Boolean));
  const after = x => gone.has((x.text.match(/^link names unknown actor "(\w+)"/) || [])[1]);
  // "2 days or less" on the answer of a gate is what it decides by, and no time that is missing
  const rule = x => /has a time in its words/.test(x.text) && g.links.some(l => byId[l.from] && byId[l.from].kind === 'gate' && here(`${l.from}|${l.type}|${l.to}`, x));
  for (const x of own) if ((!SAID.test(x.text) || !r.out.length) && !free(x) && !rule(x) && !after(x) && !(HOW.test(x.text) && !ours && asksHow(r.m))) r.out.push({ level: SERIOUS.test(x.text) ? 'fix' : level(x), ...(x.line ? { line: x.line } : {}), text: named(more(x)), ...(x.fix ? { fix: x.fix } : {}) });
  // while a line cannot be read, whatever is said about the rest of the map is a guess
  const broken = r.m.errors.length > 0, all = broken && r.out.some(x => x.level === 'fix') ? r.out.filter(x => x.level === 'fix') : r.out;
  return { ...r, broken, all: all.sort((x, y) => 'fln'.indexOf(x.level[0]) - 'fln'.indexOf(y.level[0]) || (x.line || 0) - (y.line || 0)) };
}
module.exports = { lint, findings };
