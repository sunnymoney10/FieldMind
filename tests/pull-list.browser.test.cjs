// Pull a list from the map, route it by hours, plan a closed place for tomorrow, and add your own number. Synthetic only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const T=(id,lat,lon,tags)=>({type:'node',id,lat,lon,tags});
const OSM={elements:[
  T(1,35.7801,-78.6401,{name:'Synthetic Nails',shop:'beauty',beauty:'nails',opening_hours:'Mo-Sa 10:00-19:00',phone:'+1 919-555-0101',email:'hello@example.test','addr:housenumber':'1','addr:street':'Fiction Ln'}),
  T(2,35.7805,-78.6395,{name:'Synthetic Barber Co',shop:'hairdresser',hairdresser:'barber',opening_hours:'Mo-Fr 09:00-14:30','addr:housenumber':'2','addr:street':'Fiction Ln'}),
  T(3,35.7809,-78.6391,{name:'Chain Nails',shop:'beauty',beauty:'nails',brand:'Chain Nails',opening_hours:'Mo-Su 09:00-21:00'}),
  T(4,35.7812,-78.6388,{name:'Synthetic Fades',shop:'hairdresser',opening_hours:'Tu-Sa 12:00-20:00','addr:housenumber':'4','addr:street':'Fiction Ln'}),
  T(5,35.7815,-78.6385,{name:'Synthetic Deli',amenity:'restaurant'}),
  T(6,35.7818,-78.6382,{name:'Synthetic Smoke Shop',shop:'tobacco',opening_hours:'Tu-Sa 10:00-18:00',phone:'919-555-0106','addr:housenumber':'6','addr:street':'Fiction Ln'}),
]};

