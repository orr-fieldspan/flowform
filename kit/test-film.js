#!/usr/bin/env node
/* Checks the film of a call: the ones in the library hold only words that were said, a first cut can be made of every call, and what does
   not belong in one stops it.
   node kit/test-film.js */
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), scripts = path.join(root, 'plugins/flowform/skills/flowform/scripts'), kit = path.join(scripts, 'kit'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-'));
const { film, page, draft, check, write, clock } = require(path.join(kit, 'film.js')), { sheet, video } = require(path.join(kit, 'camera.js')), { read } = require(path.join(kit, 'read.js')), { browsers, which } = require(path.join(kit, 'picture.js'));
const bad = [], is = (what, ok) => { if (!ok) bad.push(what); }, text = f => fs.readFileSync(f, 'utf8'), count = (t, re) => (t.match(re) || []).length;
const business = name => { const d = path.join(root, 'examples', name), own = path.join(d, 'film.json'); return { name, map: path.join(d, 'today.flow'), m: read(path.join(d, 'today.flow')), call: text(path.join(d, 'call.md')), own: fs.existsSync(own) ? text(own) : null }; };
const all = fs.readdirSync(path.join(root, 'examples')).filter(n => ['today.flow', 'call.md'].every(f => fs.existsSync(path.join(root, 'examples', n, f)))).map(business);

// a film as a picture: whole, with nothing left open in it, and what a line shows stands between the words and the lower edge
function sound(what, m, script) {
  const f = film(m, script), { svg } = f, shown = script.lines.filter(l => l.shows);
  is(`${what}: a hole in the drawing: ${(svg.match(/.{30}(undefined|NaN|\[object).{20}/) || [''])[0]}`, !/undefined|NaN|\[object/.test(svg));
  for (const tag of ['g', 'text', 'svg', 'style', 'linearGradient']) is(`${what}: <${tag}> is opened and closed equally often`, count(svg, new RegExp(`<${tag}[ >]`, 'g')) - count(svg, new RegExp(`<${tag}(?: [^>]*)?/>`, 'g')) === count(svg, new RegExp(`</${tag}>`, 'g')));
  is(`${what}: there is one moment for every line, one after the other`, f.stops.length === shown.length + 2 && f.stops.every((t, i) => t > (f.stops[i - 1] || 0)) && f.stops[f.stops.length - 1] < f.T && f.rests.every(([a, b], i) => a < b && a >= (f.rests[i - 1] || [0, 0])[1]));
  f.places.forEach((l, i) => l.forEach(([a, b]) => is(`${what}: ${JSON.stringify(shown[i].shows)} is cut off in its picture, ${a} to ${b}`, a > 176 && b < 672)));
  return f;
}

const films = all.filter(b => b.own), cuts = {}, INVENTED = { es: 'Ejemplo inventado', he: 'דוגמה מומצאת' };
is(`every example with a call has a film, but not ${all.filter(b => !b.own).map(b => b.name).join(', ')}`, films.length === all.length);
for (const b of films) {
  const script = JSON.parse(b.own), f = sound(`examples/${b.name}/film.json`, b.m, script);
  for (const x of check(b.m, script, b.call)) bad.push(`examples/${b.name}/film.json: ${x.text}`);
  is(`examples/${b.name}/film.json: ${Math.round(f.T)} seconds are too short or too long`, f.T > 25 && f.T < 50);
  is(`examples/${b.name}/film.json says that it is invented`, script.corner === (INVENTED[b.m.g.language] || 'Invented example'));
  is(`examples/${b.name}/film.json is written the way the command writes it`, write(script) === b.own);
}
// a first cut of every call: only their words, and never something told in confidence
for (const b of all) {
  const script = cuts[b.name] = draft(b.m, b.call), what = `a first cut of examples/${b.name}`; is(`${what}: ${script.lines.length} lines`, script.lines.length > 3 && script.lines.length < 11);
  for (const x of check(b.m, script, b.call)) is(`${what}: ${x.text}`, x.level === 'look' && /first picture|did the map show/.test(x.text));
  sound(what, b.m, script);
}

// what must not get into a film, and what only looks odd
const m = read((() => {
  const f = path.join(tmp, 'today.flow'); fs.writeFileSync(f, ['title: Answer a request', 'state: as-is', 'unit: request', 'volume: 40 requests a month', 'source: call', 'role a "Office"', 'agent k "Mail clerk" goal: "an answer the same day" limits: "never sends"', 'store pad "Notepad"', 'trigger in "Request comes in"',
    'step one "Look at it" by: a ct: 5m   # "five minutes, if the phone lets me"', 'step two "Write the answer" by: k', 'gate g "Do they answer?"', 'end z "Booked" status: done', 'end y "Lost" status: dropped role: nobody asks again',
    'in starts one', 'one reads pad "prices"', 'one -> two "prices"', 'two -> g "answer"', 'g -> z "yes" p: 12/40  # "twelve of forty say yes"', 'g -> y "no" p: 28/40  # the rest'].join('\n')); return f;
})()), call = ['Ana is the consultant.', '', '**Ana:** How does a request come in?', '**Jo (office):** By mail, mostly. I think we answer them all.', '**Ana:** And then you look at it on the same day?', "**Jo (office):** I do. It takes five minutes, if the phone lets me. The prices are on my notepad.", '**Ana:** And how many book?', "**Jo (office):** I counted, twelve of forty say yes. Between us, the boss has no idea that the others never hear from us again."].join('\n');
const line = (says, shows, who) => ({ ...(who === undefined ? { who: 'Jo, office' } : who ? { who } : {}), says, ...(shows ? { shows } : {}) }), told = (...lines) => check(m, { title: 'A call', lines, found: 'Twelve of forty.' }, call), fix = (...lines) => told(...lines).filter(x => x.level === 'fix').map(x => x.text), look = (...lines) => told(...lines).filter(x => x.level === 'look').map(x => x.text);
const open = line('I think we answer them all.'), good = line('It takes five minutes, if the phone lets me.', 'one');
is(`three good lines pass: ${JSON.stringify(told(open, good, line('twelve of forty say yes', 'z')))}`, !told(open, good, line('twelve of forty say yes', 'z')).length);
is('words may be left out, with dots', !fix(open, line('It takes five minutes … The prices are on my notepad', 'pad')).length);
is('a word that nobody said stops it', /^Line 2: nobody says it like that/.test(fix(open, line('It takes ten minutes, if the phone lets me.', 'one'))[0]));
is('what was said in confidence stops it, also a part of it', [line('the boss has no idea that the others never hear from us again', 'y'), line('the others never hear from us again', 'y'), line('twelve of forty say yes. Between us, the boss has no idea', 'z')].every(l => /^Line 2 was said in confidence/.test(fix(open, l)[0])));
is('the words of one in the mouth of another stop it', /^Line 2: that was Jo \(office\), not Ana, consultant\.$/.test(fix(open, line('It takes five minutes', 'one', 'Ana, consultant'))[0]));
is('a job alone is enough for whoever speaks', !told(open, line('It takes five minutes, if the phone lets me.', 'one', 'Office')).length);
is('something that is not on the map stops it, and what there is gets named', /^Line 2: "won" is not in the picture\. There is .*\bone\b/.test(fix(open, line('twelve of forty say yes', 'won'))[0]));
is('a line without words stops it, and so does a film that shows nothing', /has no words/.test(fix(open, line('', 'one'))[0]) && /No line shows anything/.test(fix(open)[0]));
is('the questions of the consultant are pointed out', look(open, line('And then you look at it on the same day?', 'one', 'Ana')).some(t => /is what you said yourself/.test(t)));
is('a film that starts without a belief is pointed out, and so is a line that shows nothing', look(good).some(t => /no first picture/.test(t)) && look(open, line('The prices are on my notepad.'), good).some(t => /^Line 2 shows nothing/.test(t)));
is('a line without a name says who it was', look(open, line('It takes five minutes, if the phone lets me.', 'one', '')).some(t => /"who" is "Jo, office", or only the job/.test(t)));
is('lines that go back up the road are pointed out', look(open, line('twelve of forty say yes', 'z'), good).some(t => /^Line 3 goes back up the road, to "one"/.test(t)));
// an agent stands on its step, and "a -> b" is what the work is on that part of the road
is('an agent, a list and a part of the road can be shown', !told(open, line('It takes five minutes, if the phone lets me.', 'k'), line('The prices are on my notepad.', ['pad', 'one -> two'])).length && sound('an agent and a part of the road', m, { title: 'A call', lines: [open, line('I do.', 'k'), line('I do.', 'one -> two')] }));
is('the last lines can be your own, or nobody\'s', [[undefined, /Drawn with Flowform/], [[], /^((?!Drawn with|github\.com).)*$/s], [['acme.example'], /acme\.example/]].every(([credit, re]) => re.test(film(m, { title: 'A call', lines: [open, good], credit, end: ['Want to see yours?'] }).svg.replace(/@font-face\{[^}]*\}/g, ''))) );

// a ring round an end stops where the question at the fork reaches into it, and a drawing with many lanes gets as wide as the film
const ring = (name, shows) => { const b = all.find(x => x.name === name), [mask] = film(b.m, { title: 'A call', lines: [open, line('x', shows)] }).svg.match(/<mask id="f-m0"[\s\S]*?<\/mask><rect class="ring g0"[^>]*>/) || ['']; return count(mask, /<rect /g); };
is('a ring stops at somebody else\'s words, and only there', ring('property-repairs', 'repeat') === 3 && ring('property-repairs', 'book') === 0);
const lanes = b => (film(b.m, JSON.parse(b.own)).svg.match(/<g transform="scale\((0\.\d{4})\)">/) || [])[1];
is('a drawing that is too wide is made smaller, the others are not', +lanes(all.find(x => x.name === 'auction-catalogue')) < .95 && !lanes(all.find(x => x.name === 'property-repairs')));

is('an address can be clicked, and a sentence with a full stop is none', /<a href="https:\/\/acme\.example\/map"[^>]*>/.test(film(m, { title: 'A call', lines: [open, good], end: ['Want yours?', 'Acme, acme.example/map'] }).svg) && !/<a /.test(film(m, { title: 'A call', lines: [open, good], end: ['Want yours? Ring me.'], credit: [] }).svg));

// a film from right to left: its page too, with the keys and the arrows the other way round
const camp = all.find(b => b.name === 'summer-camp'), rtl = page(camp.m, cuts['summer-camp']), ltr = page(m, { title: 'A <call>', lines: [open, good] });
is('a film in Hebrew runs from right to left', /<html lang="he">/.test(rtl) && /class="bar" dir="rtl"/.test(rtl) && rtl.includes("['ArrowLeft','ArrowDown'") && ltr.includes("['ArrowRight','ArrowDown'") && /class="bar" dir="ltr"/.test(ltr));
is('the page loads nothing, and a title is only a title', [rtl, ltr].every(t => !/(src|href)="?https?:|url\(['"]?https?:|@import/.test(t.replace(/<a href=/g, ''))) && ltr.includes('<title>A &lt;call&gt;</title>'));
for (const t of [rtl, ltr]) try { new Function(t.match(/<script>([\s\S]*)<\/script>/)[1]); } catch (e) { bad.push(`the script of the page: ${e.message}`); }

