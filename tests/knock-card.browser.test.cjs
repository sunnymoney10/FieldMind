const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const SHOTS=process.env.FIELDMIND_SHOTS||'';

async function setup(browser, opts={}){
  const page=await browser.newPage({viewport:{width:390,height:844}, colorScheme:opts.dark?'dark':'light'});
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
    const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
    if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
    if(u.host==='nominatim.openstreetmap.org' && u.pathname==='/reverse') return r.fulfill({contentType:'application/json',body:JSON.stringify({lat:'35.7801',lon:'-78.6401',address:{house_number:'12',road:'Fiction Ln',town:'Raleigh',postcode:'27601'}})});
    return r.abort();
  });
  await page.goto('https://fieldmind.test/');
  await page.waitForFunction(()=>Store.mode==='local');
  // Two synthetic stops near each other, already on the map.
  await page.evaluate(()=>{ startReal();
    S.accounts={a:{id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved',pin:{lat:35.7801,lon:-78.6401}},
                b:{id:'b',name:'Sample Deli',addr:'9 Fiction Ln',city:'Raleigh',list:'approved',pin:{lat:35.7809,lon:-78.6392}}};
    S.notes={}; S.meta.showBizPins=false; render(); });
  await page.waitForFunction(()=>_fmMap && _pinLayers.a);
  await page.evaluate(()=>_fmMap.setView([35.7804,-78.6397],17,{animate:false}));
  return page;
}

test('tap a stop: card, one question, a smart return time, then the next stop',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await setup(browser);
    await p.evaluate(()=>_pinLayers.a.fire('click'));
    await p.locator('.kc.in').waitFor();
    if(SHOTS) await p.waitForTimeout(400), await p.screenshot({path:SHOTS+'/card.png'});
    await p.getByRole('button',{name:'DM unavailable'}).click();
    await p.getByText('Who did you reach?').waitFor();
    const chosen=await p.locator('.kc-c.on').allTextContents();
    assert.deepEqual(chosen,['No follow-up'],'no reason or appointment invented');
    assert.deepEqual(await p.locator('.kc-c[data-kc="when"]').evaluateAll(b=>b.map(x=>x.dataset.v.split('|')[1]||'')),['','','',''],'unknown hours offer days, never invented times');
    await p.getByRole('button',{name:'Nobody available'}).click();
    const tomorrow=await p.evaluate(()=>addDays(todayStr(),1));
    await p.locator('[data-kc-date]').fill(tomorrow);
    await p.locator('[data-kc-time]').fill('10:30');
    if(SHOTS) await p.screenshot({path:SHOTS+'/step.png'});
    await p.getByRole('button',{name:'Save',exact:true}).click();
    await p.locator('.kc-done').waitFor();
    if(SHOTS) await p.waitForTimeout(500), await p.screenshot({path:SHOTS+'/done.png'});
    const n=await p.evaluate(()=>S.notes.a);
    assert.equal(n.visits.length,1); assert.equal(n.visits[0].result,'dm_absent'); assert.equal(n.visits[0].sub,'nobody');
    assert.equal(n.ret?.date,tomorrow,'explicit follow-up is planned'); assert.equal(n.ret?.time,'10:30');
    assert.ok(!('lat' in n.visits[0]) && !('lng' in n.visits[0]),'no location is stored on the visit');
    assert.match(await p.locator('.kc-nexts').textContent(),/Next door.*Sample Deli/,'next door offered');
    // Undo puts everything back.
    await p.getByRole('button',{name:'Undo'}).click();
    await p.waitForFunction(()=>S.notes.a.visits.length===0 && !S.notes.a.ret);
  } finally { await browser.close(); }
});

test('press and hold a stop: the quick-log ring logs with one slide',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await setup(browser,{dark:true});
    await p.evaluate(()=>_pinLayers.b.fire('contextmenu',{containerPoint:_fmMap.latLngToContainerPoint(_pinLayers.b.getLatLng()), originalEvent:new MouseEvent('contextmenu')}));
    await p.locator('.kr.in .kr-b').first().waitFor();
    await p.waitForTimeout(350);
    if(SHOTS) await p.screenshot({path:SHOTS+'/ring.png'});
    await p.locator('.kr-b[data-v="followup"]').click();
    await p.locator('.kc-done').waitFor();
    const n=await p.evaluate(()=>S.notes.b);
    assert.equal(n.visits.length,1); assert.equal(n.visits[0].result,'followup'); assert.equal(n.visits[0].sub,'unknown'); assert.ok(!n.ret,'slide does not invent a commitment');
    if(SHOTS) await p.waitForTimeout(500), await p.screenshot({path:SHOTS+'/done-dark.png'});
  } finally { await browser.close(); }
});

test('press and hold the map: dropped pin with its address and add-a-business',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await setup(browser);
    await p.evaluate(()=>_fmMap.fire('contextmenu',{latlng:L.latLng(35.7801,-78.6401), originalEvent:new MouseEvent('contextmenu')}));
    await p.getByText('12 Fiction Ln').first().waitFor();
    if(SHOTS) await p.waitForTimeout(400), await p.screenshot({path:SHOTS+'/spot.png'});
    await p.getByRole('button',{name:'Add a business here'}).click();
    assert.equal(await p.locator('#f_addr').inputValue(),'12 Fiction Ln');
    assert.equal(await p.locator('#f_zip').inputValue(),'27601');
  } finally { await browser.close(); }
});

test('suppressed stops cannot be logged from the card or the ring',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await setup(browser);
    await p.evaluate(()=>{ S.accounts.a.suppressed=true; openKnockCard('a'); });
    await p.getByText('Not eligible for contact').waitFor();
    assert.equal(await p.locator('.kc-o').count(),0);
    await p.evaluate(()=>openQuickRing('a',{x:100,y:100}));
    assert.equal(await p.locator('.kr').count(),0);
  } finally { await browser.close(); }
});

test('the full record uses the same outcome tiles and one-question flow, then refreshes',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await setup(browser,{dark:true});
    await p.evaluate(()=>{ S.notes.a={visits:[],evidence:[]}; openAccount('a'); });
    await p.locator('#sheet [data-qlog="followup"]').click();
    await p.locator('.kc.floating.in').waitFor();
    await p.getByText('Why follow up?').waitFor();
    if(SHOTS) await p.waitForTimeout(400), await p.screenshot({path:SHOTS+'/record-step.png'});
    await p.getByRole('button',{name:'Save',exact:true}).click();
    assert.equal(await p.locator('.kc-done').count(),0,'Save waits for the reason');
    await p.locator('.kc [data-kc="moresub"]').click();
    await p.getByRole('button',{name:'Referred to corporate'}).click();
    await p.getByRole('button',{name:'Save',exact:true}).click();
    await p.locator('.kc-done').waitFor();
    const n=await p.evaluate(()=>S.notes.a);
    assert.equal(n.visits[0].result,'followup'); assert.equal(n.visits[0].sub,'corporate_referral');
    assert.ok(!n.ret,'no date invented for corporate referral');
    await p.locator('.kc .kc-save.ghost').click();
    assert.equal(await p.locator('#sheet').isHidden(),false,'the record stays open underneath');
  } finally { await browser.close(); }
});
