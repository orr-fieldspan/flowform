// Small helpers that every part of the page uses.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icon = (n, more = '') => `<svg class="i ${more}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), uncap = s => (/^\p{Lu}(?!\p{Lu})/u.test(s) && document.documentElement.lang !== 'de' ? s[0].toLowerCase() + s.slice(1) : s), has = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : null);
// The page speaks the language that its map is written in (`language: he`). tr`Follow one ${name}` is a sentence of the page with finished values in it
// and spoken() a word of the tools; tools/tongue-xx.js has the words for both, and without them they stay English.
const Tongue = FF('tongue'); let voice = null;
// Right to left: `ahead` is 1 where the next one is on the right and -1 where it is on the left.
const within = f => Tongue.speak(voice, f, true), tr = (s, ...v) => within(() => Tongue.tr(s, ...v)), spoken = t => within(() => Tongue.spoken(t));
const est = () => within(Tongue.estimate), listed = l => within(() => Tongue.listed(l)), count = n => spoken(Math.round(n).toLocaleString('en')), leftward = () => within(Tongue.leftward), ahead = () => (leftward() ? -1 : 1), runs = () => within(Tongue.runs);
// a part of the tools whose functions answer in the language of the page
const tongued = part => Object.fromEntries(Object.entries(part).map(([k, f]) => [k, typeof f === 'function' ? (...a) => within(() => f(...a)) : f]));
// a table of English words that is asked for its words in that language
const lazy = table => new Proxy(table, { get: (t, k) => (typeof t[k] === 'string' ? tr(t[k]) : t[k]) });
// what stands in the page from the start is put into that language once the map is known: [where, which attribute, its English]
const STANDING = [];
function settle(g) {
  if (!STANDING.length) for (const e of $$('#app *:not(.agents), #menu, #palette')) { for (const k of ['aria-label', 'title', 'placeholder']) if (e.hasAttribute(k)) STANDING.push([e, k, e.getAttribute(k)]); for (const t of e.childNodes) if (t.nodeType === 3 && /\w/.test(t.nodeValue)) STANDING.push([t, '', t.nodeValue]); }
  const was = (Tongue.tongue(voice && voice.language) || {}).code || 'en', now = Tongue.tongue(g.language) || { code: 'en' }; voice = g; if (now.code === was) return false;
  const put = en => en.replace(/\S(?:[\s\S]*\S)?/, m => tr(m)); for (const [e, k, en] of STANDING) k ? e.setAttribute(k, put(en)) : (e.nodeValue = put(en)); document.documentElement.lang = now.code; document.documentElement.dir = now.rtl ? 'rtl' : 'ltr'; return true;
}
// a line of words, in which a number and its unit stay together: "5 days 13 h" does not break before the h
const tied = s => esc(s).replace(/(\d) (?=(?:h|min|sec|hours?|days?|weeks?|months?|in \d+)\b)/g, '$1\u00a0').replace(/\b(days?|h|min) (?=\d+\u00a0(?:h|min|sec)\b)/g, '$1\u00a0').replace(/[→←] (about )?/g, m => m.replace(/ /g, '\u00a0'));
// a name keeps its own direction, in markup and in plain text
const bdi = s => `<bdi>${esc(s)}</bdi>`, iso = s => within(() => FF('story').iso(s));
// map and panel side by side, from tablet size on and on a phone held sideways
const SIDE = matchMedia('(min-width:900px),(min-width:600px) and (max-height:520px)'), wide = () => SIDE.matches;
// a phone held sideways, where a card on the map would hide the map
const LOW = matchMedia('(min-width:600px) and (max-height:520px)');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SIGNS = { added: '+', removed: '−', changed: icon('pen') }, marked = m => ({ added: tr`New`, removed: tr`Gone`, changed: tr`Changed` })[m];
const mark = m => `<span class="mk ${m}" aria-label="${marked(m)}">${SIGNS[m]}</span>`;
// what makes a change less safe, such as a sign-off that is gone
// Two times side by side: the class and the width that style.css needs to show long ones as large as fits
const long = (l, most) => (l.join('').length > most ? ` long" style="--w:${(FF('type').measure(l.join(''), 10, 700) / 10).toFixed(1)}` : '');
const risks = (list, most = 9) => (list.length ? `<ul class="risks">${list.slice(0, most).map(t => `<li><span class="mk bad" aria-label="${tr`Risk`}">!</span><span>${esc(cap(t))}</span></li>`).join('')}${list.length > most ? `<li><span></span><span>${tr`and ${list.length - most} more`}</span></li>` : ''}</ul>` : '');
// how far a card is: a dash for each of its n parts, and one bar where so many dashes have no room
const dashes = (n, i) => `<ol aria-hidden="true">${n > 24 ? `<li class="on" style="flex:${i + 1}"></li><li style="flex:${n - i - 1}"></li>` : Array.from({ length: n }, (_, k) => `<li${k <= i ? ' class="on"' : ''}></li>`).join('')}</ol>`;
// lets the browser draw what has changed before more work begins
const breath = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok)));
// one of a fixed set of buttons was pressed: data-<name>="value" -> what[value]
const pressed = (e, name) => { const b = e.target.closest(`[data-${name}]`); return b && !b.disabled ? b.dataset[name] : null; };
// the colour of a participant, as on the map
const TONE = { person: 'person', role: 'person', agent: 'agent', supervisor: 'agent', model: 'model', store: 'store', external: 'outside', gate: 'system', end: 'added' }, tone = kind => `var(--p-${TONE[kind] || 'system'})`;
// the words on a card fade out at the bottom while there is more to scroll to
const fade = e => { if (e) e.classList.toggle('cut', e.scrollHeight - e.clientHeight - e.scrollTop > 8); };
addEventListener('scroll', e => { if (e.target.matches && e.target.matches('.said')) fade(e.target); }, true); addEventListener('resize', () => $$('.said').forEach(fade));
