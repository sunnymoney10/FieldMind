// The map filters stops by what happened at the last knock, and with Last knock → Today shows the day's knocks of one kind. Synthetic only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';

test('map Outcome filter: the day\'s knocks by outcome, with counts, and one tap clears every filter',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await b.newPage({viewport:{width:390,height:844}});
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date(2030,0,8,15,0)});
    await page.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await page.goto('https://fieldmind.test/');await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{ startReal();
      const today=new Date(2030,0,8,11,0).toISOString(), lastWeek=new Date(2030,0,1,11,0).toISOString();
      const mk=(id,result,sub,at)=>{ S.accounts[id]={id,name:'Synthetic '+id,addr:'1 Fictional St',list:'approved'}; const n=note(id); n.geo={lat:35+Object.keys(S.accounts).length*0.0004,lng:-78.33}; if(result) n.visits=[{id:'v'+id,at,result,sub,gates:[]}]; };
      mk('a','dm_absent','nobody',today); mk('b','dm_absent','employee',today); mk('c','dm_absent','nobody',lastWeek);
      mk('d','location_issue','vacant',today); mk('e','unqualified','vacant',lastWeek); mk('f','not_interested','no_reason',today);
      mk('g','optin','',today); mk('h','',null,null);
      render(); });
    await page.waitForFunction(()=>_fmMap?.getContainer()===document.getElementById('fm-map'));
    await page.evaluate(()=>{ _fmMap.setView([35.002,-78.33],16,{animate:false}); mapRefresh(); });
    const visible=()=>page.evaluate(()=>_fmIds.filter(id=>pinVisible(id)).sort().join(''));
    assert.equal(await visible(),'abcdefgh');

    // Outcome → DM not in: the menu counts each outcome among the stops other filters leave.
    await page.evaluate(()=>document.querySelector('[data-of="menu"]').click());
    assert.match(await page.locator('[data-of="dm_absent"]').innerText(),/DM not in\s*3/);
    assert.match(await page.locator('[data-of="location_issue"]').innerText(),/Vacant \/ closed\s*2/,'an older "unqualified · vacant" counts as vacant');
    await page.evaluate(()=>document.querySelector('[data-of="dm_absent"]').click());
    assert.equal(await visible(),'abc');
    assert.match(await page.locator('[data-of="menu"]').innerText(),/DM not in/);

    // Last knock → Today: only today's DM-not-in knocks.
    await page.evaluate(()=>document.querySelector('[data-ka="menu"]').click());
    await page.evaluate(()=>document.querySelector('[data-ka="today"]').click());
    assert.equal(await visible(),'ab');
    await page.evaluate(()=>document.querySelector('[data-of="menu"]').click());
    assert.match(await page.locator('[data-of="dm_absent"]').innerText(),/DM not in\s*2/,'counts follow the Today filter');
    await page.evaluate(()=>document.querySelector('[data-of="not_eligible"]').click());
    assert.equal(await visible(),'');

    // Nothing matches: the card says so and Show all stops clears every filter, not just one.
    assert.match(await page.locator('.fm-card-t').innerText(),/No stops with not eligible as the last outcome today/);
    await page.evaluate(()=>document.querySelector('[data-e="all"]').click());
    await page.waitForTimeout(100);
    assert.deepEqual(await page.evaluate(()=>[UI.knockAge,UI.outcomeF,UI.mapStatusFilter]),['','','all']);
    assert.equal(await visible(),'abcdefgh');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
