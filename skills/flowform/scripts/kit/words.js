// Small words around the units and times of a map: "an enquiry", "1 wedding", "40 enquiries", "53.5h" of work.
const { tool } = require('./where.js'), { many, labour } = tool('time.js'), { list } = tool('words.js');
const an = u => (/^(hour|honest)/i.test(u) || (/^[aeiou]/i.test(u) && !/^(uni([^nm]|$)|use|usu|eu|one\b)/i.test(u)) ? 'an ' : 'a ') + u;
const count = (n, u) => `${n} ${n === 1 ? u : many(u)}`;
const all = l => list(l, 'and');
// times and shares the way one says them: "about 5 days", "10 to 20 minutes", "maybe 5 minutes" for a guess, "until Friday"
const UNIT = { s: 'second', m: 'minute', h: 'hour', d: 'day', w: 'week', mo: 'month', y: 'year' }, DAY = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };
const units = t => t.replace(/(\d+(?:\.\d+)?)\s*(mo|[smhdwy])\b/g, (m, n, u) => `${n} ${UNIT[u]}${n === '1' ? '' : 's'}`);
function spell(v, about = 'about') {
  let t = String(v).trim(); const guess = /\?$/.test(t), roughly = /^~/.test(t); t = t.replace(/\?$/, '').replace(/^~\s*/, '').trim();
  if (/^unknown$/i.test(t)) return 'nobody knows how long';
  if (/^until\b/i.test(t)) t = t.replace(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*/gi, (m, d) => DAY[d.toLowerCase()]).replace(/, (?=\w+$)/, ' or ');
  else t = t.replace(/^0?\.5\s*d$/, 'half a day').replace(/^0?\.5\s*h$/, 'half an hour').replace(/^(\d+(?:\.\d+)?)\s*(mo|[smhdwy])?\s*\.\.\s*(\d+(?:\.\d+)?\s*(mo|[smhdwy]))$/, (m, a, u, b, w) => (!u || u === w ? `${a} to ${b}` : `${a}${u} to ${b}`));
  return (guess ? 'maybe ' : roughly ? `${about} ` : '') + units(t);
}
module.exports = { an, many, count, all, labour, spell };
