// Several ZIPs at once: outlines, stops per ZIP, one-tap jumps, recent ZIPs, and a route ZIP by ZIP. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
const box=(lat,lon,d=0.02)=>({type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[[[lon-d,lat-d],[lon+d,lat-d],[lon+d,lat+d],[lon-d,lat+d],[lon-d,lat-d]]]}}]});
test('search two ZIPs, jump between them, and route the first ZIP before the second',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      if(u.hostname==='tigerweb.geo.census.gov'){ const z=(u.searchParams.get('where')||'').match(/\d{5}/)?.[0]; return r.fulfill({contentType:'application/json',body:JSON.stringify(z==='11111'?box(35.70,-78.60):box(35.80,-78.50))}); }
      return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal();
      const mk=(id,lat,lon,zip)=>S.accounts[id]={id,name:'Stop '+id,addr:id+' Fiction Ln',city:'Raleigh',zip,list:'approved',pin:{lat,lon}};
      mk('a1',35.701,-78.601,'11111'); mk('a2',35.705,-78.598,'11111'); mk('b1',35.801,-78.501,'22222'); mk('b2',35.799,-78.503,'22222');
      S.notes={}; S.meta.showBizPins=false; render(); });
    await p.waitForFunction(()=>_fmMap && _pinLayers.a1);
    await p.evaluate(()=>{ _gpsLast=[35.80,-78.50]; }); // you're in the second ZIP, but asked for the first one first
    await p.evaluate(()=>mapSearchFor('11111 to 22222'));
    await p.locator('.fm-finder',{hasText:'2 ZIPs'}).waitFor();
    assert.deepEqual(await p.locator('[data-fr="zipjump"]').allTextContents(),['1. 11111 2 stops','2. 22222 2 stops']);
    await p.locator('[data-fr="zipjump"][data-i="1"]').click();
    await p.locator('[data-fr="zipbiz"]',{hasText:'22222'}).waitFor();
    await p.getByRole('button',{name:/Route these ZIPs in order/}).click();
    await p.waitForFunction(()=>UI.mapRoute?.ids?.length===4);
    const ids=await p.evaluate(()=>UI.mapRoute.ids);
    assert.deepEqual(ids.slice(0,2).sort(),['a1','a2'],'the first ZIP typed comes first'); assert.deepEqual(ids.slice(2).sort(),['b1','b2']);
    // Searched ZIPs come back as chips: tap two to build the query, no retyping.
    await p.evaluate(()=>setMapSearch(true)); await p.locator('.fm-search input').fill('');
    await p.locator('[data-zipadd="11111"]').click(); await p.locator('[data-zipadd="22222"]').click();
    assert.equal(await p.inputValue('.fm-search input'),'11111 22222');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
