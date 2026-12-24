// Text without a browser: how wide words are, where they break, and the <text> that draws them.
// Widths are those of Hanken Grotesk Bold, in hundredths of the font size, for the characters from space to ~.
const W = '26 25 37 69 56 74 70 19 28 28 40 56 24 33 24 42 56 56 56 56 56 56 56 56 56 56 24 24 56 56 56 52 87 67 61 71 67 58 56 74 69 26 56 66 50 86 69 75 56 79 61 58 58 66 67 98 67 63 61 30 47 30 63 49 31 55 57 52 57 54 35 52 56 25 25 56 28 84 56 57 57 57 43 47 37 56 54 76 54 54 47 28 27 28 56'.split(' ').map(Number);
const MORE = { '·': 31, '–': 43, '—': 106, '‘': 27, '’': 27, '“': 46, '”': 46, '•': 38, '…': 69, '€': 56, '−': 56, '×': 56, '°': 42, '→': 115, '←': 115, '≈': 56, '≥': 56, '≤': 56, '≠': 56 };
const chars = new Map(Object.entries(MORE).map(([c, w]) => [c, w / 100]));
function em(c) {
  let w = chars.get(c);
  if (w === undefined) {
    const p = c.codePointAt(0), base = p > 126 ? c.normalize('NFD').codePointAt(0) : p;
    // letters the font does not have: Hebrew and Arabic run a little narrow, Chinese, Japanese, Korean and emoji are square
    w = base >= 32 && base < 127 ? W[base - 32] / 100 : (p >= 0x300 && p < 0x370) || (p >= 0x200b && p < 0x2010) ? 0 : p >= 0x590 && p < 0x780 ? .57 : p >= 0x1100 && p < 0x1200 || p >= 0x2e80 && p < 0xa4d0 || p >= 0xac00 && p < 0xd7b0 || p >= 0xff00 && p < 0xff61 || p > 0xffff ? 1 : .62;
    chars.set(c, w);
  }
  return w;
}
const width = (t, size, weight = 700) => { let s = 0; for (const c of String(t)) s += em(c); return s * size * (weight < 600 ? .985 : 1); };

// Breaks at spaces, and inside a word only when the word alone is too wide. `lines` caps the result and ends it with …
function wrap(t, size, max, weight = 700, lines = 99) {
  const out = []; let cur = '';
  const words = String(t ?? '').split(/\s+/).filter(Boolean).flatMap(w => {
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
// said in a lower voice than the number.
const text = (x, y, t, size, o = {}) => `<text x="${n1(x)}" y="${n1(y)}" font-size="${size}"${o.w && o.w !== 500 ? ` font-weight="${o.w}"` : ''} fill="${o.c || 'var(--ink)'}"${o.a ? ` text-anchor="${o.a}"` : ''}${o.strike ? ' text-decoration="line-through"' : ''}>${esc(t).replace(/ est\./g, `<tspan font-size="${n1(size * .86)}" font-weight="500"${/^(var\(--(card|removed)\)|#fff)/.test(o.c || '') ? '' : ' fill="var(--mute)"'}> est.</tspan>`)}${o.tail ? `<tspan fill="${o.tail[1]}" font-weight="700">${esc(o.tail[0])}</tspan>` : ''}</text>`;
module.exports = { width, wrap, esc, text };
