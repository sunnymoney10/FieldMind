// A phone that kept an old copy open moves to the new release when the rep comes back to the app.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

test('coming back to the app loads a newer release; the same release stays put',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    let html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
    await page.route('**/*',r=>{ const u=new URL(r.request().url()); return u.origin==='https://fieldmind.test' && u.pathname==='/' ? r.fulfill({contentType:'text/html',body:html}) : r.abort(); });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{ window.__stillHere=true; });
    await page.evaluate(()=>checkForUpdate());
    assert.equal(await page.evaluate(()=>window.__stillHere),true,'same release: no reload');
    html=html.replace('/* ============ Boot ============ */','/* ============ Boot ============ */\nwindow.__newRelease=true;');
    await Promise.all([page.waitForNavigation(), page.evaluate(()=>checkForUpdate())]);
    await page.waitForFunction(()=>window.__newRelease===true);
  }finally{ await browser.close(); }
});

test('an unchanged release costs one tiny HEAD request, not the whole page',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    let html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'), etag='"v1"'; const seen=[];
    await page.route('**/*',r=>{ const u=new URL(r.request().url());
      if(u.origin!=='https://fieldmind.test' || u.pathname!=='/') return r.abort();
      seen.push(r.request().method()+(u.search?' full':''));
      return r.fulfill({contentType:'text/html',headers:{etag},body:html}); });
    await page.goto('https://fieldmind.test/'); await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{ window.__stillHere=true; });
    await page.evaluate(()=>checkForUpdate());                 // first check: learns the tag (one full fetch to confirm)
    seen.length=0;
    for(let i=0;i<3;i++) await page.evaluate(()=>checkForUpdate());
    assert.deepEqual(seen,['HEAD','HEAD','HEAD'],'same tag: no page download');
    assert.equal(await page.evaluate(()=>window.__stillHere),true);
    html=html.replace('/* ============ Boot ============ */','/* ============ Boot ============ */\nwindow.__newRelease=true;'); etag='"v2"';
    await Promise.all([page.waitForNavigation(), page.evaluate(()=>checkForUpdate())]);
    await page.waitForFunction(()=>window.__newRelease===true);
  }finally{ await browser.close(); }
});
