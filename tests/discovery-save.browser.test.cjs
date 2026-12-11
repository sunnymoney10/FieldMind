const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {html}=require('./harness.cjs');

test('device source correction fails cleanly, retries once, and survives reload and restore',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',route=>route.request().url()==='https://fieldmind.test/'
      ?route.fulfill({contentType:'text/html',body:html}):route.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    const before=await page.evaluate(()=>{
      startReal();
      S.accounts.a={id:'a',name:'Synthetic studio',addr:'1 Example Way'};
      const at=new Date().toISOString();
      S.notes.a={visits:[{id:'absent',at,result:'followup'},
        {id:'unknown',at,result:'optin',discovery:{kind:'unknown'}},
        {id:'known',at,result:'followup',discovery:{kind:'independent'}}]};
      Store.saveLocal();window.saveDevice=Store.saveLocal;Store.saveLocal=()=>false;
      openFixSource();return JSON.stringify([S.accounts,S.notes]);
    });
    const button=page.getByRole('button',{name:'My list'});
    await button.click();
    await page.getByText('Source could not be saved. Try again.',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>JSON.stringify([S.accounts,S.notes])),before);
    assert.equal(await button.isVisible(),true);
    await page.evaluate(()=>{window.writes=0;Store.saveLocal=function(){writes++;return saveDevice.call(this);};});
    await button.click();
    await page.waitForFunction(()=>S.accounts.a.discovery?.fixed);
    await page.evaluate(()=>setSource('a','independent'));
    assert.equal(await page.evaluate(()=>writes),1);
    await page.reload();
    await page.waitForFunction(()=>Store.mode==='local' && S.accounts.a);
    const state=await page.evaluate(()=>{
      const restored=readBackup(JSON.stringify({accounts:S.accounts,notes:S.notes,meta:S.meta}));
      return {source:S.accounts.a.discovery,restored:restored.accounts.a.discovery,
        audit:restored.notes.a.visits.map(v=>v.discovery.correction),kinds:S.notes.a.visits.map(v=>v.discovery.kind),counts:stats(todayStr().slice(0,7)).discoveryCounts};
    });
    assert.equal(state.source.kind,'assigned');
    assert.equal(state.source.fixed,true);
    const {id,at,priorAccount}=state.source.correction;
    assert.deepEqual(priorAccount,{kind:'missing'});
    assert.deepEqual(state.audit,[{id,at,prior:'missing'},{id,at,prior:'unknown'},undefined]);
    assert.deepEqual(state.restored,state.source);
    assert.deepEqual(state.kinds,['assigned','assigned','independent']);
    assert.deepEqual(state.counts,{assigned:{visits:2,optins:1},independent:{visits:1,optins:0}});
  }finally{await browser.close();}
});

test('interrupted cloud note write resumes the same correction from a fresh workspace',async()=>{
  const {app}=require('./harness.cjs');
  const prepare=a=>a.run(`startReal(); Store.mode='cloud'; openFixSource=()=>{};closeSheet=()=>{};render=()=>{};
    windowMessages=[];toast=m=>windowMessages.push(m);
    Store.saveAccounts=async()=>{storedAccounts=JSON.stringify(S.accounts);return true;};`);
  const first=app();prepare(first);
  first.run(`S.accounts.a={id:'a',name:'Synthetic shop',addr:'1 Test St',list:'approved',discovery:{kind:'unknown'}};
    S.notes.a={visits:[{id:'v',at:'2025-01-15T12:00:00Z',result:'optin',discovery:{kind:'unknown'}}]};
    storedNotes=JSON.stringify(S.notes); Store.saveNote=async()=>{throw Error('synthetic interruption');};`);
  await first.run('setSource("a","assigned")');
  assert.match(first.run('windowMessages.at(-1)'),/interrupted/);
  const restart=app();prepare(restart);
  restart.set('backup',JSON.stringify({accounts:JSON.parse(first.run('storedAccounts')),notes:JSON.parse(first.run('storedNotes'))}));
  restart.run(`S=readBackup(backup); noteWrites=0; Store.saveNote=async()=>{noteWrites++;return true;};`);
  const operation=JSON.parse(restart.run('JSON.stringify(S.accounts.a.discovery.correction)'));
  assert.deepEqual(operation.priorAccount,{kind:'unknown'});
  assert.equal(restart.run('unsourcedStops().join()'),'a');
  await restart.run('setSource("a","independent")');
  assert.equal(restart.run('noteWrites'),0);
  await restart.run('Promise.all([setSource("a","assigned"),setSource("a","assigned")])');
  assert.equal(restart.run('noteWrites'),1);
  assert.deepEqual(JSON.parse(restart.run('JSON.stringify(S.notes.a.visits[0].discovery.correction)')),{id:operation.id,at:operation.at,prior:'unknown'});
  assert.equal(restart.run('unsourcedStops().length'),0);
  assert.equal(restart.run('stats("2025-01").discoveryCounts.assigned.optins'),1);
  assert.match(restart.run('visitsCSV()'),/,assigned,,/);
  assert.match(restart.run('discoveryEvidenceCSV("2025-01")'),/,assigned,assigned,visit_correction,,1,1$/);
  assert.equal(restart.run('discoveryOf(S.accounts.a).correction'),undefined);
  restart.run('S.notes.a.visits.push({id:"later-import",at:"2025-01-14T12:00:00Z",result:"followup"})');
  assert.equal(restart.run('unsourcedStops().length'),0);
});
