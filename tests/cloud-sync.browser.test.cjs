// Sign-in, sync and devices against a fake Supabase (synthetic data only, no network).
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const BASE='https://eyvwbxfudthqaahclxrj.supabase.co';
function pageItems(u,items,limit=1000){
  const filter=u.searchParams.get('or');
  const values=filter?filter.match(/"(?:\\.|[^"\\])*"/g).map(v=>JSON.parse(v)):[];
  const cmp=(a,b)=>a<b?-1:a>b?1:0;
  const order=(a,b)=>cmp(a.updated_at,b.updated_at)||cmp(a.kind,b.kind)||cmp(a.item_id,b.item_id);
  const after={updated_at:values[0],kind:values[2],item_id:values[5]};
  return [...items].filter(r=>!filter||order(r,after)>0).sort(order).slice(0,limit);
}
function fakeServer(){
  const db={items:new Map(), devices:new Map(), profiles:new Map(), users:new Set(['u1']), revoked:new Set(), clock:0, log:[]};
  const stamp=()=>new Date(Date.UTC(2030,0,1,0,0,++db.clock)).toISOString();
  const handle=async route=>{
    const req=route.request(), u=new URL(req.url()), body=req.postData()?JSON.parse(req.postData()):null, method=req.method();
    db.log.push({method, path:u.pathname+u.search, body});
    const json=(status,data)=>route.fulfill({status, contentType:'application/json', body:data===undefined?'':JSON.stringify(data)});
    const auth=req.headers()['authorization']||'';
    if(u.pathname==='/auth/v1/otp') return json(200,{});
    if(u.pathname==='/auth/v1/verify'){
      if(body.token!=='123456') return json(403,{msg:'Token has expired or is invalid',error_code:'otp_expired'});
      return json(200,{access_token:'at-'+db.clock, refresh_token:'rt-'+(++db.clock), expires_in:3600, user:{id:'u1', email:body.email}});
    }
    if(u.pathname==='/auth/v1/logout') return json(204);
    if(!/^Bearer at-/.test(auth)) return json(401,{message:'JWT required'});
    if(!db.users.has('u1')) return json(401,{message:'User not found'});
    if(u.pathname==='/auth/v1/user') return json(200,{id:'u1', email:'rep@example.test'});
    if(u.pathname==='/rest/v1/profiles'){ db.profiles.set('u1',body); return json(201); }
    if(u.pathname==='/rest/v1/devices'){
      if(method==='POST'){ const prev=db.devices.get(body.id)||{}; const row={...prev,...body, last_seen_at:stamp()}; if(!('removed_at' in row)) row.removed_at=null; db.devices.set(body.id,row); return json(201,[{removed_at:row.removed_at}]); }
      if(method==='PATCH'){ const id=u.searchParams.get('id').replace(/^(eq|neq)\./,''), neq=u.searchParams.get('id').startsWith('neq.'); for(const d of db.devices.values()) if(neq?d.id!==id:d.id===id) d.removed_at=body.removed_at; return json(204); }
      return json(200,[...db.devices.values()].filter(d=>!d.removed_at));
    }
    if(u.pathname==='/rest/v1/workspace_items'){
      if(method==='POST'){
        for(const r of body){
          if(r.body && /"(acct|accountNumber|premiseId|meterNumber)"/i.test(JSON.stringify(r.body))) return json(400,{message:'violates check constraint "no_utility_identifiers"'});
          db.items.set(r.kind+':'+r.item_id,{...r, updated_at:stamp()});
        }
        return json(201);
      }
      return json(200,pageItems(u,db.items.values()));
    }
    if(u.pathname==='/rest/v1/rpc/delete_my_account'){ db.users.delete('u1'); db.items.clear(); db.devices.clear(); db.profiles.clear(); return json(204); }
    return json(404,{});
  };
  return {db, handle};
}
async function device(browser, server){
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  const page=await ctx.newPage();
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
    const url=r.request().url();
    if(url==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
    if(url.startsWith(BASE)) return server.handle(r);
    return r.abort();
  });
  await page.goto('https://fieldmind.test/');
  await page.waitForFunction(()=>Store.mode==='local');
  return {page, errors};
}
async function signIn(page){
  await page.locator('nav [data-tab="more"]').click();
  await page.getByRole('button',{name:/Sync your devices/}).click();
  await page.locator('#si_email').fill('rep@example.test');
  await page.getByRole('button',{name:'Email me a code'}).click(); // not yet: the Terms box isn't checked
  await page.getByRole('alert').filter({hasText:'18 or older'}).waitFor();
  await page.locator('#si_agree').check();
  await page.getByRole('button',{name:'Email me a code'}).click();
  await page.locator('#si_code').fill('000000'); // a wrong code is refused
  await page.getByRole('alert').waitFor();
  await page.locator('#si_code').fill('123456'); // six digits sign in without another tap
  await page.waitForFunction(()=>Cloud.on && Cloud.state==='synced');
}

