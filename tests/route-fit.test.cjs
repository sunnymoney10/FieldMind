const test=require('node:test');
const assert=require('node:assert/strict');
const {app}=require('./harness.cjs');

test('route distinguishes after-hours customers, cooling and contact restrictions',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic shop'};
    const site=note('x').siteSchedule={days:{mon:{close:'17:00',occupancy:'empty'}},special:'none',cooling:'runs'};
    const fit=()=>stopHours('x','2030-01-07',new Date('2030-01-07T12:00:00'));`);
  assert.equal(a.run('fit().rank'),0);
  assert.equal(a.run("site.special='camps';fit().rank"),3);
  assert.equal(a.run("site.special='none';site.cooling='neither';fit().rank"),3);
  assert.equal(a.run("S.accounts.x.suppressed=true;fit().rank"),5);
});