// the command: the first run chooses, the next one takes what stands there, and a mistake leaves everything as it was
const run = (...a) => spawnSync(process.execPath, [path.join(scripts, 'flowform.js'), 'film', ...a], { cwd: tmp, encoding: 'utf8' }), at = f => path.join(tmp, f);
fs.writeFileSync(at('call.md'), call);
const first = run('today.flow', 'call.md'), made = fs.existsSync(at('film.json')) ? JSON.parse(text(at('film.json'))) : { lines: [] };
is(`the first run writes film.json and draws it: ${first.stdout}${first.stderr}`, first.status === 0 && made.lines.length === 3 && made.lines[0].says === 'I think we answer them all.' && /A first choice of lines/.test(first.stdout) && fs.existsSync(at('film.html')));
if (browsers().length) is('it saves every picture on one sheet', fs.existsSync(at('film.jpg')) && fs.statSync(at('film.jpg')).size > 30000 && fs.readFileSync(at('film.jpg')).readUInt16BE(0) === 0xffd8);
const before = text(at('film.html')); fs.writeFileSync(at('film.json'), write({ ...made, lines: [made.lines[0], { ...made.lines[1], says: 'Ten minutes, if the phone lets me.' }] }));
const wrong = run('call.md', 'today.flow'), data = JSON.parse(run('today.flow', 'call.md', '--json').stdout);
is(`a mistake leaves the film as it was: ${wrong.stdout}`, wrong.status === 1 && /FIX {2}Line 2: nobody says it like that/.test(wrong.stdout) && !/first choice/.test(wrong.stdout) && text(at('film.html')) === before && data.ok === false && data.findings[0].level === 'fix');
is('it asks for the call', /film needs the map and the call/.test(run('today.flow').stderr)); fs.writeFileSync(at('film.json'), '{ "title": '); is('a file that cannot be read is named', /^film\.json cannot be read: /.test(run('today.flow', 'call.md').stderr));

(async () => {
  // the same film as a video: a second of it is enough to see that it can be recorded
  if (browsers().length && which('ffmpeg')) {
    const f = film(m, { title: 'A call', lines: [open, good] }), to = await video(f.svg, 1, at('film.mp4'), { fps: 10, scale: 1, rests: f.rests }), h = fs.readFileSync(to);
    is('a video is a video', h.toString('latin1', 4, 8) === 'ftyp' && h.length > 5000 && h.includes('moov'));
  }
  if (bad.length) { console.error(bad.slice(0, 40).join('\n') + (bad.length > 40 ? `\nand ${bad.length - 40} more` : '')); process.exitCode = 1; } else console.log(`${films.length} films without a word that was not said, first cuts of ${all.length} calls, ${Math.round(Math.max(...films.map(b => clock(JSON.parse(b.own)).T)))} seconds the longest: ok`);
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exitCode = 1; });
