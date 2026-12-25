#!/usr/bin/env node
/* Checks the kit itself: every example map is clean, every snippet in the instructions can be read, and the scripts run where others put them.
   node kit/test.js */
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), plugin = path.join(root, 'plugins/flowform'), skill = path.join(plugin, 'skills/flowform'), kit = path.join(skill, 'scripts/kit');
const { repair, lint, findings } = require(path.join(kit, 'lint.js')), { parse } = require('../tools/parse.js');
const { load } = require('../tools/files.js'), check = f => require('../tools/check.js').check(load(f, { tolerant: true })).filter(x => x.level !== 'note');
const bad = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-'));

// the example library: nothing to fix, in any map, and its story tells every stop once, with the number it has on the picture
const { read } = require(path.join(kit, 'read.js')), { story, text, short } = require(path.join(kit, 'story.js')), { path: road } = require('../tools/path.js');
function told(f) {
  const m = read(f), s = story(m), at = road(m.g, m.R).at, seen = {}, walk = l => l.forEach(x => { if (!x.joins && !x.again) (seen[x.id] ??= []).push(x.no); (x.ways || []).forEach(w => walk(w.then || [])); }); walk(s.story); s.also.forEach(a => walk(a.then));
  return [text(s), short(s)] && m.g.nodes.filter(n => ['trigger', 'step', 'gate', 'end'].includes(n.kind)).filter(n => !seen[n.id] || seen[n.id].length > 1 || seen[n.id][0] !== at[n.id]).map(n => n.name);
}
// every sentence that the kit writes about a map: no word twice in a row, no hole, no two marks at the end
function slips(f) {
  const m = read(f), page = require(path.join(kit, 'page.js')).dress('<style></style><main></main>', m).replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '\n');
  return [require(path.join(kit, 'confirm.js')).confirm(m), require(path.join(kit, 'numbers.js')).table(m), text(story(m)), page].join('\n').split('\n').filter(l => /\b(?!that\b|had\b)([a-z]+) \1\b/i.test(l) || /undefined|NaN|\[object|\?\.|,,|\s,/.test(l));
}
const list = JSON.parse(fs.readFileSync(path.join(root, 'examples', 'library.json'), 'utf8'));
let maps = 0;
for (const e of list) {
  const dir = path.join(root, 'examples', e.name);
  for (const [k, f] of Object.entries(e.files)) if (!fs.existsSync(path.join(dir, f))) bad.push(`examples/${e.name}: ${k} file ${f} is not there`);
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => x.endsWith('.flow')) : []) {
    maps++;
    for (const x of lint(path.join(dir, f)).out) if (x.level === 'fix') bad.push(`examples/${e.name}/${f}${x.line ? ':' + x.line : ''}: ${x.text}`);
    for (const n of told(path.join(dir, f))) bad.push(`examples/${e.name}/${f}: the story does not tell "${n}" once, with its number on the picture`);
    for (const l of slips(path.join(dir, f))) bad.push(`examples/${e.name}/${f}: the kit writes "${l.trim()}"`);
  }
}

