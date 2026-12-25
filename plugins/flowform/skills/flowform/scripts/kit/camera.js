// Takes pictures of a drawing that moves by itself, at any second of it, and makes a video of them. The browser that is already on
// this machine is driven over a pipe, and ffmpeg puts the pictures together: nothing is installed, and nothing leaves the computer.
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const { browsers, which, url, FLAGS } = require('./picture.js');

// A page of w by h, open in the browser: at(t) puts its clock to t seconds, shot() is the picture of that moment as a JPEG.
// calm: as for somebody who asked for less movement, so that a page which starts by itself stands still
async function open(html, w, h, scale = 1, calm = false) {
  const [b] = browsers(); if (!b) return null;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), page = path.join(tmp, 'page.html'); fs.writeFileSync(page, html);
  const p = spawn(b, [...FLAGS, `--user-data-dir=${path.join(tmp, 'profile')}`, '--remote-debugging-pipe', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] }), [, , , to, from] = p.stdio, wait = new Map();
  let no = 0, rest = Buffer.alloc(0), gone = null;
  const end = e => { gone ||= e; for (const [, x] of wait) x[1](gone); wait.clear(); };
  p.on('error', end); p.on('exit', () => end(new Error('The browser closed by itself.'))); to.on('error', end);
  from.on('data', d => { rest = Buffer.concat([rest, d]); for (let i; (i = rest.indexOf(0)) >= 0; rest = rest.subarray(i + 1)) { const m = JSON.parse(rest.subarray(0, i)), x = m.id && wait.get(m.id); if (x) { wait.delete(m.id); m.error ? x[1](new Error(m.error.message)) : x[0](m.result); } } });
  let session; const ask = (method, params = {}) => new Promise((ok, no_) => { if (gone) return no_(gone); wait.set(++no, [ok, no_]); to.write(JSON.stringify({ id: no, method, params, ...(session ? { sessionId: session } : {}) }) + '\0'); });
  const run = async expression => { const r = await ask('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const close = async () => { p.removeAllListeners('exit'); const over = new Promise(r => p.once('exit', r)); ask('Browser.close').catch(() => {}); const t = setTimeout(() => p.kill('SIGKILL'), 3000); await over; clearTimeout(t); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); };
  try {
    const { targetId } = await ask('Target.createTarget', { url: 'about:blank' }); session = (await ask('Target.attachToTarget', { targetId, flatten: true })).sessionId;
    await ask('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false }); await ask('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: calm ? 'reduce' : 'no-preference' }] });
    await ask('Page.enable'); await ask('Page.navigate', { url: url(page) });
    for (let i = 0; !(await run('location.protocol === "file:" && document.readyState === "complete" && document.fonts.status === "loaded"')); i++) { if (i > 200) throw new Error('The page did not open.'); await new Promise(r => setTimeout(r, 50)); }
    await run('window.LIST = document.getAnimations(); LIST.forEach(a => a.pause()); window.ART = document.querySelector("svg"); if (ART) ART.pauseAnimations(); window.at = t => { for (const a of LIST) a.currentTime = t * 1000; if (ART) ART.setCurrentTime(t); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))); }; 1');
  } catch (e) { await close(); throw e; }
  return { at: t => run(`at(${t})`), run, close, shot: async () => Buffer.from((await ask('Page.captureScreenshot', { format: 'jpeg', quality: 92, optimizeForSpeed: true })).data, 'base64') };
}

const bare = (svg, w, h) => `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;overflow:hidden}body>svg{display:block;width:${w}px;height:${h}px}</style>${svg}`;
const size = svg => svg.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).map(Number);

// One JPEG for every moment in `times`, on one sheet with `wide` of them in a row, so that whoever made the film can look at all of it.
// frame: [width, height, colour] of a picture that this sheet stands in the middle of
async function sheet(svg, times, to, { wide = 5, across = 1950, gap = 12, frame } = {}) {
  const [w, h] = size(svg), one = await open(bare(svg, w, h), w, h); if (!one) return null;
  const list = []; try { for (const t of times) { await one.at(t); list.push((await one.shot()).toString('base64')); } } finally { await one.close(); }
  const n = Math.min(wide, list.length), each = Math.floor((across - gap * (wide - 1)) / wide), W = n * each + gap * (n - 1), rows = Math.ceil(list.length / n), H = rows * Math.round(each * h / w) + gap * (rows - 1);
  const [fw, fh, back] = frame || [W, H, '#fff'], all = await open(`<!DOCTYPE html><body style="margin:0;height:${fh}px;background:${back};display:grid;place-content:center;grid-template-columns:repeat(${n},${each}px);gap:${gap}px">${list.map(x => `<img style="width:${each}px;display:block" src="data:image/jpeg;base64,${x}">`).join('')}`, fw, fh);
  try { await all.at(0); fs.writeFileSync(to, await all.shot()); } finally { await all.close(); }
  return path.resolve(to);
}

// The whole film as an .mp4. `rests` are the stretches [from, to] in which nothing moves: one picture is enough for each of them.
async function video(svg, seconds, to, { fps = 30, scale = 2, rests = [], says = () => {} } = {}) {
  const ff = which('ffmpeg'); if (!ff) return null;
  const [w, h] = size(svg), page = await open(bare(svg, w, h), w, h, scale); if (!page) return null;
  const p = spawn(ff, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.resolve(to)], { stdio: ['pipe', 'ignore', 'pipe'] }), N = Math.floor(seconds * fps);
  let err = '', last = null, kept = -1; p.stderr.on('data', d => { err += d; }); p.stdin.on('error', () => {});
  const over = new Promise((ok, no) => { p.on('error', no); p.on('exit', c => (c ? no(new Error(`ffmpeg: ${err.trim().split('\n')[0]}`)) : ok())); }), ended = over.catch(() => {});
  try {
    for (let i = 0; i < N && p.exitCode == null; i++) {
      const t = i / fps, rest = rests.findIndex(([a, b]) => t >= a && t <= b);
      if (rest < 0 || rest !== kept) { await page.at(t); last = await page.shot(); } kept = rest;
      if (!p.stdin.write(last)) await Promise.race([new Promise(r => p.stdin.once('drain', r)), ended]);
      if (i % (fps * 5) === 0) says(t, seconds);
    }
  } finally { p.stdin.end(); await page.close(); }
  await over; return path.resolve(to);
}
module.exports = { open, sheet, video };
