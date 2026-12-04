const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {app}=require('./harness.cjs');

test('substring index covers named field records and excludes pending recap and private session references',()=>{
  const a=app();
  a.run(`startReal();S.accounts.s={id:"s",name:"Synthetic Studio",acct:"discarded-synthetic-key",phone:"unverifiedphone",addr:"10 Example Avenue Suite 2",altNames:["Former Studio"]};
    const n=note("s");
    n.centerHistory=[{name:"Blue Plaza",location:"Sampleville"}];
    n.participation=[{kind:"upgrade",detail:"Changed cycling"}];
    n.prepDecisions=[{reason:"Suite unresolved"}];
    n.commitmentHistory=[{action:"completed",plan:{reason:"Inspect wall unit"}}];
    n.wiseGuy={sessions:[{state:"review",sessionRef:"secret_pending",recap:{authority:"draftonly"}},
      {state:"accepted",sessionRef:"secret_ref",recap:{nextStep:"callback"}}]};
    const match=q=>indexedFieldMatches(norm(q)).get("s");`);
  for(const [q,label] of [['Plaz','Shopping center'],['Former Studio','Listed name'],['angeD cyc','Participation'],
    ['wall unit','Follow-up history'],['suite unresolved','Route decision'],['callback','Accepted recap'],
    ['ave unit 2','Business'],['io','Business']]) assert.equal(a.run('match('+JSON.stringify(q)+')'),label);
  for(const q of ['draftonly','secret_ref','secret_pending','discarded-synthetic-key','unverifiedphone']) assert.equal(a.run('match('+JSON.stringify(q)+')'),undefined);
  a.run('S.accounts={};');
  assert.equal(a.run('match("callback")'),undefined);
});

test('mobile search pages matches, opens visit notes and reflects a saved edit',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844}});
    await p.route('**/*',r=>r.request().url()==='https://fieldmind.test/'?r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')}):r.abort());
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{
      startReal();
      for(let i=0;i<45;i++){
        const id='s'+i;S.accounts[id]={id,name:'Synthetic Studio '+i,list:'rep',addr:i+' Example Lane'};
      }
      note('s0').visits=[{id:'v',at:new Date().toISOString(),result:'other',notes:'Supply closet'}];
      setTab('search');
    });
    await p.locator('#q').fill('studio');
    assert.equal(await p.locator('#view [data-open]').count(),40);
    await p.locator('[data-act="morematches"]').click();
    assert.equal(await p.locator('#view [data-open]').count(),45);
    await p.locator('#q').fill('ply clos');
    await p.getByText('Matched in Visit',{exact:true}).click();
    assert.equal(await p.evaluate(()=>UI.briefTab),'notes');
    await p.locator('#sheetBack').click();
    await p.evaluate(async()=>{note('s0').visits[0].notes='Supply room';await Store.saveNote('s0');});
    await p.locator('#q').fill('closet');
    assert.equal(await p.locator('#view [data-open]').count(),0);
    await p.locator('#q').fill('supply room');
    assert.equal(await p.locator('#view [data-open]').getAttribute('data-open'),'s0');
    await p.reload();await p.waitForFunction(()=>S.accounts.s0);
    await p.locator('#q').fill('supply room');
    assert.equal(await p.locator('#view [data-open]').count(),1);
  }finally{await browser.close();}
});
