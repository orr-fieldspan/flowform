// Text without a browser: how wide words are, where they break, and the <text> that draws them. Whatever is measured or drawn is in the
// language of the map from here on: the callers write English.
const { spoken, kept, estimate, rtl } = require('./tongue.js');
// Widths are those of Hanken Grotesk Bold, in hundredths of the font size, for the characters from space to ~.
const W = '26 25 37 69 56 74 70 19 28 28 40 56 24 33 24 42 56 56 56 56 56 56 56 56 56 56 24 24 56 56 56 52 87 67 61 71 67 58 56 74 69 26 56 66 50 86 69 75 56 79 61 58 58 66 67 98 67 63 61 30 47 30 63 49 31 55 57 52 57 54 35 52 56 25 25 56 28 84 56 57 57 57 43 47 37 56 54 76 54 54 47 28 27 28 56'.split(' ').map(Number);
const MORE = { '·': 31, '–': 43, '—': 106, '‘': 27, '’': 27, '“': 46, '”': 46, '•': 38, '…': 69, '€': 56, '−': 56, '×': 56, '°': 42, '→': 115, '←': 115, '≈': 56, '≥': 56, '≤': 56, '≠': 56, '\u00a0': 26, '„': 46, '«': 50, '»': 50, 'ß': 58, 'œ': 93, 'Œ': 112, 'æ': 88 };
// The font has no Hebrew. These are the wider of Arial and Noto Sans, bold, from alef to tav: a word full of yods is half as long as one of shins.
const HE = '68 64 48 58 68 34 37 70 69 33 58 55 57 72 73 35 43 70 63 67 65 59 61 65 58 81 72'.split(' ').map(Number);
const chars = new Map([...Object.entries({ ...MORE, '׳': 41, '״': 62, '־': 38 }), ...HE.map((w, i) => [String.fromCharCode(0x5d0 + i), w])].map(([c, w]) => [c, w / 100]));
function em(c) {
  let w = chars.get(c);
  if (w === undefined) {
    const p = c.codePointAt(0), base = p > 126 ? c.normalize('NFD').codePointAt(0) : p;
    // other letters that the font does not have: Arabic runs a little narrow, Chinese, Japanese, Korean and emoji are square
    w = base >= 32 && base < 127 ? W[base - 32] / 100 : (p >= 0x300 && p < 0x370) || (p >= 0x200b && p < 0x2010) ? 0 : p >= 0x590 && p < 0x780 ? .57 : p >= 0x1100 && p < 0x1200 || p >= 0x2e80 && p < 0xa4d0 || p >= 0xac00 && p < 0xd7b0 || p >= 0xff00 && p < 0xff61 || p > 0xffff ? 1 : .62;
    chars.set(c, w);
  }
  return w;
}
const measure = (t, size, weight = 700) => { let s = 0; for (const c of String(t)) s += em(c); return s * size * (weight < 600 ? .985 : 1); }; // of these very words
const width = (t, size, weight) => measure(spoken(t), size, weight);

// Breaks at spaces, and inside a word only when the word alone is too wide. A number and the word that calls it a guess stay together.
// `lines` caps the result and ends it with … A dot between two facts is left out where the line ends between them.
function wrap(t, size, max, weight = 700, lines = 99) {
  const guess = estimate(), tied = '\u00a0' + guess.trim(), all = broken(spoken(t).split(guess).join(tied), size, max, weight, lines);
  return all.map((l, i) => l.replace(i ? /^·( |$)/ : '', '').replace(i < all.length - 1 ? / ?·$/ : '', '')).filter(Boolean).map(l => kept(l.split(tied).join(guess)));
}
function broken(t, size, max, weight, lines) {
  const out = [], width = measure; let cur = '';
  const words = String(t ?? '').split(/[^\S\u00a0]+/).filter(Boolean).flatMap(w => {
    if (width(w, size, weight) <= max) return [w];
    const parts = []; let p = '';
    for (const c of w) {
      if (p && width(p + c, size, weight) > max) { const at = Math.max(...[...'-_/.@'].map(x => p.lastIndexOf(x))) + 1, cut = at > p.length * .4 ? at : p.length; parts.push(p.slice(0, cut)); p = p.slice(cut); }
      p += c;
    }
    return p ? [...parts, p] : parts;
  });
  for (const w of words) { const n = cur ? cur + ' ' + w : w; if (cur && width(n, size, weight) > max) { out.push(cur); cur = w; } else cur = n; }
  if (cur) out.push(cur);
  // two lines of about the same length read better than a long one and a single word
  if (out.length === 2 && words.length > 2) {
    const all = words.join(' ').split(' '); let best = null;
    for (let i = 1; i < all.length; i++) { const a = all.slice(0, i).join(' '), b = all.slice(i).join(' '), wa = width(a, size, weight), wb = width(b, size, weight); if (Math.max(wa, wb) <= max && (!best || Math.max(wa, wb) < best[0])) best = [Math.max(wa, wb), a, b]; }
    if (best) { out[0] = best[1]; out[1] = best[2]; }
  }
  if (out.length > lines) { out.length = lines; let s = out[lines - 1]; while (s && width(s + '…', size, weight) > max) s = s.slice(0, -1); out[lines - 1] = s.trimEnd() + '…'; }
  return out;
}
const esc = s => String(s).replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n1 = v => +(+v).toFixed(1);
// o: w weight, c colour, a anchor, strike crossed out, tail [words, colour] that follow in the same line. That a number is a guess is
// said in a lower voice than the number. is: these very words, such as the number of a step. A picture that is read from the right is
// drawn as if in a mirror, so there its words are turned back: what began at the left of a place ends at its right.
const text = (x, y, t, size, o = {}) => {
  const turned = rtl(), a = turned ? { middle: 'middle', end: '' }[o.a] ?? 'end' : o.a, guess = estimate(), said = esc(o.is ? t : spoken(t)).split(guess).join(`<tspan font-size="${n1(size * .86)}" font-weight="500"${/^(var\(--(card|removed)\)|#fff)/.test(o.c || '') ? '' : ' fill="var(--mute)"'}>${guess}</tspan>`) + (o.tail ? `<tspan fill="${o.tail[1]}" font-weight="700">${esc(spoken(o.tail[0]))}</tspan>` : '');
  return `<text${turned ? ' transform="scale(-1,1)"' : ''} x="${n1(turned ? -x : x)}" y="${n1(y)}" font-size="${size}"${o.w && o.w !== 500 ? ` font-weight="${o.w}"` : ''} fill="${o.c || 'var(--ink)'}"${a ? ` text-anchor="${a}"` : ''}${o.strike ? ' text-decoration="line-through"' : ''}>${turned && /[\u0590-\u08ff←]/.test(said) ? `\u2067${said}\u2069` : said}</text>`;
};
module.exports = { width, measure, wrap, esc, text };
