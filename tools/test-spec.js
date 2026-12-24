// SPEC.md, the schema and the tools have to say the same: node tools/test-spec.js
// With --write, the tables in SPEC.md and the text map on docs/spec.html are made again from the code.
const assert = require('assert/strict'), fs = require('fs'), path = require('path');
const { KINDS, ACTORS, VERBS, HEADERS, KEYS, parse } = require('./parse.js'), L = require('./language.js'), { model } = require('./model.js'), { check } = require('./check.js'), { run } = require('./time.js');
const at = f => path.join(__dirname, '..', f), read = f => fs.readFileSync(at(f), 'utf8'), schema = JSON.parse(read('schema/flowform.schema.json')), $ = schema.$defs, write = process.argv.includes('--write');

// a table in SPEC.md is known by its first line
const inSpec = (spec, table) => { const from = spec.indexOf(table.split('\n')[0]); return from < 0 ? null : spec.slice(from).split('\n\n')[0]; };
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const colour = flow => esc(flow.trimEnd()).split('\n').map(l => l.replace(/"[^"]*"/g, q => `<span class="s">${q}</span>`).replace(new RegExp(`^(${['zone', ...KINDS, ...HEADERS].join('|')})(?=[ :])`), '<span class="k">$1</span>')).join('\n');
const page = html => html.match(/<pre id="t">([\s\S]*?)<\/pre>/)[1];
if (write) {
  let spec = read('SPEC.md'), html = read('docs/spec.html');
  for (const t of Object.values(L.tables())) { const old = inSpec(spec, t); assert(old, `SPEC.md has no table that begins with ${t.split('\n')[0]}`); spec = spec.replace(old, () => t); }
  spec = spec.replace(/```yaml\n[\s\S]*?```/, () => '```yaml\n' + read('examples/returns.yaml') + '```').replace(/(`examples\/returns\.flow`\):\n```flow\n)[\s\S]*?```/, (m, a) => a + read('examples/returns.flow') + '```');
  html = html.replace(page(html), () => colour(read('examples/returns.flow')));
  fs.writeFileSync(at('SPEC.md'), spec); fs.writeFileSync(at('docs/spec.html'), html);
}

const fields = d => Object.keys(d.properties);
const tests = {
  'the tables in the spec come from the code'() {
    const spec = read('SPEC.md');
    for (const [k, t] of Object.entries(L.tables())) assert.equal(inSpec(spec, t), t, `the table of ${k} in SPEC.md is old; run node tools/test-spec.js --write`);
    assert.equal(page(read('docs/spec.html')), colour(read('examples/returns.flow')), 'the text map on docs/spec.html is old; run node tools/test-spec.js --write');
  },
  'the page about the language leaves nothing out'() {
    assert.deepEqual(Object.keys(L.KINDS).sort(), KINDS.slice().sort()); assert.deepEqual(L.TAKES_PART.slice().sort(), ACTORS.slice().sort()); assert.deepEqual(Object.keys(L.HEADERS).sort(), HEADERS.slice().sort());
    assert.deepEqual(Object.keys(VERBS).filter(v => !L.VERB[v]), ['hands', 'waits'], 'older spellings'); assert.deepEqual(Object.keys(L.VERB).filter(v => !VERBS[v]), []);
    for (const k in KEYS) assert(['rework', 'step'].includes(k) || L.sheet().includes(`\n  ${k}:`), k);
  },
  'its example, and every map in the spec, reads without a mistake'() {
    const g = parse(L.EXAMPLE), found = check({ g, R: run(g) }).filter(x => x.level !== 'note'); assert.deepEqual(found, []);
    for (const [, t] of read('SPEC.md').matchAll(/```flow\n([\s\S]*?)```/g)) parse(t);
  },
  'what the spec names, the schema has'() {
    const spec = read('SPEC.md'), rows = spec.slice(spec.indexOf('| Kind | Meaning'), spec.indexOf('**An agent is one job**')).split('\n').slice(2).filter(Boolean).map(l => l.split('|').map(c => c.trim()));
    assert(rows.length > 10);
    for (const [, kind, , keys] of rows) for (const [, f] of keys.matchAll(/`(\w+)`/g)) assert(fields(kind === 'zone' ? $.zone : $.participant).concat(fields($.holder)).includes(f), `${kind}: ${f}`);
    const steps = spec.slice(spec.indexOf('### 2.3'), spec.indexOf('### 2.4')), known = [...fields($.step), ...fields($.edge), 'handoff', 'any', 'a', 'b', 'end', 'gate', 'review', 'procedure', 'nobody', 'unknown', 'dropped'];
    for (const [, f] of steps.matchAll(/`(\w+)`/g)) assert(known.includes(f), `section 2.3: ${f}`);
  },
  'what the text form can say, the model can say too'() {
    const same = { role: 'description', review: 'verify', p: 'share', rework: 'share', api: 'interface', step: 'verify', data: 'data_classes' }, view = fields($.view);
    const places = { node: ['participant', 'step', 'trigger'], actor: ['participant'], agent: ['participant'], arrow: ['edge'], back: ['edge'], zone: ['zone'], step: ['step'], gate: ['step'], end: ['step'] }, late = ['review', 'ct', 'wait', 'times', 'parallel', 'people', 'batch', 'cost', 'source'];
    for (const k in KEYS) for (const w of KEYS[k][0].split(' ')) for (const d of places[w] || ['participant']) {
      if (d === 'trigger' && late.includes(k)) continue; // a trigger does no work
      assert(view.includes(k) || fields($[d]).includes(same[k] || k), `${k} on ${w}: ${d}`);
    }
    for (const k of KINDS) assert($.participant.properties.kind.enum.includes(k) || ['trigger', 'step', 'gate', 'end'].includes(k), k);
    for (const t of new Set(Object.values(VERBS))) assert($.edge.properties.type.enum.includes({ hand: 'handoff', event: 'trigger', wait: 'handoff' }[t] || t), t);
  },
  'a document that claims a profile holds what the profile asks for'() {
    const { claims } = require('./claims.js'), step = { id: 'plan', type: 'do', ct: '20m' }, d = more => ({ profiles: ['improvement'], state: 'as-is', unit: 'order', procedures: { p: { steps: [step] } }, ...more });
    assert.deepEqual(claims(d()).missing, ['improvement: the ct of plan has no source and is not marked as a guess']);
    for (const ct of ['20m?', 'unknown', { value: '20m', source: 'owner' }]) assert.deepEqual(claims(d({ procedures: { p: { steps: [{ ...step, ct }] } } })).missing, []);
    assert.deepEqual(claims(d({ source: 'interview' })).missing, []); assert.deepEqual(claims({ profiles: ['voice'] }), { missing: [], open: ['voice'] });
    const a = claims({ profiles: ['assurance'], assurance: { owner: 'role:x', risk_class: 'limited' }, participants: { helper: { kind: 'agent', model: 'm' }, m: { kind: 'model' } } }).missing.join('\n');
    for (const t of [/no subprocessors/, /not signed/, /no role can stop/, /model m is not pinned/, /helper has no route with a fallback/]) assert.match(a, t);
  },
  'a text map becomes a document that the schema accepts'() {
    let Ajv, formats; try { Ajv = require('ajv/dist/2020'); formats = require('ajv-formats'); } catch { return; } // npm install brings the validator
    const ajv = new Ajv({ allErrors: true, strict: false }); formats(ajv); const ok = ajv.compile(schema);
    const maps = [L.EXAMPLE, ...fs.readdirSync(at('examples'), { recursive: true }).filter(f => f.endsWith('.flow')).map(f => read('examples/' + f))]; assert(maps.length > 5);
    for (const t of maps) { const d = model(parse(t)); assert(ok(d), `${d.title}: ${ajv.errorsText(ok.errors)}`); assert.equal(d.edges.length, parse(t).links.length); }
  },
};
let failed = 0;
for (const [name, f] of Object.entries(tests)) { try { f(); console.log('ok   ' + name); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } }
process.exit(failed ? 1 : 0);
