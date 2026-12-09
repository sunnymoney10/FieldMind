// Door phrases by voice: logged on the stop you're at, with the best time saved and no follow-up made. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
const J=x=>JSON.parse(JSON.stringify(x));
test('door phrases read into an outcome, a reason and a best time',()=>{
  const a=app(); a.run('startReal()');
  const d=q=>J(a.run(`doorPhrase(${JSON.stringify(q)}, norm(${JSON.stringify(q)}))`));
  assert.deepEqual(d("Nobody's here"),{result:"dm_absent",sub:"nobody",best:"",day:"",part:"",habit:false,guess:[],note:""});
  const m=d("No decision maker, the manager said they're usually here at 3");
  assert.equal(m.result,"dm_absent"); assert.equal(m.sub,"manager"); assert.equal(m.best,"15:00"); assert.match(m.note,/manager/);
  assert.equal(d("they're not interested").result,"not_interested");
  assert.equal(d("route my installs"),null); assert.equal(d("pull stops not knocked in 90 days"),null);
});
test('saying it logs the open stop, saves the best time, and sets no follow-up',async()=>{
  const a=app(); a.run(`startReal(); S.accounts.s={id:'s',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved',pin:{lat:35.78,lon:-78.64}}; S.notes={}; KC.mode='stop'; KC.id='s'; kcRender=()=>{}; Store.saveNote=async()=>true;`);
  assert.match(a.run('parseCommand("no DM, manager says usually here at 3").label'),/Synthetic Salon: DM unavailable · usually here 3:00 PM, no follow-up/);
  await a.run('logDoorPhrase("s", doorPhrase("no DM, manager says usually here at 3", norm("no DM, manager says usually here at 3")))');
  const n=J(a.run('S.notes.s'));
  assert.equal(n.visits.at(-1).result,'dm_absent'); assert.equal(n.visits.at(-1).sub,'manager');
  assert.match(n.dm.best,/3:00 PM/); assert.ok(!n.ret || n.ret.status!=='pending','no follow-up scheduled');
});
test('no stop open and none nearby: asks to open the stop',()=>{
  const a=app(); a.run(`startReal(); S.accounts={}; KC.mode=null; _gpsLast=null;`);
  assert.match(a.run('parseCommand("nobody here").label'),/Open the stop first/);
});
test('a failed save keeps nothing, not even the best time',async()=>{
  const a=app(); a.run(`startReal(); S.accounts.s={id:'s',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved'}; S.notes={}; kcRender=()=>{}; Store.saveNote=async()=>false;`);
  await a.run('logDoorPhrase("s", doorPhrase("nobody here, usually in at 10", norm("nobody here, usually in at 10")))');
  assert.equal(a.run('(S.notes.s?.visits||[]).length'),0); assert.equal(a.run('S.notes.s?.dm?.best||""'),'');
});
test('on the card: "call one in" opens the enrollment step; other speech is shown back, not guessed',()=>{
  const a=app(); a.run(`startReal(); S.accounts.s={id:'s',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved'}; S.notes={}; KC.mode='stop'; KC.id='s'; kcRender=()=>{}; var _t=[]; toast=m=>_t.push(m);`);
  assert.match(a.run('parseCommand("I need to call one in").label'),/Enroll Synthetic Salon/);
  a.run('cardHeard("I need to call one in")'); assert.equal(a.run('KC.step'),'optin');
  a.run('KC.step="main"; cardHeard("the weather is nice")'); assert.equal(a.run('KC.step'),'main'); assert.match(a.run('_t.at(-1)'),/Heard “the weather is nice”/);
  assert.equal(a.run('enrollPhrase(norm("show my enrollment stats"))'),false);
});
test('more ways to say it: closed, owner out, back on a day, and a bare return time read as a guess',()=>{
  const a=app(); a.run('startReal()');
  const d=q=>J(a.run(`doorPhrase(${JSON.stringify(q)}, norm(${JSON.stringify(q)}))`));
  const m=d("manager's usually here at 3");
  assert.equal(m.result,"dm_absent"); assert.equal(m.best,"15:00"); assert.deepEqual(m.guess,["DM unavailable","PM"]);
  const c=d("not open yet, opens at 11"); assert.equal(c.sub,"closed_hours"); assert.equal(c.best,"11:00"); assert.deepEqual(c.guess,["AM"]);
  const o=d("owner is out till Monday"); assert.equal(o.sub,"owner_offsite"); assert.equal(o.day,"Mon"); assert.deepEqual(o.guess,[]);
  assert.equal(d("owner's at lunch, back at 1").best,"13:00");
  assert.equal(d("no answer").sub,"nobody"); assert.equal(d("door's locked").sub,"closed_hours");
  assert.deepEqual(d("they come in at 4 pm").guess,["DM unavailable"],'a said PM is not a guess');
  assert.equal(d("manager said come back at 4 pm").sub,"manager");
  for(const q of ["permanently closed","route my installs on monday","show the owner","my stats today","plan a route"]) assert.equal(d(q),null,q);
});
test('guesses show on the preview and stay marked on the saved best time',async()=>{
  const a=app(); a.run(`startReal(); S.accounts.s={id:'s',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved'}; S.notes={}; KC.mode='stop'; KC.id='s'; kcRender=()=>{}; Store.saveNote=async()=>true;`);
  assert.match(a.run(`parseCommand("manager's usually here at 3").label`),/DM unavailable · usually here 3:00 PM, no follow-up · guessed: DM unavailable, PM/);
  assert.match(a.run('parseCommand("owner is out till Monday").label'),/back Mon, no follow-up$/);
  await a.run(`logDoorPhrase("s", doorPhrase("manager's usually here at 3", norm("manager's usually here at 3")))`);
  const n=J(a.run('S.notes.s'));
  assert.equal(n.visits.at(-1).result,'dm_absent'); assert.equal(n.dm.best,'Usually here 3:00 PM (PM guessed)');
  assert.equal(a.run('parseBestTime(S.notes.s.dm.best)'),'15:00','the marked text still reads back as a time');
});
