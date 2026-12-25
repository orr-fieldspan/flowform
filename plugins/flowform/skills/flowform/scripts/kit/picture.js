// .svg to .png, so that whoever wrote the map can look at it. Uses the browser that is already on the machine, or an SVG converter.
// Returns the path of the picture, or null when there is nothing here that can draw one.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const has = f => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const which = n => (process.env.PATH || '').split(path.delimiter).flatMap(d => (process.platform === 'win32' ? ['.exe', '.cmd'] : ['']).map(x => path.join(d, n + x))).find(has);

function browsers() {
  const home = os.homedir(), pf = [process.env['ProgramFiles'], process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean), out = [process.env.CHROME];
  for (const a of ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser']) for (const d of ['/Applications', path.join(home, 'Applications')]) out.push(`${d}/${a}.app/Contents/MacOS/${a}`);
  for (const d of pf) out.push(path.join(d, 'Google/Chrome/Application/chrome.exe'), path.join(d, 'Microsoft/Edge/Application/msedge.exe'), path.join(d, 'BraveSoftware/Brave-Browser/Application/brave.exe'));
  for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser', 'chrome']) out.push(which(n));
  for (const root of [process.env.PLAYWRIGHT_BROWSERS_PATH, '/opt/pw-browsers', path.join(home, '.cache/ms-playwright'), path.join(home, 'Library/Caches/ms-playwright'), path.join(process.env.LOCALAPPDATA || '', 'ms-playwright')].filter(Boolean)) {
    let dirs = []; try { dirs = fs.readdirSync(root).filter(d => /^chromium/.test(d)).sort().reverse(); } catch { /* none here */ }
    for (const d of dirs) for (const b of ['', 'chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-linux/headless_shell', 'chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-win/chrome.exe']) out.push(path.join(root, d, b));
  }
  return [...new Set(out.filter(f => f && has(f)))];
}

// Fonts close in width to the one the map is laid out for, so that words do not seem to overlap when it is missing.
const FONTS = '"Hanken Grotesk","Inter","Liberation Sans",Arial,Helvetica,system-ui,sans-serif';
const still = svg => svg.replace(/<circle[^>]*class="anim"[^>]*>[\s\S]*?<\/circle>/g, '').replace(/("Hanken Grotesk"),\s*system-ui,\s*sans-serif/g, FONTS);
// converters that know no CSS variables get the values written in
function plain(svg) {
  const v = Object.fromEntries([...svg.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)].map(m => [m[1], m[2].trim()]));
  return still(svg).replace(/var\((--[\w-]+)(?:,[^)]*)?\)/g, (m, k) => v[k] || m).replace(/font-family:[^}]*}/, 'font-family:"Liberation Sans",Arial,Helvetica,sans-serif}');
}

// The browser draws what is on the disk and reaches no network, so a client's map stays on this machine.
const OFFLINE = ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND', '--disable-background-networking', '--disable-component-update', '--disable-domain-reliability', '--disable-client-side-phishing-detection', '--disable-default-apps', '--disable-sync', '--no-pings', '--disable-features=OptimizationHints,MediaRouter,Translate'];
const url = f => 'file://' + (process.platform === 'win32' ? '/' : '') + f.replace(/\\/g, '/');
const FLAGS = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions', ...OFFLINE, ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-dev-shm-usage'] : [])];
const chrome = (b, tmp, ...more) => spawnSync(b, [...FLAGS, '--force-prefers-reduced-motion', `--user-data-dir=${path.join(tmp, 'profile')}`, '--virtual-time-budget=1500', ...more], { timeout: 45000, encoding: 'utf8', maxBuffer: 1 << 28 });
function shoot(page, png, w, h, scale, tmp) {
  const fresh = () => { try { return fs.statSync(png).size > 1000; } catch { return false; } };
  for (const b of browsers().slice(0, 3)) {
    chrome(b, tmp, `--force-device-scale-factor=${scale}`, `--window-size=${w},${h}`, `--screenshot=${png}`, url(page));
    if (fresh()) return true;
  }
  return false;
}
// how tall a page is when all of it is shown
function height(html, w, h, tmp) {
  const page = path.join(tmp, 'tall.html'), [b] = browsers(); if (!b) return h;
  fs.writeFileSync(page, fs.readFileSync(html, 'utf8') + '<script>document.documentElement.dataset.tall=Math.ceil(document.body.getBoundingClientRect().height)</script>');
  const m = (chrome(b, tmp, `--window-size=${w},${h}`, '--dump-dom', url(page)).stdout || '').match(/<html[^>]*data-tall="(\d+)"/); return m ? Math.min(6000, Math.max(h, +m[1])) : h;
}
const scratch = f => { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')); try { return f(tmp); } finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }); } };

// the top of a page, as large as it is asked for
const view = (html, png, w, h) => { png = path.resolve(png); fs.rmSync(png, { force: true }); return scratch(tmp => (shoot(path.resolve(html), png, w, h, 1, tmp) ? png : null)); };
// the page for the client on a laptop, from top to bottom
const pagePicture = (html, png, { scale = 1 } = {}) => { png = path.resolve(png); html = path.resolve(html); fs.rmSync(png, { force: true }); return scratch(tmp => (shoot(html, png, 1280, height(html, 1280, 900, tmp), scale, tmp) ? png : null)); };
// the same page on paper, as a file that every phone and mail program can open
const pdf = (html, to) => {
  to = path.resolve(to); fs.rmSync(to, { force: true });
  return scratch(tmp => { for (const b of browsers().slice(0, 3)) { chrome(b, tmp, '--no-pdf-header-footer', '--print-to-pdf-no-header', `--print-to-pdf=${to}`, url(path.resolve(html))); if (has(to) && fs.statSync(to).size > 1000) return to; } return null; });
};

function picture(svg, png, { scale = 1 } = {}) {
  const [w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).map(Number), fresh = () => { try { return fs.statSync(png).size > 1000; } catch { return false; } };
  png = path.resolve(png); fs.rmSync(png, { force: true });
  return scratch(tmp => {
    const page = path.join(tmp, 'map.html'), flat = path.join(tmp, 'map.svg'), W = String(Math.round(w * scale));
    fs.writeFileSync(page, `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;background:#fff}svg{display:block}</style>${still(svg)}`);
    if (shoot(page, png, w, h, scale, tmp)) return png;
    fs.writeFileSync(flat, plain(svg));
    for (const [c, a] of [['rsvg-convert', ['-w', W, flat, '-o', png]], ['resvg', ['-w', W, flat, png]], ['inkscape', [flat, '-w', W, '-o', png]], ['magick', ['-density', '96', flat, png]], ['python3', ['-c', 'import sys,cairosvg;cairosvg.svg2png(url=sys.argv[1],write_to=sys.argv[2],output_width=int(sys.argv[3]))', flat, png, W]]]) {
      if (!which(c)) continue;
      spawnSync(c, a, { timeout: 45000, stdio: 'ignore' });
      if (fresh()) return png;
    }
    return null;
  });
}
module.exports = { picture, pagePicture, pdf, view, browsers, which, url, FLAGS };
