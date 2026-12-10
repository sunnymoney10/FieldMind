// The clock in the dock: switch Field to Driving from the map without visiting Today. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('the dock chip shows the running activity and switches it in two taps from any tab',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal(); S.meta.gpsMiles=false; S.meta.workdays={}; const d=todayStr(); S.meta.workdays[d]={entries:[{id:'w1',kind:'field',start:new Date(Date.now()-40*60000).toISOString(),end:null,miles:null,note:''}]}; setTab('route'); render(); });
    const chip=p.locator('#dkClock');
    assert.match(await chip.textContent(),/Field/);
    assert.match(await chip.getAttribute('aria-label'),/In the field since/);
    await chip.click();
    assert.equal(await p.locator('#clockPop').isVisible(),true);
    await p.locator('#clockPop .wd-btn[data-kind="drive"]').click();
    assert.equal(await p.evaluate(()=>runningEntry().kind),'drive');
    assert.equal(await p.locator('#clockPop').isVisible(),false,'closes after the switch');
    assert.equal(await p.evaluate(()=>UI.tab),'route','still on the map');
    assert.match(await chip.textContent(),/Drive/);
    // a tap outside closes it without changing anything
    await chip.click(); await p.mouse.click(195,300);
    assert.equal(await p.locator('#clockPop').isVisible(),false);
    assert.equal(await p.evaluate(()=>runningEntry().kind),'drive');
    // from You too
    await p.evaluate(()=>setTab('more'));
    await chip.click(); await p.locator('#clockPop .wd-btn[data-kind="break"]').click();
    assert.equal(await p.evaluate(()=>runningEntry().kind),'break');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
