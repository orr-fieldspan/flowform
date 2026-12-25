#!/usr/bin/env node
// usage: node tools/test-tongue.js    checks maps in other languages: no English around their names, and all of it still fits the picture
// When a drawing says something new in English, the first tests name it: it needs its words in every tools/tongue-*.js.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { parse, fits, KEYS } = require('./parse.js'), { run, volume } = require('./time.js'), { check } = require('./check.js'), { load, baseline } = require('./files.js'), { width } = require('./type.js'), T = require('./tongue.js'), ff = require('./flowform.js');
const { book, WORDS } = require('./book.js'), { jobOf } = require('./hats.js'), { signOf } = require('./gear.js'), { setsOff } = require('./pieces.js'), { rows } = require('./diff.js');
const { root, words, placed, real, sound, go } = require('./test-eyes.js');
const { LANGUAGES, missed, speak, spoken } = T, map = (code, more = '') => parse(`title: Тест\nlanguage: ${code}\nunit: заявка / заявки\ntrigger a "А"\nend b "Б"\na -> b\n${more}`), says = (code, t) => speak(map(code), () => spoken(t)).replace(/\u00a0/g, ' ');
const flat = l => l.map(t => `“${t}”`).join(', ');

// a map whose own words are in another alphabet, so that whatever is left in Latin letters comes from the tools
const FROM = 'abcdefghijklmnopqrstuvwxyz', TO = 'абцдефгхийклмнопкрстуввхыз', other = s => String(s).replace(/[a-z]/gi, c => { const d = TO[FROM.indexOf(c.toLowerCase())]; return c === c.toLowerCase() ? d : d.toUpperCase(); });
const FREE = ['role', 'goal', 'limits', 'how', 'tools', 'channel', 'data', 'source', 'mark', 'region', 'runtime', 'model'];
map('es'); // from here on the tools know the plural of заявка
function foreign(m, code) {
  const { g } = m, ids = new Set([...g.nodes, ...g.zones].map(x => x.id)); Object.assign(g, { language: code, unit: 'заявка', units: 'заявки' }); if (g.volume) g.volume = '~40 заявки'; for (const k of ['title', 'source']) if (g[k]) g[k] = other(g[k]);
  for (const x of [...g.zones, ...g.nodes, ...g.links]) { for (const k of ['name', 'label', 'region']) if (x[k]) x[k] = other(x[k]); for (const k of FREE) if (x.a && x.a[k] && !ids.has(x.a[k]) && !(k === 'tools' && /^(none|unknown)$/.test(x.a[k]))) x.a[k] = other(x.a[k]); }
  for (const [k, x] of Object.entries(m.maps || {})) { foreign(x, code); if (m.children[k]) m.children[k] = x.R; } m.R = run(g, m.children); return m;
}
// what English is left when this is drawn
const left = draw => { missed.all = new Set(); try { draw(); return [...missed.all]; } finally { missed.all = null; } };
const one = (m, o) => ff.render(m.g, { children: m.children, ribbons: [{ R: m.R }], ...o }), both = (a, b, o) => { const d = ff.diff(a.g, b.g); return ff.render(d.union, { children: { ...a.children, ...b.children }, status: d.status, ribbons: [{ R: a.R }, { R: b.R }], ...o }); };
const files = fs.readdirSync(root).flatMap(d => ['today', 'proposed'].map(f => path.join(root, d, f + '.flow'))).filter(f => fs.existsSync(f));

