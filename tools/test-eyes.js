// What the tests of the pictures look with: they draw a map and read what it says, as a person would.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { parse } = require('./parse.js'), { run } = require('./time.js'), { load } = require('./files.js'), { marks } = require('./diff.js'), { width } = require('./type.js'), ff = require('./flowform.js');
const root = path.join(__dirname, '../examples'), example = n => load(path.join(root, n + '.flow')), map = t => { const g = parse(t); return { g, R: run(g), children: {} }; }, of = m => (typeof m === 'string' ? (m.includes('\n') ? map(m) : example(m)) : m);
// a map as a file has it, and what the drawing says about itself; two maps: what changes from the one to the other
const draw = (m, opt = {}) => { const { g, R, children } = of(m), report = {}; return { g, R, report, svg: ff.render(g, { motion: false, children, ribbons: [{ R }], report, ...opt }) }; };
const change = (a, b, opt = {}) => { const [A, B] = [of(a), of(b)], d = ff.diff(A.g, B.g); return { d, ...draw({ g: d.union, children: { ...A.children, ...B.children } }, { status: d.status, security: true, ribbons: [{ R: A.R }, { R: B.R, hl: marks(A.R, B.R) }], ...opt }) }; };
const real = t => t.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const words = svg => [...svg.matchAll(/<text[^>]*>(.*?)<\/text>/gs)].map(m => real(m[1]).trim()), all = svg => words(svg).join(' | ');
// every group that has this in its tag, with all that is in it
const groups = (svg, tag) => {
  const out = []; for (let i = svg.indexOf(tag); i >= 0; i = svg.indexOf(tag, i + 1)) {
    const from = svg.lastIndexOf('<', i), re = /<g\b[^>]*>|<\/g>/g; re.lastIndex = from; let deep = 0, m; while ((m = re.exec(svg))) { deep += m[0] === '</g>' ? -1 : m[0].endsWith('/>') ? 0 : 1; if (!deep) break; } out.push(svg.slice(from, re.lastIndex));
  }
  return out;
};
const node = (svg, id) => groups(svg, `class="ff-node" data-id="${id}"`).join('') + groups(svg, `class="ff-tile" data-id="${id}"`).join(''), stretch = (svg, key) => groups(svg, `class="ff-words" data-key="${key}"`).join('');
const attr = (t, name) => (t.match(new RegExp(` data-${name}="([^"]*)"`)) || [])[1];
// the shapes and colours that a group takes from the store at the end of the file
const stored = (svg, id) => { const at = svg.indexOf(` id="${id}"`), from = svg.lastIndexOf('<', at), tag = svg.slice(from + 1).match(/^\w+/)[0]; return tag === 'g' ? groups(svg, ` id="${id}"`)[0] : svg.slice(from, svg.indexOf(`</${tag}>`, from)); };
const shapes = (svg, part) => [...part.matchAll(/(?:href="|url\()#([\w-]+)/g)].map(m => stored(svg, m[1]));
const has = (t, list) => { for (const w of list) assert(w instanceof RegExp ? w.test(t) : t.includes(w), `the picture does not say ${w}`); };
const before = (t, a, b) => assert(t.indexOf(a) >= 0 && t.indexOf(a) < t.indexOf(b), `“${a}” stands before “${b}”`);
// where words stand in the picture, one after the other: { t, x, y, l, r }, with l and r for how far they reach to the left and to the right
function placed(svg) {
  const at = [[0, 0, 1]], out = [];
  for (const [, close, tag, a, self, t] of svg.replace(/<defs>.*?<\/defs>/gs, '').matchAll(/<(\/)?([\w:]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/)?>([^<]*)/g)) {
    if (close) { at.pop(); continue; } const of = k => (a.match(new RegExp(` ${k}="([^"]*)"`)) || [])[1], [X, Y, z] = at.at(-1), move = of('transform') || '', by = move.match(/translate\(([-\d.]+)(?:[ ,]+([-\d.]+))?/) || [0, 0, 0], here = [X + z * +by[1], Y + z * +(by[2] || 0), z * +(move.match(/scale\(([-\d.]+)/) || [0, 1])[1]]; if (!self) at.push(here);
    if (tag !== 'text' || !t.trim()) continue; const big = width(real(t), +of('font-size'), +of('font-weight') || 500) * here[2], x = here[0] + here[2] * +of('x'), l = x - big * ({ middle: .5, end: 1 }[of('text-anchor')] || 0); out.push({ t: real(t), x, y: here[1] + here[2] * +of('y'), l, r: l + big });
  }
  return out;
}
// how far all of them reach to the left and to the right: [x, words, x, words]
const spread = svg => { const all = placed(svg), l = all.reduce((a, b) => (b.l < a.l ? b : a)), r = all.reduce((a, b) => (b.r > a.r ? b : a)); return [l.l, l.t, r.r, r.t]; };
// a file that every program can read: every tag is closed, every sign is written out, and every shape that it takes from the store is there
function sound(svg) {
  const open = [], ids = new Set(); let at = 0; assert(!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(svg), 'a character that no file may have');
  for (const m of svg.matchAll(/<(\/?)([\w:]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>([^<]*)/g)) {
    assert(!svg.slice(at, m.index).includes('<'), svg.slice(at, m.index)); at = m.index + m[0].length; if (m[1]) assert.equal(open.pop(), m[2]); else if (!m[4]) open.push(m[2]);
    const id = (m[3].match(/ id="([^"]*)"/) || [])[1]; if (id) { assert(!ids.has(id), `two things are called ${id}`); ids.add(id); } assert(!/NaN|undefined|Infinity/.test(m[3]), m[0]);
  }
  assert(!svg.slice(at).includes('<'), svg.slice(at)); assert.deepEqual(open, []); assert(!/&(?!(amp|lt|gt|quot|#\d+);)/.test(svg), 'a loose &');
  for (const m of svg.matchAll(/(?:href="|url\()#([\w-]+)/g)) assert(ids.has(m[1]), `nothing is called ${m[1]}`);
}

const MAIL = (more = '') => `title: Answer the mail
system desk "Claude Code"
agent sorter "Mail sorter" runtime: desk goal: "a label" limits: "never answers; never deletes a mail"
agent writer "Reply writer" runtime: desk model: Gemini 3 Pro limits: "never sends"
role clerk "Clerk"
trigger mail "New mail"
step sort "Sort it" by: sorter ct: 1m
step draft "Draft a reply" by: writer ct: 2m
step send "Read and send" by: clerk ct: 2m wait: 1h
end sent "Answered" status: done
mail starts sort
sort -> draft "sorted mail"
draft -> send "draft" review: human
send back draft "wrong answer" p: 15%?
send -> sent${more}`;
const chain = (n, more = '') => `role me "Me"\ntrigger t "Order"\n${Array.from({ length: n }, (_, i) => `step s${i} "Step number ${i}" by: me ct: 5m`).join('\n')}\nend e "Done"\nt starts s0\n${Array.from({ length: n - 1 }, (_, i) => `s${i} -> s${i + 1} "paper ${i}"`).join('\n')}\ns${n - 1} -> e${more}`;
// runs tests given as { what has to be true: f }, and says which of them fail
const go = tests => { let bad = 0; for (const [n, f] of Object.entries(tests)) { try { f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n     ' + e.message.split('\n').slice(0, 12).join('\n     ')); } } process.exitCode = bad ? 1 : 0; return tests; };
module.exports = { root, example, map, of, draw, change, real, words, all, groups, node, stretch, attr, stored, shapes, has, before, placed, spread, sound, MAIL, chain, go };
