// "252": stops whose phone has that area code. Separate from place search. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('area code reads from the phone and filters pins',()=>{
  const a=app(); a.run(`startReal(); mapRefresh=()=>{}; toast=()=>{};
    S.accounts.a={id:'a',name:'A',addr:'1 A St',phone:'(252) 555-0101'}; S.accounts.b={id:'b',name:'B',addr:'2 B St',phone:'+1 919-555-0102'}; S.accounts.c={id:'c',name:'C',addr:'3 C St'};`);
  assert.equal(a.run('areaCodeOf("a")'),'252'); assert.equal(a.run('areaCodeOf("b")'),'919'); assert.equal(a.run('areaCodeOf("c")'),'');
  a.run('setAreaCode("252")');
  assert.equal(a.run('pinVisible("a")'),true); assert.equal(a.run('pinVisible("b")'),false);
  a.run('setAreaCode(null)'); assert.equal(a.run('pinVisible("b")'),true);
  assert.match(a.run('parseCommand("252 numbers").label'),/Stops with a 252 number/);
  assert.equal(a.run('parseCommand("27893")?.label?.includes("number")||false'),false,'a ZIP is not an area code');
});
