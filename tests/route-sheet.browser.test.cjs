// The route sheet reads like a directions card: summary first, stops in order with drag handles, Add a stop,
// and the route/beacons choice kept quiet. Synthetic data only.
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
    const mk=(id,name,lat,lon)=>S.accounts[id]={id,name,addr:id+' Fiction Ln',city:'Raleigh',zip:'27601',list:'approved',pin:{lat,lon}};
    mk('a','Synthetic Salon',35.7801,-78.6401); mk('b','Sample Deli',35.7822,-78.6369); mk('c','Placeholder Church',35.7880,-78.6300);
    mk('mid','Midway Bakery',35.7812,-78.6385);
    S.notes={}; S.meta.showBizPins=false; render(); });
  await p.waitForFunction(()=>_fmMap && _pinLayers.a);
  await p.evaluate(()=>{ _gpsLast=[35.7790,-78.6420]; UI.mapRoute={ids:['a','b','c']}; saveRoute(); mapRefresh(); openRouteEdit(); });
  return {p,errors};
}
const launch=()=>chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
test('summary card shows time, miles and stops; the order starts from you',async()=>{
  const b=await launch();
  try{
    const {p,errors}=await setup(b);
    const sum=await p.locator('.rs-sum').textContent();
    assert.match(sum,/\d+ mi · 3 stops/);
    assert.match(sum,/min a door/);
    assert.match(await p.locator('.rs-go').getAttribute('href'),/35\.7801,-78\.6401/,'Go navigates to the first stop');
    assert.match(await p.locator('.re-list li').first().textContent(),/Your location/);
    assert.equal(await p.locator('.seg.route-mode button[aria-pressed="true"]').count(),1);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('drag a handle or use arrow keys to reorder',async()=>{
  const b=await launch();
  try{
    const {p,errors}=await setup(b);
    const g=p.locator('.re-grip[data-id="c"]'), t=p.locator('li[data-id="a"]');
    const gb=await g.boundingBox(), tb=await t.boundingBox();
    await p.mouse.move(gb.x+gb.width/2, gb.y+gb.height/2); await p.mouse.down();
    await p.mouse.move(gb.x+gb.width/2, tb.y+4, {steps:8}); await p.mouse.up();
    await p.waitForFunction(()=>UI.mapRoute.ids.join()==='c,a,b');
    assert.equal(await p.evaluate(()=>S.meta.route.ids.join()),'c,a,b','the new order saves');
    await p.locator('.re-grip[data-id="c"]').focus(); await p.keyboard.press('ArrowDown');
    await p.waitForFunction(()=>UI.mapRoute.ids.join()==='a,c,b');
    assert.equal(await p.evaluate(()=>document.activeElement?.dataset?.id),'c','focus stays on the moved stop');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('Add a stop fits it in where it costs the least driving, with undo',async()=>{
  const b=await launch();
  try{
    const {p,errors}=await setup(b);
    await p.getByRole('button',{name:'Add a stop'}).click();
    await p.locator('#re-addq').fill('midway');
    await p.getByRole('button',{name:/Midway Bakery/}).click();
    await p.waitForFunction(()=>UI.mapRoute.ids.join()==='a,mid,b,c');
    assert.match(await p.locator('#sheetTitle').textContent(),/Today's route/,'back on the route');
    await p.locator('#toast button',{hasText:'Undo'}).click();
    await p.waitForFunction(()=>UI.mapRoute.ids.join()==='a,b,c');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
