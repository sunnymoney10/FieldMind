// You tab groups its rows by job, Workday sits at the top of Today, and Hours and miles opens a live, editable record by day. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
test('You groups, Workday first on Today, miles by day with a missing-miles fix',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{const u=new URL(r.request().url());
      if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
      const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
      return r.abort();});
    await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
    await p.evaluate(()=>{ startReal(); S.meta.gpsMiles=false; S.accounts.s1={id:'s1',name:'Synthetic Bakery',addr:'1 Test St',city:'Exampleton'}; S.notes.s1={visits:[]};
      const d=todayStr(), y=addDays(d,-1), at=(day,h)=>new Date(day+'T'+String(h).padStart(2,'0')+':00:00').toISOString();
      S.meta.workdays={[y]:{entries:[{id:'d1',kind:'drive',start:at(y,9),end:at(y,10),miles:12.5,note:'To territory'},{id:'d2',kind:'drive',start:at(y,15),end:at(y,16),miles:null,note:''}]}};
      setTab('today'); render(); });
    const order=await p.evaluate(()=>[...document.querySelectorAll('#view .wd, #view .tstrip, #view .next-up')].map(e=>e.className.split(' ')[0]));
    assert.deepEqual(order.filter(k=>k!=='next-up'),['wd','tstrip'],'status first, the day in one row under it'); if(order.includes('next-up')) assert.equal(order.at(-1),'next-up','Next up sits lowest, in thumb reach');
    await p.evaluate(()=>setTab('more'));
    assert.deepEqual(await p.locator('.igroup-h').allTextContents(),['Your numbers','Stops and research','Account and settings']);
    await p.getByRole('button',{name:/Hours & miles/}).click();
    // Days opens first; a drive missing its miles is flagged there and one tap takes you to the miles record.
    await p.waitForSelector('.dy-rail');
    await p.getByRole('button',{name:'Add miles'}).click();
    await p.waitForSelector('.mi-day');
    assert.match(await p.locator('#sheetBody').textContent(),/1 drive this month has no miles yet/);
    assert.match(await p.locator('#sheetBody').textContent(),/at 72\.5¢ a mile/);
    await p.locator('.mi-need').click();
    await p.locator('#wd_miles').fill('8');
    await p.getByRole('button',{name:'Save'}).click();
    await p.waitForSelector('.mi-day');
    assert.doesNotMatch(await p.locator('#sheetBody').textContent(),/no miles yet/,'the record updates as soon as the miles are saved');
    assert.match(await p.locator('.mi-dh').first().textContent(),/20\.5/);
    await p.locator('#set_milerate').fill('0.5'); await p.locator('#set_milerate').dispatchEvent('change');
    await p.waitForFunction(()=>/at 50¢ a mile/.test(document.querySelector('#sheetBody').textContent));
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
