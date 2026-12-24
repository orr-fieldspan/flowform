#!/usr/bin/env node
// usage: node tools/validate.js file.yaml|file.json ...   checks documents against schema/flowform.schema.json
const fs=require('fs'),path=require('path'),yaml=require('js-yaml'),Ajv=require('ajv/dist/2020'),fmt=require('ajv-formats');
const ajv=new Ajv({allErrors:true,strict:false});fmt(ajv);
const check=ajv.compile(JSON.parse(fs.readFileSync(path.join(__dirname,'../schema/flowform.schema.json'),'utf8')));
let bad=0;
for(const f of process.argv.slice(2)){
  const doc=yaml.load(fs.readFileSync(f,'utf8'),{schema:yaml.JSON_SCHEMA});
  if(check(doc)){console.log('ok   '+f);continue}
  bad++;console.log('FAIL '+f);for(const e of check.errors)console.log('     '+(e.instancePath||'/')+' '+e.message);
}
process.exit(bad?1:0);
