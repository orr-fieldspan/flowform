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
    if (!k) throw new Error(`flowform: cannot read "${s}" in: ${raw}`);
    s = s.slice(k[0].length);
    const v = s.match(/^"([^"]*)"\s*/) || s.match(/^(.*?)(?:\s+(?=[\w-]+:(?:\s|$))|$)/);
    if (!v[1].trim()) throw new Error(`flowform: "${k[1]}:" has no value (quote values that contain a colon) in: ${raw}`);
    o[k[1]] = v[1].trim();
    s = s.slice(v[0].length).trim();
  }
  return o;
}

// Drop a # comment, but not a # inside quotes or a colour such as #0f766e.
const uncomment = line => line.replace(/^\s*#.*$/, '').replace(/^((?:[^"]|"[^"]*")*?)\s#(\s.*)?$/, '$1').trim();

function parse(text) {
  const g = { title: '', zones: [], nodes: [], links: [] };
  const verbs = Object.keys(VERBS).join('|');
  for (const raw of (text || '').split('\n')) {
    const line = uncomment(raw);
    if (!line) continue;
    let m;
    if ((m = line.match(/^(\w+):\s*(.+)$/)) && HEADERS.includes(m[1])) { g[m[1]] = m[2].replace(/^"(.*)"$/, '$1'); continue; }
    if ((m = line.match(/^zone\s+(\w+)\s+"([^"]+)"\s*(.*)$/))) { g.zones.push({ id: m[1], name: m[2], ...attrs(m[3], raw) }); continue; }
    if ((m = line.match(/^(\w+)\s+(\w+)\s+"([^"]+)"\s*(.*)$/)) && KINDS.includes(m[1])) { g.nodes.push({ id: m[2], kind: m[1], name: m[3], a: attrs(m[4], raw) }); continue; }
    if ((m = line.match(new RegExp(`^(\\w+)\\s+(${verbs})\\s+(\\w+)\\s*(?:"([^"]*)")?\\s*(.*)$`)))) {
      g.links.push({ from: m[1], type: VERBS[m[2]], to: m[3], label: m[4] || '', a: attrs(m[5], raw) });
      continue;
    }
    throw new Error('flowform: cannot read line: ' + raw);
  }
  const ids = new Set();
  for (const n of g.nodes) {
    if (ids.has(n.id)) throw new Error(`flowform: "${n.id}" is declared twice`);
    ids.add(n.id);
  }
  const need = (id, what) => { if (id && !ids.has(id)) throw new Error(`flowform: ${what} names unknown actor "${id}"`); };
  for (const l of g.links) { need(l.from, 'link'); need(l.to, 'link'); need(l.a.via, 'via:'); }
  for (const n of g.nodes) need(n.a.by, `by: on "${n.id}"`);
  return g;
}

const linkKey = l => `${l.from}|${l.type}|${l.to}`;
module.exports = { parse, linkKey, KINDS, VERBS, FLOW, DATA };
