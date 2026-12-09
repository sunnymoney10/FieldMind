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
test('an exported list carries public listing fields only, with locally run and AC flags',()=>{
  const a=app(); a.run(`startReal();`);
  const csv=a.run(`bizListCsv([{name:'Synthetic Nails',addr:'1 Fiction Ln',city:'Wilson',zip:'27893',phone:'252-555-0101',tags:{shop:'beauty',beauty:'nails'},ll:[35.7,-77.9]}])`);
  const [head,row]=csv.split('\n');
  assert.match(head,/^Name,Address,City,ZIP,Phone/); assert.match(row,/^Synthetic Nails,1 Fiction Ln,Wilson,27893,252-555-0101/);
  assert.doesNotMatch(head,/Account|Premise|Meter/i);
});
test('a pocket marked come back on a date shows up when due',()=>{
  const a=app(); a.run(`startReal(); S.meta.territories=[{id:'t',name:'Synthetic strip',pts:[[0,0],[0,1],[1,1]],kind:'back',back:'2030-01-05'}];`);
  assert.equal(a.run(`areasDueBack('2030-01-06').length`),1); assert.equal(a.run(`areasDueBack('2030-01-04').length`),0);
  assert.match(a.run(`areaLine(S.meta.territories[0])`),/Come back/);
});
test('Piggly Wiggly reads as independent under a big sign; Westlake Ace as corporate',()=>{
  const a=app();
  assert.equal(a.run(`brandOwnership('Piggly Wiggly #114')`),'owner');
  assert.equal(a.run(`brandOwnership('Westlake Ace Hardware')`),'corp');
  assert.equal(a.run(`brandOwnership('Ace Hardware of Wilson')`),'owner');
  assert.match(a.run(`OWNERSHIP.owner.t`),/Independent/);
});
