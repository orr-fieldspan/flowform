#!/usr/bin/env node
// usage: node tools/test-picture.js    checks what a picture says: who does what, how the work moves, what a change brings
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os');
const { parse, linkKey } = require('./parse.js'), { run } = require('./time.js'), { load } = require('./files.js'), { marks } = require('./diff.js'), { LIGHT, DARK, flat } = require('./theme.js'), { crew } = require('./nodes.js'), { path: road } = require('./path.js'), N = require('./nest.js'), ff = require('./flowform.js');
const root = path.join(__dirname, '../examples'), example = n => load(path.join(root, n + '.flow')), map = t => { const g = parse(t); return { g, R: run(g), children: {} }; }, of = m => (typeof m === 'string' ? (m.includes('\n') ? map(m) : example(m)) : m);
// a map as a file has it, and what the drawing says about itself; two maps: what changes from the one to the other
const draw = (m, opt = {}) => { const { g, R, children } = of(m), report = {}; return { g, R, report, svg: ff.render(g, { motion: false, children, ribbons: [{ R }], report, ...opt }) }; };
const change = (a, b, opt = {}) => { const [A, B] = [of(a), of(b)], d = ff.diff(A.g, B.g); return { d, ...draw({ g: d.union, children: { ...A.children, ...B.children } }, { status: d.status, security: true, ribbons: [{ R: A.R }, { R: B.R, hl: marks(A.R, B.R) }], ...opt }) }; };
const real = t => t.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const words = svg => [...svg.matchAll(/<text[^>]*>(.*?)<\/text>/gs)].map(m => real(m[1]).trim()), all = svg => words(svg).join(' | ');
// every group that has this in its tag, with all that is in it
const groups = (svg, tag) => {
  const out = []; for (let i = svg.indexOf(tag); i >= 0; i = svg.indexOf(tag, i + 1)) {
    const from = svg.lastIndexOf('<', i), re = /<g\b[^>]*>|<\/g>/g; re.lastIndex = from; let deep = 0, m; while ((m = re.exec(svg))) { deep += m[0] === '</g>' ? -1 : m[0].endsWith('/>') ? 0 : 1; if (!deep) break; } out.push(svg.slice(from, re.lastIndex));
  }
  return out;
};
const node = (svg, id) => groups(svg, `class="ff-node" data-id="${id}"`).join('') + groups(svg, `class="ff-tile" data-id="${id}"`).join(''), stretch = (svg, key) => groups(svg, `class="ff-words" data-key="${key}"`).join('');
const attr = (t, name) => (t.match(new RegExp(` data-${name}="([^"]*)"`)) || [])[1];
// the shapes and colours that a group takes from the store at the end of the file
const stored = (svg, id) => { const at = svg.indexOf(` id="${id}"`), from = svg.lastIndexOf('<', at), tag = svg.slice(from + 1).match(/^\w+/)[0]; return tag === 'g' ? groups(svg, ` id="${id}"`)[0] : svg.slice(from, svg.indexOf(`</${tag}>`, from)); };
const shapes = (svg, part) => [...part.matchAll(/(?:href="|url\()#([\w-]+)/g)].map(m => stored(svg, m[1]));
const has = (t, list) => { for (const w of list) assert(w instanceof RegExp ? w.test(t) : t.includes(w), `the picture does not say ${w}`); };
const before = (t, a, b) => assert(t.indexOf(a) >= 0 && t.indexOf(a) < t.indexOf(b), `“${a}” stands before “${b}”`);

const MAIL = (more = '') => `title: Answer the mail
system desk "Claude Code"
agent sorter "Mail sorter" runtime: desk goal: "a label" limits: "never answers; never deletes a mail"
agent writer "Reply writer" runtime: desk model: Gemini 3 Pro limits: "never sends"
role clerk "Clerk"
trigger mail "New mail"
step sort "Sort it" by: sorter ct: 1m
step draft "Draft a reply" by: writer ct: 2m
step send "Read and send" by: clerk ct: 2m wait: 1h
end sent "Answered" status: done
mail starts sort
sort -> draft "sorted mail"
draft -> send "draft" review: human
send back draft "wrong answer" p: 15%?
send -> sent${more}`;
const chain = (n, more = '') => `role me "Me"\ntrigger t "Order"\n${Array.from({ length: n }, (_, i) => `step s${i} "Step number ${i}" by: me ct: 5m`).join('\n')}\nend e "Done"\nt starts s0\n${Array.from({ length: n - 1 }, (_, i) => `s${i} -> s${i + 1} "paper ${i}"`).join('\n')}\ns${n - 1} -> e${more}`;

const tests = {
  // ---- who does it ----
  'an agent is its job: one program runs six of them, and each has a hat and a colour of its own'() {
    const { svg, g } = draw('newsletter/newsletter'), team = crew(g, []), jobs = g.nodes.filter(n => n.kind === 'step' && team[n.id] && team[n.id].hat), tiles = jobs.map(n => node(svg, n.id));
    assert.equal(jobs.length, 6); assert.equal(new Set(jobs.map(n => JSON.stringify(team[n.id].hat.c))).size, 6, 'six colours'); assert.equal(new Set(tiles.map(t => attr(t, 'job'))).size, 6, 'six jobs');
    assert.equal(new Set(tiles.map(t => attr(t, 'runtime'))).size, 1, 'one program'); assert.equal(tiles.filter(t => attr(t, 'model')).length, 3, 'three of them use the other model');
    for (const t of tiles) assert(t.includes('class="ff-coin"'), 'the mark of the program');
    has(all(svg), ["an agent's hat shows its job", 'Claude Code does 6 jobs', 'Gemini 3 Pro is the model of 3 agents']);
  },
  'icon: picks the hat, the same agent has the same hat at each of its steps, and people have none'() {
    const { svg } = draw(`agent a "Helper" icon: mail runtime: Claude Code\nrole p "Pat"\ntrigger t "T"\nstep x "First" by: a ct: 1m\nstep y "Second" by: p ct: 1m\nstep z "Third" by: a ct: 1m\nend e "E"\nt starts x\nx -> y\ny -> z\nz -> e`), job = id => attr(node(svg, id), 'job');
    assert.deepEqual([job('x'), job('y'), job('z')], ['mail', undefined, 'mail']);
    has(all(draw(MAIL('\nstep file "File it" by: sorter ct: 1m').replace('send -> sent', 'send -> file\nfile -> sent')).svg), ['Claude Code does 2 jobs in 3 steps']);
  },
  'the tile says who, how long, what never happens, and where the job is written down'() {
    const { svg } = draw('newsletter/newsletter'), t = all(node(svg, 'check')); has(t, ['Check every fact', 'Fact checker', '6 × 4m work, all at once', 'never rewrites,', 'only marks']);
    assert.equal(attr(node(svg, 'check'), 'no'), '3'); has(all(node(svg, 'approve')), ['Read and approve', 'Editor', '15m work', 'Human sign-off']);
    has(all(svg), ['what it can use', 'written instructions that it follows']); assert(!all(draw(MAIL()).svg).includes('what it can use'), 'the legend explains only what is there');
  },
  'below the picture it says how each agent does its job, with its skill'() {
    const t = all(draw('newsletter/newsletter').svg); before(t, 'Time for one issue', 'How each agent does its job'); has(t, ['web browser', 'web search', 'Does the source still open?', 'fact-check', 'skills/fact-check/SKILL.md', 'no tools, only what comes in']);
    assert(!all(draw(MAIL()).svg).includes('How each agent does its job'), 'a map that does not say it has no such part');
  },
  'limits that are too long for a tile end in dots, are reported, and stand in full below'() {
    const long = 'never sends anything by itself; never promises a date; never talks about prices; never opens a file that somebody attached; never answers a lawyer; never writes to a private address', t = MAIL().replace('"never sends"', `"${long}" how: "Is it polite?"`), { report, svg } = draw(t);
    assert.deepEqual(report.cut, [['draft', ['limits']]]); assert.match(all(node(svg, 'draft')), /…/); has(words(svg).join(' '), ['never writes to a private address']); assert.deepEqual(draw(MAIL()).report.cut, []);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), f = path.join(dir, 'm.flow'); fs.writeFileSync(f, t); assert.match(require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'cli.js'), 'check', f], { encoding: 'utf8' }), /the limits on "Draft a reply" are too long/);
  },

  // ---- how the work moves ----
  'the work gets a line from every step, in the colour of whoever did it'() {
    const { svg, g, R, report } = draw('newsletter/newsletter'), way = road(g, R).segments, main = way.filter(s => R.main.items.some(x => x.key === s.key)); let last = -1;
    for (const s of main) {
      const own = shapes(svg, stretch(svg, linkKey(s.l))), sheet = own[own.length - 1]; assert(s.done.length >= last, 'the work keeps what it has'); last = s.done.length;
      if (s.done.length) assert(sheet.includes(report.box[s.done[s.done.length - 1].id].hue), `the last line on the way to ${s.to} has the colour of ${s.done[s.done.length - 1].id}`);
    }
    assert.equal(last, 7); has(all(svg), ['the work: each step fills in a line']); for (const n of ['10 stories', 'marked draft', 'approved issue']) assert(words(svg).includes(n), n);
  },
  'work that waits stands in a row, and its sign says how long, whoever says it'() {
    const row = (wait, on = '') => { const { svg } = draw(`role me "Me"\ntrigger t "Order"\nstep a "Pack" by: me ct: 5m\nstep b "Send" by: me ct: 5m${wait}\nend e "Done"\nt starts a\na -> b "parcel"${on}\nb -> e`), s = stretch(svg, 'a|hand|b'); return [[...s.matchAll(/<use /g)].length, words(s).filter(w => /wait/.test(w)), words(node(svg, 'b')).filter(w => /wait/.test(w))]; };
    const [none, short, day, week, arrow] = [row(''), row(' wait: 30m'), row(' wait: 1d'), row(' wait: 7d'), row('', ' wait: 3d?')];
    assert.deepEqual(none, [1, [], []]); assert.deepEqual([short[1], day[1], week[1]], [['waits 30m'], ['waits 1d'], ['waits 7d']]); assert(short[0] < day[0] && day[0] < week[0], 'the longer, the more'); assert.deepEqual([arrow[1], arrow[2]], [['waits 3d est.'], []], 'once, and never without the time');
  },
  'what is sent back takes a road of its own, with the answer and how often'() {
    const { svg, report } = draw('newsletter/newsletter'), key = 'right|rework|write', link = groups(svg, `class="ff-link" data-key="${key}"`)[0]; assert(link, 'a road like the others'); has(all(stretch(svg, key)), ['no · 30%']); assert.equal(report.crossings, 0);
    has(all(stretch(draw(MAIL()).svg, 'send|rework|draft')), ['wrong answer', '15% est. redone']);
  },
  'the time of a way back stands beside it and not on the step it leaves, and it says how many times at most'() {
    const { svg } = draw(MAIL().replace('p: 15%?', 'p: 15% max: 2 ct: 20m').replace('by: clerk ct: 2m', 'by: clerk')), back = stretch(svg, 'send|rework|draft');
    has(all(back), ['wrong answer', '15% redone', 'at most twice', '20m work']); assert(!all(node(svg, 'send')).includes('20m'), 'the clerk does not do it');
    const under = words(svg).join(' '); has(under, ['15% go back to step 2, at most twice']); assert(!under.includes('as often as it takes'));
    has(words(draw(MAIL()).svg).join(' '), ['go back to step 2, as often as it takes']);
  },
  'the road is as wide as the share of the work that takes it, and piles say how it ended'() {
    const t = all(draw('supplier-bills/today').svg); has(t, ['80% of bills', '17% of bills', '3% of bills', 'the wider the road, the more bills']); assert(draw('hotel-groups/today').svg.includes('class="ff-shared"'), 'where two ways run together they are one road');
  },
  'of several good ends only the one that all of it is for is bright, and a loss is called by its name'() {
    const t = `role me "Me"\ntrigger t "Call"\nstep a "Ask" by: me ct: 5m\ngate g "Yes?"\nend won "Signed" status: done income: 900 USD\nend no "Said no" status: done\nend lost "Forgotten" status: dropped\nt starts a\na -> g\ng -> won "yes" p: 40%\ng -> no "no" p: 30%\ng -> lost "nothing" p: 30%`, { svg } = draw(t), pale = id => shapes(svg, node(svg, id)).join('').includes('#d9efe1');
    assert.deepEqual([pale('won'), pale('no')], [false, true]); has(all(svg), ['end as “Forgotten”']);
  },
  'a conductor stands on a stage with everybody it runs, and has no number'() {
    const { svg, report } = draw(MAIL('\nagent lead "Mail lead" runtime: desk\nlead runs sort\nlead runs draft')), top = id => report.box[id].all[1]; assert.equal(groups(svg, 'class="ff-stage" data-id="lead"').length, 1); assert.equal(attr(node(svg, 'lead'), 'no'), undefined);
    assert.deepEqual(['sort', 'draft', 'send'].map(id => attr(node(svg, id), 'no')), ['1', '2', '3']); assert(top('lead') < Math.min(top('sort'), top('draft')), 'above them');
  },

  // ---- how long, and what it costs ----
  'the time rows and the tiles say the same'() {
    const { svg, R } = draw('newsletter/newsletter'), t = all(svg), row = t.slice(t.indexOf('Time for one issue'), t.indexOf('Hatched is waiting')); assert.equal(ff.fmt(R.main.total), '3h 49m'); assert.equal(words(svg).filter(w => w === '3h 49m').length, 2, 'on top and at the end of the row');
    has(row, ['6m', '9m', '4m', '+6m', '5m', '3m', 'waits 3h', '15m', '1m']); has(t, ['of work in all, some of it side by side', '30% go back to step 2']);
  },
  'each way to an end has a row, with its share, and ends that come at the same time share one'() {
    const t = all(draw('supplier-bills/today').svg), rows = t.slice(t.indexOf('Time for one bill')); before(rows, 'Bill paid', 'Paid after a check'); before(rows, 'Paid after a check', 'Forgotten in a mailbox'); has(rows, ['4d 12h', '9d 12h', 'after 1d', 'All rows have one scale']);
  },
  'a number with a gap in it says so, on top as well'() {
    const { svg } = draw(`unit: car\nrole me "Me"\ntrigger t "Car"\nstep a "Look" by: me ct: 5m\nstep b "Mend" by: me\nend e "Done"\nt starts a\na -> b\nb -> e`); has(all(svg), ['5m+', 'one step has no time yet', 'No time yet for Mend']);
  },

  // ---- what a change brings ----
  'a change says what to look at twice before anything else, in red, in the picture and in its words'() {
    const now = MAIL().replace('never answers; never deletes a mail', 'never answers').replace(' review: human', '').replace('wait: 1h', 'wait: 10m'), { svg } = change(MAIL(), now), t = all(svg); before(t, 'Risk', 'Changed');
    has(t, ['human sign-off is gone', 'limit gone: “never deletes a mail”', 'waits 10m, was 1h']); assert(svg.match(/<desc[^>]*>([^<]*)/)[1].includes('Risk: limit gone')); has(all(node(svg, 'sort')), ['never deletes a mail']); assert(stretch(svg, 'draft|hand|send').includes('var(--lost)'));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')); fs.writeFileSync(path.join(dir, 'a.flow'), MAIL()); fs.writeFileSync(path.join(dir, 'b.flow'), now); require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'cli.js'), 'diff', 'a.flow', 'b.flow', 'out'], { cwd: dir });
    const md = fs.readFileSync(path.join(dir, 'out/summary.md'), 'utf8'); before(md, '**Risk:** limit gone', '**Changed**'); before(fs.readFileSync(path.join(dir, 'out/diff.html'), 'utf8'), '<b class="risk">Risk</b>', '<b class="changed">Changed</b>');
  },
  'a change keeps the old beside the new, and what stays is pale'() {
    const { svg } = change('newsletter/today', 'newsletter/newsletter'), t = all(svg); has(t, ['4h 12m', '3h 49m', '15m, was 45m', 'Before', 'After', /The main reasons?: “Read and approve” takes 15m, was 45m/]);
    has(all(change(MAIL(), MAIL().replace('by: clerk', 'by: writer').replace('"Read and send"', '"Send it"')).svg), ['was “Read and send”', 'was Clerk']); has(all(change(MAIL(), MAIL('\nstore b "Book"\nsend writes b')).svg), ['New', 'Book']);
  },
  'a way out that leads elsewhere now says where it led, and is not told as something gone'() {
    const t = to => `role me "Me"\ntrigger t "Order"\nstep a "Look" by: me ct: 5m\ngate g "All there?"\nstep b "Ask" by: me ct: 5m\nstep c "Pack" by: me ct: 5m\nstep d "Send" by: me ct: 5m\nend e "Done"\nt starts a\na -> g\ng -> b "no" p: 20%\ng -> ${to} "yes" p: 80%\nb -> c\nc -> d\nd -> e`, { svg } = change(t('c'), t('d')), w = all(svg);
    has(w, [/now leads to step \d, before to step \d/, /led to step \d before/]); assert(!words(svg).includes('Gone'));
  },
  'what is gone is crossed out where it stood'() {
    const { svg } = change('supplier-bills/today', 'supplier-bills/proposed'); has(all(svg), ['Forgotten in a mailbox', 'does not happen any more', 'did not exist']); assert.match(svg, /line-through[^>]*>Forgotten/); before(all(svg), 'New', 'Gone');
  },

  // ---- where things stand ----
  'the road begins at the left, however long it is, and tiles of one row are equally tall'() {
    for (let n = 2; n < 16; n++) { const { report } = draw(chain(n)); assert(report.box.t.cx < report.w * .4, `${n} steps: it begins at ${report.box.t.cx} of ${report.w}`); assert.equal(report.crossings, 0); }
    const { report } = draw('newsletter/newsletter'), foot = id => Math.round(report.box[id].all[3]); assert.deepEqual([foot('find'), foot('write')], [foot('check'), foot('check')]);
  },
  'where two ways want the same side of a tile, the one that most of the work takes has it'() {
    const { layout, turns } = require('./layout.js'), { g, R } = example('print-proofs/today'), way = road(g, R), P = layout(g, { run: R, way }).P, t = turns(g, way, P, [60, 60]), key = (from, to) => way.segments.find(s => s.from === from && s.to === to).key;
    assert.equal(P.proof[0], P.look[0]); assert(t[key('proof', 'look')], 'the main road turns round beside its tiles'); assert(!t[key('fix', 'proof')], 'the detour does not');
  },
  'no road runs over anybody, on paper and on a phone, and nothing is hidden'() {
    for (const n of ['newsletter/newsletter', 'supplier-bills/today', 'supplier-bills/proposed', 'dubbing/head', 'hotel-groups/today', 'solar-installs/proposed', 'returns']) for (const portrait of [false, true]) { const { report } = draw(n, { portrait }); assert.equal(report.crossings, 0, n); assert.deepEqual(report.covered, [], n); if (portrait) assert(report.w <= 960, `${n} is ${report.w} wide`); }
  },
  'words at the right edge get a wider page, and none stands outside it'() {
    for (const n of ['newsletter/newsletter', 'charity-funder-reports/today', 'supplier-bills/today']) for (const portrait of [false, true]) {
      const { svg, report } = draw(n, { portrait }), said = groups(svg, 'class="ff-words"').join(''); for (const [, x, size, a, t] of said.matchAll(/<text x="([-\d.]+)" y="[-\d.]+" font-size="([\d.]+)"(?:(?! text-anchor)[^>])*(?: text-anchor="(\w+)")?[^>]*>(.*?)<\/text>/g)) { const w = require('./type.js').width(real(t), +size), l = +x - (a === 'middle' ? w / 2 : a === 'end' ? w : 0); assert(l > -1 && l + w < report.w + 1, `${n}: “${real(t)}”`); }
    }
  },
  'a long map is drawn in a moment'() { const t = Date.now(), { report } = draw(chain(120)); assert(Date.now() - t < 5000); assert.equal(report.crossings, 0); },

  // ---- files, palettes, motion ----
  'names of any kind give a file that every program can read'() {
    const odd = ['<b>&amp;"', "O'Brien & Söhne", 'שלום לכולם', '請求書を確認する', '🚀 Go 👩‍💻', 'a'.repeat(120), '‮reversed', ']]>', '--><!--'], q = s => `"${s.replace(/"/g, '')}"`, t = `title: ${odd[0]}\nunit: ${odd[1]}\nagent a ${q(odd[4])} runtime: ${q(odd[0])} model: ${q(odd[2])} limits: ${q(odd[5])}\nrole r ${q(odd[2])}\ntrigger t ${q(odd[7])}\n${odd.map((s, i) => `step s${i} ${q(s)} by: ${i % 2 ? 'a' : 'r'} ct: 1m`).join('\n')}\nend e ${q(odd[8])}\nt starts s0\n${odd.slice(1).map((s, i) => `s${i} -> s${i + 1} ${q(s)}`).join('\n')}\ns${odd.length - 1} -> e`;
    for (const opt of [{}, { portrait: true }, { motion: true }]) {
      const svg = flat(draw(t, opt).svg, 'light'), open = []; assert(!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(svg)); let at = 0;
      for (const m of svg.matchAll(/<(\/?)([\w:]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g)) { assert(!svg.slice(at, m.index).includes('<'), svg.slice(at, m.index)); at = m.index + m[0].length; if (m[1]) assert.equal(open.pop(), m[2]); else if (!m[4]) open.push(m[2]); }
      assert.deepEqual(open, []); assert(!/&(?!(amp|lt|gt|quot|#\d+);)/.test(svg)); assert(!/NaN|undefined|Infinity/.test(svg.replace(/>[^<]*</g, '><')));
    }
  },
  'both palettes name the same colours, and a file has the colours themselves'() {
    assert.deepEqual(Object.keys(DARK).sort(), Object.keys(LIGHT).sort()); const { svg } = draw(MAIL()); for (const t of ['light', 'dark', 'auto']) assert(!flat(draw(MAIL(), { theme: t }).svg, t).includes('var(--'), t); assert(svg.includes('var(--ink)'));
  },
  'the work moves along the road, and stands still for whoever asked for less motion'() {
    const { svg } = draw(MAIL(), { motion: true }), still = draw(MAIL()).svg; assert(/<animateMotion/.test(svg) && !/<animate/.test(still)); assert.match(svg, /@media print,\(prefers-reduced-motion:reduce\)\{[^@]*\.anim\{display:none\}[^@]*\.still\{display:inline\}/); assert(svg.includes('ff-work still'), 'the still work is there as well');
    const places = [...svg.matchAll(/keyPoints="([^"]+)"/g)].flatMap(m => m[1].split(';').map(Number)); assert(places.length && places.every(v => v >= 0 && v <= 1), 'nobody leaves the road');
  },
  'a map that stands open keeps the wait of its step, and the work waits on the road there too'() {
    const files = { 'today.flow': '', 'query.flow': '' }; for (const f in files) files[f] = fs.readFileSync(path.join(root, 'supplier-bills', f), 'utf8'); const level = N.load(f => files[f] ?? null, 'today.flow'), shut = N.draw(level, { opened: [], motion: true }), open = N.draw(level, { opened: N.openable(level), motion: true });
    for (const { svg } of [shut, open]) { has(all(svg), ['waits 1d est.', 'waits 3d est.']); assert(!/keyPoints="[^"]*-/.test(svg)); } assert(open.svg.includes('class="ff-minus"')); assert(!shut.svg.includes('class="ff-minus"'));
    assert.deepEqual(shut.opened.layout.P, ff.layout(level.g, { children: level.children, run: level.R }).P, 'a page gives everything the places that a file gives it');
  },
  'the picture has what a page holds on to'() {
    const { svg, report } = draw('hotel-groups/today', { bare: true, minW: 0, motion: true }), box = report.box[Object.keys(report.box)[1]]; for (const c of ['ff-tile', 'ff-node', 'ff-link', 'ff-words', 'ff-shared', 'ff-work', 'ff-hit', 'anim']) assert(svg.includes(`class="${c}`), c);
    for (const k of ['cx', 'glyph', 'text', 'all', 'hue', 'work', 'rest']) assert(box[k], k); for (const k of ['w', 'h', 'box', 'legend', 'crossings', 'covered', 'over', 'cut', 'loop']) assert(k in report, k); assert(!words(svg).includes('Answer a group request'), 'the page has a title of its own');
    assert(draw('supplier-bills/today').svg.includes('class="ff-plus'), 'a step with a map inside can be opened');
  },
};
let bad = 0;
for (const [n, f] of Object.entries(module.exports = tests)) { try { f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n     ' + e.message.split('\n').slice(0, 12).join('\n     ')); } }
process.exitCode = bad ? 1 : 0;
