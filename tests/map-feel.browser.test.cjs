// How the map feels in the hand: clear, smooth, responsive and fast. Each check here guards something a rep
// would notice on a phone, so a later change can't quietly undo it. Synthetic stops and fake map servers only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const STYLE={version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#f2efe9'}}]};
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const launch=()=>chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});

async function open(browser,{dpr=3,styleDelay=0,log=[]}={}){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:dpr,hasTouch:true,isMobile:true}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:html});
    const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
    if(v){ const f=path.join(__dirname,'..',v[1]); if(fs.existsSync(f)){ if(/maplibre-gl\.js$/.test(f)) log.push(['maplibre',Date.now()]); return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); } }
    if(u.href==='https://tiles.openfreemap.org/styles/liberty'){ log.push(['style',Date.now()]); if(styleDelay) await new Promise(ok=>setTimeout(ok,styleDelay)); return r.fulfill({contentType:'application/json',body:JSON.stringify(STYLE)}); }
    if(/nationalmap|nconemap/.test(u.host)){ log.push([u.host==='services.nconemap.gov'?'nc':'usgs', +u.pathname.split('/tile/')[1].split('/')[0]]); return r.fulfill({status:404}); }
    return r.abort();
  });
  await page.goto('https://fieldmind.test/');
  await page.waitForFunction(()=>Store.mode==='local');
  return {page,errors};
}

