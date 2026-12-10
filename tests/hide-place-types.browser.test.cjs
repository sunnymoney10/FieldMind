// Filter both ways: show only one kind of place, or hide a kind ("no churches"). Synthetic only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const T=(id,lat,lon,tags)=>({type:'node',id,lat,lon,tags});
const OSM={elements:[
  T(1,35.7801,-78.6401,{name:'Synthetic Grace Church',amenity:'place_of_worship'}),
  T(2,35.7805,-78.6395,{name:'Synthetic Chapel',amenity:'place_of_worship'}),
  T(3,35.7809,-78.6391,{name:'Synthetic Deli',amenity:'restaurant'}),
  T(4,35.7812,-78.6388,{name:'Synthetic Hardware',shop:'hardware'}),
  T(5,35.7815,-78.6385,{name:'Synthetic Inn',tourism:'hotel'}),
]};

test('tap a place type to show only it, tap again to hide it, press and hold to hide it straight away',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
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
    await page.evaluate(()=>{startReal();S.meta.showBizPins=false;render();});
    await page.waitForFunction(()=>_fmMap?.getContainer()===document.getElementById('fm-map'));
    await page.evaluate(()=>_fmMap.setView([35.781,-78.639],16,{animate:false}));
    const names=()=>page.evaluate(()=>[...document.querySelectorAll('.fr-main b')].map(b=>b.textContent).sort());
    const search=async s=>{ await page.evaluate(s=>runBizSearch(parseMapQuery(s)),s); await page.waitForFunction(()=>UI.biz && !UI.biz.loading); };
    const churches='.fm-finder [data-ff="cat:faith"]';

    await search('local businesses');
    assert.equal((await names()).length,5);

    await page.click(churches);
    assert.deepEqual(await names(),['Synthetic Chapel','Synthetic Grace Church'],'one tap: only churches');
    await page.click(churches);
    assert.deepEqual(await names(),['Synthetic Deli','Synthetic Hardware','Synthetic Inn'],'second tap: churches hidden');
    assert.ok(await page.locator(churches).evaluate(b=>b.classList.contains('out') && getComputedStyle(b).textDecorationLine.includes('line-through')),'a hidden type reads as struck through');
    assert.equal(await page.locator('.fm-finder .ff-chips .ff-chip').nth(0).getAttribute('data-ff'),'cat:faith','the hidden type moves to the front so it is easy to see and undo');
    await page.click(churches);
    assert.equal((await names()).length,5,'third tap: back to all');

    // Press and hold hides it in one move, and a second type can be hidden too.
    const hold=async sel=>{ const b=await page.locator(sel).boundingBox(); const x=b.x+b.width/2, y=b.y+b.height/2;
      await page.evaluate(([sel,x,y])=>{ const el=document.querySelector(sel); el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:x,clientY:y,pointerType:'touch'})); },[sel,x,y]);
      await page.waitForTimeout(600);
      await page.evaluate(()=>{ const el=document.querySelector('.fm-finder'); el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerType:'touch'})); }); };
    await hold(churches);
    assert.deepEqual(await names(),['Synthetic Deli','Synthetic Hardware','Synthetic Inn'],'hold: churches hidden');
    await page.click('.fm-finder [data-ff="cat:lodging"]',{button:'right'});
    assert.deepEqual(await names(),['Synthetic Deli','Synthetic Hardware'],'right-click hides hotels too');

    // It sticks for the next search, but searching for churches by name still finds them.
    assert.deepEqual((await page.evaluate(()=>S.meta.hideCats)).sort(),['faith','lodging']);
    await search('local businesses');
    assert.deepEqual(await names(),['Synthetic Deli','Synthetic Hardware'],'hidden types stay hidden next time');
    await search('churches');
    assert.deepEqual(await names(),['Synthetic Chapel','Synthetic Grace Church'],'asking for churches shows churches');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
