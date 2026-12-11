// GPS miles survive the phone pausing FieldMind while Maps navigates. Synthetic points only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('a jump after a pause counts as estimated road miles; GPS errors and standing still do not',()=>{
  const a=app(); const t0=Date.parse('2026-12-10T15:00:00Z');
  const step=(p1,t1,p2,t2)=>a.run(`driveStep({pt:${JSON.stringify(p1)},t:${t1}},${JSON.stringify(p2)},${t2})`);
  const gap=step([35.0,-78.3],t0,[35.1,-78.3],t0+15*60000); // about 6.9 mi in 15 min, no fixes between
  assert.ok(gap.gap>8 && gap.gap<9,'straight line × road factor'); assert.equal(gap.measured,0);
  const live=step([35.0,-78.3],t0,[35.0005,-78.3],t0+5000); assert.ok(live.measured>0 && !live.gap,'a normal fix is measured');
  assert.ok(step([35.0,-78.3],t0,[35.5,-78.3],t0+60000).skip,'faster than driving is a GPS error');
  assert.ok(step([35.0,-78.3],t0,[35.00001,-78.3],t0+600000).still);
  assert.equal(a.run('driveStep(null,[35,-78],1)'),null);
});
test('the last fix is kept on the phone for the running drive only, and forgotten when it ends',()=>{
  const a=app();
  a.run(`_drive.entryId="d1"; _drive.last={pt:[35,-78],t:1}; keepDriveLast()`);
  assert.equal(a.run('JSON.stringify(restoreDriveLast("d1"))'),'{"pt":[35,-78],"t":1}');
  assert.equal(a.run('restoreDriveLast("other")'),null,'never applied to a different drive');
  a.run('stopDriveMiles()'); assert.equal(a.run('restoreDriveLast("d1")'),null);
  assert.equal(a.run('gpsMilesText({gpsMiles:12.34, gpsGap:8.2})'),'about 12.3 mi by GPS');
  assert.equal(a.run('gpsMilesText({gpsMiles:2})'),'2.0 mi by GPS');
});
