// Legal guardrails that code changes could quietly undo. See docs/legal-precautions.md.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..'), read=f=>fs.readFileSync(path.join(R,f),'utf8');
const html=read('index.html'), sw=read('sw.js'), terms=read('terms.html'), privacy=read('privacy.html');
test('no fonts from Google or any third-party font CDN: fonts load from the app',()=>{
  for(const [name,src] of [['index.html',html],['sw.js',sw],['terms.html',terms],['privacy.html',privacy]])
    assert.doesNotMatch(src,/fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|fonts\.bunny\.net/,name);
  for(const m of html.matchAll(/@font-face\s*{[^}]*src:\s*url\(([^)]+)\)/g)) assert.match(m[1],/^["']?(\.\/)?vendor\/fonts\//,'font served from vendor/fonts: '+m[1]);
});
test('every Nominatim request goes through the shared one-per-second queue',()=>{
  const direct=[...html.matchAll(/(?<![A-Za-z_])fetch\(\s*[`"']https:\/\/nominatim\.openstreetmap\.org/g)];
  assert.equal(direct.length,0,'call nominatimFetch, not fetch, for Nominatim');
  assert.match(html,/function nominatimFetch\(url, opts=\{\}\)\{[\s\S]{0,600}_nomNext=Date\.now\(\)\+1100/,'spaced at least 1.1 s apart');
});
test('Terms and Privacy versions match what the app asks reps to accept',()=>{
  const v=html.match(/const LEGAL = \{terms:"([\d-]+)", privacy:"([\d-]+)"\}/); assert.ok(v,'LEGAL constant');
  assert.match(terms,new RegExp('Version '+v[1])); assert.match(privacy,new RegExp('Version '+v[2]));
});
test('Terms keep the independence, safety, records and messaging lines',()=>{
  assert.match(terms,/not made, endorsed or operated by Duke Energy, Itron/);
  assert.match(terms,/trademarks of their owners/);
  assert.match(terms,/Don't use FieldMind while driving/);
  assert.match(terms,/not an official timekeeping, payroll or tax record/);
  assert.match(terms,/Get the business's permission before texting/);
});
test('no outside studio names in the app or the design docs',()=>{
  const files=['index.html','AGENTS.md',...fs.readdirSync(path.join(R,'design-system')).filter(f=>f.endsWith('.md')).map(f=>'design-system/'+f)];
  for(const f of files) assert.doesNotMatch(read(f),/rondesignlab|ron design lab/i,f);
});