test('pinch stops where the fingers let go, and a saved in-between zoom comes back',async()=>{
  const browser=await launch();
  try{
    const {page,errors}=await open(browser);
    await page.evaluate(()=>{ startReal(); UI.routeMode='map'; setTab('route'); });
    await page.waitForFunction(()=>typeof _fmMap!=='undefined'&&_fmMap);
    const z=await page.evaluate(()=>{ _fmMap.setZoom(15.37,{animate:false}); return _fmMap.getZoom(); });
    assert.equal(z,15.37,'no snap to a whole zoom: snapping blurred and redrew the map after every pinch');
    await page.evaluate(()=>{ _fmMap.fire('moveend'); localStorage.setItem('fieldmind.mapView',JSON.stringify(_fmView)); _fmMap.remove(); _fmMap=null; _fmView=null; _fmIds=['x']; render(); });
    await page.waitForFunction(()=>_fmMap);
    assert.equal(await page.evaluate(()=>_fmMap.getZoom()),15.37,'the map reopens where it was left');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test('pins are drawn past the screen edge, so dragging never shows them popping in, and are easy to tap',async()=>{
  const browser=await launch();
  try{
    const {page,errors}=await open(browser);
    const r=await page.evaluate(()=>{ startReal(); UI.routeMode='map'; setTab('route');
      const o=MAP_OPTIONS(); return {padding:o.renderer.options.padding, tolerance:o.renderer.options.tolerance, snap:o.zoomSnap}; });
    assert.ok(r.padding>=.3,`pins drawn ${r.padding} of a screen past each edge`);
    assert.ok(r.tolerance>=8,'a near miss still lands on the pin');
    assert.equal(r.snap,0);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test('satellite on a phone: photos load while dragging and never ask USGS for zooms it does not have',async()=>{
  const browser=await launch();
  try{
    const log=[]; const {page,errors}=await open(browser,{dpr:3,log});
    await page.evaluate(()=>{ startReal(); UI.routeMode='map'; setTab('route'); });
    await page.waitForFunction(()=>_fmMap);
    await page.evaluate(()=>{ S.meta.mapBase='sat'; setBaseLayer('sat'); });
    await page.waitForFunction(()=>_baseLayer.getLayers().filter(l=>l instanceof L.TileLayer).length===3);
    const opts=await page.evaluate(()=>_baseLayer.getLayers().filter(l=>l instanceof L.TileLayer).map(l=>l.options.updateWhenIdle));
    assert.ok(opts.every(x=>x===false),'tiles keep coming in under the finger, not only after it lifts');
    // The regression reps saw: the sharp NC aerial was stacked UNDER the 1-meter USGS photo, so a zoomed-in map was blocks.
    const stack=await page.evaluate(()=>_baseLayer.getLayers().filter(l=>l instanceof L.TileLayer)
      .map(l=>({name:/nconemap/.test(l._url)?(l.options.detectRetina?'nc-sharp':'nc-fast'):'usgs', z:+getComputedStyle(l.getContainer()).zIndex}))
      .sort((a,b)=>a.z-b.z).map(x=>x.name));
    assert.deepEqual(stack,['usgs','nc-fast','nc-sharp'],'bottom to top: coarse USGS, quick NC, sharp NC');
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#fm-map .leaflet-tile')||document.body).imageRendering),'auto','a stretched photo is smoothed, not drawn as blocks');
    for(const z of [15,17.5,19]){ await page.evaluate(z=>_fmMap.setView([35.78,-78.64],z,{animate:false}),z); await page.waitForTimeout(400); }
    const usgs=log.filter(x=>x[0]==='usgs').map(x=>x[1]), nc=log.filter(x=>x[0]==='nc').map(x=>x[1]);
    assert.ok(usgs.length && Math.max(...usgs)<=16,`USGS stops at 16 (asked ${Math.max(...usgs)})`);
    assert.ok(nc.length && Math.max(...nc)<=20,'NC aerials stop at 20');
    assert.ok(nc.includes(20) && nc.includes(19),'at zoom 19 the sharp layer asks for 20, the quick one for 19');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test('the map style downloads while MapLibre loads, not after it',async()=>{
  const browser=await launch();
  try{
    const log=[]; const {page,errors}=await open(browser,{styleDelay:600,log});
    await page.evaluate(()=>{ startReal(); UI.routeMode='map'; setTab('route'); });
    await page.waitForFunction(()=>_fmMap && _baseLayer?.getLayers().some(l=>l.getMaplibreMap));
    const t=Object.fromEntries(log.filter(x=>x[0]==='style'||x[0]==='maplibre').map(x=>[x[0],x[1]]));
    assert.ok(t.style && t.maplibre,'both were fetched');
    assert.ok(t.style<=t.maplibre+50,'the style request did not wait for MapLibre');
    const v=await page.evaluate(()=>{ const l=_baseLayer.getLayers().find(l=>l.getMaplibreMap); return {interval:l.options.updateInterval}; });
    assert.ok(v.interval<=16,'the vector map redraws every frame while dragging');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test('the offline map cap trims old tiles, never the style or the letter shapes street names need',()=>{
  const sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
  const MAP_RULES=new Function(sw.match(/const MAP_RULES = (\[[\s\S]*?\n\]);/)[0]+'; return MAP_RULES;')();
  const capFor=u=>{ const r=MAP_RULES.find(r=>r.test(new URL(u))); return r?r.max:null; };
  assert.equal(capFor('https://tiles.openfreemap.org/planet/20261203_001001_pt/14/4567/6543.pbf'),4000);
  for(const u of ['https://tiles.openfreemap.org/styles/liberty','https://tiles.openfreemap.org/fonts/Noto%20Sans%20Regular/0-255.pbf','https://tiles.openfreemap.org/sprites/ofm_f384/ofm.png','https://tiles.openfreemap.org/planet'])
    assert.equal(capFor(u),Infinity,u+' is kept');
});

test('the map count bar reads at a glance: solid numbers, not dots',async()=>{
  const browser=await launch();
  try{
    const {page,errors}=await open(browser);
    await page.evaluate(()=>{ startReal(); UI.routeMode='map'; setTab('route'); });
    await page.waitForFunction(()=>_fmMap);
    // The bar's own markup, measured with the app's styles (the welcome card can hide the real one on a fresh start).
    const ff=await page.evaluate(()=>{ const d=document.createElement('div'); d.className='fm-ov fm-stats'; d.innerHTML='<button><span><b>53</b> to knock</span></button>'; document.getElementById('fm-map').appendChild(d); return getComputedStyle(d.querySelector('b')).fontFamily; });
    assert.ok(!/Dots/.test(ff.split(',')[0]),`count font is ${ff}`);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

// A plain-colour photo tile: any pixel of another colour on the map is a seam.
function solidPng(r,g,b){ const zlib=require('node:zlib'), w=256, h=256, raw=Buffer.alloc((w*3+1)*h);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const o=y*(w*3+1)+1+x*3; raw[o]=r; raw[o+1]=g; raw[o+2]=b; }
  const T=[]; for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xedb88320^(c>>>1):c>>>1; T[n]=c>>>0; }
  const crc=buf=>{ let c=-1; for(const v of buf) c=T[(c^v)&255]^(c>>>8); return (c^-1)>>>0; };
  const chunk=(t,d)=>{ const l=Buffer.alloc(4); l.writeUInt32BE(d.length); const td=Buffer.concat([Buffer.from(t),d]); const c=Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l,td,c]); };
  const ih=Buffer.alloc(13); ih.writeUInt32BE(w,0); ih.writeUInt32BE(h,4); ih[8]=8; ih[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]); }

test('satellite between whole zooms shows no seams between photo tiles, and nothing tints the photo behind the buttons',async()=>{
  const browser=await launch();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3}), errors=[], tile=solidPng(70,120,80);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{ const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:html});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/); if(v){ const f=path.join(__dirname,'..',v[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(f)}); }
      if(/nationalmap|nconemap/.test(u.host)) return r.fulfill({contentType:'image/png',body:tile});
      return r.abort(); });
    await page.goto('https://fieldmind.test/'); await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{ startReal(); UI.routeMode='map'; setTab('route'); });
    await page.waitForFunction(()=>_fmMap);
    const tb=await page.evaluate(()=>{ const t=document.querySelector('#fm-map .fm-toolbar'); const cs=getComputedStyle(t); return (cs.backdropFilter||cs.webkitBackdropFilter||'none'); });
    assert.equal(tb,'none','the button column is invisible; each button has its own glass');
    await page.evaluate(()=>{ S.meta.satLabels=false; setBaseLayer('sat'); const st=document.createElement('style'); st.textContent='#fm-map .fm-ov,#fm-map .leaflet-control-container,#fm-map .leaflet-marker-pane,#fm-map .leaflet-overlay-pane{visibility:hidden!important}'; document.head.appendChild(st); });
    for(const z of [16.3,17.5,18.77]){
      await page.evaluate(z=>_fmMap.setView([35.78,-78.64],z,{animate:false}),z);
      await page.waitForFunction(()=>[...document.querySelectorAll('#fm-map img.leaflet-tile')].every(i=>i.complete));
      await page.waitForTimeout(400);
      const shot=await page.screenshot({clip:{x:0,y:160,width:390,height:420}});
      // Decode the screenshot in the page and count pixels that stray from the tile colour.
      const bad=await page.evaluate(async b64=>{ const img=new Image(); img.src='data:image/png;base64,'+b64; await img.decode();
        const c=document.createElement('canvas'); c.width=img.width; c.height=img.height; const x=c.getContext('2d'); x.drawImage(img,0,0);
        const d=x.getImageData(0,0,c.width,c.height).data; let n=0; for(let i=0;i<d.length;i+=4) if(Math.abs(d[i]-70)>3||Math.abs(d[i+1]-120)>3||Math.abs(d[i+2]-80)>3) n++; return n; }, shot.toString('base64'));
      assert.equal(bad,0,`zoom ${z}: ${bad} seam pixels`);
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
