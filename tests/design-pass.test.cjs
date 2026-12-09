// Design pass: buttons say where they go, Workday explains itself, badges only turn pink when something needs you.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('direction marks: in-app arrow vs leaving-the-app arrow',()=>{
  const a=app();
  assert.match(a.run(`dirMark()`),/M5 12h14/); assert.match(a.run(`dirMark("out")`),/M7 17 17 7/);
});
test('Workday explains itself before it starts and holds the day-off switch',()=>{
  const a=app(); a.run(`startReal();`);
  const h=a.run(`workdayCard(new Date('2030-01-08T09:00:00'))`);
  assert.match(h,/Tap what you(&#39;|')re doing/); assert.match(h,/data-act="dayoff"/); assert.match(h,/wk-drive/);
});
test('Today badges: neutral count, pink only for comebacks due today',()=>{
  const a=app(); a.run(`startReal(); const t=todayStr(); S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln'}; S.notes.a={visits:[{id:'v',at:new Date().toISOString(),result:'dm_absent'}],ret:{date:t,method:'visit'}}; S.accounts.b={id:'b',name:'Fiction Diner',addr:'2 Fiction Ln'}; S.notes.b={today:true};`);
  const h=a.run(`viewToday()`);
  assert.match(h,/data-v="back"[^>]*>Come back<span class="tbadge hot">1</); assert.match(h,/data-v="saved"[^>]*>Saved<span class="tbadge">1</);
});
