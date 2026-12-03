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
      await page.getByRole('button',{name:'Import list',exact:true}).click();
      await page.locator('#file').setInputFiles({
        name,mimeType:'text/csv',buffer:Buffer.from(rows.map(r=>r.join(',')).join('\n'))
      });
      await page.locator('#m_name').waitFor();
    }
    await choose(fixtures.mimoRows,'synthetic-mimo.csv');
    await page.locator('[data-act="doimport"]').click();
    await page.locator('#q').waitFor();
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
    await page.locator('#q').waitFor();
    await page.reload();
    await page.waitForFunction(()=>Store.mode==='local' && !S.demo);
    const row=page.locator('[data-open]');
    assert.equal(await row.count(),1);
    assert.match(await row.innerText(),/Don't contact/);
    await row.click();
    assert.equal(await page.locator('[data-act="visit"]').isDisabled(),true);
    assert.equal(await page.locator('[data-act="liveresearch"]').isDisabled(),true);
    assert.deepEqual(await page.evaluate(()=>[S.meta.batches.length,Object.values(S.accounts)[0].sourceRows.length]),[2,2]);
  }finally{await browser.close();}
});
