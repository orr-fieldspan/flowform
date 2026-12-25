#!/usr/bin/env node
// usage: node kit/test-language.js    checks that the page for a client and the message come in the language of the map, with no English
// left in them. The words stand under `page` in tools/tongue-*.js; the pictures have a test of their own, tools/test-tongue.js.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const kit = path.join(__dirname, '../plugins/flowform/skills/flowform/scripts/kit'), tools = path.join(__dirname, '..', 'tools'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), file = path.join(tmp, 'map.flow');
const { read } = require(path.join(kit, 'read.js')), { lint } = require(path.join(kit, 'lint.js')), { confirm, reply } = require(path.join(kit, 'confirm.js')), { table } = require(path.join(kit, 'numbers.js')), { dress } = require(path.join(kit, 'page.js')), { missed: held, tell } = require(path.join(kit, 'call.js')), { story, text } = require(path.join(kit, 'story.js'));
const { LANGUAGES, missed, besides } = require(path.join(tools, 'tongue.js')), { WORDS } = require(path.join(tools, 'book.js')), { go } = require(path.join(tools, 'test-eyes.js'));

// Maps whose own words are in another alphabet, so that whatever is left in Latin letters comes from the tools: one where nobody said
// anything, one full of guesses, one where everything is known, and one where nobody counts
const HEAD = ['title: Тест', 'state: as-is', 'source: розмова', 'role ola "Оля"', 'role igo "Іго"', 'external ext "Зовні"', 'agent bot "Бот" runtime: "Клод"', 'agent bob "Боб" runtime: "Клод"', 'trigger tri "Лист"',
  'gate gat "Так?"', 'gate gag "Чи ні?"', 'end don "Готово" status: done income: 20 USD', 'end dro "Ні" status: dropped role: "ніхто"', 'end asi "Осторонь" status: aside'];
const WHO = { one: 'ola', two: 'bot', six: 'bob', tre: 'ext', fou: 'igo', fiv: 'ola', sev: 'ext', eig: 'igo', nin: 'ola' };
const steps = (say, who = {}) => Object.entries({ ...WHO, ...who }).map(([id, by], i) => `step ${id} "Крок ${'абвгдежзи'[i]}" by: ${by} ${say[id] || ''}`);
const ROAD = { in: 'tri starts one', a: 'one -> two', b: 'two -> six', c: 'six -> tre', d: 'tre -> fou', e: 'fou -> fiv', f: 'fiv -> sev', g: 'sev -> eig', h: 'eig -> nin', i: 'nin -> gat', yes: 'gat -> gag "так"', no: 'gat -> dro "ні"', good: 'gag -> don "добре"', maybe: 'gag -> asi "може"', again: 'gag back one "знову"', more: 'eig back one "ще"' };
const road = say => Object.entries(ROAD).map(([k, l]) => `${l} ${say[k] || ''}`), noAI = { two: 'ola', six: 'ola' };
const MAPS = {
  silent: [...HEAD, ...steps({}), ...road({}), '# note: загальне', '# ask: що далі?'],
  guessed: ['volume: ~40 заявки a month', ...HEAD, ...steps({ one: 'ct: 15m? wait: 2d?', two: 'tools: unknown', tre: 'wait: 3d', fou: 'ct: 5m wait: 1h', fiv: 'cost: 5 USD', eig: 'ct: 1h?', nin: 'ct: 10m' }), ...road({ yes: 'p: 30%?', no: 'p: 70%?', good: 'p: 1/4?', again: 'p: 20%?', more: 'wait: 1d?' })],
  known: ['volume: 40 заявки a month', ...HEAD, ...steps({ one: 'ct: 15m wait: 2d mark: "видно"', fou: 'ct: 5m wait: 1h', fiv: 'ct: unknown' }, noAI), ...road({ yes: 'p: 60%', no: 'p: 40%', good: 'p: 3/4', maybe: 'p: 1/4' })],
  uncounted: ['volume: 40 заявки a week', ...HEAD, ...steps({ one: 'ct: 15m wait: 1d mark: "видно"', two: 'how: "добре?"', fou: 'ct: 5m wait: 1h', nin: 'wait: unknown' }, { six: 'bot' }), ...road({ yes: 'p: 60%', no: 'p: 40%', good: 'p: unknown', maybe: 'p: unknown' })],
};
const open = (code, more = {}) => Object.fromEntries(Object.entries(MAPS).map(([k, l]) => { fs.writeFileSync(file, [`language: ${code}`, ...(more.bare ? l.map(t => t.replace(/^(volume: ~?\d+) заявки/, '$1')) : ['unit: заявка / заявки', ...l])].join('\n').replace(/(gag -> (?:don|asi).*p: unknown)/g, `$1 # "${more.nobody || ''}"`)); return [k, read(file)]; }));
const none = { new: [], gone: [], changed: [] }, page = (...m) => dress('<style></style><main></main>', ...m);
// how "nobody counts them" is said, which turns a question for a number into one for a tally
const NOBODY = { es: 'eso no lo cuenta nadie, no lo sabemos', de: 'das zählt niemand', fr: 'personne ne les compte', pt: 'ninguém conta isso', it: 'nessuno li conta', nl: 'dat telt niemand', he: 'אף אחד לא סופר את זה' };
const TALLY = 'Nobody counts this yet. Could someone keep a tally for two weeks: {}?', start = t => t.split('{}')[0];

