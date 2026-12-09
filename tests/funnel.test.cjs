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
  assert.match(a.run('funnelHtml(todayStr().slice(0,7))'),/2\.0 per yes/);
});
