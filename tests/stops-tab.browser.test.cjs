// Stops tab: stacked cards grouped by what's next; a stack fans out, a card opens in place. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('Stops tab stacks cards, fans a stack out and opens a card in place',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:process.env.SHOT?2:1}); const p=await ctx.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url()); if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')}); return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal();
      const names=['Synthetic Salon','Fiction Diner','Sample Hardware','Example Bakery','Demo Fitness','Test Auto Care'];
      names.forEach((n,i)=>{ S.accounts['s'+i]={id:'s'+i,name:n,addr:(10+i)+' Fiction Ln',city:'Raleigh',phone:i<2?'252-555-010'+i:'919-555-010'+i}; });
      S.notes.s5={visits:[{date:'2026-12-01',result:'optin'}]};
      S.notes.s4={visits:[{date:'2026-12-01',result:'dm_absent'}],ret:{date:'2026-12-01'}};
      render(); });
    assert.equal(await p.locator('nav.tabs button[data-tab]').count(),4);
    await p.locator('nav.tabs button[data-tab="stops"]').click();
    await p.locator('.sg[data-sg="new"]').waitFor();
    assert.match(await p.locator('.today-h h1').textContent(),/Stops/);
    assert.equal(await p.locator('.sg[data-sg="new"].stacked .sc').count(),3);
    assert.equal(await p.locator('.stops-next').count(),1);
    if(process.env.SHOT) await p.screenshot({path:process.env.SHOT+'/stops-1.png'});
    await p.locator('.sg[data-sg="new"] .sg-h').click();
    assert.equal(await p.locator('.sg[data-sg="new"].fan .sc').count(),4);
    await p.waitForTimeout(400);
    await p.locator('.sg[data-sg="new"] [data-sct="s1"]').click();
    await p.locator('.sc.open[data-sc="s1"] .quick-log').waitFor();
    if(process.env.SHOT){ await p.waitForTimeout(400); await p.screenshot({path:process.env.SHOT+'/stops-2.png'}); }
    await p.locator('#q').fill('252');
    await p.locator('[data-act="acset"]').click();
    assert.equal(await p.locator('.sg .sc').count(),2);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
