const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {app,html}=require('./harness.cjs');
const suites=require('./fixtures/scenarios.json').suites;

test('exact suite spellings resolve and incomplete or conflicting identifiers stay unresolved',()=>{
  const a=app(); a.set('suites',suites);
  a.run('const accounts={first:suites[0],second:suites[1]}; const find=m=>matchAccount({name:suites[0].name,...m},accounts)');
  for(const suite of ['Suite 101','Unit 101','#101','Ste. 101']){
    a.set('address','100 Fictional Plaza '+suite);
    assert.equal(a.run('find({addr:address})'),'first');
  }
  for(const expr of [
    'find({})','find({addr:"100 Fictional Plaza"})','find({addr:"100 Fictional Plaza Ste 10"})',
    'find({ref:"obsolete",addr:suites[0].addr})','find({ref:refOf("first"),addr:suites[1].addr})',
    'find({addr:suites[0].addr,city:"Other City"})',
    'matchAccount({name:suites[0].name,addr:suites[0].addr},{x:suites[0],y:suites[0]})',
    'matchAccount({name:suites[0].name,addr:"100 Fictional Plaza"},{...accounts,b:{...suites[0],addr:"100 Fictional Plaza"}})'
  ]) assert.equal(a.run(expr),null,expr);
  assert.equal(a.run('matchAccount({ref:refOf("second")},accounts)'),'second');
});

test('file import and inbox preserve unresolved suite research; a failed save can be retried',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage();
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/'?
      r.fulfill({contentType:'text/html',body:html}):r.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(suites=>{
      startReal();
      S.accounts=Object.fromEntries(suites.map((a,i)=>['suite'+i,{...a,id:'suite'+i}]));
      const make=addr=>({schema:'fieldmind.research',version:2,premises:[{
        match:{name:suites[0].name,addr},researched_at:'2026-12-03',summary:'Synthetic brief',claims:[]
      }]});
      Inbox.items=[
        {id:'pending',research:make('100 Fictional Plaza')},
        {id:'ready',research:make('100 Fictional Plaza Suite 102')}
      ];
      const ref=refOf('suite1');
      Object.assign(Inbox.items[1],{id:'result_'+ref,ref});
      Inbox.items[1].research.premises[0].match.ref=ref;
      render();
    },suites);
    await page.locator('[data-tab="more"]').click();
    await page.getByRole('button',{name:'Import A list file',exact:true}).click();
    await page.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',
      buffer:Buffer.from(await page.evaluate(()=>JSON.stringify(Inbox.items[0].research)))});
    await page.getByText('1 could not be matched to one business.').waitFor();
    await page.locator('[data-act="closereport"]').click();
    await page.locator('[data-act="reviewinbox"]').click();
    await page.getByText('Pending review').waitFor();
    await page.evaluate(()=>{
      window.cleared=[];
      Inbox.clear=async done=>{window.cleared=done.map(x=>x.ref);Inbox.items=Inbox.items.filter(x=>!done.includes(x));};
      window.save=Store.saveNote;
      Store.saveNote=async()=>false;
    });
    await page.locator('[data-act="acceptinbox"]').click();
    assert.deepEqual(await page.evaluate(()=>[Object.keys(S.notes),window.cleared]),[[],[]]);
    await page.evaluate(()=>{Store.saveNote=window.save;});
    await page.locator('[data-act="acceptinbox"]').click();
    await page.getByText('Premises matched').waitFor();
    assert.deepEqual(await page.evaluate(()=>[Object.keys(S.notes),window.cleared.includes(refOf('suite1')),Inbox.items.map(x=>x.id)]),
      [['suite1'],true,['pending']]);
    await page.reload();
    await page.waitForFunction(()=>!S.demo && S.notes.suite1?.brief);
    assert.equal(await page.evaluate(()=>!!S.notes.suite0?.brief),false);
  }finally{await browser.close();}
});

test('inbox document, requested business and brief must agree; replay preserves history',()=>{
  const a=app();
  a.run(`
    S.accounts={a:{id:'a'},b:{id:'b'}};
    const ref=refOf('a'), p={match:{ref},researched_at:'2026-12-03',claims:[]};
    const item={id:'result_'+ref,ref,research:{schema:'fieldmind.research',version:2,premises:[p]}};
  `);
  assert.equal(a.run('inboxReady(item)'),true);
  assert.equal(a.run("inboxReady({...item,id:'result_'+refOf('b')})"),false);
  assert.equal(a.run("p.match.ref=refOf('b');inboxReady(item)"),false);
  a.run("p.match.ref=ref;applyResearch(validateResearch(item.research),S.accounts,S.notes);p.summary='Updated';applyResearch(validateResearch(item.research),S.accounts,S.notes)");
  assert.equal(a.run("S.notes.a.briefHistory.length"),1);
  a.run("applyResearch(validateResearch(item.research),S.accounts,S.notes)");
  assert.equal(a.run("S.notes.a.briefHistory.length"),1);
});
