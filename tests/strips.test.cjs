// Find a strip: nearest tight run of local businesses open (or usually open) now. Synthetic places only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
const plaza=(lat,lon,names,tags={shop:"hairdresser"})=>names.map((n,k)=>({name:n, ll:[lat+k*0.0002, lon], tags, hours:null}));
test('a plaza of local shops beats a lone shop and a strip of chains; nearest good one first',()=>{
  const a=app(); const tue10=`new Date(2026,11,8,10,30)`;
  const items=[
    ...plaza(35.0,-78.0,["Fiction Nails","Example Barber","Sample Salon","Demo Beauty","Test Lashes"]),   // local, near
    ...plaza(35.05,-78.0,["Starbucks","McDonald's","Dollar General","Walgreens","Subway"],{shop:"convenience"}), // chains
    {name:"Lonely Shop", ll:[35.02,-78.0], tags:{shop:"gift"}},
    ...plaza(35.10,-78.0,["Far Nails","Far Barber","Far Salon","Far Beauty","Far Lashes","Far Spa"]),     // local, farther
  ];
  const r=JSON.parse(a.run(`JSON.stringify(findStrips(${JSON.stringify(items)},[35,-78],${tue10}).map(s=>({n:s.doors.map(d=>d.name), live:s.live, mi:+s.mi.toFixed(1)})))`));
  assert.equal(r.length,2,'chains and a lone shop are not strips');
  assert.ok(r[0].n.includes("Fiction Nails")); assert.equal(r[0].live,5);
  assert.ok(r[1].n.includes("Far Spa"));
});
test('closed by the usual hours means no strip, and churches never make one',()=>{
  const a=app();
  const salons=plaza(35.0,-78.0,["A Nails","B Barber","C Salon","D Beauty","E Lashes"]);
  assert.equal(a.run(`findStrips(${JSON.stringify(salons)},[35,-78],new Date(2026,11,7,10,30)).length`),0,'salons are usually closed Mondays');
  const churches=plaza(35.0,-78.0,["First Church","Second Church","Third Church","Fourth Church","Fifth Church"],{amenity:"place_of_worship"});
  assert.equal(a.run(`findStrips(${JSON.stringify(churches)},[35,-78],new Date(2026,11,8,10,30)).length`),0);
});
test('typical hours fill in when a place posts none, and say so as "usually"',()=>{
  const a=app();
  assert.equal(a.run(`typicalStatusAt(kindOf({name:"Example Auto Repair"}), new Date(2026,11,8,9,0))`),'likely_open');
  assert.equal(a.run(`typicalStatusAt(kindOf({name:"Example Auto Repair"}), new Date(2026,11,6,9,0))`),'likely_closed','Sunday');
  assert.equal(a.run(`kindOf({name:"Saint Example United Holy Church"})`),'faith');
  assert.equal(a.run(`kindOf({bizType:"Salon or barber"})`),'beauty');
  assert.match(a.run(`typicalLine({name:"Example Grill"}, new Date(2026,11,8,12,0))`),/restaurants like this are usually open now/);
  assert.equal(a.run(`bizOpenish({name:"X", tags:{shop:"hairdresser"}, hours:null}, new Date(2026,11,8,10,30))`),true);
});
test('"find a strip" and friends start the strip finder',()=>{
  const a=app();
  for(const q of ["find a strip","nearest strip mall","take me to a plaza","find a cluster of businesses"])
    assert.match(a.run(`parseCommand(${JSON.stringify(q)})?.label||""`),/strip/,q);
  assert.equal(a.run(`/strip/.test(parseCommand("restaurants in 28328")?.label||"")`),false);
});
