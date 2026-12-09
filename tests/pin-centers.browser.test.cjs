const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

async function setup(browser){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
    // The app loads its own vendored Leaflet (vendor/leaflet) before any CDN.
    const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
    if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
    return r.abort();
  });
  await page.goto('https://fieldmind.test/');
  await page.waitForFunction(()=>Store.mode==='local');
  return page;
}

test('street-map click opens an unsaved business, with explicit independent or anchored discovery',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await setup(browser), button=name=>p.getByRole('button',{name,exact:true});
    await p.evaluate(()=>{startReal();render();});
    await p.waitForFunction(()=>_fmMap?.getContainer()===document.getElementById('fm-map'));
    const center=await p.evaluate(()=>_fmMap.getCenter().lat);
    await p.locator('[data-tool="pin"]').click();
    await button('Use map center').click();
    assert.ok(Math.abs(Number(await p.locator('[name="pinLat"]').inputValue())-center)<1e-9);
    await p.locator('#sheetBack').click();
    assert.equal(await p.evaluate(()=>Object.keys(S.accounts).length),0);
    await p.evaluate(()=>{S.accounts.anchor={id:'anchor',name:'Synthetic Anchor',addr:'10 Fiction Lane',list:'mimo'};UI.geocodeLater=true;render();});
    await p.waitForFunction(()=>_fmMap?.getContainer()===document.getElementById('fm-map') && _fmIds.includes('anchor'));
    await p.locator('[data-tool="pin"]').click();
    const target=await p.evaluate(()=>{
      _fmMap.setView([35.75,-78.45],15,{animate:false});
      const rect=document.getElementById('fm-map').getBoundingClientRect();
      const point={x:Math.floor(rect.width*.6),y:Math.floor(rect.height*.45)};
      const ll=_fmMap.containerPointToLatLng([point.x,point.y]);
      const neighbor=_fmMap.containerPointToLatLng([point.x+1,point.y+1]);
      return {point,lat:ll.lat,lon:ll.lng,latPixel:Math.abs(neighbor.lat-ll.lat),lonPixel:Math.abs(neighbor.lng-ll.lng)};
    });
    await p.locator('#fm-map').click({position:target.point});
    assert.ok(Math.abs(Number(await p.locator('[name="pinLat"]').inputValue())-target.lat)<=target.latPixel*1.1);
    await p.locator('#f_name').fill('Synthetic Tenant');
    await p.locator('#discovery').selectOption('anchor:anchor');
    await button('Save').click();
    await p.waitForFunction(()=>Object.keys(S.accounts).length===2);
    await p.reload();await p.waitForFunction(()=>Object.keys(S.accounts).length===2);
    const a=await p.evaluate(()=>Object.values(S.accounts).find(a=>a.manual));
    assert.ok(Math.abs(a.pin.lon-target.lon)<=target.lonPixel*1.1);
    assert.deepEqual(a.discovery,{kind:'assisted',anchorId:'anchor'});
    assert.equal(a.list,'rep');
    if(await p.locator('#sheet').isVisible()) await p.locator('#sheetBack').click();
    await p.waitForFunction(()=>_fmMap?.getZoom()===15); // the map reopens where it was left
    assert.ok(Math.abs(await p.evaluate(()=>_fmMap.getCenter().lat)-35.75)<0.0001);
  }finally{await browser.close();}
});

test('center membership requires evidence, survives retry, and can be corrected tenant by tenant',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await setup(browser), button=name=>p.getByRole('button',{name,exact:true});
    await p.evaluate(()=>{
      startReal();
      for(const id of ['a','b','c']) S.accounts[id]={id,name:'Synthetic '+id,addr:'12 Example Plaza',list:'rep',pin:{lat:35,lon:-78}};
      S.accounts.b.suppressed=true;openAccount('a');
    });
    await button('In a shopping center?').click();
    await p.locator('#centerPick').selectOption('new');
    await p.getByLabel('Center name').fill('Synthetic Plaza');
    await p.getByLabel('Center location').fill('12 Example Plaza, Sampleville');
    await p.getByLabel('Evidence or reason for correction').fill('Suite A on synthetic directory');
    await button('Save membership review').click();
    assert.equal(await p.evaluate(()=>currentCenter('a')),null);
    await p.locator('#basisPick').selectOption('directory');
    await p.evaluate(()=>{window.originalSave=Store.saveNote;Store.saveNote=async()=>false;});
    await button('Save membership review').click();
    assert.equal(await p.evaluate(()=>currentCenter('a')),null);
    await p.evaluate(()=>{Store.saveNote=originalSave;});
    await button('Save membership review').click();
    await p.waitForFunction(()=>currentCenter('a'));
    const key=await p.evaluate(()=>currentCenter('a').centerId);
    await p.evaluate(()=>openAccount('b'));
    await button('In a shopping center?').click();
    await p.locator('#centerPick').selectOption(key);
    await p.locator('#basisPick').selectOption('sign');
    await p.getByLabel('Evidence or reason for correction').fill('Synthetic tenant sign');
    await button('Save membership review').click();
    await p.waitForFunction(()=>currentCenter('b'));
    await p.reload();await p.waitForFunction(()=>currentCenter('b'));
    assert.deepEqual(await p.evaluate(()=>[...centerDirectory().values()][0].tenants),['a','b']);
    await p.evaluate(()=>{UI.sheet=null;document.querySelector('#sheet').hidden=true;setTab('stops');});
    await p.locator('[data-act="stopsmore"]').click(); await p.locator('#sheet [data-act="centers"]').click(); // under Stops → More
    await p.locator('[data-act="showcenter"]').click();
    assert.equal(await p.locator('#sheetBody [data-open]').count(),2);
    await p.locator('#sheetBody [data-open="b"]').click();
    await button('Shopping center · Synthetic Plaza').click();
    await p.locator('#centerPick').selectOption('remove');
    await p.getByLabel('Evidence or reason for correction').fill('Tenant moved');
    await button('Save membership review').click();
    await p.waitForFunction(()=>!currentCenter('b'));
    assert.deepEqual(await p.evaluate(()=>note('b').centerHistory.map(e=>e.action)),['confirm','remove']);
    assert.deepEqual(await p.evaluate(()=>[...centerDirectory().values()][0].tenants),['a']);
    assert.equal(await p.evaluate(()=>S.accounts.b.suppressed),true);
  }finally{await browser.close();}
});
