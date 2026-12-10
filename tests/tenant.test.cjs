// A new business in the same unit: renaming the stop to the new sign. Synthetic places only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('a real rename is a new tenant; a spelling fix is not',()=>{
  const a=app();
  assert.equal(a.run('isNewTenant("Sample Hair Salon","Example Indian Grocery")'),true);
  assert.equal(a.run('isNewTenant("Janes Salon","Jane\'s Hair Salon")'),false);
  assert.equal(a.run('isNewTenant("Example Grill","Example Grill & Bar")'),false);
  assert.equal(a.run('isNewTenant("The Shop","Shop")'),false);
});
test('moving in archives the old visits, clears the old listing details, keeps stats, hides the old listing pin',()=>{
  const a=app();
  a.run(`(()=>{ const r={name:"Sample Hair Salon",addr:"10 Fiction Ln",city:"Clinton",zip:"28328",phone:"910-555-0100",bizType:"Salon or barber",list:"rep",origin:"rep",pin:{lat:35,lon:-78.3}}; r.id=accountId(r);
    S.accounts={[r.id]:r}; S.notes={[r.id]:{visits:[{id:"v1",at:new Date().toISOString(),result:"dm_absent"}], ret:{date:"2026-12-20"}}}; globalThis._id=r.id;
    const next={name:"Example Indian Grocery",addr:r.addr,city:r.city,zip:r.zip,phone:r.phone,bizType:r.bizType};
    S.accounts[r.id]={...Object.fromEntries(Object.entries(r).filter(([k])=>!TENANT_FIELDS.includes(k))), ...moveInTenant(r.id, r, next)}; })()`);
  const acct=JSON.parse(a.run('JSON.stringify(S.accounts[_id])')), n=JSON.parse(a.run('JSON.stringify(S.notes[_id])'));
  assert.equal(acct.name,"Example Indian Grocery"); assert.equal(acct.addr,"10 Fiction Ln");
  assert.equal(acct.bizType,undefined,'the salon type went with the salon'); assert.equal(acct.phone,undefined,'and its phone'); assert.equal(acct.prior[0].name,"Sample Hair Salon");
  assert.equal(n.visits.length,0); assert.equal(n.ret,undefined); assert.equal(n.prior[0].visits.length,1);
  assert.equal(a.run('allVisitsOf(S.notes[_id]).length'),1,'the door still counts in stats');
  assert.equal(a.run('nearestNamed({name:"Sample Hair Salon", ll:[35.0001,-78.3]})'),a.run('_id'),'the old listing maps to the updated stop, so its pin hides');
});
