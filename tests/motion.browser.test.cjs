// Swipe between Today's pages, and a thin bar while FieldMind fetches. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('a horizontal swipe flips Today to the next page; a fetch shows the bar',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}); const p=await ctx.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',async r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      if(u.href==='https://slow.example.test/x'){ await new Promise(z=>setTimeout(z,900)); return r.fulfill({body:'ok'}); }
      return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal(); S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh'}; render(); setTab('today'); });
    await p.locator('.today-seg').waitFor();
    await p.evaluate(()=>{ const el=document.querySelector('#view'), t=(x)=>[new Touch({identifier:1,target:el,clientX:x,clientY:400})];
      el.dispatchEvent(new TouchEvent('touchstart',{touches:t(320),changedTouches:t(320),bubbles:true}));
      el.dispatchEvent(new TouchEvent('touchend',{touches:[],changedTouches:t(120),bubbles:true})); });
    assert.equal(await p.evaluate(()=>UI.todayPage),'back');
    assert.equal(await p.locator('.today-seg [aria-pressed="true"]').textContent().then(t=>t.trim().startsWith('Come back')),true);
    const shown=p.waitForFunction(()=>document.getElementById('busy').classList.contains('on'));
    await p.evaluate(()=>{ fetch('https://slow.example.test/x'); });
    await shown;
    await p.waitForFunction(()=>!document.getElementById('busy').classList.contains('on'));
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
