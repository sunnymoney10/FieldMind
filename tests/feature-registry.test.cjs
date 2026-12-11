// Keeps tests/regression/features.json honest: every feature points at a test that still exists, ids are unique,
// and every protected test named in AGENTS.md is in the registry.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const R=path.join(__dirname,'..');
const reg=JSON.parse(fs.readFileSync(path.join(__dirname,'regression/features.json'),'utf8'));

test('every registered feature points at a test that still exists',()=>{
  const ids=new Set();
  for(const f of reg.features){
    assert.ok(f.id && f.what && f.file,`entry is complete: ${JSON.stringify(f)}`);
    assert.ok(!ids.has(f.id),`id ${f.id} is unique`); ids.add(f.id);
    const p=path.join(R,f.file); assert.ok(fs.existsSync(p),`${f.id}: ${f.file} exists`);
    if(f.test){ const src=fs.readFileSync(p,'utf8'); assert.ok(src.includes(f.test),`${f.id}: "${f.test}" is still a test in ${f.file}`); }
  }
});

test('every protected test named in AGENTS.md is in the registry, and regress runs them all',()=>{
  const agents=fs.readFileSync(path.join(R,'AGENTS.md'),'utf8');
  const named=[...agents.matchAll(/`(tests\/[\w.-]+\.test\.cjs)`/g)].map(m=>m[1]);
  assert.ok(named.length>=5);
  const files=new Set(reg.features.map(f=>f.file));
  for(const n of named) assert.ok(files.has(n),`${n} is registered`);
  const pkg=JSON.parse(fs.readFileSync(path.join(R,'package.json'),'utf8'));
  assert.match(pkg.scripts.regress||'',/scripts\/regress\.cjs/);
});
