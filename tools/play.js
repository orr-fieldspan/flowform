// The live page for a map on disk. write() makes one file of it. serve() shows it on this computer only and links it to the files:
// an agent or an editor changes a file and the map on the page follows; a person changes the map and the file follows.
const fs = require('fs'), path = require('path'), http = require('http'), { randomBytes } = require('crypto'), { spawnSync } = require('child_process');
const N = require('./nest.js'), A = require('./api.js'), { parse, items, address } = require('./parse.js'), { gershayim } = require('./words.js'), { page } = require('./bundle.js'), small = require('./link.js');

// ---- the texts of a folder, by name: as the files are now, or as git has them ----
const plain = t => gershayim(t.replace(/^\ufeff/, '').replace(/\r\n/g, '\n'));
const onDisk = dir => f => { try { return plain(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } };
const inGit = (dir, ref) => {
  const git = (...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }), known = !ref.startsWith('-') && !git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`).status;
  if (!known) throw new Error(`flowform: git does not know "${ref}" here`);
  return f => { const r = git('show', `${ref}:${f.startsWith('../') ? f : './' + f}`); return r.status ? null : plain(r.stdout); };
};
// The map in `file` with every map inside it, and what it is compared with: another file (`before`), the same file at a git
// revision (`since`), or the map it names as its baseline. `seen` holds every name that was looked for, found or not. With
// `optional` a file that is not there counts as a map with nothing in it.
function versions(file, { before, since, optional } = {}) {
  const dir = path.dirname(path.resolve(file)), main = path.basename(file), first = before && path.relative(dir, path.resolve(before)).split(path.sep).join('/'), seen = new Set();
  const only = read => f => (/\.flow$/i.test(f) || f === main || f === first ? read(f) : null), now = only(f => { seen.add(f); return onDisk(dir)(f); }), part = (read, f) => ({ main: f, files: N.collect(read, f) });
  const after = part(now, main); if (after.files[main] == null) { if (!optional) throw new Error(`flowform: there is no map at ${file}`); after.files[main] = ''; } if (first && now(first) == null) throw new Error(`flowform: there is no map at ${before}`);
  const base = parse(after.files[main], []).baseline, old = since ? part(only(inGit(dir, since)), main) : first || base ? part(now, first || N.join('', base)) : null;
  // a map that git does not have yet is new from end to end
  return { after, before: old && (old.files[old.main] != null ? old : since ? { main, files: { [main]: '' } } : null), dir, seen: [...seen] };
}
const title = m => parse(m.files[m.main], []).title || m.main;

// One page with the map inside it, to open, send or put on a server. Without a map it is the editor with the examples. `home` says where
// the folder of the map stands on the web, { root, dir } as online() in parse.js takes it, so that the skills it names can be opened.
function write(file, out, { home, ...opt } = {}) {
  const v = file && versions(file, opt), t = v && title(v.after); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, page(v ? { title: t, start: { own: true, title: t, after: v.after, before: v.before, ...(home && { home }) } } : {}));
}
// The address of such a page on a server, `to`, with the map in it. The server never sees what stands behind the #.
const link = async (file, to, opt) => { const v = versions(file, opt); return `${to.replace(/#.*/s, '')}#z=${await small.write(N.pack(v.after, v.before))}`; };

// ---- served and linked ----
// Only this computer can reach the page, and only with the key in its address, so no other site in the browser can read or change a map.
// `ask` puts the change to a person: the promise `answer` gives { answer: 'kept' | 'discarded', edited }.
function serve(file, { before, since, port = 4173, ask, log = () => {} } = {}) {
  const opt = { before, since }, key = randomBytes(12).toString('base64url'), pages = new Set(), pack = s => JSON.stringify({ after: s.after, before: s.before }), stamp = s => s.seen.map(f => { try { const x = fs.statSync(path.join(s.dir, f)); return `${x.mtimeMs}:${x.size}`; } catch { return '-'; } }).join();
  let state = versions(file, opt), text = pack(state), mark = stamp(state), told; const began = state.after, answer = new Promise(ok => { told = ok; });
  if (ask != null && !state.before) throw new Error('flowform: --ask needs something to compare with: --with before.flow, --since main, or a baseline: line in the map');
  const tell = () => { for (const r of pages) r.write(`data: ${text}\n\n`); }, say = (who, a, b) => { const c = A.changes(a, b).changes.map(x => x.text); log(`${new Date().toTimeString().slice(0, 5)} ${who}${c.length ? ': ' + c.slice(0, 3).join('; ') + (c.length > 3 ? ` and ${c.length - 3} more` : '') : ''}`, { by: who, changes: c }); };
  // files are looked at four times a second, which also works on network drives and with editors that put a new file in place of the old one
  function look(who = 'the files changed') {
    const m = stamp(state); if (m === mark) return; let next; try { next = versions(file, opt); } catch { return; } // gone for a moment while it is being replaced
    const was = state.after, t = pack(next); state = next; mark = stamp(next); if (t === text) return; text = t; tell(); say(who, was, next.after);
  }
  const timer = setInterval(look, 250), beat = setInterval(() => { for (const r of pages) r.write(':\n\n'); }, 20000);
  // a file of this map, or a new .flow file in its folder
  const may = f => typeof f === 'string' && N.join('', f) === f && !/[\\\0]/.test(f) && (Object.hasOwn(state.after.files, f) || (/\.flow$/i.test(f) && !f.startsWith('..') && !f.startsWith('/') && onDisk(state.dir)(f) == null && fs.existsSync(path.dirname(path.join(state.dir, f))) && !path.relative(fs.realpathSync(state.dir), fs.realpathSync(path.dirname(path.join(state.dir, f)))).startsWith('..')));
  // `was` is what the page saw in each file; when a file says something else by now, nothing is written and the page hears the news
  function save({ files, was = {} }) {
    look(); const names = Object.keys(files || {}); if (!names.every(f => may(f) && typeof files[f] === 'string')) return 403;
    if (names.some(f => onDisk(state.dir)(f) !== (was[f] ?? null))) return 409;
    for (const f of names) { const at = path.join(state.dir, f), dos = fs.existsSync(at) && /\r\n/.test(fs.readFileSync(at, 'utf8')); fs.writeFileSync(at, dos ? files[f].replace(/\n/g, '\r\n') : files[f]); }
    look(`the page saved ${names.join(', ')}`); return 200;
  }
  // A skill that one of the maps names, as text to read: only from the project of the map, which is its git repository, or the folder
  // that this was started in, or its own folder.
  const inside = (dir, p) => { const r = path.relative(dir, p); return r !== '..' && !r.startsWith('..' + path.sep) && !path.isAbsolute(r); };
  function skill(f) {
    const dir = fs.realpathSync(state.dir), names = v => Object.entries(v.files).flatMap(([at, t]) => parse(t, []).nodes.flatMap(n => items(n.a.instructions)).map(address).filter(l => l.file).map(l => N.join(at.replace(/[^/]*$/, ''), l.file)));
    if (![state.after, state.before].filter(Boolean).flatMap(names).includes(N.join('', f))) return null;
    let top = dir; while (!fs.existsSync(path.join(top, '.git')) && path.dirname(top) !== top) top = path.dirname(top); if (!fs.existsSync(path.join(top, '.git'))) top = inside(process.cwd(), dir) ? process.cwd() : dir;
    try { let p = fs.realpathSync(path.join(dir, f)); if (fs.statSync(p).isDirectory()) p = fs.realpathSync(path.join(p, 'SKILL.md')); const s = fs.statSync(p), text = inside(fs.realpathSync(top), p) && s.isFile() && s.size < 1e6 ? fs.readFileSync(p, 'utf8') : null; return text == null || text.includes('\0') ? null : text; } catch { return null; }
  }
  const DO = {
    save, answer({ kept, files, was, comment }) {
      const edited = Object.keys(files || {}); if (kept && edited.length) { const r = save({ files, was }); if (r !== 200) return r; }
      const word = typeof comment === 'string' ? comment.trim().slice(0, 4000) : '';
      told({ answer: kept ? 'kept' : 'discarded', ...(word && { comment: word }), edited, ...(edited.length && { changes: A.changes(began, state.after).changes }) }); setTimeout(close, 200); return 200;
    },
  };
  const server = http.createServer((q, r) => {
    const url = q.url.split('?')[0], what = url.startsWith(`/${key}/`) ? url.slice(key.length + 2) : null, head = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }, end = (code, body = '', type = 'text/plain', more) => { r.writeHead(code, { ...head, 'content-type': `${type}; charset=utf-8`, ...more }); r.end(body); };
    if (what == null) return end(404, 'Use the whole address that flowform play printed.');
    if (q.method === 'GET' && what === '') return end(200, page({ title: title(state.after), live: { main: state.after.main, state: { after: state.after, before: state.before }, ...(ask != null && { ask: String(ask) }) } }), 'text/html', { 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob: https:; font-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'" });
    if (q.method === 'GET' && what === 'events') { r.writeHead(200, { ...head, 'content-type': 'text/event-stream' }); look(); r.write(`retry: 1500\ndata: ${text}\n\n`); pages.add(r); q.on('close', () => pages.delete(r)); return; }
    if (q.method === 'GET' && what === 'file') { const f = new URL(q.url, 'http://x').searchParams.get('path') || '', t = skill(f); return t == null ? end(404, `There is no text to read at ${f} in this project.`) : end(200, t, 'text/plain', { 'content-security-policy': "default-src 'none'; sandbox" }); }
    if (q.method !== 'POST' || !Object.hasOwn(DO, what)) return end(404);
    let from; try { from = new URL(q.headers.origin).host; } catch { from = null; } if (from !== q.headers.host) return end(403);
    const parts = []; let size = 0; q.on('data', d => { size += d.length; if (size > 4e6) q.destroy(); else parts.push(d); }); q.on('end', () => { try { end(DO[what](JSON.parse(Buffer.concat(parts).toString('utf8')))); } catch (e) { end(400, e.message); } });
  });
  function close() { clearInterval(timer); clearInterval(beat); for (const r of pages) r.end(); server.close(); if (server.closeIdleConnections) server.closeIdleConnections(); }
  const ready = new Promise((ok, no) => {
    let tries = 0; server.on('error', e => { if (e.code === 'EADDRINUSE' && tries < 20) server.listen(port + ++tries, '127.0.0.1'); else { close(); no(e); } });
    server.on('listening', () => ok(`http://127.0.0.1:${server.address().port}/${key}/`)); server.listen(port, '127.0.0.1');
  });
  return { ready, answer, close, get files() { return Object.keys(state.after.files); } };
}

module.exports = { versions, write, link, serve };
