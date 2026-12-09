// Said into Ask (what the mic sends): "nobody's here" logs the open stop. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('saying a door phrase in the map search logs the stop you have open',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal(); S.accounts.s={id:'s',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved',pin:{lat:35.78,lon:-78.64}}; S.notes={}; render(); });
    await p.waitForFunction(()=>_fmMap && _pinLayers.s);
    await p.evaluate(()=>{ openKnockCard('s'); setMapSearch(true); });
    const inp=p.locator('.fm-search input'); await inp.fill("Nobody's here, they're usually in at 10");
    await p.locator('.fm-search form').evaluate(f=>f.requestSubmit());
    await p.waitForFunction(()=>(S.notes.s?.visits||[]).length===1);
    const n=await p.evaluate(()=>S.notes.s);
    assert.equal(n.visits[0].result,'dm_absent'); assert.equal(n.visits[0].sub,'nobody'); assert.match(n.dm.best,/10:00 AM/);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