test('pull a list by kind and hours, route it, plan tomorrow, call from the card',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}}), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.setFixedTime(new Date(2030,0,7,8,30)); // a Monday morning
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
      if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
      if(/overpass/.test(u.host)) return r.fulfill({contentType:'application/json',body:JSON.stringify(OSM)});
      return r.abort();
    });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{startReal();render();});
    await page.waitForFunction(()=>_fmMap?.getContainer()===document.getElementById('fm-map'));
    await page.evaluate(()=>_fmMap.setView([35.781,-78.639],16,{animate:false}));
    const names=()=>page.evaluate(()=>[...document.querySelectorAll('.fr-main b')].map(b=>b.textContent));
    const search=async s=>{ await page.evaluate(s=>runBizSearch(parseMapQuery(s)),s); await page.waitForFunction(()=>UI.biz && !UI.biz.loading); };

    // Locally owned nail salons: no chains, no barbers.
    await search('locally owned nail salons');
    assert.deepEqual(await names(),['Synthetic Nails']);
    // Tapping a result flies in and drops a temporary pin with its name.
    await page.locator('.fr-main',{hasText:'Synthetic Nails'}).click();
    await page.locator('.fm-focus').waitFor();
    assert.deepEqual(await page.evaluate(()=>{ const ll=_focusPin.getLatLng(); return [ll.lat,ll.lng]; }),[35.7801,-78.6401]);
    await page.getByRole('button',{name:/Route it/}).click();
    await page.waitForFunction(()=>UI.mapRoute?.ids?.length===1);
    const nails=await page.evaluate(()=>Object.values(S.accounts).find(a=>a.name==='Synthetic Nails'));
    assert.equal(nails.email,'hello@example.test'); assert.equal(nails.publicContact,true); assert.equal(nails.list,'rep');
    assert.equal(await page.evaluate(id=>S.notes[id].postedHours.close_by_day.mon,nails.id),'19:00','its posted hours come along');

    // Barbershops open at 1: the one closed on Mondays drops out.
    await search('barbershops open at 1');
    await page.evaluate(()=>{ UI.biz=null; clearArea(); });
    assert.equal(await page.locator('.fm-focus').count(),0,'the pin goes when the results close');
    await search('barbershops open at 1');
    assert.deepEqual(await names(),['Synthetic Barber Co']);
    // Businesses that close by 3: the deli has no posted hours and can be added back.
    await search('businesses that close by 3');
    assert.deepEqual(await names(),['Synthetic Barber Co']);
    await page.getByRole('button',{name:'+ 1 with no posted hours'}).click();
    assert.deepEqual((await names()).sort(),['Synthetic Barber Co','Synthetic Deli']);

    // Barbershops tomorrow: both, saved as tomorrow's route; today's route is untouched.
    await search('barbershops open tomorrow');
    assert.deepEqual((await names()).sort(),['Synthetic Barber Co','Synthetic Fades']);
    await page.getByRole('button',{name:/Route these 2 tomorrow/}).click();
    await page.waitForFunction(()=>(S.meta.planned?.['2030-01-08']||[]).length===2);
    assert.equal(await page.evaluate(()=>UI.mapRoute.ids.length),1);

    // A place closed today: the card says when it opens and offers that day.
    await page.evaluate(async()=>{ const items=await fetchBusinesses(_fmMap.getBounds()); openBizCard(items.find(i=>i.name==='Synthetic Smoke Shop')); });
    await page.getByText('Closed today · Open tomorrow 10 AM–6 PM').waitFor();
    assert.equal(await page.locator('.kc .kc-ctb[href="tel:9195550106"]').count(),1,'call the listed number from the card');
    await page.getByRole('button',{name:/Plan for tomorrow/}).click();
    await page.waitForFunction(()=>(S.meta.planned?.['2030-01-08']||[]).length===3);
    await page.locator('.kc-onroute',{hasText:"On tomorrow's route"}).waitFor();

    // Add your own number from the owner: it shows first and the Call button uses it.
    await page.getByRole('button',{name:'+ Add a number'}).click();
    await page.locator('[data-kc-phone]').fill('919-555-0199');
    await page.getByRole('button',{name:'The owner or manager gave it'}).click();
    await page.getByRole('button',{name:'Save'}).click();
    await page.locator('.kc-ct small',{hasText:'Your number · from the owner'}).waitFor();
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.kc-ct small')].map(s=>s.textContent)),['Your number · from the owner','Listed number']);
    assert.equal(await page.locator('.kc-acts a[href="tel:9195550199"]').count(),1);
    const smoke=await page.evaluate(()=>Object.values(S.accounts).find(a=>a.name==='Synthetic Smoke Shop'));
    assert.equal(smoke.myPhone,'919-555-0199'); assert.equal(smoke.myPhoneFrom,'owner');

    // Next morning, tomorrow's plan is on the map as the route.
    await page.clock.setFixedTime(new Date(2030,0,8,8,30));
    await page.evaluate(()=>loadRoute());
    assert.equal(await page.evaluate(()=>UI.mapRoute.ids.length),3);
    assert.deepEqual(await page.evaluate(()=>S.meta.planned),{},'the plan is used up');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test('a hung OpenStreetMap server doesn\'t hold up the search: a mirror answers',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      const vendored=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
      if(vendored){ const f=path.join(__dirname,'..',vendored[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
      if(u.host==='overpass-api.de') return; // never answers
      if(/overpass/.test(u.host)) return r.fulfill({contentType:'application/json',body:JSON.stringify(OSM)});
      return r.abort();
    });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{startReal();S.meta.showBizPins=false;render();});
    await page.waitForFunction(()=>_fmMap?.getContainer()===document.getElementById('fm-map'));
    await page.evaluate(()=>_fmMap.setView([35.781,-78.639],16,{animate:false}));
    const t0=Date.now();
    await page.evaluate(()=>runBizSearch(parseMapQuery('nail salons')));
    await page.waitForFunction(()=>UI.biz && !UI.biz.loading,null,{timeout:8000});
    assert.ok(Date.now()-t0<5000, `answered in ${Date.now()-t0} ms`);
    assert.equal(await page.evaluate(()=>bizFiltered().length),2);
  } finally { await browser.close(); }
});

test('businesses you looked at still show with no signal, and Delete all data clears them',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844}}); let online=true, asked=0;
    await ctx.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      if(/overpass/.test(u.host)){ asked++; return online?r.fulfill({contentType:'application/json',body:JSON.stringify(OSM)}):r.abort(); }
      return r.abort();
    });
    const open=async()=>{ const p=await ctx.newPage(); await p.goto('https://fieldmind.test/'); await p.waitForFunction(()=>Store.mode==='local'); return p; };
    const box='({getSouth:()=>35.77,getWest:()=>-78.65,getNorth:()=>35.79,getEast:()=>-78.63})';
    let page=await open();
    assert.equal(await page.evaluate(b=>fetchBusinesses(eval(b)).then(x=>x.length),box),6);
    await page.close(); online=false; const before=asked;
    page=await open();
    assert.equal(await page.evaluate(b=>fetchBusinesses(eval(b)).then(x=>x.length),box),6,'from the phone, with no signal');
    assert.equal(asked,before,'no network needed');
    await page.evaluate(()=>{ startReal(); ask=async()=>true; });
    await page.evaluate(async()=>{ const b=document.createElement('button'); b.dataset.act='wipe'; document.body.appendChild(b); b.click(); await new Promise(r=>setTimeout(r,300)); });
    assert.equal(await page.evaluate(()=>caches.has('fieldmind-biz-v1')),false);
  } finally { await browser.close(); }
});