// the head of the skill: some programs read it strictly, and leave out the whole skill when a value holds a colon and a space
const head = Object.fromEntries(fs.readFileSync(path.join(skill, 'SKILL.md'), 'utf8').split(/^---$/m)[1].trim().split('\n').map(l => [l.split(':')[0], l.slice(l.indexOf(':') + 2)]));
for (const [k, v] of Object.entries(head)) if (/: | #|^["'[{>|*&!%@`]/.test(v)) bad.push(`SKILL.md: strict readers cannot read ${k}: in its head; write it without ": " and " #", and start it with a word`);
if (head.name !== 'flowform' || !head.description || head.description.length > 1024 || /[<>]/.test(head.description)) bad.push('SKILL.md: the head needs name: flowform and a description: of at most 1,024 characters without < or >');

// the plugin: what the places that list plugins refuse, or hold back until a person has looked at it
{
  const no = t => bad.push(`plugins/flowform: ${t}`), walk = d => fs.readdirSync(path.join(plugin, d), { withFileTypes: true }).flatMap(x => (x.isDirectory() ? walk(path.posix.join(d, x.name)) : [path.posix.join(d, x.name)])), files = walk('.');
  const json = f => JSON.parse(fs.readFileSync(f, 'utf8')), about = json(path.join(plugin, '.claude-plugin/plugin.json')), entry = json(path.join(root, '.claude-plugin/marketplace.json')).plugins[0];
  if (files.length > 512) no(`${files.length} files are more than 512`);
  if (new Set(files.map(f => f.toLowerCase())).size < files.length) no('two files differ only in capital letters');
  for (const f of files) {
    const s = fs.lstatSync(path.join(plugin, f));
    if (!s.isFile()) no(`${f} is a link`); else if (/\.(png|jpe?g|gif|webp|woff2?|ttf|otf)$/.test(f)) { if (s.size > 2 << 20) no(`${f} is over 2 MB`); }
    else { if (s.size > 256 << 10) no(`${f} is over 256 KB`); if (fs.readFileSync(path.join(plugin, f)).includes(0)) no(`${f} is neither text nor a picture`); }
    if (/^(bin|node_modules)\/|^(package.*\.json|bun\.lockb?|\.npmrc|\.mcp\.json|CLAUDE\.md)$|[:*?"<>|\\]|[. ](\/|$)|\.DS_Store$/.test(f)) no(`${f} does not belong there: nothing to install, no program on the path, no name that Windows cannot hold`);
  }
  const words = fs.readFileSync(path.join(plugin, 'README.md'), 'utf8').replace(/^```[\s\S]*?^```$/gm, '').match(/[a-z]+/gi).length, icon = fs.readFileSync(path.join(plugin, about.icon)), side = [icon.readUInt32BE(16), icon.readUInt32BE(20)];
  if (words < 40) no('its README needs 40 words'); if (side[0] !== side[1] || side[0] < 512 || side[0] > 2048) no(`the icon has to be a square of 512 to 2048 pixels, and is ${side.join(' x ')}`);
  if (!/^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$/.test(about.name) || !about.description || !about.license || !about.author) no('plugin.json needs a name in small letters, a description, a license and an author');
  if (entry.name !== about.name || entry.description !== about.description || path.join(root, entry.source) !== plugin) no('.claude-plugin/marketplace.json says something else than its plugin.json');
}

// the instructions: a whole map has to be clean, a snippet has to be readable
let snippets = 0;
const docs = ['SKILL.md', ...fs.readdirSync(path.join(skill, 'references')).map(f => 'references/' + f)];
for (const d of docs) {
  const text = fs.readFileSync(path.join(skill, d), 'utf8');
  for (const [, body] of text.matchAll(/^```\n([\s\S]*?)^```$/gm)) {
    if (!/^\s*(step|gate|agent|zone|trigger|\w+ (->|reads|back))\b/m.test(body)) continue;
    snippets++;
    if (/^title:/m.test(body)) {
      const f = path.join(tmp, 'map.flow'); fs.writeFileSync(f, body);
      for (const x of lint(f).out) if (x.level !== 'note') bad.push(`${d}, the map "${body.match(/^title:\s*(.*)$/m)[1]}": ${x.text}`);
      continue;
    }
    // a snippet leaves out what it does not talk about, so add whoever it only mentions
    const known = new Set([...body.matchAll(/^\s*(?:step|gate|end|agent|role|system|store|knowledge|external|trigger|zone)\s+(\w+)/gm)].map(m => m[1]));
    const used = [...body.matchAll(/^(\w+)\s+(?:->|starts|reads|writes|back|asks|runs)\s+(\w+)/gm)].flatMap(m => [m[1], m[2]]).concat([...body.matchAll(/\b(?:by|as): (\w+)/g)].map(m => m[1]));
    try { parse([...new Set(used)].filter(x => !known.has(x)).map(x => `role ${x} "${x}"\n`).join('') + body); } catch (e) { bad.push(`${d}: ${e.message.replace('flowform: ', '')} in the snippet that starts "${body.trim().split('\n')[0]}"`); }
  }
}
// the pages that lead people and agents to all this: no link into nowhere, and an example that is right
const start = ['README.md', 'AGENTS.md', 'CONTRIBUTING.md', 'llms.txt', 'examples/README.md', 'evals/README.md', 'plugins/flowform/README.md', ...fs.readdirSync(path.join(root, 'docs')).filter(f => f.endsWith('.md')).map(f => 'docs/' + f)];
for (const f of start) for (const [, to] of fs.readFileSync(path.join(root, f), 'utf8').replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, '').matchAll(/\]\(([^)#\s]+)/g)) {
  const own = to.replace(/^https:\/\/(raw\.githubusercontent\.com\/orr-fieldspan\/flowform|github\.com\/orr-fieldspan\/flowform\/(blob|tree))\/main\//, '/'), at = own.startsWith('/') ? path.join(root, own) : path.join(root, path.dirname(f), own);
  if (!/^\w+:/.test(own) && !fs.existsSync(at)) bad.push(`${f} links to ${to}, which is not there`);
}
for (const [, body] of fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8').matchAll(/^```\n(title:[\s\S]*?)^```$/gm)) { const f = path.join(tmp, 'agents.flow'); fs.writeFileSync(f, body); for (const x of check(f)) bad.push(`AGENTS.md, its example: ${x.text}`); }

// what the kit makes of a map: the reasons and notes it asks for, the count of what gets lost, and what stands below the picture
const { dress } = require(path.join(kit, 'page.js')), { table } = require(path.join(kit, 'numbers.js')), { confirm } = require(path.join(kit, 'confirm.js'));
const small = path.join(tmp, 'small.flow'), is = (what, ok) => { if (!ok) bad.push(`the kit: ${what}`); };
fs.writeFileSync(small, ['title: Fill a free hour', 'state: as-is', 'volume: Driving school. 12 cancellations a week', 'unit: cancellation', 'source: call with the office', 'role office "Office"', 'trigger off "Lesson is off"',
  'step offer "Offer the hour" by: office ct: 5m   # "five minutes"  note: a test coming up goes first  ask: how many do you try?', 'gate taken "Taken?"', 'end full "Hour filled" status: done', 'end empty "Hour stays empty" status: dropped',
  '# note: the owner thought eight <of twelve> are filled', 'off starts offer', 'offer -> taken "answers"', 'taken -> full "yes" p: 4/12  # "four on my list"', 'taken -> empty "no" p: 8/12  # the rest'].join('\n'));
const m = read(small), page = dress('<style></style><main></main>', m), seen = lint(small).out.map(x => x.text).join('\n');
is('a note is read, and what was said stays apart from it', m.notes.length === 2 && m.notes[0].key === 'offer' && m.at.offer.said === '"five minutes"' && m.asks.length === 1);
is('the page shows notes with their step, and writes no tags of its own', /<b>1 Offer the hour\.<\/b> A test coming up goes first\./.test(page) && page.includes('eight &lt;of twelve&gt; are filled') && page.includes('How many do you try?'));
const real = path.join(tmp, 'page.html'); spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'cli.js'), 'book', small, real, '--with', small]);
const whole = fs.existsSync(real) ? fs.readFileSync(real, 'utf8') : '';
// mail and chat apps on a phone run no script. There the page shows what stands in it: every picture, followed by its text
const sent = dress(whole, m, m), order = ['data-page="main"', '<svg', 'What we still need to know', 'data-page="proposed"', '<svg', 'What it should bring', 'data-page="changes"', '<svg', 'id="data"'].map((x, i, l) => l.slice(0, i + 1).reduce((at, y) => (at < 0 ? at : sent.indexOf(y, at + 1)), 0));
is('the page shows today with its questions, then the proposal with its numbers, also where no script runs', whole.includes('<!-- below main -->') && whole.includes('<!-- below proposed -->') && sent.split('class="more').length === 3 && order.every((x, i) => x > (i ? order[i - 1] : 0)));
// on paper: a sheet for every picture, and the numbers behind the last one
const { browsers, pdf } = require(path.join(kit, 'picture.js')); fs.writeFileSync(real, sent);
if (browsers().length) { const to = pdf(real, path.join(tmp, 'page.pdf')), n = to ? +(fs.readFileSync(to, 'latin1').match(/\/Count (\d+)/) || [])[1] : 0; is(`the page has a sheet for each of its three pictures when it is saved as a PDF, not ${n}`, n >= 3 && n < 6); }
const placed = path.join(tmp, 'placed.flow'); fs.writeFileSync(placed, fs.readFileSync(small, 'utf8').replace('gate taken "Taken?"', 'gate taken "Taken?" at: 2,0'));
is('look points out a place that was set by hand', /1 of 5 things have a fixed place/.test(lint(placed).out.map(x => x.text).join('\n')));
is('numbers counts what gets lost by the month', /Hour stays empty, dropped\s+67%, 35 a month/.test(table(m)));
const paid = path.join(tmp, 'paid.flow'); fs.writeFileSync(paid, fs.readFileSync(small, 'utf8').replace('status: done', 'status: done income: 60 EUR'));
is('numbers shows what comes in, for one and for a month', /What it brings in\n  one cancellation, on average\s+20 EUR\n  a month\s+1,040 EUR/.test(table(read(paid))));
is('look asks why work gets lost', /"Hour stays empty" does not say why/.test(seen));
is('the message asks what the author asks', /1\. How many do you try\?/.test(confirm(m)));
is('the message says what gets lost', /By these numbers, 35 cancellations a month end as "Hour stays empty"\./.test(confirm(m)));
is('the way of the work stands below the line, for whoever writes the message', (([top, below]) => /\[Two or three sentences of your own: how one cancellation moves/.test(top) && !/^- \(1\)/m.test(top) && /How one cancellation moves; the numbers are the ones on the picture\n- /.test(below))(confirm(m).split('----- For you, not for the message -----')));
// a note below a line is about that line; after an empty line, and below the last arrow, it is about the whole
const at = path.join(tmp, 'at.flow'), put = (...l) => { fs.writeFileSync(at, l.join('\n')); return read(at, { tolerant: true }); }, about = put('role a "Office"', '# note: general one', '', '# note: general two', 'trigger in "Request"', 'step s "Look at it" by: a', '# note: of the step', '# ask: also of the step', '', '# note: general three (step s)', '# note: general four', 'in starts s', '# note: of the arrow', 's -> e', 'end e "Done"', 'in starts s', '# note: general five');
is('a note belongs to the line above it, or to the step it names', about.notes.map(n => n.key || '-').join() === 'a,-,s,s,-,in|event|s,-' && about.notes[3].text === 'general three' && about.asks[0].key === 's');
// what the kit asks and points out where a map says more than was said
const map = (...l) => put('title: A test', 'state: as-is', 'unit: order', 'volume: 40 orders a month', 'source: call', 'role a "Office"', 'external b "Insurer or owner"', 'trigger in "Order comes in"', 'step one "Check it" by: a ct: 5m # "five minutes"', 'step pay "Pay the bill" by: b wait: 30d # "a month"', 'gate g "Is it right?"', 'end z "Paid" status: done', 'end y "Lost" status: dropped role: nobody knows', 'in starts one', 'one -> g "order"', 'pay -> z', ...l), asks = (...l) => confirm(map(...l)), points = (...l) => { map(...l); return lint(at).out.map(x => x.text).join('\n'); };
is('one answer without a share is what the others leave over', !/Is it right\? Out of/.test(asks('g -> pay "yes"', 'g back one "no" p: 25% # "one in four"')) && /Is it right\? Out of 40 orders a month, how many go each way: "yes", "no"\?/.test(asks('g -> pay "yes"', 'g back one "no"')));
is('what nobody counts is asked in one question', /Nobody counts these yet\. Could someone keep a tally for two weeks\? Is it right\? How many "yes", how many "no"\. Late\? How many "late", how many "on time"\./.test(asks('gate l "Late?"', 'g -> l "yes" p: unknown # "nobody counts them"', 'g -> y "no" p: unknown', 'l -> y "late" p: unknown # "I never counted"', 'l -> pay "on time" p: unknown')));
const tale = m => require(path.join(kit, 'story.js')).text(require(path.join(kit, 'story.js')).story(m));
is('of two answers on the main way the story says where each of them goes on', /- yes: it goes on at \S+ "Pay the bill"\.\n +- no: it goes on at \S+ "Ask the client"\./.test(tale(map('step ask "Ask the client" by: a', 'g -> pay "yes"', 'g -> ask "no"', 'ask back one "page missing"'))));
is('look asks whether one time holds for two', /"Insurer or owner" are two, and wait: 30d counts for both/.test(points('g -> pay "yes"')) && !/are two, and/.test(points('step more "Send the papers" by: b wait: 3d # "three days"', 'g -> more "yes"', 'more -> pay "papers"')));
is('look says what hides the number in the volume line', /The number has to stand right before "orders"/.test((map('g -> pay "yes"'), fs.writeFileSync(at, fs.readFileSync(at, 'utf8').replace('volume: 40 orders a month', 'volume: 40 big and small and tiny orders a month')), lint(at).out.map(x => x.text).join('\n'))) && /Use the word of the unit: line/.test((fs.writeFileSync(at, fs.readFileSync(at, 'utf8').replace('tiny orders', 'tiny jobs')), lint(at).out.map(x => x.text).join('\n'))));
is('look points at a list that nobody goes by', /"Check it" reads "Waiting list" here, and the map says of it: Excel, out of date/.test(points('store w "Waiting list" role: "Excel, out of date"', 'one reads w', 'g -> pay "yes"')) && !/reads "Waiting list"/.test(points('store w "Waiting list" role: in Excel', 'one reads w', 'g -> pay "yes"')));
is('look says what to do with somebody who does nothing on the map, by their short name', /"Owner" does nothing here.* or write by: boss on the gate they decide/.test(points('role boss "Owner"', 'g -> pay "yes"')));
is('look asks for the work of a step that has only a wait', /"File it" has a wait and no work time/.test(points('step f "File it" by: a wait: 2d # "two days"', 'g -> f "yes"', 'f -> pay "file"')));
// what fresh agents got wrong: a role: behind the #, one time for a pile, shares that a way back changes, two ends for one order, and what has been tried before
const late = ['step f "File it" by: a ct: 5m wait: 2d # "two days, at least"; "five minutes"  role: Jo is off in August, was wait: 3d   note: papers come first', 'g -> f "yes"', 'f -> pay "file"'];
is('a role: behind the # is no longer lost', /^role: stands behind the # here.* role: "Jo is off in August, was wait: 3d"$/m.test(points(...late)) && !/stands behind the #/.test(points(...late.map(l => l.replace('role: Jo', 'Jo')))) && !/stands behind the #/.test(points(...late.map(l => l.replace('by: a', 'by: a role: here')))));
map(...late); const mended = repair(at);
is('look --fix puts it on the map and keeps the words behind it', mended.length === 1 && fs.readFileSync(at, 'utf8').includes('step f "File it" by: a ct: 5m wait: 2d  role: "Jo is off in August, was wait: 3d"   # "two days, at least"; "five minutes"  note: papers come first\n') && !repair(at).length);
is('look asks how long a pile lies there', /"File it" takes 20 at a time, and the map has no wait before it/.test(points('step f "File it" by: a ct: 2h batch: 20 # "two hours for the twenty"', 'g -> f "yes"', 'f -> pay "file"')) && ['wait: 15d', '# all there when it starts'].every(x => !/at a time, and the map/.test(points(`step f "File it" by: a ct: 2h batch: 20 ${x}`, 'g -> f "yes"', 'f -> pay "file"'))));
const thrice = (yes, no, back) => points(`g -> pay "yes" p: ${yes}`, `g back one "changes" p: ${back}`, `g -> y "no answer" p: ${no}`);
is('look says when work that is sent back changes the other shares, and what to write then', /"no answer" is 4\/24 here and 29% on the picture, because the 10\/24 that are sent back .* one back one "changes" p: 10\/24, and out of the gate "yes" p: 20\/24, "no answer" p: 4\/24$/m.test(thrice('10/24', '4/24', '10/24')) && /"yes" p: 85%, "no answer" p: 15%$/m.test(thrice('60%', '15%', '25%')) && !/on the picture, because/.test(points('g -> pay "yes" p: 20/24', 'one back trash "changes" p: 10/24', 'g -> y "no answer" p: 4/24')));
is('two arrows out of a step may not lead to two ends', /after "File it" "Pay the bill" and "Ring them" both happen, and they lead to different ends \("Paid", "Lost"\)/.test(points('step f "File it" by: a', 'step r "Ring them" by: a', 'g -> f "yes"', 'f -> pay "bill"', 'f -> r "number"', 'r -> y')) && !/both happen/.test(points('step f "File it" by: a', 'step r "Ring them" by: a', 'g -> f "yes"', 'f -> pay "bill"', 'f -> r "number"', 'r -> z')));
const tried = (note, now, more = '') => { map(note, 'g -> pay "yes"', 'g -> y "no"'); const old = fs.readFileSync(at, 'utf8'), next = path.join(tmp, 'next.flow'); fs.writeFileSync(next, old.replace('state: as-is', 'state: proposed\nbaseline: ./at.flow').replace(note, '').replace('role: nobody knows', `role: ${now}`) + more); return lint(next).out.map(x => x.text).join('\n'); };
is('a proposal that brings back what they have tried has to say what is different', (n => /what they have tried: "in March they tried a mail after a week, and nobody answered" And here comes a mail again/.test(tried(n, 'a mail after 3 days')) && !/have tried/.test(tried(n, 'the office rings')) && !/have tried/.test(tried(n, 'a mail after 3 days', '\n\n# note: this time the mail has a button')))('# note: in March they tried a mail after a week, and nobody answered'));
// what came out of a raw recording of 26 minutes: a pile that the proposal forgot, and a key that ended up in a comment
const lying = (now, note = '', was = 'wait: 40d') => { map(`step f "File it" by: a ct: 5m ${was} # "that long"`, 'g -> f "yes"', 'f -> pay "file"', 'g -> y "no" p: 10%'); const next = path.join(tmp, 'next.flow'); fs.writeFileSync(next, fs.readFileSync(at, 'utf8').replace('state: as-is', 'state: proposed\nbaseline: ./at.flow').replace(was, now).replace(' # "that long"', note && `\n${note}`)); return lint(next).out.map(x => x.text).join('\n'); };
is('a proposal that leaves the longest wait of today as it is has to say why', /the longest wait of today, 40d before "File it", is as long in the proposal, and nothing says why/.test(lying('wait: 40d')) && ![['wait: 40d', '# note: it stays, because the papers come by post'], ['wait: 5d?'], ['wait: 5d', '', 'wait: 5d']].some(x => /longest wait/.test(lying(...x))));
is('a role: in a comment that has a line to itself is pointed out', /^role: stands in a comment here, so no picture shows it/m.test(points('# note: the office looks them over  role: "throws the silly ones out"', 'g -> pay "yes"')) && !/stands in a comment here/.test(points('# note: one role: is enough here, "the office", said the owner', 'g -> pay "yes"')));
// what the next ones got wrong: a second round that is counted in full, two AI jobs drawn as one, and a short name in a question to the client
const again = (...l) => points('g -> pay "yes"', 'pay back one "page missing" p: 7/12 # "seven of twelve"' + (l[0] || ''), ...l.slice(1));
is('look says when the second round makes the total too long', /everything from "Check it" to "Pay the bill" once more in full, each time, and that is 42d of the 72d at the top/.test(again()) && !/has no time of its own/.test(again('', '# ask: how long is the second round?') + again('', '# ask: how long until the page is there?', 'g -> y "no"')) && !/has no time of its own/.test(points('g -> pay "yes"', 'pay back one "page missing" p: 7/12 wait: 3d # "another three days"')) && !/has no time of its own/.test(points('g -> pay "yes"', 'g back one "page missing" p: 10% # "one in ten"')));
const robot = (name, step, ...l) => points(`agent r "${name}" runtime: gpt goal: "an answer the same day" limits: "never sends"`, 'system gpt "ChatGPT"', `step f "${step}" by: r`, 'g -> f "yes"', 'f -> pay "text"', ...l), pair = /is two jobs for one AI agent\. .* \(runtime: gpt on both\)/;
is('look asks whether one AI agent does two jobs', [['Mail clerk', 'Check fit, write reply'], ['Mail clerk', 'Sort and answer it'], ['Fit check and reply', 'Look at it']].every(x => pair.test(robot(...x))) && [['Mail clerk', 'Check names and dates'], ['Price and stock checker', 'Check it'], ['Offer drafter', 'Draft offer and price'], ['Test writer', 'Write a test, run it']].every(x => !/two jobs/.test(robot(...x))));
is('look keeps our own short names out of what the client reads', /"the r" is your short name for "Mail clerk", and the client never heard it\. Call it what they call it, such as ChatGPT/.test(robot('Mail clerk', 'Answer it', '', '# ask: how does the r decide?')) && !/short name/.test(robot('Mail clerk', 'Answer it', '', '# ask: how does ChatGPT decide?')));
is('the message calls an AI what the client calls it, and says which of its jobs is meant', /What can ChatGPT open by itself, such as/.test((robot('Mail clerk', 'Answer it'), confirm(read(at)))) && /What can ChatGPT \(for "Answer it" and "Sort them"\) open by itself/.test((robot('Mail clerk', 'Answer it', 'agent k "Sorter" runtime: gpt goal: "none is lost" limits: "sorts only"', 'step h "Sort them" by: k', 'pay -> h', 'h -> z'), confirm(read(at)))));
is('the message says where the story starts and ends, and names the three biggest losses', (t => /how one order moves, from "Order comes in" to "Paid"\./.test(t) && /By these numbers, 16 orders a month end as "Lost", 8 as "Late" and 4 as "Torn"\./.test(t))(asks('gate l "What then?"', 'end x "Late" status: dropped role: slow', 'end w "Torn" status: dropped role: thin paper', 'end v "Gone" status: dropped role: no list', 'g -> l "no" p: 75%', 'g -> pay "yes" p: 25%', 'l -> y "a" p: 16/30', 'l -> x "b" p: 8/30', 'l -> w "c" p: 4/30', 'l -> v "d" p: 2/30')));
// what the ones after them got wrong, on calls in Spanish and in Hebrew: a headline that counts to "nothing free that day", a login that is nobody's, and five mistakes told of one line
const early = (...l) => { map('step s "Say no" by: a ct: 5m # "five minutes"', 'end n "Not free" status: done', ...l); const t = fs.readFileSync(at, 'utf8').replace(/^end z.*\n/m, '') + '\nend z "Paid" status: done\n'; fs.writeFileSync(at, t); return lint(at).out.map(x => x.text).join('\n'); }, top = /the big time at the top of the picture counts to "Not free", because that ending comes first on the map\. Only 10% end there, and 90% go further, to "Paid"/;
is('look says when the time at the top counts to an ending that few come to', top.test(early('g -> n "no" p: 10%', 'g -> pay "yes" p: 90%')) && ![early('g -> n "no" p: 60%', 'g -> pay "yes" p: 40%'), early('g -> n "no" p: unknown', 'g -> pay "yes" p: unknown'), points('end n "Not free" status: done', 'g -> n "no" p: 10%', 'g -> pay "yes" p: 90%')].some(t => /big time at the top/.test(t)));
is('look says what a login is, where one names a program', /as: names the person whose login "Mailer" uses, and "Gmail" is nobody\./.test(points('system gm "Gmail"', 'agent k "Mailer" runtime: gpt as: gm limits: "never sends"', 'step f "Write it" by: k', 'g -> f "yes"', 'f -> pay "text"')) && !/as: names/.test(points('agent k "Mailer" runtime: gpt as: a limits: "never sends"', 'step f "Write it" by: k', 'g -> f "yes"', 'f -> pay "text"')));
map('step f "File it by: a', 'g -> f "yes"', 'g -> y "no"', 'f -> pay "file"'); const alone = findings(at, (...a) => spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'cli.js'), ...a], { encoding: 'utf8' })).all;
is(`one line that cannot be read is told once, and nothing that only follows from it: ${alone.map(x => x.text).join(' / ')}`, alone.length === 1 && alone[0].line === fs.readFileSync(at, 'utf8').split('\n').findIndex(l => /^step f/.test(l)) + 1);
// what comes out at the end, in their words, against the shares on the way
const paid2 = (words, ...l) => points('g -> pay "yes" p: 75% # "three of four"', 'g -> y "no" p: 25% # "one in four"', '# note: ' + words + ' (end z)', ...l), fits = /by the shares on this map/;
is('look holds what comes out at the end against what they counted', /by the shares on this map about 30 orders a month get to "Paid", and the words behind it say "ten or eleven"\. Where do the others go\?/.test(paid2('ten or eleven orders a month')) && /about 7 orders a week get to "Paid", and the words behind it say "twelve"\. Then a share on the way is too low/.test(paid2('twelve a week')) && !fits.test(paid2('about thirty a month') + paid2('seven a week') + paid2('two a year come back torn') + paid2('three of four')));
is('of how many it was is no count of what comes out', !fits.test(['"nine of the twenty a week"', '"nine out of twenty a week"', '"twenty a week, and nine of them pay"', '"one in five of the fifty a month"'].map(t => paid2(t)).join('\n')) && /the words behind it say "nine or ten"/.test(paid2('"nine or ten of the sixteen a month"')));
is('look says when somebody has more work than a week has hours', /"Office" has about 1\d\dh of work a week on this map, and nobody has that much time\. "File it" alone is \d+h of it\. Do several people do this\? Then write holders: 2 on this line\./.test(points('step f "File it" by: a ct: 2d # "two days"', 'g -> f "yes"', 'f -> pay "file"')) && !/more time|that much time/.test(points('step f "File it" by: a ct: 3h # "three hours"', 'g -> f "yes"', 'f -> pay "file"') + (map('step f "File it" by: a ct: 2d # "two days"', 'g -> f "yes"', 'f -> pay "file"'), fs.writeFileSync(at, fs.readFileSync(at, 'utf8').replace('role a "Office"', 'role a "Office" holders: 6')), lint(at).out.map(x => x.text).join('\n'))));
is('look says when a lead runs a step of its own', /"Hand out" is a step of "Lead" itself, and runs is for the steps of its helpers\. Leave out boss runs h,/.test(points('agent boss "Lead" runtime: gpt limits: "sends nothing"', 'agent k "Finder" runtime: gpt limits: "sends nothing"', 'step h "Hand out" by: boss', 'step f "Find it" by: k', 'boss runs h', 'boss runs f', 'g -> h "yes"', 'h -> f "text"', 'f -> pay "text"')) && !/is a step of/.test(points('agent boss "Lead" runtime: gpt limits: "sends nothing"', 'agent k "Finder" runtime: gpt limits: "sends nothing"', 'step h "Hand out" by: boss', 'step f "Find it" by: k', 'boss runs f', 'g -> h "yes"', 'h -> f "text"', 'f -> pay "text"')));
is('look says that a step waits for its days', /"File it" waits for fixed days, by the words on this line \(Tuesdays, every Friday\).* wait: until tue, fri,/.test(points('step f "File it" by: a ct: 5m # "five minutes, Tuesdays and every Friday"', 'g -> f "yes"', 'f -> pay "file"')) && [' wait: until tue', ' wait: 3d', ' batch: 9'].every(x => !/fixed days/.test(points(`step f "File it" by: a ct: 5m${x} # "five minutes, Tuesdays"`, 'g -> f "yes"', 'f -> pay "file"'))) && !/fixed days/.test(points('step f "File it" by: a ct: 5m # "five minutes, and on Friday I forgot"', 'g -> f "yes"', 'f -> pay "file"')));
{ // where the usual way and the average differ, both stand in the numbers, and the reply says which one it tells
  const two = (...l) => table(map('step more "Ask the owner" by: b wait: 20d', 'g -> pay "yes" p: 75%', 'g -> more "no" p: 25%', 'more -> pay "answer"', ...l)), same = table(map('g -> pay "yes" p: 75%', 'g -> y "no" p: 25%'));
  is('numbers has the time at the top of the picture and the average, and says which is which', /Paid, the usual way +30d\n +Paid, on average +35d\n/.test(two()) && /The usual way is the most common one, and its time is the one at the top of the picture\./.test(two()) && /^  Paid +30d$/m.test(same) && !/usual way/.test(same));
}
{ // a wait that the map calls unknown: the time at the top is not all of it, and the client is asked
  fs.writeFileSync(at, ['title: Answer a request', 'state: as-is', 'volume: 40 requests a week', 'unit: request', 'source: call with the office', 'role a "Office"', 'external c "Customer"', 'trigger t "Request comes in"', 'step one "Write the offer" by: a wait: unknown ct: 20m # "twenty minutes"', 'step two "Think it over" by: c wait: 2d # "two days"', 'end z "Booked" status: done', 't starts one', 'one -> two "offer"', 'two -> z'].join('\n'));
  const dim = read(at), sums = table(dim), [above, under] = confirm(dim).split('-----'), sheet_ = dress('<style></style><main></main>', dim, dim).replace(/<[^>]+>/g, ' ').replace(/\u00a0/g, ' ');
  is('a wait that nobody knows makes the time one with a plus, and is asked for', /^  Booked +2d \+$/m.test(sums) && /\+ = not all of it, because nobody knows how long the work waits before Write the offer\.$/m.test(sums) && /"Write the offer" \(Office\): how long does a request usually lie there before this starts\?/.test(above) && !/nobody knows how long first/.test(under + confirm(dim)) && /\+ = Nobody knows how long the work waits before Write the offer\./.test(sheet_));
}
is('a verb that comes first goes between the two, and look --fix puts it there', (points('g -> pay "yes"', 'back g one "no" p: 25% # "one in four"') === 'the verb stands between the two: g back one "no" p: 25% # "one in four"') && repair(at).length === 1 && /^g back one "no" p: 25% # "one in four"$/m.test(fs.readFileSync(at, 'utf8')) && read(at).g.links.some(l => l.type === 'rework'));
{ // a limit that a proposal drops, and a sign-off that a program takes over
  const now = 'title: Answer a guest\nstate: as-is\nunit: mail\nsource: made up\nrole o "Office"\nagent r "Mail answerer" goal: "an answer the same day" limits: "never names a price; never writes to a guest who complains"\ntrigger t "Mail comes in"\nstep read "Write the answer" by: r\nstep sign "Send the answer" by: o review: human\nend out "Answer is out" status: done\nt starts read\nread -> sign "answer"\nsign -> out\n', a = path.join(tmp, 'safe.flow'), b = path.join(tmp, 'less.flow');
  fs.writeFileSync(a, now); const less = (x, y) => { fs.writeFileSync(b, now.replace('as-is', 'proposed\nbaseline: ./safe.flow').replace(x, y)); return lint(b).out.filter(q => /less safe/.test(q.text)).map(q => `${q.line} ${q.text}`).join('\n'); };
  is('a proposal that drops a limit or a sign-off has to say so', /^\d+ this makes the work less safe .*limit gone: “never writes to a guest who complains”/.test(less('; never writes to a guest who complains', '')) && /human sign-off is gone \(Send the answer\)/.test(less('by: o review: human', 'by: r')) && !less('Send the answer', 'Send it'));
  const gone = 'sign -> out\n# note: ', no = why => less(/by: o review: human([^]*)sign -> out\n/, `by: r$1${gone}${why}\n`);
  is('a note that names it answers that, and no other note does', !no('"Send the answer" needs nobody any more, because only confirmations go out by themselves') && /human sign-off is gone/.test(no('the office is shut in August')));
}
{ // the client corrects today's map: the proposal must not keep the old number, and look lists what is different in words
  const now = `title: Paint a gate\nstate: as-is\nunit: gate\nsource: made up\nrole o "Owner"\nrole w "Workshop"\ntrigger t "Gate comes in"\nstep price "Price it" by: o wait: 5d ct: 10m # "five days, ten minutes"\nstep paint "Paint it" by: w wait: 1w ct: 2h # "a week, two hours"\nend out "Gate is back" status: done\nt starts price\nprice -> paint "price"\npaint -> out\n`, a = path.join(tmp, 'gate.flow'), b = path.join(tmp, 'gate-next.flow');
  const next = now.replace('as-is', 'proposed\nbaseline: ./gate.flow').replace('wait: 5d', 'wait: 1d?').replace(/ #[^\n]*/g, ''), says = (old, prop) => { fs.writeFileSync(a, old); fs.writeFileSync(b, prop); return lint(b).out.map(x => x.text).join('\n'); }, fixed = now.replace('1w', '2d');
  is('a proposal that still has the number from before the correction hears of it', /wait: 1w on "Paint it" is 2d in today's map. Did the client correct that one\? Then write wait: 2d here too/.test(says(fixed, next)) && !/in today's map/.test(says(now, next)));
  is('and so does one whose guess is worse than what the client said since, where nothing else is new', /wait: 1w\? on "Paint it" is more than today's 2d, and nothing else changes there/.test(says(fixed, next.replace('1w', '1w?'))) && !/is more than today's/.test(says(fixed, next.replace('1w', '1w?').replace('"Paint it"', '"Paint it twice"')) + says(fixed, next.replace('1w', '1w?').replace('ct: 2h', 'ct: 2h\n# note: the new paint has to dry'))));
  const redo = p => x => x.replace('paint -> out', `paint back price "wrong colour" p: ${p}\npaint -> out`), fewer = (...q) => says(redo('4/10 wait: 2d # "four of ten"')(now), q.reduce((t, [x, y]) => t.replace(x, y), redo('1/10? wait: 2d')(next.replace('1d?', '5d'))));
  is('fewer that are sent back need a reason on the map', /1\/10\? come back here instead of 4\/10, and nothing on the map says why\. .* or the role: of "Price it"/.test(fewer()) && ![fewer(['"Price it" by: o', '"Price it" by: o role: with a colour card']), fewer(['paint -> out', '# note: the customer picks from a card now\npaint -> out'])].some(t => /nothing on the map says why/.test(t)));
  // what gets lost shrinks, and nothing that happens before is different
  const lose = p => x => x.replace('paint -> out', `gate q "Do they fetch it?"\nend gone "Never fetched" status: dropped role: nobody rings\npaint -> q "painted gate"\nq -> out "yes" p: the rest\nq -> gone "no" p: ${p}`).replace('p: the rest', p === '4/10' ? 'p: 6/10' : 'p: 9/10?'), less = (...q) => says(lose('4/10')(now), q.reduce((t, [x, y]) => t.replace(x, y), lose('1/10?')(next.replace('1d?', '5d'))));
  is('losses that shrink need a reason on the map', /1\/10\? get lost here instead of 4\/10, and everything before "Do they fetch it\?" is as it is today\./.test(less()) && ![less(['"Paint it" by: w', '"Paint it" by: w role: rings when it is dry']), less(['role: nobody rings', 'role: the office rings']), less(['wait: 5d', 'wait: 1d?']), less(['paint -> q', '# note: the workshop rings when it is dry now\npaint -> q'])].some(t => /get lost here instead/.test(t)));
  // the reply: what is different, the time they were told and the time it takes now, and no question twice
  const { reply, news } = require(path.join(kit, 'confirm.js')), corrected = (fs.writeFileSync(a, now), fs.writeFileSync(b, fixed.replace('t starts price', '# ask: who picks the colour?\nt starts price')), news(read(a), read(b))), kitJs_ = path.join(skill, 'scripts', 'flowform.js'), back_ = (...f) => spawnSync(process.execPath, [kitJs_, 'confirm', ...f], { encoding: 'utf8' }).stdout, answer = back_(b, '--before', a);
  is('the reply to a client who corrected the map says what that does to the time', corrected.times[0].before === '12d 2h' && corrected.times[0].now === '7d 2h' && /From the start until "Gate is back" it usually takes about 7 days now\. On the last picture it was about 12 days\./.test(answer) && /The time is the usual way, as at the top of the picture\.\n/.test(answer) && /One thing I still do not know\n1\. Who picks the colour\?/.test(answer) && /- Paint it: waiting 1w → 2d/.test(answer.split('----- For you')[1]) && /The time stays as it was: about 12 days/.test(back_(a, '--before', a)) && /Did their answers go into this file\?/.test(reply(read(a), read(a), { new: [], gone: [], changed: [] })) && JSON.parse(back_('--before', a, b, '--json')).times[0].now === '7d 2h');
  const two = ['paint -> out', 'gate q "On time?"\npaint -> q\nq -> out "yes" p: 2/3 # "two of three"\nq -> out "late" p: 1/3 wait: 5d # "five days"'], both = x => x.replace(...two);
  is('of two arrows to the same place each keeps its own time', !/ is new, and nobody|in today's map/.test(says(both(now), both(next).replace(/ #[^\n]*/g, ''))) && /wait: 6d on On time\? to Gate is back is 5d in today's map/.test(says(both(now), both(next).replace('wait: 5d', 'wait: 6d'))));
  says(now, next); const look = (...f) => spawnSync(process.execPath, [path.join(skill, 'scripts', 'flowform.js'), 'look', ...f], { encoding: 'utf8' }).stdout, seen = look(b);
  fs.writeFileSync(b, now + 'back paint price "wrong colour" p: 1/10 # "one in ten"\n'); look(b, '--fix');
  is('look --fix turns the verb before the tools make another verb of the next word', /^paint back price "wrong colour" p: 1\/10 # "one in ten"$/m.test(fs.readFileSync(b, 'utf8'))); says(now, next);
  is('look lists in words what a proposal does differently', /Different from today's map\n    Changed  Price it: waiting 5d → 1d est\.\n    Is something here/.test(seen) && !/Different from today's map/.test(look(a)) && JSON.parse(look(b, '--json')).against_today.changed.length === 1);
}

// the call held against the map: numbers as people say them, who asks and who answers in every kind of transcript, and what left nothing on the map
const { numbers, turns, missed, tell } = require(path.join(kit, 'call.js')), heard = t => numbers(t).map(n => `${n.kind} ${+n.of[0].toFixed(2)}`).join(', ');
for (const [t, want] of Object.entries({
  'an hour and a half, with the measuring': 'time 90', 'three quarters of an hour for the whole van': 'time 45', 'two or three days': 'time 2880', '10-15 minutes': 'time 10', 'two and a half hours': 'time 150', 'It takes a day.': 'time 1440',
  'Forty a week, maybe': 'count 40', 'sixteen hundred litres': 'count 1600', 'a hundred and twenty euros': 'money 120', '£2,000 a month': 'money 2000', 'Thirty-five cancelled. I filled thirteen.': 'count 35, count 13',
  'one in five': 'share 0.2', 'nine of those twenty-three': 'share 0.39', 'twelve of the last thirty': 'share 0.4', 'nine times out of ten': 'share 0.9', '13 of the 35': 'share 0.37', 'two thirds of them': 'share 0.67', 'half of them': 'share 0.5', 'forty percent': 'share 0.4', 'In a normal week two get fewer': 'count 2',
  'at seven in the morning': '', 'half past eight': '', 'on 3 November 2026': '', 'the 25th': '', 'one of them': '', 'I have been here for four years': '', 'two weeks ago': '', 'I do those when I\'ve got a minute': '' })) is(`"${t}" is read as ${want || 'no number of the work'}, not as ${heard(t) || 'nothing'}`, heard(t) === want);
const lines = [['Ann', 'How many are cancelled?'], ['Pia', 'Twelve a week. I count them on a Friday.'], ['Ann', 'And how many get filled?'], ['Pia', 'It is four on my list.'], ['Ann', 'Who goes first?'], ['Pia', 'A test coming up goes first.'], ['Ann', 'How long does one take you?'], ['Pia', 'Five minutes, and twenty minutes when I have to ring round.'],
  ['Ann', 'Do they get a reminder?'], ['Pia', 'They did, by WhatsApp. It stopped when we got the new number, and nobody noticed.'], ['Ann', 'Lovely.'], ['Pia', 'Bye now.']], time = i => `00:00:${10 + i}`;
const talks = { 'names in front': lines.map(l => l.join(': ')), 'names in bold': lines.map(([w, t]) => `**${w} (office):** ${t}\n`), 'times in front': lines.map(([w, t], i) => `[${time(i)}] ${w}: ${t}`), 'names on their own line': lines.map(([w, t], i) => `${w}  0:${10 + i}\n${t}\n`),
  WebVTT: ['WEBVTT\n', ...lines.map(([w, t], i) => `${time(i)}.000 --> ${time(i)}.900\n<v ${w}>${t}</v>\n`)], SRT: lines.map(([w, t], i) => `${i + 1}\n${time(i)},000 --> ${time(i)},900\n${w}: ${t}\n`) };
for (const [kind, l] of Object.entries(talks)) {
  const t = l.join('\n'), r = missed([m], t), x = r.missed.map(a => `${a.kind} ${a.numbers.join()}`).join('; ');
  is(`a call with ${kind}: it finds who asks, the answer that left nothing, the number and the program that are missing, and nothing else (${turns(t).host}; ${x}; ${r.programs.map(p => p.name)})`, turns(t).host === 'ann' && r.answers === 6 && x === 'number twenty minutes; answer ' && /It stopped when we got the new number/.test(r.missed[1].text) && r.missed[1].ask === 'Do they get a reminder?' && r.programs.map(p => p.name).join() === 'WhatsApp');
}
const strange = missed([{ ...m, text: m.text.replace('"four on my list"', '"five on my good list"') }], talks['names in front'].join('\n'));
// what was said in confidence is on no other list, and a word of it on the map is pointed out
const hush = [...talks['names in front'], 'Ann: Anything else?', "Pia: Farah has had two parking tickets. Don't tell her I said so.", 'Pia: And between us, the owner wants to sell the lorry.', "Pia: We don't tell them the price of the next course before Easter."].join('\n'), kept = missed([m], hush), told2 = tell([{ call: 'b', ...kept }], 'a');
is(`what sounds as if it was said in confidence has a list of its own (${(kept.secrets || []).map(x => x.line)})`, kept.secrets.map(x => x.line).join() === '14,15' && /parking tickets/.test(kept.secrets[0].text) && !kept.missed.some(x => /lorry|tell her/.test(x.text)) && kept.missed.some(x => /before Easter/.test(x.text)) && !kept.leaks && /Keep it off the map, the message and the page/.test(told2) && !missed([m], talks.SRT.join('\n')).secrets);
is('a word of it on the map is pointed out', (r => r.leaks.length === 1 && r.leaks[0].word === 'lorry' && /And yet on the map/.test(tell([{ call: 'b', ...r }], 'a')))(missed([{ ...m, text: m.text + '\n# note: they want to sell the lorry' }], hush)));
// a passage in confidence is more than the sentence that asks for it: what follows "this isn't for the map", what came before "please don't write that down", and what the consultant promises to keep
const aside = (...l) => missed([{ ...m, text: m.text + '\n# note: the rule is not written down anywhere' }], [...talks['names in front'], ...l].join('\n')), off = r => (r.secrets || []).map(x => x.text).join(' / ');
const before = aside('Ann: Is that your phone?', "Pia: Farah has gone out. This isn't for the map, all right? I don't think she stays. She has looked at a job in Bristol, and she doesn't know that I know.", 'Ann: Understood.', "Pia: Please don't write that anywhere.", 'Pia: The new course starts before Easter.');
is(`what comes after "this isn't for the map" was said in confidence too (${off(before)})`, /^This isn't for the map, all right\? I don't think she stays\. She has looked at a job in Bristol, .* know\. \/ Please don't write that anywhere\.$/.test(off(before)) && !before.missed.some(x => /Bristol|stays/.test(x.text)) && before.missed.some(x => /before Easter/.test(x.text)) && !before.leaks);
const after = aside('Ann: What else?', 'Pia: The boss drinks at lunch. We hide the keys of the car.', 'Ann: I see.', "Pia: Please don't write that down."), promised = aside('Ann: What else?', 'Pia: The boss drinks at lunch. We hide the keys of the car.', "Ann: Okay. That stays with me.");
is('so was what came before "please don\'t write that down", and what the consultant promises to keep', [after, promised].every(r => /drinks at lunch\. We hide the keys/.test(off(r)) && !r.missed.some(x => /lunch|keys/.test(x.text))));
is('a sentence that goes on about the same person belongs to it, and a rule about something else does not', (r => /selling up\. She has told nobody\.$/.test(off(r)) && r.missed.some(x => /pay in advance/.test(x.text)))(aside('Ann: What else?', 'Pia: Between us, my sister is selling up. She has told nobody. New customers always pay in advance, by card.')));
const crowd = tell([{ call: 'b', ...missed([m], [...talks['names in front'], ...'plaster gravel timber mortar cement roofing piping wiring glazing carpets lighting plumbing fencing turfing paving drainage decking guttering scaffolding insulation tarmac varnish'.split(' ').flatMap((w, i) => [`Ann: And how much is the ${w}?`, `Pia: The ${w} is ${2100 + 37 * i} pounds a month.`]), 'Ann: Go on.', 'Pia: The machine gave the sink away for free.', 'Ann: Oh.', 'Pia: And nobody noticed until the plumber rang.'].join('\n')) }], 'a');
is('what went wrong stands among the first, however many numbers were said', (([first, rest]) => /gave the sink away/.test(first) && /nobody noticed/.test(first) && /pounds a month/.test(rest))(crowd.split('These too, in short')));
is('words in quotes that nobody said are pointed out', strange.quotes.length === 1 && strange.quotes[0].text === 'five on my good list' && !missed([m], talks.SRT.join('\n')).quotes.length && /nobody said it like that/.test(tell([{ call: 'b', ...strange }], 'a')) && !missed([m], talks.SRT.join('\n').slice(0, 200), [talks['names in front'].join('\n')]).quotes.length);
// words out of one of the client's own files count too, when the same comment names the file and the file holds them
fs.mkdirSync(path.join(tmp, 'setup'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'setup/front-desk.md'), 'Ring the oldest first.\nNever ring before nine.\n');
const from = c => missed([{ ...m, file: path.join(tmp, 'map.flow'), text: `${m.text}\n# note: the page for the desk  ${c}` }], talks['names in front'].join('\n')).quotes.map(q => q.text).join();
is('words out of a file that the comment names are nobody\'s invention', !from('# setup/front-desk.md, "Never ring before nine"') && from('# setup/front-desk.md, "Never ring before ten"') === 'Never ring before ten' && from('# "Never ring before nine"') === 'Never ring before nine' && from('# setup/gone.md, "Never ring before nine"') === 'Never ring before nine');
// of a log only its notes are compared, and what most looks like a fact of this work comes before the talk
const log = missed([m], ['# Cancelled hours', '| week | filled | note |', '|---|---|---|', '| 06-10 | S04 | |', '| 06-17 | S11 | nobody wrote it down, two days late |', '| 06-24 | S02 | |'].join('\n')), long = missed([m], [...talks['names in front'], ...Array.from({ length: 14 }, (_, i) => `Pia: My cousin${'x'.repeat(i)} has a boat and a very big dog called Rex${'y'.repeat(i)}.`)].join('\n'));
is('a table is for counting, its notes are read', log.table.join() === '2,6' && log.missed.length === 1 && /nobody wrote it down/.test(log.missed[0].text));
is('the reminder that stopped is on the list, the talk about the dog is not', (t => /line 10 /.test(t) && !/Rex/.test(t) && /\d more look like small talk/.test(t))(tell([{ call: 'b', ...long }], 'a')) && /Rex/.test(tell([{ call: 'b', ...long }], 'a', true)));

// how an AI does its job: asked for today, wanted in a proposal, shown on the page, with a link only where the reader said where the files are
const plain = (...a) => spawnSync(process.execPath, [path.join(root, 'tools', 'cli.js'), ...a], { encoding: 'utf8' }), ai = path.join(tmp, 'ai.flow'), said = 'tools: "mail (drafts only)" how: "Who wrote it? What do they want?" instructions: ./skills/reply/SKILL.md', mail = (...more) => { fs.writeFileSync(ai, ['title: Answer the mail', 'state: as-is', 'unit: mail', 'volume: ~300 mails a month', 'source: call (invented example)', `agent writer "Reply writer" goal: "a reply to send" limits: "never sends" ${more.join(' ')}`, 'role clerk "Clerk"', 'trigger in "New mail"', 'step draft "Draft a reply" by: writer', 'step send "Read and send" by: clerk ct: 2m wait: 1h how: "Would I say it like that?" # "two minutes" / "an hour"', 'end done "Answered" status: done', 'in starts draft', 'draft -> send "draft"', 'send -> done'].join('\n')); return findings(ai, plain).all.map(x => `${x.level} ${x.text}`).join('\n'); };
is('a guess at who does it goes into a question', (put('title: A test', 'role a "Office"', 'trigger in "Order"', 'step s "Look at it" by: a?', 'end e "Done"', 'in starts s', 's -> e'), l => l.length === 1 && /a name takes no question mark.*by: a, and then # ask: who does this\?/.test(l[0].text))(findings(at, plain).all));
is('a map that does not say how the AI does its job says that the message will ask', /^note the map does not say how "Reply writer" does its job.*confirm asks the client/m.test(mail()));
is('the message asks what the AI can open, and for its instructions', /What can "Reply writer" open by itself.*may I see the instructions\?/.test(confirm(read(ai))));
is('the message asks what an AI can open also when the map shows one thing it reads', /What can "Reply writer" open by itself/.test((mail('tools: unknown'), fs.appendFileSync(ai, '\nstore faq "Help pages"\ndraft reads faq'), confirm(read(ai)))));
is('look warns when an AI that must not send is able to', /^look "Reply writer" must not send, and it can use "mail"/m.test(mail('tools: mail')) && !/must not send/.test(mail(said)) && !/open by itself/.test(confirm(read(ai))));
const shown = (...more) => { const to = path.join(tmp, 'ai.html'); spawnSync(process.execPath, [path.join(root, 'tools', 'cli.js'), 'book', ai, to, ...more], { cwd: tmp }); return fs.readFileSync(to, 'utf8').split('id="data"')[0]; }, bare = shown(), linked = shown('--repo', 'https://example.com/acme/blob/main/maps');
is('the picture on the page says how the AI does its job, and what a person looks at; the text below does not say it again', ['How each', 'Who wrote it?', 'drafts only', 'Would I say it like that?'].every(t => bare.includes(t)) && !/Who wrote it|Would I say/.test(dress('<style></style><main></main>', read(ai))));
is('a skill file becomes a link only with the address of its repository', !/<a href/.test(bare) && linked.includes('<a href="https://example.com/acme/blob/main/maps/skills/reply/SKILL.md"'));

// Others copy these scripts into their own projects, and many of those say that every script in them is a module.
const project = path.join(tmp, 'project'), away = path.join(project, '.claude', 'skills', 'flowform'), go = (...a) => spawnSync(process.execPath, a, { cwd: project, encoding: 'utf8' }), made = f => fs.existsSync(path.join(project, f)), why = r => (r.status || r.error ? `: ${String(r.stderr || r.error).trim().split('\n').slice(0, 5).join(' ')}` : '');
fs.cpSync(skill, away, { recursive: true }); fs.writeFileSync(path.join(project, 'package.json'), '{ "type": "module" }'); fs.copyFileSync(small, path.join(project, 'process.flow'));
// the folder of the skill, and nothing else, draws a map and makes the live page
const kitJs = path.join(away, 'scripts', 'flowform.js'), one = go(kitJs, 'look', 'process.flow'), two = go(kitJs, 'play', 'process.flow', 'live.html');
fs.writeFileSync(path.join(project, 'call.md'), talks['names in front'].join('\n')); const held = go(kitJs, 'missed', 'process.flow', 'call.md');
is(`the skill holds a call against a map${why(held)}`, /line 10 +"Do they get a reminder\?"  They did, by WhatsApp\./.test(held.stdout) && JSON.parse(go(kitJs, 'missed', 'call.md', 'process.flow', '--json').stdout).missed.length === 2);
is(`the skill works on its own in a project of modules${why(one) || why(two)}`, !one.status && made('process.svg') && !two.status && made('live.html') && fs.readFileSync(path.join(project, 'live.html'), 'utf8').includes('Fill a free hour'));
// a map that an agent has not finished: with any one line gone, and with a second start that nobody knows the share of, the kit still
// answers and never stops with an error of its own
const rough = path.join(tmp, 'rough.flow'), slip = new Set();
for (const name of ['homecare-cover', 'freight-quotes', 'landscaping-quotes', 'supplier-bills']) {
  const lines = fs.readFileSync(path.join(root, 'examples', name, 'today.flow'), 'utf8').split('\n'), arrow = lines.findIndex(l => /^\w+ starts \w+/.test(l)), twice = ['trigger other "Another way in"', lines[arrow].replace(/^\w+/, 'other')];
  for (const [i, l] of lines.entries()) if (/^\w/.test(l)) for (const more of [[], twice]) {
    fs.writeFileSync(rough, lines.filter((_, j) => j !== i).concat(more).join('\n'));
    for (const make of [() => lint(rough), () => text(story(read(rough, { tolerant: true }))), () => table(read(rough, { tolerant: true })), () => confirm(read(rough, { tolerant: true }))]) try { make(); } catch (e) { if (e.name !== 'Error') slip.add(`${e.message}, in ${name} without "${l}"`); }
  }
}
is(`a map with a line missing stops it: ${[...slip].slice(0, 3).join(' / ')}`, !slip.size);
// two maps say themselves which of them is the proposal, however they are typed: a page the wrong way round would tell a client the opposite
const now = path.join(root, 'examples/dental-cancellations/today.flow'), plan = path.join(root, 'examples/dental-cancellations/proposed.flow'), sum = (...f) => go(kitJs, 'numbers', ...f).stdout, live = (f, a, b) => { go(kitJs, 'play', a, f, '--with', b); return fs.readFileSync(path.join(project, f), 'utf8'); };
is('two maps can be given in either order', /^ +Today +Proposed\n/.test(sum(now, plan)) && sum(now, plan) === sum(plan, now) && live('l1.html', plan, now) === live('l2.html', now, plan) && /^ +Proposed\n/.test(sum(plan)));
// the template for pull requests, copied as README.md says, runs the command of its workflow, with an address where GitHub fills in its own
fs.cpSync(path.join(root, 'tools'), path.join(project, '.flowform'), { recursive: true }); fs.writeFileSync(path.join(project, 'base.flow'), '');
const job = (fs.readFileSync(path.join(root, 'templates/pr-diff/.github/workflows/flowform.yml'), 'utf8').match(/^\s*node (\.flowform\/cli\.js diff .*)$/m) || ['', ''])[1].replace('/tmp/base/process.flow', 'base.flow').replace('/tmp/ff', 'ff').replace(/"[^"]*"/, 'https://github.com/you/repo/blob/main').split(' '), three = go(...job);
is(`the template for pull requests works in a project of modules${why(three)}`, !three.status && ['ff/diff.html', 'ff/after.svg', 'ff/summary.md'].every(made));

// the cases for agents in evals/: the program that runs them refuses a whole case for one wrong key, and a run without its material costs money for nothing
const heads = { prompt: 'runs max_turns timeout_seconds tags allowed_tools', llm: 'type focus weight', regex: 'type target match pattern flags weight', tool_used: 'type tool input_match weight' };
const cases = fs.readdirSync(path.join(root, 'evals'), { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== 'results').map(d => d.name);
for (const c of cases) {
  const dir = path.join(root, 'evals', c), desk = path.join(tmp, c), get = f => fs.readFileSync(path.join(dir, f), 'utf8'), wrong = (f, what) => bad.push(`evals/${c}/${f}: ${what}`);
  const parts = f => { const [, h, body] = get(f).match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/) || ['', '', '']; return { body: body.trim(), of: Object.fromEntries(h.split('\n').map(l => [l.split(':')[0], l.slice(l.indexOf(':') + 2)])) }; };
  const odd = (f, of, kind) => { const x = Object.keys(of).filter(k => !(heads[kind] || '').split(' ').includes(k)); if (x.length) wrong(f, `does not know ${x.join(', ')}`); };
  const ask = parts('prompt.md'); odd('prompt.md', ask.of, 'prompt');
  if (!get('case.yaml').includes(`\nname: ${c}\n`)) wrong('case.yaml', 'the name is not the name of the folder');
  fs.mkdirSync(desk); const put = spawnSync('bash', [path.join(dir, 'place-files.sh')], { cwd: desk, encoding: 'utf8' });
  if (!put.error) for (const f of (ask.body.match(/^Input files: (.*)$/m) || ['', 'nothing'])[1].split(', ')) if (!fs.existsSync(path.join(desk, f))) wrong('place-files.sh', `does not bring ${f}`);
  for (const f of fs.readdirSync(path.join(dir, 'graders'))) {
    const g = parts('graders/' + f); odd('graders/' + f, g.of, g.of.type);
    if (g.of.type === 'llm' && !/^PASS if [\s\S]*^FAIL if /m.test(g.body)) wrong('graders/' + f, 'says what passes with "PASS if" and what fails with "FAIL if"');
  }
}

fs.rmSync(tmp, { recursive: true, force: true });
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`${maps} example maps have nothing to fix, ${snippets} snippets in the instructions can be read, ${cases.length} cases for agents are complete`);
