// A whole map in the address of a page, small enough for a mail or a chat: its text, compressed, in letters that nobody changes on the
// way. What stands behind the # of an address stays in the browser. The same code runs in Node and in the page. The code ends with a sum
// over the text, so a link that was cut or changed is noticed instead of showing another map.
const { oneText } = require('./text.js');
const MOST = 4e6; // nobody writes a map of that size; a link made to fill the memory of its reader stops here

async function through(bytes, by, most = Infinity) {
  const from = new Blob([bytes]).stream().pipeThrough(by).getReader(), parts = []; let n = 0;
  for (let r; !(r = await from.read()).done;) { if ((n += r.value.length) > most) { await from.cancel(); throw new Error('too long'); } parts.push(r.value); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
// m: a text, or { files, main } as pack() in nest.js gives it
async function write(m) {
  let s = ''; for (const b of await through(new TextEncoder().encode(typeof m === 'string' ? m : oneText(m, true)), new CompressionStream('deflate'))) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// the text again, or null when the code is not whole
async function read(code) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(await through(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), new DecompressionStream('deflate'), MOST)); } catch { return null; }
}

module.exports = { write, read };
