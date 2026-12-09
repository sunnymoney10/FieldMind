// Clearing a route can also remove the stops it brought in that were never knocked; knocked stops and the imported list stay. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
const setup=a=>a.run(`startReal(); Store.saveNote=async()=>true; Store.saveAccounts=async()=>true; Store.saveMeta=async()=>true; Store.deleteNote=async()=>true; mapRefresh=()=>{}; render=()=>{}; saveRoute=()=>{};
  const mk=(id,extra)=>S.accounts[id]={id,name:id,addr:id+' Fiction Ln',city:'Raleigh',...extra};
  mk('imp',{list:'approved'}); mk('r1',{list:'rep',origin:'rep'}); mk('r2',{list:'rep',origin:'rep'}); mk('knocked',{list:'rep',origin:'rep'});
  S.notes={knocked:{visits:[{id:'v',at:new Date().toISOString(),result:'dm_absent'}]}};
  UI.mapRoute={ids:['imp','r1','r2','knocked'], added:['r1','r2','knocked']};`);
test('only stops you added and never knocked count as unknocked',()=>{
  const a=app(); setup(a);
  assert.deepEqual(JSON.parse(JSON.stringify(a.run('untouchedStops()'))).sort(),['r1','r2']);
});
test('clear route and remove unknocked keeps knocked and imported stops; Undo brings everything back',async()=>{
  const a=app(); setup(a); a.run('dismissSheet=()=>{}; var _u; toast=(m,x)=>{ _u=x; };');
  await a.run('clearRoute2("all")');
  assert.deepEqual(JSON.parse(JSON.stringify(Object.keys(a.run('S.accounts')))).sort(),['imp','knocked']);
  assert.equal(a.run('UI.mapRoute'),null);
  assert.equal(a.run('S.notes.knocked.visits.length'),1);
  await a.run('_u.fn()');
  assert.deepEqual(JSON.parse(JSON.stringify(Object.keys(a.run('S.accounts')))).sort(),['imp','knocked','r1','r2']);
  assert.equal(a.run('UI.mapRoute.ids.length'),4);
});
test('just clear the route keeps every stop',async()=>{
  const a=app(); setup(a); a.run('dismissSheet=()=>{}; toast=()=>{};');
  await a.run('clearRoute2("route")');
  assert.equal(Object.keys(a.run('S.accounts')).length,4); assert.equal(a.run('UI.mapRoute'),null);
});

test('opening a record leaves an empty contact; the stop still counts as unknocked, and a ZIP can be cleared',()=>{
  const {app}=require('./harness.cjs'); const a=app();
  a.run(`startReal(); S.accounts.r={id:'r',name:'Synthetic Cafe',addr:'1 Fiction Ln',zip:'27893',list:'rep',origin:'rep'};
    S.accounts.i={id:'i',name:'Synthetic Shop',addr:'2 Fiction Ln',zip:'27893',list:'approved'};
    S.accounts.k={id:'k',name:'Synthetic Gym',addr:'3 Fiction Ln',zip:'27893',list:'approved'};
    note('r'); note('i'); S.notes.k={visits:[{id:'v',at:'2030-01-01T10:00:00Z',result:'dm_absent'}]};`);
  assert.equal(a.run('untouched("r")'),true);
  assert.deepEqual(JSON.parse(a.run('JSON.stringify(unknockedByZip())')),[['27893',['r','i']]]);
});
