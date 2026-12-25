// Small words around the units and times of a map: "an enquiry", "1 wedding", "40 enquiries", "53.5h" of work.
const { tool } = require('./where.js'), { many, labour } = tool('time.js'), { listed, tell, spoken, speaking, tongue } = tool('tongue.js');
const an = u => (/^(hour|honest)/i.test(u) || (/^[aeiou]/i.test(u) && !/^(uni([^nm]|$)|use|usu|eu|one\b)/i.test(u)) ? 'an ' : 'a ') + u;
// what one run handles, and many of them: the words of the map, or a word of ours in its language
const kinds = (g, own = 'run') => (g.unit ? [g.unit, many(g.unit)] : tongue(speaking()).run || [own, `${own}s`]);
const count = (n, u) => `${n} ${n === 1 ? u : many(u)}`, amount = (n, g, own) => `${spoken(String(n))} ${kinds(g, own)[n === 1 ? 0 : 1]}`;
const all = listed, about = t => tell('about {}', t);
// times and shares the way one says them: "about 5 days", "10 to 20 minutes", "maybe 5 minutes" for a guess, "until Friday"
const UNIT = { s: 'second', m: 'minute', h: 'hour', d: 'day', w: 'week', mo: 'month', y: 'year' }, DAY = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };
const units = t => t.replace(/(\d+(?:\.\d+)?)\s*(mo|[smhdwy])\b/g, (m, n, u) => `${n} ${UNIT[u]}${n === '1' ? '' : 's'}`);
function spell(v, word = 'about') {
  let t = String(v).trim(); const guess = /\?$/.test(t), roughly = /^~/.test(t); t = t.replace(/\?$/, '').replace(/^~\s*/, '').trim();
  // another language has the times as they stand on the picture: "5 días"
  if (speaking() !== 'en') { const own = /^unknown$/i.test(t) ? tell('nobody knows how long') : spoken(t); return guess ? tell('maybe {}', own) : roughly && word ? about(own) : own; }
  if (/^unknown$/i.test(t)) return 'nobody knows how long';
  if (/^until\s+mon\w*,\s*tue\w*,\s*wed\w*,\s*thu\w*,\s*fri\w*$/i.test(t)) t = 'until the next working day';
  else if (/^until\b/i.test(t)) t = t.replace(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*/gi, (m, d) => DAY[d.toLowerCase()]).replace(/, (?=\w+$)/, ' or ');
  else t = t.replace(/^0?\.5\s*d$/, 'half a day').replace(/^0?\.5\s*h$/, 'half an hour').replace(/^(\d+(?:\.\d+)?)\s*(mo|[smhdwy])?\s*\.\.\s*(\d+(?:\.\d+)?\s*(mo|[smhdwy]))$/, (m, a, u, b, w) => (!u || u === w ? `${a} to ${b}` : `${a}${u} to ${b}`));
  return (guess ? 'maybe ' : roughly ? `${word} ` : '') + units(t).replace(/^1 (hour|day|week|month|year)$/, (m, u) => `${u === 'hour' ? 'an' : 'a'} ${u}`);
}
// a share the way one says it: "9 of 60", "maybe 20%", "about 1 of 8"
const part = v => { const t = String(v).trim(), [, a, b] = t.match(/^~?\s*(\d+)\s*\/\s*(\d+)\s*\??$/) || [], x = a ? tell('{} of {}', a, b) : spoken(t.replace(/^~\s*|\s*\?$/g, '')); return /\?$/.test(t) ? tell('maybe {}', x) : /^~/.test(t) ? about(x) : x; };
// a sentence that ends in somebody's own words may have its mark already
const stop = t => (/[.?!…]$/.test(t) ? t : t + '.');
module.exports = { an, many, count, amount, kinds, all, about, labour, spell, part, stop };
