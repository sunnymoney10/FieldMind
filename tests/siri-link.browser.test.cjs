// "Hey Siri, FieldMind" opens ?say=…: the phrase runs once, on the stop you're standing at, and the link is cleared. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('a Shortcut link logs the stop you are at and clears itself',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const ctx=await b.newContext({viewport:{width:390,height:844},geolocation:{latitude:35.78,longitude:-78.64},permissions:['geolocation']});
    const p=await ctx.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.origin==='https://fieldmind.test'&&u.pathname==='/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    // a saved list on this phone, with one stop right where we stand
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(async()=>{ startReal(); S.accounts.s={id:'s',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved',pin:{lat:35.78,lon:-78.64}}; S.notes={}; await Store.saveAccounts(); await Store.saveMeta(); });
    await p.goto('https://fieldmind.test/?say='+encodeURIComponent("nobody's here"));
    await p.waitForFunction(()=>(S.notes.s?.visits||[]).length===1, null, {timeout:15000});
    assert.equal(await p.evaluate(()=>S.notes.s.visits[0].result),'dm_absent');
    assert.ok(!p.url().includes('say='),'the link is cleared so a reload does not log it twice');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
