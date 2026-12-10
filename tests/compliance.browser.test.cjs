// Compliance guards: AI consent before research goes to Claude (App Store Review Guideline 5.1.2(i)),
// no undisclosed third-party code or mirrors, and readable status pills (WCAG 2.2 AA contrast). Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
const html=fs.readFileSync(R+'index.html','utf8');

test('research asks before anything goes to Claude, says what is sent, and can be withdrawn',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:html});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await p.goto('https://fieldmind.test/'); await p.waitForFunction(()=>typeof Store!=='undefined' && Store.mode==='local');
    await p.evaluate(()=>{ startReal();
      S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved',pin:{lat:35.78,lon:-78.64}};
      S.notes={a:{visits:[{at:'2026-12-01T12:00:00Z',result:'followup',note:'PRIVATE NOTE'}]}}; S.meta.showBizPins=false; delete S.meta.aiConsent; render();
      window.__copied=[]; copyText=(t)=>{ window.__copied.push(t); };
      window.__press=()=>{ const x=document.createElement('button'); x.dataset.act='reqnext'; document.querySelector('#view').appendChild(x); x.click(); }; });
    // First request: a dialog, nothing copied yet.
    await p.evaluate(()=>__press());
    const dlg=p.locator('dialog#aiConsent');
    assert.ok(await dlg.evaluate(d=>d.open),'consent dialog is open');
    const text=await dlg.textContent();
    assert.match(text,/Claude, an AI assistant made by Anthropic/); assert.match(text,/only business names and addresses/i); assert.match(text,/can be wrong/);
    assert.equal(await p.evaluate(()=>__copied.length),0,'nothing leaves before the rep answers');
    // Not now: nothing sent, nothing remembered.
    await p.click('[data-ai="no"]');
    assert.equal(await p.evaluate(()=>__copied.length),0); assert.equal(await p.evaluate(()=>!!S.meta.aiConsent),false);
    // Allow: the original request goes through, with names and addresses only.
    await p.evaluate(()=>__press()); await p.click('[data-ai="yes"]');
    const sent=await p.evaluate(()=>__copied);
    assert.equal(sent.length,1); assert.match(sent[0],/Synthetic Salon/); assert.doesNotMatch(sent[0],/PRIVATE NOTE/);
    assert.equal(await p.evaluate(()=>S.meta.aiConsent.v),1);
    // Remembered: no second prompt.
    await p.evaluate(()=>__press()); assert.equal(await p.evaluate(()=>__copied.length),2); assert.equal(await p.locator('dialog#aiConsent').count(),0);
    // Settings shows it and withdraws it.
    await p.evaluate(()=>openSettings()); await p.click('[data-act="aioff"]');
    assert.equal(await p.evaluate(()=>!!S.meta.aiConsent),false);
    await p.evaluate(()=>__press()); assert.ok(await p.locator('dialog#aiConsent').evaluate(d=>d.open),'asks again after withdrawal');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});

