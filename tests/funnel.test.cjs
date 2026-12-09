// One decision-maker, one yes, two enrollments: the funnel shows it instead of a 12% rate over all doors. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('funnel: doors → decision-makers → yes → enrollments, extra locations counted',()=>{
  const a=app(); const now=new Date().toISOString();
  a.run(`startReal(); const v=(r,i)=>({id:'v'+i,at:${JSON.stringify(now)},result:r});
    for(let i=0;i<7;i++){ S.accounts['d'+i]={id:'d'+i,name:'D'+i,addr:i+' A St'}; S.notes['d'+i]={visits:[v('dm_absent',i)]}; }
    S.accounts.y={id:'y',name:'Y',addr:'9 A St'}; S.notes.y={visits:[v('optin',90)]};
    S.accounts.y2={id:'y2',name:'Y2',addr:'10 A St',otherOf:'y'}; S.notes.y2={visits:[{...v('optin',91),via:'other_location',linked:'y'}]};`);
  const f=JSON.parse(JSON.stringify(a.run('funnel(todayStr().slice(0,7))')));
  assert.equal(f.doors,8); assert.equal(f.dm,1); assert.equal(f.yes,1); assert.equal(f.enrolled,2);
  assert.equal(f.close,200,'one talk, two enrollments is 200%'); assert.equal(f.perYes,2);
  const h=a.run('funnelHtml(todayStr().slice(0,7))');
  assert.match(h,/<b>2<\/b><span>enrolled<\/span><small>200% of talks<\/small><em>\+1 other location<\/em>/,'one yes, two enrollments: the extra location is named');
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

// Smoker's Den case, synthetic names: one visit, one decision-maker, two enrollments (the owner's other town too).
const extraLoc=now=>`startReal(); const v=(r,i,x={})=>({id:'v'+i,at:${JSON.stringify(now)},result:r,...x});
  S.accounts.y={id:'y',name:'Smoke Shop',addr:'9 A St'}; S.notes.y={visits:[v('optin',1,{devices:1})],enroll:{stage:'agreed'}};
  S.accounts.y2={id:'y2',name:'Smoke Shop',addr:'4 B St',city:'Othertown',otherOf:'y'}; S.notes.y2={visits:[v('optin',2,{devices:1,via:'other_location',linked:'y'})],enroll:{stage:'agreed'}};
  S.accounts.n={id:'n',name:'N',addr:'8 A St'}; S.notes.n={visits:[v('dm_absent',3)]};`;
test('other location: every count treats it as an enrollment, never another visit or talk',()=>{
  const a=app(); const now=new Date().toISOString(); a.run(extraLoc(now));
  const p=JSON.parse(JSON.stringify(a.run('periodStats(todayStr(),todayStr())')));
  assert.equal(p.visits,2); assert.equal(p.stops,2); assert.equal(p.talked,1); assert.equal(p.enrolled,2); assert.equal(p.units,2);
  assert.match(a.run('statsAnswer(periodRange("today"))'),/Enrolled<\/span><b>2 <small>200% of talks<\/small>/);
  const m=JSON.parse(JSON.stringify(a.run('stats(todayStr().slice(0,7))')));
  assert.equal(m.visits,2); assert.equal(m.optins,2); assert.equal(m.by.optin.n,1,'outcomes are per door');
  const w=JSON.parse(JSON.stringify(a.run('weekTrend()'))); assert.equal(w.doors.at(-1),2); assert.equal(w.enrolled.at(-1),2);
  assert.match(a.run('explainNumbers("1|2")'),/brought in 2 enrollments/);
});
test('other location: a normal one-to-one enrollment reads exactly as before',()=>{
  const a=app(); const now=new Date().toISOString();
  a.run(`startReal(); S.accounts.y={id:'y',name:'Y',addr:'9 A St'}; S.notes.y={visits:[{id:'v1',at:${JSON.stringify(now)},result:'optin'}]};`);
  const p=JSON.parse(JSON.stringify(a.run('periodStats(todayStr(),todayStr())')));
  assert.equal(p.visits,1); assert.equal(p.talked,1); assert.equal(p.enrolled,1);
  assert.match(a.run('funnelHtml(todayStr().slice(0,7))'),/<small>100% of talks<\/small>/);
  assert.doesNotMatch(a.run('funnelHtml(todayStr().slice(0,7))'),/other location/);
});
test('other location: added later from the record, dated to the same talk',async()=>{
  const a=app(); const at='2026-12-01T15:00:00.000Z';
  a.run(`startReal(); Store.saveAccounts=async()=>true; Store.saveNote=async()=>true; toast=()=>{}; openAccount=()=>{}; placeAllStops=()=>{}; mapRefresh=()=>{};
    geocodeQuery=async()=>[]; S.accounts.y={id:'y',name:'Smoke Shop',addr:'9 A St'}; S.notes.y={visits:[{id:'v1',at:'${at}',result:'optin',plan:'thermo',level:'50'}],enroll:{stage:'agreed'}};`);
  assert.match(a.run('enrollCard("y")'),/data-act="otherloc"/);
  a.run(`document.querySelector=q=>q==="#olAddr"?{value:"4 B St, Othertown"}:q==="#olUnits"?{value:"2"}:{addEventListener(){},focus(){},hidden:false,innerHTML:""};`);
  await a.run('saveOtherLocation("y")');
  const kid=a.run(`Object.keys(S.accounts).find(k=>S.accounts[k].otherOf==="y")`); assert.ok(kid);
  const v=JSON.parse(JSON.stringify(a.run(`S.notes[${JSON.stringify(kid)}].visits[0]`)));
  assert.equal(v.at,at); assert.equal(v.via,'other_location'); assert.equal(v.devices,2); assert.equal(v.linked,'y');
  assert.match(a.run('enrollCard("y")'),/Same owner, also enrolled: <button class="linkbtn" data-open="[^"]+">4 B St, Othertown/);
  assert.doesNotMatch(a.run(`enrollCard(${JSON.stringify(kid)})`),/data-act="otherloc"/,'no chain from the other location itself');
});
