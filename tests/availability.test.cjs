const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {app}=require('./harness.cjs');

test('hours filters use one source, inclusive open, exclusive close and explicit unknowns',()=>{
  const a=app();
  a.run(`S.accounts.s={id:"s"};const n=note("s");
    n.postedHours={status:"found",link:"https://example.invalid/hours",open_by_day:{mon:"09:00"},close_by_day:{mon:"17:00"}};
    const at=t=>scheduledAvailability("s","mon",t);`);
  assert.deepEqual(Array.from(a.run('["08:59","09:00","15:59","16:00","16:59","17:00"].map(at)')),['closed','open','open','soon','soon','closed']);
  assert.equal(a.run('n.siteSchedule={days:{mon:{close:"15:00"}}};at("14:45")'),'unknown');
  assert.equal(a.run('n.siteSchedule.days.mon={open:"11:00"};at("11:30")'),'unknown');
  assert.equal(a.run('n.siteSchedule.days.mon={close:null};at("11:30")'),'closed');
  assert.equal(a.run('n.siteSchedule.days.mon={open:"20:00",close:"02:00"};at("23:00")'),'unknown');
  assert.equal(a.run('delete n.siteSchedule; n.postedHours.status="conflict";at("11:30")'),'unknown');
  assert.equal(a.run('n.postedHours.status="found";n.postedHours.link="";at("11:30")'),'unknown');
});

test('rep-confirmed hours drive route filters through save, reload and time refresh',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},timezoneId:'America/New_York'});
    await p.clock.setFixedTime(new Date('2030-01-07T16:00:00-05:00'));
    await p.route('**/*',r=>r.request().url()==='https://fieldmind.test/'?r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')}):r.abort());
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{
      startReal();
      for(const id of ['studio','unknown','closed']) S.accounts[id]={id,name:'Synthetic '+id,list:'rep'};
      note('closed').siteSchedule={days:{mon:{close:null}}};openAccount('studio');
    });
    await p.getByText('Add hours',{exact:true}).click();
    await p.locator('[data-act="hoursquick"][data-v="09:00-17:00"]').click(); // one tap saves weekday hours
    await p.waitForFunction(()=>note('studio').siteSchedule?.days?.mon?.open==='09:00');
    await p.reload();await p.waitForFunction(()=>S.accounts.studio);
    if(await p.locator('#sheet').isVisible()) await p.locator('#sheetBack').click();
    await p.locator('nav [data-tab="stops"]').click(); await p.locator('[data-act="stopsmore"]').click(); await p.locator('[data-mode="list"]').click(); // Plan a day lives under Stops → More
    await p.locator('[data-af="soon"]').click();
    assert.equal(await p.locator('#view [data-open]').count(),1);
    assert.equal(await p.locator('#view [data-open]').getAttribute('data-open'),'studio');
    await p.clock.setFixedTime(new Date('2030-01-07T17:00:00-05:00'));
    await p.locator('[data-af="soon"]').click(); // tapping the active hours chip re-checks against the clock
    assert.equal(await p.locator('#view [data-open]').count(),0);
    await p.locator('[data-af="unknown"]').click();
    assert.equal(await p.locator('#view [data-open]').getAttribute('data-open'),'unknown');
    await p.locator('#routeDate').fill('2030-01-08');
    assert.equal(await p.locator('[data-af]').count(),0,'hours chips only apply to today');
    assert.equal(await p.locator('#view [data-open]').count(),3);
  }finally{await browser.close();}
});

test('empty Stops list offers recovery for the filter that excluded the stops',()=>{
  const a=app();
  a.run('S.accounts.s={id:"s",name:"Synthetic stop"}; UI.areaCode="252"; UI.availabilityFilter="open"');
  assert.match(a.run('viewStops()'),/class="empty"[^>]*>[^<]*252[^<]*<button[^>]*data-act="acclear"/);
  a.run('UI.areaCode=null; note("s").siteSchedule={days:Object.fromEntries(WEEKDAYS.map(day=>[day,{close:null}]))};');
  assert.match(a.run('viewStops()'),/class="empty"[^>]*>[^<]*Open now[^<]*<button[^>]*data-af="all"/);
});
