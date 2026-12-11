// The map in the field: big lists stay smooth, launch doesn't flash, and weak or no signal still works.
// Synthetic stops and fake map servers only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
const html=fs.readFileSync(R+'index.html','utf8'), sw=fs.readFileSync(R+'sw.js','utf8');
const STYLE={version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#f2efe9'}}]};
async function page(b,{geo,net={}}={}){
  const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',...(geo?{geolocation:geo,permissions:['geolocation']}:{})});
  const p=await ctx.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:html});
    const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
    if(net.offline) return r.abort('internetdisconnected');
    if(u.host==='tiles.openfreemap.org'&&u.pathname==='/styles/liberty')return r.fulfill({contentType:'application/json',body:JSON.stringify(STYLE),headers:{'access-control-allow-origin':'*'}});
    if(/overpass|kumi|private\.coffee|mail\.ru/.test(u.host)){net.overpass=(net.overpass||0)+1;return r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({elements:[{type:'node',id:1,lat:35.781,lon:-78.641,tags:{name:'Fictional Hardware',shop:'hardware'}}]})});}
    return r.abort();});
  await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
  return {ctx,p,errors};
}
const launch=()=>chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});

test('the public-listing fill saves the list once per area, not once per stop',async()=>{
  const b=await launch();
  try{
    const {p,errors}=await page(b);
    const saves=await p.evaluate(async()=>{ startReal(); for(let i=0;i<300;i++) S.accounts['s'+i]={id:'s'+i,name:'Synthetic Shop '+i,addr:i+' Fiction Ln',city:'Raleigh',list:'approved',pin:{lat:35.78+(i%17)*0.0004,lon:-78.64+(i%13)*0.0004}};
      Store.ready=true; let n=0; const o=Store.saveLocal.bind(Store); Store.saveLocal=(...a)=>{n++;return o(...a);};
      await fillStopsFromOsm(); return {n, filledAt:Object.values(S.notes).filter(x=>x.osmAt).length}; });
    assert.equal(saves.filledAt,300,'every stop was checked');
    assert.ok(saves.n<=3,`saved ${saves.n} times for 300 stops`);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('launch with no stops: the welcome card shows once and stays when location zooms the map in',async()=>{
  const b=await launch();
  try{
    const {p,errors}=await page(b,{geo:{latitude:35.78,longitude:-78.64}});
    await p.evaluate(()=>{ window.__ev=[]; new MutationObserver(()=>{ const st=document.querySelector('#fm-map .fm-card')?'card':'none'; if(window.__ev[window.__ev.length-1]!==st) window.__ev.push(st); }).observe(document.body,{subtree:true,childList:true});
      startReal(); S.meta.showBizPins=true; UI.routeMode='map'; setTab('route'); });
    await p.waitForFunction(()=>_fmMap && _gpsLast && _fmMap.getZoom()>=15);
    await p.waitForTimeout(400);
    assert.ok(await p.locator('#fm-map .fm-card').isVisible(),'card still there after the zoom');
    assert.ok(!(await p.evaluate(()=>window.__ev)).slice(1).includes('none'),'never disappeared once shown');
    await p.locator('#fm-map .fm-card [data-min]').click();
    assert.equal(await p.evaluate(()=>localStorage.getItem('fieldmind.min.welcome')),'1','folding it is remembered');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('no signal: businesses saved from an earlier search come back for an overlapping area, with no waiting',async()=>{
  const b=await launch();
  try{
    const net={};const {ctx,p,errors}=await page(b,{net});
    await p.evaluate(async()=>{ await fetchBusinesses(L.latLngBounds([35.77,-78.65],[35.79,-78.63])); _cellCache.clear(); });
    const asked=net.overpass; assert.ok(asked>=1);
    net.offline=true; await ctx.setOffline(true);
    const r=await p.evaluate(async()=>{ const t=performance.now(); const items=await fetchBusinesses(L.latLngBounds([35.775,-78.645],[35.785,-78.635])); return {n:items.length, kept:items[0]?.kept, ms:performance.now()-t}; });
    assert.equal(r.n,1); assert.equal(r.kept,true); assert.ok(r.ms<1500,`took ${r.ms} ms`);
    assert.equal(net.overpass,asked,'no request while offline');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('the map style is kept where the offline helper looks for it, and used when the signal is gone',async()=>{
  assert.match(sw,new RegExp(`MAP_CACHE = "${html.match(/const MAP_KEEP="([^"]+)"/)[1]}"`),'page and offline helper share one map cache');
  const b=await launch();
  try{
    const net={};const {ctx,p,errors}=await page(b,{net});
    await p.evaluate(async()=>{ await vectorLayer(false); });
    net.offline=true; await ctx.setOffline(true);
    const ok=await p.evaluate(async()=>{ _styleJson=null; _vectorBroken=false; return !!(await vectorLayer(false)) || !!_styleJson; });
    assert.ok(ok,'style came from the kept copy');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('offline helper: trims on each start and asks for readable aerial photos',()=>{
  assert.match(sw,/added % 200 === 1/);
  assert.match(sw,/mode: "cors", credentials: "omit"/);
});
test('satellite: the sharp NC aerials sit on top of the coarser USGS base, never under it',async()=>{
  const b=await launch();
  try{
    const {p,errors}=await page(b);
    await p.evaluate(()=>{ startReal(); S.meta.mapBase='sat'; S.meta.satLabels=false; setTab('route'); });
    await p.waitForFunction(()=>_fmMap?.getContainer()===document.getElementById('fm-map'));
    const z=await p.evaluate(async()=>{ await setBaseLayer('sat'); const ls=_baseLayer.getLayers(); return ls.map(l=>({url:l._url, z:l.options.zIndex})); });
    const usgs=z.find(l=>/nationalmap/.test(l.url)), nc=z.find(l=>/nconemap/.test(l.url));
    assert.ok(usgs && nc);
    assert.ok(nc.z>usgs.z,`NC ${nc.z} must be above USGS ${usgs.z}: a stretched USGS photo on top hides the sharp one`);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
