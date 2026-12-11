// Workday once running: a compact card on Today; the day's entries and the days before it live in the Days sheet. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('compact workday card, and a rail of past days with each day\'s entries',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal(); S.meta.gpsMiles=false; S.meta.workdays={};
      const d=todayStr(), e=(day,k,a,z)=>({id:day+k+a,kind:k,start:new Date(day+'T'+a+':00').toISOString(),end:new Date(day+'T'+z+':00').toISOString()});
      const d3=addDays(d,-3), d9=addDays(d,-9);
      S.meta.workdays[d3]={entries:[e(d3,'drive','08:00','09:00'),e(d3,'field','09:00','13:00')]};
      S.meta.workdays[d9]={entries:[e(d9,'field','09:00','11:00')]};
      S.meta.workdays[addDays(d,-5)]={entries:[]}; // a day with nothing on it is not a card
      S.meta.workdays[d]={entries:[{id:'w1',kind:'field',start:new Date(Date.now()-40*60000).toISOString(),end:null}]};
      setTab('today'); render(); });
    // Running: the dock clock carries what you're doing and End day, so the card doesn't repeat them.
    assert.equal(await p.locator('.wd .wd-now').count(),0);
    assert.equal(await p.locator('.wd .wd-end').count(),0);
    await p.locator('.wd-days').click();
    await p.waitForSelector('.dy-rail');
    assert.equal(await p.locator('.dy-card').count(),3,'two past days with time, and today');
    assert.equal(await p.locator('.dy-card.on .dy-d').textContent().then(t=>t.startsWith('Today')),true,'opens on today');
    // Tap a past day: its entries show below.
    const d3=await p.evaluate(()=>addDays(todayStr(),-3));
    await p.click(`.dy-card[data-day="${d3}"]`);
    await p.waitForFunction(d=>document.querySelector('.dy-card.on')?.dataset.day===d, d3);
    assert.equal(await p.locator('#sheetBody .dy-detail .wd-row').count(),2);
    assert.match(await p.locator('.dy-card.on .dy-w').textContent(),/5h/);
    // Add time goes to the day you're looking at.
    await p.click('[data-act="dy-add"]');
    await p.waitForFunction(()=>UI.sheet && UI.sheet.title!=='Days');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
