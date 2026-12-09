// The owner's other location, added from the record after the visit: one talk, two enrollments. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
for(const [w,dark] of [[390,false],[390,true],[820,false],[820,true]]) test(`other location from the record (${w} px, ${dark?'dark':'light'})`,async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const ctx=await b.newContext({viewport:{width:w,height:844},colorScheme:dark?'dark':'light',deviceScaleFactor:process.env.SHOT?2:1}); const p=await ctx.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url()); if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')}); return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal(); geocodeQuery=async()=>[];
      S.accounts.y={id:'y',name:'Synthetic Smoke Shop',addr:'9 Fiction Ln',city:'Kinston'};
      S.notes.y={visits:[{id:'v1',at:new Date().toISOString(),result:'optin',plan:'thermo',level:'50',devices:1}],enroll:{stage:'agreed',devices:1,level:'50'}};
      render(); openAccount('y'); });
    await p.locator('#sheet [data-act="otherloc"]').click();
    await p.locator('#olAddr').fill('4 Sample Rd, Othertown');
    await p.locator('#olUnits').fill('1');
    if(process.env.SHOT) await p.screenshot({path:`${process.env.SHOT}/other-sheet-${w}${dark?'-dark':''}.png`});
    await p.locator('[data-act="otherlocsave"]').click();
    await p.locator('#sheet .other-locs button[data-open]').waitFor();
    assert.match(await p.locator('#sheet .other-locs').textContent(),/Same owner, also enrolled: 4 Sample Rd/);
    if(process.env.SHOT){ await p.locator('#sheet .other-locs').scrollIntoViewIfNeeded(); await p.screenshot({path:`${process.env.SHOT}/other-record-${w}${dark?'-dark':''}.png`}); }
    const st=await p.evaluate(()=>periodStats(todayStr(),todayStr()));
    assert.equal(st.visits,1); assert.equal(st.talked,1); assert.equal(st.enrolled,2);
    await p.evaluate(()=>{ dismissSheet(); setTab('more'); });
    await p.locator('.card.fn').waitFor();
    assert.match(await p.locator('.card.fn').textContent(),/200% of talks\+1 other location/);
    if(process.env.SHOT) await p.screenshot({path:`${process.env.SHOT}/other-you-${w}${dark?'-dark':''}.png`});
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
