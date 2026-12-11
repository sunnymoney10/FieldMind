const test=require('node:test');
const assert=require('node:assert/strict');
const {app}=require('./harness.cjs');

// Synthetic stop only. BYOK only (a cycling bump for a business already in the program): nothing is installed,
// so the card never asks for a tech or walks install steps.
const setup=`S.accounts={};S.notes={};S.meta={techs:[{id:'ta',name:'Tech A'},{id:'tb',name:'Tech B'}]};
  S.accounts.u={id:'u',name:'Synthetic Upgrade',addr:'1 Main St',city:'Sample City',zip:'28000'};
  const n=note('u'); n.existing={level:'30',devices:1};
  n.visits.push({id:'vu',at:'2026-11-01T12:00:00Z',result:'optin',plan:'byok',upgrade:'30-75',level:'75'});
  n.enroll={stage:'submitted',upgrade:'30-75',level:'75',history:[{stage:'agreed',at:'2026-11-01T12:00:00Z'},{stage:'submitted',at:'2026-11-01T12:00:00Z'}]};`;

test('BYOK only: no tech line and no install steps on the enrollment card',()=>{
  const a=app(); a.run(setup);
  const h=a.run(`enrollCard('u')`);
  assert.doesNotMatch(h,/Not on a tech yet|Assign/);
  assert.doesNotMatch(h,/Install scheduled|>Installed</);
  assert.match(h,/Confirmed/); assert.match(h,/First credit verified/);
  assert.deepEqual([...a.run(`enrollNext(S.notes.u.enroll)`)],['confirmed','Confirmed']);
  a.run(`S.notes.u.enroll.stage='confirmed'`);
  assert.equal(a.run(`enrollNext(S.notes.u.enroll)[0]`),'credit_verified','confirmed goes straight to the credit check');
});

test('BYOK only stays off install runs and the tech list',()=>{
  const a=app(); a.run(setup);
  assert.deepEqual([...a.run(`pendingInstalls('2026-12-04')`)],[]);
});

test('BYOK only: the credit check comes due from Duke confirming it',()=>{
  const a=app(); a.run(setup);
  a.run(`S.notes.u.enroll.stage='confirmed'; S.notes.u.enroll.history.push({stage:'confirmed',at:'2026-09-01T12:00:00Z'})`);
  assert.equal(a.run(`enrollAction('u', new Date('2026-12-01T12:00:00Z'))?.k`),'credit');
});

test('thermostat enrollments keep every install step',()=>{
  const a=app(); a.run(setup); a.run(`delete S.notes.u.enroll.upgrade; S.notes.u.enroll.stage='confirmed'`);
  assert.equal(a.run(`enrollNext(S.notes.u.enroll)[0]`),'install_scheduled');
});