function syncFixture(records,limit=1000){
  const app=require('./harness.cjs').app();
  const log={pulls:0,pushes:0,filters:[]};
  app.set('request',async(path,options)=>{
    if(options){log.pushes++;return null;}
    const u=new URL(path,'https://example.test');
    assert.equal(u.searchParams.get('order'),'updated_at.asc,kind.asc,item_id.asc');
    log.filters.push(u.searchParams.get('or'));
    log.pulls++;
    return pageItems(u,records,limit);
  });
  app.run(`startReal(); Store.mode='local'; Store.ready=true; Cloud.available=()=>true; Cloud.checkIn=async()=>true;
    Cloud.session={user:{id:'synthetic'},refresh_token:'fixture'}; Cloud.req=request; Cloud.schedule=()=>{};
    render=()=>{};placeAllStops=()=>{};`);
  return {app,log};
}
const accountRow=(i,at)=>{const id='s'+String(i).padStart(4,'0');return {kind:'account',item_id:id,
  updated_at:at,body:{id,name:'Synthetic '+i,addr:i+' Example Way'}};};

test('legacy cursor replays a matching first page and recovers tied and earlier missing records',async()=>{
  const timestamp='2026-12-03T12:00:00.000001+00:00';
  const rows=Array.from({length:1001},(_,i)=>accountRow(i,timestamp));
  const {app,log}=syncFixture(rows);
  app.set('existing',rows.slice(0,1000).map(r=>r.body));
  app.run(`for(const a of existing) S.accounts[a.id]=a;
    localStorage.setItem('fieldmind.sync',JSON.stringify({user:'synthetic',since:'2026-12-04T00:00:00Z',hashes:{}}));`);
  await app.run('Cloud.sync()');
  assert.equal(app.run('Cloud.state'),'synced');
  assert.deepEqual([log.pulls,log.filters[0],app.run('Object.keys(S.accounts).length')],[3,null,1001]);
  assert.equal(app.run('JSON.parse(localStorage.getItem("fieldmind.sync")).pullAfter.id'),'s1000');
  await app.run('Cloud.sync()');assert.equal(log.pulls,4);
});

test('bounded pull checkpoints before push, resumes after interruption and consumes a deletion and new row',async()=>{
  const t='2026-12-04T01:02:03Z',rows=Array.from({length:51},(_,i)=>accountRow(i,t));
  rows[50].deleted=true;rows[50].body=null;
  const {app,log}=syncFixture(rows,1);
  app.set('old',accountRow(50,t).body);
  app.run(`S.accounts.s0050=old; S.accounts.mine={id:'mine',name:'New local record'};
    localStorage.setItem('fieldmind.sync',JSON.stringify({user:'synthetic',hashes:{'account:s0050':fnv(JSON.stringify(old))}}));`);
  await app.run('Cloud.sync()');
  assert.equal(log.pulls,50);
  assert.equal(log.pushes,0);
  assert.equal(app.run('Cloud.state'),'syncing');
  const checkpoint=app.run('localStorage.getItem("fieldmind.sync")');
  assert.equal(JSON.parse(checkpoint).pullAfter.id,'s0049');
  rows.push(accountRow(51,'2026-12-04T01:02:04Z'));
  app.run('Cloud.req=async()=>{throw Error("synthetic interruption")};');
  await app.run('Cloud.sync()');
  assert.equal(app.run('Cloud.state'),'error');
  assert.equal(app.run('localStorage.getItem("fieldmind.sync")'),checkpoint);
  app.run('Cloud.req=request');await app.run('Cloud.sync()');
  assert.equal(app.run('Cloud.state'),'synced');
  assert.equal(log.pulls,53);
  assert.equal(log.pushes,1);
  assert.equal(app.run('Object.hasOwn(S.accounts,"s0050")'),false);
  assert.equal(app.run('JSON.parse(localStorage.getItem("fieldmind.v1")).accounts.s0051.id'),'s0051');
});

