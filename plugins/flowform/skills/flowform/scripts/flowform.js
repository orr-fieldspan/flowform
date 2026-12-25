#!/usr/bin/env node
/* usage: node flowform.js <command>

  look map.flow [proposed.flow]        check the map, add up its times, and save a picture (map.png) to open and look at; --fix repairs what leaves no doubt
  look page.html                       save a picture of the page as the client will open it
  story map.flow                       the way of one piece of work through the map, in words: hold it against the call, or read it to the client
  missed today.flow call.md            what was said on the call and is nowhere on the map: answers, numbers, programs, line by line; --all with the small talk.
                                       Takes notes as well, more than one call, and the proposal together with today's map
  confirm today.flow                   a draft of the message to the client: what to ask, our guesses, and what stands behind the rest
          [--before old.flow]          a draft of the reply once the client has answered: old.flow is the map as it was when you sent it
  numbers today.flow [proposed.flow]   time and work for one run, hours a month by person, today against the proposal
  book today.flow page.html [--with proposed.flow] [--notes notes.json]     the page for the client: today, proposed, what changes. And the same as page.pdf, to send by mail
       [--repo https://github.com/you/repo/blob/main]                       where the folder you are in stands on the web, so that the skill files of agents become links; play takes it too
  play map.flow live.html              the live page, in one file: follow one piece of work, open steps, change the map and see what that does. Without live.html
                                       it is served on this computer until you stop it, linked to the file: one changes, the other follows
  film today.flow call.md [film.mp4]   the call as a film, for a meeting, a phone or a post: a line that somebody said, and below it what it became on the map, line by line.
                                       The first run writes film.json with a first choice of lines. Make it better, and run it again. The video needs ffmpeg, the rest does not.
                                       A second version is a second file: film today.flow call.md post.json post.mp4
  read map.flow [--for id]             the map in words: who takes part, the steps, the ends; --for gives one of them, such as an agent, its own brief
  examples [words]                     finished maps of small businesses, by industry or kind of work; examples <name> prints one

  Add --json to look, story, missed, film, read, confirm, numbers or examples for the same answer as data.
  language                             the whole language on one page: every kind, verb and key, with an example
  mermaid chart.mmd today.flow         a map made of a Mermaid flowchart; mermaid today.flow prints the map as a flowchart
  translate proposed.flow --to en      the map in another language, with its map of today, for somebody who does not read this one. It prints the words and the rules for
                                       whoever translates them; translate proposed.flow answer.txt --to en takes the answer and writes both maps to en/
  check, render, diff, model           the plain tools: check map.flow [--fix] (or - for a map from standard input) | render map.flow map.svg | diff old.flow new.flow folder | model map.flow */
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const { TOOLS, library, example, tool } = require('./kit/where.js');
const argv = process.argv.slice(2), cmd = argv.shift(), json = argv.includes('--json'), files = argv.filter(x => !x.startsWith('--'));
const usage = code => { console.log(fs.readFileSync(__filename, 'utf8').match(/\/\* ([\s\S]*?) \*\//)[1]); process.exit(code); };
const plain = (...a) => spawnSync(process.execPath, [path.join(TOOLS, 'cli.js'), ...a], { encoding: 'utf8' });
const isMap = f => /\.(flow|ya?ml|json)$/i.test(f);
const MARK = { fix: 'FIX ', look: 'look', note: 'note' };

const findings = file => require('./kit/lint.js').findings(file, plain), repair = (...a) => require('./kit/lint.js').repair(...a);
const say = (...t) => { if (!json) console.log(...t); }, data = x => console.log(JSON.stringify(x, null, 1));
const drawTo = (file, stem, ...flags) => {
  const { picture } = require('./kit/picture.js'), r = plain('render', file, stem + '.svg', '--still', ...flags);
  if (r.status) { say('  ' + r.stderr.trim().split('\n').pop()); return null; }
  return picture(fs.readFileSync(stem + '.svg', 'utf8'), stem + '.png', { scale: argv.includes('--big') ? 2 : 1 }) || path.resolve(stem) + '.svg';
};

function lookPage(file) {
  const png = file.replace(/\.html?$/, '') + '.png', pic = require('./kit/picture.js').pagePicture(file, png, { scale: argv.includes('--big') ? 2 : 1 });
  console.log(pic ? `Picture of the page: ${pic}\nOpen it. Is the first thing the client sees the map of today, and can they read it?` : 'No browser here to draw the page with. Open it yourself before you send it.');
  return 0;
}

function look(file) {
  if (/\.html?$/.test(file)) return lookPage(file);
  if (argv.includes('--fix')) {
    repair(file, 'turn').forEach(x => say(`Repaired line ${x.line}: ${x.old}   =>   ${x.new}`));
    plain('check', file, '--fix').stdout.split('\n').filter(l => /^\s+repaired/.test(l)).forEach(l => say(l.trim().replace(/^r/, 'R')));
    repair(file).forEach(x => say(`Repaired line ${x.line}: ${x.old}   =>   ${x.new}`));
  }
  const { average, lost, missing, per, time, pad } = require('./kit/numbers.js'), { labour } = require('./kit/words.js');
  const f = findings(file), g = f.m.g, stem = file.replace(/\.flow$/, ''), count = k => f.all.filter(x => x.level === k).length, fix = count('fix'), eye = count('look');
  say(`\n${file}  ${g.title ? `"${g.title}"  ` : ''}${fix ? `${fix} to fix` : 'nothing to fix'}${eye ? `, ${eye} to look at` : ''}`);
  f.all.forEach(x => say(`  ${MARK[x.level]} ${x.line ? `line ${x.line}: ` : ''}${x.text}`));
  if (f.broken) { say(`\n  No picture yet: repair these lines first.${f.all.some(x => x.fix) ? ` "look ${file} --fix" makes the repairs that leave no doubt.` : ''}`); if (json) data({ map: file, title: g.title, ok: false, findings: f.all }); return fix; }
  const told = require('./kit/story.js'), tale = f.m.g.nodes.some(n => n.kind === 'step') ? told.story(f.m) : null, a = average(f.m);
  if (tale) say(`\n${told.text({ ...tale, takes: null, gaps: [] }).replace(/^(?=.)/gm, '  ')}`);
  if (a.ways.length) {
    const top = a.ways.slice().sort((x, y) => (y.share ?? 0) - (x.share ?? 0)).slice(0, 8), list = a.ways.length > 9 ? a.ways.filter(x => top.includes(x)) : a.ways, w = Math.max(...list.map(x => x.name.length), 18) + 3;
    say(`\n  ${pad(`Ways one ${g.unit || 'run'} can go`, w + 2)}${pad('share', 9)}${pad('start to end', 17)}people's work`);
    list.forEach(x => say(`    ${pad(x.name, w)}${pad(per(x.share), 9)}${pad(time({ ...x, total: [x.total, x.total] }), 17)}${x.work ? labour(x.work) : a.unworked.length ? 'not known' : 'none'}${['', 'done'].includes(x.status) ? '' : `   ${x.status}`}`));
    if (list.length < a.ways.length) say(`    and ${a.ways.length - list.length} smaller ones`);
    const gone = lost(f.m), good = a.ends.length > 1 && g.state !== 'proposed' ? lost(f.m, 'done').filter(x => f.m.R.main.end && x.end === f.m.R.main.end.name) : []; if (gone.length) say(`    Lost: ${gone.map(x => `${x.often} end as "${x.end}"`).join(', ')}`);
    const { counted, pace } = require('./kit/lint.js'), words = good.length && counted(f.m, f.m.R.main.end.id);
    if (good.length) say(`    Got there: ${(words && pace(g, good[0].share, words.per)) || good[0].often} end as "${good[0].end}"${words ? `, and the words behind it say "${words.words}"` : '. Did they say how many it is? Write it behind that end, such as # "nine or ten a month", and look compares the two'}`);
    if (list.some(x => x.open && x.total)) say(`    + = not all of it: ${missing(a.untimed, a.unwaited)}`);
  }
  const pic = drawTo(file, stem), changes = pic && g.baseline && f.base ? drawTo(file, stem + '-changes', '--changes') : null;
  if (pic) say(/png$/.test(pic) ? `\n  Picture: ${pic}\n  Open it and look before anyone else does.` : `\n  Drawing: ${pic}\n  Nothing here can turn it into a .png, so go by the list above, and open the drawing in a browser if you can.`);
  if (changes) say(`  What changes: ${changes}`);
  const apart = f.base ? against(f.base, f.m) : null;
  if (apart) {
    const rows = [['New', apart.new.join(', ')], ['Gone', apart.gone.join(', ')], ['Changed', apart.changed.join(`\n${' '.repeat(13)}`)]].filter(([, l]) => l);
    say(`\n  Different from today's map${rows.length ? '' : ': nothing'}`); rows.forEach(([head, l]) => say(`    ${pad(head, 9)}${l}`));
    if (rows.length) say("    Is something here that you do not propose? Then today's map was corrected and this one was not: carry it over.");
  }
  // what comes after a clean map, because it is easily forgotten
  const next = fix ? '' : g.state === 'proposed' ? (f.base ? `book ${path.join(path.dirname(file), g.baseline)} map.html --with ${file}` : '') : `missed ${file} <the call, or the files> shows what was said and is not on the map, then confirm ${file} drafts the message to the client`;
  if (next) say(`  Next: ${next}`);
  if (json) data({ map: file, title: g.title, ok: !fix, findings: f.all, story: tale ? tale.story : [], ...require('./kit/numbers.js').data(f.m).today, picture: pic, changes, against_today: apart });
  return fix;
}

// What a proposal does differently, in words: what is new, what is gone, and each thing that stays with what is new about it.
// Arrows only where their numbers are different; where they lead is told by the steps
function against(base, m) {
  const { changes } = tool('diff.js').diff(base.g, m.g), arrow = c => c[2].startsWith('l:'), pick = (mark, keep) => changes.filter(c => c[0] === mark && keep(c)).map(c => c[1]);
  return { new: pick('+', c => !arrow(c)), gone: pick('−', c => !arrow(c)), changed: pick('~', c => !arrow(c) || /share|waiting|work/.test(c[1])) };
}

// Notes are found by the id of the thing they are about. A wrong id shows nothing on the page, so say it here.
function notes(file, today, next) {
  const { read } = require('./kit/read.js'), bad = [], n = tool('files.js').notes(file), maps = { main: read(today), ...(next ? { proposed: read(next) } : {}) };
  const inner = m => Object.entries(m.maps || {}).forEach(([f, c]) => { const k = f.replace(/^.*\//, '').replace(/\.flow$/, ''); if (!maps[k]) { maps[k] = c; inner(c); } });
  Object.values({ ...maps }).forEach(inner);
  for (const [k, list] of Object.entries(n)) {
    if (!maps[k]) { bad.push(`"${k}" is not a map on this page; use ${Object.keys(maps).join(', ')}`); continue; }
    for (const [id, x] of Object.entries(list)) {
      if (!maps[k].g.nodes.some(y => y.id === id)) bad.push(`${k}: nothing has the id "${id}"`);
      if (!['written', 'head', 'lost', 'external'].includes(x.k)) bad.push(`${k}.${id}: ${x.k ? `k: "${x.k}" means nothing` : 'k: is missing, so its card stays empty'}; use written, head, lost or external`);
      if (!['closed', 'partial', 'broken'].includes(x.loop)) bad.push(`${k}.${id}: ${x.loop ? `loop: "${x.loop}" means nothing` : 'loop: is missing, so its card stays empty'}; use closed, partial or broken`);
    }
  }
  return bad;
}

// The call as a film. Its lines stand in film.json beside the map: the first run chooses them, and whoever made the map makes that better
async function movie() {
  const of = end => files.find(f => f.toLowerCase().endsWith(end)), map = of('.flow'), calls = files.filter(f => !/\.(flow|json|mp4|html?|jpe?g|png)$/i.test(f)), to = of('.mp4');
  if (!map || !calls.length) throw new Error('film needs the map and the call that it was made from, because every word in the film has to be theirs: film today.flow call.md');
  const F = require('./kit/film.js'), { sheet, video } = require('./kit/camera.js'), m = require('./kit/read.js').read(map), call = calls.map(f => fs.readFileSync(f, 'utf8')).join('\n\n');
  const own = of('.json') || path.join(path.dirname(map), 'film.json'), stem = own.replace(/\.json$/i, ''), first = !fs.existsSync(own); let script;
  if (first) fs.writeFileSync(own, F.write(F.draft(m, call)));
  try { script = JSON.parse(fs.readFileSync(own, 'utf8')); } catch (e) { throw new Error(`${own} cannot be read: ${e.message}`); }
  const n = findings(map).all.filter(x => x.level === 'fix').length, list = [...(n ? [{ level: 'look', text: `${map} still has ${n} thing${n > 1 ? 's' : ''} to fix: run look ${map} first.` }] : []), ...F.check(m, script, call)], bad = list.filter(x => x.level === 'fix').length;
  say(`${first ? `A first choice of lines, from the quotes that stand behind the map: ${path.resolve(own)}\nIt cannot know which words somebody will remember. Choose better ones: references/film.md says what makes a good line.\n\n` : ''}${own}  ${(script.lines || []).length} lines${bad ? `, ${bad} to fix` : `, ${Math.round(F.clock(script).T)} seconds`}`);
  list.forEach(x => say(`  ${MARK[x.level]} ${x.text}`));
  if (bad) { say('\n  No film yet: repair these first.'); if (json) data({ script: path.resolve(own), ok: false, findings: list }); return 1; }
  const f = F.film(m, script), page = path.resolve(stem + '.html'); fs.writeFileSync(page, F.page(m, script, f));
  const pics = await sheet(f.svg, f.stops, stem + '.jpg'); let mp4 = null;
  say(`\n  ${pics ? `Every picture of it on one sheet: ${pics}\n  Open it and look at each one: is that what they meant by these words?` : 'No browser here to make pictures of it. Open the page below and look at it line by line.'}\n  Page: ${page}\n  It plays by itself. In a meeting the arrow keys go from line to line.`);
  if (to) { say(`\n  Recording ${Math.round(f.T)} seconds. That takes a minute or two.`); mp4 = await video(f.svg, f.T, to, f); say(mp4 ? `  Video: ${mp4}` : '  No video: that needs a browser and ffmpeg on this computer. The page plays the same film, and a recording of the screen is a video too.'); }
  say('  Show it to the client before anybody else sees it, and post it only if they say yes.');
  if (json) data({ script: path.resolve(own), ok: true, seconds: f.T, findings: list, page, pictures: pics, video: mp4 });
  return 0;
}

// Two maps, today's first, and for the live page the proposal. That is easily typed the other way round, and then every number that
// a client sees points the wrong way.
function inOrder() {
  const at = argv.indexOf('--with'), other = at < 0 ? null : argv[at + 1], two = cmd === 'play' ? [other, files[0]] : cmd === 'book' ? [files[0], other] : ['numbers', 'diff'].includes(cmd) ? files : [];
  const [old, next] = two, planned = f => /^\s*state:\s*proposed\b/m.test(fs.readFileSync(f, 'utf8'));
  if (![old, next].every(f => f && /\.flow$/i.test(f) && fs.existsSync(f)) || !planned(old) || planned(next)) return;
  for (const l of [argv, files]) { const i = l.indexOf(old), j = l.indexOf(next); [l[i], l[j]] = [l[j], l[i]]; }
  console.error(`${old} is the proposal and ${next} is today, so they are compared in that order.`);
}

try {
  inOrder();
  if (cmd === 'look' && files.length) process.exitCode = files.map(look).some(Boolean) ? 1 : 0;
  else if (cmd === 'confirm' && files.length === (argv.includes('--before') ? 2 : 1)) {
    const { confirm, reply, parts, news } = require('./kit/confirm.js'), { read } = require('./kit/read.js'), old = argv.includes('--before') && argv[argv.indexOf('--before') + 1], m = read(files.find(f => f !== old) || files[0]);
    if (old) { const was = read(old), diff = against(was, m); json ? data({ ...news(was, m), different: diff, questions: parts(m).questions }) : console.log(reply(was, m, diff)); }
    else json ? data(parts(m)) : console.log(confirm(m));
  }
  else if (cmd === 'story' && files.length === 1) { const t = require('./kit/story.js'), s = t.story(require('./kit/read.js').read(files[0])); json ? data(s) : console.log(t.text(s)); }
  else if (cmd === 'missed' && files.some(isMap) && !files.every(isMap)) {
    const c = require('./kit/call.js'), maps = files.filter(isMap), calls = files.filter(f => !isMap(f)), m = maps.map(f => require('./kit/read.js').read(f, { tolerant: true }));
    const said = calls.map(f => fs.readFileSync(f, 'utf8')), r = calls.map((f, i) => ({ call: f, ...c.missed(m, said[i], said.filter((_, j) => j !== i)) })); json ? data(r.length > 1 ? r : r[0]) : console.log(c.tell(r, maps.join(' and '), argv.includes('--all')));
  }
  else if (cmd === 'film') movie().then(code => { process.exitCode = code; }, e => { console.error(e.message.replace(/^flowform: /, '')); process.exitCode = 1; });
  else if (cmd === 'numbers' && files.length && files.length < 3) { const n = require('./kit/numbers.js'), m = files.map(f => require('./kit/read.js').read(f)); json ? data(n.data(...m)) : console.log(n.table(...m)); }
  else if (cmd === 'examples') {
    const list = library(), words = files.join(' ').toLowerCase().split(/[\s,]+/).filter(Boolean), one = list.find(e => e.name === files[0]);
    if (json) data(one ? { ...one, text: example(one.name) } : list);
    else if (one) { console.log(`${one.title}  (${one.industry})\n${one.summary}`); Object.entries(example(one.name)).forEach(([f, t]) => console.log(`\n===== ${f}\n${t.trim()}`)); }
    else {
      const score = e => words.filter(w => JSON.stringify([e.name, e.title, e.industry, e.summary, e.shape, e.words]).toLowerCase().includes(w.length > 3 ? w.replace(/(ing|es|s)$/, '') : w)).length;
      const hit = words.length ? list.filter(score).sort((x, y) => score(y) - score(x)) : list, w = Math.max(0, ...list.map(e => e.name.length)) + 2;
      if (words.length && !hit.length) console.log(`Nothing about "${files.join(' ')}". The whole library:\n`);
      for (const e of hit.length ? hit : list) console.log(`${e.name.padEnd(w)}${e.industry}. ${e.title}\n${' '.repeat(w)}${e.summary}`);
      console.log(`\nPrint one with: examples ${(hit[0] || list[0] || { name: 'name' }).name}`);
    }
    say('\nBorrow how these are built, never their facts or numbers.');
  } else if (cmd === 'book' && files.length >= 2) {
    const val = n => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; }, next = val('with'), note = val('notes');
    for (const f of [files[0], next].filter(Boolean)) { const n = findings(f).all.filter(x => x.level === 'fix').length; if (n) console.log(`${f} still has ${n} thing${n > 1 ? 's' : ''} to fix; run look ${f} before you send this page.`); }
    if (note) notes(note, files[0], next).forEach(t => console.log(`${note}: ${t}`));
    const r = plain('book', ...argv);
    if (r.status) { console.error(r.stderr.trim()); process.exit(r.status); }
    const page = files.find(f => /\.html?$/.test(f)) || files[1], { read } = require('./kit/read.js');
    fs.writeFileSync(page, require('./kit/page.js').dress(fs.readFileSync(page, 'utf8'), read(files[0]), next && read(next)));
    const paper = require('./kit/picture.js').pdf(page, page.replace(/\.html?$/, '') + '.pdf');
    console.log(`Page: ${path.resolve(page)}\n${paper ? `The same on paper, to send by mail: ${paper}` : 'No browser here to make a PDF of it, for the mail: open the page and print it as a PDF.'}`); lookPage(page);
  } else if (cmd === 'play' && !files.some(f => /\.flow$/i.test(f))) throw new Error('play needs a map: play today.flow live.html');
  else if (['read', 'check', 'render', 'diff', 'language', 'model', 'mermaid', 'translate', 'play'].includes(cmd)) process.exitCode = spawnSync(process.execPath, [path.join(TOOLS, 'cli.js'), cmd, ...argv], { stdio: 'inherit' }).status;
  else usage(cmd && !['help', '--help', '-h'].includes(cmd) ? 2 : 0);
} catch (e) { console.error(e.message.replace(/^flowform: /, '')); process.exit(1); }
