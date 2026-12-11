// Reconcile the historical monthly display using synthetic visit records.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {app}=require('./harness.cjs');

test('monthly discovery export identifies stored and inferred sources and reconciles every contribution',()=>{
  const a=app();
  a.run(`startReal();
    S.accounts={a:{list:"mimo"},b:{origin:"rep"},c:{discovery:{kind:"assigned",fixed:true}},d:{}};
    const v=(id,extra={})=>({id,at:"2026-12-04T12:00:00Z",result:"optin",...extra});
    S.notes={a:{visits:[v("outside",{at:"2026-11-04T12:00:00Z"})]},
      b:{visits:[v("assisted",{discovery:{kind:"assisted",anchorId:"a"}}),v("inferred",{via:"other_location"})]},
      c:{visits:[v("fixed",{discovery:{kind:"unknown"}})]},d:{visits:[v(undefined,{result:"followup"})]}};`);
  const before=a.run('JSON.stringify(S)');
  const [header,...rows]=a.run('discoveryEvidenceCSV("2026-12")').split('\n');
  assert.equal(header,'visit_id,business_id,visit_date,stored_source,stats_source,source_basis,anchor_id,visits,enrollments');
  assert.deepEqual(rows,[
    'assisted,b,2026-12-04,assisted,assisted,visit_record,a,1,1',
    'inferred,b,2026-12-04,,independent,rep_origin_inference,,0,1',
    'fixed,c,2026-12-04,unknown,assigned,account_correction,,1,1',
    ',d,2026-12-04,,unknown,unrecorded,,1,0'
  ]);
  const totals={};
  for(const line of rows){
    const cols=line.split(',');
    const row=totals[cols[4]] ||= {visits:0,optins:0};
    row.visits+=Number(cols[7]); row.optins+=Number(cols[8]);
  }
  assert.deepEqual(totals,JSON.parse(a.run('JSON.stringify(stats("2026-12").discoveryCounts)')));
  assert.equal(a.run('JSON.stringify(S)'),before);
});

test('monthly Stats exports a CSV even when only a linked enrollment contributed',async()=>{
  const {chromium}=require('playwright');
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',route=>route.request().url()==='https://fieldmind.test/'
      ?route.fulfill({contentType:'text/html',body:require('./harness.cjs').html}):route.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{
      startReal();
      S.accounts.b={id:'b',name:'Synthetic shop',list:'rep'};
      S.notes.b={visits:[{at:'2026-11-16T12:00:00Z',result:'optin',via:'other_location'}]};
      UI.month='2026-11';openBreakdown();
    });
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export discovery records'}).click()]);
    assert.equal(download.suggestedFilename(),'fieldmind-discovery-v1-2026-11.csv');
    const csv=await require('node:fs/promises').readFile(await download.path(),'utf8');
    assert.match(csv,/,independent,rep_origin_inference,,0,1$/);
  }finally{await browser.close();}
});
