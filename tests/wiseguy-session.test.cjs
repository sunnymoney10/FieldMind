const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {app}=require('./harness.cjs');

test('recap requires matching references, supported fields and explicit evidence basis',()=>{
  const a=app();a.run(`const packet={recordRef:"record",sessionRef:"session"};
    const input={schema:WISE_SCHEMA,...packet,recap:{authority:"unknown",authorityBasis:"unknown",thermostats:0,equipmentBasis:"observed",nextStep:"callback"}};`);
  assert.equal(a.run('wiseRecap(input,packet).thermostats'),0);
  for(const patch of ['{sessionRef:"other"}','{recordRef:"other"}','{schema:"v2"}','{extra:1}',
    '{recap:{...input.recap,notes:"unapproved"}}','{recap:{...input.recap,authority:["owner"]}}',
    '{recap:{...input.recap,authority:"owner"}}','{recap:{...input.recap,equipmentBasis:"unknown"}}',
    '{recap:{...input.recap,thermostats:-1}}']){
    assert.equal(a.run('wiseRecap({...input,...'+patch+'},packet)'),null);
  }
});

test('permissioned synthetic handoff resumes one session and attaches one reviewed recap',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{const url=r.request().url();return url==='https://fieldmind.test/'?r.fulfill({
      contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')
    }):r.abort();});
    await page.goto('https://fieldmind.test/');await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{
      startReal();S.accounts.shop={id:'shop',name:'Synthetic Workshop',addr:'12 Example Lane',list:'rep'};
      note('shop').dm={name:'Synthetic Contact'};Store.saveLocal();openAccount('shop');
    });
    const button=name=>page.getByRole('button',{name,exact:true});
    assert.equal(await button('Start WiseGuy session').count(),0);
    function install(){
      window.actor='synthetic_rep';window.mode='interrupt';window.packets=[];
      window.fieldMindWiseGuy={schema:WISE_SCHEMA,
        authorize:async()=>actor?{scope:WISE_SCOPE,workspaceRef:'synthetic_workspace',actorRef:actor}:null,
        exchange:async p=>{
          packets.push(p);
          if(mode==='interrupt') throw Error('Synthetic interruption');
          return {schema:WISE_SCHEMA,recordRef:p.recordRef,sessionRef:mode==='wrong'?'mismatch':p.sessionRef,
            recap:{authority:'manager',authorityBasis:'reported',thermostats:0,equipmentBasis:'observed',nextStep:'callback'}};
        }};
      openAccount('shop');
    }
    await page.evaluate(install);
    await page.evaluate(()=>{actor=null;});await button('Start WiseGuy session').click();
    assert.equal(await page.evaluate(()=>note('shop').wiseGuy),undefined);
    await page.evaluate(()=>{actor='synthetic_rep';Store.originalSave=Store.saveNote;Store.saveNote=async()=>false;});
    await button('Start WiseGuy session').click();assert.equal(await page.evaluate(()=>packets.length),0);
    await page.evaluate(()=>{Store.saveNote=Store.originalSave;});await button('Start WiseGuy session').click();
    await button('Resume WiseGuy session').waitFor();
    const first=await page.evaluate(()=>packets[0]);
    assert.deepEqual(Object.keys(first).sort(),['recordRef','schema','scope','sessionRef']);
    assert.ok(!JSON.stringify(first).includes('shop'));
    await page.reload();await page.waitForFunction(()=>S.accounts.shop);await page.evaluate(install);
    await page.evaluate(()=>{actor='other_rep';});await button('Resume WiseGuy session').click();
    assert.equal(await page.evaluate(()=>packets.length),0);
    await page.evaluate(()=>{actor='synthetic_rep';mode='wrong';});await button('Resume WiseGuy session').click();
    assert.equal(await page.evaluate(()=>note('shop').wiseGuy.sessions[0].state),'open');
    await page.evaluate(()=>{mode='ok';});await button('Resume WiseGuy session').click();
    await button('Save recap').waitFor();
    assert.deepEqual(await page.evaluate(()=>packets.at(-1)),first);
    await page.reload();await page.waitForFunction(()=>S.accounts.shop);await page.evaluate(install);
    await button('Review returned recap').click();
    await page.evaluate(()=>{Store.originalSave=Store.saveNote;Store.saveNote=async()=>false;});
    await button('Save recap').click();
    assert.equal(await page.evaluate(()=>note('shop').wiseGuy.sessions[0].state),'review');
    await page.evaluate(()=>{Store.saveNote=Store.originalSave;});await button('Save recap').click();
    await button('Start WiseGuy session').waitFor();
    const snapshot=await page.evaluate(()=>({sessions:note('shop').wiseGuy.sessions,visits:allVisits(),ret:note('shop').ret}));
    assert.equal(snapshot.sessions.length,1);
    assert.equal(snapshot.sessions[0].state,'accepted');
    assert.equal(snapshot.sessions[0].recap.thermostats,0);
    assert.deepEqual(snapshot.visits,[]);assert.equal(snapshot.ret,null);
    await page.getByText(/Conversation recap ·/).click();
    await button('Plan this follow-up').click();
    assert.equal(await page.locator('#cmethod').inputValue(),'call');
    assert.equal(await page.locator('#ckind').inputValue(),'vague');
    await button('Save follow-up').click();
    await page.waitForFunction(()=>!!note('shop').ret);
    assert.equal(await page.evaluate(()=>note('shop').ret.wiseSessionRef),first.sessionRef);
    assert.equal(await button('Plan this follow-up').count(),0);
    await page.evaluate(()=>{S.accounts.shop.suppressed=true;openAccount('shop');});
    assert.equal(await button('Start WiseGuy session').count(),0);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('merged stops retain scoped sessions and review only the selected, authorized recap',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',route=>route.request().url()==='https://fieldmind.test/'
      ?route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')})
      :route.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{
      startReal();
      const a={name:'Synthetic Gallery',addr:'7 Example Way',list:'rep'};
      const base={recordRef:'record',sessionRef:'shared',workspaceRef:'region',actorRef:'repA',startedAt:'2030-01-01T09:00:00Z'};
      const recap={authority:'unknown',authorityBasis:'unknown',thermostats:null,equipmentBasis:'unknown',nextStep:'callback'};
      const first={...base,state:'review',recap};
      const second={...first,recordRef:'another',actorRef:'repB',startedAt:'2030-01-02T09:00:00Z'};
      for(const [id,sessions] of [['a-FAKE111',[{...base,state:'open'},second]],['a-FAKE222',[first]]]){
        S.accounts[id]={...a,id}; Object.assign(note(id),{wiseGuy:{recordRef:sessions[0].recordRef,sessions}});
      }
      Store.saveLocal();
    });
    await page.reload();
    await page.waitForFunction(()=>Store.mode==='local' && Object.keys(S.accounts).length===1);
    await page.evaluate(()=>{
      window.grants=[]; window.actor='repB';
      window.fieldMindWiseGuy={schema:WISE_SCHEMA,authorize:async p=>{
        grants.push(p.recordRef); return {scope:WISE_SCOPE,workspaceRef:'region',actorRef:actor};
      },exchange:async()=>{throw Error('review should not exchange');}};
      openAccount(Object.keys(S.accounts)[0]);
    });
    const review=page.locator('[data-act="wisereview"]');
    assert.equal(await review.count(),2);
    await review.first().click();
    assert.equal(await page.locator('[data-act="wiseaccept"]').count(),0);
    await page.evaluate(()=>{window.actor='repA';});
    await review.first().click(); await page.locator('[data-act="wiseaccept"]').click();
    assert.deepEqual(await page.evaluate(()=>Object.values(S.notes)[0].wiseGuy.sessions.map(s=>[s.actorRef,s.state])),
      [['repA','accepted'],['repB','review']]);
    assert.equal(await review.count(),1);
    assert.equal(await page.locator('[data-act="wiseplan"]').count(),0);
    assert.deepEqual(await page.evaluate(()=>window.grants),['record','record','record']);
  }finally{await browser.close();}
});
