const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

// Synthetic stops only. The routing server is mocked: it answers with a path that turns corners like streets do.
async function setup(browser, {routing=true}={}){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const asked=[];
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
    const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
    if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
    if(u.host==='routing.openstreetmap.de'){
      asked.push(u.href);
      if(!routing) return r.abort();
      const c=u.pathname.split('/').pop().split(';').map(x=>x.split(',').map(Number)), line=[];
      for(let i=0;i<c.length-1;i++){ line.push(c[i]); line.push([c[i+1][0],c[i][1]]); } line.push(c[c.length-1]);
      return r.fulfill({contentType:'application/json',body:JSON.stringify({code:'Ok',routes:[{distance:3218.7,geometry:{type:'LineString',coordinates:line}}]})});
    }
    return r.abort();
  });
  await page.goto('https://fieldmind.test/');
  await page.waitForFunction(()=>Store.mode==='local');
  await page.evaluate(()=>{ startReal();
    S.accounts={a:{id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',zip:'27601',list:'approved',pin:{lat:35.7801,lon:-78.6401}},
                b:{id:'b',name:'Sample Deli',addr:'9 Fiction Ln',city:'Raleigh',zip:'27603-1234',list:'approved',pin:{lat:35.7809,lon:-78.6392}},
                c:{id:'c',name:'Mock Garage',addr:'30 Fiction Ln',city:'Raleigh',list:'approved',pin:{lat:35.7790,lon:-78.6370}}};
    S.notes={}; S.meta.showBizPins=false; render(); });
  await page.waitForFunction(()=>_fmMap && _pinLayers.a);
  return {page, asked};
}
const lines=p=>p.evaluate(()=>{ const out=[]; _routeLayer.eachLayer(l=>{ if(l instanceof L.Polyline && l.options.color!=="#fff") out.push({n:l.getLatLngs().length, dashed:!!l.options.dashArray}); }); return out; });

test('the route follows the streets and the leg from you follows you',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {page:p, asked}=await setup(browser);
    await p.evaluate(()=>{ _gpsLast=[35.7815,-78.6420]; UI.mapRoute={ids:['a','b','c'],done:[],skipped:[]}; mapRefresh(); });
    await p.waitForFunction(()=>{ let solid=0; _routeLayer.eachLayer(l=>{ if(l instanceof L.Polyline && l.options.color!=="#fff" && !l.options.dashArray) solid++; }); return solid===2; });
    const ls=await lines(p);
    assert.ok(ls.every(l=>!l.dashed && l.n>2),'both the leg and the stops follow a road path, not a straight line');
    assert.ok(asked.every(u=>/^https:\/\/routing\.openstreetmap\.de\/routed-car\/route\/v1\/driving\/[-\d.,;]+\?/.test(u)),'only map points are sent');
    assert.ok(!asked.some(u=>/Salon|Deli|Garage|Fiction|27601/i.test(decodeURIComponent(u))),'no names or addresses go to the routing server');
    assert.match(await p.locator('#fm-map .leaflet-control-attribution').innerHTML(),/routing\.openstreetmap\.de/,'the routing source is credited');
    await p.waitForFunction(()=>/2\.\d mi route|[34]\.\d mi route/.test(document.querySelector('#fm-map .fm-rmi')?.textContent||''));
    // Driving along the path: the part behind you drops off and no new request is needed.
    const n=asked.length;
    const before=await p.evaluate(()=>_leg.pts.length);
    await p.evaluate(()=>{ _gpsLast=[_leg.line[2][0]+0.00001,_leg.line[2][1]]; routeFollow(); });
    assert.ok(await p.evaluate(()=>_leg.pts.length)<before,'the leg trims behind you');
    assert.equal(asked.length,n,'staying on the path asks nothing new');
    // Redrawing the map reuses the kept path for the stops.
    await p.evaluate(()=>mapRefresh()); await p.waitForTimeout(300);
    assert.equal(asked.filter(u=>u.split(';').length===3).length,1,'the stop-to-stop path is asked once');
  } finally { await browser.close(); }
});

test('with no routing answer the line stays dashed and straight',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {page:p}=await setup(browser,{routing:false});
    await p.evaluate(()=>{ UI.mapRoute={ids:['a','b','c'],done:[],skipped:[]}; mapRefresh(); });
    await p.waitForTimeout(600);
    const ls=await lines(p);
    assert.deepEqual(ls,[{n:3, dashed:true}],'a straight dashed line through the stops');
  } finally { await browser.close(); }
});

test('the card shows the ZIP, and what is tappable looks it',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {page:p}=await setup(browser);
    await p.evaluate(()=>_pinLayers.b.fire('click'));
    await p.locator('.kc.in').waitFor();
    assert.match(await p.locator('.kc-s').first().textContent(),/^9 Fiction Ln, Raleigh 27603\b/,'street, city and five-digit ZIP');
    const pill=await p.locator('.kc-pill').evaluate(e=>{ const c=getComputedStyle(e); return {bg:c.backgroundColor, pad:c.paddingLeft, tag:e.tagName}; });
    assert.equal(pill.tag,'SPAN'); assert.equal(pill.bg,'rgba(0, 0, 0, 0)','status is plain text with a dot, not a chip'); assert.equal(pill.pad,'0px');
    const link=await p.locator('.kc-link[data-kc="whoowns"]').evaluate(e=>{ const c=getComputedStyle(e); return {bg:c.backgroundColor, line:c.textDecorationLine}; });
    assert.notEqual(link.bg,'rgba(0, 0, 0, 0)','text you can tap has a surface'); assert.notEqual(link.line,'underline');
  } finally { await browser.close(); }
});
