#!/usr/bin/env node
/* usage: node flowform.js <command>

  look map.flow [proposed.flow]        check the map, add up its times, and save a picture (map.png) to open and look at
  look page.html                       save a picture of the page as the client will open it
  confirm today.flow                   a draft of the message to the client: what to ask, our guesses, and what stands behind the rest
  numbers today.flow [proposed.flow]   time and work for one run, hours a month by person, today against the proposal
  book today.flow page.html [--with proposed.flow] [--notes notes.json]     the page to send: today, proposed, what changes
  job map.flow [id]                    who does which job; with an id, that one job as a card an agent can work from
  examples [words]                     finished maps of small businesses, by industry or kind of work; examples <name> prints one

  Add --json to look, confirm, numbers, job or examples for the same answer as data.
  check, render and diff               the plain tools: check map.flow | render map.flow map.svg | diff old.flow new.flow folder */
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const { TOOLS, library, tool } = require('./kit/where.js');
const argv = process.argv.slice(2), cmd = argv.shift(), json = argv.includes('--json'), files = argv.filter(x => !x.startsWith('--'));
const usage = code => { console.log(fs.readFileSync(__filename, 'utf8').match(/\/\* ([\s\S]*?) \*\//)[1]); process.exit(code); };
const plain = (...a) => spawnSync(process.execPath, [path.join(TOOLS, 'cli.js'), ...a], { encoding: 'utf8' });
const MARK = { fix: 'FIX ', look: 'look', note: 'note' };

// The plain check speaks for the tools; lint adds what they do not notice.
function findings(file) {
  const { lint } = require('./kit/lint.js'), r = lint(file), c = plain('check', file), LEVEL = { error: 'fix', warn: 'look', note: 'note' }, all = [...r.out];
  const nm = id => (r.m.byId[id] ? `"${r.m.byId[id].name}"` : id), plainly = t => t.replace(/\b(\w+)\|(\w+)\|(\w+)\b/g, (x, a, v, b) => (r.m.byId[a] && r.m.byId[b] ? `${nm(a)} to ${nm(b)}` : x));
  for (const l of c.stdout.split('\n')) { const m = l.match(/^\s+(error|warn|note): (.*)/); if (m) all.push({ level: LEVEL[m[1]], text: plainly(m[2]) }); }
  if (!/^(ok|FAIL)/m.test(c.stdout)) all.push({ level: 'fix', text: c.stderr.trim().split('\n').pop() || 'the map cannot be drawn' });
  return { ...r, all: all.sort((x, y) => 'fln'.indexOf(x.level[0]) - 'fln'.indexOf(y.level[0]) || (x.line || 0) - (y.line || 0)) };
}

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
  const { average, per, dur, pad } = require('./kit/numbers.js'), { labour } = require('./kit/words.js');
  const f = findings(file), { g, R } = f.m, a = average(R), stem = file.replace(/\.flow$/, ''), count = k => f.all.filter(x => x.level === k).length, fix = count('fix'), eye = count('look');
  say(`\n${file}  "${g.title}"  ${fix ? `${fix} to fix` : 'nothing to fix'}${eye ? `, ${eye} to look at` : ''}`);
  f.all.forEach(x => say(`  ${MARK[x.level]} ${x.line ? `line ${x.line}: ` : ''}${x.text}`));
  if (a.ways.length) {
    const top = a.ways.slice().sort((x, y) => (y.share ?? 0) - (x.share ?? 0)).slice(0, 8), list = a.ways.length > 9 ? a.ways.filter(x => top.includes(x)) : a.ways, w = Math.max(...list.map(x => x.name.length)) + 3;
    say(`\n  Ways one ${g.unit || 'run'} can go`);
    list.forEach(x => say(`    ${pad(x.name, w)}${pad(per(x.share), 9)}${pad(dur(x.total) + (x.open ? ' +' : '') + ' in all', 18)}${pad(labour(x.work) + ' work', 14)}${['', 'done'].includes(x.status) ? '' : x.status}${x.guessed ? ' est.' : ''}`.trimEnd()));
    if (list.length < a.ways.length) say(`    and ${a.ways.length - list.length} smaller ones`);
    if (list.some(x => x.open)) say(`    + = not all of it: nobody gave a time for ${a.untimed.join('; ')}`);
  }
  // without a place for everything there is nothing to draw
  const lost = f.all.some(x => /is not a place/.test(x.text)), pic = lost ? null : drawTo(file, stem), changes = pic && g.baseline && f.base ? drawTo(file, stem + '-changes', '--changes') : null;
  if (lost) say('\n  No picture yet: put every at: right first.');
  if (pic) say(/png$/.test(pic) ? `\n  Picture: ${pic}\n  Open it and look before anyone else does.` : `\n  Drawing: ${pic}\n  Nothing here can turn it into a .png, so go by the list above, and open the drawing in a browser if you can.`);
  if (changes) say(`  What changes: ${changes}`);
  if (json) data({ map: file, title: g.title, ok: !fix, findings: f.all.map(x => ({ level: x.level, ...(x.line ? { line: x.line } : {}), text: x.text })), ...require('./kit/numbers.js').data(f.m).today, picture: pic, changes });
  return fix;
}

// Notes are found by the id of the thing they are about. A wrong id shows nothing on the page, so say it here.
function notes(file, today, next) {
  const { read } = require('./kit/read.js'), bad = [], n = JSON.parse(fs.readFileSync(file, 'utf8')), maps = { main: read(today), ...(next ? { proposed: read(next) } : {}) };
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

try {
  if (cmd === 'look' && files.length) process.exitCode = files.map(look).some(Boolean) ? 1 : 0;
  else if (cmd === 'confirm' && files.length === 1) { const { confirm, parts } = require('./kit/confirm.js'), m = require('./kit/read.js').read(files[0]); json ? data(parts(m)) : console.log(confirm(m)); }
  else if (cmd === 'numbers' && files.length && files.length < 3) { const n = require('./kit/numbers.js'), m = files.map(f => require('./kit/read.js').read(f)); json ? data(n.data(...m)) : console.log(n.table(...m)); }
  else if (cmd === 'job' && files.length && files.length < 3) { const { job, text } = require('./kit/job.js'), m = require('./kit/read.js').read(files[0]); json ? data(job(m, files[1])) : console.log(text(m, files[1])); }
  else if (cmd === 'examples') {
    const list = library(), words = files.join(' ').toLowerCase().split(/[\s,]+/).filter(Boolean), one = list.find(e => e.name === files[0]);
    if (json) data(one || list.map(({ text, ...e }) => e));
    else if (one) { console.log(`${one.title}  (${one.industry})\n${one.summary}`); Object.entries(one.text).forEach(([f, t]) => console.log(`\n===== ${f}\n${t.trim()}`)); }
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
    const page = files.find(f => /\.html?$/.test(f)) || files[1];
    console.log(`Page: ${path.resolve(page)}`); lookPage(page);
  } else if (['check', 'render', 'diff'].includes(cmd)) { const r = plain(cmd, ...argv); process.stdout.write(r.stdout); process.stderr.write(r.stderr); process.exitCode = r.status; }
  else usage(cmd && !['help', '--help', '-h'].includes(cmd) ? 2 : 0);
} catch (e) { console.error(e.message.replace(/^flowform: /, '')); process.exit(1); }
