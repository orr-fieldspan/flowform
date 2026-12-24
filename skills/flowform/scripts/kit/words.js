// Small words around the units and times of a map: "an enquiry", "1 wedding", "40 enquiries", "53.5h" of work.
const { tool } = require('./where.js'), { many, labour } = tool('time.js'), { list } = tool('words.js');
const an = u => (/^(hour|honest)/i.test(u) || (/^[aeiou]/i.test(u) && !/^(uni([^nm]|$)|use|usu|eu|one\b)/i.test(u)) ? 'an ' : 'a ') + u;
const count = (n, u) => `${n} ${n === 1 ? u : many(u)}`;
const all = l => list(l, 'and');
module.exports = { an, many, count, all, labour };
