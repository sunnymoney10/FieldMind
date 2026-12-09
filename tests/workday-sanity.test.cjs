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
