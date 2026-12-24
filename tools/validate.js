#!/usr/bin/env node
// usage: node tools/validate.js file.yaml|file.json ...   checks documents against schema/flowform.schema.json, and the profiles they claim
const fs = require('fs'), path = require('path'), yaml = require('js-yaml'), Ajv = require('ajv/dist/2020'), formats = require('ajv-formats'), { claims } = require('./claims.js');
const ajv = new Ajv({ allErrors: true, strict: false }); formats(ajv);
const check = ajv.compile(JSON.parse(fs.readFileSync(path.join(__dirname, '../schema/flowform.schema.json'), 'utf8')));
let bad = 0;
for (const f of process.argv.slice(2)) {
  const doc = yaml.load(fs.readFileSync(f, 'utf8'), { schema: yaml.JSON_SCHEMA }), fits = check(doc), { missing, open } = fits ? claims(doc) : { missing: [], open: [] };
  const wrong = fits ? missing : check.errors.map(e => `${e.instancePath || '/'} ${e.message}`);
  if (wrong.length) bad++;
  console.log(`${wrong.length ? 'FAIL' : 'ok  '} ${f}`); for (const t of wrong) console.log('     ' + t);
  if (open.length) console.log(`     nobody can check the claim to ${open.join(' and ')} yet`);
}
process.exit(bad ? 1 : 0);
