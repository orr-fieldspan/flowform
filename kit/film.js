/* The film on the front page: what a receptionist says on a call, line by line, and how it becomes a map. One SVG that moves by
   itself and loads nothing. Its last picture is also what stands there when nothing may move: on paper, for a reader who asked for
   less motion, and in a program that draws an SVG without running it. pack.js writes it to docs/img/call-to-map.svg. */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const ff = require('../tools/flowform.js'), { load, face } = require('../tools/files.js'), { text, wrap, measure } = require('../tools/type.js'), { average, time } = require('../plugins/flowform/skills/flowform/scripts/kit/numbers.js');

// Who says it, the words as they stand in the call, what they become, and what else appears with it. The way out of a question shows
// as soon as it is spoken of, and the share on it when somebody has counted.
const NAME = 'dental-cancellations', BOSS = 'The practice manager, on the call', DESK = 'The receptionist', SAID = [
  [BOSS, 'Most of them get filled.'],
  [DESK, 'Phone mostly. Or the answering machine', 'cancel'],
  [DESK, 'It\'s a pad beside the phone, with people who want to come in sooner.', 'pad'],
  [DESK, 'And I ring them. One after another until somebody says yes.', 'ring', 'taken', 'cancel|event|ring', 'ring|reads|pad', 'ring|hand|taken'],
  [DESK, 'Some of it. Mostly I just know.', 'memory', 'ring|reads|memory'],
  [DESK, 'Then I change it in the booking system, and I cross out their note on the pad.', 'rebook', 'booking', 'taken|hand|rebook', 'rebook|writes|booking', 'rebook|writes|pad'],
  [DESK, 'Thirty-five cancelled. I filled thirteen.', 'filled', 'rebook|hand|filled', 'share taken|hand|rebook'],
  [DESK, 'Twenty-two stayed empty.', 'empty', 'taken|hand|empty'],
], CALL = ['A client call, line by line', '21 minutes with a dental practice about cancelled appointments'], DONE = ['“Most of them get filled.” It was 13 of 35.', 'Your AI agent draws the map from the call, and writes what comes next.'];

const W = 1120, H = 640, HEAD = 122, FEET = 118, EDGE = 40, BLUE = '#4f46e5', GREY = '#4a5062';
const n = v => +v.toFixed(2);

// the words have to be in the call and the things on the map, so that the film cannot show what the example does not hold
function checked(name, said, m = load(path.join(root, 'examples', name, 'today.flow'))) {
  const call = fs.readFileSync(path.join(root, 'examples', name, 'call.md'), 'utf8');
  for (const [words, on] of said) { if (!call.includes(words)) throw new Error(`Not in the call of ${name}: ${words}`); if (on && !m.g.nodes.some(x => x.id === on)) throw new Error(`Not on the map of ${name}: ${on}`); }
  return m;
}

