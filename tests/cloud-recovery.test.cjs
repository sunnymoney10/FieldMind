const {test}=require('node:test');
const assert=require('node:assert/strict');
const {app}=require('./harness.cjs');

function fixture(){
  const stop={id:'a-SYNTH900',name:'Synthetic Workshop',addr:'1 Example Road',list:'mimo'};
  const annex={id:'annex',name:'Synthetic Annex',addr:'2 Example Road',pin:{lat:35,lon:-78},
    discovery:{kind:'assisted',anchorId:stop.id}};
  return {meta:{chunks:2,target:220,route:{ids:[stop.id]}},chunks:{c0:{items:{[stop.id]:stop}},c1:{items:{annex}}},
    notes:{[stop.id]:{visits:[{id:'visit',at:'2030-01-01T12:00:00Z',result:'other',notes:'Verify SYNTH900',gates:[]}]},annex:{visits:[],evidence:[],participation:[{id:'outcome',kind:'upgrade'}],
      prepDecisions:[{action:'restore',date:'2030-01-01'}]}},migrationV1:{}};
}

function adapter(data,stopAt=0,lostAck=false){
  let writes=0;
  function write(fn){
    const fail=++writes===stopAt;
    if(fail && !lostAck) throw Error('Synthetic interruption');
    fn();
    if(fail) throw Error('Synthetic acknowledgement lost');
  }
  const ws={
    get:async()=>({exists:true,data:()=>structuredClone(data.meta)}),
    set:async meta=>write(()=>{data.meta=structuredClone(meta);}),
    collection:name=>({
      get:async()=>({empty:Object.keys(data[name]).length===0,docs:Object.entries(data[name]).map(([id,v])=>({id,data:()=>structuredClone(v)}))}),
      doc:id=>({
        set:async value=>write(()=>{data[name][id]=structuredClone(value);}),
        delete:async()=>write(()=>{delete data[name][id];})
      })
    })
  };
  return {db:{doc:()=>ws},writes:()=>writes};
}

async function boot(db){
  const a=app();
  a.set('fakeDb',db);
  await a.run(`globalThis.window={claude:{use:async k=>k==='user'?{id:async()=>'synthetic'}:fakeDb}};
    Store.setSync=()=>{}; Inbox.start=()=>{}; render=()=>{}; Store.init()`);
  return a;
}

test('each interrupted cloud migration write recovers the same clean workspace after restart',async()=>{
  const expected=fixture(), baseline=adapter(expected);
  assert.equal((await boot(baseline.db)).run('Store.mode'),'cloud');
  const id=expected.meta.route.ids[0];
  assert.ok(id.startsWith('n-'));
  assert.equal(expected.chunks.c0.items.annex.discovery.anchorId,id);
  assert.equal(expected.notes[id].visits[0].notes,'Verify [redacted]');
  assert.equal(expected.notes.annex.participation.length,1);
  assert.equal(expected.notes.annex.prepDecisions[0].action,'restore');
  assert.deepEqual(expected.migrationV1,{});
  assert.ok(!JSON.stringify(expected).includes('SYNTH900'));
  for(let i=1;i<=baseline.writes();i++){
    for(const after of [false,true]){
      const data=fixture(), failure=adapter(data,i,after);
      const first=await boot(failure.db);
      assert.equal(first.run('Store.ready'),undefined);
      assert.ok(!JSON.stringify(data.migrationV1).includes('SYNTH900'));
      const resumed=await boot(adapter(data).db);
      assert.equal(resumed.run('Store.mode'),'cloud');
      assert.deepEqual(data,expected,'write '+i+', lost acknowledgement '+after);
      const stable=adapter(data);
      await boot(stable.db);assert.equal(stable.writes(),0);
    }
  }
});

