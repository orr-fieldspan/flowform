// Flowform text form: .flow -> { title, state, volume, unit, source, baseline, zones, nodes, links }
const KINDS = ['person', 'role', 'agent', 'model', 'supervisor', 'system', 'store', 'knowledge', 'external', 'item', 'resource', 'queue', 'pool', 'trigger', 'step', 'gate', 'end'];
// verb -> link type
const VERBS = {
  '->': 'hand', hands: 'hand', starts: 'event', waits: 'wait',
  runs: 'runs', calls: 'calls', assigns: 'assigns', asks: 'asks',
  escalates: 'escalate', pays: 'money', checks: 'checks',
  reads: 'reads', writes: 'writes', back: 'rework',
};
const HEADERS = ['title', 'state', 'volume', 'unit', 'source', 'baseline'];
// Link types that move the run forward. Reads and writes are data access; back is rework.
const FLOW = ['hand', 'event', 'wait', 'runs', 'calls', 'assigns', 'asks', 'escalate', 'money'];
const DATA = ['reads', 'writes'];

// key: value pairs. A value is "quoted" or runs until the next key.
function attrs(s, raw) {
  const o = {};
  s = (s || '').trim();
  while (s) {
    const k = s.match(/^([\w-]+):\s*/);
    if (!k) throw new Error(`flowform: cannot read "${s}" in: ${raw.trim()}`);
    s = s.slice(k[0].length);
    const v = s.match(/^"([^"]*)"\s*/) || s.match(/^(.*?)(?:\s+(?=[\w-]+:(?:\s|$))|$)/);
    if (!v[1].trim()) throw new Error(`flowform: "${k[1]}:" has no value (quote values that contain a colon) in: ${raw.trim()}`);
    o[k[1]] = v[1].trim();
    s = s.slice(v[0].length).trim();
  }
  return o;
}

// Drop a # comment, but not a # inside quotes or a colour such as #0f766e.
const uncomment = line => line.replace(/^\s*#.*$/, '').replace(/^((?:[^"]|"[^"]*")*?)\s#(\s.*)?$/, '$1').trim();

// Strict by default: the first line it cannot read stops it. An editor passes an `errors` array instead; lines that
// cannot be read are then skipped and listed as { line, text }. Every zone, node and link carries the `line` it came from.
function parse(text, errors) {
  const g = { title: '', zones: [], nodes: [], links: [] };
  const verbs = Object.keys(VERBS).join('|');
  const fail = (line, e) => { if (!errors) throw e; errors.push({ line, text: e.message.replace(/^flowform: /, '') }); };
  const read = (raw, no) => {
    const line = uncomment(raw);
    if (!line) return;
    let m;
    if ((m = line.match(/^(\w+):\s*(.+)$/)) && HEADERS.includes(m[1])) { g[m[1]] = m[2].replace(/^"(.*)"$/, '$1'); return; }
    if ((m = line.match(/^zone\s+(\w+)\s+"([^"]+)"\s*(.*)$/))) { g.zones.push({ id: m[1], name: m[2], ...attrs(m[3], raw), line: no }); return; }
    if ((m = line.match(/^(\w+)\s+(\w+)\s+"([^"]+)"\s*(.*)$/)) && KINDS.includes(m[1])) {
      const a = attrs(m[4], raw);
      if (a.at && !(/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(a.at) && a.at.split(',').every(v => Math.abs(v) <= 60))) throw new Error(`flowform: "at: ${a.at}" is not a place; write column,row such as at: 2,0`);
      if (g.nodes.some(n => n.id === m[2])) throw new Error(`flowform: "${m[2]}" is declared twice`);
      g.nodes.push({ id: m[2], kind: m[1], name: m[3], a, line: no }); return;
    }
    if ((m = line.match(new RegExp(`^(\\w+)\\s+(${verbs})\\s+(\\w+)\\s*(?:"([^"]*)")?\\s*(.*)$`)))) {
      g.links.push({ from: m[1], type: VERBS[m[2]], to: m[3], label: m[4] || '', a: attrs(m[5], raw), line: no });
      return;
    }
    throw new Error('flowform: cannot read line: ' + raw.trim());
  };
  (text || '').split('\n').forEach((raw, i) => { try { read(raw, i + 1); } catch (e) { fail(i + 1, e); } });
  const ids = new Set(g.nodes.map(n => n.id));
  const known = (id, what, line) => { if (!id || ids.has(id)) return true; fail(line, new Error(`flowform: ${what} names unknown actor "${id}"`)); return false; };
  g.links = g.links.filter(l => [known(l.from, 'link', l.line), known(l.to, 'link', l.line), known(l.a.via, 'via:', l.line)].every(Boolean));
  for (const n of g.nodes) if (!known(n.a.by, `by: on "${n.id}"`, n.line)) delete n.a.by;
  return g;
}

const linkKey = l => `${l.from}|${l.type}|${l.to}`;
module.exports = { parse, attrs, uncomment, linkKey, KINDS, VERBS, HEADERS, FLOW, DATA };
