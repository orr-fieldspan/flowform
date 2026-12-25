// Holds a map against the call, or the notes, that it was made from, and lists line by line
// what was said and never got a place:
//   answers   of which nothing is on the map: a rule, an exception or a trouble gets lost there without anybody noticing
//   numbers   that stand neither on the map nor in a comment of it
//   programs  that were named, and are nowhere on the map
//   quotes    the other way round: words in quotes on the map that nobody said like that
//   secrets   what sounds as if it was said in confidence, and a word of it that stands on the map all the same
// It only lists. What belongs on the map is for whoever writes it to say.
// Numbers are read in digits in any language, and in words in English: "an hour and a half", "one in five", "sixteen hundred". What is
// small talk it can only tell in English too, so of a call in another language nothing is left out.
const fs = require('fs'), path = require('path');
const { quotes } = require('./read.js'), { tool } = require('./where.js'), { ACTORS } = tool('parse.js'), { besides, bare } = tool('tongue.js');

const SMALL = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
// in minutes; "a day" may be a day of waiting or a day of work, so both fit
const UNIT = { second: [1 / 60], sec: [1 / 60], minute: [1], min: [1], hour: [60], hr: [60], h: [60], day: [1440, 480], week: [10080, 7200, 2400], fortnight: [20160, 14400], month: [43200, 40320, 44640, 30240, 31680, 28800], year: [525600] };
// the same behind a number in digits, in the languages that a map can be in: "90 minutos", "5 Tage"
const ABROAD = { minute: /^(minut(os?|en|i|es?|o)|דקות|דקה|דק)$/, hour: /^(horas?|stunden?|heures?|or[ae]|uur|uren|שעות|שעה)$/, day: /^(d[ií]as?|tage?n?|jours?|giorn[io]|dag(en)?|ימים|יום)$/, week: /^(semanas?|wochen?|semaines?|settiman[ae]|we(ek|ken)|שבועות|שבוע)$/, month: /^(m(es|eses|ês)|monate?n?|mois|mes[ei]|maand(en)?|חודשים|חודש)$/ };
const unit = w => UNIT[w] || UNIT[(w || '').replace(/s$/, '')] || UNIT[Object.keys(ABROAD).find(k => ABROAD[k].test(w))];
const PART = { half: 1 / 2, third: 1 / 3, thirds: 1 / 3, quarter: 1 / 4, quarters: 1 / 4, fifth: 1 / 5, tenth: 1 / 10 };
const MONEY = /^(euros?|pounds?|quid|dollars?|bucks|francs?|shekels?|kron[ae]r?|rupees?|rand|cents?|pence)$/, SIGN = /^[£$€₪¥]$/;
const MONTHS = /^(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december)$/;
const LASTS = /^(for|in|within|after|about|maybe|nearly|almost|another|than|least|takes?|took|lasts?|waits?|waited|loses?|lost|spend|only|roughly|say|under|over|it's|that's|is|was|be|to)$/;