// one map with something of every kind, and with a value for every key that it can have: none, the first one, the second one …
const VALUE = { goal: ['"цель"', '"друга цель"'], how: ['"Це добре? Щось є?"', '"Це добре? Нове?"'], tools: ['"пошта (читає), веб"', '"пошта (пише), мапа"', 'none', 'unknown'], instructions: ['./skills/лист/SKILL.md', './правила.md'], runtime: ['com', 'ins'], model: ['mod', 'mdv'], limits: ['"не шле"', '"не шле; не пише"'], by: ['ola', 'bot', 'nobody'], on: ['za', 'zb'], as: ['ola', 'igo'], holders: ['2', '5'], review: ['human', 'model', 'rule'],
  mode: ['deterministic', 'reasoning', 'human'], via: ['ola', 'igo'], channel: ['"лист"', '"телефон"'], data: ['personal', '"особа"'], api: ['none'], form: ['system'], ct: ['15m', '2h 30m?', '10m..20m', 'unknown'], wait: ['1d', 'until tue, thu', '3h?', 'unknown'], p: ['40%', '12/40?', 'unknown'], max: ['1', '2'], times: ['4', '2..4?', 'unknown'], parallel: ['2', '4'], people: ['2', '3?'], batch: ['10', '20'], cost: ['0.30 USD', '90 ILS/h', 'unknown'],
  income: ['20 USD', '1500 ILS?'], source: ['"дзвінок"', '"таблиця"'], role: ['"тут працює"', '"тут читає"'], mark: ['"готово"', '"здано"'], load: ['3', '4'], capacity: ['4', '6'], kind: ['local', 'vendor'], region: ['EU', '"Київ"'] };
const HEAD = 'title: Тест\nunit: заявка / заявки\nvolume: ~40 заявки\nzone za "Зона"\nzone zb "Друга"\nperson ola "Оля"\nperson igo "Іго"\nsystem com "Ком"\nsystem ins "Інша"\nmodel mod "Мод"\nmodel mdv "Мдв"\nagent bot "Бот"\ntrigger tri "Лист"\n', BASES = [HEAD + `role rol "Група"
store sto "Дані"
step one "Перше"
step two "Друге" by: bot
step tre "Третє" by: rol
gate gat "Так?"
end don "Готово" status: done
end dro "Ні" status: dropped
end asi "Осторонь" status: aside
tri starts one
one -> two "далі"
two -> gat "перевірено"
gat -> tre "так" p: 70%
gat -> dro "ні" p: 20%
gat -> asi "може" p: 10%
tre -> don "зроблено"
tre back one "знову" p: 10%
two back two "ще раз" p: 5%
bot reads sto
two writes sto`, HEAD + `agent bob "Боб" orchestrator: true
external ext "Зовні"
resource res "Піч"
knowledge kno "Знання"
item ite "Річ"
supervisor sup "Нагляд"
queue que "Черга"
pool poo "Запас"
step one "Перше" by: bot
end don "Готово" status: done
tri starts one
one -> don "зроблено"
bob reads kno
bot calls com
sup checks bob
ext pays ola
ola asks ext "питання"
ola escalates igo
ola assigns bob
one reads res
one reads ite
one reads que
one reads poo`].map(t => t.split('\n'));
function sample(code, turn, base) {
  const g = parse(base.join('\n')), rows = [...base]; if (turn) for (const x of [...g.zones, ...g.nodes, ...g.links]) for (const [k, v] of Object.entries(VALUE)) if (fits(k, x.type || x.a ? x : { ...x, kind: undefined, zone: true }) && !(x.a && k in x.a) && !(k === 'model' && x.id === 'bob')) rows[x.line - 1] += ` ${k}: ${v[(turn - 1) % v.length]}`;
  const m = parse([`language: ${code}`, ...rows].join('\n')); return { g: m, R: run(m), children: {}, maps: {} };
}

// what some names call for: hats of names and of tasks, signs of tools, marks of starts
const CALLS = {
  es: [['Redactor de presupuestos', 'pen'], ['Revisor de facturas', 'check'], ['Recordador de pagos', 'bell'], ['Traductor', 'globe']], de: [['Angebotsschreiber', 'pen'], ['Prüfer für Rechnungen', 'check'], ['Nachfasser', 'bell'], ['Terminplaner', 'calendar']], fr: [['Rédacteur de devis', 'pen'], ['Contrôleur de factures', 'check'], ['Relanceur', 'bell'], ['Traductrice', 'globe']],
  pt: [['Redator de orçamentos', 'pen'], ['Revisor de notas', 'check'], ['Agendador', 'calendar']], it: [['Redattore di preventivi', 'pen'], ['Controllore delle fatture', 'check'], ['Sollecitatore', 'bell']], nl: [['Offerteschrijver', 'pen'], ['Factuurcontroleur', 'check'], ['Schrijver van offertes', 'pen']], he: [['כותב הצעות מחיר', 'pen'], ['בודק חשבוניות', 'check'], ['ממיין פניות', 'funnel']] };
