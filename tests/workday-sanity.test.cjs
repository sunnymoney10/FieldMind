// The tracker catches "Driving" left on after parking. Synthetic times only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('two hours of driving for five miles is questioned, with a likely arrival time',()=>{
  const a=app();
  const r=JSON.parse(a.run('JSON.stringify(implausibleDrive("2030-01-07T13:00:00.000Z","2030-01-07T15:00:00.000Z",5))'));
  assert.ok(r && r.mph<8); assert.equal(r.arrive,"2030-01-07T13:16:00.000Z");
  assert.equal(a.run('implausibleDrive("2030-01-07T13:00:00.000Z","2030-01-07T13:40:00.000Z",22)'),null,'a real drive is left alone');
  assert.equal(a.run('implausibleDrive("2030-01-07T13:00:00.000Z","2030-01-07T13:20:00.000Z",1)'),null,'short hops are left alone');
});
test('a running drive that stopped moving 20+ minutes ago offers Field from when it stopped',()=>{
  const a=app();
  const r=JSON.parse(a.run('JSON.stringify(stillDriving({kind:"drive",start:"2030-01-07T13:00:00.000Z",gpsMiles:6,lastMove:"2030-01-07T13:15:00.000Z"}, new Date("2030-01-07T14:00:00.000Z")))'));
  assert.equal(r.at,"2030-01-07T13:15:00.000Z"); assert.match(r.msg,/hasn't moved/);
  assert.equal(a.run('stillDriving({kind:"drive",start:"2030-01-07T13:00:00.000Z",gpsMiles:6,lastMove:"2030-01-07T13:55:00.000Z"}, new Date("2030-01-07T14:00:00.000Z"))'),null);
});
test('two devices syncing the workday log keep every entry; a deletion stays deleted',()=>{
  const a=app();
  const r=JSON.parse(a.run(`JSON.stringify(mergeMeta(
    {target:200, workdays:{"2030-01-07":{entries:[{id:"p1",kind:"drive",start:"2030-01-07T13:00:00Z",end:"2030-01-07T13:30:00Z"},{id:"p2",kind:"field",start:"2030-01-07T13:30:00Z",end:null}]}, "2030-01-08":{entries:[{id:"p3",kind:"field",start:"2030-01-08T14:00:00Z",end:"2030-01-08T15:00:00Z"}]}}},
    {target:150, workdays:{"2030-01-04":{entries:[{id:"m1",kind:"break",start:"2030-01-04T21:05:00Z",end:null}]}, "2030-01-07":{entries:[{id:"p2",kind:"field",start:"2030-01-07T13:30:00Z",end:"2030-01-07T16:00:00Z"},{id:"x",kind:"admin",start:"2030-01-07T12:00:00Z",end:"2030-01-07T12:10:00Z"}],deleted:["p1"]}}}))`));
  assert.equal(r.target,200,'this device wins ordinary settings');
  assert.deepEqual(Object.keys(r.workdays).sort(),["2030-01-04","2030-01-07","2030-01-08"],'no day is lost');
  assert.deepEqual(r.workdays["2030-01-07"].entries.map(e=>e.id),["x","p2"],'p1 deleted elsewhere stays deleted');
  assert.equal(r.workdays["2030-01-07"].entries[1].end,"2030-01-07T16:00:00Z",'the finished copy wins over a running one');
});
test('an activity left running on an earlier day is found so it can be ended',()=>{
  const a=app();
  a.run('S.meta.workdays={"2030-01-04":{entries:[{id:"m1",kind:"break",start:"2030-01-04T21:05:00Z",end:null}]}}');
  assert.equal(a.run('openPastEntry("2030-01-09")?.e.id'),'m1');
  assert.equal(a.run('openPastEntry("2030-01-04")'),null,'today\'s running entry is not "past"');
});

test('enrolling another location does not add travel to the day',()=>{
  const a=app();
  a.run(`for(const [id,lon,hour] of [["first",-78,10],["last",-78.1,12]]){
    S.accounts[id]={id,pin:{lat:35,lon}};
    note(id).visits=[{at:new Date(2030,0,7,hour).toISOString(),result:"optin"}];
  }`);
  const miles=a.run('betweenStopsMiles("2030-01-07")');
  assert.ok(miles>0);
  a.run(`S.accounts.remote={id:"remote",pin:{lat:36,lon:-79}};
    note("remote").visits=[{at:new Date(2030,0,7,11).toISOString(),result:"optin",via:"other_location"}]`);
  assert.equal(a.run('dayTotals("2030-01-07").between'),miles);
});
