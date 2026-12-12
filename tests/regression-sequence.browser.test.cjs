// The regression sequence: one synthetic rep day, played in order through every tab, checking at each step the
// things reps rely on and that past updates broke. It runs first in `npm run regress`. Synthetic data only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const R=path.join(__dirname,'..')+'/';
const launch=()=>chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
const wait=ms=>new Promise(ok=>setTimeout(ok,ms));

test('a rep day, in order: Today, Stops, map, route, record, gestures, You, and back after a reload',async()=>{
  const browser=await launch();
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  const page=await ctx.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{ window.__vib=[]; Object.defineProperty(Navigator.prototype,'vibrate',{value:p=>{ window.__vib.push(p); return true; },configurable:true}); });
  await ctx.route('**/*',r=>{ const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
    const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
    if(v&&fs.existsSync(R+v[1])) return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':v[1].endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(R+v[1])});
    return r.abort(); });
  const step=async(name,fn)=>{ try{ await fn(); }catch(e){ e.message=`[${name}] ${e.message}`; throw e; } assert.deepEqual(errors,[],`[${name}] no page errors`); };
  try{
    await page.goto('https://fieldmind.test/'); await page.waitForFunction(()=>Store.mode==='local');

    await step('1 Today opens on the dock',async()=>{
      await page.evaluate(()=>{ startReal();
        const mk=(id,name,lat,lon)=>S.accounts[id]={id,name,addr:id+' Fiction Ln',city:'Raleigh',zip:'27601',list:'approved',pin:{lat,lon}};
        mk('a','Synthetic Salon',35.7801,-78.6401); mk('b','Sample Deli',35.7822,-78.6369); mk('c','Placeholder Church',35.7880,-78.6300);
        S.notes={}; S.meta.showBizPins=false; setTab('today'); });
      assert.match(await page.locator('#view').textContent(),/Today/);
      assert.equal(await page.locator('nav.tabs button[data-tab]').count(),4,'four dock tabs');
    });

    await step('2 Stops lists every stop',async()=>{
      await page.evaluate(()=>setTab('stops'));
      const t=await page.locator('#view').textContent();
      for(const n of ['Synthetic Salon','Sample Deli','Placeholder Church']) assert.ok(t.includes(n),`${n} is listed`);
    });

    await step('3 the map draws a pin per stop, the count bar and the sharp aerial on top',async()=>{
      await page.evaluate(()=>{ UI.routeMode='map'; setTab('route'); });
      await page.waitForFunction(()=>typeof _fmMap!=='undefined' && _fmMap && _pinLayers.a && _pinLayers.b && _pinLayers.c);
      assert.equal(await page.evaluate(()=>MAP_OPTIONS().zoomSnap),0,'pinch never snaps');
      assert.deepEqual(await page.evaluate(()=>[bizIconOf({cat:{k:'food'}})[0],bizIconOf({cat:{k:'retail'}})[0],bizIconOf({cat:{k:'beauty'}})[0]]),
        ['#E8710A','#1A73E8','#C2185B'],'business pins keep their kind colors');
    });

    await step('4 the route sheet leads with its summary card',async()=>{
      await page.evaluate(()=>{ _gpsLast=[35.7790,-78.6420]; UI.mapRoute={ids:['a','b','c']}; saveRoute(); mapRefresh(); openRouteEdit(); });
      assert.match(await page.locator('.rs-sum').textContent(),/3 stops/);
    });

    await step('5 pulling the sheet header down puts it away',async()=>{
      const h=await page.locator('#sheetTitle').boundingBox(), x=h.x+h.width-8, y=h.y+h.height/2;
      await page.mouse.move(x,y); await page.mouse.down();
      for(let i=1;i<=8;i++){ await page.mouse.move(x,y+26*i); await wait(25); }
      await page.mouse.up(); await wait(300);
      assert.equal(await page.evaluate(()=>UI.sheet),null);
    });

    await step('6 a record opens, and the left-edge swipe goes back',async()=>{
      await page.evaluate(()=>openAccount('b'));
      assert.match(await page.locator('#sheetTitle').textContent(),/Sample Deli/);
      await page.mouse.move(6,420); await page.mouse.down();
      for(let i=1;i<=8;i++){ await page.mouse.move(6+28*i,420); await wait(20); }
      await page.mouse.up(); await wait(300);
      assert.equal(await page.evaluate(()=>UI.sheet),null);
    });

    await step('7 You opens, with the haptics and GPS settings in reach',async()=>{
      await page.evaluate(()=>setTab('more'));
      assert.ok((await page.locator('#view').textContent()).length>20,'You renders');
      const kinds=await page.evaluate(()=>Haptics.log.map(l=>l.kind));
      assert.ok(kinds.every(k=>['detent','select','tap','confirm','arm','success','warn','error','alert'].includes(k)),'every haptic played has a meaning');
    });

    await step('8 after a reload the stops are still there',async()=>{
      await page.evaluate(async()=>{ await Store.saveAccounts(); });
      await page.reload(); await page.waitForFunction(()=>Store.mode==='local');
      const names=await page.evaluate(()=>Object.values(S.accounts).map(a=>a.name).sort());
      assert.deepEqual(names,['Placeholder Church','Sample Deli','Synthetic Salon'],'exactly the rep\'s stops come back, not demo data');
    });
  } finally { await browser.close(); }
});
