// A day off: quiet today, back to normal tomorrow. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('day off silences nudges and ends on its own',async()=>{
  const a=app(); a.run(`startReal(); Store.saveMeta=async()=>true; render=()=>{}; var _t=[]; toast=(m)=>_t.push(m); setTimeout=(f)=>f();`);
  assert.match(a.run('parseCommand("I\'m off today").label'),/Take today off/);
  await a.run('setOff(true)'); assert.equal(a.run('isOff()'),true);
  a.run('_t.length=0; nudge("x","hello")'); assert.equal(a.run('_t.length'),0,'no nudges on a day off');
  assert.equal(a.run('isOff(addDays(todayStr(),1))'),false,'tomorrow is a normal day');
  await a.run('setOff(false)'); assert.equal(a.run('isOff()'),false);
});
