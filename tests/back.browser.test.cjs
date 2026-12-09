// Back always works: the phone's back gesture closes what's open instead of leaving the app, and a sheet opened
// from another sheet goes back to it. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('back closes the card, then the sheet, and never leaves FieldMind',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      if(u.href==='https://fieldmind.test/before')return r.fulfill({contentType:'text/html',body:'<a href="https://fieldmind.test/">open</a>'});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await p.goto('https://fieldmind.test/before'); await p.click('a');
    await p.waitForFunction(()=>typeof Store!=='undefined' && Store.mode==='local');
    await p.evaluate(()=>{ startReal(); S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved',pin:{lat:35.78,lon:-78.64}}; S.notes={}; S.meta.showBizPins=false; render(); });
    await p.waitForFunction(()=>_fmMap && _pinLayers.a);
    // Knock card: back closes it.
    await p.evaluate(()=>openKnockCard('a')); await p.waitForFunction(()=>Back.armed);
    await p.goBack(); await p.waitForFunction(()=>!KC.mode);
    assert.equal(p.url(),'https://fieldmind.test/','still in the app');
    // Settings, then a how-to inside it: the sheet's back returns to Settings; the phone's back closes Settings.
    await p.evaluate(()=>openSettings()); await p.locator('[data-act="sethow"]').first().click();
    assert.notEqual(await p.locator('#sheetTitle').textContent(),'Settings');
    await p.click('#sheetBack'); assert.equal(await p.locator('#sheetTitle').textContent(),'Settings','back goes to the sheet you came from');
    await p.goBack(); await p.waitForFunction(()=>!UI.sheet);
    assert.equal(p.url(),'https://fieldmind.test/');
    assert.equal(await p.evaluate(()=>Back.armed),false,'nothing left open, no history entry left behind');
    // Closing with the button removes the entry: the next back leaves for real (the page before).
    await p.evaluate(()=>openSettings()); await p.waitForFunction(()=>Back.armed); await p.click('#sheetBack');
    await p.waitForFunction(()=>!Back.armed && !Back.skip);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