function film() {
  const dir = path.join(root, 'examples', NAME), today = checked(NAME, SAID.map(([, words, on]) => [words, on])), next = load(path.join(dir, 'proposed.flow')), at = {};
  const drawn = ff.render(today.g, { bare: true, theme: 'light', uid: 'film', report: at }), style = drawn.match(/<style>([\s\S]*?)<\/style>/)[1], look = drawn.match(/class="ff ([\w-]+)"/)[1];
  let scene = drawn.replace(/^[\s\S]*?<\/style>/, '').replace(/<\/svg>\s*$/, '');

  // when each line is spoken: long enough to read it and to look at what it became
  const long = SAID.map(([, words], i) => (i ? 1.5 : 2.6) + .17 * words.split(' ').length), start = long.map((_, i) => .2 + long.slice(0, i).reduce((a, b) => a + b, 0)), last = start.at(-1) + long.at(-1), T = n(last + 10.5);
  // everything on the map has its moment, and nothing else has one
  const told = SAID.flatMap(x => x.slice(2)), there = [...new Set([...scene.matchAll(/class="ff-(?:node" data-id|link" data-key)="([^"]+)"/g)].map(x => x[1]))], late = there.filter(x => !told.includes(x)), gone = told.filter(x => !there.includes(x.replace('share ', '')));
  if (late.length || gone.length) throw new Error(`kit/film.js has to say when these appear: ${late.join(', ') || 'nothing more'}. These are not on the map: ${gone.join(', ') || 'none'}`);

  const moves = [], still = [], rule = (sel, name, steps, ease = 'linear') => moves.push(`@keyframes ${name}{${steps.map(([t, css]) => `${[].concat(t).map(x => `${n(100 * x / T)}%`).join()}{${css}}`).join('')}}${sel}{animation:${name} ${T}s ${ease} infinite}`);
  const seen = (sel, name, from, to, rise = '') => rule(sel, name, [[[0, from], `opacity:0${rise && `;translate:0 ${rise}`}`], [[from + .45, to - .3], `opacity:1${rise && ';translate:0 0'}`], [[to, T].filter((t, i, a) => a.indexOf(t) === i), `opacity:0${rise && ';translate:0 0'}`]]);

  // the shadow under three roads is drawn in one go: each part of it gets the name of its own road
  const way = key => (scene.match(new RegExp(`data-key="${key.replace(/\|/g, '\\|')}"><path d="([^"]+)" fill="none" stroke="none"/><g transform="scale\\(1,0.78\\)" fill="none" stroke-linecap="round"><g transform="translate\\(0,5.1\\)"><path d="([^"]+)"`)) || [])[2];
  const spoken = i => SAID[i].slice(2), when = key => SAID.findIndex((_, i) => spoken(i).includes(key));
  SAID.forEach(([who, words, on, ...more], i) => {
    const t = start[i] + .35, one = [], road = [];
    for (const x of [on, ...more].filter(Boolean)) {
      if (x.startsWith('share ')) one.push(`.film .ff-words[data-key="${x.slice(6)}"]`);
      else if (!x.includes('|')) one.push(`.film .ff-node[data-id="${x}"]`, `.film .ff-tile[data-id="${x}"]`);
      else {
        road.push(`.film .ff-link[data-key="${x}"]`, `.film .shade${when(x)}`); if (when(`share ${x}`) < 0) one.push(`.film .ff-words[data-key="${x}"]`);
        const d = way(x); if (d) scene = scene.split(`<path d="${d}" stroke="var(--shade)"`).join(`<path class="shade${i}" d="${d}" stroke="var(--shade)"`);
      }
    }
    if (one.length) seen(one.join(), `f-t${i}`, t, T, '9px');
    if (road.length) seen([...new Set(road)].join(), `f-r${i}`, t + .15, T);
  });

  // what is said, as large as fits in one line, with who says it above
  const box = id => drawn.slice(drawn.indexOf(`class="ff-node" data-id="${id}"`)).match(/class="ff-hit" x="([\d.-]+)" y="([\d.-]+)" width="([\d.-]+)" height="([\d.-]+)"/).slice(1).map(Number);
  let says = '', rings = '';
  SAID.forEach(([who, words, on], i) => {
    const line = `“${words}”`, size = Math.min(27, Math.floor(270 * (W - 2 * EDGE - 48) / measure(line, 27, 600)) / 10), wide = n(measure(line, size, 600) + 48);
    says += `<g class="say s${i}">${text(EDGE + 2, 36, who, 15, { w: 600, c: 'var(--mute)', is: true })}<path d="M${EDGE} 104V62a14 14 0 0 1 14-14h${n(wide - 28)}a14 14 0 0 1 14 14v28a14 14 0 0 1-14 14z" fill="${who === BOSS ? GREY : BLUE}"/>${text(EDGE + 24, 76 + size * .35, line, size, { w: 600, c: '#fff', is: true })}</g>`;
    seen(`.s${i}`, `f-s${i}`, start[i], start[i] + long[i]);
    if (!on) return;
    const [x, y, w, h] = box(on);
    rings += `<rect class="ring g${i}" x="${n(x - 6)}" y="${n(y - 6)}" width="${n(w + 12)}" height="${n(h + 12)}" rx="14"/>`;
    seen(`.g${i}`, `f-g${i}`, start[i] + .5, start[i] + long[i] + .1);
  });

  // The camera: the desk, then the other half once the work gets there, and at last all of it, with room below for what comes next.
  const place = (x, y, z) => `transform:translate(${n(x)}px,${n(y)}px) scale(${z})`, top = HEAD + (H - HEAD - at.h) / 2, all = Math.min(.8, (W - 2 * EDGE + 20) / at.w, (H - HEAD - FEET - 12) / at.h);
  const left = place(8, top, 1), right = place(W - at.w - 8, top, 1), whole = place((W - at.w * all) / 2, HEAD - 14, n(all)), turn = start[when('rebook')];
  rule('.cam', 'f-cam', [[[0, turn - .2], left], [[turn + .7, last], right], [[last + 1.1, T - .02], whole], [T, left]], 'cubic-bezier(.45,0,.2,1)');
  still.push(`.cam{${whole}}`);
  // where the picture cuts through the map, it fades
  const soft = `<g class="soft"><linearGradient id="film-e"><stop stop-color="var(--floor2)"/><stop offset="1" stop-color="var(--floor2)" stop-opacity="0"/></linearGradient><path d="M0 ${HEAD}h60V${H}H0z" fill="url(#film-e)"/></g>`;
  seen('.soft', 'f-e', turn, last + .4);
  seen('.film .anim,.film .ff-light', 'f-go', last + .9, T);

  // what the agent makes next: the questions, the proposal and the page, as they stand in the example
  const asked = fs.readFileSync(path.join(dir, 'message.md'), 'utf8').match(/^\d+\. .+$/gm), goal = m => { const e = average(m).ends.find(x => x.status === 'done').usual; return time({ ...e, total: [e.total, e.total] }); }, wide = (W - 2 * EDGE - 32) / 3;
  const cards = [
    [`${asked.length} questions to send`, ...wrap(`“${asked[1].replace(/^\d+\. /, '')}”`, 14.5, wide - 36, 500, 2)],
    ['A proposal with its numbers', 'One text to everyone who fits.', `A chair is filled in ${goal(next)}, not ${goal(today)}`],
    ['One page to show the client', 'Today, the proposal and what changes:', 'in a browser, on a phone or as a PDF'],
  ].map(([title, ...lines], i) => { const x = EDGE + i * (wide + 16), y = H - FEET + 4; return `<g><rect x="${n(x)}" y="${y}" width="${n(wide)}" height="92" rx="14" fill="var(--card)" stroke="var(--edge)"/>${text(x + 18, y + 29, title, 17, { w: 700, is: true })}${lines.map((l, k) => text(x + 18, y + 52 + k * 20, l, 14.5, { c: 'var(--mute)' })).join('')}</g>`; }).join('');
  seen('.next', 'f-n', last + .7, T);
  // what this is, for as long as nothing has been drawn yet
  const first = `<g class="call">${text(W / 2, 330, CALL[0], 40, { w: 750, a: 'middle', is: true })}${text(W / 2, 366, CALL[1], 19, { c: 'var(--mute)', a: 'middle', is: true })}</g>`;
  seen('.call', 'f-c', 0, start[1]);
  still.push('.film .say,.film .ring,.film .call,.film .soft{opacity:0}.film .ring{fill:none;stroke:#4f46e5;stroke-width:3}');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="ff ${look} film" role="img" aria-label="A client call turns into a map"><style>${face()}${style}${still.join('')}@media screen and (prefers-reduced-motion:no-preference){${moves.join('')}}</style><clipPath id="film-in"><rect width="${W}" height="${H}" rx="22"/></clipPath><g clip-path="url(#film-in)"><rect width="${W}" height="${H}" fill="var(--floor2)"/><g class="cam">${scene}${rings}</g>${soft}${first}${says}<g class="next">${text(EDGE, 64, DONE[0], 32, { w: 750, is: true })}${text(EDGE, 94, DONE[1], 18, { c: 'var(--mute)', is: true })}${cards}</g>${text(W - EDGE, 36, 'Invented example', 13, { c: 'var(--mute)', a: 'end', is: true })}</g></svg>\n`;
}
module.exports = { film, checked };
if (require.main === module) fs.writeFileSync(process.argv[2] || path.join(root, 'docs/img/call-to-map.svg'), film());
