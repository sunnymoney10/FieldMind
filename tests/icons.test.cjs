// The app's icons and the design-system SVGs are the same set. Every icon key the app uses exists.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('fs'),path=require('path');const {app,html}=require('./harness.cjs');
const DIR=path.join(__dirname,'../design-system/assets/Icons');
test('design-system icons match the app set',()=>{
  const fmi=JSON.parse(app().run('JSON.stringify(FMI)'));
  for(const [k,v] of Object.entries(fmi)){
    const f=path.join(DIR,k.replace(/_/g,'-')+'.svg'); assert.ok(fs.existsSync(f),'missing '+f);
    assert.ok(fs.readFileSync(f,'utf8').includes(v),'out of step: '+k);
  }
  assert.equal(fs.readdirSync(DIR).filter(f=>f.endsWith('.svg')).length,Object.keys(fmi).length);
});
test('every fmIcon and FMI name used in the app exists',()=>{
  const fmi=JSON.parse(app().run('JSON.stringify(FMI)'));
  const used=new Set([...html.matchAll(/fmIcon\("([a-z_]+)"/g),...html.matchAll(/FMI\.([a-z_]+)/g)].map(m=>m[1]));
  for(const k of used) assert.ok(fmi[k],'unknown icon '+k);
  assert.ok(!/sparkle|spark:/.test(html.match(/const KC_ICON=\{[^}]*\}/)[0]),'no sparkle icons');
});
