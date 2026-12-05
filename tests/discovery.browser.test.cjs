const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

test('offline map to anchored discovery, failed visit save, retry, reload and attribution',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/' ?
      r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')}) : r.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{
      startReal();
      S.accounts.anchor={id:'anchor',name:'Synthetic Anchor',addr:'10 Example Way',list:'mimo',pin:{lat:35,lon:-78}};
      render();
    });
    await page.locator('[data-mode="list"]').click();
    await page.locator('#view [data-open="anchor"]').click();
    await page.getByRole('button',{name:'Add nearby business'}).click();
    await page.locator('#f_name').fill('Synthetic Studio');
    await page.locator('#f_addr').fill('12 Example Way');
    await page.locator('[data-act="saveacct"]').click();
    await page.getByRole('button',{name:'Log visit'}).click();
    await page.locator('input[name="result"][value="optin"]').check({force:true});
    await page.evaluate(()=>{window.saveLocalOriginal=Store.saveLocal; Store.saveLocal=()=>false;});
    await page.getByRole('button',{name:'Save visit'}).click();
    assert.equal(await page.evaluate(()=>allVisits().length),0);
    await page.evaluate(()=>{Store.saveLocal=window.saveLocalOriginal;});
    await page.getByRole('button',{name:'Save visit'}).click();
    await page.waitForSelector('#vform',{state:'detached'});
    await page.reload();
    await page.waitForFunction(()=>allVisits().length===1);
    const result=await page.evaluate(()=>{
      const v=allVisits()[0],a=S.accounts[v.accountId];
      const repo=mergeImport(S.accounts,[{...a,list:'approved',discovery:undefined}]);
      return {source:v.discovery,owner:a.name,list:a.list,afterImport:repo.accounts[a.id].discovery,
        csv:visitsCSV(), counts:stats(todayStr().slice(0,7)).discoveryCounts,
        summary:viewInsightsBase(),anchorVisits:note('anchor').visits.length};
    });
    assert.deepEqual(result.source,{kind:'assisted',anchorId:'anchor'});
    assert.deepEqual(result.afterImport,result.source);
    assert.equal(result.owner,'Synthetic Studio');
    assert.equal(result.list,'rep');
    assert.equal(result.anchorVisits,0);
    assert.deepEqual(result.counts,{assisted:{visits:1,optins:1}});
    assert.match(result.csv,/assisted.*anchor/);
    assert.match(result.summary,/MIMO-assisted/);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('assigned, independent and legacy visits stay separate through a later assignment',()=>{
  const a=require('./harness.cjs').app();
  const result=a.run(`(()=>{
    const at=new Date().toISOString();
    const discovered={id:"new",list:"rep",discovery:{kind:"independent"}};
    const imported={id:"new",list:"mimo",sourceRows:[]};
    S.accounts=mergeImport({new:discovered},[imported,{id:"anchor",list:"mimo"}]).accounts;
    S.notes={new:{visits:[{at,result:"followup",discovery:discoveryOf(S.accounts.new)}]},
      anchor:{visits:[{at,result:"optin",discovery:discoveryOf(S.accounts.anchor)},{at,result:"optin"}]}};
    return JSON.stringify(stats(todayStr().slice(0,7)).discoveryCounts);
  })()`);
  assert.deepEqual(JSON.parse(result),{independent:{visits:1,optins:0},assigned:{visits:1,optins:1},unknown:{visits:1,optins:1}});
});

test('nearby pins share a cluster and invalid coordinates stay off the map but in the route list',()=>{
  const a=require('./harness.cjs').app();
  a.run(`S.accounts={a:{id:"a",name:"First",pin:{lat:0,lon:0}},b:{id:"b",name:"Second",pin:{lat:0,lon:0}},
    c:{id:"c",name:"Bad coordinate",pin:{lat:91,lon:0}}};S.notes={};`);
  assert.equal(a.run('geoOf("c")'),null,'an impossible coordinate is never placed');
  assert.equal(JSON.stringify(a.run('geoOf("a")')),'[0,0]');
  const groups=JSON.parse(a.run(`JSON.stringify(gridClusters(["a","b"].map(id=>({id,x:geoOf(id)[1],y:geoOf(id)[0]}))))`));
  assert.deepEqual(groups.map(g=>g.ids.length),[2],'two stops at one spot share a cluster');
  assert.equal(a.run('activeRouteIds(todayStr()).length'),3,'all three stay on the route list');
});

test('offline Explore avoids address disclosure and looks up only the confirmed stop',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage();
    const searches=[],maps=[];
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.host==='fieldmind.test') return route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      if(url.host==='nominatim.openstreetmap.org'){
        searches.push(url.searchParams.get('q'));
        return route.fulfill({json:[{lat:'35.0',lon:'-78.0'}]});
      }
      if(/unpkg|tile.openstreetmap/.test(url.host)) maps.push(url.host);
      return route.abort();
    });
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{
      startReal();
      S.accounts.s={id:'s',name:'Synthetic Studio',addr:'12 Example Way',city:'Exampleville',zip:'00000'};
      UI.routeMode='list'; render();
    });
    await page.locator('#view [data-open="s"]').click();
    await page.getByText('Look up map coordinates',{exact:true}).click();
    await page.locator('#modalNo').click();
    assert.deepEqual(searches,[]);
    assert.deepEqual(maps,[]);
    await page.getByText('Look up map coordinates',{exact:true}).click();
    await page.locator('#modalYes').click();
    await page.waitForFunction(()=>S.notes.s?.geo?.source==='Nominatim');
    assert.deepEqual(searches,['12 Example Way, Exampleville, 00000']);
    await page.reload();
    await page.waitForFunction(()=>savedPin('s')?.lon===-78);
    assert.deepEqual(maps,[]);
  }finally{await browser.close();}
});

test('one-tap visits persist attribution and enrollment opens a preselected unsaved form',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/'
      ?r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')}):r.abort());
    await page.goto('https://fieldmind.test/');
    await page.waitForFunction(()=>Store.mode==='local');
    await page.evaluate(()=>{
      startReal();
      S.accounts.anchor={id:'anchor',name:'Synthetic Anchor',addr:'1 Example Way',list:'mimo'};
      S.accounts.found={id:'found',name:'Synthetic Discovery',addr:'2 Example Way',discovery:{kind:'assisted',anchorId:'anchor'}};
      openAccount('found');
    });
    await page.locator('[data-qlog="dm_absent"]').click();
    await page.reload();
    await page.waitForFunction(()=>S.notes.found?.visits.length===1);
    assert.deepEqual(await page.evaluate(()=>S.notes.found.visits[0].discovery),{kind:'assisted',anchorId:'anchor'});
    await page.evaluate(()=>openAccount('found'));
    await page.locator('[data-qlog="optin"]').click();
    assert.equal(await page.locator('input[name=result][value=optin]').isChecked(),true);
    assert.equal(await page.evaluate(()=>S.notes.found.visits.length),1);
    assert.equal(await page.locator('#kw').isVisible(),true);
  }finally{await browser.close();}
});
