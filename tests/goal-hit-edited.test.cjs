// Paid by the hour: the goal-hit nudge lists the next stops worth it, and edits to past time show in the hours export. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
function day(a){
  a.run(`startReal(); Store.saveMeta=async()=>true; render=()=>{};
    var NOW=new Date(); NOW.setHours(13,0,0,0); var D=todayStr(NOW), iso=(h,m)=>{ const x=new Date(NOW); x.setHours(h,m,0,0); return x.toISOString(); };
    var mk=(id,lat,lon)=>S.accounts[id]={id,name:id+" Fiction Co",addr:id+" Fiction Ln",list:"approved",pin:{lat,lon}};
    mk("done1",35.7800,-78.6400); mk("n1",35.7810,-78.6410); mk("n2",35.7820,-78.6420); mk("n3",35.7830,-78.6430); mk("far",35.9500,-78.6400);
    S.notes.done1={visits:[{at:iso(10,0),result:"optin",devices:6}]};
    S.meta.goals={dayEnroll:1,dayKw:10}; S.meta.workWeek={days:[NOW.getDay()],hours:8};
    S.meta.workdays={[D]:{entries:[{id:"w1",kind:"field",start:iso(9,0),end:null,miles:null,note:""}]}};`);
}
test('goal hit with hours left lists the nearest stops worth it, nearest first, skipping knocked and far ones',()=>{
  const a=app(); day(a);
  const g=JSON.parse(a.run('JSON.stringify(goalNudge(NOW))'));
  assert.equal(g.left, 4*60, 'an 8h week on one day, 4h worked');
  assert.deepEqual(g.ids, ['n1','n2','n3'], 'already-knocked and 12 mi away stops are left out: '+JSON.stringify(g));
  assert.match(a.run('goalNudgeHtml(NOW)'), /Goal hit, nice\. 4h left: here are the 3 nearest stops worth it\./);
});
test('no nudge before the goal, after the day ends, on a day off, or with under 30 minutes left',()=>{
  let a=app(); day(a); a.run('S.meta.goals={dayEnroll:2}'); assert.equal(a.run('goalNudge(NOW)'), null, 'goal not met');
  a=app(); day(a); a.run('S.notes.done1.visits[0].devices=2'); assert.equal(a.run('goalNudge(NOW)'), null, 'enrolled, but 3.6 kW of the 10 kW day');
  a=app(); day(a); a.run('S.meta.workdays[D].entries[0].end=iso(12,0)'); assert.equal(a.run('goalNudge(NOW)'), null, 'day ended');
  a=app(); day(a); a.run('S.meta.workWeek.hours=4.25'); assert.equal(a.run('goalNudge(NOW)'), null, '15 min left');
  a=app(); day(a); a.run('UI.goalNudgeOff=D'); assert.equal(a.run('goalNudgeHtml(NOW)'), '', '"Not today" hides it for the day');
});
test('suppressed and enrolled stops are never suggested',()=>{
  const a=app(); day(a); a.run('S.accounts.n1.suppressed=true; S.notes.n2={enroll:{stage:"agreed"}}');
  const g=JSON.parse(a.run('JSON.stringify(goalNudge(NOW))'));
  assert.deepEqual(g.ids, ['n3']);
});
test('changing a past entry\'s times marks it edited and the export says what it was',()=>{
  const a=app(); a.run(`startReal(); var e={id:"x",kind:"field",start:"2030-01-07T14:00:12.345Z",end:"2030-01-07T16:00:40.000Z",miles:null,note:""}; S.meta.workdays={"2030-01-07":{entries:[e]}};`);
  assert.equal(a.run('markEdited(e,{kind:"field",start:"2030-01-07T14:00:00.000Z",end:"2030-01-07T16:00:00.000Z",miles:12,note:"lunch spot"})'), false, 'same minutes, new miles and note: not an edit');
  assert.equal(a.run('e.edited'), undefined);
  assert.equal(a.run('markEdited(e,{kind:"field",start:"2030-01-07T13:30:00.000Z",end:"2030-01-07T16:00:00.000Z"}, new Date("2030-01-08T15:00:00Z"))'), true);
  assert.equal(a.run('e.orig.start'), '2030-01-07T14:00:00.000Z', 'the first version is kept');
  a.run('markEdited(e,{start:"2030-01-07T13:00:00.000Z"})'); assert.equal(a.run('e.orig.start'), '2030-01-07T14:00:00.000Z', 'a second edit keeps the original');
  const csv=a.run('workdaysCSV("2030-01")').split('\n');
  assert.match(csv[0], /,note,edited$/);
  assert.match(csv[1], /,edited [^,]+ · was [^,]+$/);
});
test('time added afterwards is marked added later; live taps are not marked',()=>{
  const a=app(); a.run(`startReal(); S.meta.workdays={"2030-01-07":{entries:[{id:"t",kind:"drive",start:"2030-01-07T13:00:00Z",end:"2030-01-07T13:30:00Z"},{id:"m",kind:"meeting",start:"2030-01-07T12:00:00Z",end:"2030-01-07T12:30:00Z",added:"2030-01-07T20:00:00Z"}]}};`);
  const csv=a.run('workdaysCSV("2030-01")').split('\n');
  assert.match(csv.find(l=>/Meeting/.test(l)), /,added later [^,]+$/);
  assert.match(csv.find(l=>/Driving,/.test(l)), /,$/, 'a real-time tap has an empty edited column');
});
