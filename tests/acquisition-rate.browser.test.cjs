const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {app,html}=require('./harness.cjs');

function records(csv){
  const [header,...lines]=csv.split('\n').map(line=>line.split(','));
  return lines.map(values=>Object.fromEntries(header.map((key,i)=>[key,values[i]])));
}

test('monthly enrollment rate export reconciles door coverage, linked enrollments and DST elapsed time',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'America/New_York'});
    await page.clock.setFixedTime(new Date('2026-11-03T10:00:00-05:00'));
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    const statsRate=await page.evaluate(()=>{
      startReal(); S.accounts.s={id:'s',name:'Synthetic studio'};
      S.notes.s={visits:[
        {id:'past',at:'2026-11-01T01:00:00Z',result:'optin'},
        {id:'door',at:'2026-11-01T12:00:00Z',result:'optin'},
        {id:'linked',at:'2026-11-01T12:00:00Z',result:'optin',via:'other_location'}]};
      S.meta.workdays={'2026-11-01':{entries:[{id:'field',kind:'field',start:'2026-11-01T01:15:00-04:00',end:'2026-11-01T01:45:00-05:00'}]},
        '2026-11-03':{entries:[{id:'drive',kind:'drive',start:'2026-11-03T09:30:00-05:00',end:null},
          {id:'pause',kind:'break',start:'2026-11-03T09:00:00-05:00',end:'2026-11-03T09:30:00-05:00'}]}};
      UI.month='2026-11';openBreakdown();return stats(UI.month).perHour;
    });
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export enrollment rate records'}).click()]);
    assert.equal(download.suggestedFilename(),'fieldmind-enrollment-rate-v1-2026-11.csv');
    const [total,...rows]=records(await fs.readFile(await download.path(),'utf8'));
    assert.deepEqual(rows.map(r=>r.record_id),['field','drive','door','linked']);
    assert.deepEqual(rows.slice(0,2).map(r=>[r.minutes,r.status]),[['90','closed'],['30','running']]);
    assert.equal(rows[3].door_visits,'0');
    assert.equal(total.minutes,'120');assert.equal(total.door_visits,'1');assert.equal(total.enrollments,'2');
    assert.equal(total.status,'available');assert.equal(+total.enrollments_per_hour,statsRate);assert.equal(statsRate,1);
    assert.equal(total.calculated_at,'2026-11-03T15:00:00.000Z');
  }finally{await browser.close();}
});

test('rate evidence separates zero-output work, no entries, zero minutes, invalid duration and an uncovered door day',()=>{
  const a=app();a.run('startReal(); S.accounts.s={id:"s"};');
  const total=()=>records(a.run('acquisitionRateCSV("2026-12",new Date("2026-12-07T12:00:00Z"))'))[0];
  assert.equal(total().status,'no_entries');assert.equal(total().minutes,'');
  a.run('S.meta.workdays={"2026-12-02":{entries:[{kind:"drive",start:"2026-12-02T12:00:00Z",end:"2026-12-02T12:00:00Z"}]}};');
  assert.equal(total().status,'zero_minutes');assert.equal(total().minutes,'0');
  a.run('dayEntries("2026-12-02")[0].end="invalid"');assert.equal(total().status,'invalid_duration');assert.equal(total().minutes,'');
  a.run('dayEntries("2026-12-02")[0].end="2026-12-02T13:00:00Z"');
  assert.equal(total().status,'available');assert.equal(total().enrollments_per_hour,'0');
  a.run('S.notes.s={visits:[{at:"2026-12-03T12:00:00Z",result:"followup"}]}');
  assert.equal(total().status,'missing_door_day_time');assert.equal(total().enrollments_per_hour,'');
  const row=records(a.run('acquisitionRateCSV("2026-12")')).at(-1);
  assert.equal(row.record_id,'');assert.equal(row.door_day_has_time,'0');
});
