#!/usr/bin/env node
// usage: node tools/test.js    checks the time math, numbering, checker and line routing
const assert = require('assert'), fs = require('fs'), path = require('path');
const { parse } = require('./parse.js'), { run, fmt } = require('./time.js');
const near = (a, b, m) => assert(Math.abs(a - b) < 0.51, `${m || ''} expected ${b}, got ${a}`);
const tests = {
  'every step with a time counts, whatever the verb'() {
    const r = run(parse(`person a "A"\nperson p "P"\nsystem s "S"\nstore d "D"
a assigns p
p -> s "enter" ct: 60m
a calls s "review" ct: 20m
p writes d ct: 5m
a runs d "file" ct: 10m`));
    near(r.main.work, 95);
    assert.equal(r.missed.length, 0);
    assert.deepEqual(r.main.steps.map(x => x.who), ['P', 'P', 'A', 'D'], 'the sender works, except with runs');
  },
  'branches of a gate are never added together'() {
    const r = run(parse(`trigger t "T"\nsystem b "Bot"\ngate g "OK?"\nend y "Done"\nrole o "Ops"\nend h "By hand"\nrole e "Eng"\nend x "Dropped" status: dropped\ngate c "Why?"
t starts b
b -> g "submit" ct: 2m
g -> y "yes" p: 94%
g -> c "no" p: 6% wait: 1d
c -> o "by hand" p: 50%
o -> h "type" ct: 15m
c -> x "rest" p: 50% wait: 7d`));
    assert.deepEqual(r.paths.map(p => Math.round(p.total)), [2, 1457, 11522]);
    near(r.main.total, 2);
    assert(Math.abs(r.finishes - 0.97) < 1e-9);
    near(r.average.total, (0.94 * 2 + 0.03 * 1457) / 0.97);
    assert.deepEqual(r.order, { 't|event|b': '1', 'b|hand|g': '2', 'g|hand|y': '3a', 'g|hand|c': '3b', 'c|hand|o': '4b1', 'o|hand|h': '5b1', 'c|hand|x': '4b2' });
  },
  'numbers climb through a split and resume where it closes'() {
    const r = run(parse(`step a "A" by: p\nperson p "P"\ngate g "?"\nstep b "B" by: p\nstep c "C" by: p\nsystem s "S"\nend d "D"
a -> g\ng -> b "yes" p: 50%\nb -> c\ng -> c "no" p: 50%\nc calls s\nc -> d`));
    assert.deepEqual(r.order, { 'g|hand|b': '1a', 'b|hand|c': '2a', 'g|hand|c': '1b', 'c|hand|d': '3' });
  },
  'waiting inside a child map reaches the parent, and a loop repeats the child'() {
    const c = run(parse('role a "A"\nexternal b "B"\nend e "E"\na asks b ct: 10m\nb -> e wait: 2d?'));
    const g = parse('trigger t "T"\nrole m "M" drill: c\nrole o "O"\nend e "E"\nt starts m wait: 1h\nm -> o ct: 5m\no back m rework: 50%\no -> e'), r = run(g, { c });
    near(r.main.work, 30);
    near(r.main.wait, 60 + 2 * 2880 + 0, 'own wait before the loop once, child wait twice');
    assert(r.guessed);
  },
  'the example in SPEC.md is the one in examples/, and it parses'() {
    const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), spec = read('SPEC.md');
    assert(spec.includes('```flow\n' + read('examples/returns.flow') + '```'));
    assert.equal(spec.match(/```yaml\n([\s\S]*?)```/)[1].trim(), read('examples/returns.yaml').trim());
    parse(read('examples/returns.flow'));
  },
  'rework repeats the work inside the loop'() {
    const r = run(parse(`step a "Enter" ct: 60m\nstep b "Check" ct: 6m\nstep c "File" ct: 10m\na -> b\nb back a rework: 40%\nb -> c`));
    near(r.main.work, 66 / 0.6 + 10);
  },
  'a run that came in further on goes back to a step it has skipped'() {
    // 60% come in at the check. A tenth of all is sent back to the desk and goes on from there, whatever way it came in.
    const r = run(parse(`trigger ring "Call"\ntrigger web "Form"\nstep note "Write it down" ct: 5m\nstep look "Check" ct: 2m\ngate ok "Complete?"\nend sent "Sent"\nring starts note p: 40%\nweb starts look p: 60%\nnote -> look\nlook -> ok\nok -> sent p: 90%\nok back note p: 10%`));
    near(r.paths.reduce((s, p) => s + p.share, 0), 1); near(r.expected.work, .4 * 5 + 2 + (.1 / .9) * 7); assert.deepEqual(r.odd.astray, []);
  },
  'a rate counts for the hours it is written with'() {
    const r = run(parse(`trigger t "T"\ngate g "G"\nstep s "S" ct: 1h\nend a "A"\nend b "B"\nt starts g\ng -> s p: 50% ct: 1h cost: 30 USD/h\ng -> b p: 50%\ns -> a`));
    near(r.paths.find(p => p.end.id === 'a').cost.USD, 30);
  },
  'branches that use the same system do not wait for each other there'() {
    const r = run(parse(`trigger t "T"\nsystem app "App"\nstep a "A" ct: 1m\nstep b "B" ct: 1m\nstep c "C" ct: 20m\nstep d "D" ct: 1m\nend e "E"\nt starts a\na -> b\na -> c\nb asks app ct: 5m\nc asks app ct: 5m\nstep x "X" ct: 30m\nb -> x\nx -> d\nc -> d\nd -> e`));
    near(r.main.total, 1 + 36 + 1); near(r.main.work, 63);
  },
  'a loop around many choices is added up at once'() {
    const n = 6, mid = Array.from({ length: n }, (_, i) => `step s${i} "S${i}" ct: 1m\ngate g${i} "G${i}"\nstep x${i} "X${i}" ct: 1m\ns${i} -> g${i}\ng${i} -> x${i} p: 50%\ng${i} -> s${i + 1} p: 50%\nx${i} -> s${i + 1}`).join('\n');
    const r = run(parse(`trigger t "T"\nend e "E"\nt starts s0\n${mid}\nstep s${n} "Last" ct: 1m\ns${n} back s0 p: 50%\ns${n} -> e`));
    near(r.expected.work, 2 * (n * 1.5 + 1)); near(r.paths.reduce((q, p) => q + p.share, 0), 1);
  },
  'a round that is sent back is over at once, and what goes on beside it is still done'() {
    const sum = t => { const x = run(parse(`trigger t "T"\nend e "E"\nstep s "S" ct: 10m\nstep a "A" ct: 5m\nstep b "B" ct: 60m\nstep j "J" ct: 1m\nt starts s\ns -> a\ns -> b\nb -> j\nj -> e\n${t}`)).expected; return [x.clock + x.wait, x.work].map(Math.round); };
    assert.deepEqual(sum('a back s p: 50%\na -> j'), [15 + 71, 75 + 76], 'one round of 15 minutes, with an hour of work beside it, then one that gets through');
    assert.deepEqual(sum('a back a p: 50%\nb back b p: 50%\na -> j'), [10 + 120 + 1, 10 + 10 + 120 + 1], 'each branch has its own second round');
    assert.deepEqual(sum('a back a p: 50%\nb back s p: 50%\na -> j\nj back s p: 25%'), [188, 215], 'a loop inside a branch, inside two others');
    assert.deepEqual(sum('gate g "G"\nstep x "X" ct: 5m\nstep y "Y" ct: 15m\na -> g\ng -> x p: 50%\ng -> y p: 50%\nx -> j\ny -> j\nj back s p: 50%'), [142, 172], 'a loop around a branch with a choice in it');
  },
  'time on a back line is the whole extra round, done by whoever does the step again'() {
    const r = run(parse(`unit: paper\nvolume: 100 papers a month\nrole desk "Desk"\nexternal firm "Insurer"\ntrigger in "Paper"\nstep send "Send it" by: desk ct: 10m\nstep decide "Decide" by: firm\ngate ok "Taken?"\nend done "Taken"\nin starts send\nsend -> decide\ndecide -> ok\nok -> done "yes" p: 26/30\nok back send "comes back" p: 4/30 ct: 20m wait: 2w`));
    assert.equal(r.expected.work.toFixed(2), (10 + 20 * 4 / 26).toFixed(2), 'the 20 minutes stand instead of the 10'); assert.equal((r.load.staff / 60).toFixed(1), '21.8');
    assert.deepEqual(r.main.items.filter(i => i.ct).map(i => [i.name, i.who]), [['Send it', 'Desk'], ['Send it again', 'Desk']]);
  },
  'nobody waits for a side job that only some runs need'() {
    const r = run(parse(`trigger t "T"\nagent lead "Lead"\nstep a "A" ct: 10m\nstep n "Note" ct: 5m\nstep c "Call the customer" ct: 2h\nstep b "B" ct: 10m\nend e "E"\nt starts lead\nlead runs a\na -> c p: 20%\na -> n\nlead runs b\nb -> e`));
    near(r.main.total, 25); near(r.main.work, 25 + .2 * 120);
    const asked = run(parse(`trigger t "T"\nperson boss "Boss"\nstep a "A" ct: 10m\nstep b "B" ct: 10m\nend e "E"\nt starts a\na asks boss p: 20% wait: 2h ct: 5m\na -> b\nb -> e`)); near(asked.main.total, 20 + .2 * 125, 'an answer is waited for');
  },
  'an order comes to nothing when the work for it takes another way, and its time counts when the work comes'() {
    const map = (more, on = '') => run(parse(`trigger m "Mail"\nagent lead "Lead"\nstep sort "Sort" ct: 1m\ngate kind "What is it?"\nstep draft "Write"\nend done "Answered"\nend no "No answer" status: aside\nm starts lead\nlead runs sort\nlead runs draft ct: 4m wait: 1h\nsort -> kind\nkind -> draft p: 60%\n${more}\ndraft -> done`)), ways = R => R.paths.map(p => [p.end.id, p.share, p.total, p.work]);
    assert.deepEqual(ways(map('kind -> no p: 40%')), [['done', .6, 65, 5], ['no', .4, 1, 1]]);
    // here the lead gets the work back and gives it to the next one
    assert.deepEqual(ways(map('kind -> lead p: 40%')), [['done', .6, 65, 5], ['done', .4, 65, 5]]);
    // two teams: the second one has nothing to do when the first one says no
    const two = run(parse('trigger m "Mail"\nagent boss "Boss"\nagent a "A"\nagent b "B"\nstep sort "Sort" ct: 1m\ngate kind "What is it?"\nstep draft "Write" ct: 4m\nstep send "Send" ct: 2m\nend done "Answered"\nend no "No answer" status: aside\nm starts boss\nboss runs a\nboss runs b\na runs sort\nb runs draft\nb runs send\nsort -> kind\nkind -> draft p: 60%\nkind -> no p: 40%\ndraft -> send\nsend -> done'));
    assert.deepEqual(ways(two), [['done', .6, 7, 7], ['no', .4, 1, 1]]);
  },
  'a map with very many ways is counted in a moment, and says that it is not exact'() {
    const n = 30, mid = Array.from({ length: n }, (_, i) => `step s${i} "S${i}" ct: 1m\ngate g${i} "G${i}"\nstep x${i} "X${i}" ct: 1m\ns${i} -> g${i}\ng${i} -> x${i} p: 90%\ng${i} -> s${i + 1} p: 10%\nx${i} -> s${i + 1}`).join('\n');
    const t = Date.now(), r = run(parse(`trigger t "T"\nend e "E"\nt starts s0\n${mid}\nstep s${n} "Last" ct: 1m\ns${n} -> e`)); assert(Date.now() - t < 3000); assert(r.cut); assert(Math.abs(r.expected.work - (n * 1.9 + 1)) < 5); assert.deepEqual([r.unseen, r.missed], [[], []]);
  },
  'unknown shares give no average'() {
    const r = run(parse(`step a "A" ct: 1m\ngate g "?"\nend x "X"\nend y "Y"\na -> g\ng -> x p: unknown\ng -> y p: unknown`));
    assert.equal(r.average, null);
    assert.equal(r.paths.length, 2);
  },
  'a branch that goes on elsewhere does not hold up the run'() {
    const t = parse('trigger t "T"\nrole me "Me"\nstep a "Fit the bath" by: me ct: 3h\nstep b "Send the bill" by: me ct: 10m\nstep w "Warranty check" by: me ct: 1h wait: 30d\nend paid "Paid"\nend later "Checked" status: aside\nt starts a\na -> b\na -> w\nb -> paid\nw -> later'), r = run(t);
    near(r.main.total, 190, 'the bill is out after 3h 10m'); near(r.main.work, 250, 'the check is work all the same');
    near(run(parse('trigger t "T"\nstep w "W" wait: 3d\nend later "L" status: aside\nt starts w\nw -> later')).main.total, 3 * 1440, 'when there is no other end, it is the run');
  },
  'without all the shares there is no average and no total'() {
    const t = p => run(parse(`volume: 30 bills a month\nunit: bill\nrole me "Me"\ntrigger t "T"\nstep a "A" by: me ct: 10m\ngate g "G?"\nstep b "B" by: me ct: 50m\nend x "X"\nend y "Y"\nt starts a\na -> g\ng -> x "no" p: ${p}\ng -> b "yes" p: 10%\nb -> y`));
    assert.deepEqual([t('90%').weighed, Math.round(t('90%').load.staff)], [true, 30 * 15]); assert.deepEqual([t('unknown').weighed, t('unknown').load, t('unknown').average], [false, null, null]);
    const same = run(parse('volume: 30 bills a month\nunit: bill\nrole me "Me"\ntrigger t "T"\nstep a "A" by: me ct: 10m\ngate g "G?"\nend x "X"\nend y "Y"\nt starts a\na -> g\ng -> x "no" p: unknown\ng -> y "yes" p: unknown')); near(same.load.staff, 300, 'every way takes the same');
  },
  'what comes in is added up like a cost'() {
    const r = run(parse('volume: 20 moves a month\nunit: move\nrole me "Me" cost: 60 USD/h\ntrigger t "T"\nstep q "Quote" by: me ct: 1h\ngate g "Yes?"\nstep m "Move" by: nobody cost: 650 USD\nend moved "Moved" income: 900 USD\nend no "No" status: dropped\nt starts q\nq -> g\ng -> m "yes" p: 40%\ng -> no "no" p: 60%\nm -> moved'));
    assert.deepEqual([r.main.cost, r.main.income], [{ USD: 710 }, { USD: 900 }]); near(r.load.cost.USD, 6400); near(r.load.income.USD, 7200);
  },
  'a drill map supplies its parent step'() {
    const c = run(parse(`step a "A" ct: 20s\nstep b "B" ct: 60s\na -> b`));
    near(run(parse(`trigger t "T"\nstep s "S" drill: ./c.flow\nt starts s`), { './c.flow': c }).main.work, 80 / 60);
  },
  'a rate without any work does not make the map inside say what its work costs'() {
    const c = run(parse(`system s "S" cost: 60 USD/h\nstep a "A" by: s\nstep b "B" ct: 1h\na -> b`));
    near(run(parse(`trigger t "T"\nrole r "R" cost: 90 USD/h\nstep s "S" by: r drill: ./c.flow\nt starts s`), { './c.flow': c }).main.cost.USD, 90);
  },
  'attributes keep colons in quotes and never vanish'() {
    assert.equal(parse('person a "A" role: "orchestrator: signs" by: a').nodes[0].a.role, 'orchestrator: signs');
    assert.deepEqual(parse('person a "A" role: orchestrator: signs by: a').nodes[0].a, { role: 'orchestrator: signs', by: 'a' });
  },
  'a guess is marked and still counts'() {
    const r = run(parse(`step a "A" ct: 10m?\nstep b "B" ct: 5m\na -> b`));
    near(r.main.work, 15); assert.equal(r.guessed, true); assert.deepEqual(r.main.steps.map(x => x.est), [true, false]);
  },
  'an editor can keep going past lines that cannot be read'() {
    const errors = [], g = parse('person a "A"\nrobot x "X"\na -> nobody "work"\nperson b "B" at: 2\nperson c "C"\na -> c "go"\nperson a "Again"', errors);
    assert.deepEqual(g.nodes.map(n => [n.id, n.line]), [['a', 1], ['b', 4], ['c', 5]], 'a value that cannot be read is left out, and the line stays');
    assert.deepEqual(g.links.map(l => [l.to, l.line]), [['c', 6]]);
    assert.deepEqual(errors.map(e => e.line).sort(), [2, 3, 4, 7]);
    assert.throws(() => parse('person a "A"\nrobot x "X"'), /cannot read line/);
  },
  'a page can ask for the bare picture, and find every link and node in it'() {
    const ff = require('./flowform.js'), g = parse('person a "A"\nagent b "B"\nsystem c "C"\na -> b "x" ct: 5m\nb calls c'), report = {}, svg = ff.render(g, { bare: true, minW: 0, report, order: run(g).order, frames: [{ id: 'b', name: 'B', title: 'Inside', x0: 10, y0: 10, x1: 300, y1: 200 }] });
    for (const k of ['a|hand|b', 'b|calls|c']) assert(svg.includes(`class="ff-link" data-key="${k}"`));
    assert(svg.includes('class="ff-words" data-key="a|hand|b"') && svg.includes('class="ff-minus" data-id="b"'));
    assert.deepEqual(Object.keys(report.box), ['a', 'b', 'c']);
    assert(report.w < 1120 && report.legend.svg && !svg.includes('Process map</text>'));
  },
  'a map from a stranger cannot carry markup into the page'() {
    const ff = require('./flowform.js'), svg = ff.render(parse(`person a "<b>A" tint: "#fff<x" initials: "<i" icon: constructor image: "x' onerror=alert(1)"\nperson b "B" tint: "red' onload='x"\na -> b "<script>"`));
    assert(!/<script|<b>|<i[ >&]|onerror|onload/.test(svg));
  },
  'one program can run several agents, and one model can stand behind several'() {
    const { facts, shared } = require('./parse.js'), g = parse(`zone mac "Laptop" kind: local
system cc "Claude Code" on: mac as: owner model: Claude Opus
model gemini "Gemini 3 Pro" cost: 0.10 USD
agent lead "Lead" runtime: cc goal: "an approved episode"
agent translator "Translator" runtime: Claude Code model: gemini instructions: ./translator.md
agent ears "Speaker checker" model: Gemini 3 Pro on: mac
step a "Translate" by: translator ct: 4m times: 6 parallel: 3
step b "Listen" by: ears ct: 2m
end e "Done"
lead runs a
a -> b
b -> e`), f = facts(g);
    assert.deepEqual(shared(g).runtime, [{ id: 'cc', name: 'Claude Code', agents: ['lead', 'translator'] }], 'the short name and the name mean the same system');
    assert.deepEqual(shared(g).model.map(m => [m.name, m.agents]), [['Claude Opus', ['lead']], ['Gemini 3 Pro', ['translator', 'ears']]]);
    assert.deepEqual([f.translator.on, f.translator.as, f.lead.model.name, f.a.who, f.a.model.id], ['mac', 'owner', 'Claude Opus', 'translator', 'gemini'], 'an agent takes place, login and model from its runtime, a step from its agent');
    const r = run(g); near(r.main.total, 2 * 4 + 2, 'three at a time'); near(r.main.work, 6 * 4 + 2); assert(Math.abs(r.main.cost.USD - .7) < 1e-9, 'each use of the model costs');
  },
  'a map says how a job is done: tools, points and links, for the agent and for its step'() {
    const { facts, address, online, points } = require('./parse.js'), g = parse(`store past "Past issues"
store src "Sources"
agent fc "Fact checker" tools: "web browser, Past Issues (read only), mail (read, send)" how: "Is there a source? Does it say this? mark it; never guess" instructions: "./skills/fact-check/SKILL.md, https://acme.example/docs/tone.md"
agent plain "Namer" tools: Unknown
agent quiet "Quiet"
step a "Check" by: fc
step b "Check again" by: fc how: "Is it new?" instructions: ./b.md
step c "Name it" by: plain
step d "Rest" by: quiet
a reads past
a reads src
a -> b
b -> c
c -> d`), f = facts(g);
    assert.deepEqual(f.a.uses, { said: 'listed', all: [{ name: 'web browser' }, { name: 'Past issues', id: 'past', note: 'read only', how: ['reads'] }, { name: 'mail', note: 'read, send' }, { name: 'Sources', id: 'src', how: ['reads'] }] });
    assert.deepEqual(f.a.way, [{ text: 'Is there a source?', question: true }, { text: 'Does it say this?', question: true }, { text: 'mark it' }, { text: 'never guess' }]); assert.deepEqual(f.b.way.map(p => p.text), ['Is it new?'], 'the points of a step go before those of its agent');
    assert.deepEqual(f.b.links.map(l => [l.name, !!l.skill, l.file || l.href]), [['b.md', false, './b.md'], ['fact-check', true, './skills/fact-check/SKILL.md'], ['tone.md', false, 'https://acme.example/docs/tone.md']]);
    assert.deepEqual([f.c.uses, f.d.uses, f.d.way], [{ said: 'unknown', all: [] }, undefined, undefined], 'unknown is an answer, and silence is not');
    // only a plain https address is ever a link
    for (const v of ['javascript:alert(1)', 'JAVASCRIPT:x', ' data:text/html,x', 'http://a.example', 'https://github.com@evil.example/x', '//evil.example/x', '/\\\\evil.example', 'file:///etc/passwd', 'vbscript:x', 'https://']) assert(!address(v).href && !address(v).file, v);
    const at = { root: 'https://github.com/acme/repo/blob/main', dir: 'maps' }, to = v => online(address(v), at).href; assert.equal(to('../skills/ab/SKILL.md'), 'https://github.com/acme/repo/blob/main/skills/ab/SKILL.md'); assert.equal(to('x.md'), 'https://github.com/acme/repo/blob/main/maps/x.md');
    assert.equal(to('../../../../../evil/repo/x.md'), undefined, 'it never leaves the repository'); assert.equal(online(address('./x.md'), { root: 'javascript:alert(1)' }).href, undefined); assert.equal(points('one point').length, 1);
  },
  'the page and the pull request tell how a job is done, and carry no markup from the map'() {
    const { load } = require('./files.js'), { book } = require('./book.js'), ff = require('./flowform.js'), dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'flowform-')), f = path.join(dir, 'm.flow'), cli = a => require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'cli.js'), ...a], { cwd: dir, encoding: 'utf8' });
    fs.writeFileSync(f, 'title: T\nagent fc "Fact checker" tools: "web browser, </script><b>x" how: "Is it *true*? Is it new?" instructions: "./skills/check/SKILL.md, javascript:alert(1)"\ntrigger t "T"\nstep a "Check" by: fc ct: 1m\nend e "E"\nt starts a\na -> e "x"\n');
    const about = JSON.parse(book({ main: load(f), home: () => ({ root: 'https://acme.example/r' }), draw: () => '<svg/>' }).match(/id="data">(.*?)<\/script>/)[1]).pages.main.about.a.rows, row = h => (about.find(r => r[0] === h) || [])[1];
    assert.deepEqual([row('Can use')[0], row('How it is done').length, row('Skill'), row('Instructions')], ['web browser', 2, [{ text: 'check', href: 'https://acme.example/r/skills/check/SKILL.md' }], ['javascript:alert(1)']]);
    fs.writeFileSync(path.join(dir, 'none.flow'), ''); cli(['diff', 'none.flow', 'm.flow', 'out', '--repo', 'https://acme.example/r']);
    const md = fs.readFileSync(path.join(dir, 'out/summary.md'), 'utf8'); assert.match(md, /How the agents do their jobs/); assert.match(md, /skill \[check\]\(https:\/\/acme\.example\/r\/skills\/check\/SKILL\.md\)/); assert(!/<b>x|<\/script>/.test(md)); assert(!/\]\(javascript/.test(md));
  },
  'a map inside another one knows the programs and models around it'() {
    const { load } = require('./files.js'), { facts } = require('./parse.js'), dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'flowform-')), put = (f, t) => { fs.writeFileSync(path.join(dir, f), t); return path.join(dir, f); };
    put('in.flow', 'agent t "Translator" runtime: cc\nstep a "A" by: t ct: 1m'); const m = load(put('out.flow', 'system cc "Claude Code" model: opus as: owner\nmodel opus "Claude Opus"\ntrigger t "T"\nstep s "S" drill: ./in.flow\nt starts s'));
    const f = facts(m.maps['./in.flow'].g).t; assert.deepEqual([f.runtime, f.model, f.as], [{ name: 'Claude Code' }, { name: 'Claude Opus' }, 'owner']);
  },
  'notes that are not there, or are no notes, are named with what they should look like'() {
    const { notes } = require('./files.js'), f = path.join(fs.mkdtempSync(path.join(require('os').tmpdir(), 'flowform-')), 'n.json'), says = t => { if (t != null) fs.writeFileSync(f, t); try { return notes(f); } catch (e) { return e.message; } };
    for (const [t, want] of [[null, /^flowform: there is no file with notes at .*n\.json\. A page needs none: leave --notes out\. It looks like this: \{ "main"/], ['{ main: 1 }', /^flowform: the notes in n\.json are not JSON that can be read \(.*\)\. It looks like this/], ['[]', /have to name the map first/]]) assert.match(says(t), want);
    assert.deepEqual(says('{"main":{}}'), { main: {} });
  },
  'an agent named after a product is asked for its job'() {
    const { check } = require('./check.js'), say = t => { const g = parse(t); return check({ g, R: run(g), text: t }).map(x => x.text).join('\n'); };
    assert.match(say('title: T\nagent claude "Claude Code" limits: "x"\nend e "E"\nclaude -> e'), /named after a product.*write runtime: Claude Code/);
    assert.match(say('title: T\nagent g "Gemini 3 Pro" limits: "x"\nend e "E"\ng -> e'), /named after a product.*write model: Gemini 3 Pro/);
    assert.doesNotMatch(say('title: T\nagent t "Translator" runtime: Claude Code model: Gemini limits: "x"\nend e "E"\nt -> e'), /product/);
    assert.match(say('title: T\nagent claude "Claude Code" limits: "x"\nagent t "Translator" runtime: claude limits: "x"\nend e "E"\nclaude runs t\nt -> e'), /write system claude "Claude Code".*claude runs t/);
  },
  'times read the same everywhere'() { assert.deepEqual([1440, 1457, 90, 0.5, 10080, 24 * 60 * 24].map(fmt), ['1d', '1d', '1h 30m', '30s', '7d', '24d']); },
};
let bad = 0;
for (const [n, f] of Object.entries(module.exports = tests)) { try { f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n     ' + e.message); } }
process.exitCode = bad ? 1 : 0;
