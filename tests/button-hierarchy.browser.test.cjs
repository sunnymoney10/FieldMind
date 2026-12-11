// Touch system: one obvious next action, a back button that names where it goes, a surface on everything tappable,
// and a phone-number box you can read. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
const html=fs.readFileSync(R+'index.html','utf8');

test('no sheet footer or card row offers two primary actions at once',()=>{
  const bad=html.split('\n').map((l,i)=>[i+1,l]).filter(([,l])=>(l.match(/openSheet\(/)||/class="row"/.test(l)) && (l.match(/btn primary/g)||[]).length>1 && !/next-up/.test(l));
  assert.deepEqual(bad.map(([n])=>n),[],'one primary per sheet foot or row');
});

test('phone box is full width, back says where it goes, links look like links',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:html});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await p.goto('https://fieldmind.test/');
    await p.waitForFunction(()=>typeof Store!=='undefined' && Store.mode==='local');
    await p.evaluate(()=>{ startReal(); S.meta.coachSeen=1; S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Raleigh',list:'approved',pin:{lat:35.78,lon:-78.64}};
      const n=note('a'); n.ret={date:todayStr(),kind:'callback',time:'10:00'}; S.meta.showBizPins=false;
      const t=new Date(); t.setHours(0,1,0,0); workdayFor(todayStr()).entries=[{id:'e1',kind:'field',start:t.toISOString(),end:null,miles:null}]; render(); });
    await p.waitForFunction(()=>_fmMap && _pinLayers.a);

    // The number box: the width of the card, not the 64px thermostat-count box it used to borrow.
    await p.evaluate(()=>openKnockCard('a','phone'));
    const w=await p.evaluate(()=>{ const i=document.querySelector('[data-kc-phone]'), c=document.querySelector('.kc'); return {i:i.getBoundingClientRect(), c:c.getBoundingClientRect(), type:i.type}; });
    assert.equal(w.type,'tel');
    assert.ok(w.i.width>w.c.width*0.8, `phone box ${w.i.width}px in a ${w.c.width}px card`);
    assert.ok(w.i.height>=52);
    // Enter saves it.
    await p.fill('[data-kc-phone]','919 555 0100'); await p.press('[data-kc-phone]','Enter');
    await p.waitForFunction(()=>S.accounts.a.myPhone==='919 555 0100');
    await p.evaluate(()=>closeKnockCard());

    // Settings is a root: its button closes (X). A how-to opened from it goes back, and says to where.
    await p.evaluate(()=>openSettings());
    assert.equal(await p.getAttribute('#sheetBack','aria-label'),'Close');
    await p.locator('[data-act="sethow"]').first().click();
    assert.equal(await p.getAttribute('#sheetBack','aria-label'),'Back to Settings');
    assert.equal((await p.locator('#sheetBack .sb-to').textContent()),'Settings','the back button shows where it goes');
    await p.click('#sheetBack'); assert.equal(await p.locator('#sheetTitle').textContent(),'Settings');
    await p.click('#sheetBack'); await p.waitForFunction(()=>!UI.sheet);

    // The follow-up card on a record: Done is the one primary.
    await p.evaluate(()=>openAccount('a'));
    assert.equal(await p.locator('.fof .btn.primary').count(),1);
    assert.equal((await p.locator('.fof .btn.primary').textContent()).trim(),'Done');
    await p.click('#sheetBack'); await p.waitForFunction(()=>!UI.sheet);

    // Today, day running: the card is compact (no Add time; the entries sit one tap in, and the row shows it opens).
    // Something happened? lives in the dock clock: a quiet pill with a surface, ink not grey or pink, no underline.
    await p.evaluate(()=>setTab('today'));
    assert.equal(await p.locator('.wd .wd-link').count(),0,'no Add time on the running card');
    assert.match(await p.evaluate(()=>getComputedStyle(document.querySelector('.wd-days .wd-more'),'::after').content),/›/);
    await p.click('#dkClock');
    const c=await p.evaluate(()=>{ const ink=getComputedStyle(document.querySelector('.wd h2')).color;
      const look=el=>{ const cs=getComputedStyle(el); return {color:cs.color, bg:cs.backgroundColor, line:cs.textDecorationLine, h:el.getBoundingClientRect().height}; };
      return {ink, off:look(document.querySelector('#clockPop .wd-off'))}; });
    for(const k of ['off']){ assert.equal(c[k].color,c.ink,k); assert.notEqual(c[k].bg,'rgba(0, 0, 0, 0)',k+' has a surface'); assert.doesNotMatch(c[k].line,/underline/); assert.ok(c[k].h>=36,k); }
    await p.click('#dkClock');
    // Status is a dot and a word: no surface.
    await p.evaluate(()=>{ document.body.insertAdjacentHTML('beforeend','<span class="chip dim" id="st">Not checked</span>'); });
    assert.equal(await p.evaluate(()=>getComputedStyle(document.getElementById('st')).backgroundColor),'rgba(0, 0, 0, 0)');
    assert.equal(await p.evaluate(()=>getComputedStyle(document.getElementById('st'),'::before').borderRadius),'50%');

    // A text field with no type attribute gets the app's field, not a bare browser box.
    await p.evaluate(()=>openEntryForm(todayStr(),null));
    assert.ok((await p.locator('#wd_note').boundingBox()).height>=44);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
