// Sign-in is a card in place, not a screen: Today asks once after a few visits; "Not now" moves it to You. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('Today asks once to keep stops on all devices, inline; Not now leaves it under You',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url()); if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')}); return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal(); S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh'}; S.notes.a={visits:[{id:'v1',at:new Date().toISOString(),result:'dm_absent'}]}; render(); setTab('today'); });
    assert.equal(await p.locator('#syncCard').count(),0,'not before a few visits');
    await p.evaluate(()=>{ S.notes.a.visits.push({id:'v2',at:new Date().toISOString(),result:'dm_absent'},{id:'v3',at:new Date().toISOString(),result:'followup'}); render(); });
    await p.locator('#syncCard [data-act="signin"]').click();
    await p.locator('#syncCard #si_email').waitFor();
    assert.equal(await p.evaluate(()=>UI.tab),'today','the form opens in place');
    assert.equal(await p.locator('#sheet:not([hidden])').count(),0,'no sign-in screen');
    await p.locator('[data-act="si-cancel"]').click();
    await p.locator('[data-act="syncnotnow"]').click();
    assert.equal(await p.locator('#syncCard').count(),0);
    await p.locator('nav [data-tab="more"]').click();
    await p.getByRole('button',{name:'Sync your devices'}).waitFor();
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
