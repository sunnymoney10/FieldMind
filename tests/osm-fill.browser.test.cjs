// List stops get posted hours and public contacts from their OpenStreetMap listing, matched by name nearby. Synthetic only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
const T=(id,lat,lon,tags)=>({type:'node',id,lat,lon,tags});
const OSM={elements:[
  T(1,35.00030,-78.33000,{name:'Synthetic Diner & Grill',amenity:'restaurant',opening_hours:'Mo-Sa 06:00-14:00',phone:'+1 910-555-0101',website:'https://diner.example.test'}),
  T(2,35.00050,-78.33010,{name:'Synthetic Dental',amenity:'dentist',opening_hours:'Mo-Fr 08:00-17:00'}),
  T(3,35.02000,-78.30000,{name:'Synthetic Tire',shop:'tyres',opening_hours:'Mo-Fr 07:00-18:00'}), // same name idea, but miles away
]};
test('list stops pick up hours and contacts from their public listing',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await b.newPage({viewport:{width:390,height:844}}), errors=[], sent=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      if(/overpass|interpreter/.test(u.href)){ sent.push(r.request().postData()||''); return r.fulfill({contentType:'application/json',body:JSON.stringify(OSM)}); }
      return r.abort();});
    await page.goto('https://fieldmind.test/');await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{ startReal();
      const add=(id,name,lat)=>{ S.accounts[id]={id,name,addr:'1 Fictional St',city:'Clinton',list:'approved'}; note(id).geo={lat,lng:-78.33}; };
      add('d','Synthetic Diner',35.0); add('t','Synthetic Tire',35.0002); add('x','Synthetic Florist',35.0004); render(); });
    await page.waitForFunction(()=>typeof L!=='undefined');
    const n=await page.evaluate(()=>fillStopsFromOsm());
    assert.equal(n,1,'only the diner has a listing close by');
    const d=await page.evaluate(()=>({a:S.accounts.d, h:S.notes.d.postedHours, line:openStatusLine(stopWeek('d'),new Date(2030,0,7,9,0)).t}));
    assert.equal(d.a.phone,'+1 910-555-0101'); assert.equal(d.a.website,'https://diner.example.test/'); assert.equal(d.a.publicContact,true);
    assert.equal(d.h.close_by_day.mon,'14:00'); assert.equal(d.line,'Open · Closes 2 PM');
    assert.equal(await page.evaluate(()=>!!S.notes.t.postedHours),false,'a same-name business miles away is not a match');
    assert.ok(sent.length && !sent.some(q=>/Synthetic|Fictional/.test(decodeURIComponent(q))),'only a map area is sent, never a stop name or address');
    assert.equal(await page.evaluate(()=>fillStopsFromOsm()),0,'checked stops wait a month before the next look');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
