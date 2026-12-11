// Swipe to remove: what Remove means depends on where the card sits, and every remove can be undone.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
const setup=a=>a.run(`S.demo=true;S.accounts={s:{id:'s',name:'Saved Shop',addr:'1 A St',list:'mimo'},r:{id:'r',name:'Return Shop',addr:'2 A St',list:'mimo'},g:{id:'g',name:'Go Shop',addr:'3 A St',list:'mimo'},m:{id:'m',name:'Mine',addr:'4 A St',origin:'rep',list:'rep'},l:{id:'l',name:'Listed',addr:'5 A St',list:'mimo'}};
  S.notes={s:{visits:[],today:true},r:{visits:[{id:'v1',at:'2026-12-01T15:00:00Z',result:'dm_absent',sub:'nobody'}],ret:{date:'2030-01-02',kind:'vague',status:'pending'}},g:{visits:[{id:'v2',at:'2026-12-01T15:00:00Z',result:'dm_absent',sub:'nobody'}]}};
  globalThis.toasts=[];toast=(m,o)=>{toasts.push(m);globalThis._undo=o&&o.fn;};render=()=>{};mapRefresh=()=>{};placeAllStops=()=>{};Store.saveNote=async()=>true;Store.saveAccounts=async()=>true;Store.deleteNote=async()=>true;Store.saveMeta=async()=>true;`);
test('Remove is offered only where it means something',()=>{
  const a=app(); setup(a);
  const label=(id,ctx)=>a.run(`(swipeRemoveFor('${id}', ${ctx?`{closest:()=>({dataset:{rmctx:'${ctx}'}})}`:'null'})||{}).label||''`);
  assert.equal(label('s','saved'),'Remove');
  assert.equal(label('r'),'Remove','a dated comeback');
  assert.equal(label('g'),'Remove','a go-back with no date');
  assert.equal(label('m'),'Delete','a stop you added and never knocked');
  assert.equal(label('l'),'','a list stop has nothing to remove: Log only');
});
test('each remove takes effect and Undo puts it back',async()=>{
  const a=app(); setup(a);
  await a.run(`swipeRemove('s',{closest:()=>({dataset:{rmctx:'saved'}})})`); assert.equal(a.run(`S.notes.s.today`),false);
  await a.run(`_undo()`); assert.equal(a.run(`S.notes.s.today`),true);
  await a.run(`swipeRemove('r',null)`); assert.equal(a.run(`!!S.notes.r.ret`),false);
  await a.run(`_undo()`); assert.equal(a.run(`S.notes.r.ret.date`),'2030-01-02');
  await a.run(`swipeRemove('g',null)`); assert.equal(a.run(`goBackKind('g')`),'excluded','off come back');
  await a.run(`_undo()`); assert.notEqual(a.run(`goBackKind('g')`),'excluded');
  await a.run(`swipeRemove('m',null)`); assert.equal(a.run(`!!S.accounts.m`),false);
  await a.run(`_undo()`); assert.equal(a.run(`S.accounts.m.name`),'Mine');
  assert.equal(await a.run(`swipeRemove('l',null)`),false,'nothing happens on a list stop');
});
