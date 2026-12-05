const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

// Synthetic OpenStreetMap answer: two made-up businesses near the map center.
const OSM={elements:[
  {type:'node',id:1,lat:35.7801,lon:-78.6401,tags:{name:'Synthetic Salon',shop:'hairdresser','addr:housenumber':'1','addr:street':'Fiction Ln','addr:city':'Raleigh'}},
  {type:'node',id:2,lat:35.7805,lon:-78.6395,tags:{name:'Synthetic Deli',amenity:'restaurant'}}]};

test('businesses already show as pins when zoomed in, and one tap adds one to the list',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}}), bboxes=[];
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
      if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
      if(/overpass/.test(u.host)){ const q=decodeURIComponent((r.request().postData()||'').slice(5)); bboxes.push(q);
        return r.fulfill({contentType:'application/json',body:JSON.stringify(OSM)}); }
      return r.abort();
    });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{startReal();render();});
    await page.waitForFunction(()=>_fmMap?.getContainer()===document.getElementById('fm-map'));
    // Zoomed out: no business lookup, and the empty-map card explains how to see them.
    assert.equal(bboxes.length,0);
    await page.getByText('Zoom in to see the businesses around you').waitFor();
    await page.evaluate(()=>_fmMap.setView([35.78,-78.64],17,{animate:false}));
    await page.waitForFunction(()=>_bizPinLayer?.getLayers().length===2);
    assert.equal(bboxes.length,1);
    assert.doesNotMatch(bboxes[0],/Synthetic|addr|name"\]\["Synthetic/,'only a bounding box is sent');
    assert.equal(await page.getByText('No stops yet').count(),0,'the empty card gets out of the way once businesses show');
    // A small pan inside the same grid box reuses the answer.
    await page.evaluate(()=>_fmMap.panBy([20,0],{animate:false}));
    await page.waitForTimeout(800);
    assert.equal(bboxes.length,1);
    // Tap a business pin and add it.
    await page.evaluate(()=>_bizPinLayer.getLayers().find(m=>m._fmBiz.name==='Synthetic Salon').openPopup());
    await page.getByRole('button',{name:'Add to my list'}).click();
    await page.waitForFunction(()=>Object.values(S.accounts).some(a=>a.name==='Synthetic Salon'));
    const a=await page.evaluate(()=>Object.values(S.accounts).find(a=>a.name==='Synthetic Salon'));
    assert.equal(a.addr,'1 Fiction Ln'); assert.equal(a.origin,'rep'); assert.ok(a.pin && Math.abs(a.pin.lat-35.7801)<1e-6,'added with its pin');
    await page.waitForFunction(()=>_bizPinLayer.getLayers().length===1,'the added business now shows as your stop, not twice');
    // Zoomed in, pins carry a type icon and the name, like any map app.
    assert.ok(await page.locator('.fm-bz b',{hasText:'Synthetic Deli'}).isVisible());
    // Between town and street zoom they are small dots without names.
    await page.evaluate(()=>_fmMap.setZoom(13,{animate:false}));
    await page.waitForFunction(()=>_bizPinLayer.getLayers().every(m=>m instanceof L.CircleMarker));
    // Turning the layer off clears the pins.
    await page.evaluate(()=>{S.meta.showBizPins=false;loadBizPins();});
    assert.equal(await page.evaluate(()=>_bizPinLayer.getLayers().length),0);
  } finally { await browser.close(); }
});

