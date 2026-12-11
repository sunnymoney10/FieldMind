// Something happened? on Today: log a blown tire, the clock runs as Stopped, back to Field, and it's on the timeline and under You. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('log a blown tire from Today and get back to work',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal(); S.meta.gpsMiles=false; S.meta.workdays={}; const d=todayStr(), st=new Date(Date.now()-40*60000).toISOString(); S.meta.workdays[d]={entries:[{id:'w1',kind:'field',start:st,end:null,miles:null,note:''}]}; setTab('today'); render(); });
    await p.click('#dkClock'); // running: it sits in the dock clock with End day
    await p.getByRole('button',{name:'Something happened?'}).click();
    await p.locator('#inc_note').fill('Blew a tire on Rea Rd');
    assert.equal(await p.locator('[name="kind"][value="car"]').isChecked(),true,'the note picks Car trouble');
    await p.locator('label.opt',{hasText:'Had to stop'}).click();
    await p.getByRole('button',{name:'Log it'}).click();
    await p.waitForSelector('.wd-hint');
    assert.equal(await p.evaluate(()=>runningEntry().kind),'down');
    await p.locator('.wd-days').click(); // the day's timeline is one tap in
    assert.match(await p.locator('#sheetBody .wd-inc').first().textContent(),/Car trouble · Blew a tire/);
    await p.click('#sheetBack');
    await p.locator('.wd .wd-btn[data-kind="field"]').click();
    assert.equal(await p.evaluate(()=>runningEntry().kind),'field');
    await p.evaluate(()=>setTab('more'));
    await p.getByRole('button',{name:/Incidents/}).click();
    assert.match(await p.locator('#sheetBody').textContent(),/Car trouble/);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
