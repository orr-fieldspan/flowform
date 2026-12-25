#!/usr/bin/env node
// usage: node tools/test-play.js    checks what stands behind the live page: the way of one piece of work, who does what, maps inside
// maps, edits to the text, the page itself, its link to the files, and that odd and broken maps never stop it
const assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), vm = require('vm'), { spawnSync } = require('child_process');
const A = require('./api.js'), N = require('./nest.js'), T = require('./text.js'), Story = require('./story.js'), Jobs = require('./jobs.js'), { team, shares } = require('./team.js'), { parse, facts, linkKey } = require('./parse.js'), Tongue = require('./tongue.js'), { sentences } = require('./phrases.js'), X = require('./translate.js'), { examples } = require('./bundle.js');
const speak = (language, f) => Tongue.speak({ language, nodes: [], links: [], zones: [] }, f, true);
const map = (text, more = {}) => ({ files: { 'map.flow': text, ...more }, main: 'map.flow' }), level = (text, more) => A.load(map(text, more)).lv, folder = path.join(__dirname, '../examples');
const example = (dir, main) => ({ main, files: Object.fromEntries(fs.readdirSync(path.join(folder, dir)).filter(f => f.endsWith('.flow')).map(f => [f, fs.readFileSync(path.join(folder, dir, f), 'utf8')])) });

const ORDER = `title: Send an order
unit: order
role clerk "Clerk"
store stock "Stock list"
trigger mail "Customer orders"
step read "Read the order" by: clerk ct: 5m
gate ok "In stock?"
step pack "Pack it" by: clerk ct: 10m wait: 1h
end sent "Sent" status: done
end no "Told no" status: dropped
mail starts read
read reads stock
read -> ok "checked order"
ok -> pack "yes" p: 80%
ok -> no "no" p: 20%
pack back read "wrong item" p: 10%
pack -> sent "parcel"`;
const MENU = `title: Put a menu online
unit: menu
trigger ask "Chef sends a menu"
role office "Office"
role photo "Photographer"
step type "Write the texts" by: office ct: 5m
step shoot "Take the photos" by: photo ct: 3h
step price "Work out the prices" by: office ct: 10m
step join "Build the page" by: office ct: 30m
end live "Menu is online"
ask starts type
type -> shoot "list of photos"
type -> price "list of dishes"
shoot -> join "photos"
price -> join "prices"
join -> live "finished page"`;
const OUTER = `title: Answer a customer
unit: question
system cc "Claude Code" model: opus
model opus "Claude Opus"
agent lead "Answer lead" runtime: cc limits: "never promises money"
trigger mail "Customer writes"
step write "Write the answer" by: lead drill: ./write.flow
end done "Customer has an answer"
mail -> write "question"
write -> done "answer"`, INNER = `title: Write the answer
unit: question
agent finder "Order finder" runtime: cc
agent writer "Answer writer" runtime: cc model: gem limits: "never sends"
model gem "Gemini"
trigger q "Question"
step find "Find the order" by: finder ct: 2m
step text "Write it" by: writer ct: 3m
end ok "Answer"
q -> find "question"
find -> text "question and order"
text -> ok "answer"`;
const OLD = `title: Answer a customer
agent claude "Claude Code" as: bot@shop limits: "never sends anything itself"
agent gemini "Gemini"
trigger mail "Customer writes"
step sort "Sort the question" by: claude ct: 1m
step look "Look up the order" by: claude ct: 2m
step check "Check the tone" by: gemini ct: 1m   # new since May
end done "Answered"
mail -> sort "question"
sort -> look "sorted question"
look -> check "question and order"
check -> done "answer"`;
// an agent that has others do the work, with a map of its own; and work that is sent back for a round with a time of its own
const REPORT = `title: Weekly market report
unit: report
system cc "Claude Code"
agent lead "Report lead" runtime: cc limits: "never publishes" drill: lead.flow
agent finder "Source finder" runtime: cc limits: "only reads"
agent writer "Report writer" runtime: cc limits: "only drafts"
store notes "Notes folder"
trigger monday "Every Monday"
step find "Find the news" by: finder ct: 10m
step write "Write the draft" by: writer ct: 20m
end sent "Report sent"
monday starts lead
lead runs find "question"
find writes notes "sources"
find -> lead "sources"
lead runs write "sources"
write -> lead "draft"
lead -> sent "report"`, LEAD = `title: How the lead plans
trigger go "New week"
step plan "Plan the questions" ct: 2m
step brief "Brief the others" ct: 1m
end ok "Plan is ready"
go -> plan
plan -> brief "plan"
brief -> ok "brief"`;
const POSTER = `title: Print a poster
unit: poster
role designer "Designer"
person client "Client"
trigger order "Order comes in"
step draw "Draw it" by: designer ct: 2h
step look "Look at the proof" by: client ct: 10m wait: until Thursday
gate ok "Good?"
step print "Print it" by: designer ct: unknown
end done "Poster hangs"
order starts draw
draw -> look "proof"
look -> ok "remarks"
ok -> print "yes" p: 70%
ok back draw "changes" p: 30% ct: 25m wait: 3h
print -> done "poster"`;

