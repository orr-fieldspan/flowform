#!/usr/bin/env node
// usage: node tools/test-picture.js    checks what a picture says: who does what, how the work moves, what a change brings
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os');
const { linkKey } = require('./parse.js'), { run } = require('./time.js'), { marks } = require('./diff.js'), { LIGHT, DARK, flat } = require('./theme.js'), { crew } = require('./nodes.js'), { path: road } = require('./path.js'), N = require('./nest.js'), ff = require('./flowform.js');
const { root, example, map, draw, change, real, words, all, groups, node, stretch, attr, shapes, has, before, placed, spread, sound, MAIL, chain, go } = require('./test-eyes.js');

const tests = {
  // ---- who does it ----
  'an agent is its job: one program runs six of them, and each has a hat and a colour of its own'() {
    const { svg, g } = draw('newsletter/newsletter'), team = crew(g, []), jobs = g.nodes.filter(n => n.kind === 'step' && team[n.id] && team[n.id].hat), tiles = jobs.map(n => node(svg, n.id));
    assert.equal(jobs.length, 6); assert.equal(new Set(jobs.map(n => JSON.stringify(team[n.id].hat.c))).size, 6, 'six colours'); assert.equal(new Set(tiles.map(t => attr(t, 'job'))).size, 6, 'six jobs');
    assert.equal(new Set(tiles.map(t => attr(t, 'runtime'))).size, 1, 'one program'); assert.equal(tiles.filter(t => attr(t, 'model')).length, 3, 'three of them use the other model');
    for (const t of tiles) assert(t.includes('class="ff-coin"'), 'the mark of the program');
    has(all(svg), ["an agent's hat shows its job", 'Claude Code does 6 jobs', 'Gemini 3 Pro is the model of 3 agents']);
  },
  'two chats of one program, or two models of one maker, have coins of their own, the same everywhere'() {
    const coins = m => { const { svg } = draw(m); return ['sort', 'draft'].map(id => (shapes(svg, node(svg, id)).join('') + node(svg, id)).includes('fill="#1b1f36" stroke="#aab2cf"')); };
    assert.deepEqual(coins(MAIL()), [false, false]); assert.deepEqual(coins(MAIL('\nsystem home "Claude Code"').replace('"Reply writer" runtime: desk', '"Reply writer" runtime: home')), [false, true]);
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
  'what sets the work off has a sign of its own: a letter, a phone, a clock, and a spark for anything else'() {
    const sign = name => { const { svg } = draw(MAIL().replace('New mail', name)); return [...node(svg, 'mail').matchAll(/ d="([^"]*)"/g)].map(m => m[1]).join(' '); }, letter = sign('New mail'); assert.equal(letter, sign('Email from a customer')); assert.equal(new Set([letter, sign('The phone rings'), sign('Every Monday'), sign('A new order')]).size, 4);
  },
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
  'a wait on the way back is as black as any other, and in a picture of a change it steps back'() {
    const late = m => m.replace('p: 15%?', 'p: 15% wait: 2h'), sign = svg => { const s = stretch(svg, 'send|rework|draft'); has(all(s), ['waits 2h']); return s.slice(0, s.indexOf('waits 2h')).split('<rect').slice(-2).join().includes('fill="var(--ink)"/>'); };
    assert.deepEqual([sign(draw(late(MAIL())).svg), sign(change(late(MAIL()), late(MAIL()).replace('ct: 1m', 'ct: 2m')).svg)], [true, false]);
  },
  'a share that nobody knows stands on its road, and the legend says what the sign means'() {
    const t = `role me "Me"\ntrigger t "Call"\nstep a "Ask" by: me ct: 5m\ngate g "Yes?"\nend won "Signed" status: done\nend no "Said no" status: aside\nt starts a\na -> g\ng -> won "yes" p: unknown\ng -> no "no" p: unknown`;
    for (const portrait of [false, true]) { const { svg } = draw(t, { portrait }); has(all(stretch(svg, 'g|hand|won')), [/yes.*\?%/s]); has(all(svg), ['a share that nobody knows yet']); } assert(!all(draw(MAIL()).svg).includes('?%'));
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
  'a minute is as long before as after, in every row, however short some pieces are'() {
    const waits = svg => [...svg.matchAll(/<path d="M([\d.]+),[\d.]+H([\d.]+)q([\d.]+),0 [^"]*?q0,-?[\d.]+ ([\d.]+),-?[\d.]+Z" fill="url\([^)]*\)" stroke="[^"]*" stroke-opacity="[^"]*" stroke-width="\.8"/g)].map(([, a, b, q, p]) => +(+b + +q - a + +p).toFixed(0));
    const was = MAIL().replace('wait: 1h', 'wait: 4h').replace(' p: 15%?', ' p: 1%'), now = was.replace('by: writer ct: 2m', 'by: writer ct: 2m wait: 4h').replace('by: sorter ct: 1m', 'by: sorter ct: 1s'), all_ = waits(change(was, now, { bare: true, foot: 1100 }).report.times.map(t => t.svg).join('')); assert.equal(all_.length, 3, `${all_}`); assert(Math.max(...all_) - Math.min(...all_) <= 1, `4h are ${all_.join(', ')} wide`);
  },
  'what is done again says how much of it is work, and in one sentence where it goes and how often'() {
    const t = words(draw(MAIL()).svg), again = t.join(' '); assert(t.includes('+11m') && t.includes('42s work'), t.join(' | ')); has(again, ['The round arrow is what is done again, on average: 15% est. go back to step 2, as often as it takes']); assert(!/\bpale\b/i.test(again), 'pale is what a change leaves alone');
    has(words(draw(MAIL('\nsend back draft "too long" p: 5%')).svg).join(' '), ['15% est. and 5% go back to step 2']);
  },
  'a step that is sent back to itself says so on its tile, for no road can show it'() {
    const again = MAIL('\ndraft back draft "the tests fail" p: 30%? max: 3'), tile = (svg, id = 'draft') => words(node(svg, id)).join(' ');
    for (const portrait of [false, true]) has(tile(draw(again, { portrait }).svg), ['the tests fail, 30% est. redone, at most 3 times']);
    has(words(draw(again).svg).join(' '), ['15% est. go back to step 2, as often as it takes and 30% est. to step 2, at most 3 times']); assert(!tile(draw(MAIL()).svg).includes('redone'));
    const now = change(MAIL(), again).svg, gone = change(again, MAIL()).svg, less = change(again, again.replace(' max: 3', '')).svg;
    has(all(now), ['A second round of step 2']); has(tile(now), ['new: the tests fail']); has(all(gone), ['The second round of step 2']); assert(shapes(gone, node(gone, 'draft')).join('').includes('line-through') || node(gone, 'draft').includes('line-through'), 'struck out'); has(tile(less), ['no limit any more']);
  },
  'below the rows it says what until a day means, and what has no time'() {
    const t = m => words(draw(m).svg).join(' '); has(t(MAIL().replace('wait: 1h', 'wait: until thu')), ['until Thu is 3d 12h on average']); has(t(MAIL().replace('wait: 1h', 'wait: until tue, thu')), ['until Tue or Thu is 2d 2h on average']); has(t(MAIL().replace(' ct: 1m', '')), ['Agents without a time are left out']); assert(!t(MAIL()).includes('left out'));
  },
  'a number with a gap in it says so, on top as well'() {
    const { svg } = draw(`unit: car\nrole me "Me"\ntrigger t "Car"\nstep a "Look" by: me ct: 5m\nstep b "Mend" by: me\nend e "Done"\nt starts a\na -> b\nb -> e`); has(all(svg), ['5m+', 'one step has no time yet', 'No time yet for Mend']);
    // what the map calls unknown is a gap too: a wait makes the way longer and not the work, and a cost makes the sum higher
    const some = more => draw(`unit: car\nrole me "Me"\ntrigger t "Car"\nstep a "Look" by: me ct: 5m wait: 1h\nstep b "Mend" by: me ct: 3m ${more}\nend e "Done"\nt starts a\na -> b\nb -> e`).svg, late = some('wait: unknown'), all_ = words(late);
    has(all(late), ['1h 8m+', 'from start to finish, one wait is unknown', 'wait unknown', 'Nobody knows how long the work waits before Mend']); assert(all_.includes('8m') && !all_.includes('8m+'), 'the work is known');
    assert(!all(some('wait: 2h')).includes('+')); has(all(some('cost: unknown').replace(/ct: 5m/, 'ct: 5m')), ['cost unknown']); has(all(draw(MAIL().replace('by: sorter ct: 1m', 'by: sorter ct: 1m cost: 2 USD').replace('ct: 2m wait: 1h', 'ct: 2m wait: 1h cost: unknown')).svg), ['2 USD+']);
  },
  'days of the week are said as people say them'() {
    const says = w => all(draw(MAIL().replace('wait: 1h', `wait: until ${w}`)).svg);
    for (const [w, t] of [['tue, thu', 'waits until Tue, Thu'], ['mon, tue, wed, thu, sat', 'waits until Mon–Thu, Sat'], ['mon, tue, wed, thu, fri', 'waits until a workday'], ['sun, mon, tue, wed, thu', 'waits until a workday'], ['sat, sun, mon', 'waits until Sat–Mon']]) has(says(w), [t]);
    has(says('mon, tue, wed, thu, sat'), ['until Mon–Thu or Sat is']); has(says('mon, tue, wed, thu, fri'), ['until a workday is']);
  },

  'only an agent that has no time is said to be left out, also where two ways meet'() {
    const t = MAIL('\nagent finder "Order finder"\nstep find "Find the order" by: finder ct: 3m\nsort -> find "order number"\nfind -> send "order"'), said = m => words(draw(m).svg).join(' '); assert(!said(t).includes('left out')); has(said(t.replace('by: finder ct: 3m', 'by: finder')), ['Agents without a time are left out']);
  },

  // ---- what a change brings ----
  'the sum of a row has a plus when nobody said how long a person works on a step'() {
    const some = MAIL().replace(' by: clerk ct: 2m', ' by: clerk'), rows = m => words(draw(m, { bare: true, foot: 720 }).report.times.map(t => t.svg).join('')); assert(rows(MAIL()).includes('1h 16m'), rows(MAIL()).join(' | ')); assert(rows(some).some(w => /^1h \d+m\+$/.test(w)), rows(some).join(' | '));
  },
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
  'beside the new share stands the old one, both counted in the same way, and before anything else that changed'() {
    const ask = (p, more = '') => MAIL().replace('p: 15%?', `p: ${p}${more}`), back = (a, b) => words(stretch(change(a, b).svg, 'send|rework|draft')); assert.deepEqual(back(ask('3/20'), ask('10%', ' ct: 20m')), ['wrong answer', '10% redone', 'was 15%', 'each round:', '20m work', 'new number']);
    has(back(ask('3/20'), ask('2/20')).join(' | '), ['2/20 redone | was 3/20']); has(back(ask('15%', ' ct: 9m'), ask('15%', ' ct: 5m')).join(' | '), ['each round: | 5m work | was 9m']);
  },
  'a way back with a time of its own says that each round takes it, on the road, on a phone and on a tile'() {
    const own = MAIL().replace('p: 15%?', 'p: 15% ct: 20m wait: 2h'); has(all(stretch(draw(own).svg, 'send|rework|draft')), ['15% redone | each round: | 20m work | waits 2h']); has(all(draw(own, { portrait: true }).svg), ['each round: | 20m work']);
    has(words(node(draw(MAIL('\ndraft back draft "too long" p: 5% ct: 3m')).svg, 'draft')).join(' '), ['too long, 5% redone, each round: 3m work']); assert(!all(draw(MAIL()).svg).includes('each round'), 'without one it is what the steps take');
  },
  'only what the map says itself is new or changed: the name that the tools give to what comes in stays pale'() {
    const now = MAIL().replace('mail starts sort', 'step log "Log it" by: clerk ct: 1m\nmail starts log\nlog -> sort "logged mail"'), said = (key, w) => stretch(change(MAIL(), now).svg, key).match(new RegExp(`fill="([^"]*)"[^>]*>${w}<`))[1]; assert.equal(said('mail|event|log', 'one run'), 'var(--mute)'); assert.equal(said('log|hand|sort', 'logged mail'), 'var(--added)');
  },
  'a line that is gone says what it did, and a road that is gone where it led'() {
    const with_ = (more, l) => MAIL(`\nstore book "Old answers"\n${more}`), a = change(with_('draft reads book\nsort writes book'), with_('sort writes book')).svg, b = change(with_('draft reads book\nsort writes book'), with_('draft reads book')).svg;
    has(stretch(a, 'draft|reads|book'), [/line-through[^>]*>read by step 2</]); has(stretch(b, 'sort|writes|book'), [/line-through[^>]*>writes to</, /line-through[^>]*>Old answers</]); assert(!all(a).includes('led to'));
  },
  'how much gets lost is green when it is less than before and red when it is more, also when nobody knows all of it'() {
    const t = (no, lost) => `unit: order\nrole me "Me"\ntrigger t "Order"\nstep a "Look" by: me ct: 5m\ngate g "Which?"\nend e "Sent" status: done\nend no "Told no" status: dropped\nend lost "Forgotten" status: dropped\nt starts a\na -> g\ng -> e "yes" p: ${lost === 'unknown' ? lost : `${100 - no - lost}%`}\ng -> no "no" p: ${no}%\ng -> lost "silence" p: ${lost}${lost === 'unknown' ? '' : '%'}`;
    const top = (a, b) => { const { svg } = b ? change(a, b) : draw(a), at = svg.indexOf('>dropped, never finished<'), said = [...svg.slice(0, at).matchAll(/fill="var\(--(\w+)\)"[^>]*>([^<]*)<\/text>/g)].slice(b ? -2 : -1).map(m => [m[2], m[1]]); return said.flat().join(' '); };
    assert.equal(top(t(13, 'unknown')), '13%+ lost'); assert.equal(top(t(13, 'unknown'), t(6, 2)), '13%+ → same 8% added'); assert.equal(top(t(13, 'unknown'), t(13, 9)), '13%+ → same 22% ink'); assert.equal(top(t(6, 2), t(13, 'unknown')), '8% → same 13%+ lost'); assert.equal(top(t(6, 2), t(6, 9)), '8% → same 15% lost');
  },
  'a sum of work says whose it is when agents have a part in it without a time'() {
    const t = MAIL().replace(' ct: 1m', '').replace(' ct: 2m', ''); has(all(draw(t).svg), ["2m 21s | of that is people's work"]); has(all(draw(MAIL().replace(' review: human', '')).svg), ['of that is work']);
  },
  'below a change it says what is new in how an agent does its job, beside what was there before'() {
    const job = (tools, how, more = '') => MAIL().replace('runtime: desk limits: "never answers', `runtime: desk`).replace('agent writer "Reply writer" runtime: desk', `agent writer "Reply writer" runtime: desk tools: "${tools}" how: "${how}"${more}`);
    const a = job('mail, files', 'Is it polite? Is it short?'), b = job('mail (read only), web search', 'Is it polite? Does every number have a source?', ' instructions: skills/reply/SKILL.md').replace('limits: "never sends"', 'limits: "never sends; never promises a date"'), { svg } = change(a, b), low = svg.slice(svg.indexOf('>What changes in how the job is done<')), t = all(low);
    has(t, ['Reply writer', 'Changed', 'everything → read only', 'web search', 'Does every number have a source?', 'reply', 'skills/reply/SKILL.md', 'never promises a date']); assert(!t.includes('Mail sorter'), 'who works as before has no card');
    for (const gone of ['files', 'Is it short?']) assert.match(low, new RegExp(`line-through[^>]*>${gone.replace('?', '\\?')}<`)); for (const same of ['Is it polite?', 'never sends']) assert.match(low, new RegExp(`fill="var\\(--mute\\)"[^>]*>${same.replace('?', '\\?')}<`));
    assert(!all(change(MAIL(), MAIL().replace('ct: 1m', 'ct: 2m')).svg).includes('What changes in how'), 'a time is no way of working'); has(all(change(MAIL(), MAIL('\nagent judge "Judge" how: "Is it true?"\nstep look "Look again" by: judge\n').replace('draft -> send "draft" review: human', 'draft -> look "draft"\nlook -> send "good draft"')).svg), ['What changes in how the job is done', 'Is it true?']);
    has(all(change(a, b, { portrait: true }).svg), ['What changes in how the job is done', 'everything → read only']);
  },
  'a program whose name has a comma in it stands in quotes in the legend'() {
    has(all(draw(MAIL().replace('"Claude Code"', '"Claude Code, one long chat"')).svg), ['“Claude Code, one long chat” does 2 jobs']); has(all(draw(MAIL()).svg), ['Claude Code does 2 jobs']);
  },
  'a number that is new says that there was none, and work that an agent takes over says how much it was'() {
    const none = MAIL().replace(' wait: 1h', ''), tile = (a, b) => { const { svg } = change(a, b); return { top: all(svg).split('New mail')[0], tile: words(node(svg, 'send')).join(' ') }; }, both = (a, b, l) => { const r = tile(a, b); for (const k of ['top', 'tile']) has(r[k], l); };
    both(none, MAIL(), ['waits 1h', 'no wait before']); both(MAIL(), none, ['no longer waits 1h']); both(MAIL(), MAIL().replace('wait: 1h', 'wait: 1h cost: 3 EUR'), ['costs 3 EUR', 'no cost before']); both(MAIL(), MAIL().replace('wait: 1h', 'wait: unknown'), ['wait unknown', 'was 1h']);
    both(MAIL(), MAIL().replace('by: clerk ct: 2m', 'by: writer'), ['was Clerk', 'was 2m work']); both(MAIL().replace('by: clerk ct: 2m', 'by: clerk ct: 2m? times: 3'), MAIL().replace('by: clerk ct: 2m', 'by: writer'), ['was 3 × 2m work']);
  },
  'what several steps have in common is said of all of them at once'() {
    const now = MAIL('\nrole boss "Noa"').replace('system desk "Claude Code"', 'system desk "Claude Code" as: boss'), t = all(change(MAIL('\nrole boss "Noa"'), now).svg); has(t, ['Steps 1 and 2 | use the login of Noa']);
  },
  'long names stay on their card, and a login is called by the first part of its name when all of it has no room'() {
    const m = (name, as = '') => `role me "Me"\nrole boss "${name}"\nsystem desk "Claude Code"${as}\nagent bot "Reader of all the requests that come in" runtime: desk\ntrigger t "Mail"\nstep a "Read it from the first word to the last" by: bot ct: 1m..15m cost: 1200.50 EUR wait: until mon, tue, wed, thu, sat\nstep b "Answer" by: me ct: 2m\nend e "Done"\nt starts a\na -> b\nb -> e`;
    for (const [name, says] of [['Noa', 'login of Noa'], ['Noa, owner of the bakery and its shop', 'login of Noa'], ['Customer service department of the shop', 'login of Customer service department of the shop']]) for (const portrait of [false, true]) {
      const { svg } = change(m(name), m(name, ' as: boss'), { portrait }), tile = node(svg, 'a'), [, x, w] = tile.match(/class="ff-hit" x="([-\d.]+)" y="[-\d.]+" width="([\d.]+)"/).map(Number);
      has(words(tile).join(' '), [portrait ? `login of ${name}` : says]); for (const q of placed(tile)) assert(q.l >= x - .5 && q.r <= x + w + .5, `“${q.t}” stands on its card`);
    }
  },
  'the sign of a wait ends before the number of the step that the work waits for'() {
    const at = placed(draw(MAIL().replace('by: writer ct: 2m', 'by: writer ct: 2m wait: until mon, tue, wed, thu, sat')).svg), sign = at.find(q => q.t === 'waits until Mon–Thu, Sat'), no = at.find(q => q.t === '2');
    assert(sign.l < no.l && Math.abs(sign.y - no.y) < 60, 'both stand over the road'); assert(sign.r + 12 < no.l, `the sign ends at ${sign.r}, and the number begins at ${no.l}`);
  },
  'what is gone is crossed out where it stood'() {
    const { svg } = change('supplier-bills/today', 'supplier-bills/proposed'); has(all(svg), ['Forgotten in a mailbox', 'does not happen any more', 'did not exist']); assert.match(svg, /line-through[^>]*>Forgotten/); before(all(svg), 'New', 'Gone');
  },

  // ---- where things stand ----
  'the road begins at the left, however long it is, and tiles of one row are equally tall'() {
    for (let n = 2; n < 16; n++) { const { report } = draw(chain(n)); assert(report.box.t.cx < report.w * .4, `${n} steps: it begins at ${report.box.t.cx} of ${report.w}`); assert.equal(report.crossings, 0); }
    for (let n = 3; n < 10; n++) { const { report } = draw(chain(n, '\nstep x "Beside it" by: me ct: 5m\ns0 -> x "copy"\nx -> s2 "other paper"')); assert(report.box.t.cx < report.w * .4 && report.box.t.cx < report.box.s0.cx, `${n} steps, two of them side by side: it begins at ${report.box.t.cx} of ${report.w}`); }
    const { report } = draw('newsletter/newsletter'), foot = id => Math.round(report.box[id].all[3]); assert.deepEqual([foot('find'), foot('write')], [foot('check'), foot('check')]);
  },
  'where two ways want the same side of a tile, the one that most of the work takes has it'() {
    const { layout, turns } = require('./layout.js'), { g, R } = example('print-proofs/today'), way = road(g, R), P = layout(g, { run: R, way }).P, t = turns(g, way, P, [60, 60]), key = (from, to) => way.segments.find(s => s.from === from && s.to === to).key;
    assert.equal(P.proof[0], P.look[0]); assert(t[key('proof', 'look')], 'the main road turns round beside its tiles'); assert(!t[key('fix', 'proof')], 'the detour does not');
  },
  'a question with three answers sends the third one along between the rows, without a side step'() {
    for (const [n, key] of [['freight-quotes/today', 'reply|hand|silent'], ['landscaping-quotes/today', 'reply|hand|silent'], ['renovation-extras/proposed', 'noted|hand|declined']]) { const way = groups(draw(n).svg, `class="ff-link" data-key="${key}"`)[0].match(/ d="([^"]*)"/)[1]; assert.equal((way.match(/A/g) || []).length, 2, `${n}: ${way}`); }
  },
  'where one road passes under another it stops short of it, so nobody turns off there'() {
    const { svg, report } = draw('bug-reports/proposed'); assert(report.bridges > 0); assert.equal([...svg.matchAll(/<g stroke-linecap="butt"><path [^>]*stroke="var\(--bed\)"/g)].length, report.bridges);
  },
  'an end that is gone stands near the question that led to it'() {
    const { report } = change('bug-reports/today', 'bug-reports/proposed'), [x, y] = ['cx', 'all'].map(k => [report.box.unheard, report.box.gets].map(b => (k === 'cx' ? b.cx : b.all[1]))); assert(Math.abs(x[0] - x[1]) < 40 && Math.abs(y[0] - y[1]) < 260, `${x} ${y}`);
  },
  'no road runs over anybody, and nothing is hidden'() {
    for (const n of ['newsletter/newsletter', 'supplier-bills/today', 'supplier-bills/proposed', 'dubbing/head', 'hotel-groups/today', 'solar-installs/proposed', 'returns']) { const { report } = draw(n); assert.equal(report.crossings, 0, n); assert.deepEqual(report.covered, [], n); }
  },
  'words at the right edge get a wider page, and none stands outside it'() {
    for (const n of ['newsletter/newsletter', 'charity-funder-reports/today', 'supplier-bills/today', 'renovation-extras/today', 'renovation-extras/proposed']) { const { svg, report } = draw(n), [l, a, r, b] = spread(svg); assert(l >= 14, `${n}: “${a}”`); assert(report.w - r >= 14, `${n}: “${b}”`); }
  },
  'a long map is drawn in a moment'() { const t = Date.now(), { report } = draw(chain(120)); assert(Date.now() - t < 5000); assert.equal(report.crossings, 0); },

  // ---- files, palettes, motion ----
  'names of any kind give a file that every program can read'() {
    const odd = ['<b>&amp;"', "O'Brien & Söhne", 'שלום לכולם', '請求書を確認する', '🚀 Go 👩‍💻', 'a'.repeat(120), '‮reversed', ']]>', '--><!--'], q = s => `"${s.replace(/"/g, '')}"`, t = `title: ${odd[0]}\nunit: ${odd[1]}\nagent a ${q(odd[4])} runtime: ${q(odd[0])} model: ${q(odd[2])} limits: ${q(odd[5])}\nrole r ${q(odd[2])}\ntrigger t ${q(odd[7])}\n${odd.map((s, i) => `step s${i} ${q(s)} by: ${i % 2 ? 'a' : 'r'} ct: 1m`).join('\n')}\nend e ${q(odd[8])}\nt starts s0\n${odd.slice(1).map((s, i) => `s${i} -> s${i + 1} ${q(s)}`).join('\n')}\ns${odd.length - 1} -> e`;
    for (const opt of [{}, { portrait: true }, { motion: true }]) sound(flat(draw(t, opt).svg, 'light'));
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
module.exports = go(tests);
