const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {app}=require('./harness.cjs');

test('a subsequent visit can replace or close a plan without recording a completed appointment',()=>{
  const a=app();
  const events=JSON.parse(a.run(`(()=>{
    const n={ret:{date:"2026-12-08",attempts:2}};
    changeCommitment(n,"planned",{kind:"confirmed",date:"2026-12-09"},"v1");
    changeCommitment(n,"closed",null,"v2");
    return JSON.stringify([n.ret,n.commitmentHistory]);
  })()`));
  assert.equal(events[0],null);
  const history=events[1];
  assert.deepEqual(history.map(e=>e.action),['prior','superseded','planned','closed']);
  assert.equal(history[0].plan.attempts,2);
  assert.equal(history[0].plan.commitmentId,history[1].plan.commitmentId);
  assert.notEqual(history[1].plan.commitmentId,history[2].plan.commitmentId);
  assert.equal(history[2].plan.commitmentId,history[3].plan.commitmentId);
  assert.equal(history[3].visitId,'v2');
});

test('an availability window survives failed save, retry, rescheduling and completion',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/'?r.fulfill({
      contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')
    }):r.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{
      startReal(); S.accounts.s={id:'s',name:'Synthetic Studio',list:'rep'};
      UI.briefTab='notes';openAccount('s');
    });
    const button=name=>page.getByRole('button',{name,exact:true});
    await button('Plan follow-up').click();
    await page.locator('#ckind').selectOption('window');
    await page.getByLabel('Time or window start').fill('13:00');
    await page.getByLabel('Window end (optional)',{exact:true}).fill('12:00');
    await button('Save follow-up').click();
    assert.equal(await page.evaluate(()=>note('s').ret),null);
    await page.getByLabel('Window end (optional)',{exact:true}).fill('15:00');
    await page.locator('#cmethod').selectOption('call');
    await button('Save follow-up').click();
    await button('Mark attempted').waitFor();
    const orig=await page.evaluate(()=>note('s').ret.commitmentId);
    assert.equal(await page.evaluate(()=>{UI.pipelineFilter='calls';return viewSaves().includes('Synthetic Studio');}),true);
    await page.evaluate(()=>{window.originalSave=Store.saveNote; Store.saveNote=async()=>false;});
    await button('Mark attempted').click();
    assert.equal(await page.evaluate(()=>note('s').commitmentHistory.length),1);
    await page.evaluate(()=>{Store.saveNote=window.originalSave;});
    await button('Mark attempted').click();
    await button('Reschedule').click();
    await page.locator('#ckind').selectOption('confirmed');
    await page.getByLabel('Window end (optional)',{exact:true}).fill('');
    await button('Save follow-up').click();
    await button('Mark completed').waitFor();
    assert.equal(await page.evaluate(()=>viewSaves().includes('Synthetic Studio')),false);
    assert.equal(await page.evaluate(()=>{UI.pipelineFilter='firm';return viewSaves().includes('Synthetic Studio');}),true);
    await button('Mark completed').click();
    await button('Plan follow-up').waitFor();
    await page.reload();
    await page.waitForFunction(()=>S.notes.s?.commitmentHistory?.length===4);
    const result=await page.evaluate(()=>({history:note('s').commitmentHistory,active:returnsList(),visits:allVisits()}));
    assert.deepEqual(result.history.map(e=>e.action),['planned','attempted','rescheduled','completed']);
    assert.ok(result.history.every(e=>e.plan.commitmentId===orig));
    assert.equal(result.history[0].plan.endTime,'15:00');
    assert.equal(result.history[2].plan.kind,'confirmed');
    assert.equal(result.history[3].plan.attempts,1);
    assert.deepEqual(result.active,[]);assert.deepEqual(result.visits,[]);assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