test('satellite shows roads and town names on top, sending only each tile\'s bounding box',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}), seen=[], aerial=[];
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
      if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
      if(u.host==='carto.nationalmap.gov') seen.push(u);
      if(u.host==='services.nconemap.gov') aerial.push(u.pathname);
      return r.abort();
    });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{startReal();S.meta.mapBase='sat';render();});
    await page.waitForFunction(()=>!!_fmMap);
    await page.evaluate(()=>{setBaseLayer('sat');_fmMap.setView([35.0,-78.4],15,{animate:false});});
    await page.waitForTimeout(800);
    const roads=seen.filter(u=>/transportation\/MapServer\/export$/.test(u.pathname)), names=seen.filter(u=>/geonames\/MapServer\/export$/.test(u.pathname));
    assert.ok(roads.length && names.length,'both overlays request tiles');
    const p=roads[0].searchParams, b=p.get('bbox').split(',').map(Number);
    assert.equal(b.length,4); assert.ok(b[0]<b[2] && b[1]<b[3],'bbox is xmin,ymin,xmax,ymax');
    assert.ok(Math.abs(b[2]-b[0]-(40075016.686/2**15))<1,'one tile wide at this zoom');
    assert.deepEqual([...p.keys()].sort(),['bbox','bboxSR','dpi','f','format','imageSR','layers','size','transparent']);
    assert.equal(p.get('size'),'512,512','labels are drawn at the screen\'s sharpness');
    assert.equal(p.get('dpi'),'192','so they stay the same size');
    assert.ok(aerial.length && aerial.every(x=>/Orthoimagery_Latest_cached\/ImageServer\/tile\/16\/\d+\/\d+$/.test(x)),'6-inch NC aerials, one zoom finer on a sharp screen');
    // Off switch removes them.
    seen.length=0;
    await page.evaluate(()=>{S.meta.satLabels=false;setBaseLayer('sat');_fmMap.panBy([600,0],{animate:false});});
    await page.waitForTimeout(600);
    assert.equal(seen.length,0);
  } finally { await browser.close(); }
});

test('a typed address wins over a far-away tapped spot or map center',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}}), asked=[];
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
      if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
      if(u.host==='nominatim.openstreetmap.org'){ asked.push(u.searchParams.get('q')); return r.fulfill({contentType:'application/json',body:JSON.stringify([{lat:'34.99991',lon:'-78.30949'}])}); }
      return r.abort();
    });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{startReal();render();});
    await page.waitForFunction(()=>!!_fmMap);
    await page.evaluate(()=>_fmMap.setView([35.7869,-77.9466],15,{animate:false})); // somewhere else entirely
    await page.locator('[data-tool="pin"]').click();
    await page.getByRole('button',{name:'Use map center',exact:true}).click();
    await page.fill('#f_name','Synthetic Beauty Supply');
    await page.fill('#f_addr','1 Fiction Blvd');
    await page.fill('#f_city','Clinton');
    await page.fill('#f_zip','28328');
    await page.locator('[data-act="saveacct"]').click();
    await page.waitForFunction(()=>Object.values(S.accounts).some(a=>a.name==='Synthetic Beauty Supply'));
    const a=await page.evaluate(()=>Object.values(S.accounts).find(a=>a.name==='Synthetic Beauty Supply'));
    assert.deepEqual(a.pin,{lat:34.99991,lon:-78.30949},'pin is at the typed address, not the map center');
    assert.deepEqual(asked,['1 Fiction Blvd, Clinton, NC, 28328'],'only the address is sent');
  } finally { await browser.close(); }
});

test('Open now is always on the map bar and filters businesses too',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.clock.setFixedTime(new Date(2030,0,7,12,0)); // a Monday at noon
    const els=[{type:'node',id:1,lat:35.7801,lon:-78.6401,tags:{name:'Synthetic Open Cafe',amenity:'cafe',opening_hours:'Mo-Su 09:00-17:00'}},
               {type:'node',id:2,lat:35.7803,lon:-78.6398,tags:{name:'Synthetic Early Bakery',shop:'bakery',opening_hours:'Mo-Su 06:00-10:00'}},
               {type:'node',id:3,lat:35.7806,lon:-78.6395,tags:{name:'Synthetic Mystery Shop',shop:'gift'}}];
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
      if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
      if(/overpass/.test(u.host)) return r.fulfill({contentType:'application/json',body:JSON.stringify({elements:els})});
      return r.abort();
    });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{startReal();render();});
    await page.waitForFunction(()=>!!_fmMap);
    const chip=page.locator('[data-af="open"]');
    assert.match(await chip.textContent(),/Open now/,'offered even with no stops');
    await page.evaluate(()=>_fmMap.setView([35.7803,-78.6398],17,{animate:false}));
    await page.waitForFunction(()=>_bizPinLayer?.getLayers().length===3);
    await chip.click();
    await page.waitForFunction(()=>UI.availabilityFilter==='open' && _bizPinLayer?.getLayers().length===2);
    const names=await page.evaluate(()=>_bizPinLayer.getLayers().map(m=>m._fmBiz.name+(m.getElement()?.querySelector('.faded')?' (faded)':'')).sort());
    assert.deepEqual(names,['Synthetic Mystery Shop (faded)','Synthetic Open Cafe'],'closed hidden, unknown hours faded');
  } finally { await browser.close(); }
});