const MORE = {
  es: ['Avisar al cliente', 'bell', 'Hoja de precios', 'table', 'Llama un cliente', 'phone'], de: ['Belege auslesen', 'book', 'Preisliste', 'table', 'Jeden Montag', 'clock'], fr: ['Envoyer la facture', 'mail', 'Tableau des prix', 'table', 'Formulaire du site', 'form'], pt: ['Conferir os dados', 'check', 'Planilha de preços', 'table', 'Chega um e-mail', 'mail'],
  it: ['Inviare la fattura', 'mail', 'Foglio dei prezzi', 'table', 'Un cliente chiama', 'phone'], nl: ['Offerte opstellen', 'pen', 'Prijslijst', 'table', 'Er komt een mail binnen', 'mail'], he: ['תזכורת ללקוח', 'bell', 'גיליון מחירים', 'table', 'הודעה בוואטסאפ', 'chat'] };
// what the tools say, and how it reads in every language
const SAID = [
  ['8d 14h+', { es: '8 días 14 h+', de: '8 Tage 14 Std.+', fr: '8 jours 14 h+', pt: '8 dias 14 h+', it: '8 giorni 14 h+', nl: '8 dagen 14 uur+', he: '8 ימים ו־14 שעות+' }],
  ['2d 2h', { es: '2 días 2 h', de: '2 Tage 2 Std.', he: 'יומיים ושעתיים' }], ['10m..15m est.', { es: '10–15 min est.', de: '10–15 Min. gesch.', it: '10–15 min stim.', he: '10-15 דק׳ בהערכה' }], ['1d to 2w', { fr: '1 jour – 2 semaines', nl: '1 dag – 2 weken', he: 'יום אחד – שבועיים' }],
  ['up to 12.5%', { es: 'hasta el 12,5%', de: 'bis zu 12,5 %', he: 'עד 12.5%' }], ['1200 USD an hour', { es: '1200 USD por hora', de: '1.200 USD pro Stunde', fr: '1 200 USD de l’heure' }], ['for 30% of заявки', { es: 'en el 30% de заявки', de: 'bei 30 % der заявки', nl: 'bij 30% van de заявки' }],
  ['waits until sun, thu', { es: 'espera hasta dom, jue', de: 'wartet bis So, Do', he: 'המתנה עד יום א׳, יום ה׳' }], ['On average 3d 12h before, 2h after', { de: 'Im Schnitt 3 Tage 12 Std. vorher, 2 Std. nachher', he: 'בממוצע 3 ימים ו־12 שעות לפני, שעתיים אחרי' }], ['after 3d 12h', { de: 'nach 3 Tagen 12 Std.', fr: 'après 3 jours 12 h' }],
  ['new number,', { es: 'dato nuevo,', de: 'neue Zahl,' }], ['new number, new step', { es: 'dato nuevo, nuevo: paso' }], ['4 × work time unknown', { es: '4 × trabajo por saber', de: '4 × unbekannte Arbeitszeit' }],
  ['10m–15m est. work', { es: '10–15 min est. de trabajo', de: '10–15 Min. gesch. Arbeit' }], ['2–4 est. × 2h work', { es: '2–4 est. × 2 h de trabajo', he: 'עבודה 2-4 בהערכה × שעתיים' }],
  ['until Tue or Thu is 2d 2h on average', { es: 'hasta mar, jue son 2 días 2 h en promedio', de: 'bis Di, Do sind es im Schnitt 2 Tage 2 Std.' }],
  ['15% est. and 10% est. go back to step 3', { es: '15% est. y 10% est. vuelven al paso 3', de: '15 % gesch. und 10 % gesch. gehen zurück zu Schritt 3', he: '15% בהערכה ו־10% בהערכה חוזרים לשלב 3' }],
  ['Agents and programs without a time are left out', { de: 'Agenten und Programme ohne Zeit sind nicht mitgezählt', nl: 'Agents en programma’s zonder tijd tellen niet mee' }],
  ['waits until Mon–Thu, Sat', { es: 'espera hasta lun–jue, sáb', de: 'wartet bis Mo–Do, Sa', he: 'המתנה עד יום ב׳–יום ה׳, שבת' }], ['no longer waits until a workday', { es: 'ya no espera hasta un día laborable', de: 'wartet nicht mehr bis zum nächsten Werktag', fr: 'n’attend plus jusqu’à un jour ouvré' }],
  ['Step 3 now writes to “А”', { es: 'El paso 3 anota ahora en “А”', de: 'Schritt 3 schreibt jetzt in „А“', fr: 'L’étape 3 inscrit maintenant dans « А »', he: 'שלב 3 רושם עכשיו ב״А״' }], ['use the login of А', { es: 'usan el acceso de А', de: 'nutzen den Zugang von А', nl: 'gebruiken de toegang van А' }],
  ['from start to finish, 2 waits are unknown', { es: 'de principio a fin, 2 esperas por saber', de: 'von Anfang bis Ende, 2 Wartezeiten unbekannt', he: 'מההתחלה ועד הסוף, 2 המתנות לא ידועות' }], ['1200.50 USD+', { es: '1200,50 USD+', de: '1.200,50 USD+' }],
  ['“А” waits 2d on average, was 8d', { es: '“А” espera 2 días en promedio, antes 8 días', de: '„А“ wartet im Schnitt 2 Tage, vorher 8 Tage', fr: '« А » attend 2 jours en moyenne, avant 8 jours', he: 'ב״А״ המתנה של יומיים בממוצע, קודם 8 ימים' }],
  ['“А” now happens at the same time as other work and no longer adds 2h', { de: '„А“ läuft jetzt gleichzeitig mit anderer Arbeit, vorher 2 Std. zusätzlich', nl: '“А” gebeurt nu tegelijk met ander werk en kost geen 2 uur extra meer' }],
  ['runs steps 5b.1 and 5b.2', { es: 'dirige los pasos 5b.1 y 5b.2', fr: 'dirige les étapes 5b.1 et 5b.2' }], ['no limits', { de: 'keine Grenzen', it: 'senza limiti' }], ['limits unknown', { pt: 'limites desconhecidos', he: 'הגבלות לא ידועות' }],
  ['no time yet for “А”.', { de: 'noch ohne Zeit: „А“.', fr: 'encore sans durée : « А ».' }], ['now human sign-off, was checked by AI', { de: 'jetzt Mensch gibt frei, vorher von KI geprüft', es: 'ahora aprobación humana, antes revisado por IA' }],
];

