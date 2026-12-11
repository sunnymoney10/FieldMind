// The clock in the dock and the forgotten switches it catches: leaving a stop at car speed starts Driving from when
// you left; logging a visit while Driving moves the clock to Field. Synthetic places and times only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
const NOON=(()=>{ const x=new Date(); x.setHours(11,0,0,0); return x.getTime(); })();
const T=m=>new Date(NOON+m*60000);  // minutes after 11 AM today (the clock works on today)
const mi=lat=>[35.0+lat/69, -80.8];                    // a point `lat` miles north of a synthetic origin
function day(a, kind='field', start=0){
  a.run(`S.meta.workdays={}; S.notes={}; S.meta.gpsMiles=false; _motion.still=null; _motion.prev=null; _motion.ignore=null; UI.moving=null;`);
  const d=a.run(`todayStr(new Date(${JSON.stringify(T(start).toISOString())}))`);
  a.run(`workdayFor(${JSON.stringify(d)}).entries=[{id:"w1",kind:${JSON.stringify(kind)},start:${JSON.stringify(T(start).toISOString())},end:null,miles:null,note:""}]`);
  return d;
}
const fix=(a,miles,m,speed=null)=>a.run(`motionFix(${JSON.stringify(mi(miles))}, ${T(m).getTime()}, ${speed})`);
test('walking door to door on Field never starts Driving',async()=>{
  const a=app(), d=day(a);
  for(let i=0;i<20;i++) fix(a, i*0.01, 30+i, 1.3); // about 3 mph, a fifth of a mile over 20 minutes
  await new Promise(r=>setTimeout(r,0));
  assert.equal(a.run(`runningEntry(${JSON.stringify(d)}).kind`),'field');
});
test('pulling away at car speed switches Field to Driving from when you were last still, marked guessed',async()=>{
  const a=app(), d=day(a);
  fix(a,0,40,0); fix(a,0,41,0);                 // parked at the stop until 41 minutes in
  fix(a,0.15,42,13); fix(a,0.4,43,15);          // 25-35 mph, a third of a mile out
  await new Promise(r=>setTimeout(r,0));
  const es=JSON.parse(a.run(`JSON.stringify(dayEntries(${JSON.stringify(d)}))`));
  assert.equal(es.length,2);
  assert.equal(es[0].kind,'field'); assert.equal(es[0].end,T(41).toISOString(),'Field ends when you left');
  assert.equal(es[1].kind,'drive'); assert.equal(es[1].start,T(41).toISOString()); assert.equal(es[1].end,null);
  assert.equal(es[1].auto,true,'shows as guessed');
  assert.ok(es[1].gpsMiles>=0.39,'the miles already covered count');
});
test('a visit logged after you were still counts as the time you left',async()=>{
  const a=app(), d=day(a);
  fix(a,0,10,0);
  a.run(`S.notes={x:{visits:[{id:"v1",at:${JSON.stringify(T(25).toISOString())},result:"optin"}]}}`);
  fix(a,0.5,26,15);
  await new Promise(r=>setTimeout(r,0));
  assert.equal(a.run(`runningEntry(${JSON.stringify(d)}).start`),T(25).toISOString());
});
test('screen off while you drove: the next fix far away starts the drive and knows you parked',async()=>{
  const a=app(), d=day(a);
  fix(a,0,10,0);
  fix(a,4,35,0);                                 // 4 mi away 25 minutes later, parked
  await new Promise(r=>setTimeout(r,0));
  const cur=JSON.parse(a.run(`JSON.stringify(runningEntry(${JSON.stringify(d)}))`));
  assert.equal(cur.kind,'drive'); assert.equal(cur.start,T(10).toISOString()); assert.equal(cur.lastMove,T(35).toISOString());
});
test('Undo puts Field back and does not switch again during that stretch',async()=>{
  const a=app(), d=day(a);
  fix(a,0,10,0); fix(a,0.5,12,15);
  await new Promise(r=>setTimeout(r,0));
  const id=a.run(`runningEntry(${JSON.stringify(d)}).id`);
  await a.run(`undoForgottenDrive(${JSON.stringify(id)}, dayEntries(${JSON.stringify(d)})[0], false)`);
  assert.equal(a.run(`runningEntry(${JSON.stringify(d)}).kind`),'field');
  assert.equal(a.run(`dayEntries(${JSON.stringify(d)}).length`),1);
  fix(a,1,14,15); fix(a,2,16,15);
  await new Promise(r=>setTimeout(r,0));
  assert.equal(a.run(`runningEntry(${JSON.stringify(d)}).kind`),'field','a passenger ride stays as the rep set it');
});
test('Driving and Stopped are never second-guessed by motion',async()=>{
  for(const k of ['drive','down']){
    const a=app(), d=day(a,k);
    fix(a,0,10,0); fix(a,1,12,15);
    await new Promise(r=>setTimeout(r,0));
    assert.equal(a.run(`dayEntries(${JSON.stringify(d)}).length`),1);
  }
});
test('logging a visit while Driving moves the clock to Field from when the car stopped',async()=>{
  const a=app(), d=day(a,'drive');
  a.run(`runningEntry(${JSON.stringify(d)}).lastMove=${JSON.stringify(T(18).toISOString())}; runningEntry(${JSON.stringify(d)}).gpsMiles=6.24`);
  const line=await a.run(`clockAfterVisit(new Date(${JSON.stringify(T(24).toISOString())}))`);
  assert.match(line,/Clock on Field from/);
  const es=JSON.parse(a.run(`JSON.stringify(dayEntries(${JSON.stringify(d)}))`));
  assert.equal(es[0].end,T(18).toISOString()); assert.equal(es[0].miles,6.2,'GPS miles kept');
  assert.equal(es[1].kind,'field'); assert.equal(es[1].start,T(18).toISOString()); assert.equal(es[1].auto,true);
  assert.equal(await a.run(`clockAfterVisit(new Date(${JSON.stringify(T(40).toISOString())}))`),'','already on Field: nothing changes');
});
test('the dock chip lives in the tab bar and the popover is outside it',()=>{
  const {html}=require('./harness.cjs');
  assert.match(html,/<nav class="tabs"[\s\S]*id="dkClock"[\s\S]*<\/nav>\s*<div class="clock-pop" id="clockPop"/);
});
