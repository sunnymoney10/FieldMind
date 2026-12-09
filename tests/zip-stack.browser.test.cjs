// Stacked ZIPs: a rep who can only reach certain ZIPs stacks them, routes them, and saves them as ONE area,
// ongoing or for a few days. Map panels fold away so the map shows. Synthetic data; ZIP outlines are stubbed.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
async function open(b){
  const p=await b.newPage({viewport:{width:390,height:844}}), errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
    const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
    return r.abort();});
  await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
  return {p,errors};
}
test('stack ZIPs one at a time, remove one, save them as one area kept for 3 days',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await open(b);
    await p.evaluate(()=>{ startReal(); [['a',35.70,-78.10,'27893'],['b',35.72,-78.12,'27893'],['c',35.80,-78.00,'27896'],['d',35.40,-77.50,'28501']].forEach(([id,la,lo,z])=>S.accounts[id]={id,name:'Synthetic '+id,addr:id+' Fiction Ln',city:'Wilson',zip:z,pin:{lat:la,lon:lo}});
      render(); setTab('route');
      const sq=(la,lo)=>[[la-.05,lo-.05],[la-.05,lo+.05],[la+.05,lo+.05],[la+.05,lo-.05]];
      window.lookupZipArea=async z=>({name:'ZIP '+z, ring:z==='27893'?sq(35.71,-78.11):z==='27896'?sq(35.80,-78.0):sq(35.6,-78.3), source:'test'}); });
    await p.waitForFunction(()=>_fmMap);
    await p.evaluate(()=>showZips(['27893']));
    await p.locator('.ff-h b',{hasText:'ZIP 27893'}).waitFor();
    for(const z of ['27896','27880']){ await p.fill('.ff-zipadd input',z); await p.press('.ff-zipadd input','Enter'); await p.locator('.ff-h b',{hasText:/ZIPs/}).waitFor(); }
    assert.equal(await p.locator('.ff-h b').textContent(),'3 ZIPs');
    assert.match(await p.locator('.ff-zips').textContent(),/27893 2 stops.*27896 1 stop\b/);
    await p.click('[data-fr="zipdel"][data-i="2"]');
    assert.equal(await p.locator('.ff-h b').textContent(),'2 ZIPs');
    await p.click('[data-fr="zipsave"]'); await p.fill('[data-fr-name]','Wilson run'); await p.click('[data-fr="zipkeep"][data-d="3"]');
    await p.click('[data-fr="zipsaveok"]');
    const t=await p.evaluate(()=>{ const t=S.meta.territories.at(-1); return {name:t.name, zips:t.zips, rings:t.rings.length, until:t.until, inside:territoryIds(t).sort(), focus:UI.mapTerritory===t.id,
      later:territoryActive(t, addDays(todayStr(),3)), now:territoryActive(t)}; });
    assert.deepEqual([t.name,t.zips,t.rings,t.focus],['Wilson run',['27893','27896'],2,true]);
    assert.deepEqual(t.inside,['a','b','c'],'one area, both ZIPs; the stop outside is left out');
    assert.ok(t.now && !t.later,'kept for 3 days: today through the day after tomorrow');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('map panels fold down to their header and come back',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await open(b);
    await p.evaluate(()=>setTab('route')); await p.locator('.fm-card [data-min]').waitFor();
    await p.click('.fm-card [data-min]');
    assert.ok(!(await p.locator('.fm-card-s').isVisible()),'welcome text hidden');
    assert.equal(await p.getAttribute('.fm-card [data-min]','aria-expanded'),'false');
    await p.click('.fm-card [data-min]');
    assert.ok(await p.locator('.fm-card-s').isVisible());
    await p.evaluate(()=>{ startReal(); S.accounts.s={id:'s',name:'Synthetic Salon',addr:'1 Fiction Ln',city:'Wilson',pin:{lat:35.7,lon:-78.1}}; render(); setTab('route');
      UI.biz={pq:{raw:'local businesses',generic:true,local:true,where:'27896'},items:[{key:'n1',name:'Example Church',ll:[35.71,-78.1],type:'Place of worship',cat:null,tags:{},addr:'',city:'',zip:'',phone:'',hours:null}],loading:false,f:{local:true}}; renderFinder(); });
    await p.locator('.fm-finder .fr').first().waitFor();
    await p.click('.fm-finder [data-min]');
    assert.ok(!(await p.locator('.fm-finder .fr').first().isVisible()),'results fold away; the map shows');
    assert.ok(await p.locator('.fm-finder .ff-h').isVisible(),'the header stays so you can bring it back');
    await p.click('.fm-finder .ff-h b');
    assert.ok(await p.locator('.fm-finder .fr').first().isVisible(),'tapping the header opens it again');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
