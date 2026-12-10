// Personal money lives in its own folder: nothing on the You tab, amounts blurred until tapped, hidden again when the app goes to the background. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('Personal: no amounts on the You tab; blurred until Show amounts; re-hidden when hidden',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal(); S.meta.money={items:[{id:'p',kind:'pay',amount:777.77,date:todayStr()}]}; render(); setTab('more'); });
    assert.ok(!(await p.locator('#view').textContent()).includes('777'),'no amounts on the You tab');
    await p.getByRole('button',{name:/Pay & expenses/}).click();
    const blurred=()=>p.evaluate(()=>getComputedStyle(document.querySelector('.priv .mn-l b')).filter);
    assert.match(await blurred(),/blur/);
    await p.getByRole('button',{name:'Show amounts'}).click();
    assert.equal(await blurred(),'none');
    await p.evaluate(()=>{ Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true}); document.dispatchEvent(new Event('visibilitychange')); });
    assert.match(await blurred(),/blur/,'hidden again when the phone sleeps');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
