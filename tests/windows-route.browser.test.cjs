// Install windows on the knock card, a route that says what it costs and what it left off, and Today as pages. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
const SHOTS=process.env.FIELDMIND_SHOTS||'';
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
    mk('a','Synthetic Salon',35.7801,-78.6401); mk('b','Sample Deli',35.7802,-78.6399); mk('c','Example Cleaners',35.7804,-78.6396);
    mk('far','Faraway Tire',35.9000,-78.6400);
    S.notes={}; S.meta.showBizPins=false; render(); });
  await p.waitForFunction(()=>_fmMap && _pinLayers.a);
  return {p,errors};
}
test('customer there at 10: the card books 11–2, and warns if you pick 8–11',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.evaluate(()=>{ S.notes.b={enroll:{stage:'install_scheduled',install:'2099-06-01',installWindow:'am',history:[]}}; openKnockCard('a'); });
    await p.getByRole('button',{name:'Enrolled'}).click();
    await p.getByRole('button',{name:/50%/}).click(); await p.locator('.kc-c[data-kc="devices"][data-v="2"]').click();
    await p.click('.kc-fold summary'); await p.fill('[data-kc-f="install"]','2099-06-01'); await p.dispatchEvent('[data-kc-f="install"]','change');
    await p.locator('.kc-c[data-kc="iwin"]',{hasText:'8–11 AM · 1 booked'}).waitFor();
    await p.fill('[data-kc-f="arrive"]','10:00'); await p.dispatchEvent('[data-kc-f="arrive"]','change');
    assert.match(await p.locator('.kc-c.on[data-kc="iwin"]').textContent(),/11 AM–2 PM/,'arrival picks the window');
    assert.equal(await p.locator('.kc-c[data-kc="iwin"]',{hasText:'8–11 AM'}).count(),0,'a window that does not fit is tucked away');
    await p.getByRole('button',{name:'Other windows'}).click();
    await p.locator('.kc-c[data-kc="iwin"]',{hasText:'8–11 AM'}).click();
    assert.match(await p.locator('.kc-tip.warn').textContent(),/waits 2h.*next install runs late/);
    if(SHOTS) await p.screenshot({path:SHOTS+'/install-window.png'});
    await p.getByRole('button',{name:'Switch to 11 AM–2 PM'}).click();
    assert.equal(await p.locator('.kc-tip.warn').count(),0);
    await p.getByRole('button',{name:'Save enrollment'}).click(); await p.locator('.kc-done').waitFor();
    const e=await p.evaluate(()=>S.notes.a.enroll);
    assert.equal(e.installWindow,'mid'); assert.equal(e.arrive,'10:00'); assert.equal(e.install,'2099-06-01');
    assert.match(await p.evaluate(()=>S.notes.a.dm?.best||''),/10:00/,'the arrival time is their best time too');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('a planned route keeps the go-back, leaves off the far stop, says the gas, and can add it back',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.evaluate(()=>{ S.notes.c={ret:{date:todayStr(),status:'pending'}}; S.meta.mpg=25; S.meta.gas=3.25; _gpsLast=[35.7800,-78.6402]; _fmMap.setView([35.84,-78.64],11,{animate:false}); planMapRoute(); });
    const r=await p.evaluate(()=>UI.mapRoute);
    assert.ok(r.ids.includes('c'),'the go-back is on'); assert.ok(!r.ids.includes('far')); assert.deepEqual(r.skipped,['far']);
    await p.evaluate(()=>openRouteEdit());
    assert.match(await p.locator('.sheet').textContent(),/in gas|under a mile/);
    assert.match(await p.locator('.re-list').textContent(),/Go-back today/);
    if(SHOTS) await p.screenshot({path:SHOTS+'/route-fuel.png'});
    await p.getByRole('button',{name:'Add back'}).click();
    assert.ok((await p.evaluate(()=>UI.mapRoute.ids)).includes('far'));
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('Today is pages: Day, Come back, Saved, Customers',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.evaluate(()=>{ S.notes.a={today:true}; S.notes.b={enroll:{stage:'install_scheduled',install:addDays(todayStr(),2),installWindow:'pm',history:[]}}; setTab('today'); });
    await p.locator('.today-seg').waitFor();
    assert.equal(await p.locator('#sec-cust').count(),0,'customers are not stacked under the day');
    await p.locator('.today-seg button',{hasText:'Customers'}).click();
    await p.getByRole('button',{name:/installs by window/}).waitFor();
    assert.match(await p.locator('main, #app, body').first().textContent(),/2–5 PM/);
    await p.locator('.today-seg button',{hasText:'Saved'}).click();
    assert.match(await p.locator('.sg-cards').first().textContent(),/Synthetic Salon/);
    if(SHOTS) await p.screenshot({path:SHOTS+'/today-pages.png'});
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('best time already known: the card fills the arrival and offers only the window that fits',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.evaluate(()=>{ S.notes.a={dm:{name:'Pat Example',role:'Owner',best:'after 2'}}; openKnockCard('a'); });
    await p.getByRole('button',{name:'Enrolled'}).click();
    await p.click('.kc-fold summary'); await p.fill('[data-kc-f="install"]','2099-06-01'); await p.dispatchEvent('[data-kc-f="install"]','change');
    assert.equal(await p.inputValue('[data-kc-f="arrive"]'),'14:00');
    const chips=await p.locator('.kc-c[data-kc="iwin"]').allTextContents();
    assert.deepEqual(chips.map(t=>t.trim()),['2–5 PM']);
    assert.match(await p.locator('.kc-c.on[data-kc="iwin"]').textContent(),/2–5 PM/);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
