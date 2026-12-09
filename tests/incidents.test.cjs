// Workday incidents: a blown tire, a storm, a dog at the door. Logged on the day, merged across devices, in the spreadsheet. Synthetic times only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('plain words map to a kind; unclear words are left for the rep to pick',()=>{
  const a=app(), g=s=>a.run(`guessIncident(${JSON.stringify(s)})`);
  assert.equal(g('I blew a tire 30 minutes into route'),'car');
  assert.equal(g('flat tire on I-77'),'car');
  assert.equal(g("car won't start"),'car');
  assert.equal(g('got rear ended at a light'),'crash');
  assert.equal(g('road closed, big detour'),'road');
  assert.equal(g('thunderstorm, waiting it out'),'weather');
  assert.equal(g('loose dog in the lot'),'safety');
  assert.equal(g('twisted my ankle on a curb'),'health');
  assert.equal(g('phone died'),'tech');
  assert.equal(g('school called about my kid'),'personal');
  assert.equal(g('had a good day'),null);
});
test('"Had to stop" runs a Stopped stretch that counts as worked and ends when the rep taps what they do next',async()=>{
  const a=app();
  a.run('S.meta.workdays={}');
  await a.run('switchActivity("drive", new Date("2030-01-07T13:00:00Z"))');
  await a.run('logIncident({kind:"car", note:"blew a tire", impact:"stopped", at:new Date("2030-01-07T13:30:00Z")}).then(i=>globalThis._i=i)');
  const d=a.run('todayStr(new Date("2030-01-07T13:30:00Z"))');
  assert.equal(a.run(`runningEntry(${JSON.stringify(d)}).kind`),'down');
  assert.equal(a.run(`runningEntry(${JSON.stringify(d)}).id===_i.entryId`),true,'the stretch is linked to its incident');
  await a.run('switchActivity("field", new Date("2030-01-07T14:20:00Z"))');
  const t=JSON.parse(a.run(`JSON.stringify(dayTotals(${JSON.stringify(d)}))`));
  assert.equal(t.down,50); assert.equal(t.drive,30); assert.equal(t.incidents,1);
  assert.ok(t.work>=80,'stopped time is on the clock');
  assert.equal(a.run(`incidentMinutes(${JSON.stringify(d)}, _i)`),50);
  const csv=a.run(`workdaysCSV(${JSON.stringify(d.slice(0,7))})`);
  assert.match(csv,/Incident: Car trouble \(had to stop\).*blew a tire/);
});
test('deleting an incident removes its stopped time; "kept going" leaves the clock alone',async()=>{
  const a=app();
  a.run('S.meta.workdays={}');
  await a.run('switchActivity("field", new Date("2030-01-07T15:00:00Z"))');
  await a.run('logIncident({kind:"weather", impact:"kept", at:new Date("2030-01-07T15:10:00Z")}).then(i=>globalThis._k=i)');
  const d=a.run('todayStr(new Date("2030-01-07T15:10:00Z"))');
  assert.equal(a.run(`runningEntry(${JSON.stringify(d)}).kind`),'field');
  await a.run('logIncident({kind:"car", impact:"stopped", at:new Date("2030-01-07T15:20:00Z")}).then(i=>globalThis._s=i)');
  await a.run(`dropIncident(${JSON.stringify(d)}, _s.id)`);
  assert.equal(a.run(`dayEntries(${JSON.stringify(d)}).some(e=>e.kind==="down")`),false);
  assert.equal(a.run(`dayIncidents(${JSON.stringify(d)}).length`),1);
  assert.equal(a.run(`workdayFor(${JSON.stringify(d)}).deleted.includes(_s.id)`),true,'remembered so a synced copy cannot bring it back');
});
test('two devices keep every incident; a deleted one stays deleted',()=>{
  const a=app();
  const r=JSON.parse(a.run(`JSON.stringify(mergeWorkdays(
    {"2030-01-07":{entries:[],incidents:[{id:"i1",kind:"car",at:"2030-01-07T13:30:00Z",note:"mine"}]}},
    {"2030-01-07":{entries:[],incidents:[{id:"i1",kind:"car",at:"2030-01-07T13:30:00Z",note:"theirs"},{id:"i2",kind:"road",at:"2030-01-07T12:00:00Z"},{id:"i3",kind:"tech",at:"2030-01-07T16:00:00Z"}],deleted:["i3"]}}))`));
  assert.deepEqual(r["2030-01-07"].incidents.map(i=>i.id),["i2","i1"]);
  assert.equal(r["2030-01-07"].incidents[1].note,"mine",'this device wins');
});
test('Ask: "I blew a tire" offers to log it; a business phrase does not',()=>{
  const a=app();
  assert.match(a.run('parseCommand("I blew a tire")?.label'),/Log an incident: Car trouble/);
  assert.match(a.run('parseCommand("I blew a tire 30 minutes into route and had to stop")?.label'),/Car trouble/);
  assert.match(a.run('parseCommand("log an incident")?.label'),/Log an incident/);
  assert.equal(a.run('parseCommand("tire shops with a dog")?.label||""').startsWith('Log an incident'),false);
});
