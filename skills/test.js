#!/usr/bin/env node
/* Checks the kit itself: every example map is clean, and every snippet in the instructions can be read.
   node skills/test.js */
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), kit = path.join(__dirname, 'flowform', 'scripts', 'kit');
const { lint } = require(path.join(kit, 'lint.js')), { parse } = require('../tools/parse.js');
const { load } = require('../tools/files.js'), check = f => require('../tools/check.js').check(load(f, { tolerant: true })).filter(x => x.level !== 'note');
const bad = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-'));

// the example library: nothing to fix, in any map, and its story tells every stop once, with the number it has on the picture
const { read } = require(path.join(kit, 'read.js')), { story, text, short } = require(path.join(kit, 'story.js')), { path: road } = require('../tools/path.js');
function told(f) {
  const m = read(f), s = story(m), at = road(m.g, m.R).at, seen = {}, walk = l => l.forEach(x => { if (!x.joins && !x.again) (seen[x.id] ??= []).push(x.no); (x.ways || []).forEach(w => walk(w.then || [])); }); walk(s.story); s.also.forEach(a => walk(a.then));
  return [text(s), short(s)] && m.g.nodes.filter(n => ['trigger', 'step', 'gate', 'end'].includes(n.kind)).filter(n => !seen[n.id] || seen[n.id].length > 1 || seen[n.id][0] !== at[n.id]).map(n => n.name);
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
  }
}

// the head of the skill: some programs read it strictly, and leave out the whole skill when a value holds a colon and a space
const head = Object.fromEntries(fs.readFileSync(path.join(__dirname, 'flowform', 'SKILL.md'), 'utf8').split(/^---$/m)[1].trim().split('\n').map(l => [l.split(':')[0], l.slice(l.indexOf(':') + 2)]));
for (const [k, v] of Object.entries(head)) if (/: | #|^["'[{>|*&!%@`]/.test(v)) bad.push(`SKILL.md: strict readers cannot read ${k}: in its head; write it without ": " and " #", and start it with a word`);
if (head.name !== 'flowform' || !head.description || head.description.length > 1024 || /[<>]/.test(head.description)) bad.push('SKILL.md: the head needs name: flowform and a description: of at most 1,024 characters without < or >');

// the instructions: a whole map has to be clean, a snippet has to be readable
let snippets = 0;
const docs = ['SKILL.md', ...fs.readdirSync(path.join(__dirname, 'flowform', 'references')).map(f => 'references/' + f)];
for (const d of docs) {
  const text = fs.readFileSync(path.join(__dirname, 'flowform', d), 'utf8');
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
const start = ['README.md', 'AGENTS.md', 'llms.txt', 'examples/README.md', ...fs.readdirSync(path.join(root, 'docs')).filter(f => f.endsWith('.md')).map(f => 'docs/' + f)];
for (const f of start) for (const [, to] of fs.readFileSync(path.join(root, f), 'utf8').replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, '').matchAll(/\]\(([^)#\s]+)/g)) {
  const own = to.replace(/^https:\/\/raw\.githubusercontent\.com\/orr-fieldspan\/flowform\/main\//, '/'), at = own.startsWith('/') ? path.join(root, own) : path.join(root, path.dirname(f), own);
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
is('the page shows notes with their step, and writes no tags of its own', /<b>Offer the hour\.<\/b> A test coming up goes first\./.test(page) && page.includes('eight &lt;of twelve&gt; are filled') && page.includes('How many do you try?'));
const real = path.join(tmp, 'page.html'); spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'cli.js'), 'book', small, real, '--with', small]);
const whole = fs.existsSync(real) ? fs.readFileSync(real, 'utf8') : '';
is('the sections below the picture find their place on the page that the tools write, and the tabs that show them', ['</style>', '</main>', 'id="tabs"', 'data-v="main"', 'data-v="proposed"', 'data-v="changes"'].every(x => whole.includes(x)) && dress(whole, m, m).split('class="more ').length === 3);
const placed = path.join(tmp, 'placed.flow'); fs.writeFileSync(placed, fs.readFileSync(small, 'utf8').replace('gate taken "Taken?"', 'gate taken "Taken?" at: 2,0'));
is('look points out a place that was set by hand', /1 of 5 things have a fixed place/.test(lint(placed).out.map(x => x.text).join('\n')));
is('numbers counts what gets lost by the month', /Hour stays empty, dropped\s+67%, 35 a month/.test(table(m)));
is('look asks why work gets lost', /"Hour stays empty" does not say why/.test(seen));
is('the message asks what the author asks', /1\. How many do you try\?/.test(confirm(m)));

// the folder of the skill on its own, copied into a project that calls all its scripts modules: it draws a map and makes the live page
const away = path.join(tmp, 'project', '.claude', 'skills', 'flowform'), go = (...a) => spawnSync(process.execPath, [path.join(away, 'scripts', 'flowform.js'), ...a], { cwd: path.join(tmp, 'project'), encoding: 'utf8' });
fs.cpSync(path.join(__dirname, 'flowform'), away, { recursive: true }); fs.writeFileSync(path.join(tmp, 'project', 'package.json'), '{ "type": "module" }'); fs.copyFileSync(small, path.join(tmp, 'project', 'small.flow'));
const seen1 = go('look', 'small.flow'), seen2 = go('play', 'small.flow', 'live.html'), live = path.join(tmp, 'project', 'live.html');
is(`works when only its folder is copied into a project of modules${seen1.stderr || seen2.stderr ? `: ${(seen1.stderr || seen2.stderr).trim().split('\n').slice(0, 5).join(' ')}` : ''}`, !seen1.status && fs.existsSync(path.join(tmp, 'project', 'small.svg')) && !seen2.status && fs.existsSync(live) && fs.readFileSync(live, 'utf8').includes('Fill a free hour'));

fs.rmSync(tmp, { recursive: true, force: true });
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`${maps} example maps have nothing to fix, ${snippets} snippets in the instructions can be read`);
