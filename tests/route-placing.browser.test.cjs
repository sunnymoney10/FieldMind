// A route planned while a new list is still being placed on the map picks up the rest once they're placed. Synthetic only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('route grows when the last stops are placed',async()=>{const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});try{const page=await b.newPage({viewport:{width:390,height:844}});
await page.clock.install({time:new Date(2030,0,7,8,0)});let gi=0;
await page.route('**/*',r=>{const u=new URL(r.request().url());
 if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
 const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
 if(u.host==='nominatim.openstreetmap.org'){const i=gi++;return r.fulfill({contentType:'application/json',body:JSON.stringify([{lat:String(35+(i%5)*0.004),lon:String(-78.33+Math.floor(i/5)*0.006)}])});}
 return r.abort();});
await page.goto('https://fieldmind.test/');await page.waitForFunction(()=>Store.mode==='local');
await page.evaluate(()=>{startReal();for(let i=0;i<10;i++)S.accounts['s'+i]={id:'s'+i,name:'Synthetic Stop '+i,addr:(100+i)+' Fictional St',city:'Clinton',zip:'28328',list:'approved'};render();});
await page.waitForFunction(()=>_fmMap);await page.evaluate(()=>{for(const id in S.accounts)enqueueGeocode(id);});
await page.clock.runFor(4500);await page.evaluate(()=>_fmMap.setView([35.008,-78.327],14,{animate:false}));
await page.evaluate(()=>planMapRoute());const early=await page.evaluate(()=>[UI.mapRoute.ids.length,Object.keys(S.accounts).filter(geoOf).length]);
assert.equal(early[0],early[1]); assert.ok(early[1]<10,'planned while some stops were still being placed');
await page.clock.runFor(15000);await page.waitForTimeout(300);
assert.deepEqual(await page.evaluate(()=>[UI.mapRoute.ids.length,Object.keys(S.accounts).filter(geoOf).length]),[10,10]);
}finally{await b.close();}});

test('the Route button plans a day by time: a tight cluster fills up, come-backs due today stay',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await b.newPage({viewport:{width:390,height:844}});
    const morning=new Date(); morning.setHours(8,0,0,0); await page.clock.install({time:morning}); // a whole day ahead, whatever time the tests run
    await page.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await page.goto('https://fieldmind.test/');await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{ startReal();
      for(let i=0;i<40;i++){ S.accounts['s'+i]={id:'s'+i,name:'Synthetic Stop '+i,addr:(100+i)+' Fictional St',list:'approved'}; note('s'+i).geo={lat:35+i*0.0005,lng:-78.33}; }
      const n=note('s39'); n.visits=[{id:'v',at:'2020-01-01T12:00:00Z',result:'followup',sub:'',gates:[]}]; n.ret={date:todayStr()}; // farthest, but due back today
      render(); });
    await page.waitForFunction(()=>_fmMap?.getContainer()===document.getElementById('fm-map'));
    await page.evaluate(()=>{ _fmMap.setView([35.0,-78.33],14,{animate:false}); planMapRoute(); });
    const ids=await page.evaluate(()=>UI.mapRoute.ids);
    assert.equal(ids.length,30,'40 stops a short walk apart: the day fills to 30');
    assert.ok(ids.includes('s39'),'the come-back due today is on the route even though it is farthest');
  } finally { await b.close(); }
});
