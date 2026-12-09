// Ask FieldMind: commands are recognized without doing anything until run. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
const label=(a,q)=>a.run(`parseCommand(${JSON.stringify(q)})?.label||""`);
test('stats, goals, tracker, routes, lists and how-to are understood; business names are not commands',()=>{
  const a=app(); a.run('startReal()');
  assert.match(label(a,'hey I want to see my stats today'),/stats · today/);
  assert.match(label(a,'how am I doing this week'),/this week/);
  assert.match(label(a,'my goals for this week'),/goals · this week/);
  assert.match(label(a,"I'm driving"),/Driving/); assert.match(label(a,'on break'),/Break/); assert.match(label(a,'end my day'),/End your workday/);
  assert.match(label(a,'route me through 28328 then 28382'),/28328 → 28382/);
  assert.match(label(a,'clear my route'),/Clear/);
  assert.match(label(a,'pull stops not knocked in 90 days in 28328'),/not knocked in 90 days in 28328/);
  assert.match(label(a,"show today's go-backs"),/go-backs/);
  assert.match(label(a,"show me today's vacant"),/vacant|location/i);
  assert.match(label(a,'how do I log my hours'),/Hours and miles/);
  assert.match(label(a,'how do I add a business'),/Add a business/);
  assert.match(label(a,'how do i do byok'),/BYOK/);
  for(const q of ['Sample Deli','Piggly Wiggly','28328','Joe’s Tire and Auto','route 9 diner']) assert.equal(label(a,q),'',q+' is a search, not a command');
});
test('stats answer counts visits, decision-makers, enrollments, units and BYOK for the period',()=>{
  const a=app();
  a.run(`startReal(); const t=new Date(); t.setHours(10,0,0,0); const at=t.toISOString();
    S.accounts.x={id:"x",name:"X",addr:"1 Fiction Ln",list:"approved"}; S.accounts.y={id:"y",name:"Y",addr:"2 Fiction Ln",list:"approved"};
    S.notes={x:{visits:[{id:"1",at,result:"dm_absent"},{id:"2",at,result:"optin",devices:3,byok:"all"}]}, y:{visits:[{id:"3",at,result:"not_interested"}]}};
    S.meta.goals={dayEnroll:2};`);
  const st=JSON.parse(a.run('JSON.stringify(periodStats(todayStr(),todayStr()))'));
  assert.deepEqual([st.visits,st.stops,st.talked,st.enrolled,st.units,st.byok],[3,2,2,1,3,1]);
  assert.match(a.run('statsAnswer(periodRange("today"),true)'),/Enrollments: 1 of 2/);
});
test('Settings has every section, shows saved goals, and Ask can open it',()=>{
  const a=app(); a.run('startReal(); S.meta.goals={weekEnroll:5}; S.meta.byokDefault="none"');
  const h=a.run('settingsHtml()');
  for(const sec of ['set-you','set-goals','set-work','set-map','set-enroll','set-help','set-data']) assert.match(h,new RegExp('id="'+sec+'"'));
  assert.match(h,/id="g_weekEnroll"[^>]*value="5"/);
  assert.match(h,/data-k="byokDefault" data-v="no" aria-pressed="true"/);
  assert.doesNotMatch(h,/data-k="byokDefault" data-v="some"/,'no "some" BYOK: it covers every enrolled thermostat or none');
  assert.match(label(a,'set my goals'),/Set your goals/); assert.match(label(a,'settings'),/Open Settings/);
});
test('Hey Siri says whether this copy is the one Siri will open',()=>{
  const a=app(); a.run('startReal()');
  assert.match(a.run('siriFit()'),/Safari|Home Screen|signed in/);
  assert.match(a.run('settingsHtml()'),/id="set-siri"/);
});
