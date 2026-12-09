// A day nobody entered is unknown, not closed. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('only Monday known: on a Tuesday the stop is not called closed',()=>{
  const a=app(); a.run(`startReal(); S.accounts.x={id:'x',name:'Synthetic Mart',addr:'1 Fiction Ln'}; S.notes.x={siteSchedule:{days:{mon:{open:'07:00',close:'22:00'}}}};`);
  const t=JSON.parse(a.run(`JSON.stringify(openStatusLine(stopWeek('x'), new Date('2030-01-08T11:00:00')))`)); // a Tuesday
  assert.match(t.t,/Today's hours not known/); assert.notEqual(t.tone,'bad');
});
test('presets cover the common windows and read back from saved days',()=>{
  const a=app();
  assert.deepEqual(JSON.parse(a.run(`JSON.stringify(hoursValueOf({open:'09:00',close:'17:00'}))`)),{v:'09:00-17:00',open:'09:00',close:'17:00'});
  assert.equal(a.run(`hoursValueOf({close:null}).v`),'closed');
  assert.equal(a.run(`hoursValueOf({open:'06:30',close:'14:00'}).v`),'custom');
  assert.equal(a.run(`hoursValueOf(null).v`),'');
});