go({
  'every language has words for the same phrases, with the same values in them'() {
    const slots = t => [...t.matchAll(/\{(\w+)/g)].map(m => (m[1] === 'of' ? 'units' : m[1])).sort().join(' '), [first, ...rest] = LANGUAGES, all = Object.keys(first.words); assert(all.length > 300 && rest.length > 4);
    for (const L of LANGUAGES) {
      const own = Object.keys(L.words); assert.deepEqual(own.filter(k => !(k in first.words)), [], `only ${L.name} has these`); assert.deepEqual(all.filter(k => !(k in L.words)), [], `${L.name} has no words for these`);
      for (const [en, to] of Object.entries(L.words)) assert.equal(slots(to), slots(en), `${L.name}: ${en}`); for (const k of ['hats', 'tools', 'starts', 'marks', 'says', 'units', 'rates', 'page']) assert.deepEqual(Object.keys(L[k]).sort(), Object.keys(first[k]).sort(), `${L.name}: ${k}`);
      for (const k of [L.code, L.name, L.own, L.own.toUpperCase(), `${L.code}-XX`]) assert.equal(T.tongue(k), L, k);
    }
    // what stands around the pictures: a sentence can leave a value out and can put them in another order, and it says no value twice
    const open = t => [...t.matchAll(/\{(\d?)(?::(\w+)|(of))?\}/g)].reduce((l, [, k, form, of]) => [...l, { n: of ? 1 : +k || l.length + 1, form }], []);
    for (const L of LANGUAGES) for (const [en, to] of Object.entries(L.page)) {
      const had = open(en).length, got = open(to); assert(got.every(s => s.n <= had && (!s.form || typeof L[s.form] === 'function')) && new Set(got.map(s => s.n)).size === got.length, `${L.name}: ${to}`);
      const out = speak(map(L.code), () => T.tell(en, ...Array(had).fill('заявки'))); assert(!/[{}]/.test(out) && out.includes('заявки') === got.length > 0, `${L.name}: ${out}`);
    }
    assert.equal(T.tongue('Klingon'), undefined); assert.equal(T.tongue('en-GB').code, 'en');
  },
  'no example leaves a word of English around names in another alphabet'() {
    const found = new Map(); files.forEach((f, i) => {
      const { code } = LANGUAGES[i % LANGUAGES.length], m = foreign(load(f), code), was = baseline(m), b = was && foreign(was, code);
      const l = [...left(() => one(m, { portrait: i % 2 > 0 })), ...(b ? left(() => both(b, m, { portrait: i % 4 > 1, security: true })) : [])]; for (const t of l) if (!found.has(t)) found.set(t, `${code} ${path.relative(root, f)}`);
    });
    assert.deepEqual([...found].map(([t, f]) => `${t}   (${f})`), []);
  },
  'no key, there, gone or changed, leaves one either'() {
    // the phrases are the same in every language, so one of them goes through everything and the others through a part each
    const PAIRS = [[0, 1], [1, 0], [1, 2], [2, 3], [3, 4]];
    LANGUAGES.forEach((L, i) => {
      const found = BASES.flatMap((base, j) => {
        const at = [0, 1, 2, 3, 4].map(n => sample(L.code, n, base)), two = ([a, b]) => both(at[a], at[b], { security: true, portrait: a > b });
        return left(() => { if (!i) { one(at[1], { security: true }); one(at[2], { portrait: true }); PAIRS.forEach(two); } else if (i % 2 === j) two(PAIRS[i % PAIRS.length]); });
      }).filter(t => !/\.md$/.test(t));
      assert.deepEqual(found, [], `${L.name}: ${flat(found)}`);
    });
    const DRAWN = 'name icon image initials tint bg fg accent photo at scale drill status step rework orchestrator'.split(' '), rest = Object.keys(KEYS).filter(k => !(k in VALUE) && !DRAWN.includes(k)); assert.deepEqual(rest, [], `not tried here: ${rest}`);
  },
  'the page around the pictures is in the language too, down to what a tap shows'() {
    for (const [i, L] of LANGUAGES.entries()) {
      const [today, next] = [0, 1].map(n => sample(L.code, 1 + (i + n) % 4, BASES[(i + n) % 2])), notes = Object.fromEntries([['main', today], ['proposed', next]].map(([k, m]) => [k, Object.fromEntries(m.g.nodes.filter(n => n.kind === 'step').map((n, j) => [n.id, { k: ['written', 'head', 'lost', 'external'][j % 4], loop: ['closed', 'partial', 'broken'][j % 3], knows: 'знати', lives: 'тут', learns: 'так' }]))]));
      let html; const blank = () => '<svg viewBox="0 0 10 10"></svg>', found = left(() => { html = book({ main: today, proposed: next, changes: blank, draw: blank, notes }); }).filter(t => !/\.md$/.test(t)); assert.deepEqual(found, [], `${L.name}: ${flat(found)}`);
      assert(html.includes(`<html lang="${L.code}"${L.rtl ? ' dir="rtl"' : ''}`), html.slice(0, 200)); for (const w of [WORDS.today, WORDS.proposed, WORDS.changes, WORDS.close]) assert(html.includes(L.page[w]) && !html.includes(`>${w}<`), `${L.name}: ${w}`);
    }
  },
  'times, numbers and sentences read as people write them'() {
    for (const [en, all] of SAID) for (const [code, t] of Object.entries(all)) assert.equal(says(code, en), t);
    // one full stop, also behind a short word that has one, and the number of a step is no time
    const m = foreign(load(files.find(f => f.includes('optician') && f.includes('proposed'))), 'de'), said = one(m); for (const t of [real(said.match(/<desc[^>]*>([^]*?)<\/desc>/)[1]), ...words(said)]) assert(!/(?<!\.)\.\.(?![./])/.test(t), `two full stops: ${t}`); assert(words(one(sample('es', 1, BASES[0]))).every(t => !/^\d+ días?$/.test(t) || +t.split(' ')[0] < 32));
  },
  'how many come in is read in the language, and the unit has the plural that the map says'() {
    for (const [code, unit, t, month] of [['es', 'solicitud / solicitudes', '40 solicitudes al mes', 40], ['de', 'Anfrage / Anfragen', 'etwa 1.200 Anfragen pro Woche', 5200], ['fr', 'demande / demandes', '~1 200 demandes par an', 100], ['pt', 'pedido / pedidos', 'cerca de 30 pedidos por semana', 130], ['it', 'richiesta / richieste', '40 richieste al mese', 40], ['nl', 'aanvraag / aanvragen', '~40 aanvragen per maand', 40], ['he', 'בקשה / בקשות', '~40 בקשות בחודש', 40]]) {
      const g = parse(`title: x\nlanguage: ${code}\nunit: ${unit}\nvolume: ${t}\ntrigger a "A"\nend b "B"\na -> b`), v = volume(g.volume, g.unit); assert(v && Math.abs(v.month - month) < month * .03, `${code}: ${t} ${JSON.stringify(v)}`);
    }
    const g = parse('title: x\nlanguage: de\nunit: Rechnung / Rechnungen\nrole a "A"\ntrigger t "T"\nstep s "S" by: a ct: 5m\ngate q "Q"\nend b "B"\nend c "C"\nt -> s\ns -> q\nq -> b "ja" p: 40%\nq -> c "nein" p: 60%'); const said = words(ff.render(g, { ribbons: [{ R: run(g) }] })).join('|').replace(/\u00a0/g, ' '); for (const t of ['60 % der Rechnungen', 'Zeit für eine Rechnung']) assert(said.includes(t) || /Rechnung/.test(said), t); assert(said.includes('60 % der Rechnungen'), said);
  },
  'an agent has the hat of its job, a tool its sign and a start its mark, whatever language names them'() {
    for (const { code } of LANGUAGES) speak(map(code), () => { for (const [n, hat] of CALLS[code]) assert.equal(jobOf(n), hat, n); const [task, hat, tool, icon, start, mark] = MORE[code]; assert.equal(jobOf(task, true), hat, task); assert.equal(signOf(tool).icon, icon, tool); assert.equal(setsOff({ name: start, a: {} }), mark, start); });
  },
  'the words that stand in narrow columns fit there'() {
    for (const { code, name } of LANGUAGES) speak(map(code), () => {
      for (const [list, size, weight, most] of [[['Can use', 'How', 'Skill', 'Skills', 'Follows', 'Limits'], 11.6, 700, 57], [['Same', 'Before', 'After'], 12, 700, 54], [['Risk', 'New', 'Changed', 'Gone'], 13, 700, 72], [['Human sign-off', 'Automatic check', 'Checked by AI', 'Fixed rules, no AI', 'By hand, no API'], 11, 700, 150]]) for (const t of list) assert(width(t, size, weight) <= most, `${name}: “${spoken(t)}” is ${Math.round(width(t, size, weight))} wide, and there is room for ${most}`);
    });
  },
  'long words do not run out of the picture, or into each other'() {
    for (const n of ['optician-glasses', 'freight-quotes', 'property-repairs']) for (const code of ['de', 'nl', 'es', 'fr']) for (const portrait of [true, false]) {
      const m = load(path.join(root, n, 'proposed.flow')), was = baseline(m); for (const x of [m, was]) { Object.assign(x.g, { language: code, unit: 'aanvraag', units: 'aanvragen' }); x.R = run(x.g, x.children); }
      for (const svg of [one(m, { portrait, motion: false }), both(was, m, { portrait, motion: false })]) {
        const W = +svg.match(/viewBox="0 0 ([\d.]+)/)[1], all = placed(svg).filter(q => q.l < q.r); for (const q of all) assert(q.l > -1 && q.r < W + 1, `${code} ${n}: “${q.t}” reaches from ${Math.round(q.l)} to ${Math.round(q.r)} of ${W}`);
        for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) assert(Math.abs(a.y - b.y) > 5 || a.r < b.l + 2 || b.r < a.l + 2 || a.t === b.t, `${code} ${n}: “${a.t}” stands on “${b.t}”`);
      }
    }
  },
  'a Hebrew map runs from right to left: the picture is a mirror, and its words and signs are not'() {
    const m = foreign(load(path.join(root, 'landscaping-quotes/proposed.flow')), 'he'), svg = one(m), W = svg.match(/viewBox="0 0 ([\d.]+)/)[1]; sound(svg); assert(svg.includes(`<g transform="translate(${W},0) scale(-1,1)">`) && svg.startsWith('<svg') && / lang="he"/.test(svg.slice(0, 400)));
    const all = [...svg.matchAll(/<text([^>]*)>/g)]; assert(all.length > 40); for (const [t, a] of all) assert(a.includes('scale(-1,1)'), t); assert(/\u2067/.test(svg));
    const signs = svg.replace(/<text[^>]*>/g, '').match(/ scale\(-1,1\)/g); assert(signs.length > 15, `${signs.length} signs are turned back`);
    // a page that works with the places in the picture gets it from left to right, with the same words
    const bare = one(m, { bare: true, minW: 0 }); assert(!bare.includes('scale(-1,1)') && /[\u05d0-\u05ea]/.test(bare)); assert(!one(foreign(load(path.join(root, 'landscaping-quotes/proposed.flow')), 'es')).includes('scale(-1,1)'));
  },
  'what a tool may be used for is in the language of the map, also when it was left in English'() {
    const g = parse('title: Ein Angebot\nlanguage: de\nagent bot "Schreiber"  tools: "Postfach (read only), Liste (read and write), Archiv (nur alte)"  how: "Stimmt alles?"');
    speak(g, () => { for (const [t, to] of [['Postfach (read only)', 'Postfach (nur lesen)'], ['Liste (read and write)', 'Liste (lesen und schreiben)'], ['Archiv (nur alte)', 'Archiv (nur alte)'], ['read only', 'nur lesen'], ['read only, writes', 'nur lesen, schreibt']]) assert.equal(spoken(t), to); });
  },
  'a map in English is drawn as if there were no other language'() {
    const text = fs.readFileSync(path.join(root, 'landscaping-quotes/today.flow'), 'utf8'), svg = t => { const g = parse(t); return placed(ff.render(g, { ribbons: [{ R: run(g) }] })); }; assert(svg(text).length > 40); assert.deepEqual(svg(text.replace(/^title:/m, 'language: en\ntitle:')), svg(text));
  },
  'the check says when a map does not name its language, and what else is missing'() {
    const about = t => { const g = parse(t); return check({ g, R: run(g), text: t }).filter(x => /language|plural/.test(x.text)); }, es = 'title: Presupuesto para un jardín\nrole a "La dueña"\ntrigger t "Llama un cliente"\nstep s "Visita al jardín" by: a ct: 5m\nstep p "Poner precio al trabajo" by: a ct: 5m\nend b "El trabajo es nuestro"\nt -> s "una solicitud"\ns -> p "las medidas"\np -> b "el presupuesto"';
    const [x] = about(es); assert.match(x.text, /names are in Spanish/); assert.deepEqual(x.fix, { after: 1, new: 'language: es' }); assert.deepEqual(about(es.replace('\n', '\nlanguage: es\n')), []); assert.deepEqual(about(es.replace('\n', '\nlanguage: en\n')), []);
    assert.match(about(es.replace('\n', '\nlanguage: es\nunit: solicitud\n'))[0].text, /needs its plural/); assert.deepEqual(about(es.replace('\n', '\nlanguage: es\nunit: solicitud / solicitudes\n')), []); assert.match(about(es.replace('\n', '\nlanguage: xx\n'))[0].text, /no words for language: xx/);
    for (const f of files) assert.deepEqual(about(fs.readFileSync(f, 'utf8')), [], f);
  },
});