test('no undisclosed mirrors; CDN fallback only runs the exact audited Leaflet release',()=>{
  assert.doesNotMatch(html,/mail\.ru/,'no Overpass mirror run by Mail.ru');
  assert.match(html,/"https:\/\/unpkg\.com\/leaflet@1\.9\.4\/dist\/leaflet\.js",\s*"sha384-[^"]+","sha384-cxOPjt7s7Iz04uaHJceBmS\+qpjv2JkIHNVcuOrM\+YHwZOmJGBXI00mdUXEq65HTH"\]/);
  assert.match(html,/js\.integrity=jsSri; js\.crossOrigin="anonymous"/);
  for(const m of html.matchAll(/<script[^>]+src="https?:\/\//g)) assert.fail('no static third-party script tags: '+m[0]);
});

test('status pills pick readable text for every pin color',()=>{
  const inkOn=new Function(html.match(/function inkOn\(hex\)\{[\s\S]*?"#1C2022"; \}/)[0]+';return inkOn;')();
  const lum=h=>{const L=[0,2,4].map(i=>{const v=parseInt(h.slice(1+i,3+i),16)/255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*L[0]+.7152*L[1]+.0722*L[2]};
  const cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  const fills=[...new Set([...html.matchAll(/fill:"(#[0-9a-fA-F]{6})"/g)].map(m=>m[1]))];
  assert.ok(fills.length>=5);
  for(const f of fills){ const ink=inkOn(f)==="#fff"?"#FFFFFF":inkOn(f); assert.ok(cr(ink,f)>=4.5, `${ink} on ${f}: ${cr(ink,f).toFixed(2)}`); }
});

test('every outside host the app knows about is disclosed in the privacy policy',()=>{
  const policy=fs.readFileSync(R+'privacy.html','utf8');
  // host -> words the policy must contain for it. Links the rep only reads (licences, sources) map to null.
  const DISCLOSED={
    'tiles.openfreemap.org':'OpenFreeMap','openfreemap.org':null,'www.openmaptiles.org':null,
    'tile.openstreetmap.org':'OpenStreetMap','nominatim.openstreetmap.org':'OpenStreetMap','www.openstreetmap.org':null,
    'overpass-api.de':'overpass-api.de','routing.openstreetmap.de':'routing.openstreetmap.de','overpass.kumi.systems':'overpass.kumi.systems','overpass.private.coffee':'overpass.private.coffee',
    'basemap.nationalmap.gov':'USGS','www.usgs.gov':null,'services.nconemap.gov':'NC OneMap','www.nconemap.gov':null,
    'sampsonlandrecords.com':'property records','api.weather.gov':'National Weather Service','www.weather.gov':null,
    'outagemap.duke-energy.com':'Duke Energy outage map','services3.arcgis.com':'Duke Energy outage map',
    'tigerweb.geo.census.gov':'U.S. Census','services.arcgis.com':'HUD','www.hudexchange.info':null,
    'eedgis.pnnl.gov':'PNNL','services7.arcgis.com':'NC utility service-area','hifld-geoplatform.hub.arcgis.com':null,'www.arcgis.com':null,
    'opencorporates.com':'OpenCorporates','www.sosnc.gov':'NC Secretary of State',
    'www.google.com':'Google Maps','maps.apple.com':'Apple Maps',
    'www.duke-energy.com':"Duke Energy's provider lookup",
    'challenges.cloudflare.com':'Cloudflare Turnstile','claude.ai':'Anthropic','unpkg.com':'unpkg.com',
    'eyvwbxfudthqaahclxrj.supabase.co':'Supabase','www.w3.org':null,
    'example.com':null, // placeholder links inside the research guide's example output; never contacted
    'schemas.openxmlformats.org':null, // XML namespace names inside the spreadsheet export; never contacted
  };
  const hosts=new Set([...html.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map(m=>m[1].toLowerCase()));
  for(const h of hosts){
    assert.ok(Object.hasOwn(DISCLOSED,h),`new outside host ${h}: add it to privacy.html and to this list`);
    if(DISCLOSED[h]) assert.ok(policy.includes(DISCLOSED[h]),`privacy.html must name ${DISCLOSED[h]} (for ${h})`);
  }
});

test('a copied research request carries a guide whose example output the app imports without errors',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage();
    await p.route('**/*',r=>new URL(r.request().url()).href==='https://fieldmind.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());
    await p.goto('https://fieldmind.test/'); await p.waitForFunction(()=>typeof Store!=='undefined' && Store.mode==='local');
    const out=await p.evaluate(()=>{ startReal();
      S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Clinton',zip:'28328',list:'approved'};
      const req=researchRequest(['a']), hours=researchRequest(['a'],true);
      const json=req.split('\n').find(l=>l.startsWith('{"schema":"fieldmind.research"'));
      const v=validateResearch(JSON.parse(json));
      return {req, hours, ok:v.ok, errors:v.errors, premises:v.premises.length, claims:v.premises[0]?.claims.length};
    });
    assert.equal(out.ok,true); assert.deepEqual(out.errors,[],'the example in the guide passes the importer');
    assert.equal(out.premises,1); assert.equal(out.claims,1,'its example claim is kept, not dropped');
    for(const must of ['Shared buildings','never invent','Not found is not absent','close_by_day','Allowed values','fieldmind-research-YYYY-MM-DD.json'])
      assert.ok(out.req.includes(must),'guide covers: '+must);
    assert.match(out.req,/\nBusinesses:\n- Synthetic Salon \| 1 Fiction Ln, Clinton, 28328 \| ref r[0-9a-z]{6}$/,'only names, addresses and the ref go out');
    assert.match(out.hours,/Hours only this time/);
    assert.ok(out.req.length<7000,'the guide stays compact: '+out.req.length);
  } finally { await b.close(); }
});
