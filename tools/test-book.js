#!/usr/bin/env node
// usage: node tools/test-book.js    checks the page that `flowform book` makes: what stands in it, also where no script runs, and how it lies on paper
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { book, sheet, WORDS } = require('./book.js'), { load } = require('./files.js');
const { draw, change, real, placed, go } = require('./test-eyes.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), put = (f, t) => { const to = path.join(dir, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, t); return to; };
const map = (title, ...steps) => [`title: ${title}`, 'role pat "Pat"', 'trigger t "Mail"', ...steps.map(([id, name, more = '']) => `step ${id} "${name}" by: pat ct: 5m ${more}`), 'end e "Done"', `t starts ${steps[0][0]}`, ...steps.map(([id], i) => `${id} -> ${steps[i + 1] ? steps[i + 1][0] : 'e'} "paper ${i + 1}"`)].join('\n');
// two steps open the same map, that one opens another, and the files have the names that the page gives to its tabs
put('in/main.flow', map('Read it', ['look', 'Look at it'], ['dig', 'Look closer', 'drill: ./changes.flow'])); put('in/changes.flow', map('Look closer', ['lens', 'Take a lens']));
const today = put('today.flow', map('Answer the mail', ['read', 'Read “it”', 'drill: ./in/main.flow'], ['write', 'Write back'], ['again', 'Read it again', 'drill: ./in/main.flow'])), next = put('proposed.flow', map('Answer the mail', ['read', 'Read “it”', 'drill: ./in/main.flow'], ['write', 'Let a <b>program</b> write'], ['again', 'Read it again', 'drill: ./in/main.flow']));
const cli = (...a) => { const to = path.join(dir, 'page.html'); execFileSync(process.execPath, [path.join(__dirname, 'cli.js'), 'book', a[0], to, ...a.slice(1)]); return fs.readFileSync(to, 'utf8'); };
const page = cli(today, '--with', next), data = html => JSON.parse(html.match(/ id="data">(.*?)<\/script>/s)[1]), parts = html => html.split('<section data-page="').slice(1).map(s => s.slice(0, s.indexOf('</section>'))), many = (t, x) => t.split(x).length - 1;

const tests = {
  'every picture stands in the page once, across and upright, in the order in which it is told'() {
    const all = parts(page); assert.deepEqual(all.map(s => s.slice(0, s.indexOf('"'))), ['main', 'main-2', 'changes-2', 'proposed', 'changes']);
    assert.deepEqual(all.map(s => real(s.match(/<h2[^>]*>(.*?)<\/h2>/)[1])), ['Today', 'Inside “Read “it””', 'Inside “Look closer”', 'Proposed', 'What changes']);
    for (const s of all) { assert.equal(many(s, '<svg xmlns'), 2); assert(s.indexOf('class="broad') < s.indexOf('class="upright"')); } assert(!page.match(/ id="data">.*?<\/script>/s)[0].includes('<svg'), 'and not a second time in the data');
  },
  'a script finds the picture of every map by its name, and the map behind every step that opens one'() {
    const { pages } = data(page); assert.deepEqual(Object.keys(pages), parts(page).map(s => s.slice(0, s.indexOf('"')))); const drill = { './in/main.flow': 'main-2' };
    assert.deepEqual([pages.main.drill, pages['main-2'].drill, pages.proposed.drill, pages.changes.drill], [drill, { './changes.flow': 'changes-2' }, drill, drill]); for (const id of ['read', 'write', 'again']) assert(pages.changes.about[id], id);
    for (const s of page.matchAll(/<script>(.*?)<\/script>/gs)) new Function(s[1]);
  },
  'a page with one map says so in no headline, and has no tabs'() { const one = cli(put('one.flow', map('One', ['a', 'A step']))); assert.equal(parts(one).length, 1); assert(!/<h2 class="head"|id="tabs"/.test(one)); },
  'whoever adds text to the page finds a place for it below each picture'() { for (const s of parts(page)) { const k = s.slice(0, s.indexOf('"')); assert.equal(many(page, `<!-- below ${k} -->`), 1); assert(s.endsWith(`<!-- below ${k} -->`)); } },
  'where no script runs the pictures show, and what needs a script does not'() {
    const css = page.match(/<style>(.*?)<\/style>/s)[1]; assert(css.includes('html:not(.js) :is(header,.stage)') && page.indexOf("classList.add('js')") < page.indexOf('<body>')); assert(page.includes('id="know" hidden')); assert(!/<section data-page="[^"]*"[^>]* hidden/.test(page));
  },
  'a picture lies on its side where that makes it larger, and one that is too tall goes on two sheets, cut below its map'() {
    const of = (w, h, map) => sheet(`<svg viewBox="0 0 ${w} ${h}">`, map); assert.deepEqual([of(2000, 800, 500), of(1000, 1300, 800), of(1000, 2400, 1300)], [{ across: true, cut: undefined }, { across: false, cut: undefined }, { across: false, cut: 1300 }]);
    // the two halves are the whole picture, and nothing twice
    const { paper } = new Function(page.match(/^const part=.*$/m)[0] + 'return{paper}')(), two = paper({ svg: ['<svg viewBox="0 0 1000 2400" width="1000" height="2400">x</svg>'], cut: 1300 });
    assert.equal(two, '<svg viewBox="0 0 1000 1300" width="1000" height="1300">x</svg><svg viewBox="0 1300 1000 1100" width="1000" height="1100">x</svg>');
  },
  'the cut runs between the map and what is told below it'() {
    for (const { svg, report } of [draw('plant-shop-inbox/today'), draw('newsletter/today'), change('plant-shop-inbox/today', 'plant-shop-inbox/proposed')]) {
      const all = placed(svg), at = t => all.filter(w => t.test(w.t)).map(w => w.y), legend = Math.min(...at(/^the work: each step/)); assert(report.map > 300 && report.map < legend, `${report.map} ${legend}`);
      const last = Math.max(...all.filter(w => w.y < legend - 1).map(w => w.y)); assert(last < report.map, `the last words of the map stand at ${last}, and the cut is at ${report.map}`);
    }
  },
  'every word that the page says itself stands in one list'() {
    const was = { ...WORDS }; try {
      for (const k in WORDS) WORDS[k] = `§${k}§`; const m = load(today), html = book({ main: m, proposed: load(next), changes: () => '<svg viewBox="0 0 9 9"></svg>', draw: () => '<svg viewBox="0 0 9 9"></svg>' });
      const said = html.replace(/<(style|script)\b.*?<\/\1>|<!--.*?-->/gs, '').replace(/<[^>]*>/g, '\n').split('\n').map(s => s.trim()).filter(Boolean); assert(said.length > 8); for (const s of said) assert(/^§\w+§$/.test(s) || s === m.g.title, s);
      for (const [, k] of html.matchAll(/(?<![\w.])W\.(\w+)/g)) assert(k in was, k); for (const [h] of data(html).pages.main.about.read.rows) assert(/^§\w+§$/.test(h), h);
    } finally { Object.assign(WORDS, was); }
  },
  'nothing in a map can write markup of its own into the page'() {
    const bad = map('</script><b>T', ['a', '<b>A', 'drill: ./in/main.flow'], ['b', "'><i>B", 'note: "</style><i>x"']), html = cli(put('bad.flow', bad)); assert(!/<b>[TA]|<i>[Bx]|<\/script><b>/.test(html)); assert(page.includes('&lt;b&gt;program') && !page.includes('<b>program'));
  },
};
module.exports = go(tests);
