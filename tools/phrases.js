#!/usr/bin/env node
// usage: node tools/phrases.js        how many sentences the live page says, and how many of them have no words yet in each language
//        node tools/phrases.js de     those without words in German, ready to be filled in
// A sentence stands where the page says it: tr`Follow one ${name}`. Its words stand as 'Follow one {}' in the `live` part of tools/tongue-de.js.
const fs = require('fs'), path = require('path'), { LANGUAGES, wording } = require('./tongue.js'), { WHAT } = require('./text.js');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

// The text of a template with {} for every value in it, and where it ends. A value can hold strings, patterns and templates of its own.
function template(s, i) {
  let text = ''; while (s[i] !== '`') { if (i >= s.length) throw new Error(`flowform: a template without an end: ${text.slice(0, 80)}`); if (s[i] === '\\') { text += s[i + 1]; i += 2; } else if (s.startsWith('${', i)) { text += '{}'; i = value(s, i + 2); } else text += s[i++]; }
  return [text, i + 1];
}
function value(s, i) {
  for (let deep = 1; deep; i++) {
    const c = s[i]; if (c === undefined) throw new Error('flowform: a value without an end'); if (c === '{') deep++; else if (c === '}') deep--; else if (c === '`') i = template(s, i + 1)[1] - 1;
    else if (c === "'" || c === '"' || (c === '/' && /[(,=:&|?!{;[]\s*$/.test(s.slice(i - 3, i)))) { let set = false; for (i++; s[i] !== c || set; i++) { if (s[i] === '\\') i++; else if (c === '/') set = s[i] === '[' || (set && s[i] !== ']'); } }
  }
  return i;
}
// every sentence of the page, with the files that say it
function sentences() {
  const all = new Map(), add = (text, file) => { if (/\p{L}/u.test(text.replace(/\{\}/g, ''))) all.set(text, (all.get(text) || new Set()).add(file)); };
  for (const f of [...fs.readdirSync(path.join(__dirname, '../play')).filter(f => f.endsWith('.js')).map(f => `../play/${f}`), 'story.js', 'text.js', 'bundle.js']) {
    const s = read(f); for (const m of s.matchAll(/(?<![\w.$])tr`/g)) add(template(s, m.index + 3)[0], f);
    for (const [, table] of s.matchAll(/(?<![\w.$])lazy\(\{([^}]*)\}\)/g)) for (const [, t] of table.matchAll(/: '((?:[^'\\]|\\.)*)'/g)) add(t.replace(/\\(.)/g, '$1'), f);
  }
  // what stands in the page itself, without what is there for agents
  const page = read('../play/index.html').replace(/^[\s\S]*<div id="app">/, '').replace(/<p class="sr agents">.*?<\/p>|<!--.*?-->|<svg[\s\S]*?<\/svg>/g, ''); for (const [, a, b] of page.matchAll(/(?:aria-label|title|placeholder)="([^"]+)"|>([^<>]+)</g)) add((a || b).trim(), '../play/index.html');
  for (const t of Object.values(WHAT)) for (const v of Object.values(t)) add(v, 'text.js'); return all;
}
module.exports = { sentences };

if (require.main === module) {
  const all = [...sentences()], code = process.argv[2], lacks = L => all.filter(([t]) => !wording(t, L)), one = LANGUAGES.find(L => L.code === code);
  if (code && !one) { console.error(`flowform: there is no tools/tongue-${code}.js yet. There are ${LANGUAGES.map(L => L.code).join(', ')}`); process.exitCode = 1; }
  else if (one) for (const [t, files] of lacks(one)) console.log(`    ${JSON.stringify(t)}: "",   // ${[...files].map(f => f.replace('../', '')).join(', ')}`);
  else { console.log(`${all.length} sentences`); for (const L of LANGUAGES) console.log(`${L.code}   ${lacks(L).length} without words`); }
}
