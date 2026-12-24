// Small words around the units and times of a map: "an enquiry", "40 enquiries", "53h 30m" of work.
const an = u => (/^(hour|honest)/i.test(u) || (/^[aeiou]/i.test(u) && !/^(uni([^nm]|$)|use|usu|eu|one\b)/i.test(u)) ? 'an ' : 'a ') + u;
const many = u => (/[^aeiou]y$/i.test(u) ? u.slice(0, -1) + 'ies' : /(s|x|z|ch|sh)$/i.test(u) ? u + 'es' : u + 's');
const all = list => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);
// Work is counted in hours, however much it is: 2d 6h of work would leave the reader to guess how long a working day is.
const labour = m => { const t = Math.round(m); return m < 1 && m > 0 ? `${Math.round(m * 60)}s` : t < 60 ? `${t}m` : t < 600 ? `${Math.floor(t / 60)}h${t % 60 ? ` ${t % 60}m` : ''}` : `${+(t / 60).toFixed(1)}h`; };
module.exports = { an, many, all, labour };
