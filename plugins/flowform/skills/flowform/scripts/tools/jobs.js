// An agent is one job. A box called "Claude Code" that does six steps is six jobs: split() gives each of them an agent line of its
// own, named after its step, and keeps the product as what runs them, or as the model they think with. Runs in Node and in a browser.
const { parse, fits, AGENTS } = require('./parse.js'), T = require('./text.js'), { product } = require('./words.js');

// ---- a name for whoever does a step: "Check the script for names" is done by a script checker ----
// Only verbs from this list are turned into a name, because "Menu texts" is no work for a menuer. Any other step gives its own name.
const VERBS = new Set(('add approve archive arrange assign audit book build calculate call capture catalog categorize chase check classify clean collect compare compose confirm convert copy count create cut deliver design detect draft edit enrich enter estimate evaluate explain extract '
  + 'fetch file fill filter find fix flag format forward gather generate grade group guide handle import index inspect interpret interview investigate label link list load log mail make manage map mark match measure merge mix moderate monitor move narrate negotiate notify organize '
  + 'pack parse pay pick plan post predict prepare price print prioritize process proofread publish pull rank rate read recheck reconcile record redact register remind remove rename repair rephrase replace report request rescore research review revise rewrite route '
  + 'save scan schedule score scrape search segment select send separate shorten show sign simplify solve sort speak split spot store submit suggest summarize summarise supervise sync tag take teach test tidy trace track transcribe transfer translate triage trim tune type '
  + 'update upload validate verify watch weigh write').split(' '));
const WORKER = { audit: 'auditor', book: 'booker', catalog: 'cataloguer', edit: 'editor', supervise: 'supervisor', transfer: 'transferrer', type: 'typist', update: 'updater', guide: 'guide' };
// two words that mean one thing, and what is answered rather than done to somebody
const PHRASES = [[/^(?:look up|look for|track down|dig up)\s+/i, 'finder'], [/^(?:look over|go over|look through|go through|look at)\s+/i, 'reviewer'], [/^(?:write down|write up|write out|note down|jot down)\s+/i, 'writer'], [/^work out\s+/i, 'calculator'], [/^(?:type in|type up|key in)\s+/i, 'typist'], [/^double-?check\s+/i, 'checker']];
const WHOLE = [[/^answer\b/i, 'Answer writer'], [/^(?:reply|respond)\b/i, 'Reply writer']];
const SMALL = /^(?:the|a|an|each|every|all|any|this|that|these|those|our|your|my|their|his|her|its|new|incoming)$/i;
const STOP = /^(?:for|to|in|on|at|from|with|into|by|of|and|or|what|that|which|when|if|against|before|after|as|per|about|over|under|than|then|until|while|who|where|how|out|up|down|off|back|again|once|twice|together|through|across|between|via|so|it|them|\d.*)$/i;
const SAME = /(?:ss|us|is|news|series|sales|goods|species|gas)$/i, cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const single = w => (SAME.test(w) ? w : w.replace(/ies$/i, 'y').replace(/(ss|x|zz|ch|sh)es$/i, '$1').replace(/([^s])s$/i, '$1'));
function worker(verb) {
  if (WORKER[verb]) return WORKER[verb]; if (/(?:[^d]ate|ct)$/.test(verb)) return verb.replace(/e$/, '') + 'or';
  if (/e$/.test(verb)) return verb + 'r'; if (/[^aeiou]y$/.test(verb)) return verb.replace(/y$/, 'ier');
  return (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(verb) ? verb + verb.slice(-1) : verb) + 'er';
}
function jobName(step) {
  const s = String(step).replace(/\s+/g, ' ').trim(), whole = WHOLE.find(([re]) => re.test(s)); if (whole) return whole[1];
  const phrase = PHRASES.find(([re]) => re.test(s)), first = s.split(' ')[0].toLowerCase().replace(/-/g, ''); if (!phrase && !VERBS.has(first)) return s;
  const words = (phrase ? s.replace(phrase[0], '') : s.split(' ').slice(1).join(' ')).split(' ').map(w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean); while (words.length && SMALL.test(words[0])) words.shift();
  const end = words.findIndex(w => STOP.test(w)), thing = words.slice(0, end < 0 ? words.length : end).slice(-2);
  // "Take the voices out" takes nothing with it, it removes them
  const does = phrase ? phrase[1] : first === 'take' ? (words.includes('out') || words.includes('off') ? 'remover' : 'taker') : worker(first);
  if (!thing.length) return words.length || first === 'take' ? s : cap(does);
  return cap([...thing.slice(0, -1), single(thing[thing.length - 1]), does].join(' '));
}