test('sign in with an emailed code, sync to a second device, manage devices, delete the account',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  const server=fakeServer();
  try{
    const A=await device(browser, server);
    await A.page.evaluate(()=>{ startReal(); S.accounts.s1={id:'s1',name:'Synthetic Bakery',addr:'1 Example St',city:'Sampleville',list:'rep'}; note('s1').visits=[{id:'v1',at:'2030-01-01T10:00:00Z',result:'dm_absent',gates:[]}]; Store.saveLocal(); render(); });
    await signIn(A.page);
    assert.ok(server.db.items.has('account:s1') && server.db.items.has('note:s1') && server.db.items.has('meta:meta'));
    assert.equal(server.db.profiles.get('u1').terms_version,'2026-12-10','terms acceptance is recorded at sign-in');

    // Second device pulls the same stops, then logs a visit that the first device picks up.
    const B=await device(browser, server);
    await signIn(B.page);
    assert.equal(await B.page.evaluate(()=>S.accounts.s1?.name),'Synthetic Bakery');
    await B.page.evaluate(async()=>{ note('s1').visits.push({id:'v2',at:'2030-01-02T10:00:00Z',result:'followup',gates:[]}); Store.saveLocal(); await Cloud.sync(); });
    await A.page.evaluate(async()=>{ note('s1').notes='edited here too'; await Cloud.sync(); });
    assert.deepEqual(await A.page.evaluate(()=>note('s1').visits.map(v=>v.id)),['v1','v2'],'visits from both devices are kept');
    await B.page.evaluate(()=>Cloud.sync());
    assert.equal(await B.page.evaluate(()=>note('s1').notes),'edited here too');

    // A stop deleted on one device disappears on the other.
    await B.page.evaluate(async()=>{ S.accounts.s2={id:'s2',name:'Synthetic Florist',addr:'2 Example St',list:'rep'}; Store.saveLocal(); await Cloud.sync(); });
    await A.page.evaluate(()=>Cloud.sync());
    assert.equal(await A.page.evaluate(()=>!!S.accounts.s2),true);
    await A.page.evaluate(async()=>{ delete S.accounts.s2; Store.saveLocal(); await Cloud.sync(); });
    await B.page.evaluate(()=>Cloud.sync());
    assert.equal(await B.page.evaluate(()=>!!S.accounts.s2),false);

    // Devices: both listed; removing B signs it out at its next check-in.
    await A.page.evaluate(()=>render());
    await A.page.getByRole('button',{name:/rep@example.test/}).click();
    await A.page.locator('em.pill',{hasText:'This device'}).waitFor();
    assert.equal(await A.page.locator('[data-act="dev-remove"]').count(),1);
    await A.page.locator('[data-act="dev-remove"]').click();
    await A.page.locator('#modalYes').click();
    await A.page.waitForFunction(()=>!document.querySelector('[data-act="dev-remove"]'));
    await B.page.evaluate(()=>Cloud.sync());
    assert.equal(await B.page.evaluate(()=>Cloud.on),false,'a removed device is signed out');
    assert.equal(await B.page.evaluate(()=>!!localStorage.getItem('fieldmind.auth')),false);

    // The server refuses utility identifiers even if one slipped into a record.
    await A.page.evaluate(async()=>{ S.accounts.s1.meterNumber='SYN-0000'; await Cloud.sync(); });
    assert.equal(await A.page.evaluate(()=>Cloud.state),'error');
    await A.page.evaluate(async()=>{ delete S.accounts.s1.meterNumber; await Cloud.sync(); });
    assert.equal(await A.page.evaluate(()=>Cloud.state),'synced');

    // Delete account: everything on the server goes; the phone keeps its copy until the rep deletes it.
    await A.page.locator('#sheetBack').click();
    await A.page.locator('button[data-act="settings"]').first().click();
    await A.page.getByRole('button',{name:'Delete account'}).click();
    await A.page.locator('#modalYes').click();
    await A.page.waitForFunction(()=>!Cloud.on);
    assert.equal(server.db.items.size,0);
    assert.equal(await A.page.evaluate(()=>!!S.accounts.s1),true);
    assert.deepEqual([...A.errors,...B.errors],[]);
  }finally{ await browser.close(); }
});

