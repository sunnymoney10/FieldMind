const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {html}=require('./harness.cjs');

test('monthly capacity opens its outcome records, counts zero, and preserves missing evidence',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());
    await page.goto('https://fieldmind.test/');await page.waitForFunction(()=>Store.ready);
    await page.evaluate(()=>{
      startReal(); S.accounts.s={id:'s',name:'Synthetic Shop'};
      const n=note('s');
      n.participation=Array.from({length:27},(_,i)=>({id:'e'+String(i).padStart(2,'0'),kind:'upgrade',date:'2030-01-20'}));
      Object.assign(n.participation[0],{visitId:'visit-one',capacity:{credited:0},sources:{credited:'Synthetic <statement>'}});
      n.participation[1].capacity={credited:1.25}; n.participation[2].capacity={credited:-1};
      n.participation[26].date='2030-02-01';n.participation[26].capacity={credited:50};
      UI.month='2030-01';openBreakdown();
    });
    await page.locator('[data-measure=credited]').click();
    const body=page.locator('#sheetBody');
    assert.match(await body.innerText(),/1.25 kW · 2 of 26 outcomes/);
    assert.match(await body.innerText(),/0 kW · Synthetic <statement>/);
    assert.match(await body.innerText(),/1.25 kW · Source unrecorded/);
    assert.match(await body.innerText(),/Visit visit-one/);
    assert.equal(await body.locator('.card').count(),25);
    await page.getByRole('button',{name:'Next',exact:true}).click();
    assert.match(await body.innerText(),/Outcome e25/);
    assert.equal(await body.locator('.card').count(),1);
    await page.locator('#sheetBack').click();
    await page.locator('[data-measure=incremental]').click();
    assert.match(await body.innerText(),/0 of 26 outcomes/);
    assert.equal(await body.locator('[data-k="participation.unrecorded"]').count(),1);
  }finally{await browser.close();}
});
