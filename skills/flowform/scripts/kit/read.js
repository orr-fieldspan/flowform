// A map with its line numbers and the words behind each line. In a .flow file the comment at the end of a line
// is where the author keeps the evidence, and any question to the client:
//   step visit "Visit the garden" by: owner ct: 90m   # "an hour and a half on site"  ask: is that with the drive?
const fs = require('fs'), path = require('path');
const { tool } = require('./where.js');
const { load } = tool('files.js'), { KINDS, VERBS, parse } = tool('parse.js');

const uncomment = raw => raw.replace(/^\s*#.*$/, '').replace(/^((?:[^"]|"[^"]*")*?)\s#(\s.*)?$/, '$1').trim();
const verbs = Object.keys(VERBS).join('|');
const quotes = s => [...String(s || '').matchAll(/["“]([^"”]+)["”]/g)].map(m => m[1].trim().replace(/[.,;]$/, ''));

function lines(text) {
  const at = {}, all = [], asks = [];
  text.split('\n').forEach((raw, i) => {
    const code = uncomment(raw), rest = (code ? raw.trim().slice(code.length) : raw).replace(/^\s*#\s?/, '').trim(), q = rest.match(/(^|\s)ask:\s*(.+)$/i);
    if (!code) { if (q) asks.push({ text: q[2].trim() }); return; }
    const row = { no: i + 1, raw, code, said: q ? rest.slice(0, q.index).trim() : rest };
    let m;
    if ((m = code.match(/^(\w+)\s+(\w+)\s+"/)) && (KINDS.includes(m[1]) || m[1] === 'zone')) row.key = m[2];
    else if ((m = code.match(new RegExp(`^(\\w+)\\s+(${verbs})\\s+(\\w+)`)))) row.key = `${m[1]}|${VERBS[m[2]]}|${m[3]}`;
    else if ((m = code.match(/^(\w+):/))) row.key = m[1] + ':';
    if (row.key) at[row.key] ??= row;
    if (q) asks.push({ text: q[2].trim(), key: row.key });
    all.push(row);
  });
  return { at, all, asks };
}

function read(file) {
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) throw new Error(`There is no map at ${path.resolve(file)}`);
  const text = fs.readFileSync(file, 'utf8');
  let m;
  try { m = load(file); } catch (e) { throw new Error(explain(e, text)); }
  return { ...m, text, ...lines(text), byId: Object.fromEntries(m.g.nodes.map(n => [n.id, n])) };
}

// The parser stops at the first line it cannot read. Say which line, and what is usually wrong with it.
function explain(e, text) {
  const msg = e.message.replace(/^flowform: /, ''), all = text.split('\n');
  const no = all.findIndex(l => l.trim() && msg.includes(l.trim())) + 1, line = no ? all[no - 1].trim() : '';
  let hint = '';
  if (/^\w+:\s/.test(line)) hint = 'The first lines may only be title, state, volume, unit, source and baseline.';
  else if (/^\w+-\w+|\s\w+-\w+\s/.test(line.replace(/"[^"]*"/g, '')) && /cannot read line/.test(msg)) hint = 'An id is letters, digits and _ only, with no hyphen.';
  else if (/:\s*"[^"]*"\s+[^\s:]+(\s+[^\s:]+)*(\s+\w+:|$)/.test(line) || (line.match(/"/g) || []).length % 2) hint = 'Quotes go around the whole text: role: "says got it, the same day". Leave out quotes inside it.';
  else if (/^\w+\s+\w+\s+[^"\s]/.test(line) && !/->/.test(line)) hint = 'Write a node as: kind id "Name" key: value. Names go in double quotes.';
  else if (/->/.test(line)) hint = 'Write a link as: from -> to "words" key: value. One arrow per line.';
  else if (/by: nobody/.test(msg)) hint = 'A thing nobody does is not a step. Lead the way to an end with status: dropped.';
  else if (/names unknown actor/.test(msg)) hint = 'Declare it first with a line such as: role office "Office manager"';
  return `${no ? `line ${no}: ` : ''}${msg}${hint ? `\n  ${hint}` : ''}`;
}

const isLink = k => k.includes('|');
module.exports = { read, lines, uncomment, parse, quotes, isLink };