test('pull checkpoint waits for device storage, including same-session retry and reload',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  const server=fakeServer();
  try{
    const A=await device(browser,server);
    await A.page.evaluate(()=>{startReal();S.accounts.s={id:'s',name:'Synthetic Stop',addr:'1 Example Ave'};Store.saveLocal();render();});
    await signIn(A.page);
    const B=await device(browser,server);await signIn(B.page);
    for(const restart of [false,true]){
      const id=restart?'after-reload':'same-session';
      await A.page.evaluate(async id=>{note('s').visits.push({id,at:'2025-12-10T12:00:00Z',result:'optin'});Store.saveLocal();await Cloud.sync();},id);
      const before=await B.page.evaluate(async()=>{
        clearTimeout(Cloud.timer);
        window.originalSave=Store.saveLocal;
        const checkpoint=localStorage.getItem('fieldmind.sync'),workspace=localStorage.getItem('fieldmind.v1');
        Store.saveLocal=()=>false;
        await Cloud.sync();
        return {checkpoint,workspace};
      });
      assert.equal(await B.page.evaluate(()=>Cloud.state),'error');
      assert.equal(await B.page.evaluate(()=>localStorage.getItem('fieldmind.sync')),before.checkpoint);
      assert.equal(await B.page.evaluate(()=>localStorage.getItem('fieldmind.v1')),before.workspace);
      if(restart){
        await B.page.reload();await B.page.waitForFunction(()=>Store.mode==='local' && Cloud.on);
      }else await B.page.evaluate(()=>{Store.saveLocal=originalSave;});
      await B.page.evaluate(()=>Cloud.sync());
      await B.page.waitForFunction(id=>Cloud.state==='synced' &&
        JSON.parse(localStorage.getItem('fieldmind.v1')).notes.s.visits.some(v=>v.id===id),id);
      assert.equal(await B.page.evaluate(id=>note('s').visits.filter(v=>v.id===id).length,id),1);
    }
  }finally{await browser.close();}
});

test('signed out, nothing is sent anywhere',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  const server=fakeServer();
  try{
    const A=await device(browser, server);
    await A.page.evaluate(()=>{ startReal(); S.accounts.s1={id:'s1',name:'Synthetic Bakery',addr:'1 Example St',list:'rep'}; Store.saveLocal(); render(); });
    await A.page.waitForTimeout(2000);
    assert.equal(server.db.log.length,0);
  }finally{ await browser.close(); }
});