const tests = {
  // ---- one piece of work, from start to end ----
  'one piece of work is followed from start to end, with what it is and who has it at each stop'() {
    const way = Story.journey(level(ORDER));
    assert.deepEqual(way.map(s => s.id), ['mail', 'read', 'ok', 'pack', 'sent']);
    const [, read, ok, pack, sent] = way;
    assert.equal(read.who, 'Clerk'); assert.deepEqual(read.uses.map(u => [u.how, u.name]), [['reads', 'Stock list']]);
    assert.equal(ok.work, 'checked order'); assert.deepEqual(ok.ways.map(w => [w.words, w.p, w.taken]), [['yes', .8, true], ['no', .2, false]]);
    assert.deepEqual([pack.work, pack.answer], ['checked order', 'yes'], 'a decision leaves the work as it was');
    assert.deepEqual(pack.back.map(b => [b.name, b.words]), [['Read the order', 'wrong item']]); assert.equal(sent.gets, 'parcel');
    assert(pack.wait > 60 && pack.start - pack.arrive === pack.wait, 'it waits before anybody works on it, and longer when it comes round again');
  },
  'the way in words has one line for each stop'() {
    assert.deepEqual(A.journey(level(ORDER)), ['Start: Customer orders.', '1. Read the order (Clerk, 5 min). Reads Stock list. 1.1 rounds on average.', 'Decision: In stock? Gets: checked order. 8 in 10: yes, ends with Sent. 2 in 10: no.', '2. Pack it (Clerk, 10 min). Gets: checked order (yes). Waits 1 hour. 1 in 10 goes back to Read the order: wrong item.', 'End: Sent (after 1 h 22 min). Gets: parcel.']);
  },
  'a stop has the number that stands on its tile, also in a map that is opened inside a step'() {
    const lv = level(OUTER, { 'write.flow': INNER }), opened = new Set(['write']), nos = Story.journey(lv, lv.R.main, { opened }).map(s => s.no).filter(Boolean), drawn = [...N.draw(lv, { opened, motion: false }).svg.matchAll(/>(\d+[a-z]?(?:\.\d+[a-z]?)*)<\/text>/g)].map(m => m[1]);
    assert.deepEqual(nos, ['1', '1.1', '1.2']); for (const no of nos.slice(1)) assert(drawn.includes(no), `${no} is on the picture`);
  },
  'an agent that directs others is met once, and the work goes from one of them to the next'() {
    const lv = level(REPORT, { 'lead.flow': LEAD }), way = Story.journey(lv), at = id => way.find(s => s.id === id); assert.deepEqual(way.map(s => s.no + s.id), ['monday', 'lead', '1find', '2write', 'sent']);
    assert.deepEqual(at('lead').leads.map(x => x.name), ['Find the news', 'Write the draft']); assert.deepEqual([at('write').from, at('write').led[0].name, at('write').led[0].ct, at('sent').from], ['find', 'Report lead', 3, 'write']);
    const open = Story.journey(lv, lv.R.main, { opened: new Set(['lead']) }); assert.deepEqual(open.map(s => s.id), ['monday', 'lead', 'lead/go', 'lead/plan', 'lead/brief', 'lead/ok', 'find', 'write', 'sent']); assert.equal(open.at(-1).leave, way.at(-1).leave, 'opening a map takes no time');
  },
  'a time that is no number is told as it stands, an extra round with its own time, and where each answer ends'() {
    const way = Story.journey(level(POSTER)), at = id => way.find(s => s.id === id); assert.deepEqual([at('look').waitText, at('print').ctText, at('print').ct], ['until Thursday', 'unknown', 0]);
    const [b] = at('ok').back; assert.deepEqual([b.name, Math.round(b.ct), Math.round(b.wait), b.who], ['Draw it', 25, 180, 'Designer']); assert.deepEqual(at('ok').side, [], 'and it is told once');
    assert.deepEqual(Story.journey(level(ORDER)).find(s => s.id === 'ok').ways.map(w => [w.words, w.ends.map(e => [e.name, Math.round(e.p * 100)])]), [['yes', [['Sent', 100]]], ['no', [['Told no', 100]]]]);
    const said = A.journey(level(POSTER)).join('\n'); assert.match(said, /Waits until Thursday/); assert.match(said, /3 in 10 go back to Draw it: changes, 3 h 25 min more each time/); assert.match(said, /Nobody knows how long the work takes/);
    assert.match(Story.tell(Story.journey(level(POSTER.replace('until Thursday', 'until tue, thu'))).find(s => s.id === 'look')).join('. '), /Waits until Tue, Thu: 2 days 2 h on average/);
    assert.deepEqual(['until tue, thu', 'unknown', '3h?'].map(Story.waits), ['waits until Tue, Thu', 'nobody knows how long it waits', 'waits 3 hours']); assert.deepEqual(['unknown', '20m'].map(Story.works), ['nobody knows how long the work takes', '20 min of work']);
    assert.deepEqual([.875, .125, .8, .17].map(Story.often), ['7 in 8', '1 in 8', '8 in 10', '17%'], 'two shares that make a whole still do when they are said'); assert.deepEqual([.08, .09, .11, .22, .32].map(Story.often), ['8%', '1 in 10', '1 in 10', '2 in 10', '3 in 10'], 'and a small one is not rounded up by a quarter');
  },
  'a sum with a step that has no time yet says that it is the least, and names the step'() {
    const lv = level(POSTER), h = Story.headline(lv); assert.deepEqual([h.now, h.gaps], ['3 days 16 h+', 'Plus the time for “Print it”, which is not on the map yet']); assert.deepEqual(A.times(lv).one_run.no_time_yet, ['Print it']);
    const all = level(POSTER.replace('ct: unknown', 'ct: 5m')), whole = Story.headline(all); assert.deepEqual([whole.now, whole.gaps, 'no_time_yet' in A.times(all).one_run], ['3 days 16 h', '', false]);
  },
  'a map is read once for as long as its text stays the same, and again as soon as it is another'() {
    const m = { files: { 'write.flow': INNER, 'map.flow': OUTER }, main: 'map.flow' }, one = A.load(m); assert.equal(A.load({ files: { ...m.files }, main: 'map.flow' }), one); assert.equal(A.load({ ...m, main: 'write.flow' }) === one, false);
    m.files['write.flow'] = INNER.replace(/step (\w+) +"[^"]+"/, 'step $1 "Another name"'); const two = A.load(m); assert.notEqual(two, one); assert(Object.values(two.lv.inside)[0].g.nodes.some(n => n.name === 'Another name')); delete m.files['write.flow']; assert.notEqual(A.load(m), two);
  },
  'work that goes on beside the longest way is told as such'() {
    const way = Story.journey(level(MENU)), at = id => way.find(s => s.id === id);
    assert.deepEqual(way.filter(s => s.aside).map(s => s.id), ['price']); assert.equal(at('type').split, 2);
    assert.deepEqual(at('join').meets.map(m => m.words).sort(), ['photos', 'prices']); assert.match(A.journey(level(MENU)).join('\n'), /Meanwhile: Work out the prices/);
  },
  'the way inside a step is told where it belongs, on the clock around it'() {
    const lv = level(OUTER, { 'write.flow': INNER }), way = Story.journey(lv, lv.R.main, { opened: new Set(N.openable(lv)) });
    assert.deepEqual(way.map(s => s.id), ['mail', 'write', 'write/q', 'write/find', 'write/text', 'write/ok', 'done']);
    const [find, text] = way.slice(3, 5); assert.deepEqual([find.arrive, find.leave, text.leave].map(Math.round), [0, 2, 5]); assert.equal(way[6].arrive, 5); assert.equal(find.depth, 1);
  },
  'two versions make one way: what is new, what is changed and what is gone'() {
    const a = level(ORDER), b = level(ORDER.replace('role clerk "Clerk"', 'role clerk "Clerk"\nagent reader "Order reader"').replace('by: clerk ct: 5m', 'by: reader ct: 1m').replace('ok -> pack "yes"', 'step book "Book the van" by: clerk ct: 2m\nbook -> pack "booked order"\nok -> book "yes"')), D = N.compare(a, b), way = Story.journeys(D, b.R.main);
    assert.deepEqual(way.map(s => [s.id, s.mark]).filter(x => x[1]), [['read', 'changed'], ['book', 'added']]); assert.equal(way.find(s => s.id === 'read').was.who, 'Clerk');
    const back = Story.journeys(N.compare(b, a), a.R.main).map(s => [s.id, s.mark]); assert.deepEqual(back[3], ['book', 'removed'], 'what is gone stands where it used to be');
  },
  // ---- who does the work ----
  'an agent is one job, and jobs that share a program or a model stand together'() {
    const lv = level(OUTER, { 'write.flow': INNER }), all = team(lv, Story.minutes), jobs = all.filter(j => j.type === 'job'); assert.deepEqual(jobs.map(j => j.name), ['Answer lead', 'Order finder', 'Answer writer']);
    assert.deepEqual(shares(jobs, 'runtime').map(g => [g.name, g.jobs.length]), [['Claude Code', 3]], 'a map inside knows the programs of the map around it');
    assert.deepEqual(shares(jobs, 'model').map(g => [g.name, g.jobs.length]), [['Claude Opus', 2], ['Gemini', 1]]);
    const w = A.workers(lv); assert.deepEqual(w.shared[0], { runtime: 'Claude Code', jobs: ['Answer lead', 'Order finder', 'Answer writer'] }); assert.equal(w.team[0].limits, 'never promises money');
  },
  'everybody on the team has a brief'() {
    const lv = level(OUTER, { 'write.flow': INNER }); for (const w of A.workers(lv).team) assert(A.brief(lv, w.id).brief.includes(w.name), w.id);
    assert.match(A.brief(lv, 'answer writer').brief, /never sends/); assert.equal(A.brief(lv, 'somebody else'), null);
  },
  'a product that does several steps is split into its jobs, and nothing else changes'() {
    const r = Jobs.split(OLD), g = parse(r.text), by = id => g.nodes.find(n => n.id === id), before = A.load(map(OLD)).lv, after = A.load(map(r.text)).lv;
    assert.equal(by('claude').kind, 'system'); assert.equal(by('gemini').kind, 'model'); assert.equal(by('claude').a.as, 'bot@shop'); assert.equal(by('claude').a.limits, undefined);
    assert.deepEqual(g.nodes.filter(n => n.kind === 'agent').map(n => [n.id, n.name, n.a.runtime || n.a.model, n.a.limits]), [['sorter', 'Question sorter', 'claude', 'never sends anything itself'], ['finder', 'Order finder', 'claude', 'never sends anything itself'], ['checker', 'Tone checker', 'gemini', undefined]]);
    assert.deepEqual(['sort', 'look', 'check'].map(id => by(id).a.by), ['sorter', 'finder', 'checker']); assert.match(r.text, /# new since May/); assert.equal(after.R.main.total, before.R.main.total);
    assert.equal(Jobs.split(r.text), null, 'once is enough'); assert.equal(A.split(map(ORDER)), null); assert.equal(Jobs.split(OLD + '\nclaude calls gemini'), null, 'an arrow of its own has to be shared out by a person');
    assert.match(A.split(map(OLD)).say, /Claude Code is what runs 2 jobs: Question sorter and Order finder\. Gemini is the model that one job thinks with: Tone checker\./);
  },
  'a job is named after its step'() {
    for (const [step, job] of [['Write the answer', 'Answer writer'], ['Translate the lines', 'Line translator'], ['Check the script for names', 'Script checker'], ['Look up the order', 'Order finder'], ['Take the voices out', 'Voice remover'], ['Plan the week', 'Week planner'], ['Classify emails', 'Email classifier'], ['Extract invoice lines', 'Invoice line extractor'], ['Menu texts', 'Menu texts'], ['Check who speaks', 'Check who speaks'], ['לבדוק את החשבון', 'לבדוק את החשבון']]) assert.equal(Jobs.jobName(step), job);
  },
  // ---- maps inside maps ----
  'a new start or end inside a step can be compared and drawn'() {
    const next = INNER.replace('trigger q "Question"', 'trigger w "Question comes in"').replace('q -> find', 'w -> find').replace('end ok "Answer"', 'end fine "Good answer"').replace('text -> ok', 'text -> fine');
    const D = N.compare(level(OUTER, { 'write.flow': INNER }), level(OUTER, { 'write.flow': next })), o = N.draw(D, { opened: new Set(['write']), motion: false });
    const ends = o.opened.g.links.filter(l => l.to === 'write/w' || l.from === 'write/fine').map(l => `${l.from} ${l.to}`); assert(ends.includes('mail write/w') && ends.includes('write/fine done'), 'the arrows from outside meet what is there now');
    assert.doesNotMatch(o.svg, /NaN|undefined/);
  },
  'an opened map calls programs and models by their names, wherever they are declared'() {
    const deep = `title: Look twice\nunit: question\nagent reader "Second reader" runtime: cc model: gem limits: "only comments"\ntrigger t "Draft"\nstep again "Read it again" by: reader ct: 1m\nend good "Good"\nt -> again\nagain -> good "read draft"`;
    const lv = level(OUTER, { 'write.flow': INNER.replace('by: writer ct: 3m', 'by: writer drill: ./deep.flow'), 'deep.flow': deep }), svg = N.draw(lv, { opened: N.openable(lv), motion: false }).svg;
    assert.deepEqual(N.openable(lv), ['write', 'write/text']); assert.match(svg, /Second reader/); assert.match(svg, /Gemini/); assert.doesNotMatch(svg, />(gem|cc)</);
  },
  'a change inside a step is on the picture of a pull request, with that step open'() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), put = (d, f, t) => { fs.mkdirSync(path.join(dir, d), { recursive: true }); fs.writeFileSync(path.join(dir, d, f), t); }, cli = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'cli.js'), ...a], { encoding: 'utf8' });
    try {
      for (const d of ['a', 'b']) put(d, 'map.flow', OUTER); put('a', 'write.flow', INNER); put('b', 'write.flow', INNER.replace('ct: 3m', 'ct: 1m'));
      const r = cli('diff', path.join(dir, 'a/map.flow'), path.join(dir, 'b/map.flow'), path.join(dir, 'out')); assert.equal(r.status, 0, r.stderr); const out = f => fs.readFileSync(path.join(dir, 'out', f), 'utf8');
      assert.match(out('summary.md'), /\*\*Changed\*\* Write the answer \u203a Write it: work 3m → 1m/); for (const f of ['diff.svg', 'before.svg', 'after.svg']) assert.match(out(f), /Order finder/, `${f} shows the step open`); assert.doesNotMatch(out('before.svg'), /was 3m/);
      assert.equal(out('size-before.txt').split(' ')[0], out('size-after.txt').split(' ')[0], 'the pictures line up');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  },
  // ---- the text ----
  'one thing on a line changes and the rest of it stays'() {
    const l = 'step read "Read it"   by: clerk  ct: 5m   # every time'; assert.equal(T.setAttr(l, 'ct', '10m?'), 'step read "Read it"   by: clerk  ct: 10m?   # every time');
    assert.equal(T.setAttr(l, 'ct', ''), 'step read "Read it"   by: clerk   # every time'); assert.equal(T.setName(l, 'Say "hi"'), 'step read "Say \'hi\'"   by: clerk  ct: 5m   # every time'); assert.equal(T.setId('role a "A"\nstep b "B" by: a\nb -> c', 'a', 'x'), 'role x "A"\nstep b "B" by: x\nb -> c');
    assert.equal(T.setHeader('title: A   # its name\nunit: bill', 'title', 'B'), 'title: B   # its name\nunit: bill');
  },
  'two people on one text: both changes stay, and a clash is said'() {
    const base = 'one\ntwo\nthree\nfour'; assert.deepEqual(T.merge(base, 'one\n2\nthree\nfour', 'one\ntwo\nthree\nfour\nfive'), { text: 'one\n2\nthree\nfour\nfive', clash: false }); assert.equal(T.merge(base, 'one\n2\nthree\nfour', 'one\nzwei\nthree\nfour').clash, true);
  },
  'a pasted file keeps every line, also its notes and open questions'() {
    const files = fs.readdirSync(folder).filter(d => fs.statSync(path.join(folder, d)).isDirectory()).flatMap(d => fs.readdirSync(path.join(folder, d)).filter(f => f.endsWith('.flow')).map(f => path.join(folder, d, f))); assert(files.length > 50);
    for (const f of files) { const text = fs.readFileSync(f, 'utf8'), u = T.unpack(text); assert.equal(u.files[u.main].trim(), text.trim(), path.relative(folder, f)); }
    const notes = '# ask: is the list in returns.flow still right?\n# note: nobody said who packs on Sundays', said = T.unpack(`Here is the map.\n\n${ORDER}\n${notes}\n\nTell me what is wrong.`); assert(said.files[said.main].includes(notes)); assert.doesNotMatch(said.files[said.main], /Here is|Tell me/); assert.equal(Object.keys(said.files).length, 1);
    const bent = T.unpack('title: T\nstep a \u201cOne\u201d note: "x y"\nstep b "Two" role: "\u201cjust so\u201d"\nend c \u201cDone\u201d\na -> b "it" channel: "\u201cnow\u201d"\nb -> c'), g = parse(bent.files[bent.main], []); assert.deepEqual([g.nodes[0].name, g.nodes[0].a.note, g.nodes[1].a.role, g.nodes[2].name, g.links[0].a.channel], ['One', 'x y', '\u201cjust so\u201d', 'Done', '\u201cnow\u201d']);
  },
  'a map is found in a pasted chat answer'() {
    const u = T.unpack(`Sure! Here is today:\n\n\`\`\`flow\n# today.flow\n${ORDER.replace('unit: order', 'unit: order\nstate: as-is')}\n\`\`\`\nand my proposal:\n\`\`\`\n${ORDER.replace('unit: order', 'unit: order\nstate: proposed')}\n\`\`\`\nHope it helps.`);
    assert.equal(Object.keys(u.files).length, 2); assert.equal(parse(u.files[u.main]).state, 'proposed'); assert.equal(parse(u.files[u.before]).state, 'as-is');
  },
  // ---- what an agent does with a map ----
  'an edit replaces exact text that stands there once, or says what is wrong'() {
    const m = map(ORDER), good = A.revise(m, { edits: [{ old_text: 'ct: 5m', new_text: 'ct: 2m' }] }); assert.deepEqual(good.wrong, []); assert.match(good.next.files['map.flow'], /ct: 2m/); assert.match(m.files['map.flow'], /ct: 5m/, 'the old version stays');
    assert.match(A.revise(m, { edits: [{ old_text: 'by: clerk', new_text: 'by: x' }] }).wrong[0], /stands there 2 times/); assert.match(A.revise(m, { edits: [{ old_text: 'nowhere', new_text: '' }] }).wrong[0], /not there/);
    assert.deepEqual(A.revise(m, { files: { 'spare.flow': 'title: Spare' } }).loose, ['spare.flow']);
  },
  'an agent that calls a function from memory is understood, or hears in words what fits'() {
    const text = description => ({ type: 'string', description }), open = { properties: { files: { type: 'object', additionalProperties: { type: 'string' }, description: 'Names to texts' }, main: text('The main map'), before: text('The version before'), list: { type: 'array', description: 'Small changes' }, view: { type: 'string', enum: ['now', 'before'], description: 'Which one' } }, required: ['files'] }, f = x => A.fit(open, x, { files: ['string'], before: ['object'] });
    assert.deepEqual(f({ files: { a: 'x' }, main: null, before: { a: 'y' }, list: { old: 1 }, view: 'NOW ' }), { q: { files: { a: 'x' }, before: { a: 'y' }, list: [{ old: 1 }], view: 'now' }, note: '' });
    assert.deepEqual(f('the text').q, { files: 'the text' }); assert.deepEqual(f({ text: 'x' }), { q: { files: 'x' }, note: 'There is no text here, so it was taken as files. This function takes files, main, before, list and view.' });
    const odd = f(JSON.parse('{"files":"x","title":"y","__proto__":{"main":"z"}}')); assert.deepEqual(odd.q, { files: 'x' }); assert.match(odd.note, /^There is no title or __proto__ here\. /);
    assert.equal(f().error, 'Give files (an object). Names to texts.'); assert.match(f({ main: 'x', title: 'y' }).error, /^Give files .* There is no title here\./); assert.equal(f({ files: ['x'] }).error, 'Give files in another way (an object). Names to texts.');
    assert.match(f({ files: { a: 5, b: 'x' } }).error, /^In files, a has to be text\./); assert.equal(f({ files: 'x', view: 'later' }).error, 'view is one of now or before.'); assert.match(f({ files: 'x', main: {} }).error, /^Give main in another way \(text\)/); assert.equal(f({ files: 'x', main: 7 }).q.main, '7');
    assert.deepEqual(A.fit({ properties: {} }, { who: 1 }), { q: {}, note: 'There is no who here. This function takes no input.' }); assert.deepEqual(A.fit({ properties: {} }, 'hello'), { q: {}, note: '' });
  },
  'the earlier version of a map is one of the files, a text, or a version of its own with the same names'() {
    const was = ORDER, now = ORDER.replace('ct: 5m', 'ct: 2m'), told = q => { const { after, before, error } = A.bring(q); return error || [after.main, before && before.main, before ? A.changes(before, after).changes.length : 0]; };
    assert.deepEqual(told({ files: { 'map.flow': now, 'old.flow': was }, before: 'old.flow' }), ['map.flow', 'old.flow', 1]); assert.deepEqual(told({ files: { './map.flow': now }, main: './map.flow', before: was }), ['map.flow', 'map.flow', 1]);
    assert.deepEqual(told({ files: { 'a.flow': now }, before: { files: { 'a.flow': was }, main: 'a.flow' } }), ['a.flow', 'a.flow', 1]); assert.deepEqual(told({ files: { 'a.flow': now }, before: { 'a.flow': was } }), ['a.flow', 'a.flow', 1]); assert.deepEqual(told({ files: now }), ['map.flow', null, 0]);
    assert.deepEqual(told({ files: { 'map.flow': now.replace('unit: order', 'unit: order\nbaseline: ./old.flow'), 'old.flow': was } }), ['map.flow', 'old.flow', 1], 'the map itself says which one');
    // a map inside that only one of them brings is the same in both
    const inner = { 'in.flow': ORDER }, deep = t => t.replace('step pack "Pack it"', 'step pack "Pack it" drill: ./in.flow'), r = A.bring({ files: { 'map.flow': deep(now), ...inner }, before: { 'map.flow': deep(was) } }); assert.deepEqual(Object.keys(r.before.files).sort(), ['in.flow', 'map.flow']); assert.equal(A.changes(r.before, r.after).changes.length, 1);
    // a box of a flowchart that is called something else is the same step
    const chart = 'flowchart LR\n  A([Order]) --> B[Pack it]\n  B --> C([Sent])'; assert.deepEqual(told({ files: chart.replace('Pack it', 'Pack it well'), before: chart }), ['map.flow', 'map.flow', 1]); assert.deepEqual(told({ files: { 'b.mmd': chart.replace('Pack it', 'Pack it well'), 'a.mmd': chart }, before: 'a.mmd' }), ['b.mmd', 'a.mmd', 1]);
    assert.match(told({ files: { 'map.flow': now }, before: 'old.flow' }), /^There is no file old\.flow in files\. For before, give /); assert.match(told({ files: { 'map.flow': now }, main: 'x.flow' }), /^There is no file x\.flow/); assert.match(told({ files: {} }), /^Give the text of the map/); assert.match(told({ files: now, before: {} }), /^Give the text of the earlier version/);
  },
  'every repair is made, one after the other, and a name is looked for before a line is made for it'() {
    const m = map(ORDER.replace('role clerk', 'rol clerk').replace('step read', 'stpe read').replace('by: clerk ct: 5m', 'by: clrk ct: 5m').replace('p: 80%', 'p: 80').replace('read -> ok', 'raed -> ok')), r = A.repair(m);
    assert.equal(r.files['map.flow'], ORDER); assert.equal(r.made.length, 5); assert.notEqual(m.files['map.flow'], ORDER, 'what was handed in stays as it was'); assert.deepEqual(A.repair(map(ORDER)).made, []);
    assert.match(A.repair(map(ORDER.replace('role clerk "Clerk"\n', ''))).files['map.flow'], /role clerk "Clerk"/, 'somebody who is nowhere gets a line');
  },
  'a map pasted in another way of writing stays whole, says one thing about each block, and one press repairs it'() {
    const yaml = `title: Refund a customer\n\nagent checker "Refund checker"\n  runtime: Claude Code\n  model: Claude Opus\n  tools:\n    - web browser\n    - files\n  how: Is it paid? Is it within 30 days?\n  limits: never pays\nperson dana "Dana"\n\nstep look "Look it up"\n  by: checker\n  ct: 4m\n  next: ok\n\ngate ok "Refund it?"\n  yes: pay\n  no: told\n\nstep pay "Send the money"\n  by: dana\n  ct: 5m\n  next: done\n\nend done "Money is back"\nend told "Told why not"\ntrigger ask "A customer asks"\nask -> look\n`;
    const lines = `Agents:\n- agent: Refund checker (Claude Code, Claude Opus)\n- person: Dana\n\nSteps:\n1. trigger: A customer asks\n2. step: Look it up by: Refund checker ct: 4 min\n3. gate: Refund it?\n4. step: Send the money by: Dana ct: 5 min\n5. end: Money is back\n6. end: Told why not\n\nFlow:\nA customer asks -> Look it up -> Refund it?\nRefund it? -> Send the money: yes (70%)\nRefund it? -> Told why not: no (30%)\nSend the money -> Money is back\n`;
    for (const text of [yaml, lines]) {
      const u = T.unpack(`Sure, here is the map you asked for.\n\n${text}\nI guessed: the times are not from you.`), m = { files: u.files, main: u.main }, all = text.split('\n').filter(l => l.trim() && !/^\w+:$/.test(l)); assert.deepEqual(Object.keys(u.files).length, 1); assert.deepEqual(all.filter(l => !u.files[u.main].includes(l.trim())), []); assert.doesNotMatch(u.files[u.main], /Sure, here|I guessed/);
      const r = A.repair(m), next = { files: r.files, main: u.main }, { lv } = A.load(next); assert.deepEqual(A.findings(next).filter(x => x.level === 'error'), [], r.files[u.main]);
      assert.deepEqual([lv.g.nodes.map(n => n.name).sort(), lv.g.links.length, lv.g.nodes.find(n => n.kind === 'agent').a.runtime, lv.R.main.end.name], [['A customer asks', 'Dana', 'Look it up', 'Money is back', 'Refund checker', 'Refund it?', 'Send the money', 'Told why not'], 5, 'Claude Code', 'Money is back'], r.files[u.main]);
    }
    assert.deepEqual(A.unreadable(map(yaml)).map(x => [x.line, x.text]), [[4, 'These 7 lines belong to “Refund checker” above. All of it goes on one line.'], [14, 'These 3 lines belong to “Look it up” above. All of it goes on one line.'], [19, 'These 2 lines belong to “Refund it?” above. All of it goes on one line.'], [23, 'These 3 lines belong to “Send the money” above. All of it goes on one line.']]);
  },
  'what changed is given as data, with the time before and after'() {
    const c = A.changes(map(ORDER), map(ORDER.replace('ct: 10m wait: 1h', 'ct: 10m'))); assert.equal(c.changes.length, 1); assert.deepEqual([c.changes[0].change, c.changes[0].id, c.changes[0].line], ['changed', 'pack', 8]); assert(c.before.one_run.minutes - c.after.one_run.minutes > 60);
  },
  'each change names the thing itself, the keys that differ and their values, also inside a step and around the steps'() {
    const now = example('newsletter', 'newsletter.flow'), c = A.changes(example('newsletter', 'today.flow'), now).changes, at = (what, id) => c.find(x => x.what === what && x.id === id), job = at('agent', 'checker');
    assert.deepEqual([job.shown_on, job.from.tools, job.to.tools, job.from.instructions], ['check', 'files (read only)', 'web browser, web search, files (read only)', null]); assert.match(now.files['newsletter.flow'].split('\n')[job.line - 1], /^agent checker /);
    assert.deepEqual([at('step', 'check').from, at('step', 'check').to, at('link', 'right|rework|write').to, at('map').to], [{ ct: '2m' }, { ct: '4m' }, { p: '30%' }, { state: 'proposed' }]);
    const zone = 'zone here "This computer" kind: local\n', a = map(zone + OUTER, { 'write.flow': INNER }), b = map(zone.replace('local', 'cloud region: eu') + OUTER.replace('unit: question', 'unit: email'), { 'write.flow': INNER.replace('"Write it" by: writer ct: 3m', '"Write a draft" by: writer ct: 1m').replace('title: Write the answer', 'title: Write') });
    assert.deepEqual(A.changes(a, b).changes.map(x => [x.what, x.id, x.inside, x.from, x.to, x.file]), [['step', 'write/text', ['Write the answer'], { name: 'Write it', ct: '3m' }, { name: 'Write a draft', ct: '1m' }, 'write.flow'], ['map', undefined, undefined, { unit: 'question' }, { unit: 'email' }, 'map.flow'],
      ['zone', 'here', undefined, { kind: 'local', region: null }, { kind: 'cloud', region: 'eu' }, 'map.flow'], ['map', undefined, ['Write the answer'], { title: 'Write the answer' }, { title: 'Write' }, 'write.flow']]);
    // what makes a change less safe is said apart, for the person who decides and for the agent that asks
    const safe = map(ORDER.replace(/^(step pack .*)$/m, '$1  limits: "never ships"')); assert.deepEqual(A.changes(map(ORDER), safe).risks, []); assert.match(A.changes(safe, map(ORDER)).risks.join(), /limit gone: .never ships. \(/);
    assert.deepEqual(A.changes(a, a).changes, []); assert.deepEqual(A.changes(map(ORDER), map(zone + ORDER)).changes.map(x => [x.change, x.text]), [['added', 'This computer (zone)']]);
  },
  // ---- the page ----
  'the page is one file that loads nothing, and its tools give the same answers in a browser'() {
    const { page, engine, examples } = require('./bundle.js'), html = page(); assert.doesNotMatch(html, /<(script|link|img|iframe)[^>]+(src|href)="?(https?:)?\/\//i); assert.doesNotMatch(html, /<!--(STYLE|DATA|ENGINE|APP)-->/);
    for (const [, code] of html.matchAll(/<script(?: id="\w+")?>([\s\S]*?)<\/script>/g)) new vm.Script(code);
    const box = vm.createContext({}); vm.runInContext(engine() + ';globalThis.FF = FF;', box); const m = map(OUTER, { 'write.flow': INNER }), same = f => JSON.stringify(f);
    assert.equal(vm.runInContext(`JSON.stringify(FF('api').journey(FF('api').load(${same(m)}).lv))`, box), same(A.journey(A.load(m).lv))); assert.equal(vm.runInContext(`JSON.stringify(FF('api').findings(${same(m)}))`, box), same(A.findings(m)));
    for (const e of examples()) { assert.deepEqual(A.load(e.after).errors, [], e.id); assert(e.now, `${e.id} has no time to show`); }
    // whoever copies the command line, as the skill does, finds everything the page needs by following its requires
    const has = new Set(), follow = f => { if (has.has(f)) return; has.add(f); for (const m of fs.readFileSync(path.join(__dirname, f + '.js'), 'utf8').matchAll(/require\('\.\/([\w-]+)\.js'\)/g)) follow(m[1]); }; follow('cli');
    for (const [, n] of engine().matchAll(/^"([\w-]+)"\(module, exports, require\) \{$/gm)) assert(has.has(n), `cli.js does not lead to ${n}.js`);
  },
  async 'a link holds a whole map, and one that lost a part of itself on the way is noticed'() {
    const { write, read } = require('./link.js'), { link } = require('./play.js'), T = require('./text.js'), tidy = m => Object.fromEntries(Object.entries(m.files).map(([f, t]) => [f, t.trim()]));
    for (const [dir, after, before] of [['supplier-bills', 'proposed.flow', 'today.flow'], ['garage-approvals', 'proposed.flow', 'today.flow'], ['bug-reports', 'today.flow']]) {
      const m = N.pack(example(dir, after), before && example(dir, before)), code = await write(m), back = T.unpack(await read(code)); assert.match(code, /^[\w-]+$/); assert(code.length < encodeURIComponent(T.oneText(m)).length / 2, dir);
      assert.deepEqual(tidy(back), tidy(m), dir); assert.equal(back.main, m.main); assert.equal(!!back.before, !!before);
      for (const bad of ['', code.slice(0, -1), code.slice(0, 900), code.slice(0, 300) + (code[300] === 'x' ? 'y' : 'x') + code.slice(301), encodeURIComponent('title: T')]) assert.equal(await read(bad), null, `${dir}: ${bad.length} of ${code.length} letters`);
    }
    const odd = 'title: "\u05e7\u05d1\u05dc\u05d4 \u{1f9fe} 100% & more"\n'; assert.equal(await read(await write(odd)), odd); assert.equal(await read(await write('a'.repeat(5e6))), null, 'made to fill the memory of its reader');
    const at = f => path.join(__dirname, '../examples/supplier-bills', f), url = await link(at('proposed.flow'), 'https://you.example/live.html#old', { before: at('today.flow') }); assert.match(url, /^https:\/\/you\.example\/live\.html#z=[\w-]+$/); assert(T.unpack(await read(url.split('#z=')[1])).before);
  },
  'where no script runs, a page shows its map as still pictures'() {
    const { page } = require('./bundle.js'), still = html => html.match(/document\.write\('<!--'\)[^\n]*<\/script>([\s\S]*?)-->/)[1];
    const start = { after: map(ORDER), before: map(ORDER.replace(/ct: \d+m/, 'ct: 45m')) }, all = still(page({ title: 'T', start })), one = still(page({ title: 'T', start: { after: start.after } })); assert.equal((all.match(/<svg /g) || []).length, 2); assert.equal((one.match(/<svg /g) || []).length, 1);
    for (const n of parse(ORDER).nodes.filter(n => n.kind === 'step')) assert(one.includes(n.name.split(' ')[0]), n.name); assert.match(all, /This is a still copy/); assert.match(all, /<\/main>\s*<!-- $/, 'nothing in it ends the comment early'); assert.doesNotMatch(all, /<(animate|script)/);
    for (const none of [page(), page({ start: { after: map('') } })]) assert.doesNotMatch(still(none), /<svg/); assert.doesNotMatch(page({ live: { main: 'a.flow', state: { after: map(ORDER) } } }), /id="still"/);
    const first = page({ title: 'T', start }).match(/<script>([^\n]*)<\/script>\n<main id="still">/)[1], wrote = more => { let out = ''; vm.runInNewContext(first, { document: { write: t => { out += t; } }, ...more }); return out; };
    assert.equal(wrote(), '<!--'); assert.equal(wrote({ RegExp: function () { throw new SyntaxError('look back'); } }), '', 'a browser too old for the page keeps the pictures');
  },
  'what stands at an edge of the window leaves room for the keyboard of an iPhone, and nothing needs a browser of this year'() {
    const css = fs.readFileSync(path.join(__dirname, '../play/style.css'), 'utf8'), edge = css.match(/[^{}]+\{[^{}]*\}/g).filter(r => /position:fixed|\ndialog\{.*max-height/.test(r)); assert(edge.length > 2); for (const r of edge) assert.match(r, /var\(--below\)/, r.slice(0, 90));
    const late = require('./bundle.js').page().match(/Promise\.withResolvers|Array\.fromAsync|\.(union|intersection|difference|isSubsetOf|isSupersetOf|isDisjointFrom)\(|\.(values|keys|entries)\(\)\.(map|filter|some|every|find|forEach|reduce|flatMap|toArray|take|drop)\(|light-dark\(|@starting-style|field-sizing/g); assert.equal(late, null, `Safari 16.4 does not know ${late}`);
  },
  async 'the page on this computer opens only with its key, writes only files of its map, and hears of every change'() {
    const { serve } = require('./play.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), at = f => path.join(dir, f), s = (fs.writeFileSync(at('map.flow'), ORDER), serve(at('map.flow'), { port: 4700 }));
    try {
      const url = new URL(await s.ready), ask = (p, { method = 'GET', body, origin = url.origin } = {}) => new Promise((ok, no) => { const q = http.request(new URL(p, url.origin), { method, headers: body ? { origin, 'content-type': 'application/json' } : {} }, r => { let t = ''; r.on('data', d => { t += d; }); r.on('end', () => ok({ code: r.statusCode, text: t })); }); q.on('error', no); q.end(body && JSON.stringify(body)); });
      const save = (body, more) => ask(url.pathname + 'save', { method: 'POST', body, ...more }).then(r => r.code), next = ORDER.replace('ct: 5m', 'ct: 2m');
      assert.equal((await ask('/')).code, 404); assert.equal((await ask(url.pathname)).code, 200);
      assert.equal(await save({ files: { 'map.flow': next }, was: { 'map.flow': ORDER } }, { origin: 'http://example.com' }), 403, 'another site cannot write');
      assert.equal(await save({ files: { '../out.flow': 'x' } }), 403); assert.equal(await save({ files: { 'notes.txt': 'x' } }), 403); assert.equal(await save({ files: { 'map.flow': next }, was: { 'map.flow': 'something old' } }), 409, 'what somebody else wrote meanwhile is not lost');
      assert.equal(fs.readFileSync(at('map.flow'), 'utf8'), ORDER); assert.equal(await save({ files: { 'map.flow': next }, was: { 'map.flow': ORDER } }), 200); assert.equal(fs.readFileSync(at('map.flow'), 'utf8'), next);
      const heard = new Promise((ok, no) => { const q = http.get(new URL(url.pathname + 'events', url.origin), r => { let t = ''; r.on('data', d => { t += d; if (t.includes('ct: 7m')) { q.destroy(); ok(); } }); }); q.on('error', e => (e.code === 'ECONNRESET' ? 0 : no(e))); setTimeout(() => no(new Error('no news of the change')), 5000).unref(); });
      setTimeout(() => fs.writeFileSync(at('map.flow'), ORDER.replace('ct: 5m', 'ct: 7m')), 60); await heard;
    } finally { s.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  },
  'a step that only takes another time is a change, and an id can be any word'() {
    const odd = ORDER.replace(/\bpack\b/g, 'constructor').replace(/\bclerk\b/g, 'toString'), D = N.compare(level(ORDER.replace('Pack it', 'Fold it')), level(ORDER.replace('Pack it', 'Fold it').replace('ct: 10m', 'ct: 4m')));
    assert.deepEqual(Story.change(D).map(b => [b.id, b.mark, b.effect, b.lines]), [['pack', 'changed', '10 min → 4 min', []]]);
    const E = N.compare(level(ORDER), level(odd)); assert.deepEqual(Story.change(E).map(b => [b.id, b.mark]), [['read', 'changed'], ['pack', 'removed'], ['constructor', 'added']]);
    const told = t => Story.itinerary(level(t)); assert.deepEqual(told(odd), told(ORDER));
  },
  'nothing is said about a month when nobody knows how often each way is taken'() {
    const month = ORDER.replace('unit: order', 'unit: order\nvolume: 100 orders a month'), open = month.replace(/ p: [28]0%/g, ''), quick = t => t.replace('ct: 5m', 'ct: 2m');
    const known = Story.headline(level(quick(month)), level(month)), not = Story.headline(level(quick(open)), level(open));
    assert.match(known.gain, /^Frees about .* a month$/); assert.equal(known.month.n, 100); assert.match(not.gain, /^Frees 3 min .*of people's work per order$/); assert.equal(not.month, null); assert.match(not.about, /^for one of 2 ways; nobody knows/);
  },
  'what is won is "at least" or "up to" as long as only one of the two versions has the time of a step'() {
    const month = ORDER.replace('unit: order', 'unit: order\nvolume: 100 orders a month'), quick = month.replace('ct: 5m', 'ct: 2m'), slow = month.replace('ct: 5m', 'ct: 9m'), open = t => t.replace(' ct: 10m', ''), gain = (a, b) => Story.headline(level(b), level(a)).gain;
    assert.match(gain(month, quick), /^Frees about \d/); assert.match(gain(open(month), open(quick)), /^Frees about \d/, 'a time that is missing in both counts for nothing between them');
    assert.match(gain(open(month.replace('ct: 5m', 'ct: 40m')), month), /^Frees at least \d/); assert.match(gain(open(month), month), /^Takes up to \d+ more hours/); assert.equal(Story.headline(level(month), level(open(month))).odd, '“Pack it”');
    assert.match(gain(month, open(month)), /^Frees up to \d/); assert.match(gain(month, open(month.replace('ct: 5m', 'ct: 40m'))), /^Takes at least \d+ more hours/);
    assert.equal(gain(open(month), quick.replace(' ct: 2m', '')), '', 'nobody can say when each version lacks another time');
    const m = Story.headline(level(open(slow)), level(month)).month; assert.match(m.before, /^\d+ hours$/); assert.match(m.after, /^\d+\+ hours$/);
  },
  'work that no longer gets lost comes before the hours that a change frees'() {
    const month = ORDER.replace(/^pack back .*\n/m, '').replace('unit: order', 'unit: order\nvolume: 100 orders a month').replace('p: 80%', 'p: 60%').replace('p: 20%', 'p: 40%'), some = month.replace('p: 60%', 'p: 90%?').replace('p: 40%', 'p: 10%?'), none = month.replace(/^(end no|ok -> no) .*\n/gm, '').replace('p: 60%', 'p: 100%'), few = month.replace('p: 60%', 'p: 62%').replace('p: 40%', 'p: 38%').replace('ct: 5m', 'ct: 2m'), open = month.replace(/ p: [46]0%/g, '');
    const h = (a, b) => Story.headline(level(b), level(a));
    assert.equal(Story.headline(level(month)).lost, '40% of orders end as “Told no”'); assert.equal(Story.headline(level(open)).lost, 'Nobody knows how many end as “Told no”'); assert.equal(Story.headline(level(none)).lost, '');
    const x = h(month, some); assert.deepEqual([x.first, x.kept], Array(2).fill('“Told no”: 40% of orders → about 10%')); assert.match(x.gain, /^Takes about \d+ more hours/, 'more gets done, so there is more to do');
    assert.equal(h(month, none).first, '“Told no”: 40% of orders → none'); assert.equal(h(none, month).first, '“Told no”: none → 40% of orders'); assert.equal(h(open, none).kept, '“Told no”: nobody knows how often → none');
    const y = h(month, few); assert.equal(y.first, y.gain, 'two points are not the news'); assert.equal(y.kept, '“Told no”: 40% of orders → 38%'); assert.equal(h(month, month).first, '');
    assert.deepEqual([[month, some], [month, none], [none, month], [month, month], [month, month.replace('ct: 5m', 'ct: 2m')], [month.replace('ct: 5m', 'ct: 2m'), month], [month, month.replace('ct: 10m wait: 1h', 'ct: 10m wait: 20m')]].map(p => h(...p).short), ['40% lost → about 10%', '40% lost → none', '', '', '1 h 15 min → 1 h 12 min', '', '1 h 15 min → 35 min'], 'a card in a list shows no number that is no gain');
    assert.deepEqual([month, none, open].map(t => A.times(level(t)).dropped), [.4, 0, null]);
    // where nothing gets lost and nobody has less to do, the end that more or fewer of them come to is the news
    const kind = t => t.replace('status: dropped', 'status: done'); assert.deepEqual([h(kind(month), kind(some)).kept, h(kind(month).replace(/ ct: \d+m/g, ''), kind(some).replace(/ ct: \d+m/g, '')).first], ['', '“Sent”: 60% of orders → about 90%']);
    assert.deepEqual([[43200, 43201], [240, 239], [240, 230], [10, 10.4], [10, 11]].map(p => Story.even(...p)), [true, true, false, true, false]);
    const two = month.replace('end no "Told no" status: dropped', 'end no "Told no" status: dropped\nend lost "Lost" status: dropped').replace('p: 40%', 'p: 30%\nok -> lost "gone" p: 10%'); assert.equal(h(two, none).kept, 'Never finished: 40% of orders → none');
  },
  'a lead and those it gives work to are told apart from who only comes next'() {
    const files = Object.fromEntries(['proposed.flow', 'today.flow'].map(f => [f, example('trip-plans', f).files[f]])), at = main => A.load({ main, files }).lv, now = at('proposed.flow'), who = l => Object.fromEntries(team(l).map(t => [t.at, t]));
    const T = who(now); assert.deepEqual(T.lead.crew, ['routes', 'beds', 'days', 'checker']); assert.deepEqual(['routes', 'beds', 'days', 'checker', 'lead', 'adviser'].map(k => T[k].boss), ['lead', 'lead', 'lead', 'lead', undefined, undefined]); assert.deepEqual(T.routes.crew, []);
    const D = N.compare(at('today.flow'), now), both = who(D); assert.deepEqual(both.lead.crew, T.lead.crew);
    const stops = Story.journey(now, now.R.main), tells = id => Story.tell(stops.find(s => s.id === id), 'trip');
    assert.ok(tells('split').includes('Gives work to Route finder, Bed finder and Day planner at the same time')); assert.ok(!tells('split').some(l => /^Goes on in/.test(l))); assert.ok(tells('join').includes('Gives work to Trip checker')); assert.ok(!['brief', 'fly', 'check', 'read'].some(id => tells(id).some(l => /Gives work/.test(l))));
    // what is new about the lead is told before the first of its steps
    const beats = Story.change(D), of = id => beats.find(b => b.id === id).lines, ids = beats.map(b => b.id); assert.equal(ids.indexOf('lead') + 1, ids.indexOf('split')); assert(ids.indexOf('lead') >= 0);
    // three arrows with the same words are one line, and two files of one name say where they stand
    assert.equal(of('split').filter(l => l === 'Does: brief → brief, towns').length, 1); assert.ok(of('sleep').includes('Follows the instructions drafts/agents/bed-finder.md, not the instructions setup/agents/bed-finder.md')); assert.ok(of('check').includes('Follows the instructions trip-checker.md'));
    const F = l => facts(l.g).beds, shown = Story.beside(F(now), F(at('today.flow')), 'links').map(([l, m]) => [l.name, m]); assert.deepEqual(shown, [['setup/agents/bed-finder.md', 'removed'], ['drafts/agents/bed-finder.md', 'added']]); assert.equal(F(now).links[0].name, 'bed-finder.md');
  },
  'on a map of a change every tile says its news once, and the narrow column beside a lead stays short'() {
    for (const dir of ['trip-plans', 'garage-approvals', 'bug-reports']) {
      const files = Object.fromEntries(['proposed.flow', 'today.flow'].map(f => [f, example(dir, f).files[f]])), [a, b] = ['today.flow', 'proposed.flow'].map(main => A.load({ main, files }).lv), D = N.compare(a, b); let seen = 0;
      for (const portrait of [false, true]) {
        const { svg, report } = N.draw(D, { portrait, bare: true, motion: false }), tiles = svg.split('<g class="ff-node').slice(1).map(g => [...g.matchAll(/<text[^>]*>(.*?)<\/text>/gs)].map(m => m[1].replace(/<[^>]+>/g, '')).join(' '));
        for (const t of tiles) for (const [, w] of t.matchAll(/now “([^”]+)”/g)) { seen++; assert.equal(t.split(w).length, 2, `${dir}: ${t}`); }
        if (dir === 'trip-plans' && portrait) { const [, y0, , y1] = report.box.lead.all; assert(y1 - y0 < 280, `${y1 - y0} high`); }
      }
      assert(seen > 1, dir);
    }
  },
  'whose work it is: what people save adds up with the times on the page'() {
    const at = f => A.load(example('newsletter', f)).lv, a = at('today.flow'), b = at('newsletter.flow'), r = lv => { const h = Story.hands(lv); return [Math.round(h.all), Math.round(h.people)]; };
    assert.deepEqual([r(a), r(b)], [[72, 45], [49, 15]]); assert.equal(Story.headline(b, a).gain, 'Frees 30 min of people\'s work per issue'); assert.deepEqual([a, b].map(lv => A.times(lv).one_run.work_by_people), [45, 15]);
    // a map inside counts with the part of it that people do, and what goes on meanwhile takes no time of its own
    const inner = 'title: Pack\nrole clerk "Clerk"\nagent box "Box finder"\nstep find "Find a box" by: box ct: 3m\nstep fill "Fill it" by: clerk ct: 6m\nfind -> fill "box"', deep = level(ORDER.replace('step pack "Pack it" by: clerk ct: 10m wait: 1h', 'step pack "Pack it" by: clerk drill: ./in.flow'), { 'in.flow': inner }), h = Story.hands(deep); assert.equal(Math.round(h.all - h.people), 3);
    const side = level(ORDER + '\nagent bot "Bot"\nstep note "Write it down" by: bot ct: 2m\nread -> note "order"\nnote -> sent "note"\n'); assert.equal(Story.hands(side).all, Story.hands(level(ORDER)).all); assert.equal(Story.hands(side).people, Story.hands(side).all);
  },
  'with several ways the hours that a change frees are an average, and say so'() {
    const flat = ORDER.replace(/^pack back .*\n/m, ''), more = flat.replace('ct: 5m', 'ct: 9m'), one = ORDER.replace(/^ok -> no .*\n/m, '').replace(' p: 80%', '').replace(/^end no .*\n/m, ''), gain = (x, y) => Story.headline(level(y), level(x)).gain;
    assert.match(gain(more, flat), /^Frees 4 min of people's work per order on average$/); assert.match(gain(flat, more), /^Takes 4 min more of people's work per order on average$/); assert.doesNotMatch(gain(one.replace('ct: 5m', 'ct: 9m'), one), /average/);
    for (const { code } of Tongue.LANGUAGES) if (code !== 'en') speak(code, () => assert.doesNotMatch(gain(more, flat), /Frees|people/, code));
  },
  'somebody without limits is said to have none, and limits that nobody knows are not said to be there'() {
    const v = more => level(`agent checker "Fact checker" ${more}\nstep check "Check every fact" by: checker ct: 2m\nend ok "Done"\ncheck -> ok`), told = (a, b) => Story.change(N.compare(v(a), v(b))).flatMap(t => t.lines);
    assert.deepEqual(['none', ' Unknown ', 'never pays'].map(t => Story.bounds(t)), ['No limits', 'Limits unknown', 'Limits: never pays']); assert.deepEqual(['de', 'he'].map(c => speak(c, () => Story.bounds('none'))), ['Keine Grenzen', 'בלי הגבלות']);
    assert.deepEqual([['limits: "never pays"', 'limits: none'], ['limits: "never pays"', ''], ['limits: none', ''], ['', 'limits: none'], ['limits: none', 'limits: "never pays"'], ['limits: "never pays"', 'limits: unknown']].map(p => told(...p)), [['Has no limits any more'], ['Has no limits any more'], [], ['No limits'], ['Limits: never pays'], ['Limits unknown']]);
    assert(Story.change(N.compare(level(ORDER), level(ORDER.replace('role clerk "Clerk"', 'role clerk "Clerk"\nagent packer "Packer" limits: none').replace('step pack "Pack it" by: clerk', 'step pack "Pack it" by: packer')))).some(t => t.lines.includes('No limits')), 'also of somebody new');
  },
  'the page compares the way that most of them take now with the same way before, not with another one'() {
    // today two in ten are out of stock and wait for three days, tomorrow eight in ten for one
    const t = (p, wait) => ORDER.replace(/^pack back .*\n/m, '').replace('end no "Told no" status: dropped', `step buy "Buy it" by: clerk ct: 5m wait: ${wait}`).replace('ok -> no "no" p: 20%', `ok -> buy "no" p: ${p}%\nbuy -> pack "what was missing"`).replace('p: 80%', `p: ${100 - p}%`), a = level(t(20, '3d')), b = level(t(80, '1d'));
    const h = Story.headline(b, a); assert.deepEqual([h.was, h.now], ['3 days 1 h', '1 day 1 h']); const { before, after } = A.changes(map(t(20, '3d')), map(t(80, '1d'))); assert.deepEqual([before, after].map(x => x.one_run.minutes), [4400, 1520]);
    assert.equal(N.compare(a, b).before.main.end.id, 'sent'); assert.equal(a.R.main.total, 75, 'the way that most of them took is another one');
  },
  'where 100 of them end, before and after, adds up to 100'() {
    const flat = ORDER.replace(/^pack back .*\n/m, ''), at = (a, b) => Story.outcomes(level(b), level(a)), p = (yes, no) => flat.replace('p: 80%', `p: ${yes}`).replace('p: 20%', `p: ${no}`), sum = (l, k) => l.reduce((s, x) => s + x[k], 0);
    assert.deepEqual(at(flat, p('90%', '10%')).map(x => [x.id, x.status, x.before, x.after, x.mark]), [['sent', 'done', 80, 90, ''], ['no', 'dropped', 20, 10, '']]);
    const three = flat.replace('end no', 'end late "Too late" status: aside\nend no').replace('p: 80%', 'p: 33.4%').replace('ok -> no "no" p: 20%', 'ok -> no "no" p: 33.3%\nok -> late "late" p: 33.3%'), x = at(flat, three);
    assert.deepEqual(x.map(r => [r.id, r.before, r.after, r.mark]), [['sent', 80, 34, ''], ['late', 0, 33, 'added'], ['no', 20, 33, '']]); assert.deepEqual([sum(x, 'before'), sum(x, 'after')], [100, 100]); assert.deepEqual(at(three, flat).map(r => r.mark), ['', 'removed', '']);
    // another name and another kind of end is news too, and nothing is said while a share is unknown
    const y = at(flat, flat.replace('end no "Told no" status: dropped', 'end no "Told the same day" status: aside'))[1]; assert.deepEqual([y.name, y.was, y.old, y.status, y.before, y.after], ['Told the same day', 'Told no', 'dropped', 'aside', 20, 20]);
    for (const [a, b] of [[flat, flat], [flat, p('unknown', 'unknown')], [p('unknown', 'unknown'), flat]]) assert.deepEqual(at(a, b), []);
    assert.deepEqual(A.changes(map(flat), map(p('90%', '10%'))).where_100_end[1], { id: 'no', name: 'Told no', status: 'dropped', before: 20, after: 10 }); assert(!('where_100_end' in A.changes(map(flat), map(flat))));
  },
  'the change is told in a few stops, and a risk is always one of them'() {
    const told = (a, b) => { const c = Story.chapters(Story.change(N.compare(level(a), level(b)))); return Object.fromEntries(Object.entries(c).map(([k, l]) => [k, l.map(x => x.id).join()]).filter(x => x[1])); };
    const more = ORDER.replace('step read "Read the order"', 'step read "Read and check it"').replace('step pack "Pack it" by: clerk ct: 10m', 'step pack "Pack it" by: clerk ct: 5m').replace('store stock "Stock list"', 'store stock "Live stock list"\nsystem scan "Scanner"').replace('read reads stock', 'read reads stock\npack calls scan').replace('p: 80%', 'p: 85%').replace('p: 20%', 'p: 15%');
    assert.deepEqual(told(ORDER, more), { stops: 'pack', needs: 'scan,stock', minor: 'read,ok' }, 'what they need comes in one go, new things first; a new name and five points are said in passing');
    assert.deepEqual(told(ORDER, ORDER.replace('"Read the order"', '"Read it"')), { stops: 'read' }, 'unless there is nothing else to tell'); assert.deepEqual(told(ORDER, ORDER.replace('p: 80%', 'p: 95%').replace('p: 20%', 'p: 5%')), { stops: 'ok' });
    const few = ORDER.replace('p: 80%', 'p: 91%').replace('p: 20%', 'p: 9%'), scan = t => t.replace('by: clerk ct: 5m', 'by: clerk ct: 4m'); assert.deepEqual(told(few, scan(few.replace('p: 91%', 'p: 98%').replace('p: 9%', 'p: 2%'))), { stops: 'read,ok' }, 'from 9% to 2% is a lot less');
    const signed = ORDER.replace('step pack "Pack it" by: clerk', 'agent packer "Packer" limits: "never ships"\nstep pack "Pack it" by: packer'), free = signed.replace(' limits: "never ships"', '').replace('p: 80%', 'p: 70%').replace('p: 20%', 'p: 30%'), risk = Story.change(N.compare(level(signed), level(free))).find(x => x.risk);
    assert.match(risk.risk.join(), /limit gone: .never ships./); assert(told(signed, free).stops.split(',').includes(risk.id));
    // whoever works with a list lights up together with it
    const list = Story.change(N.compare(level(ORDER), level(more))).find(x => x.id === 'scan'); assert.deepEqual([list.nodes, list.links], [['scan', 'pack'], [linkKey({ from: 'pack', type: 'calls', to: 'scan' })]]);
  },
  'two shares side by side are in one kind of number'() {
    const said = (a, b) => Story.change(N.compare(level(ORDER.replace('p: 80%', `p: ${a}`)), level(ORDER.replace('p: 80%', `p: ${b}`)))).flatMap(x => x.lines);
    assert.deepEqual([['75%', '~70%'], ['80%', '82%?'], ['80%', '80%?'], ['80%?', '~80%'], ['80%', '~80%'], ['80%', 'unknown']].map(x => said(...x)), [['Yes: 75% → about 70% of orders'], ['Yes: 80% → about 82% of orders'], ['Yes: 8 in 10 orders, now an estimate'], ['Yes: 8 in 10 orders, no longer an estimate'], ['Yes: 8 in 10 → about 8 in 10 orders'], ['Yes: 8 in 10 orders → nobody knows how often']]);
  },
  'several shares side by side are in one kind of number, and an end that several ways lead to is told once'() {
    const go = (...ps) => Story.shares(ps); assert.deepEqual([go(.37, .3, .33), go(.8, .2), go(.875, .125), go(.5, .3, .2), go(.8, .125, .075), go(28 / 30, 2 / 30), go(.27, .002), go(.5, null)], [['37%', '30%', '33%'], ['8 in 10', '2 in 10'], ['7 in 8', '1 in 8'], ['half', '3 in 10', '2 in 10'], ['80%', '13%', '8%'], ['93%', '7%'], ['27%', '0.2%'], ['half', '']]);
    assert.deepEqual(Story.shares([.37, .3], 'trip'), ['37% of trips', '30% of trips']); assert.deepEqual(Story.shares([.7, .3], 'trip'), ['7 in 10 trips', '3 in 10 trips']);
    const { R } = A.load(example('plant-shop-inbox', 'proposed.flow')).lv, ends = Story.elsewhere(R, R.main.end.id); assert.deepEqual(ends.map(e => e.way.end.name), ['Answered by the desk', 'Never answered']); assert(R.paths.filter(w => w.end.id === ends[0].way.end.id).length > 1);
    assert(Math.abs(ends.reduce((t, e) => t + e.share, 0) + R.paths.filter(w => w.end.id === R.main.end.id).reduce((t, w) => t + w.share, 0) - 1) < .001); assert.equal(ends[0].way.mass, Math.max(...R.paths.filter(w => w.end.id === ends[0].way.end.id).map(w => w.mass)));
  },
  'the wait and the work of a stop are those of one round, and "before" names only what differs'() {
    const pair = dir => { const files = Object.fromEntries(['proposed.flow', 'today.flow'].map(f => [f, example(dir, f).files[f]])), at = main => A.load({ main, files }).lv; return N.compare(at('today.flow'), at('proposed.flow')); }, stops = D => Object.fromEntries(Story.journeys(D, D.to.R.main).map(s => [s.id, s]));
    // the entry goes back to its writer less often now, but it still lies there for four days each time
    const lots = pair('auction-catalogue'), { read, copy } = stops(lots); assert(read.wait > 6000); assert.deepEqual([Math.round(read.each.wait), Math.round(read.each.ct), read.was], [5760, 3, undefined]); assert(Story.tell(read, 'lot').includes('Waits about 4 days') || Story.tell(read, 'lot').includes('Waits 4 days'));
    assert.deepEqual([copy.turns, copy.each.ct], [1, 1], 'what is done once everything is in is done once, however often it was corrected before'); assert(!Story.tell(copy, 'lot').some(l => /rounds/.test(l)));
    const was = (dir, id) => { const w = stops(pair(dir))[id].was; return [w.other, Math.round(w.ct), Math.round(w.wait)]; }; assert.deepEqual([was('garage-approvals', 'inspect'), was('recruiting-shortlist', 'ring'), was('recruiting-shortlist', 'write')], [[false, 40, 0], [false, 0, 5760], [true, 50, 0]]);
  },
  'a change is told in words that a client knows'() {
    const at = (step, more = '', end = 'done', first = 't starts s') => level(`title: x\nunit: order\nagent bot "Note writer" limits: "sends nothing"\nrole r "Clerk"\ntrigger t "Order comes in"\n${step}\n${more}\nend e "Told" status: ${end}\n${first}\ns -> e`), step = more => at(`step s "Write it" ${more}`);
    const go = (a, b) => { const x = Story.change(N.compare(a, b)).find(b => b.id === 's') || { effect: '', lines: [] }; return [x.effect, ...x.lines]; }, both = (a, b) => go(step(a), step(b));
    // how often it is done stands with the time it takes, and a number that only became a guess has not changed
    assert.deepEqual(both('by: r ct: 3m times: 60', 'by: r ct: ~2h'), ['3 hours → 2 hours', 'Work: 60 × 3 min → about 2 hours']); assert.deepEqual(both('by: r times: 60', 'by: r'), ['', 'Work: 60 times → done once']); assert.deepEqual(both('by: r ct: 4m times: 9 parallel: 3', 'by: r ct: 4m times: 9'), ['12 min → 36 min', 'Work: 9 × 4 min, 3 at once → 9 × 4 min']);
    assert.deepEqual([both('by: r ct: 4m', 'by: r ct: ~4m?'), both('by: r ct: 4m?', 'by: r ct: 4m'), both('by: r ct: 4m', 'by: r ct: ~4m')], [['', 'Work: 4 min, now an estimate'], ['', 'Work: 4 min, no longer an estimate'], ['']]);
    assert.deepEqual(both('by: bot cost: "5 SEK"', 'by: bot cost: "~10 SEK"'), ['', 'Cost: 5 SEK → about 10 SEK'], 'ten crowns are no ten seconds');
    // what a person did is nobody's work any more; a person's time that is missing is said, and an agent's is not
    assert.deepEqual(both('by: r ct: 90m', 'by: bot'), ["1 h 30 min of people's work → none", 'Note writer does it now, not Clerk']); assert.deepEqual(both('by: r ct: 90m', 'by: r'), ['1 h 30 min → no time given']); assert.deepEqual(both('by: bot ct: 90m', 'by: bot'), ['', 'Work: 1 h 30 min → none']);
    // what a step that is new comes after, how long it takes and how long it lies there
    const fresh = more => go(at('step z "Read it" by: r', 'z -> s', 'done', 't starts z').g ? at('', '', 'done', 't starts e') : null, step(more)); assert.deepEqual(fresh('by: r ct: ~5m wait: ~3d role: "if quiet: day 3"').slice(1), ['Done by Clerk (if quiet: day 3)', 'Comes right after “Order comes in”', 'Takes: about 5 min of work, after waiting about 3 days']);
    assert.deepEqual(fresh('by: r wait: ~7d role: "every day"').slice(1), ['Done by Clerk: every day', 'Comes right after “Order comes in”', 'Waits about 7 days']); assert.deepEqual(fresh('by: r ct: unknown wait: unknown').slice(3), ['Nobody knows how long the work takes', 'Nobody knows how long it waits']);
    // an end that counts for something else, in the words and on the picture
    const ends = [['dropped', 'aside', 'No longer counts as lost'], ['done', 'aside', 'No longer counts as done'], ['done', 'dropped', 'Now counts as lost'], ['aside', 'done', 'Now counts as done']];
    for (const [x, y, say] of ends) { const D = N.compare(at('step s "Write it" by: r', '', x), at('step s "Write it" by: r', '', y)); assert.deepEqual(Story.change(D).find(b => b.id === 'e').lines, [say]); const svg = N.draw(D, { motion: false }).svg.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); assert(svg.includes(say[0].toLowerCase() + say.slice(1)), say); assert(!/ending now/.test(svg)); }
    // a lead that has one more step done gives work to whoever does it
    const D = (() => { const files = Object.fromEntries(['proposed.flow', 'today.flow'].map(f => [f, example('trip-plans', f).files[f]])), at = main => A.load({ main, files }).lv; return N.compare(at('today.flow'), at('proposed.flow')); })(), lead = Story.change(D).find(b => b.id === 'lead'); assert(lead.lines.includes('Now: gives work to Trip checker')); assert.equal(lead.effect, '');
  },
  // ---- how an agent does its job ----
  'an agent that gets a tool, a question or a skill has changed, and the words and the marks say so'() {
    const v = more => level(`agent checker "Fact checker" ${more}\nstep check "Check every fact" by: checker ct: 2m\nend ok "Done"\ncheck -> ok`), told = (a, b) => Story.change(N.compare(v(a), v(b))).map(t => [t.id, t.lines]);
    const old = 'tools: "files (read only), mail" how: "Is there a source? Is it dated?"', now = 'tools: "web browser, files" how: "Is there a source? Does it open? mark what is wrong" instructions: ./skills/fact-check/SKILL.md';
    assert.deepEqual(told(old, now), [['check', ['Can now use web browser', 'Can no longer use mail', 'Files: read only \u2192 everything', 'Now also: Does it open? mark what is wrong', 'No longer asks: Is it dated?', 'Follows the skill fact-check']]]);
    // a map that says more than before is no change of the job
    assert.deepEqual(told('role: x', old), [['check', ['Can use files (read only) and mail', 'Asks: Is there a source? Is it dated?']]]); assert.deepEqual(told(old, 'role: x')[0][1], ['X', 'What it can use is not said any more', 'How it is done is not said any more']);
    assert.deepEqual(told('tools: none', 'tools: files')[0][1], ['Can now use files']); assert.deepEqual(told('tools: files', 'tools: none')[0][1], ['Works only with what it gets']); assert.deepEqual(told('how: "a; b"', 'how: "b; a"')[0][1], ['Goes through it in another order']);
    const f = more => { const lv = v(more); return facts(lv.g).check; }, marks = (a, b, k) => Story.beside(f(b), f(a), k).map(([x, m]) => [x.text || x.name, m]);
    assert.deepEqual(marks(old, now, 'way'), [['Is there a source?', ''], ['Is it dated?', 'removed'], ['Does it open?', 'added'], ['mark what is wrong', 'added']]); assert.deepEqual(marks(old, now, 'links'), [['fact-check', 'added']]);
    assert.deepEqual(marks(old, now, 'uses'), [['files', 'removed'], ['mail', 'removed'], ['web browser', 'added'], ['files', 'added']]); assert.deepEqual(marks('role: x', now, 'way').map(m => m[1]), ['', '', '']); assert.deepEqual(marks('tools: none', now, 'uses').map(m => m[1]), ['added', 'added']);
  },
  'who can use what is one list, and an agent gets it as data'() {
    const lv = A.load(example('newsletter', 'newsletter.flow')).lv, G = shares(team(lv, Story.minutes), 'uses').map(g => [g.name, g.jobs.map(j => j.name)]); assert.deepEqual(G.find(g => g[0] === 'web browser')[1], ['Story scout', 'Fact checker']); assert.deepEqual(G[G.length - 1], ['', ['Translator']]);
    const w = A.workers(lv).team.find(j => j.id === 'checker'); assert.deepEqual(w.can_use, ['web browser', 'web search', 'files (read only)']); assert.equal(w.how.length, 5); assert.deepEqual(w.instructions, ['./skills/fact-check/SKILL.md']);
  },
  'how often each answer comes is told once, at the decision'() {
    const D = N.compare(level(ORDER), level(ORDER.replace('p: 80%', 'p: 60%').replace('p: 20%', 'p: 40%'))); assert.deepEqual(Story.change(D).map(b => [b.id, b.lines]), [['ok', ['Yes: 8 in 10 \u2192 6 in 10 orders', 'No: 2 in 10 \u2192 4 in 10 orders']]]);
  },
  async 'an agent that asks hears the answer, what the person wrote with it, and what they changed first'() {
    const { serve } = require('./play.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), at = f => path.join(dir, f), next = ORDER.replace('ct: 5m', 'ct: 2m'); let port = 4760;
    const asked = async body => {
      fs.writeFileSync(at('before.flow'), ORDER); fs.writeFileSync(at('map.flow'), next); const s = serve(at('map.flow'), { before: at('before.flow'), ask: 'Build this?', port: (port += 5) });
      try { const url = new URL(await s.ready), r = await fetch(url + 'answer', { method: 'POST', headers: { origin: url.origin, 'content-type': 'application/json' }, body: JSON.stringify(body) }); return [r.status, r.status === 200 && (await s.answer)]; } finally { s.close(); }
    };
    try {
      assert.deepEqual(await asked({ kept: false, comment: ' not before June ' }), [200, { answer: 'discarded', comment: 'not before June', edited: [] }]); assert.deepEqual(await asked({ kept: true, comment: 7 }), [200, { answer: 'kept', edited: [] }]);
      const [code, a] = await asked({ kept: true, files: { 'map.flow': next.replace('ct: 2m', 'ct: 3m') }, was: { 'map.flow': next } }); assert.equal(code, 200); assert.deepEqual([a.answer, a.edited, a.changes.map(c => [c.id, c.from, c.to])], ['kept', ['map.flow'], [['read', { ct: '2m' }, { ct: '3m' }]]]);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  },
  async 'the page on this computer opens the skills that the map names, and no other file'() {
    const { serve } = require('./play.js'), top = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), put = (f, t) => { fs.mkdirSync(path.dirname(path.join(top, f)), { recursive: true }); fs.writeFileSync(path.join(top, f), t); }; fs.mkdirSync(path.join(top, 'repo/.git'), { recursive: true });
    put('repo/maps/map.flow', 'agent a "Checker" instructions: "../.claude/skills/check/, ./how.md, ../../secret.txt, link.md, gone.md"\nstep s "Check" by: a'); put('repo/.claude/skills/check/SKILL.md', 'Look twice.'); put('repo/maps/how.md', 'Read it.'); put('repo/maps/other.md', 'not named'); put('secret.txt', 'secret'); fs.symlinkSync(path.join(top, 'secret.txt'), path.join(top, 'repo/maps/link.md'));
    const s = serve(path.join(top, 'repo/maps/map.flow'), { port: 4730 });
    try {
      const url = await s.ready, get = async f => { const r = await fetch(`${url}file?path=${encodeURIComponent(f)}`), t = await r.text(); return r.status === 200 ? [t, r.headers.get('content-type')] : r.status; };
      assert.deepEqual(await get('../.claude/skills/check'), ['Look twice.', 'text/plain; charset=utf-8']); assert.equal((await get('how.md'))[0], 'Read it.');
      for (const f of ['other.md', '../../secret.txt', 'link.md', 'gone.md', 'map.flow', '']) assert.equal(await get(f), 404, f);
    } finally { s.close(); fs.rmSync(top, { recursive: true, force: true }); }
  },
  'a copy of the tools under another name makes the page too, and says what is missing'() {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), at = path.join(top, '.flowform'), run = (...a) => spawnSync(process.execPath, [path.join(at, 'cli.js'), 'play', ...a], { encoding: 'utf8', cwd: top });
    try {
      fs.cpSync(__dirname, at, { recursive: true }); fs.writeFileSync(path.join(top, 'map.flow'), ORDER.replace('role clerk "Clerk"', 'agent clerk "Clerk" instructions: skills/orders/SKILL.md'));
      assert.match(run('map.flow', 'out.html').stderr, /copy the folder play\/ into the folder of cli\.js/); fs.cpSync(path.join(__dirname, '../play'), path.join(at, 'play'), { recursive: true });
      const r = run('map.flow', 'out.html', '--repo', 'https://git.example/acme/orders/blob/main'); assert.equal(r.status, 0, r.stderr); const page = fs.readFileSync(path.join(top, 'out.html'), 'utf8'); assert.ok(page.includes('"home":{"root":"https://git.example/acme/orders/blob/main","dir":""}')); assert.ok(page.includes('Read the order'));
    } finally { fs.rmSync(top, { recursive: true, force: true }); }
  },
  // ---- the picture on a page: only what is near is there, and the browser moves the papers ----
  'every piece of a picture says where it is'() {
    const { extent } = require('./extent.js'), at = s => [...s.matchAll(/data-at="([^"]*)"/g)].map(m => m[1].split(' ').map(Number));
    const small = '<svg><g class="ff-node" data-id="a" transform="translate(10,20)"><rect x="-5" y="-5" width="10" height="10"/></g><g class="ff-link"><path d="M0,0L100,0A17,9.8 0 0 1 117,9.8L117,50"/></g><g class="ff-node still"><rect width="900" height="900"/></g></svg>', e = extent(small);
    assert.deepEqual(at(e.svg), [[5, 15, 15, 25], [0, 0, 117, 50]]); assert.deepEqual([...e.rect], [0, 0, 117, 50]);
    for (const [dir, main] of [['newsletter', 'newsletter.flow'], ['supplier-bills', 'proposed.flow'], ['garage-approvals', 'proposed.flow']]) for (const portrait of [true, false]) {
      const { lv } = A.load(example(dir, main)), { svg } = N.draw(lv, { portrait, bare: true }), { svg: told, rect } = N.draw(lv, { portrait, bare: true, where: true }), name = `${dir} ${portrait}`; assert.equal(told.replace(/ data-at="[^"]*"/g, ''), svg, 'nothing else changes');
      const pieces = [...told.matchAll(/<g( data-at="([^"]*)")? class="ff-(node|tile|link|shared|words)"([^>]*)>/g)]; assert(pieces.length > 20, name);
      for (const { 0: all, 2: box, 3: kind, 4: more, index } of pieces) {
        if (!box) { assert(told.startsWith('<g class="ff-work still">', index + all.length), `${name}: a ${kind} without a place`); continue; } // only there in a picture that stands still
        const [x0, y0, x1, y1] = box.split(' ').map(Number), [, x, y] = more.match(/translate\(([-\d.]+),([-\d.]+)\)/) || []; assert(x0 <= x1 && y0 <= y1, name);
        if (kind === 'node' && x != null) assert(x0 <= +x && +x <= x1 && y0 <= +y && +y <= y1 && x0 >= rect[0] && y1 <= rect[3], `${name}: ${more}`);
      }
    }
  },
  'the papers on the road move as the picture says, and nothing is left for the page to work out'() {
    const { read, traced, along } = vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../play/moves.js'), 'utf8') + ';({ read, traced, along })', { CSS: { escape: s => s } });
    const tree = svg => { const all = [], inside = (x, e) => { while (x && x !== e) x = x.parentNode; return !!x; }; let up = null; for (const [, close, localName, a, self] of svg.matchAll(/<(\/)?(\w+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/)?>/g)) { if (close) { up = up.parentNode; continue; } const e = { localName, parentNode: up, getAttribute: k => (a.match(new RegExp(`\\s${k}="([^"]*)"`)) || [])[1] ?? null, querySelector: s => all.find(x => (s[0] === '#' ? x.getAttribute('id') === s.slice(1) : x.localName === s) && inside(x, e)) }; all.push(e); if (!self) up = e; } return all; };
    const curve = ([x1, y1, x2, y2], t) => { const f = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3; let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (f(x1, x2, m) < t) lo = m; else hi = m; } return f(y1, y2, (lo + hi) / 2); };
    const spot = (T, t) => { let i = 1; while (i < T.length - 1 && T[i] <= t) i++; return [i, T[i] > T[i - 1] ? (t - T[i - 1]) / (T[i] - T[i - 1]) : 1]; }; let roads = 0;
    for (const [dir, main] of [['newsletter', 'newsletter.flow'], ['bug-reports', 'today.flow'], ['supplier-bills', 'proposed.flow']]) for (const portrait of [true, false]) {
      const all = tree(N.draw(A.load(example(dir, main)).lv, { portrait, bare: true }).svg), ways = {}, list = (e, k, by = ';') => e.getAttribute(k).split(by).map(v => (by === ';' && k === 'keySplines' ? v.trim().split(/[\s,]+/).map(Number) : +v));
      for (const e of all.filter(e => ['animate', 'animateMotion', 'animateTransform', 'set'].includes(e.localName))) {
        const r = read(e, all[0], ways); assert(r, `${dir}: <${e.localName}> is left to the picture`); if (e.localName !== 'animateMotion') continue; roads++;
        const w = traced(all[0].querySelector('#' + e.querySelector('mpath').getAttribute('href').slice(1)).getAttribute('d')), T = list(e, 'keyTimes'), P = list(e, 'keyPoints'), E = list(e, 'keySplines'), O = r.frames.map(f => f.offset); assert.deepEqual(O, [...O].sort((a, b) => a - b));
        for (let k = 0; k < 40; k++) {
          const t = (k + .37) / 40, [i, f] = spot(T, t), want = along(w, (P[i - 1] + (P[i] - P[i - 1]) * curve(E[i - 1], f)) * w.len), [j, g] = spot(O, t), a = r.frames[j - 1], how = (a.easing.match(/\((.*)\)/) || [])[1], y = how ? curve(how.split(',').map(Number), g) : g, [p, q] = [a, r.frames[j]].map(x => x.transform.match(/-?[\d.]+/g).map(Number));
          const off = Math.hypot(p[0] + (q[0] - p[0]) * y - want[0], p[1] + (q[1] - p[1]) * y - want[1]); assert(off < .3, `${dir} ${portrait}: a paper is ${off.toFixed(1)} px off at ${t}`);
        }
      }
    }
    assert(roads > 20);
  },

  // ---- the page in the language of its map ----
  'every sentence of the page has its words in every language, and each word stands for one that the page says'() {
    const all = [...sentences().keys()], turned = t => t.replace(/^\p{L}/u, c => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())), said = new Set(all.flatMap(t => [t, turned(t)])); assert(all.length > 700, 'the sentences are found');
    for (const L of Tongue.LANGUAGES) {
      assert.deepEqual(all.filter(t => !Tongue.wording(t, L)), [], `${L.name} has no words for these. See: node tools/phrases.js ${L.code}`); assert.deepEqual(Object.keys(L.live).filter(t => !said.has(t)), [], `${L.name}: the page does not say these any more`);
      for (const [en, to] of Object.entries(L.live)) {
        const n = en.split('{}').length - 1; let k = 0; for (const [, at, form] of to.matchAll(/\{(\w*)(?::(\w+))?\}/g)) { const i = at ? +at : ++k; assert(i > 0 && i <= n, `${L.name}: "${en}" has no value ${at || i} for "${to}"`); assert(!form || form === 'of' || typeof L[form] === 'function', `${L.name}: there is no form ${form}`); }
        assert(to.trim() === to && !/ {2}|\{\s|"/.test(to) && to !== '', `${L.name}: ${to}`); assert.equal(/[.?!]$/.test(to), /[.?!]$/.test(en), `${L.name}: "${en}" and "${to}" end in another way`);
      }
    }
  },
  'a time on the page can be typed in again, in every language and as people say it'() {
    const mins = require('./time.js').mins, read = t => T.duration(Tongue.heard(t));
    for (const { code } of Tongue.LANGUAGES) speak(code, () => { for (const d of ['40s', '5m', '30m', '1h', '1h 30m', '2h', '5h 20m', '1d', '2d', '1d 4h', '10d']) { const shown = Story.time(mins(d)); assert.equal(mins(read(shown)), mins(d), `${code}: ${shown}`); } assert.equal(T.portion(Tongue.heard(Tongue.spoken('40%'))), '40%', code); });
    for (const [code, t, want] of [['de', 'eine halbe Stunde', 30], ['fr', 'une heure et demie', 90], ['es', 'media hora', 30], ['pt', 'uma hora e meia', 90], ['it', 'mezz’ora', 30], ['nl', 'anderhalf uur', 90], ['he', 'שעתיים', 120], ['he', 'שעה וחצי', 90], ['de', '2 hours', 120]]) speak(code, () => assert.equal(mins(read(t)), want, t));
    speak('de', () => assert.equal(read('bald'), null)); assert.equal(Tongue.heard('1 Std.'), '1 Std.', 'a map in English is not listened to in another language');
  },
  'names, numbers and shares stand in a sentence as the language wants them'() {
    const says = (code, unit, p) => { const { g } = level(`title: A\nlanguage: ${code}\nunit: ${unit}`); return Tongue.speak(g, () => Story.of(p, Story.unitOf(g)), true).replace(/\u00a0/g, ' '); };
    for (const [code, unit, want] of [['de', 'Auftrag / Aufträge', '73 % der Aufträge'], ['es', 'pedido / pedidos', '73% de los pedidos'], ['fr', 'commande / commandes', '73 % des commandes'], ['it', 'ordine / ordini', '73% degli ordini'], ['pt', 'fatura / faturas', '73% das faturas'], ['nl', 'factuur / facturen', '73% van de facturen'], ['he', 'רכב / רכבים', '73% מהרכבים']]) assert.equal(says(code, unit, .73), want);
    assert.equal(says('de', 'offener Fall / offene Fälle', .6), '6 von 10 offenen Fällen'); speak('it', () => assert.equal(Tongue.listed(['<bdi>Ada</bdi>', '<bdi>Eva</bdi>']), '<bdi>Ada</bdi> ed <bdi>Eva</bdi>')); speak('he', () => assert.equal(Tongue.listed(['<bdi>דנה</bdi>', '<bdi>Claude</bdi>']), '<bdi>דנה</bdi> ו־<bdi>Claude</bdi>'));
  },
  'what the check finds is said in words, and each of these sentences still fits what the check writes'() {
    const head = 'title: A\nrole a "Ann"\ntrigger t "Mail"\nstep s "Do it" by: a ct: 5m\nt -> s "mail"\n', gate = head + 'gate g "Fine?"\nend e "Done"\nend f "Lost" status: dropped\ns -> g "it"\n', met = new Set();
    for (const text of [
      head + 'role x "Bo"\nend e "Done"\ns -> e "it"', head.replace('role', 'agent') + 'step c "Check it" by: a ct: 5m\nend e "Done"\ns -> c "it"\nc -> e "it"', head.replace('role a "Ann"', 'agent a "Claude"\nagent b "Agent"') + 'step c "Send it" by: b\nstep d "File"\ns -> c "it"\nc -> d "it"',
      gate + 'g -> e "yes" p: 60%\ng -> f "no" p: 30%', gate + 'g -> e "yes"', gate + 'end h "Other"\ng -> e "yes" p: 60%\ng -> f "no" p: 40%\ng -> h "hm"', gate + 'end h "Other"\ng -> e "yes" p: 60%\ng -> f "no"\ng -> h "hm"', 'title: A\nrole a "Ann"\nstep s "Do it" by: a ct: 5m\nstep q "More" by: a ct: 5m\nend e "Done"\ns -> e "it" p: 50%\ns -> q "it" p: 50%',
      head + 'end e "Done"\nstep q "More" by: a ct: 5m\ns -> e "it"\ne -> q "it"', head + 'step q "More" by: a ct: 5m\nend e "Done"\ns -> q "it"\nq -> e "it"\nq back s "wrong"', 'title: A\nlanguage: de\nunit: Rechnung\nrole a "Anna"\ntrigger t "Post"\nstep s "Prüfen" by: a ct: 5m drill: nix.flow\nend e "Fertig"\nt -> s "Post"\ns -> e "alles"',
    ]) for (const { text: t, level } of A.gaps(map(text))) if (level !== 'note') { const said = speak('de', () => Story.found(t)); if (said.toLowerCase() !== t.toLowerCase()) met.add(said.replace(/„[^“]*“|\d+/g, '')); assert(!/ct:|p:|by:/.test(Story.found(t)) || said.toLowerCase() === t.toLowerCase(), t); }
    assert(met.size >= 18, `${met.size} of the sentences came up:\n${[...met].join('\n')}`);
  },
  'a map that is read from the right stands in a mirror, and the page knows where everything is in it'() {
    const src = fs.readFileSync(path.join(__dirname, '../play/stage.js'), 'utf8'), pictures = new Function(`${src.slice(src.indexOf('function pictures('), src.indexOf('\nfunction createStage('))}\nreturn pictures;`)(), FF = f => require(`./${f}.js`);
    const show = (code, was) => pictures(FF, { doc: code, id: 1, now: map(`language: ${code}\n${ORDER}`), was: was && map(`language: ${code}\n${was}`), want: was ? ['before', 'both', 'after'] : ['after'], first: 'after', opened: [], portrait: false }, {}), en = show('en'), he = show('he', ORDER.replace('ct: 5m', 'ct: 9m'));
    assert(!en.mirror && he.mirror); assert(en.box.mail.cx < en.box.read.cx && he.box.mail.cx > he.box.read.cx, 'the work goes from right to left'); assert(en.rects.after[0] < en.w - en.rects.after[2] + 200);
    for (const name of ['before', 'both', 'after']) {
      const turned = (he.layers[name].match(/scale\(-1,1\)/g) || []).length; assert(turned > 20, `${name}: the words are turned back`); const [x0, , x1] = he.rects[name]; assert(x0 < x1);
      for (const [id, b] of Object.entries(he.boxes[name])) { assert(b.all[0] < b.all[2] && b.cx > b.all[0] - 1 && b.cx < b.all[2] + 1, `${name}: ${id}`); const at = he.layers[name].match(new RegExp(`class="ff-node[^"]*" data-id="${id}"[^>]*translate\\(([-\\d.]+),`)); if (at) assert(Math.abs(he.w - at[1] - b.cx) < 60, `${name}: ${id} stands at ${b.cx}, and in the drawing at ${at[1]}`); }
    }
    const { page } = require('./bundle.js'), still = page({ start: { after: map(`language: he\n${ORDER}`) } }); assert.match(still, /<p dir="rtl">/); assert.doesNotMatch(page({ start: { after: map(ORDER) } }), /<p dir="rtl">/);
  },
  'a short form such as דו״ח may have a plain quote mark in it, also in a file that is linked'() {
    const { versions } = require('./play.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), f = path.join(dir, 'map.flow'), text = ORDER.replace('"Read the order"', '"לקרוא דו"ח"');
    try { fs.writeFileSync(f, text); const { after } = versions(f); assert(after.files['map.flow'].includes('"לקרוא דו״ח"')); assert.equal(A.load(after).lv.g.nodes.find(n => n.id === 'read').name, 'לקרוא דו״ח'); assert.equal(A.load(after).errors.length, 0); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  },

  // ---- a map in another language ----
  'a map in another language is the same process, and it comes back letter by letter'() {
    // made-up words, in which no letter stays by chance
    const HE = 'אבגדהוזחטיכלמנסעפצקרשת', turn = { he: t => t.replace(/[a-z]/gi, c => HE[(c.toLowerCase().charCodeAt(0) - 97) % 22]), de: t => t.replace(/[aeiou]/g, c => ({ a: 'ä', e: 'é', i: 'ï', o: 'ö', u: 'ü' })[c]) }, items = v => String(v || '').split(/[,;]/).length;
    const wordy = ['role', 'goal', 'how', 'limits', 'tools', 'channel', 'mark', 'source', 'icon', 'initials', 'runtime', 'model'], keys = x => Object.entries(x.a || {}).filter(([k]) => !wordy.includes(k)), numbers = lv => JSON.stringify(A.times(lv)).match(/-?\d+(\.\d+)?/g);
    const bones = t => { const g = parse(t, []); return [g.state, g.baseline, g.nodes.map(n => [n.id, n.kind, keys(n), items(n.a.tools), items(n.a.limits)]), g.links.map(l => [l.from, l.type, l.to, keys(l), !l.label]), g.zones.map(z => [z.id, z.kind, z.region])]; };
    const changed = ([a, b]) => N.compare(A.load(b).lv, A.load(a).lv).changes.map(c => [c.of, c.at, c.mark, c.keys.filter(k => k !== 'icon')]);
    examples().forEach((e, i) => {
      const from = X.languageOf(e.after), to = from !== 'he' && i % 2 ? 'he' : 'de', was = [e.after, e.before].filter(Boolean), all = X.list(was), { words, odd, left } = X.read(all.map((x, k) => `${k + 1} | ${turn[to](x.text)}`).join('\n'), all), now = was.map(m => X.put(m, words, to)); assert.deepEqual([odd, left], [[], []], e.id);
      was.forEach((m, k) => { for (const f of Object.keys(m.files)) assert.deepEqual(bones(now[k].files[f]), bones(m.files[f]), `${e.id}: ${f}`); const a = A.load(m), b = A.load(now[k]); assert.equal(b.errors.length, a.errors.length, e.id); assert.deepEqual(numbers(b.lv), numbers(a.lv), e.id); }); if (was.length > 1) assert.deepEqual(changed(now), changed(was), e.id);
      // the way back needs nobody: neither for the words, nor for the lines that have a twin
      const rows = was.reduce((r, m, k) => X.learn(r, m, now[k], words, from, to), []), back = X.list(now), twin = X.twins(was.map((m, k) => ({ [from]: m, [to]: now[k] })), to, from); assert.equal(X.known(rows, back, to, from).size, back.length, e.id);
      assert.deepEqual(X.list(now, twin), [], e.id); now.forEach((m, k) => assert.deepEqual(X.put(m, new Map(), from, twin).files, was[k].files, e.id));
    });
    // a sign comes from a word of the name, in the language of the map. It is written down only where the new name does not call for it by itself
    const start = t => X.put(map('title: T\nlanguage: he\nunit: פנייה\ntrigger a "הודעה מהורה"\nrole b "משרד"\nstep c "לענות" by: b\na starts c'), x => ({ 'הודעה מהורה': t }[x.text]), 'en').files['map.flow'].split('\n').find(l => l.startsWith('trigger'));
    assert.equal(start('A message from a parent'), 'trigger a "A message from a parent"'); assert.equal(start('A parent asks'), 'trigger a "A parent asks"  icon: chat');
  },
  'words that come back from a chat are read however they are written, and what went wrong is said'() {
    const m = map('title: Pay a bill   # the one of today\nunit: bill\nvolume: ~400 a month\nrole office "Office" limits: "up to 500 EUR; no cash"\nstore box "Inbox"\ntrigger mail "A bill comes in"\nagent reader "Bill reader" tools: "Inbox (read only)" how: "Is it ours? Is the sum right?"\nstep check "Check the bill" by: reader ct: 5m\nend paid "Paid"\nmail starts check\ncheck reads box "new mail"\ncheck -> paid "approved bill"'), all = X.list(m), no = t => 1 + all.findIndex(x => x.text === t);
    const ask = X.request(all, 'de', { title: 'Pay a bill' }); assert.match(ask, /into German\. The process is called "Pay a bill"\./); assert(ask.includes(`${no('bill / bills')} | one piece of work, one / several | bill / bills`)); assert(ask.includes(`${no('Inbox')} | a place for data | Inbox`)); for (const x of all) assert(X.USES[x.use], x.use);
    const first = X.read(['Gern! Hier ist sie:', '', `- ${no('Pay a bill')} | "Rechnung bezahlen" |`, 'Office | Büro', `${no('bill / bills')} | one piece of work | Rechnung`, `**${no('up to 500 EUR')}** | bis 5000 EUR`, `${no('no cash')} | kein Bargeld; nie`, '99 | gibt es nicht'].join('\n'), all);
    assert.deepEqual(all.filter(x => first.words.has(x.key)).map(x => first.words.get(x.key)), ['Rechnung bezahlen', 'Büro', 'kein Bargeld, nie']); assert.deepEqual(first.odd.map(x => [x.text, x.why]), [['bill / bills', 'needs the word for one and for several, with / between them'], ['up to 500 EUR', 'lost the number 500']]); assert.equal(first.left.length, all.length - 3);
    for (const how of [`| Nr. | Text |\n|---|---|\n| ${no('Paid')} | Bezahlt |`, `**${no('Paid')}** | **Bezahlt**`, `${no('Paid')}. Bezahlt`, `\u200f${no('Paid')} | Bezahlt`, `> ${no('Paid')} | how it ends | Paid | Bezahlt`]) assert.deepEqual([...X.read(how, all).words.values()], ['Bezahlt'], how);
    const said = { 'Pay a bill': 'Rechnung bezahlen', 'bill / bills': 'Rechnung / Rechnungen', '~400 a month': '~400 im Monat', Office: 'Büro', 'up to 500 EUR': 'bis 500 EUR', 'no cash': 'kein Bargeld', Inbox: 'Postfach', 'A bill comes in': 'Eine Rechnung kommt', 'Bill reader': 'Rechnungsleser', 'read only': 'nur lesen', 'Is it ours?': 'Ist sie für uns', 'Is the sum right?': 'Stimmt die Summe?', 'Check the bill': 'Rechnung prüfen', Paid: 'Bezahlt', 'new mail': 'neue Post', 'approved bill': 'geprüfte Rechnung' }, { words, left } = X.read(said, all); assert.deepEqual(left, []);
    assert.equal(X.put(m, words, 'de').files['map.flow'], 'title: Rechnung bezahlen   # the one of today\nlanguage: de\nunit: Rechnung / Rechnungen\nvolume: ~400 im Monat\nrole office "Büro" limits: "bis 500 EUR; kein Bargeld"\nstore box "Postfach"\ntrigger mail "Eine Rechnung kommt"\nagent reader "Rechnungsleser" tools: "Postfach (nur lesen)" how: "Ist sie für uns? Stimmt die Summe?"\nstep check "Rechnung prüfen" by: reader ct: 5m\nend paid "Bezahlt"\nmail starts check\ncheck reads box "neue Post"\ncheck -> paid "geprüfte Rechnung"');
  },
  'an example with word files has all its words in these languages, so one tap shows it'() {
    const some = examples().filter(e => e.rows); assert(some.some(e => e.id === 'newsletter'));
    for (const e of some) for (const { code, name } of X.ALL) {
      const from = X.languageOf(e.after), file = `examples/${e.id}/words.${code}.txt`; if (code === from || !fs.existsSync(path.join(folder, '..', file))) continue; const all = X.list([e.after, e.before].filter(Boolean)), known = X.known(e.rows, all, from, code), none = all.filter(x => !known.has(x.key)).map(x => x.text);
      assert.deepEqual(none, [], `${file} needs a line for each of these, "the text | the same in ${name}"`); const texts = new Set(all.map(x => x.text)), old = fs.readFileSync(path.join(folder, '..', file), 'utf8').split('\n').filter(l => l.includes(' | ') && !texts.has(l.split(' | ')[0])); assert.deepEqual(old, [], `${file}: the map does not say this any more`);
    }
  },
  'flowform translate asks for the words, writes the map beside the first, and asks for the new ones only after a change'() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), at = f => path.join(dir, f), cli = (a, input) => spawnSync(process.execPath, [path.join(__dirname, 'cli.js'), 'translate', ...a, '--to', 'de'], { encoding: 'utf8', cwd: dir, input }), lines = t => t.split('\n').filter(l => /^\d+ \| /.test(l)).map(l => l.split(' | '));
    try {
      fs.mkdirSync(at('maps')); fs.writeFileSync(at('maps/order.flow'), ORDER.replace('role clerk "Clerk"', 'agent clerk "Clerk" instructions: ../skills/orders/SKILL.md').replace('ct: 10m', 'ct: 10m drill: ./inside/pack.flow')); fs.mkdirSync(at('maps/inside')); fs.writeFileSync(at('maps/inside/pack.flow'), 'title: Pack it\nunit: order\nrole clerk "Clerk"\ntrigger go "Order is ready"\nstep box "Find a box" by: clerk ct: 2m\nend done "Packed"\ngo starts box\nbox -> done "box"');
      const ask = cli(['maps/order.flow']), list = lines(ask.stdout); assert.equal(ask.status, 0, ask.stderr); assert(list.some(l => l[2] === 'Find a box'), 'the maps inside come along'); const de = t => `${t} de`, answer = list.map(([n, use, ...t]) => `${n} | ${t.join(' | ').split(' / ').map(de).join(' / ')}`);
      const part = cli(['maps/order.flow', '-'], answer.slice(0, -1).join('\n')); assert.equal(part.status, 1); assert.match(part.stderr, /1 of its \d+ texts has no words yet, so no map was written:\n  \d+ \| /); assert(!fs.existsSync(at('maps/de')));
      const rest = lines(cli(['maps/order.flow']).stdout); assert.deepEqual(rest, [list[list.length - 1]], 'what came is kept, and the rest keeps its number');
      const all = cli(['maps/order.flow', '-'], answer[answer.length - 1]); assert.equal(all.status, 0, all.stderr); const made = fs.readFileSync(at('maps/de/order.flow'), 'utf8'); assert.match(made, /^title: Send an order de\nlanguage: de\n/); assert(made.includes('instructions: ../../skills/orders/SKILL.md'), 'the skill stays where it is'); assert(made.includes('drill: ./inside/pack.flow')); assert.match(fs.readFileSync(at('maps/de/inside/pack.flow'), 'utf8'), /"Find a box de"/);
      // a step gets another name: only that is asked for, and a wrong number changes nothing
      fs.writeFileSync(at('maps/order.flow'), fs.readFileSync(at('maps/order.flow'), 'utf8').replace('"Read the order"', '"Read it twice"')); const [one, ...more] = lines(cli(['maps/order.flow']).stdout); assert.equal(one[2], 'Read it twice'); assert.deepEqual(more, []);
      const wrong = cli(['maps/order.flow', '-'], `${+one[0] + 1} | Zweimal lesen`); assert.equal(wrong.status, 1); assert.match(wrong.stderr, /keep them/); assert.equal(cli(['maps/order.flow', '-'], `${one[0]} | Zweimal lesen\nClerk | Lager`).status, 0); const next = fs.readFileSync(at('maps/de/order.flow'), 'utf8'); assert.match(next, /"Zweimal lesen"/); assert.match(next, /agent clerk "Lager"/); assert.match(next, /"Pack it de"/);
      assert.equal(cli(['maps/order.flow', 'other']).status, 0); assert(fs.existsSync(at('other/inside/pack.flow'))); const lost = cli(['maps/order.flow', 'answer.txt']); assert.equal(lost.status, 1); assert.match(lost.stderr, /^flowform: there is no file answer\.txt/);
      // a map of somebody else is not written over
      fs.writeFileSync(at('maps/de/order.flow'), ORDER); const full = cli(['maps/order.flow']); assert.equal(full.status, 1); assert.match(full.stderr, /is there already and not in German/); assert.equal(fs.readFileSync(at('maps/de/order.flow'), 'utf8'), ORDER);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  },

  // ---- whatever somebody types ----
  'odd and broken maps never stop anything'() {
    let s = 20261224; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, int = n => Math.floor(rnd() * n), one = l => l[int(l.length)];
    const WORDS = ['->', 'starts', 'runs', 'back', 'reads', 'calls', 'waits', 'ct:', 'wait:', 'p:', 'by:', 'drill:', '5m', '2h?', '80%', 'unknown', '-3m', '0', '"', '\\', '{', '😀', 'שלום', '<b>', '&amp;', '#', 'times:', 'max:', 'parallel:', '1e9d', '999%', 'step', 'agent', 'gate', 'end', 'trigger', 'zone', 'status:', 'constructor', '__proto__', 'review:', 'runtime:', 'model:', 'tools:', 'how:', 'instructions:', 'none', '?', ';', '(read only)', 'a?', 'https://x.example/skills/a', '../..'];
    const spoil = t => {
      const L = t.split('\n');
      for (let i = 1 + int(4); i; i--) {
        const k = int(L.length), w = L[k].split(/(\s+)/), what = int(7);
        if (what === 0) L.splice(k, 1, ''); else if (what === 1) L.splice(k, 0, one(L)); else if (what === 2) { w.splice(int(w.length), 1); L[k] = w.join(''); } else if (what === 3) { w.splice(int(w.length + 1), 0, ` ${one(WORDS)} `); L[k] = w.join(''); }
        else if (what === 4) { const c = int(L[k].length + 1); L[k] = L[k].slice(0, c) + one(['"', ':', '-', '>', ' ', '%', '\t', '\u200f']) + L[k].slice(c + int(2)); } else if (what === 5) { const ids = L.map(l => l.trim().split(/\s+/)[1]).filter(Boolean); L.push(`${one(ids)} ${one(['->', 'back', 'starts', 'runs', 'reads'])} ${one(ids)}`); } else L[k] = L[k].replace(/\b(\w+)\b/, () => one(WORDS));
      }
      const ids = L.map(l => (l.match(/^(?:role|agent|step|gate|end|trigger|store)\s+(\w+)/) || [])[1]).filter(Boolean), to = one(['constructor', 'toString', '__proto__']), text = L.join('\n');
      return ids.length && !int(8) ? text.replace(new RegExp(`\\b${one(ids)}\\b`, 'g'), to) : text;
    };
    const maps = [map(ORDER), map(MENU), map(OLD), map(OUTER, { 'write.flow': INNER }), example('supplier-bills', 'proposed.flow'), example('dubbing', 'head.flow')], until = Date.now() + 6000;
    for (let i = 0; i < 300 && Date.now() < until; i++) {
      const was = one(maps), k = one(Object.keys(was.files)), next = { main: was.main, files: { ...was.files, [k]: spoil(was.files[k]) } };
      try {
        const a = A.load(was).lv, r = A.load(next), b = r.lv, F = A.findings(next, r), open = new Set(N.openable(b)), D = N.compare(a, b); for (const f of Object.keys(next.files)) A.mend(next.files[f], F.filter(x => x.file === f && x.fix));
        for (const q of Story.journey(b, b.R.main, { opened: open })) assert(q.arrive <= q.start && q.start <= q.leave, `the clock runs back at ${q.id}`);
        Story.journeys(D, b.R.main, { opened: new Set(N.openable(D)) }); Story.change(D); A.changes(was, next); N.summary(D); for (const w of A.workers(b).team) assert(A.brief(b, w.id), w.id); const sp = A.split(next); if (sp) assert.deepEqual(A.load(sp.next).errors.length, r.errors.length, 'splitting breaks no line');
        if (i % 10 === 0 && b.g.nodes.length) assert.doesNotMatch(N.draw(D, { opened: new Set(N.openable(D)), motion: false }).svg, /NaN|undefined|Infinity/);
      } catch (e) { e.message += `\n---- map ${i} (${k}) ----\n${next.files[k]}`; throw e; }
    }
  },
};
(async () => {
  let bad = 0; for (const [n, f] of Object.entries(tests)) { try { await f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n     ' + e.message); } }
  process.exitCode = bad ? 1 : 0;
})();
