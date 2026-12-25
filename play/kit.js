// Small helpers that every part of the page uses.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icon = (n, more = '') => `<svg class="i ${more}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), has = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : null);
// a line of words, in which a number and its unit stay together: "5 days 13 h" does not break before the h
const tied = s => esc(s).replace(/(\d) (?=(?:h|min|sec|hours?|days?|weeks?|months?|in \d+)\b)/g, '$1\u00a0').replace(/\b(days?|h|min) (?=\d+\u00a0(?:h|min|sec)\b)/g, '$1\u00a0').replace(/→ (about )?/g, m => m.replace(/ /g, '\u00a0'));
// a name keeps its own direction, in markup and in plain text
const bdi = s => `<bdi>${esc(s)}</bdi>`, { iso } = FF('story');
// map and panel side by side, from tablet size on and on a phone held sideways
const SIDE = matchMedia('(min-width:900px),(min-width:600px) and (max-height:520px)'), wide = () => SIDE.matches;
// a phone held sideways, where a card on the map would hide the map
const LOW = matchMedia('(min-width:600px) and (max-height:520px)');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const MARK = { added: ['+', 'New'], removed: ['−', 'Gone'], changed: [icon('pen'), 'Changed'] };
const mark = m => `<span class="mk ${m}" aria-label="${MARK[m][1]}">${MARK[m][0]}</span>`;
// what makes a change less safe, such as a sign-off that is gone
const risks = (list, most = 9) => (list.length ? `<ul class="risks">${list.slice(0, most).map(t => `<li><span class="mk bad" aria-label="Risk">!</span><span dir="auto">${esc(cap(t))}</span></li>`).join('')}${list.length > most ? `<li><span></span><span>and ${list.length - most} more</span></li>` : ''}</ul>` : '');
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