test('sign-in sends a bot-check token when a Turnstile key is set, and nothing extra when it is not',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const server=fakeServer();
    const {page, errors}=await device(browser, server);
    // Off: the request is exactly as before.
    await page.evaluate(()=>Cloud.sendCode('rep@example.test', ''));
    // On: a stand-in for Cloudflare's script hands back a token.
    await page.route('https://challenges.cloudflare.com/**',r=>r.fulfill({contentType:'text/javascript',body:
      'window.turnstile={render:(el,o)=>{setTimeout(()=>o.callback("tok-"+o.sitekey),0);return "w1";},remove(){}};'}));
    const tok=await page.evaluate(()=>captchaToken('0xSYNTHETIC'));
    assert.equal(tok,'tok-0xSYNTHETIC');
    await page.evaluate(t=>Cloud.sendCode('rep@example.test', t), tok);
    const sent=server.db.log.filter(l=>l.path.startsWith('/auth/v1/otp')).map(l=>l.body);
    assert.deepEqual(sent[0],{email:'rep@example.test', create_user:true});
    assert.deepEqual(sent[1].gotrue_meta_security,{captcha_token:'tok-0xSYNTHETIC'});
    assert.equal(await page.evaluate(()=>document.getElementById('fm-captcha')),null); // the widget is gone after use
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
test('the sign-in email asks Supabase to send its link back to FieldMind',()=>{
  const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
  assert.match(src,/\/auth\/v1\/otp\?redirect_to=/); assert.match(src,/async fromLink\(\)/);
});
test('tapping the email link signs in on the phone it opens on',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const server=fakeServer(), ctx=await browser.newContext({viewport:{width:390,height:844}}), page=await ctx.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{ const url=r.request().url();
      if(url.split('#')[0]==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')});
      if(url.startsWith(BASE)) return server.handle(r); return r.abort(); });
    await page.goto('https://fieldmind.test/#access_token=at-0&refresh_token=rt-1&expires_in=3600&type=magiclink');
    await page.waitForFunction(()=>Cloud.on, null, {timeout:15000});
    assert.equal(await page.evaluate(()=>Cloud.email()),'rep@example.test');
    assert.ok(!page.url().includes('access_token'),'the token is cleared from the address');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test('two devices retain a source correction through dirty merge and stale server replacement',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  const server=fakeServer();
  try{
    const A=await device(browser,server);
    await A.page.evaluate(()=>{
      startReal();S.accounts.s={id:'s',name:'Synthetic Studio',addr:'1 Example Way',discovery:{kind:'unknown'}};
      note('s').visits=[{id:'v',at:'2025-04-02T12:00:00Z',result:'optin',discovery:{kind:'unknown'}}];Store.saveLocal();render();
    });
    await signIn(A.page);
    const B=await device(browser,server);await signIn(B.page);
    await A.page.evaluate(async()=>{await setSource('s','assigned');await Cloud.sync();});
    await B.page.evaluate(async()=>{
      S.accounts.s.name='Updated Studio';note('s').visits[0].notes='New field detail';await Cloud.sync();
    });
    const corrected=await B.page.evaluate(()=>note('s').visits[0].discovery);
    assert.equal(corrected.kind,'assigned');
    assert.equal(corrected.correction.prior,'unknown');
    assert.equal(server.db.items.get('account:s').body.discovery.correction.id,corrected.correction.id);
    await A.page.evaluate(()=>Cloud.sync());
    // Simulate a stale writer replacing a server snapshot while A has no unsynced edits.
    for(const key of ['account:s','note:s']){
      const row=server.db.items.get(key);
      const record=key==='account:s'?row.body:row.body.visits[0];
      record.discovery={kind:'unknown'};
      row.updated_at=new Date(Date.UTC(2030,0,1,0,0,++server.db.clock)).toISOString();
    }
    await A.page.evaluate(()=>Cloud.sync());
    await B.page.evaluate(()=>Cloud.sync());
    for(const d of [A,B]){
      const state=await d.page.evaluate(()=>({visits:note('s').visits,account:S.accounts.s,exported:discoveryEvidenceCSV('2025-04')}));
      assert.equal(state.visits.length,1);
      assert.deepEqual(state.visits[0].discovery,corrected);
      assert.equal(state.visits[0].notes,'New field detail');
      assert.equal(state.account.name,'Updated Studio');
      assert.equal(state.account.discovery.correction.id,corrected.correction.id);
      assert.match(state.exported,/,assigned,assigned,visit_correction,,1,1$/);
    }
    assert.deepEqual([...A.errors,...B.errors],[]);
  }finally{await browser.close();}
});

test('stale correction matching requires the same identified visit and recorded prior source',()=>{
  const app=require('./harness.cjs').app();
  app.run(`const raw={id:'v',at:'2025-02-01T12:00:00Z',result:'optin'};
    const fixed={...raw,discovery:{kind:'independent',correction:{id:'offline123',at:'2025-02-02T12:00:00.000Z',prior:'missing'}}};
    const rows=(v)=>({visits:[v]});`);
  for(const inputs of ['rows(raw),rows(fixed)','rows(fixed),rows(raw)']){
    assert.equal(app.run(`mergeNote(${inputs}).visits.length`),1);
    assert.equal(app.run(`mergeNote(${inputs}).visits[0].discovery.correction.id`),'offline123');
  }
  for(const visit of ['{...raw,id:undefined}','{...raw,at:"2025-02-03T12:00:00Z"}',
    '{...raw,discovery:{kind:"assisted",anchorId:"anchor"}}','{...raw,discovery:{kind:"unknown"}}']){
    assert.equal(app.run(`keepVisitCorrections(rows(${visit}),rows(fixed)).visits[0].discovery?.correction`),undefined);
  }
  assert.equal(app.run('keepVisitCorrections({visits:[]},rows(fixed)).visits.length'),0);
});
