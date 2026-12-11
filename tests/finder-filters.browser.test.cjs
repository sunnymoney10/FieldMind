// Finder filters with restraint: one quick row, the rest grouped one tap in, nothing shown twice. Synthetic only.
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

test('filters: one quick row, a grouped panel, applied filters shown once and removable',async()=>{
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

    await search('businesses');
    const q='.fm-finder .ff-quick';
    // One quick row: Filters, Open now and the business types. The grouped panel stays closed until asked for.
    assert.equal(await page.locator(`${q} [data-ff="panel"]`).count(),1);
    assert.equal(await page.locator('.fm-finder [data-ff="open"]').count(),1,'Open now appears once');
    assert.equal(await page.locator('.fm-finder .ff-panel').count(),0);
    assert.equal(await page.locator('.fm-finder [data-ff="sort"], .fm-finder [data-ff^="sort:"]').count(),0,'sort is not mixed in with the filters');
    // Open the panel: When, Business, Place, Order.
    await page.click(`${q} [data-ff="panel"]`);
    assert.deepEqual(await page.locator('.fm-finder .ff-g h4').allTextContents(),['When','Business','Place','Order']);
    const count=async()=>Number(((await page.locator(`${q} [data-ff="panel"]`).textContent()).match(/\d+/)||[0])[0]);
    const before=await count();
    await page.click('.fm-finder .ff-panel [data-ff="newer"]');
    // An applied filter shows once in the quick row, counts on the Filters button, and one tap removes it.
    assert.equal(await page.locator(`${q} .ff-ap[data-ff="newer"]`).count(),1);
    assert.equal(await count(),before+1);
    await page.selectOption('.fm-finder [data-fs="at"]','14:00');
    assert.equal(await page.locator('.fm-finder [data-ff="open"]').count(),0,'with a time picked, Open now steps aside');
    assert.equal(await page.locator(`${q} .ff-ap[data-ff="when"]`).count(),1);
    await page.click('.fm-finder [data-ff="reset"]');
    assert.equal(await page.locator(`${q} .ff-ap`).count(),0,'Clear filters clears them all');
    assert.equal(await page.evaluate(()=>UI.biz.f.at||''),'');
    await page.click('.fm-finder .ff-done');
    assert.equal(await page.locator('.fm-finder .ff-panel').count(),0,'Show closes the panel');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
