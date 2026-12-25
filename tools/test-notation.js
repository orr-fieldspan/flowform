#!/usr/bin/env node
// usage: node tools/test-notation.js    checks that the notation sheet leaves no sign out, and that it says what the tools do
const assert = require('assert');
const { KINDS, VERBS, parse } = require('./parse.js'), { run } = require('./time.js'), { check } = require('./check.js'), { broad } = require('./lines.js'), { JOBS } = require('./hats.js'), { unpack } = require('./text.js'), { MAPS, STOPS, GLANCE, sheet, picture } = require('./notation.js');
const { real, words, sound, go } = require('./test-eyes.js');
const page = sheet(), parts = page.split('<section class="stop').slice(1).map(s => s.slice(0, s.indexOf('</section>'))), plain = s => real(s.replace(/<(\/li|\/p|\/h\d|\/span|\/code|br)>/g, '\n')).replace(/[ \t]+/g, ' ');
const cut = (s, from, to) => { const i = s.indexOf(from); return i < 0 ? '' : s.slice(i, to ? s.indexOf(to, i) : undefined); };

const tests = {
  'every map on the sheet is a map without a mistake'() {
    for (const [id, text] of Object.entries(MAPS)) { const g = parse(text), bad = check({ g, R: run(g), text }).filter(x => x.level === 'error' && !/drill/.test(x.text)); assert.deepEqual(bad.map(x => x.text), [], id); }
  },
  'every kind of thing, every verb and every job has its sign'() {
    const [things, between] = GLANCE.map(([, list]) => list.map(q => q.lines[0])), said = new Set(between.map(t => VERBS[t.split(' ')[1]])); for (const k of KINDS) assert(things.includes(k), k); for (const [v, line] of Object.entries(VERBS)) assert(said.has(line) || v === 'waits', v);
    const hats = cut(page, 'class="hats"', '</section>'); for (const job of Object.keys(JOBS)) assert(hats.includes(`<code>${job}</code>`), job);
  },
  'the text beside a sign and below a picture is the text of the map'() {
    const texts = parts.flatMap(p => [...p.matchAll(/<pre[^>]*>(.*?)<\/pre>/gs)].map(m => plain(m[1]).trimEnd().split('\n').map(s => s.trim()))); assert.equal(texts.length, STOPS.reduce((n, s) => n + (s.hats ? 0 : s.change || s.opens ? 2 : 1), 0));
    const maps = Object.values(MAPS).map(t => t.trimEnd().split('\n').map(s => s.replace(/\s+/g, ' ').trim()).join('\n')); for (const t of texts) assert(maps.includes(t.join('\n')), t.join('\n'));
  },
  'a line of text lights up something in its picture, on a wide page and on a phone'() {
    let n = 0; for (const p of parts) {
      const views = [cut(p, '<div class="wide">', '<div class="tall">'), cut(p, '<div class="tall">', '</figure>')].map(v => new Set([...v.matchAll(/ data-(?:id|key|keys)="([^"]*)"/g)].flatMap(m => real(m[1]).split(' '))));
      for (const m of cut(p, '<ul class="signs">', '</ul>').matchAll(/<li data-on="([^"]*)"/g)) { const on = JSON.parse(real(m[1])); n++; views.forEach((ids, i) => assert(on.some(k => ids.has(k)), `${['wide', 'phone'][i]}: ${on}`)); }
    }
    assert(n > 30, `only ${n} lines do`);
  },
  'the page is one file: it loads nothing, and every shape that it uses is there once'() {
    assert(!/<link rel="stylesheet|@import|\bsrc=|url\(["']?https?:/.test(page)); const ids = [...page.matchAll(/ id="([^"]*)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, ids.find((x, i) => ids.indexOf(x) !== i));
    const there = new Set(ids); for (const m of page.replace(/<script>.*?<\/script>/gs, '').matchAll(/(?:href="|url\()#([\w-]+)/g)) assert(there.has(m[1]), m[1]); assert(!/NaN|undefined|Infinity/.test(plain(page.replace(/<script>.*?<\/script>|<style>.*?<\/style>/gs, ''))));
  },
  'beside the live page every map can be opened there, with the map inside it'() {
    const texts = [...sheet({ live: 'live.html' }).matchAll(/href="live\.html#flow=([^"]*)"/g)].map(m => unpack(decodeURIComponent(m[1]))); assert.equal(texts.length, page.match(/<pre /g).length); assert(!page.includes('live.html'));
    for (const { files, main } of texts) assert(Object.values(MAPS).some(t => t.trim() === files[main].trim()), main); assert(texts.some(t => Object.keys(t.files).length === 2));
  },
  'what the page says to people who draw maps with a tool of their own is what these tools do'() {
    const text = plain(cut(page, 'id="build"', '</section>')); assert(text.includes(`${broad(1)} pixels wide`)); assert(broad(0) >= 7 && broad(0) < 8 && text.includes('never under 7')); assert.equal(broad(.25), broad(1) / 2);
  },
  'without a script the page is there as well'() { assert.equal(parts.length, STOPS.length); assert(!/<(section|div|li)[^>]* hidden/.test(page)); parts.forEach((p, i) => assert(p.includes(STOPS[i].hats ? 'class="hats"' : '<svg'), STOPS[i].title)); },
  'the two pictures are files that every program can read, on a light and on a dark page'() {
    for (const name of ['read', 'signs']) { const svg = picture(name); sound(svg); assert(!svg.includes('var(--') && svg.includes('prefers-color-scheme:dark'), name); assert(svg.includes('@font-face'), 'the letters come along'); }
    const read = words(picture('read')).join(' '), signs = words(picture('signs')); for (const [, say] of STOPS[0].lines) for (const w of say.split(' ')) assert(read.includes(w), w); for (const q of GLANCE.flatMap(([, list]) => list)) assert(signs.includes(q.lines[0]) || signs.join(' ').includes(q.lines[0]), q.lines[0]);
  },
};
module.exports = go(tests);
