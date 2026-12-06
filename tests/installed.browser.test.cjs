// Marking an enrollment installed turns the pin into an Installed pin and puts what's on site on the card. Synthetic only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

test('installed: pin changes and the card shows the equipment',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}}), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
      if(v){ const f=path.join(__dirname,'..',v[1]); if(fs.existsSync(f)) return r.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'application/octet-stream',body:fs.readFileSync(f)}); }
      return r.abort();
    });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(async()=>{ startReal();
      S.accounts.s1={id:'s1',name:'Synthetic Bakery',addr:'1 Example St',city:'Sampleville',list:'rep',pin:{lat:35.78,lon:-78.64}};
      const n=note('s1'); n.visits=[{id:'v1',at:new Date().toISOString(),result:'optin',level:'75',devices:3}];
      n.enroll={stage:'install_scheduled',install:'2030-01-01',devices:3,level:'75',history:[{stage:'agreed',at:new Date().toISOString()}]};
      await Store.saveNote('s1'); render(); });
    assert.equal(await page.evaluate(()=>pinStyle('s1').fill),'#DCEF55'); // enrolled, not installed yet
    await page.evaluate(()=>advanceEnrollment('s1'));
    await page.locator('#eqform').waitFor();
    assert.equal(await page.inputValue('#eq_thermostats'),'3');
    await page.fill('#eq_units','3'); await page.fill('#eq_tons','12.5');
    await page.locator('#eqform label',{hasText:'Rooftop packaged units'}).click();
    await page.locator('#eqform label',{hasText:'Gas'}).click();
    await page.fill('#eq_year','2012'); await page.fill('#eq_brand','Carrier');
    await page.locator('[data-act="saveequip"]').click();
    await page.waitForFunction(()=>S.notes.s1.equip?.units===3);
    const st=await page.evaluate(()=>({installed:isInstalled('s1'), fill:pinStyle('s1').fill, line:equipLine(S.notes.s1.equip,3), stage:S.notes.s1.enroll.stage}));
    assert.equal(st.stage,'installed'); assert.ok(st.installed); assert.equal(st.fill,'#1C2022');
    assert.equal(st.line,'3 thermostats · 3 AC units · Rooftop packaged units · gas heat · 12.5 tons total · about 2012 · Carrier');
    // The knock card says Installed and shows what's on site.
    await page.evaluate(()=>{ UI.sheet=null; document.getElementById('sheet').hidden=true; render(); });
    await page.waitForFunction(()=>_fmMap?.getContainer()===document.getElementById('fm-map'));
    await page.evaluate(()=>openKnockCard('s1'));
    const card=page.locator('.kc');
    await card.locator('.kc-pill',{hasText:'Installed'}).waitFor();
    await card.locator('.equip',{hasText:'Rooftop packaged units'}).waitFor();
    // Saved equipment survives a reload.
    await page.reload(); await page.waitForFunction(()=>Store.mode==='local');
    assert.equal(await page.evaluate(()=>S.notes.s1?.equip?.brand),'Carrier');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
