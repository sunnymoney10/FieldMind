// One decision-maker, one yes, two enrollments: the funnel shows it instead of a 12% rate over all doors. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('funnel: doors → decision-makers → yes → enrollments, extra locations counted',()=>{
  const a=app(); const now=new Date().toISOString();
  a.run(`startReal(); const v=(r,i)=>({id:'v'+i,at:${JSON.stringify(now)},result:r});
    for(let i=0;i<7;i++){ S.accounts['d'+i]={id:'d'+i,name:'D'+i,addr:i+' A St'}; S.notes['d'+i]={visits:[v('dm_absent',i)]}; }
    S.accounts.y={id:'y',name:'Y',addr:'9 A St'}; S.notes.y={visits:[v('optin',90)]};
    S.accounts.y2={id:'y2',name:'Y2',addr:'10 A St',otherOf:'y'}; S.notes.y2={visits:[v('optin',91)]};`);
  const f=JSON.parse(JSON.stringify(a.run('funnel(todayStr().slice(0,7))')));
  assert.equal(f.doors,8); assert.equal(f.dm,1); assert.equal(f.yes,1); assert.equal(f.enrolled,2);
  assert.equal(f.close,100); assert.equal(f.perYes,2);
  const h=a.run('funnelHtml(todayStr().slice(0,7))');
  assert.match(h,/<b>2<\/b><span>enrolled<\/span><small>100% of talks · \+1 other location<\/small>/,'one yes, two enrollments: the extra location is named');
  assert.doesNotMatch(h,/said yes/,'"said yes" and "enrolled" are not shown as two steps');
});
test('funnel: when every yes is one enrollment, the number appears once',()=>{
  const a=app(); const now=new Date().toISOString();
  a.run(`startReal(); S.accounts.y={id:'y',name:'Y',addr:'9 A St'}; S.notes.y={visits:[{id:'v1',at:${JSON.stringify(now)},result:'optin'}]};
    S.accounts.n={id:'n',name:'N',addr:'8 A St'}; S.notes.n={visits:[{id:'v2',at:${JSON.stringify(now)},result:'not_interested'}]};`);
  const h=a.run('funnelHtml(todayStr().slice(0,7))');
  assert.equal((h.match(/class="fn-s"/g)||[]).length,3,'doors, DMs, enrolled');
  assert.match(h,/<b>1<\/b><span>enrolled<\/span><small>50% of talks<\/small>/);
});
test('visits without a source: stops you added count as yours; a list stop is fixed by one tap, never guessed',async()=>{
  const a=app(); const now=new Date().toISOString();
  a.run(`startReal(); Store.saveAccounts=async()=>true; Store.saveNote=async()=>true; openSheet=()=>{}; closeSheet=()=>{}; render=()=>{}; toast=()=>{};
    S.accounts.mine={id:'mine',name:'Mine',addr:'1 A St',list:'rep',origin:'rep'}; S.accounts.lst={id:'lst',name:'Listed',addr:'2 A St',list:'approved'};
    S.notes={mine:{visits:[{id:'v1',at:${JSON.stringify(now)},result:'dm_absent'}]}, lst:{visits:[{id:'v2',at:${JSON.stringify(now)},result:'dm_absent'}]}};`);
  assert.deepEqual(JSON.parse(JSON.stringify(a.run('unsourcedStops()'))),['lst']);
  await a.run('setSource("lst","assigned")');
  assert.deepEqual(JSON.parse(JSON.stringify(a.run('unsourcedStops()'))),[]);
  const c=JSON.parse(JSON.stringify(a.run('stats(todayStr().slice(0,7)).discoveryCounts')));
  assert.equal(c.independent.visits,1); assert.equal(c.assigned.visits,1); assert.ok(!c.unknown);
});
