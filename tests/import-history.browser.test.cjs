const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {html}=require('./harness.cjs');
const fixtures=require('./fixtures/scenarios.json');

test('list updates survive reload and a failed local save can be retried',async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.FIELDMIND_CHROMIUM, args:['--no-sandbox']
  });
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/'
      ? r.fulfill({contentType:'text/html',body:html}) : r.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    async function choose(rows,name){
      await page.locator('[data-tab="more"]').click();
      await page.getByRole('button',{name:/^Import a list/}).click();
      await page.locator('#file').setInputFiles({
        name,mimeType:'text/csv',buffer:Buffer.from(rows.map(r=>r.join(',')).join('\n'))
      });
      await page.locator('#m_name').waitFor();
    }
    await choose(fixtures.mimoRows,'synthetic-mimo.csv');
    await page.locator('[data-act="doimport"]').click();
    await page.waitForFunction(()=>UI.tab==='route' && document.querySelector('#sheet').hidden); // import lands on the map
    await choose(fixtures.updatedRows,'synthetic-update.csv');
    await page.evaluate(()=>{
      window.originalSet=Storage.prototype.setItem;
      Storage.prototype.setItem=()=>{throw new Error('Simulated quota');};
    });
    await page.locator('[data-act="doimport"]').click();
    assert.equal(await page.locator('#sheetTitle').innerText(),'Import a list');
    assert.equal(await page.evaluate(()=>S.meta.batches.length),1);
    await page.evaluate(()=>{Storage.prototype.setItem=window.originalSet;});
    await page.locator('[data-act="doimport"]').click();
    await page.waitForFunction(()=>UI.tab==='route' && document.querySelector('#sheet').hidden); // import lands on the map
    await page.reload();
    await page.waitForFunction(()=>Store.mode==='local' && !S.demo);
    // Stops are keyed by name + address: the former and the new tenant are separate stops at one address,
    // and the do-not-contact hold at that address carries to the new tenant.
    await page.locator('nav [data-tab="stops"]').click(); await page.locator('[data-act="stopsmore"]').click(); await page.locator('[data-mode="list"]').click(); // Plan a day lives under Stops → More
    const rows=page.locator('#view [data-open]');
    assert.equal(await rows.count(),2);
    for(const t of await rows.allTextContents()) assert.match(t,/Don't contact/); // textContent: off-screen rows skip layout (content-visibility)
    await page.locator('[data-open]',{hasText:'Synthetic New Tenant'}).click();
    assert.equal(await page.locator('[data-act="visit"]').isDisabled(),true);
    assert.equal(await page.locator('[data-act="liveresearch"]').isDisabled(),true);
    assert.equal(await page.evaluate(()=>S.meta.batches.length),2);
    // Nothing from the list but names, addresses and holds is kept on the device
    const stored=await page.evaluate(()=>localStorage.getItem('fieldmind.v1'));
    for(const secret of ['SYN-P3','SYN-HIST','SYN-NEXT','Synthetic Legacy Thermostat']) assert.ok(!stored.includes(secret),secret);
  }finally{await browser.close();}
});
