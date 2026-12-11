// A lead you already dispositioned shows what happened, not the outcome buttons again. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('settled outcomes and go-backs not yet due hide the outcome row; a due go-back asks again',()=>{
  const a=app();
  a.run(`startReal(); S.accounts.x={id:"x",name:"Synthetic Salon",addr:"1 Fiction Ln",list:"approved"}; const old="2030-01-02T15:00:00Z";
    globalThis.put=(result,ret)=>{ S.notes.x={visits:[{id:"v",at:old,result,sub:""}], ...(ret?{ret}:{})}; };`);
  a.run('put("optin")'); assert.ok(a.run('!!loggedToday("x")'),'enrolled last month: no outcome row');
  a.run('put("not_interested")'); assert.ok(a.run('!!loggedToday("x")'));
  a.run('put("dm_absent")'); assert.equal(a.run('loggedToday("x")'),null,'an open lead with no plan asks');
  a.run('put("dm_absent",{date:addDays(todayStr(),3),status:"pending"})'); assert.ok(a.run('!!loggedToday("x")'),'go-back in 3 days: shows when');
  a.run('put("dm_absent",{date:todayStr(),status:"pending"})'); assert.equal(a.run('loggedToday("x")'),null,'go-back due today asks');
  a.run('put("optin"); UI.logAnother="x"'); assert.equal(a.run('loggedToday("x")'),null,'Log another visit brings the row back');
  assert.match(a.run('UI.logAnother=null; loggedTodayHtml("x", lastVisit("x"), true)'),/Logged Jan 2/);
});
test('last-knock filter: within 30 days, 30/60/90/365+ days ago, never',()=>{
  const a=app();
  a.run(`startReal(); const d=n=>new Date(Date.now()-n*864e5).toISOString();
    for(const [id,days] of [["a",5],["b",45],["c",100],["e",400]]){ S.accounts[id]={id,name:id,addr:id+" Fiction Ln",list:"approved"}; S.notes[id]={visits:[{id:"v"+id,at:d(days),result:"dm_absent"}]}; }
    S.accounts.n={id:"n",name:"n",addr:"n Fiction Ln",list:"approved"};`);
  const pick=f=>JSON.parse(a.run(`JSON.stringify(["a","b","c","e","n"].filter(id=>knockAgeOk(id,${JSON.stringify(f)})))`));
  assert.deepEqual(pick('lt30'),['a']); assert.deepEqual(pick('gt30'),['b','c','e']); assert.deepEqual(pick('gt90'),['c','e']);
  assert.deepEqual(pick('gt365'),['e']); assert.deepEqual(pick('never'),['n']); assert.deepEqual(pick(''),['a','b','c','e','n']);
});
test('an enrolled or settled stop drops hours nags, approach lines and pitch cards',()=>{
  const a=app();
  a.run(`startReal(); S.accounts.x={id:"x",name:"Synthetic Smoke Shop",addr:"1 Fiction Ln",city:"Testville",list:"approved"};
    S.notes.x={visits:[{id:"v",at:"2030-01-02T15:00:00Z",result:"optin",sub:""}], dm:{name:"Pat Example",role:"Owner"},
      enroll:{stage:"submitted",devices:"2",history:[{stage:"agreed",at:"2030-01-02T15:00:00Z"}]}};
    S.accounts.y={id:"y",name:"Synthetic Diner",addr:"2 Fiction Ln",city:"Testville",list:"approved"};`);
  const body=a.run('accountBody("x")');
  for(const gone of ['Hours and event fit','Who to ask for','In a shopping center?','data-qlog=','Prior program equipment'])
    assert.ok(!body.includes(gone), 'enrolled card should not show '+gone);
  assert.match(a.run('stopHoursLine("x")'),/Enrolled · Jan 2/);
  assert.match(a.run('stopHoursLine("y")'),/No posted hours · .* usually (open|closed) now/,'an open stop still asks for hours');
  assert.deepEqual(JSON.parse(a.run('JSON.stringify(availabilityIds(["x","y"],"unknown",new Date()))')),['y']);
  a.run('delete S.notes.x.enroll; S.notes.x.visits[0].result="not_eligible"');
  assert.match(a.run('stopHoursLine("x")'),/Not eligible|Location/);
  assert.ok(!a.run('accountBody("x")').includes('Hours and event fit'));
});
test('the record logs through the same one-tap outcomes as the map card, including closed and not eligible',()=>{
  const a=app(); a.run(`startReal(); S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved'}; S.notes={};`);
  const h=a.run('quickLogRow("a")');
  for(const k of ['dm_absent','followup','not_interested','optin','location_issue','not_eligible']) assert.ok(h.includes(`data-qlog="${k}"`),k);
  assert.ok(!/>Log visit</.test(a.run('String(openAccount)')),'no second Log visit button');
});
test('job profile: the tracker is named in Settings, and blank means no tracker step anywhere',()=>{
  const a=app(); a.run(`startReal(); S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved'}; S.notes={a:{enroll:{stage:'agreed',history:[]}}};`);
  assert.equal(a.run('trackerName()'),'Itron','this rep\'s preset');
  assert.equal(a.run('needsTracker("a")'),true);
  a.run('S.meta.trackerName="Salesforce"'); assert.equal(a.run('trackerName()'),'Salesforce');
  a.run('S.meta.trackerName=""'); assert.equal(a.run('needsTracker("a")'),false,'no tracker, no nag');
});
test('Who did you reach shows four: the common ones for a new rep, then the ones this rep actually uses',()=>{
  const a=app(); a.run(`startReal(); S.notes={};`);
  assert.deepEqual(JSON.parse(JSON.stringify(a.run('topSubs("dm_absent")'))),["nobody","employee","manager","owner_offsite"]);
  a.run(`S.accounts.x={id:'x',name:'X',addr:'1 A St'}; S.notes.x={visits:[1,2,3].map(i=>({id:'v'+i,at:new Date().toISOString(),result:'dm_absent',sub:'closed_hours'}))};`);
  assert.equal(a.run('topSubs("dm_absent")[0]'),'closed_hours');
  assert.ok(!a.run('topSubs("dm_absent")').includes('unknown'));
});

test('map knock filters distinguish physical visits from remote enrollment',()=>{
  const a=app();
  a.run(`const remote={at:new Date().toISOString(),result:"optin",via:"other_location"};
    S.notes.x={visits:[remote]};`);
  assert.equal(a.run('knockAgeOk("x","never")'),true);
  assert.equal(a.run('visitedToday("x")'),false);
  assert.equal(a.run('lastOutcome("x")'),"");
  a.run('S.notes.x.visits.unshift({at:"2020-01-07T12:00:00Z",result:"dm_absent"})');
  assert.equal(a.run('knockAgeOk("x","gt365")'),true);
  assert.equal(a.run('lastOutcome("x")'),"dm_absent");
});