const cut = text => [...text.matchAll(/\d+(?:[.,]\d+)*|\p{L}+(?:['’]\p{L}+)*|[%£$€₪¥/]/gu)].map(m => ({ t: m[0].toLowerCase().replace(/’/g, "'"), at: m.index, end: m.index + m[0].length }));
const digits = t => { const w = /^\d{1,3}([.,]\d{3})+$/.test(t) ? t.replace(/[.,]/g, '') : t.replace(',', '.'); return /^\d+(\.\d+)?$/.test(w) ? +w : null; };

// Every number in a text: { kind: 'time' | 'share' | 'money' | 'count', of: [what it may stand for], from, to }
function numbers(text) {
  const k = cut(text), out = [], w = i => (k[i] ? k[i].t : ''), near = (a, b) => k[a] && k[b] && !/[.!?;:,]/.test(text.slice(k[a].end, k[b].at));
  const add = (kind, of, i, to, more) => { out.push({ kind, of: [].concat(of), from: k[i].at, to: k[to - 1].end, ...more }); return to; };
  // the number that starts here, in digits or in words: [value, next place]
  const number = i => {
    if (/^0\d/.test(w(i)) || (/^\d/.test(w(i)) && k[i].at && /\p{L}/u.test(text[k[i].at - 1]))) return null; // 06-10, S11
    if (/^\d/.test(w(i))) { const v = digits(w(i)); return v == null ? null : w(i + 1) === 'k' && k[i + 1].at === k[i].end ? [v * 1000, i + 2] : [v, i + 1]; }
    if (w(i) === 'half' && w(i + 1) === 'a' && w(i + 2) === 'dozen') return [6, i + 3];
    let j = i, cur = null, sum = 0, last = '';
    if (/^an?$/.test(w(i)) && /^(hundred|thousand|dozen|couple)$/.test(w(i + 1))) { cur = 1; j++; last = 'small'; }
    for (; k[j] && (j === i || near(j - 1, j)); j++) {
      const t = w(j), small = SMALL.indexOf(t), ten = TENS.indexOf(t);
      if (small >= 0 && (!last || last === 'big' || (last === 'ten' && small > 0 && small < 10))) { cur = (cur || 0) + small; last = 'small'; }
      else if (ten >= 0 && (!last || last === 'big')) { cur = (cur || 0) + 20 + ten * 10; last = 'ten'; }
      else if (t === 'hundred' && cur != null && last !== 'big') { cur *= 100; last = 'big'; }
      else if (t === 'thousand' && cur != null) { sum += cur * 1000; cur = 0; last = 'big'; }
      else if (/^(dozen|couple)$/.test(t) && cur != null) { cur *= t === 'dozen' ? 12 : 2; last = 'end'; if (w(j + 1) === 'of' && unit(w(j + 2))) j++; }
      else if (!(t === 'and' && last === 'big' && (SMALL.includes(w(j + 1)) || TENS.includes(w(j + 1))))) break;
    }
    return cur == null ? null : [sum + cur, j];
  };
  const tail = i => (w(i) === 'and' && w(i + 1) === 'a' && /^(half|quarter)$/.test(w(i + 2)) ? [PART[w(i + 2)], i + 3] : [0, i]); // an hour "and a half"
  const skip = i => { for (let n = 0; n < 3 && /^(the|every|those|these|our|my|your|his|her|their|last|past|first)$/.test(w(i)); n++) i++; return i; }; // nine of "the last" thirty
  const plain = i => { while (/^(working|business|full|whole|solid|good|more|extra|other|straight|odd)$/.test(w(i)) || (/^(or|of)$/.test(w(i)) && unit(w(i + 1)))) i++; return i; };
  const sentence = i => { const a = Math.max(...['.', '!', '?'].map(c => text.lastIndexOf(c, k[i].at))) + 1, b = text.slice(k[i].at).search(/[.!?]/); return text.slice(a, b < 0 ? undefined : k[i].at + b).toLowerCase(); };
  let i = 0;
  while (k[i]) {
    // half an hour, three quarters of an hour
    const h = w(i) === 'half' && /^an?$/.test(w(i + 1)) ? i + 2 : /^(an?|three)$/.test(w(i)) && /^quarters?$/.test(w(i + 1)) && w(i + 2) === 'of' && /^an?$/.test(w(i + 3)) ? i + 4 : 0;
    if (h && unit(w(h))) { const f = h === i + 2 ? .5 : w(i) === 'three' ? .75 : .25; i = add('time', unit(w(h)).map(m => m * f), i, h + 1); continue; }
    // half of them, two thirds of the calls
    const many = /^(two|three)$/.test(w(i)) && PART[w(i + 1)] ? SMALL.indexOf(w(i)) : 0, part = many || (/^(an?|the|other)$/.test(w(i)) && PART[w(i + 1)]) ? i + 1 : w(i) === 'half' ? i : -1;
    if (part >= 0 && (w(part + 1) === 'of' || (w(part) === 'half' && /^(the|them|my|our|your)$/.test(w(part + 1)))) && !/^(past|an?)$/.test(w(part + 2))) { i = add('share', PART[w(part)] * (many || 1), i, part + 1); continue; }
    // an hour, a week: a stretch of time, unless it says how often ("forty a week")
    if (/^(an?|another)$/.test(w(i)) && unit(w(i + 1)) && !/^(second|h|years?)$/.test(w(i + 1)) && !(w(i + 1) === 'minute' && /^(in|got|have|just|wait|me|for|this|hang)$/.test(w(i - 1)))) {
      const [more, j] = tail(i + 2), often = i > 0 && w(i + 1) !== 'hour' && (!LASTS.test(w(i - 1)) || out.some(o => o.kind !== 'time' && o.to > k[i].at - 26));
      if (!often || more) { i = add('time', unit(w(i + 1)).map(m => m * (1 + more)), i, j); continue; }
    }
    const n = number(i); if (!n) { i++; continue; }
    let [v, j] = n, hi = null;
    if (/^(nd|rd|st|th)$/.test(w(j)) && k[j].at === k[j - 1].end) { i = j + 1; continue; } // the 3rd
    const more = tail(j); if (more[0]) { v += more[0]; j = more[1]; }
    // one in five, nine times out of ten, 13 of the 35, 13/35
    const o = w(j) === 'times' ? j + 1 : j, of = w(o) === 'out' && w(o + 1) === 'of' ? o + 2 : /^(of|in|\/)$/.test(w(o)) ? o + 1 : 0, b = of && number(skip(of));
    if (b && b[0] > v && !(w(o) === 'in' && unit(w(b[1])))) { i = add('share', v / b[0], i, b[1], { pair: [v, b[0]] }); continue; }
    // ten to fifteen, two or three
    const to = /^(to|or|till)$/.test(w(j)) ? j + 1 : k[j] && k[j].at - k[j - 1].end === 1 && /[-–]/.test(text[k[j - 1].end]) ? j : 0, c = to && number(to);
    if (c && c[0] > v) { hi = c[0]; j = c[1]; }
    const both = hi == null ? [v] : [v, hi, (v + hi) / 2], u = plain(j), extra = tail(u + 1), len = unit(w(u)), after = w(extra[0] ? extra[1] : u + 1);
    if (/^(%|percent)$/.test(w(j)) || (w(j) === 'per' && w(j + 1) === 'cent')) i = add('share', both.map(x => x / 100), i, w(j) === 'per' ? j + 2 : j + 1);
    else if (len && w(u) !== 'second' && near(j - 1, u)) { // how long ago, how old, how many years in the trade: not times of the work
      if (after === 'ago' || /^years?$/.test(w(u))) i = u + 1; else i = add('time', both.flatMap(x => len.map(m => m * (x + extra[0]))), i, extra[0] ? extra[1] : u + 1);
    } else if (SIGN.test(w(i - 1)) || MONEY.test(w(u))) i = add('money', both, i, MONEY.test(w(u)) ? u + 1 : j);
    else {
      const clock = /^(o'clock|am|pm)$/.test(w(j)) || (v <= 24 && /^(at|by|until|till|before|after|from|past|to|around)$/.test(w(i - 1)) && (!near(j - 1, j) || /^(am|pm|a|p|in|on|at|and|or|to|till|when|then|so|sharp|latest|every)$/.test(w(j))));
      const date = MONTHS.test(w(i - 1)) || MONTHS.test(w(j)) || (v >= 1900 && v < 2100 && Number.isInteger(v)) || /^\d{5,}$/.test(w(i));
      const rate = /\b(a|per|each|every|one) (?:(?:normal|good|bad|busy|quiet|average|typical) )?(day|week|month|year)\b/.test(sentence(i)) || [0, 1, 2, 3].some(d => /^(an?|per|each|every)$/.test(w(u + d)) && /^(day|week|month|year|hour|morning|evening|night|time|run|round)$/.test(w(u + d + 1)));
      if (clock || date || (v < 4 && hi == null && !rate && !/^\d/.test(w(i)))) i = j; else i = add('count', both, i, j, { rate });
    }
  }
  return out;
}

// How many in a day, a week, a month or a year: "nine or ten contracts a month" is { of: [9, 10, 9.5], per: 'month', words: 'nine or ten' }
// "14 of the twenty a week", "twenty a week, fourteen of them": twenty is how many there are, and not how many it was
const whole = (text, n) => /\b(of|in)\s+((the|these|those|all|about|some|our)\s+)*$/i.test(text.slice(0, n.from)) || /^[^.!?]*\bof (them|those|these)\b/i.test(text.slice(n.to));
const rates = text => numbers(text).filter(n => n.kind === 'count' && !whole(text, n)).flatMap(n => { const m = text.slice(n.to).match(/^["'”’]?(?:\s+[\w'’-]+){0,3}?\s+(?:a|per|each|every|one)\s+(?:(?:normal|good|bad|busy|quiet|average|typical|whole)\s+)?(day|week|month|year)\b/i); return m ? [{ of: n.of, per: m[1].toLowerCase(), words: text.slice(n.from, n.to) }] : []; });

// Who said what, line by line: "**Marit (sales):** ...", "Marit: ...", "[00:12] Marit: ...", "<v Marit>...", or a name with a time on a line of its own.
// Whoever asks most of the questions leads the call. What they say in a question is a fact only once somebody agrees.
function turns(text) {
  const TIME = /\[?\(?\b\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?(?:\s?[ap]m)?\b\)?\]?/gi, NAME = "([\\p{L}][\\p{L}\\d.'’&-]*(?: [\\p{L}\\d(][\\p{L}\\d.'’&()-]*){0,4}?)", count = {}, all = [], table = [];
  const TALK = new RegExp(`^\\*{0,2}${NAME}\\*{0,2}\\s*:\\*{0,2}(?:\\s+(.*))?$`, 'u'), ALONE = new RegExp(`^\\*{0,2}${NAME}\\*{0,2}[\\s,·-]*$`, 'u');
  text.split('\n').forEach((raw, i, lines) => {
    if (/^\s*(WEBVTT|NOTE\b.*|\d+)?\s*$/.test(raw) || /-->/.test(raw) || /^\s*#{1,6}\s/.test(raw)) return;
    // of a table only the cells with words in them; its numbers are for adding up
    const row = /^\s*\|.*\|\s*$/.test(raw), cells = row && raw.split('|').map(c => c.trim()).filter(c => (c.match(/\p{L}{2,}/gu) || []).length > 2); if (row) { table.push(i + 1); if (!cells.length) return; }
    const t = row ? cells.join('. ') : raw.replace(/^\s*(?:(?:[-*>•]|\d+[.)])\s+)?/, '').trim(), bare = t.replace(TIME, ' ').replace(/\s+/g, ' ').trim();
    const v = t.match(/^<v ([^>]+)>(.*?)(?:<\/v>)?$/), m = v || bare.match(TALK) || (bare !== t ? bare.match(ALONE) : null), who = m && m[1].replace(/\s*\(.*$/, '').trim().toLowerCase();
    if (who) count[who] = (count[who] || 0) + 1;
    // on: only the rest of the line before it, as in a text with broken lines
    all.push({ no: i + 1, who, sure: !!v || /^\*\*/.test(bare) || (m && m[1].split(' ').length < 4 && !/(^| )\p{Ll}/u.test(m[1].replace(/\s*\(.*$/, ''))), said: m ? (m[2] || '').trim() : bare, whole: bare, on: i > 0 && lines[i - 1].trim().length > 50 && !/^\s*([-*>#•]|\d+[.)])/.test(raw) });
  });
  const known = x => x.who && (count[x.who] > 1 || x.sure), named = all.filter(known).length > 2 && all.some(x => known(x) && count[x.who] > 1), talk = [], by = {}; let who = null;
  for (const x of all) {
    if (named && known(x)) { who = x.who; if (x.said) talk.push({ no: x.no, who, text: x.said }); }
    else if (!named) talk.push({ no: x.no, who: '', text: x.whole, on: x.on });
    else if (who != null) talk.push({ no: x.no, who, text: x.whole, on: true });
  }
  for (const x of talk) { const s = by[x.who] ??= { n: 0, q: 0 }; s.n++; if (/\?/.test(x.text)) s.q++; }
  const [a, b] = Object.entries(by).filter(x => x[0]).sort((x, y) => y[1].q - x[1].q), host = a && a[1].q > 2 && a[1].q >= 1.5 * (b ? b[1].q : 0) ? a[0] : null;
  return { talk, host, table };
}

const STOP = new Set('that this with have from they them then than what when where which while would could should about there their your yours just like well yeah really because very much more most some into over after before been were was are the and but for not you she her him his has had did does doing done going gone goes come comes came know knows think thinks said says tell tells told want wants need needs make makes made take takes took give gives gave look looks looking thing things something anything everything everybody somebody nobody anybody nothing always never only till until unless again first every still also even back here down onto upon being okay sorry please hello yes nice right maybe perhaps mean means sort kind quite little whole same other another such thank thanks anywhere somewhere everywhere nowhere whatever whoever whenever'.split(' '));
const ASKS = /\b(how (long|many|much|often|far|big|old)|who|whose|what (happens|if|does|do|did|would|is|goes|becomes|share|part|kind|should|must)|when|which|(do|does|did|have|has) (you|he|she|they|anybody|anyone|somebody|someone) (ever )?(check|read|look at|tried|try)|good about|worked)\b/i;
const RULE = /\b(nobody|no one|never|nowhere|no idea|forg[eo]t\w*|always|unless|except|until|till|only|first|supposed to|meant to|has to|have to|must\w*|by hand|in (his|her|my|their|our) head|can't|cannot|couldn't|doesn't|won't|isn't|without|instead|whoever|if|twice|wrong|again|late|lost|missing)\b/gi;
// a list, a rule or a program that is there and that nobody goes by
const UNUSED = /\b((do|does|did)(n't| not)|never|nobody|no one|hardly( ever)?|stopped) (really |ever |even )?(go(es)? by|us(e|es|ing)|look(s|ing)? at|check(s|ing)?|read(s|ing)?|open(s|ing)?|trust(s)?|follow(s)?|count(s|ing)?|charg(e|es|ing)|bill(s|ing)?|ask(s|ing)?|r[iu]ng(s|ing)?|work(s|ing)?|happen(s)?)\b/i;
// something that worked once
const STOPPED = /\b(stopped|used to|no longer|not any ?more|(don't|doesn't|isn't|won't)( \w+){0,3} any ?more|broke|broken|gave up|given up|(turned|switched) (it )?off|ran out|(nobody|no one) (noticed|knows|knew|told|has|had)|(had|tried|did) [^.!?]{0,60}\b(ago|last (year|spring|summer|autumn|winter)))\b/i;
// something that went wrong, and what it cost
const TROUBLE = /\b(mistakes?|errors?|complain\w*|refund\w*|(gave|gives|give) (\w+ ){0,3}away|(was|were|is|are|for) free|(made|make|did|do|print|printed|wrote|start|started) (it|them|that|all of it) (all )?(over|again|twice)|cost us|costs us|we (paid|lost)|too (late|long|short)|the wrong|the old (one|version|price|list)|out of date|nobody (else|noticed|checks|checked)|who would)\b/i;
// "between us", "don't tell her", "please don't write that down", "she hasn't told the others"
const SECRET = /\b(?:(?:just|strictly|is|that's|stays?) between (?:us|you and me)\b|between (?:us|you and me)(?=[,.!:])|(?:this|that|it) (?:has to |should |must )?stays? (?:with us|with you|between us|here|in this room)\b(?! (?:until|till|for|over|overnight|an?) )|(?:leave|leaves) this room\b|keep (?:that|this|it) (?:to yourself|quiet|between us)\b|off the record\b|in confidence\b|confidential(?:ly)?\b|(?:don't|do not) quote me\b|(?:please |but |and |so |, |^)(?:don't|do not) (?:tell (?:her|him|them|anyone|anybody|the others)|(?:write|put|repeat|mention) (?:that|this|it))\b(?: (?:down|anywhere)\b)?|not a word (?:of (?:this|that)|to (?:her|him|them|anyone|anybody|the others))\b|for your ears\b|(?:he|she|they) (?:doesn't|don't|does not|do not) know (?:that )?(?:I|we) know\b|(?:nobody|no one) (?:else |here )?knows (?:that|this|it) yet\b|(?:I|we) (?:don't|do not) want (?:that|this|it) (?:in|on) (?:any|an?|the|that|your)\b|(?:hasn't|haven't|has not|have not) (?:told (?:the others|anyone|anybody|them|him|her)|announced)\b|(?:isn't|is not|not) official yet\b|(?:nobody|no one) (?:else )?(?:should|must|is supposed to|is to) know\b|you (?:didn't|did not) hear (?:that|this|it)\b|leave (?:that|this) (?:one )?out\b|(?:(?:not|isn't) for|(?:doesn't|does not|shouldn't|should not|must not|mustn't) (?:go|belong|appear|be) (?:in|on|into)) (?:the|your|that|any) (?:map|drawing|picture|report|record|notes?|minutes)\b|(?:not|never) (?:on|in) (?:the|your) (?:map|drawing|picture|report|record|notes?|minutes),? please\b)/i;
// how whoever leads the call answers to it: "that stays with me", "I won't write that down"
const HEARD = /\b(?:that|this|it)(?:'ll| will)? stays? (?:with me|between us|here|in this room)\b|\bI(?: won't| will not|'ll not) (?:write|put|note|repeat|mention) (?:that|this|it|any of (?:that|this))\b|\b(?:that|this|it) (?:won't|will not) (?:go|be|appear|end up) (?:on|in) (?:the|my|any) (?:map|picture|report|notes?)\b/i;
// one word in seven of a call in English is one of these, and hardly one in thirty of any other
const COMMON = /^(the|and|you|that|we|they|is|it|of|to)$/, foreign = text => { const l = words(text); return l.length > 40 && l.filter(w => COMMON.test(w)).length < .09 * l.length; };
const YES = /^\W*(yes|yeah|yep|yup|right|exactly|correct|true|sure|about|roughly|more or less|that's (it|right|about))\b/i;
const NUMBER = new Set([...SMALL.slice(2), ...TENS, 'hundred', 'thousand', 'dozen', 'half', 'quarter', 'quarters']);
const words = t => t.toLowerCase().replace(/’/g, "'").match(/[\p{L}\d']+/gu) || [], flat = t => ` ${words(t).join(' ')} `, sentences = t => t.split(/(?<=[.!?…])\s+/);
const stem = w => w.replace(/'(s|re|ve|ll|d|t|m)$/, '').replace(/(ing|ed|es|s)$/, ''), heavy = t => words(t).filter(w => (w.length > 3 || /[^\p{Script=Latin}\d']/u.test(w)) && !STOP.has(w) && !NUMBER.has(w) && !/n't$|^(that|what|there|here|who|where|how|let|it|he|she|we|they|you)'/.test(w)).map(stem);
// words of every day: one of them on the map is no sign that a confidence got there
const EVERYDAY = new Set('stays leaves leaving looks looked hangs hanging keeps found finds finding puts putting starts started stops happens happened talks talked talking seems tries trying turns turned moves moved moving brings brought writes written wrote changes changed follows spends spent opens opened waits waiting waited sends sending expects reaches month months weeks years today tomorrow yesterday morning evening night place places person problem problems question reason working works worked thinking asked asking calls called calling rings ringing heard shows really actually probably honestly already almost quite another later early'.split(' ').map(stem));
const spelled = w => /\d/.test(w) || SMALL.indexOf(w) > 3 || TENS.includes(w), close = (a, b) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * .021);

// what one line of the map holds: its words, and its numbers by kind
function holds(line) {
  const h = { set: new Set(heavy(line)), flat: flat(line), said: quotes(line).filter(q => q.includes(' ') && (heavy(q).length || words(q).some(spelled))).map(flat), time: [], share: [], count: [], rate: [] }, U = { mo: UNIT.month, w: UNIT.week, d: UNIT.day, h: UNIT.hour, m: UNIT.minute, s: UNIT.second };
  for (const n of numbers(line.replace(/\b(ct|wait|p|rework|times|people|batch|cost|mark|max)\s*:/g, ' '))) { h[n.kind === 'money' ? 'count' : n.kind].push(...n.of); if (n.pair) h.count.push(...n.pair); if (n.rate) h.rate.push(...n.of); }
  for (const m of line.matchAll(/(\d+(?:\.\d+)?)\s?(mo|w|d|h|m|s)\b(?:\s?(\d+)\s?(h|m)\b)?/g)) h.time.push(...U[m[2]].map(u => m[1] * u + (m[3] ? m[3] * U[m[4]][0] : 0)));
  return h;
}
const has = (h, n) => (n.kind === 'time' ? n.of.some(v => h.time.some(x => close(x, v))) : n.kind === 'share' && !(n.pair && n.pair.every(v => h.count.includes(v))) ? n.of.some(v => h.share.some(x => Math.abs(x - v) < .006 || Math.abs(1 - x - v) < .006)) : n.kind === 'share' || n.of.some(v => h.count.some(x => close(x, v))));
// a number with enough of its sentence around it to know what it is about
const around = (t, n) => { const a = Math.max(0, n.from - 60), b = Math.min(t.length, n.to + 50), end = t.lastIndexOf(' ', b); return t.slice(a ? t.indexOf(' ', a) + 1 : 0, b === t.length ? b : end > n.to ? end : b).replace(/\*\*/g, ''); };

// maps: what kit/read.js gives, one or several (today and the proposal); text: the call
function missed(maps, text, others = []) {
  const abroad = foreign(text), rest = s => (SECRET.test(s) ? s.replace(SECRET, ' ') : abroad ? besides('secret', s) : null), even = abroad ? bare : s => s; // rest: what else is said in a sentence that asks for silence
  const files = maps.flatMap(function inner(m) { return [m, ...Object.values(m.maps || {}).flatMap(inner)]; }).filter((m, i, a) => a.findIndex(x => x.text === m.text) === i), { talk, host, table } = turns(text);
  const lines = files.flatMap(m => m.text.split('\n').filter(l => l.trim() && !/^\s*(source|state|baseline):/.test(l)).map(holds));
  // every sentence, with whose turn it stands in; then those that were said in confidence
  const all = []; let turn = 0; talk.forEach((t, i) => { if (!i || t.who !== talk[i - 1].who || (!t.who && !t.on)) turn++; for (const s of sentences(t.text)) all.push({ no: t.no, on: t.on, turn, text: s, host: !!host && t.who === host, line: t }); });
  const part = n => all.filter(x => x.turn === n), size = l => l.reduce((n, x) => n + words(x.text).length, 0), hush = l => l.forEach(x => { x.quiet = true; });
  // the last sentences of a turn, as far as some forty words go
  const end = l => { const out = []; for (const x of l.slice().reverse()) { if (out.length && size([...out, x]) > 45) break; out.push(x); } return out; };
  for (const x of all) {
    const l = part(x.turn), i = l.indexOf(x), before = l.slice(0, i), after = l.slice(i + 1);
    if (x.host) { if (HEARD.test(x.text) && x.turn > 1 && !part(x.turn - 1).some(y => y.quiet)) hush(end(part(x.turn - 1))); continue; }
    x.rest = rest(x.text); if (x.rest == null) continue; const own = heavy(x.rest).length > 1; x.first = own && !x.quiet; x.quiet = true;
    const on = n => { for (const y of after) { if ((n -= words(y.text).length) < 0) break; y.quiet = true; } };
    // "Between us, she is leaving. She has found something else."
    if (own) { for (const y of after.slice(0, 2)) { if (!/^\W*(?:(?:and|so|but|because) )?(?:he|she|they|his|her|their)\b/i.test(y.text)) break; y.quiet = true; } continue; }
    // "This isn't for the map, all right?" speaks of what comes now, "Don't tell her" of what came before
    const was = before.length ? before.slice(-1) : [1, 2].map(n => part(x.turn - n)).find(y => y.length && !y[0].host) || [], now = /\bthis\b/i.test(x.text), back = !now && /\b(?:that|it|her|him|them)\b/i.test(x.text);
    if (after.length && (now || (back ? !was.length : size(before) < 6))) on(60);
    else if (before.length || !was.some(y => y.quiet)) hush(size(was) > 45 ? was.slice(-1) : was);
  }
  // the call in pieces: a question, and some forty words of the answer at a time
  const bits = [], secrets = [], open = []; let ask = '', asked = '', bit = null, last = null;
  for (const x of all) {
    if (x.host) { if (x === part(x.turn)[0]) { const s = part(x.turn).map(y => y.text); ask = asked = s.filter(y => /\?/.test(y)).pop() || s[s.length - 1]; } bit = last = null; continue; }
    if (!host && !x.on && (!last || last.line !== x.line)) bit = null;
    if (x.quiet) { const own = x.rest ?? x.text; if (last && last.quiet && last.turn === x.turn && !x.first) { const s = secrets[secrets.length - 1]; s.text += ` ${x.text}`; s.own += ` ${own}`; } else secrets.push({ line: x.no, text: x.text, own }); last = x; continue; }
    last = x; open.push(x.text); if (!bit || bit.n > 30) { bits.push(bit = { no: x.no, ask, asked, text: '', n: 0, parts: [] }); ask = ''; } bit.text += (bit.text && ' ') + x.text; bit.n += words(x.text).length; bit.parts.push({ no: x.no, text: x.text });
  }
  const df = {}, out = [];
  for (const b of bits) { b.set = [...new Set(heavy(b.text + (b.n < 9 || !heavy(b.text).length ? ' ' + b.ask : '')))]; b.set.forEach(w => (df[w] = (df[w] || 0) + 1)); if (b.n < 9 && YES.test(b.text) && /\d|\w/.test(b.ask)) b.parts.unshift({ no: b.no, text: b.ask.replace(/\?\s*$/, '') }); }
  const weight = l => l.reduce((a, w) => a + Math.log(1 + bits.length / df[w]), 0), known = new Set(lines.flatMap(l => [...l.set]));
  // how much an answer looks like a fact of this process: what was asked, times and shares in it, words of a rule, and words that the map has too
  const worth = (b, nums) => {
    const near = b.set.length ? weight(b.set.filter(w => known.has(w))) / weight(b.set) : 0, asked = (ASKS.test(b.asked) ? 2 : b.asked ? 1 : 0) * (b.ask ? 1 : .5);
    return 1.5 * asked + 1.5 * Math.min(3, nums.reduce((a, n) => a + (n.kind === 'count' && n.of.every(v => v < 20) ? .5 : 1), 0)) + .5 * Math.min(3, (b.text.match(RULE) || []).length) + (UNUSED.test(b.text) ? 1.5 : 0) + (STOPPED.test(b.text) ? 1.5 : 0) + (TROUBLE.test(b.text) ? 1.5 : 0) + 4 * near;
  };
  for (const b of bits) {
    const ws = words(b.text), three = ws.slice(2).map((_, i) => ws.slice(i, i + 3)).filter(g => heavy(g.join(' ')).length || g.some(spelled)).map(g => ` ${g.join(' ')} `), enough = Math.min(7, .5 * weight(b.set));
    // on the map: three words of it, a quote from it, how many there are in a week, nine of 23, or enough of its words in one line
    const whole = flat(b.text), nums = numbers(b.text), rates = nums.filter(n => n.rate).flatMap(n => n.of), pairs = nums.filter(n => n.pair && n.pair[1] > 9), left = [];
    const kept = lines.some(l => three.some(g => l.flat.includes(g)) || l.said.some(q => whole.includes(q)) || l.rate.some(x => rates.includes(x)) || pairs.some(n => n.pair.every(v => l.count.includes(v))) || (enough > 0 && weight(b.set.filter(w => l.set.has(w))) >= enough));
    for (const p of b.parts) if (!/\?\s*$/.test(p.text)) for (const n of numbers(p.text)) {
      // small numbers stand on every map: such a number is on this one only where the line quotes it, or speaks of the same thing
      const here = lines.filter(l => has(l, n)), own = words(p.text.slice(Math.max(0, n.from - 24), n.to + 24)), twos = own.slice(1).map((w, i) => [own[i], w]).filter(g => g.some(spelled) || heavy(g.join(' ')).length).map(g => ` ${g.join(' ')} `);
      if (n.kind === 'time' || (n.kind === 'count' && n.of.every(v => v < 20)) ? !here.some(l => twos.some(g => l.flat.includes(g)) || weight(b.set.filter(w => l.set.has(w))) >= Math.min(3, .5 * weight(b.set))) : !here.length) if (!left.some(x => x.no === p.no && x.number.toLowerCase() === p.text.slice(n.from, n.to).toLowerCase())) left.push({ no: p.no, kind: n.kind, of: n.of, number: p.text.slice(n.from, n.to), text: around(p.text, n) });
    }
    const rules = (b.text.match(RULE) || []).length;
    if (kept || (b.set.length < 2 && !left.length && !rules)) left.forEach(n => out.push({ line: n.no, kind: 'number', ...(b.ask && n.text.length < 40 ? { ask: b.ask } : {}), text: n.text, numbers: [n.number], weight: worth({ ...b, text: n.text }, [n]) }));
    else out.push({ line: b.no, kind: 'answer', ...(b.ask ? { ask: b.ask } : {}), text: b.text, numbers: left.map(n => n.number), weight: worth(b, left) });
  }
  const { BRANDS } = tool('brands.js'), map = files.map(m => m.text).join('\n'), programs = [];
  for (const name of new Set(Object.values(BRANDS).flatMap(b => b[1].split('|')).map(n => n.replace(/^=/, '')).filter(n => n.length > 2))) {
    const re = new RegExp(`(?<=[\\p{L}\\d,] )${name.split(' ').map(w => `[${w[0].toUpperCase()}]${w.slice(1).replace(/[^\p{L}\d]/gu, '.')}`).join(' ')}(?![\\p{L}\\d])`, 'iu'), t = talk.find(x => { const y = x.text.match(re); return y && /\p{Lu}/u.test(y[0]); });
    if (t && !new RegExp(`(?<![\\p{L}\\d])${name.replace(/[^\p{L}\d ]/gu, '.')}(?![\\p{L}\\d])`, 'iu').test(map)) programs.push({ line: t.no, name: t.text.match(re)[0] });
  }
  const said = flat([text, ...others].join('\n')), bags = [talk, ...others.map(t => turns(t).talk)].flat().map(t => new Set(words(t.text))), like = q => { const l = words(q); return bags.some(b => l.filter(w => b.has(w)).length >= .85 * l.length); };
  const quoted = files.flatMap(m => m.text.split('\n').flatMap((line, i) => { const c = line.replace(/^(?:"[^"]*"|[^"#])*/, ''); return c.startsWith('#') ? quotes(c).filter(q => words(q).length > 2).map(q => ({ map: m.file, line: i + 1, text: q, c })) : []; }));
  // words out of a file of theirs, which the same comment names: # agents/fix-writer.md, "do not merge"
  const written = q => (q.c.match(/[\w-][\w.-]*(?:\/[\w.-]+)*\.\w{1,6}(?![\w/])/g) || []).some(f => { const at = path.join(path.dirname(q.map), f); return fs.existsSync(at) && fs.statSync(at).isFile() && q.text.split(/\.\.\.|…/).every(p => flat(fs.readFileSync(at, 'utf8')).includes(flat(p))); });
  const strange = quoted.filter(q => !q.text.split(/\.\.\.|…/).every(p => said.includes(flat(p)) || like(p)) && !written(q)).map(({ c, ...q }) => q), left = out.filter(x => x.kind === 'answer').length;
  // a word that was said in confidence and nowhere else, and that stands on the map
  const actors = files.flatMap(m => m.g.nodes.filter(n => ACTORS.includes(n.kind)).map(n => `${n.id} ${n.name}`)), free = new Set([...open, ...actors, 'owner boss manager office workshop staff team colleague customer client people'].flatMap(s => heavy(even(s)))), leaks = secrets.flatMap(x => [...new Set(words(even(x.own)).filter(w => w.length > 4))].flatMap(w => { const [s] = heavy(w); if (!s || free.has(s) || EVERYDAY.has(s)) return []; const hit = files.flatMap(m => m.text.split('\n').map((l, i) => ({ map: m.file, line: i + 1, l }))).find(y => heavy(even(y.l)).includes(s)); return hit ? [{ word: w, said: x.line, map: hit.map, line: hit.line }] : []; }));
  // another call, or a map in another language: then every line would be on the list, and the list says nothing
  const other = bits.length > 9 && left > .9 * bits.length && strange.length > .7 * quoted.length;
  return { answers: bits.length, onTheMap: bits.length - left, ...(other ? { other } : {}), ...(abroad ? { foreign: true } : {}), ...(table.length > 3 ? { table: [table[0], table[table.length - 1]] } : {}), missed: out, ...(secrets.length ? { secrets: secrets.map(({ own, ...x }) => x) } : {}), ...(leaks.length ? { leaks } : {}), programs: programs.filter(p => !programs.some(q => q !== p && q.name.toLowerCase().includes(p.name.toLowerCase()))), quotes: strange };
}

// The lists in words, for one text or several: what is most like a fact of this work comes first, the rest in short. Small talk stays out unless `all` asks for it.
const LEAST = 2, short = (t, n) => { const s = t.replace(/\*\*/g, '').trim(); return s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + ' ...'; };
// the first n, and a third of the places for what was said without a number
const top = (by, n) => { const plain = by.filter(x => !x.numbers.length).slice(0, Math.ceil(n / 3)); return [...plain, ...by.filter(x => !plain.includes(x)).slice(0, n - plain.length)]; };
function tell(list, map, all) {
  const say = r => {
    if (r.other) return `${r.call}: next to nothing in this text is on the map, and hardly a quote on the map is in this text. Is it the right call, and are both in the same language?`;
    const whole = all || r.foreign, by = r.missed.filter(x => whole || x.weight >= LEAST).sort((a, b) => b.weight - a.weight), n = Math.min(18, Math.max(10, Math.round(by.length / 3.5))), first = by.length < n + 6 ? by : top(by, n), shown = by.filter(x => !first.includes(x)).slice(0, whole ? undefined : 60 - first.length), left = r.missed.length - first.length - shown.length;
    const line = (x, long) => `  line ${String(x.line).padEnd(5)}${x.kind === 'number' && x.text.replace(/[.!]$/, '') !== x.numbers[0] ? `${x.numbers[0]}:  ` : ''}${x.ask ? `"${short(x.ask, long ? 90 : 50)}"  ` : ''}${x.kind === 'number' ? x.text : short(x.text, long ? 260 : 100)}`, rows = (l, long) => l.sort((a, b) => a.line - b.line).map(x => line(x, long));
    const out = [`${r.call}: of ${r.answers} pieces of the answers, ${r.onTheMap} left something on the map.${r.missed.length ? '' : ' Nothing got lost.'}`];
    if (r.foreign) out.push('This call is not in English. A number in words cannot be found in it, only one in digits, and which lines matter most cannot be told either. So nothing is left out below; read the call once more yourself, for the numbers first.');
    // a number that is missing makes the sums wrong, so it is not to drown among the words
    const sums = first.filter(x => x.numbers.length), other = first.filter(x => !x.numbers.length), nowhere = 'nowhere on the map or in a comment of it';
    if (sums.length) out.push(`${sums.length > 1 ? 'Numbers' : 'A number'} that somebody said, and ${nowhere}. Each one belongs on a line of the map, or to something else:`, ...rows(sums, true));
    if (other.length) out.push(`${sums.length ? 'Also said' : 'Said'}, and ${nowhere}:`, ...rows(other, true));
    if (shown.length) out.push(r.foreign ? 'These too, in short:' : 'These too, in short. More of it is talk:', ...rows(shown));
    if (left) out.push(`${left} more ${left === 1 ? 'looks' : 'look'} like small talk; --all prints ${left === 1 ? 'it' : 'them'} too.`);
    if (r.table) out.push(`The table in lines ${r.table.join(' to ')} was not compared, only the notes in it. Count it, and put the sums on the map.`);
    if (r.secrets) out.push('Sounds as if it was said in confidence. Keep it off the map, the message and the page, do not write there that you left something out, and do not hand this list on:', ...r.secrets.map(x => `  line ${String(x.line).padEnd(5)}${short(x.text, 260)}`));
    if (r.leaks) out.push('And yet on the map. Does it come from there? Then take it off:', ...r.leaks.map(x => `  ${x.map} line ${x.line}  "${x.word}", said in line ${x.said}`));
    if (r.programs.length) out.push(`Named, and nowhere on the map: ${r.programs.map(p => `${p.name} (line ${p.line})`).join(', ')}`);
    return out.join('\n').replace(/\n(?=\S)/g, '\n\n');
  };
  const quotes = list[0].quotes, out = [`${map}, held against what was said`, ...list.map(say)];
  if (quotes.length && !list.every(r => r.other)) out.push(['In quotes on the map, and nobody said it like that. Take the words from the call, or take the quotes off:', ...quotes.map(q => `  ${q.map} line ${q.line}  "${q.text}"`)].join('\n'));
  if (list.some(r => r.missed.length && !r.other)) out.push(`Take these one by one: is it on the map in other words? Does it belong to another process, or is it talk? If neither, give it a place: on the map, in the role: of its step,
or in a comment behind that step as # note: or # ask:. Look for a work time, a rule they decide by, something that stopped working or that nobody uses, what happens when somebody is away, who looks at the result.`);
  return out.join('\n\n');
}

module.exports = { numbers, rates, turns, missed, tell, words, flat };
