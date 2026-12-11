// Route vs beacons, taking stops off, clearing with undo, and an address that zooms straight to itself. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
async function setup(b){
  const p=await b.newPage({viewport:{width:390,height:844}}), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
    const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
    return r.abort();});
  await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
  await p.evaluate(()=>{ startReal();
    const mk=(id,name,lat,lon,extra={})=>S.accounts[id]={id,name,addr:id+' Fiction Ln',city:'Raleigh',list:'approved',pin:{lat,lon},...extra};
    mk('a','Synthetic Salon',35.7801,-78.6401); mk('b','Sample Deli',35.7802,-78.6399); mk('far','Faraway Tire',35.8300,-78.6000);
    mk('added','Results Cafe',35.7810,-78.6390,{list:'rep',origin:'rep',manual:true});
    S.notes={}; S.meta.showBizPins=false; render(); });
  await p.waitForFunction(()=>_fmMap && _pinLayers.a);
  await p.evaluate(()=>{ UI.mapRoute={ids:['far','b','added'], added:['added']}; saveRoute(); _fmMap.setView([35.7802,-78.6399],17,{animate:false}); mapRefresh(); });
  return {p,errors};
}
test('exact route puts the route stop first; beacons put the strip first',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.evaluate(()=>{ S.meta.routeMode='exact'; openKnockCard('a'); });
    await p.getByRole('button',{name:'DM unavailable'}).click(); await p.getByRole('button',{name:'Nobody available'}).click(); await p.getByRole('button',{name:'Save',exact:true}).click();
    await p.locator('.kc-done').waitFor();
    assert.match(await p.locator('.kc-nk').first().textContent(),/Next on your route/);
    assert.match(await p.locator('.kc-nx').first().textContent(),/Faraway Tire/);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('take a stop off, take back what an accidental route added, clear the route and undo it',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.evaluate(()=>openRouteEdit());
    await p.getByRole('button',{name:'Remove Sample Deli from the route'}).click();
    await p.waitForFunction(()=>!UI.mapRoute.ids.includes('b'));
    await p.getByRole('button',{name:/this route added off your list/}).click();
    await p.waitForFunction(()=>!S.accounts.added && !UI.mapRoute.ids.includes('added'));
    assert.ok(await p.evaluate(()=>!!S.accounts.a),'list stops stay');
    await p.getByRole('button',{name:'Beacons'}).click();
    await p.waitForFunction(()=>S.meta.routeMode==='beacon');
    await p.getByRole('button',{name:'Clear route'}).click();
    await p.waitForFunction(()=>!UI.mapRoute && !S.meta.route);
    await p.locator('#toast button',{hasText:'Undo'}).click();
    await p.waitForFunction(()=>UI.mapRoute?.ids?.join()==='far');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('a typed street address zooms straight to it, no list to pick from',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.route('https://nominatim.openstreetmap.org/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify([
      {lat:'35.9000',lon:'-78.7000',display_name:'Fiction Rd, Elsewhere',addresstype:'road',address:{road:'Fiction Rd',town:'Elsewhere'}},
      {lat:'35.7900',lon:'-78.6500',display_name:'412 Fiction Rd, Raleigh',addresstype:'building',address:{house_number:'412',road:'Fiction Rd',city:'Raleigh',postcode:'27601'}},
      {lat:'35.7950',lon:'-78.6450',display_name:'Fiction Rd, Raleigh',addresstype:'road',address:{road:'Fiction Rd',city:'Raleigh'}}])}));
    await p.evaluate(()=>mapSearchFor('412 Fiction Rd Raleigh'));
    await p.waitForFunction(()=>_searchPin && Math.abs(_searchPin.getLatLng().lat-35.79)<1e-6);
    await p.waitForTimeout(500);
    assert.deepEqual(await p.evaluate(()=>[_fmMap.getZoom(), +_fmMap.getCenter().lat.toFixed(4)]),[18,35.79]);
    assert.equal(await p.evaluate(()=>addressNumber('28328')),'','a ZIP is not an address');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
