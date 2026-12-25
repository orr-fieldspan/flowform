// Colours of a map as CSS variables, for a light and a dark page. A page can set any of them on a parent element.
// Words and lines are ink. Only two kinds of line have a colour of their own: instructions (ask) and data. Green marks what is
// new or done, red what is lost. All other colour belongs to the pieces.
const LIGHT = {
  sheet: '#fdfdfd', stage: '#e9edfc', stage2: '#f5f7ff', 'stage-side': '#bcc5ef', 'stage-line': '#d3daf6', floor: '#f7f7f6', floor2: '#eff1f3', floor3: '#e2e6ec', glow: '#ffffff', shade: '#1b1f36',
  card: '#ffffff', card2: '#f6f7fa', side: '#d9dee9', side2: '#b7bfd0', edge: '#dde1e9', line: '#dfe2e8', bed: '#f3f4f5',
  ink: '#16171d', mute: '#5b606e', flow: '#20222c', flow2: '#4a5062', flow3: '#747b8e', ask: '#3a46dc', data: '#985d06', wait: '#6d6a64',
  person: '#b8391c', agent: '#3a46dc', model: '#0b7467', system: '#565a68', store: '#8a5706', book: '#8a4b1c', outside: '#4f5d76',
  cloud: '#e3eaf3', 'cloud-ink': '#2b5f8e', local: '#e9e9e6', 'local-ink': '#5f5c53', theirs: '#e4e6ee', 'theirs-ink': '#4a5878',
  road: '#6b7590', 'road-side': '#4a536c', 'road-low': '#a9b0c2', 'road-low-side': '#858da3', 'road-mark': '#ffffff', strip: '#d3d8e4', chip: '#eceff5', 'added-side': '#0a5227',
  added: '#15803d', changed: '#1f5fd0', same: '#747b8e', removed: '#6f7687', lost: '#c52b1c', drill: '#4f46e5',
};
const DARK = {
  sheet: '#20232e', stage: '#1e2341', stage2: '#293058', 'stage-side': '#39427a', 'stage-line': '#3d477e', floor: '#1b1e28', floor2: '#13151d', floor3: '#0b0c11', glow: '#2f3449', shade: '#000000',
  card: '#353b53', card2: '#2d3247', side: '#5c6690', side2: '#20243a', edge: '#5a6284', line: '#2f3342', bed: '#151720',
  ink: '#f3f4f8', mute: '#adb2c3', flow: '#e3e7f5', flow2: '#a9b0c8', flow3: '#7e86a2', ask: '#9aa5ff', data: '#e3a63f', wait: '#a09c94',
  person: '#ff9b7f', agent: '#a0aaff', model: '#4fd0be', system: '#b4b9c7', store: '#f0bd4f', book: '#e2a672', outside: '#a9b6c8',
  cloud: '#10151f', 'cloud-ink': '#8fbfe8', local: '#121317', 'local-ink': '#b9b4a8', theirs: '#11131c', 'theirs-ink': '#aab7d6',
  road: '#66709a', 'road-side': '#363d5c', 'road-low': '#393f56', 'road-low-side': '#1f2334', 'road-mark': '#e6eaf7', strip: '#434a63', chip: '#464d6b', 'added-side': '#22804a',
  added: '#4fce83', changed: '#8db4ff', same: '#69708a', removed: '#8b92a8', lost: '#ff8171', drill: '#9a94ff',
};
const list = t => Object.entries(t).map(([k, v]) => `--${k}:${v}`).join(';');
// 'auto' follows the reader's system; light and dark are fixed
const css = (theme, at = '.ff') => theme === 'auto' ? `${at}{${list(LIGHT)}}@media(prefers-color-scheme:dark){${at}{${list(DARK)}}}` : `${at}{${list(theme === 'dark' ? DARK : LIGHT)}}`;
// Many programs that open an SVG (slides, design tools, printers) do not know CSS variables, so a file gets the colours themselves.
// With 'auto' it gets the light ones, and rules that swap each of them on a dark screen.
function flat(svg, theme) {
  const t = theme === 'dark' ? DARK : { ...LIGHT }, used = new Set([...svg.matchAll(/="var\(--([\w-]+)\)"/g)].map(m => m[1])); let dark = '';
  if (theme === 'auto') {
    // a rule finds its elements by their colour, so no two names may share one with each other or with a piece
    const taken = new Set((svg.match(/#[0-9a-f]{6}\b/gi) || []).map(c => c.toLowerCase()));
    for (const k of used) if (t[k]) {
      let v = parseInt(t[k].slice(1), 16); while (taken.has('#' + v.toString(16).padStart(6, '0'))) v += v & 255 ? -1 : 1;
      t[k] = '#' + v.toString(16).padStart(6, '0'); taken.add(t[k]);
      for (const p of ['fill', 'stroke', 'stop-color', 'flood-color']) if (svg.includes(`${p}="var(--${k})"`)) dark += `[${p}="${t[k]}"]{${p}:${DARK[k]}}`;
    }
  }
  return svg.replace(/="var\(--([\w-]+)\)"/g, (m, k) => (t[k] ? `="${t[k]}"` : m)).replace(/(<style>)((?:@font-face\{[^}]*\})?)\.ff[\w-]*\{--[^}]*\}(@media\(prefers-color-scheme:dark\)\{\.ff[\w-]*\{[^}]*\}\})?/, `$1$2${dark ? `@media(prefers-color-scheme:dark){${dark}}` : ''}`);
}
module.exports = { LIGHT, DARK, css, flat };