go({
  'what the page and the message say stands under page in the files of the languages, and nothing else does'() {
    const src = fs.readdirSync(kit).map(f => fs.readFileSync(path.join(kit, f), 'utf8')).join('\n'), has = Object.keys(LANGUAGES[0].page), said = [...Object.values(WORDS), ...[...src.matchAll(/\btell\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g, "'"))];
    assert(said.length > 100); assert.deepEqual(said.filter(t => !has.includes(t)), []); assert.deepEqual(has.filter(t => !said.includes(t) && !src.includes(`'${t.replace(/'/g, "\\'")}'`)), []);
  },
  'no English is left in what the client reads'() {
    // a map that does not say what it handles gets a word of ours: a case
    for (const L of LANGUAGES) for (const bare of [false, true]) {
      const { silent, guessed, known, uncounted } = open(L.code, { nobody: NOBODY[L.code], bare }); missed.all = new Set(); let out, lost;
      try { out = [silent, guessed, known, uncounted].map(confirm).concat(reply(known, uncounted, none), reply(guessed, known, none), reply(known, known, none)).map(t => t.split('-----')[0]).concat(page(silent), page(guessed, known), page(known, uncounted), page(uncounted)); lost = [...missed.all]; } finally { missed.all = null; }
      assert.deepEqual(lost, [], L.name);
      // what stands in long brackets is for whoever sends the message
      const text = out.join('\n').replace(/<style>[\s\S]*?<\/style>|<[^>]*>|\[[^\]]{40,}\]/g, ''), english = text.match(/\b(the|what|how many|how long|from|you|your|does|usually|about|unknown|nobody|month|week|average|dropped|today|proposed|end as|runs?|cases?)\b/gi); assert.equal(english, null, `${L.name}: ${english}`);
      assert(out[3].replace(/\u00a0/g, ' ').includes(start(L.page[TALLY])), `${L.name}: "${NOBODY[L.code]}" asks for a tally\n${out[3]}`);
    }
  },
  'a note and a question that begin with a word of the language reach the client'() {
    for (const L of [...LANGUAGES, { code: 'en', marks: { ask: 'ask|question', note: 'note' } }]) for (const what of ['ask', 'note']) for (const word of L.marks[what].split('|')) {
      const own = word[0].toUpperCase() + word.slice(1); fs.writeFileSync(file, ['title: Т', `language: ${L.code}`, 'role a "Оля"', 'trigger t "Лист"', 'step s "Крок" by: a', `# ${word}: ¿перше?`, 'end e "Кінець" status: done', 't starts s', 's -> e', '', `# ${own} : друге`].join('\n')); const m = read(file), got = what === 'ask' ? m.asks : m.notes;
      assert.deepEqual(got.map(x => [x.key, x.text]), [['s', '¿перше?'], [undefined, 'друге']], `${L.code}: ${word}`); assert(page(m).includes('Друге'), `${word} is on the page`); if (what === 'ask') assert(/¿Перше\?/.test(confirm(m)) && /Друге/.test(confirm(m)), confirm(m));
    }
  },
  'a call in another language: what was said in confidence is kept apart, and nothing is taken for small talk'() {
    // the first asks for silence, the second only sounds a little like it
    const HUSH = { es: ['Que quede entre nosotros.', 'Entre nosotros dos no lo anotamos.'], de: ['Das bleibt bitte unter uns.', 'Das kann ich nicht sagen.'], fr: ['Ne le lui dites pas.', 'Entre nous deux, je ne le note pas.'], pt: ['Cá entre nós, ele vai sair.', 'Entre nós dois, não anoto nada.'],
      it: ['Non lo scriva, per favore.', 'Tra noi due, non lo scrivo mai.'], nl: ['Zeg dat maar niet tegen haar.', 'Dat schrijf ik niet op.'], he: ['שיישאר בינינו.', 'המעבר בינינו לוקח יום.'] };
    for (const L of LANGUAGES) { const [yes, no] = HUSH[L.code]; assert.notEqual(besides('secret', yes), null, yes); assert.equal(besides('secret', no), null, no); }
    assert.notEqual(besides('secret', 'Oye, y que quede entre nosotras: se va.'), null, 'two women say it in another way');
    const call = ['**Ana:** ¿Qué pasa cuando alguien pide un presupuesto?', '**Luis:** Me escriben o llaman, y yo voy a ver el jardín. Son 90 minutos con las medidas.', '**Ana:** ¿Y después?', '**Luis:** Hago el precio el domingo por la noche. Marta tarda 20 minutos en mandarlo por correo.',
      '**Marta:** Entre nosotros, con el señor de la plaza no queremos volver a trabajar.', '**Ana:** ¿Y en verano?', '**Marta:** Entonces no sale ningún presupuesto en dos semanas.'].join('\n');
    fs.writeFileSync(file, 'title: Presupuesto\nlanguage: es\nrole d "Dueño"\ntrigger t "Llega"\nstep v "Ver el jardín" by: d ct: 1h 30m # "son 90 minutos"\nstep p "Precio" by: d # el señor de la plaza\nend f "Listo" status: done\nt starts v\nv -> p "medidas"\np -> f');
    const r = held([read(file)], call), out = tell([{ call: 'call.md', ...r }], 'map.flow');
    assert(r.foreign); assert.equal(r.secrets.length, 1); assert.equal(r.secrets[0].line, 5); assert(r.leaks.some(l => l.word === 'plaza'), JSON.stringify(r.leaks)); assert.match(out, /This call is not in English/); assert.doesNotMatch(out, /small talk|is talk/);
    const lost = r.missed.flatMap(x => x.numbers); assert(lost.some(n => /^20/.test(n)) && !lost.some(n => /^90/.test(n)), `20 minutes are nowhere on the map, 90 are: ${lost}`);
  },
  'a volume that is half in English is named, with the words of the language'() {
    const says = (code, volume) => { fs.writeFileSync(file, `title: Т\nstate: as-is\nlanguage: ${code}\nvolume: ${volume}\nunit: заявка / заявки\nsource: розмова\nrole a "Оля"\ntrigger t "Лист"\nstep s "Крок" by: a\nend e "Кінець" status: done\nt starts s\ns -> e`); return lint(file).out.filter(x => /volume|stands in English/.test(x.text)).map(x => x.text); };
    for (const L of LANGUAGES) {
      const own = L.rates.week.split('|')[0], [half, ...more] = says(L.code, '40 заявки a week'); assert.equal(more.length, 0); assert(half.includes(`"a week" stands in English`) && half.endsWith(`volume: 40 заявки ${own}`), half); assert.deepEqual(says(L.code, `40 заявки ${own}`), [], L.name);
      assert(says(L.code, '40 orders weekly')[0].endsWith(`volume: 40 заявки ${own}`), L.name); assert(says(L.code, '40 заявки')[0].endsWith(`volume: ~40 заявки ${L.rates.month.split('|')[0]}`), L.name);
    }
    assert.deepEqual(says('en', '40 заявки a week'), []);
  },
  'what the consultant reads stays in English, and so does everything about a map in English'() {
    const he = open('he').guessed, below = confirm(he).split('-----').pop(); assert.match(below, /How one заявка moves; the numbers are the ones on the picture/); assert.match(below, /waits 3 days first/); assert.match(table(he), /Time from the start until/);
    const en = open('en').guessed; assert.match(confirm(en), /^Hi \[name\],\n\nThis is how I understood "Тест"\. The picture is attached\./); assert(page(en).includes('<h2>What we still need to know</h2>'));
    // a name inside a sentence begins small, but not in German, and not when it is an abbreviation
    const told = (code, ...names) => { fs.writeFileSync(file, `title: A\nlanguage: ${code}\nrole a "Ana"\ntrigger t "T"\n${names.map((n, i) => `step s${i} "${n}" by: a`).join('\n')}\nend e "E" status: done\nt starts s0\n${names.slice(1).map((_, i) => `s${i} -> s${i + 1} "x"`).join('\n')}\ns${names.length - 1} -> e`); return text(story(read(file))); };
    assert.match(told('en', 'Visit the garden', 'CRM update'), /Ana: visit the garden[^]*Ana: CRM update/); assert.match(told('de', 'Garten ansehen'), /Ana: Garten ansehen/);
  },
  'the maps of a client can be read in another language, today together with the proposal'() {
    const from = path.join(__dirname, '../examples/party-rentals'), run = (...a) => { const r = spawnSync(process.execPath, [path.join(kit, '../flowform.js'), ...a], { encoding: 'utf8', cwd: tmp }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
    const bring = (...names) => names.forEach(f => fs.copyFileSync(path.join(from, f), path.join(tmp, f))), into = ['translate', 'proposed.flow', '--to', 'en'];
    bring('today.flow', 'proposed.flow'); assert.match(run(...into), /^Translate the words of a business process map from Spanish into English/);
    bring('words.en.txt'); run(...into); const [now, next] = ['today', 'proposed'].map(f => read(path.join(tmp, 'en', `${f}.flow`)));
    assert.match(text(story(now)), /Office: call the warehouse/); assert.match(text(story(next)), /Customer: pay the deposit/); run('check', 'en/today.flow', 'en/proposed.flow');
  },
});
fs.rmSync(tmp, { recursive: true, force: true });
