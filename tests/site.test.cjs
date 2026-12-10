// The deploy publishes only the files listed in .github/workflows/deploy.yml. Every file the app, its service worker,
// manifest and legal pages load must be on that list, or the live site breaks.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..');const read=f=>fs.readFileSync(path.join(R,f),'utf8');
test('the published site holds every file the app loads',()=>{
  const step=read('.github/workflows/deploy.yml').match(/- name: Assemble the site\n\s+run: \|\n([\s\S]*?)\n\s+- uses/)[1];
  const files=[...step.matchAll(/^\s*cp (?:-r )?(.+?) _site\/$/gm)].flatMap(m=>m[1].split(/\s+/));
  const published=f=>files.some(x=>f===x || f.startsWith(x.replace(/\/?$/,'/')));
  const pages=['index.html','sw.js','manifest.webmanifest','404.html','privacy.html','terms.html','legal.css'];
  for(const p of pages) assert.ok(published(p),p+' is published');
  const refs=new Set();
  for(const p of pages){ const t=read(p);
    for(const m of t.matchAll(/(?<![\w-])(?:href|src)=["']([^"'#?$:]+)["'?]|["'`](?:\.\/)?((?:icons|vendor)\/[^"'`?$]+)|url\(["']?((?:icons|vendor)\/[^"')?]+)/g)){
      const f=(m[1]||m[2]||m[3]).replace(/^\.\//,''); if(f && f!=='/' && !/^(https?|mailto|tel|data|blob):/.test(f) && f!=='./') refs.add(f); } }
  assert.ok(refs.size>15,'found the app\'s file references');
  for(const f of refs){ assert.ok(fs.existsSync(path.join(R,f)),f+' exists'); assert.ok(published(f),f+' is in the deploy list'); }
});