// ---- one line for each job ----
// The products that do steps under their own name, with nothing drawn at them that somebody would have to share out by hand.
function lumps(g) {
  return g.nodes.filter(n => AGENTS.includes(n.kind) && product(n.name)).map(n => ({ n, is: product(n.name), steps: g.nodes.filter(s => s.kind === 'step' && s.a.by === n.id) }))
    .filter(({ n, steps }) => steps.length && !g.links.some(l => [l.from, l.to, l.a.via].includes(n.id)));
}
// Returns { text, made: [{ product, as: 'runtime' | 'model' | null, jobs: [{ id, name, steps }] }] }, or null when every agent is a job already.
function split(text) {
  const g = parse(text, []), all = lumps(g); if (!all.length) return null;
  const L = text.split('\n'), used = new Set([...g.nodes, ...g.zones].map(n => n.id)), names = new Set(g.nodes.map(n => n.name.toLowerCase())), put = {}, made = [];
  for (const { n, is, steps } of all) {
    const raw = L[n.line - 1], program = is.program || is.automation, kind = program ? 'system' : is.model ? 'model' : null, as = program ? 'runtime' : is.model ? 'model' : null, jobs = [];
    if (!kind) used.delete(n.id);
    for (const s of steps) {
      let name = jobName(s.name), job = jobs.find(j => j.name === name); if (!job && names.has(name.toLowerCase())) { name = s.name; job = jobs.find(j => j.name === name); }
      if (!job) { const id = T.freshId(used, name.split(' ').pop() === s.name.split(' ').pop() ? name : name.split(' ').pop()); used.add(id); names.add(name.toLowerCase()); jobs.push(job = { id, name, steps: [] }); }
      job.steps.push(s.id); L[s.line - 1] = T.setAttr(L[s.line - 1], 'by', job.id);
    }
    // what the line said about the agent holds for each of its jobs; what it said about the product stays with the product
    const stays = k => fits(k, { kind, a: {} }) && !['limits', 'drill'].includes(k) && !(kind === 'model' && k === 'model');
    const own = Object.keys(n.a).filter(k => !['at', 'initials', 'icon', as].includes(k) && !(kind && stays(k))), first = ['runtime', 'model', 'goal', 'instructions', 'limits'], order = [...first.filter(k => own.includes(k)), ...own.filter(k => !first.includes(k))];
    const lines = jobs.map((j, i) => { let l = `agent ${j.id} "${j.name}"`; if (as) l = T.setAttr(l, as, n.id); for (const k of order) if (k !== 'drill' || !i) l = T.setAttr(l, k, n.a[k]); return raw.match(/^\s*/)[0] + l; });
    if (kind) {
      let l = T.setName(T.setKind(raw, kind), program || is.model); for (const { key } of T.scan(raw).attrs) if (!stays(key)) l = T.setAttr(l, key, '');
      if (program && is.model && !n.a.model) l = T.setAttr(l, 'model', is.model); lines.unshift(l);
    }
    put[n.line] = lines; made.push({ product: program || is.model || n.name, as, jobs });
  }
  return { text: L.flatMap((l, i) => put[i + 1] || [l]).join('\n'), made };
}
// what was done, in one or two sentences for a person
function told(made) {
  const list = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0]), all = [];
  for (const m of made) { const met = all.find(x => x.product === m.product && x.as === m.as); if (met) met.jobs.push(...m.jobs); else all.push({ ...m, jobs: [...m.jobs] }); }
  return all.map(({ product, as, jobs }) => { const J = list(jobs.map(j => j.name)), n = jobs.length; return as === 'runtime' ? `${product} is what runs ${n > 1 ? `${n} jobs` : 'one job'}: ${J}.` : as === 'model' ? `${product} is the model that ${n > 1 ? `${n} jobs think` : 'one job thinks'} with: ${J}.` : `${product} is ${n > 1 ? `${n} jobs` : 'one job'}: ${J}.`; }).join(' ');
}
module.exports = { split, jobName, lumps, told };