test('missing checkpoint data pauses recovery before canonical data is overwritten',async()=>{
  const data=fixture(), before=structuredClone(data.chunks);
  data.meta._fieldMigration={phase:'copy',chunks:1,notes:1};
  const store=adapter(data);
  assert.equal((await boot(store.db)).run('Store.ready'),undefined);
  assert.equal(store.writes(),0);
  assert.deepEqual(data.chunks,before);
});

test('timed-out cloud reads leave later local edits and the selected device store intact',async()=>{
  const a=app();
  let release,timeout,started;
  const reading=new Promise(resolve=>{started=resolve;});
  a.set('read',()=>{started();return new Promise(resolve=>{release=resolve;});});
  a.set('setTimeout',fn=>{timeout=fn;return 123;});
  const pending=a.run(`globalThis.window={claude:{use:async k=>k==='user'?{id:async()=>'synthetic'}:{}}};
    Store.loadCloud=read; Store.setSync=()=>{}; render=()=>{}; Store.init()`);
  await reading; timeout();
  assert.equal(a.run('Store.mode'),'local');
  assert.equal(a.run("S.meta.target=225; Store.saveLocal()"),true);
  release({accounts:{late:{id:'late'}},notes:{},meta:{}});
  await pending;
  assert.equal(a.run('S.meta.target'),225);
  assert.equal(a.run('S.accounts.late'),undefined);
  assert.equal(a.run('Store.mode'),'local');
});

test('mobile recovery screen retries from a checkpoint and returns to the migrated business',async()=>{
  const {chromium}=require('playwright'), {html}=require('./harness.cjs');
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    const data=fixture();
    const db=adapter(data,5,true).db;
    await page.exposeFunction('cloudOperation',async({op,col,id,value})=>{
      const ws=db.doc();
      const ref=col?(id?ws.collection(col).doc(id):ws.collection(col)):ws;
      const result=await ref[op](value);
      if(op!=='get') return;
      return col?result.docs.map(d=>({id:d.id,body:d.data()})):result.data();
    });
    await page.addInitScript(()=>{
      const op=(action,col,id,value)=>window.cloudOperation({op:action,col,id,value});
      const ws={set:v=>op('set',null,null,v),get:async()=>{
        const meta=await op('get');return {exists:true,data:()=>meta};
      },collection:col=>({get:async()=>{
        const docs=await op('get',col);
        return {empty:!docs.length,docs:docs.map(d=>({id:d.id,data:()=>d.body}))};
      },doc:id=>({set:v=>op('set',col,id,v),delete:()=>op('delete',col,id)})})};
      window.claude={use:async key=>key==='user'?{id:async()=>'synthetic'}:
        {doc:()=>ws,collection:()=>({onSnapshot:()=>()=>{}})}};
    });
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());
    await page.goto('https://fieldmind.test/');
    await page.getByRole('button',{name:'Retry recovery'}).waitFor();
    assert.equal(await page.locator('header.top').evaluate(el=>el.inert),true);
    assert.equal(data.meta._fieldMigration.phase,'copy');
    await page.getByRole('button',{name:'Retry recovery'}).click();
    await page.waitForFunction(()=>Store.mode==='cloud' && Store.ready);
    await page.locator('nav [data-tab="today"]').click();await page.locator('#view [data-tab="search"]').click();
    await page.locator('#q').fill('Synthetic Annex');
    await page.locator('[data-open="annex"]').click();
    assert.equal(await page.evaluate(()=>S.accounts[S.accounts.annex.discovery.anchorId].name),'Synthetic Workshop');
    assert.equal(data.meta._fieldMigration,undefined);
    assert.deepEqual(data.migrationV1,{});
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('an orphaned legacy note pauses startup without copying or deleting the original',async()=>{
  const data=fixture();data.notes['a-UNMATCHED']={visits:[]};
  const expected=structuredClone(data), fake=adapter(data);
  const first=await boot(fake.db);
  assert.equal(first.run('Store.ready'),undefined);
  assert.equal(fake.writes(),0);
  assert.deepEqual(data,expected);
});
