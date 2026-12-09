const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {app}=require('./harness.cjs');

function seed(){
  startReal();
  S.meta.batches=[{id:'b1',file:'Synthetic assignment',premises:2}];
  function shop(id,addr,extra){
    S.accounts[id]={id,name:'Synthetic '+id,addr,city:'Exampleville',list:'mimo',sourceRows:[{_batch:'b1'}],...extra};
  }
  shop('anchor','10 Example Lane',{suppressed:true});
  shop('suite','10 Example Lane Ste 2');
  shop('assisted','10 Example Lane Suite 3',{list:'rep',sourceRows:[],discovery:{kind:'assisted',anchorId:'anchor'}});
  shop('independent','9 Example Street',{list:'rep',sourceRows:[],discovery:{kind:'independent'}});
}

test('assignment scope includes linked discoveries and keeps suites distinct',()=>{
  const a=app();a.run('('+seed.toString()+')()');
  const rows=JSON.parse(a.run('JSON.stringify(prepRows("b1","2030-01-07"))'));
  assert.deepEqual(rows.map(r=>r.id),['anchor','suite','assisted']);
  assert.ok(rows[0].reasons.includes('Shared building · suite unspecified'));
  assert.ok(rows[0].flags.includes('restricted'));
  assert.ok(rows[0].flags.includes('hours'));
  assert.ok(!rows[1].reasons.some(t=>t.startsWith('Shared building')));
  assert.ok(!rows[2].flags.includes('identity'));
  assert.equal(a.run('S.notes.anchor'),undefined);
});

test('route-day exclusions survive retry and reload and retain the original restriction',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/'?r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')}):r.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(seed);
    const button=name=>page.getByRole('button',{name,exact:true});
    const prep=async()=>{ await page.evaluate(()=>{UI.sheet=null;document.querySelector('#sheet').hidden=true;setTab('stops');}); await page.locator('[data-act="stopsmore"]').click(); await page.locator('#sheet [data-act="prep"]').click(); }; // under Stops → More
    await prep();
    await page.locator('#prepBatch').selectOption('b1');
    await page.locator('#prepFilter').selectOption('restricted');
    await button('Open record').click();
    await page.locator('#sheetBack').click();
    await button('Route decision').click();
    await page.locator('#prepReason').fill('Synthetic review needed');
    await page.evaluate(()=>{window.originalSave=Store.saveNote;Store.saveNote=async()=>false;});
    await button('Set aside for this date').click();
    assert.equal(await page.evaluate(()=>note('anchor').prepDecisions),undefined);
    await page.evaluate(()=>{Store.saveNote=window.originalSave;});
    await button('Set aside for this date').click();
    await page.locator('#prepFilter').waitFor();
    assert.deepEqual(await page.evaluate(()=>activeRouteIds(todayStr())),['suite','assisted']);
    assert.ok(await page.evaluate(()=>activeRouteIds('2099-01-01').includes('anchor')));
    await page.reload();
    await page.waitForFunction(()=>S.notes.anchor?.prepDecisions?.length===1);
    await prep();
    assert.equal(await page.locator('#prepBatch').inputValue(),'b1');
    await page.locator('#prepFilter').selectOption('deferred');
    await button('Route decision').click();
    await button('Restore to route').click();
    await page.locator('#prepFilter').waitFor();
    assert.deepEqual(await page.evaluate(()=>note('anchor').prepDecisions.map(e=>e.action)),['defer','restore']);
    assert.equal(await page.evaluate(()=>S.accounts.anchor.suppressed),true);
    assert.ok(await page.evaluate(()=>activeRouteIds(todayStr()).includes('anchor')));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
