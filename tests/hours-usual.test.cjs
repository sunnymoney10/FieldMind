// No posted hours never sets a stop aside: the usual hours for its kind decide, and Google's hours are one tap away.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
const tue10=`new Date(2026,11,8,10,0)`, tue20=`new Date(2026,11,8,20,0)`;
test('a stop with no hours stays a priority stop when its kind is usually open',()=>{
  const a=app();
  a.run(`S.accounts={s:{id:"s",name:"Example Auto Repair",list:"rep"}, c:{id:"c",name:"Saint Example Church",list:"rep"}}; S.notes={}`);
  assert.equal(a.run(`stopHours("s", todayStr(${tue10}), ${tue10}).rank`),0,'usually open: priority');
  assert.match(a.run(`stopHours("s", todayStr(${tue10}), ${tue10}).label`),/usually open now/);
  assert.equal(a.run(`stopHours("s", todayStr(${tue20}), ${tue20}).rank`),2,'after the usual close: check hours, not closed');
  assert.ok(a.run(`stopHours("c", todayStr(${tue20}), ${tue20}).rank`)<4,'never "closed for this route" on a guess');
  assert.equal(a.run(`JSON.stringify(availabilityIds(["s"],"open",${tue10}))`),'["s"]');
});
test('day and time filters keep places that are usually open then',()=>{
  const a=app();
  assert.equal(a.run(`hoursFitOrUsual({name:"Example Salon", tags:{shop:"hairdresser"}, hours:null},{day:0,at:"10:00"},${tue10})`),'usual');
  assert.equal(a.run(`hoursFitOrUsual({name:"Example Salon", tags:{shop:"hairdresser"}, hours:null},{day:0,at:"20:00"},${tue10})`),'unknown');
  assert.equal(a.run(`hoursFitOrUsual({name:"X", hours:parseOsmHours("Mo-Fr 08:00-17:00")},{day:0,at:"10:00"},${tue10})`),'yes','posted hours win');
});
test("the card offers Google's posted hours and, on a stop, Set hours",()=>{
  const a=app();
  const h=a.run(`kcHoursUsual({name:"Example Grill",addr:"1 Fiction Ln",city:"Clinton"}, new Date(2026,11,8,12,0), "id1")`);
  assert.match(h,/Usually open now/); assert.match(h,/google\.com\/maps\/search\/\?api=1&amp;query=Example%20Grill%201%20Fiction%20Ln%20Clinton/); assert.match(h,/data-kc="sitehours"/);
  assert.doesNotMatch(a.run(`kcHoursUsual({name:"Example Grill"})`),/sitehours/,'no Set hours on a business that is not a stop');
});
