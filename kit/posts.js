#!/usr/bin/env node
/* The films of the examples as videos for posts: every examples/<name>/film.json, with a last picture that says where to find Flowform.
   node kit/posts.js out/posts [name …]     writes <name>.mp4, 1080 x 1350 without sound, and <name>.jpg, the last picture of it. A film
                                            takes more than a minute, and needs a browser and ffmpeg */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), kit = path.join(root, 'plugins/flowform/skills/flowform/scripts/kit');
const { film, check } = require(path.join(kit, 'film.js')), { read } = require(path.join(kit, 'read.js')), { sheet, video } = require(path.join(kit, 'camera.js'));
const [to = 'out/posts', ...only] = process.argv.slice(2), at = (n, f) => path.join(root, 'examples', n, f), names = only.length ? only : fs.readdirSync(path.join(root, 'examples')).filter(n => fs.existsSync(at(n, 'film.json')));
// what stands below the last picture, in the language of the call. No native speaker has checked the Spanish and the Hebrew
const LAST = {
  en: { end: ['Your AI agent draws the map from the call.', 'And writes what comes next: {} questions to send, a proposal, one page.'], free: 'Free and open source' },
  es: { end: ['Tu agente de IA dibuja el mapa a partir de la llamada.', 'Y escribe lo que sigue: {} preguntas para enviar, una propuesta, una página.'], free: 'Gratis y de código abierto' },
  he: { end: ['סוכן ה-AI שלכם מצייר את המפה מתוך השיחה.', 'וכותב את ההמשך: {} שאלות לשליחה, הצעה ועמוד אחד.'], free: 'חינם ובקוד פתוח' },
};
const last = (n, g) => { const { end, free } = LAST[g.language] || LAST.en, asked = (fs.readFileSync(at(n, 'message.md'), 'utf8').match(/^\d+\. /gm) || []).length; return { end: end.map(t => t.replace('{}', asked)), credit: ['github.com/orr-fieldspan/flowform', free] }; };

(async () => {
  fs.mkdirSync(to, { recursive: true });
  for (const n of names) {
    const m = read(at(n, 'today.flow')), script = JSON.parse(fs.readFileSync(at(n, 'film.json'), 'utf8')), wrong = check(m, script, fs.readFileSync(at(n, 'call.md'), 'utf8')), begin = Date.now();
    if (wrong.length) throw new Error(`examples/${n}/film.json: ${wrong[0].text}`);
    const f = film(m, { ...last(n, m.g), ...script }), file = path.join(to, n);
    if (!await video(f.svg, f.T, file + '.mp4', f)) throw new Error('That needs a browser and ffmpeg on this computer.');
    await sheet(f.svg, [f.T - 2], file + '.jpg', { across: 1080, wide: 1, gap: 0 });
    console.log(`${file}.mp4  ${Math.round(f.T)} seconds, ${(fs.statSync(file + '.mp4').size / 1e6).toFixed(1)} MB, recorded in ${Math.round((Date.now() - begin) / 1000)} seconds`);
  }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
