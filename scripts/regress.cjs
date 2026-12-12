#!/usr/bin/env node
// npm run regress: run every registered feature's tests in order (the rep-day sequence first) and print one line
// per feature, so a regression reads as "Business pins by kind: FAIL" rather than a wall of test output.
const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const R=path.join(__dirname,'..');
const reg=JSON.parse(fs.readFileSync(path.join(R,'tests/regression/features.json'),'utf8'));
const files=[...new Set(reg.features.map(f=>f.file))];
const run=spawnSync(process.execPath,['--experimental-test-isolation=none','--test','--test-reporter=tap',...files],{cwd:R,encoding:'utf8',env:process.env,maxBuffer:64<<20});
const out=(run.stdout||'')+(run.stderr||'');
const lines=out.split('\n'), results=[];
for(const l of lines){ const m=l.match(/^\s*(not ok|ok) \d+ - (.*)$/); if(m) results.push({ok:m[1]==='ok', title:m[2]}); }
const whole=file=>spawnSync(process.execPath,['--experimental-test-isolation=none','--test',file],{cwd:R,env:process.env,stdio:'ignore'}).status===0;
let bad=0;
for(const f of reg.features){
  const hits=f.test?results.filter(r=>r.title.includes(f.test)):[];
  const ok=f.test?hits.length>0 && hits.every(h=>h.ok):whole(f.file); // no title: the whole file must pass
  if(!ok) bad++;
  console.log(`${ok?'PASS':'FAIL'}  ${f.area.padEnd(10)} ${f.what}${f.from?`  (${f.from})`:''}`);
}
console.log(`\n${reg.features.length-bad}/${reg.features.length} features hold${bad?`; ${bad} regressed`:''}.`);
if(bad||run.status!==0){ if(bad===0) console.log(out.split('\n').filter(l=>/^\s*not ok/.test(l)).join('\n')); process.exit(1); }
