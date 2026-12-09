// Which brand stores are locally owned and which are corporate. Public brand names only; no records.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('brand stores are sorted into owner-operated, corporate and ask-who-owns-it',()=>{
  const a=app(), own=n=>a.run(`brandOwnership(${JSON.stringify(n)})`);
  assert.equal(own('Piggly Wiggly #12'),'owner'); assert.equal(own('Ace Hardware'),'owner'); assert.equal(own("McDonald's"),'owner');
  assert.equal(own('Rent-A-Center'),'corp'); assert.equal(own('Dollar General'),'corp'); assert.equal(own('Lowes Foods'),'corp');
  assert.equal(own('NAPA Auto Parts'),'mixed');
  assert.equal(own('Shell'),'owner'); assert.equal(own('Shell Ridge Church'),'','short brand words only count as the whole name');
  assert.equal(own('Target Auto Glass'),''); assert.equal(own("Joe's Diner"),'');
});
test("the rep's answer wins, then the brand, then the map's chain flag",()=>{
  const a=app(), k=x=>a.run(`ownershipOf(${JSON.stringify(x)})?.k||""`);
  assert.equal(k({name:'Rent-A-Center', own:'owner'}),'owner');
  assert.equal(k({name:'Rent-A-Center'}),'corp');
  assert.equal(k({name:'Somebrand Tires', chain:true, listing:true}),'chain');
  assert.equal(k({name:'Somebody Tires', listing:true}),'local');
  assert.equal(k({name:'Somebody Tires'}),'','a list stop with no brand stays unknown');
  assert.equal(a.run('isLocallyRun({name:"Piggly Wiggly", chain:true})'),true,'Local only keeps owner-operated brands');
  assert.equal(a.run('isLocallyRun({name:"Dollar General", chain:true})'),false);
});
test('Add business asks kind of business and who owns it as two dropdowns',()=>{
  const a=app(), h=a.run('kindOwnFields({name:"Piggly Wiggly", bizType:"Grocery"})');
  assert.match(h,/<select id="f_bizType"[^]*<option selected>Grocery<\/option>/);
  assert.match(h,/<select id="f_own"[^]*Franchise, owner-operated/);
  assert.match(h,/usually owner-operated/);
  assert.match(a.run('kindOwnFields({bizType:"Bait shop"})'),/<option selected>Bait shop<\/option>/,'an imported type is kept');
});
