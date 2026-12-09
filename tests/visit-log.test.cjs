// Browse a day's dispositions: filter by outcome, then by reason. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('the visit log filters a day by outcome and reason, and other days stay out',()=>{
  const a=app();
  a.run(`startReal(); const t=new Date(); t.setHours(10,0,0,0); const at=t.toISOString(), y=new Date(t-86400000).toISOString();
    for(const [id,name] of [["a","Synthetic Salon"],["b","Sample Deli"],["c","Example Cleaners"],["d","Fiction Tire"]]) S.accounts[id]={id,name,addr:id+" Fiction Ln",list:"approved"};
    S.notes={a:{visits:[{id:"1",at,result:"dm_absent",sub:"owner_offsite"}]}, b:{visits:[{id:"2",at,result:"dm_absent",sub:"employee"}]},
      c:{visits:[{id:"3",at,result:"location_issue",sub:"vacant"}]}, d:{visits:[{id:"4",at:y,result:"dm_absent",sub:"employee"}]}};`);
  let h=a.run('visitLogHtml()');
  assert.match(h,/3 visits/); assert.doesNotMatch(h,/Fiction Tire/,'yesterday is not in today');
  a.run('UI.logOut="dm_absent"'); h=a.run('visitLogHtml()');
  assert.match(h,/Synthetic Salon/); assert.match(h,/Sample Deli/); assert.doesNotMatch(h,/Example Cleaners/);
  assert.match(h,/aria-label="Reason"/,'reasons appear once an outcome is picked');
  a.run('UI.logSub="employee"'); h=a.run('visitLogHtml()');
  assert.match(h,/Sample Deli/); assert.doesNotMatch(h,/Synthetic Salon/);
  a.run('UI.logDay=addDays(todayStr(),-1); UI.logOut=""; UI.logSub=""'); h=a.run('visitLogHtml()');
  assert.match(h,/Fiction Tire/); assert.match(h,/1 visit\b/);
});
