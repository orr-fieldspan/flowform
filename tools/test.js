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
  'unknown shares give no average'() {
    const r = run(parse(`step a "A" ct: 1m\ngate g "?"\nend x "X"\nend y "Y"\na -> g\ng -> x p: unknown\ng -> y p: unknown`));
    assert.equal(r.average, null);
    assert.equal(r.paths.length, 2);
  },
  'a drill map supplies its parent step'() {
    const c = run(parse(`step a "A" ct: 20s\nstep b "B" ct: 60s\na -> b`));
    near(run(parse(`trigger t "T"\nstep s "S" drill: ./c.flow\nt starts s`), { './c.flow': c }).main.work, 80 / 60);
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
  'portrait turns the run downwards'() {
    const { layout } = require('./layout.js'), g = parse('step a "A" at: 0,0\nstep b "B" at: 1,0\nstep c "C" at: 1,1\na -> b\nb -> c'), P = layout(g, { portrait: true }).P;
    assert(P.b[1] > P.a[1] && P.b[0] === P.a[0] && P.c[1] === P.b[1] && P.c[0] > P.b[0]);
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
