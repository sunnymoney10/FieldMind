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
    await page.getByText(/zoom in to see businesses around you/).waitFor();
    await page.evaluate(()=>_fmMap.setView([35.78,-78.64],17,{animate:false}));
    await page.waitForFunction(()=>_bizPinLayer?.getLayers().length===2);
    // The area is asked for in a few fixed squares, so a weak signal only retries the square that failed
    // and later pans reuse the squares already loaded.
    assert.ok(bboxes.length>=1 && bboxes.length<=4, `asked ${bboxes.length} times`);
    // A box whose edges sit on grid lines (pins snap to one) asks for no extra row or column of squares.
    assert.equal(await page.evaluate(()=>bizCells(L.latLngBounds([35.76,-78.68],[35.80,-78.64])).length),1);
    // Pins follow the map, not the phone theme: the street map stays light in dark mode, so locally run stays ink.
    await page.emulateMedia({colorScheme:'dark'}); await page.evaluate(()=>drawBizPins());
    assert.deepEqual(await page.evaluate(()=>[...new Set([...document.querySelectorAll('.fm-bz.lc i')].map(e=>getComputedStyle(e).backgroundColor))]),['rgb(28, 32, 34)'],'no light pin over the light map');
    await page.emulateMedia({colorScheme:'light'});
    for(const q of bboxes) assert.doesNotMatch(q,/Synthetic|addr|name"\]\["Synthetic/,'only a bounding box is sent');
    // The empty card stays put when the map zooms in (vanishing on the first location fix looked like a glitch);
    // the rep folds it out of the way with one tap, and it stays folded.
    assert.equal(await page.getByText('No stops yet').count(),1,'the empty card does not jump away on zoom');
    await page.locator('#fm-map .fm-card [data-min]').click();
    assert.ok(await page.evaluate(()=>document.querySelector('.app').classList.contains('min-welcome')),'one tap folds it');
    // A small pan inside the same grid box reuses the answer.
    const asked=bboxes.length;
    await page.evaluate(()=>_fmMap.panBy([20,0],{animate:false}));
    await page.waitForTimeout(800);
    assert.equal(bboxes.length,asked);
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

// A stand-in for OpenFreeMap's style: a background, the map's own shop icons, a road and a town name.
const STYLE={version:8, glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources:{p:{type:'geojson',data:{type:'FeatureCollection',features:[]}}},
  layers:[{id:'background',type:'background',paint:{'background-color':'#f8f4f0'}},{id:'road_minor',type:'line',source:'p'},{id:'poi_r1',type:'symbol',source:'p',layout:{'text-field':'{name}'}},
    {id:'highway-name-minor',type:'symbol',source:'p',layout:{'text-field':'{name}'}},{id:'label_town',type:'symbol',source:'p',layout:{'text-field':'{name}'},paint:{'text-color':'#333'}}]};
test('the map is drawn as a sharp vector map; satellite gets its names once, on top',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2}), seen=[], aerial=[], errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
      if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
      seen.push(u.host);
      if(u.href==='https://tiles.openfreemap.org/styles/liberty') return r.fulfill({contentType:'application/json',body:JSON.stringify(STYLE)});
      if(u.host==='services.nconemap.gov') aerial.push(u.pathname);
      return r.abort();
    });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{startReal();render();});
    await page.waitForFunction(()=>_fmMap && _baseLayer?.getLayers().some(l=>l.getMaplibreMap));
    const street=await page.evaluate(()=>{ const v=_baseLayer.getLayers().find(l=>l.getMaplibreMap); return {pane:v.options.pane, ids:v.getMaplibreMap().getStyle().layers.map(l=>l.id)}; });
    assert.equal(street.pane,'tilePane');
    assert.deepEqual(street.ids,['background','road_minor','highway-name-minor','label_town'],'the map\'s own shop icons are left out; FieldMind draws businesses');
    assert.ok(!seen.includes('tile.openstreetmap.org'),'no picture tiles when the vector map works');

    await page.evaluate(()=>{S.meta.mapBase='sat';setBaseLayer('sat');_fmMap.setView([35.0,-78.4],15,{animate:false});});
    await page.waitForFunction(()=>_baseLayer?.getLayers().some(l=>l.options.pane==='fmLabels'));
    const sat=await page.evaluate(()=>{ const v=_baseLayer.getLayers().find(l=>l.options.pane==='fmLabels'); const st=v.getMaplibreMap().getStyle(); return {ids:st.layers.map(l=>l.id), color:st.layers.find(l=>l.id==='label_town').paint['text-color']}; });
    assert.deepEqual(sat.ids,['highway-name-minor','label_town'],'over satellite: names only');
    assert.equal(sat.color,'#fff');
    await page.waitForTimeout(500);
    assert.ok(aerial.length && aerial.every(x=>/Orthoimagery_Latest_cached\/ImageServer\/tile\/16\/\d+\/\d+$/.test(x)),'6-inch NC aerials, one zoom finer on a sharp screen');
    assert.ok(!seen.includes('carto.nationalmap.gov'),'no tile-by-tile label pictures');
    // Off switch removes the names.
    await page.evaluate(()=>{S.meta.satLabels=false;setBaseLayer('sat');});
    await page.waitForFunction(()=>!_baseLayer.getLayers().some(l=>l.options.pane==='fmLabels'));
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test('without the vector map, the picture map still works',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
      if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
      return r.abort(); // OpenFreeMap unreachable
    });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{startReal();render();});
    await page.waitForFunction(()=>_baseLayer?.getLayers().some(l=>l._url && /tile\.openstreetmap\.org/.test(l._url)));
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
