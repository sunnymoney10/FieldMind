const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {app}=require('./harness.cjs');

test('participation ledger keeps visits, source, capacity measures and missing values separate',()=>{
  const a=app();
  const summary=JSON.parse(a.run(`S.accounts={s:{name:"Synthetic",list:"approved"}};
    S.notes={s:{visits:[{id:"legacy",at:"2026-11-01T12:00:00Z",result:"optin",kw:5}],
    participation:[{id:"up",date:"2026-12-01",kind:"upgrade",detail:"=example",capacity:{gross:1.8,incremental:0},discovery:{kind:"assisted",anchorId:"a"}},
    {id:"add",date:"2026-12-01",kind:"byok",capacity:{}},{id:"bad",date:"2026-12-02",kind:"unsupported"}]}};
    JSON.stringify(participationSummary(participationRows()))`));
  assert.deepEqual(summary,{counts:{upgrade:1,byok:1},capacity:{gross:1.8,incremental:0}});
  assert.equal(a.run('stats("2026-11").kw'),5);
  assert.equal(a.run('stats("2026-12").visits'),0);
  assert.equal(a.run('participationCSV().split("\\n").length'),3);
  assert.match(a.run('participationCSV()'),/assisted,a,1.8,0,,,,'=example/);
});

test('mobile outcome entry supports multiple changes on one visit and evidence-backed correction',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/' ? r.fulfill({
      contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')
    }) : r.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{
      startReal();
      S.accounts.s={id:'s',name:'Synthetic Shop',list:'approved'};
      S.accounts.fictional={id:'fictional',name:'Synthetic Anchor',list:'mimo'}; // links to a stop that doesn't exist are dropped on load
      note('s').visits.push({id:'v1',at:new Date().toISOString(),result:'followup',discovery:{kind:'assisted',anchorId:'fictional'}});
      UI.briefTab='notes';openAccount('s');
    });
    const button=name=>page.getByRole('button',{name,exact:true});
    await button('Add outcome').click();
    await page.getByLabel('Participation outcome',{exact:true}).selectOption('upgrade');
    await page.getByText('Capacity and evidence',{exact:true}).click();
    await page.getByLabel('Verified incremental kW',{exact:true}).fill('0');
    await button('Save outcome').click();
    assert.equal(await page.locator('#pform').count(),1);
    await page.getByLabel('Verified incremental kW source').fill('Synthetic verification, December 3');
    await page.evaluate(()=>{window.originalSave=Store.saveNote;Store.saveNote=async()=>false;});
    await button('Save outcome').click();
    assert.equal(await page.evaluate(()=>participationRows().length),0);
    await page.evaluate(()=>{Store.saveNote=window.originalSave;});
    await button('Save outcome').click();
    await button('Add outcome').click();
    await page.getByLabel('Participation outcome',{exact:true}).selectOption('byok');
    await button('Save outcome').click();
    await button('Review outcome').first().click();
    await page.getByText('Capacity and evidence',{exact:true}).click();
    await page.getByLabel('Credited kW',{exact:true}).fill('0.6');
    await page.getByLabel('Credited kW source').fill('Synthetic statement');
    await page.evaluate(()=>{Store.saveNote=async()=>false;});
    await button('Save outcome').click();
    assert.equal(await page.evaluate(()=>participationRows().some(r=>r.event.corrections)),false);
    await page.evaluate(()=>{Store.saveNote=window.originalSave;});
    await button('Save outcome').click();
    await page.waitForSelector('#pform',{state:'detached'});
    await page.reload();
    await page.waitForFunction(()=>participationRows().length===2);
    const result=await page.evaluate(()=>({visits:allVisits().length,rows:participationRows(),summary:breakdownHtml()}));
    assert.equal(result.visits,1);
    assert.equal(new Set(result.rows.map(r=>r.event.id)).size,2);
    for(const {event:e} of result.rows){
      assert.equal(e.visitId,'v1');
      assert.deepEqual(e.discovery,{kind:'assisted',anchorId:'fictional'});
    }
    const edited=result.rows[1].event;
    assert.equal(edited.capacity.credited,0.6);
    assert.equal(edited.corrections.length,1);
    assert.deepEqual(edited.corrections[0].prior.capacity,{});
    assert.deepEqual(edited.corrections[0].prior.sources,{});
    assert.equal(edited.corrections[0].prior.kind,'byok');
    assert.ok(Number.isFinite(Date.parse(edited.corrections[0].correctedAt)));
    await page.evaluate(()=>openParticipation('s',null,participationRows()[1].event.id));
    await page.getByText('Correction history (1)',{exact:true}).click();
    await button('Save outcome').click();
    assert.equal(await page.evaluate(()=>participationRows()[1].event.corrections.length),1);
    assert.match(result.summary,/Verified incremental kW/);
    await page.evaluate(()=>openParticipation('s',null,participationRows()[1].event.id));
    await page.getByLabel('Credited kW',{exact:true}).fill('0');
    await page.getByLabel('Credited kW source').fill('Synthetic corrected statement');
    await button('Save outcome').click();
    const current=await page.evaluate(()=>participationRows()[1].event);
    assert.equal(current.capacity.credited,0);
    assert.equal(current.corrections[1].prior.capacity.credited,0.6);
    assert.equal(current.corrections[1].prior.sources.credited,'Synthetic statement');
    assert.equal(await page.evaluate(()=>participationSummary(participationRows()).capacity.credited),0);
    assert.equal(await page.evaluate(()=>participationCSV().split('\n').length),3);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
