// The moments at the door: log, the next door (not the next route stop), enroll from the card, call it in,
// and fix a mistake right there. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
const SHOTS=process.env.FIELDMIND_SHOTS||'';
async function setup(b){
  const p=await b.newPage({viewport:{width:390,height:844}}), errors=[];
  p.on('pageerror',e=>{ errors.push(e.message); console.error('[pageerror] '+e.stack); }); // the stack goes to the log so a failure in CI says where
  await p.route('**/*',r=>{const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
    const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
    return r.abort();});
  await p.goto('https://fieldmind.test/');await p.waitForFunction(()=>Store.mode==='local');
  // A strip of three list stops, one business on the map that isn't on the list, and a route stop across town.
  await p.evaluate(()=>{ startReal();
    const mk=(id,name,lat,lon,extra={})=>S.accounts[id]={id,name,addr:id+' Fiction Ln',city:'Raleigh',list:'approved',pin:{lat,lon},...extra};
    mk('a','Synthetic Salon',35.7801,-78.6401); mk('b','Sample Deli',35.7802,-78.6399); mk('c','Example Cleaners',35.7804,-78.6396);
    mk('far','Faraway Tire',35.8300,-78.6000);
    S.notes={}; S.meta.showBizPins=false; render(); });
  await p.waitForFunction(()=>_fmMap && _pinLayers.a);
  await p.evaluate(()=>{ _bizPinItems=[{key:'node/9',name:'Unlisted Bakery',ll:[35.78015,-78.63995],type:'Bakery',cat:'food',tags:{shop:'bakery',name:'Unlisted Bakery'},addr:'',city:'',zip:'',phone:'',hours:null,hoursText:'',chain:false,operator:''}];
    UI.mapRoute={ids:['far','b']}; _fmMap.setView([35.7802,-78.6399],17,{animate:false}); });
  return {p,errors};
}
test('after a knock: the next doors on this strip, a one-tap return, and the route stop kept separate',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.evaluate(()=>{ note('a').visits=[{id:'v0',at:'2026-01-02T15:00:00Z',result:'dm_absent',sub:'nobody'}]; openKnockCard('a'); });
    await p.getByRole('button',{name:'DM unavailable'}).click();
    assert.match(await p.locator('.kc').textContent(),/2nd try without the decision-maker/,'repeat tries are counted');
    await p.getByRole('button',{name:'Owner off-site'}).click();
    assert.equal(await p.locator('.kc-c.on[data-kc="ask"]').textContent(),'Owner','who to ask for follows who you reached');
    await p.getByRole('button',{name:'Save',exact:true}).click();
    await p.locator('.kc-done').waitFor();
    if(SHOTS) await p.waitForTimeout(400), await p.screenshot({path:SHOTS+'/flow-done.png'});
    const doors=await p.locator('.kc-nx').allTextContents();
    assert.match(doors[0],/Unlisted Bakery.*not on your list/); assert.match(doors[1],/Sample Deli/); assert.match(doors[2],/Example Cleaners/);
    assert.match(doors[3],/Faraway Tire.*Next beacon, when this strip is done/,'the route stop is offered, but after the strip');
    await p.getByRole('button',{name:'Tomorrow'}).click();
    const tomorrow=await p.evaluate(()=>addDays(todayStr(),1));
    await p.waitForFunction(t=>S.notes.a.ret?.date===t, tomorrow);
    assert.match(await p.locator('.kc-done').textContent(),/Back/);
    await p.locator('.kc-nx',{hasText:'Unlisted Bakery'}).click();
    await p.locator('.kc-pill',{hasText:'Not on list'}).waitFor();
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('enroll from the card, call it in, and delete a stop added by mistake without leaving the map',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.evaluate(()=>{ S.accounts.d={id:'d',name:'Dropped Pin Cafe',addr:'4 Fiction Ln',city:'Raleigh',list:'rep',origin:'rep',manual:true,pin:{lat:35.7803,lon:-78.6398}};
      note('d').brief={schemaVersion:2, profile:{owner:{status:'found',value:'Marisol Example'}}, decision:{route:'unknown'}}; placeAllStops(); openKnockCard('d'); });
    await p.getByRole('button',{name:'Enrolled'}).click();
    // Required fields block: no level, no thermostats, no save.
    await p.getByRole('button',{name:'Save enrollment'}).click();
    await p.locator('.kc-q.kc-miss',{hasText:'Cycling level'}).waitFor();
    assert.equal(await p.locator('.kc-done').count(),0);
    await p.getByRole('button',{name:/75%/}).click();
    await p.getByRole('button',{name:'Save enrollment'}).click();
    await p.locator('.kc-q.kc-miss',{hasText:'Thermostats'}).waitFor();
    await p.locator('.kc-c[data-kc="devices"][data-v="3"]').click();
    assert.equal(await p.locator('.kc-c.on[data-kc="byok"]').textContent(),'Yes','winter BYOK is on by default, no extra tap');
    assert.deepEqual(await p.locator('.kc-c[data-kc="byok"]').allTextContents(),['Yes','No'],'BYOK is yes or no: every enrolled thermostat or none');
    assert.match(await p.locator('[data-kc-credit]').textContent(),/\$450 a year/);
    await p.locator('#kcDmName').click(); await p.keyboard.type('Mar');
    assert.equal(await p.inputValue('#kcDmName'),'Marisol Example'); assert.equal(await p.inputValue('#kcDmRole'),'Owner');
    if(SHOTS) await p.screenshot({path:SHOTS+'/flow-enroll.png'});
    await p.getByRole('button',{name:'Save enrollment'}).click();
    await p.locator('.kc-done').waitFor();
    const n=await p.evaluate(()=>S.notes.d);
    assert.equal(n.visits[0].result,'optin'); assert.equal(n.visits[0].level,'75'); assert.equal(n.visits[0].devices,3);
    assert.equal(n.enroll.stage,'agreed'); assert.deepEqual([n.dm.name,n.dm.role],['Marisol Example','Owner']);
    assert.equal(n.enroll.byok,'all'); assert.deepEqual(n.participation.map(e=>e.kind),['new_enrollment','byok']);
    assert.match(await p.locator('.kc-done').textContent(),/3 thermostats at 75% · about \$450\/yr for them · Winter BYOK/);
    if(SHOTS) await p.waitForTimeout(400), await p.screenshot({path:SHOTS+'/flow-enrolled.png'});
    await p.getByRole('button',{name:'Called it in'}).click();
    await p.waitForFunction(()=>S.notes.d.enroll.stage==='submitted');
    await p.getByText('Submitted to Duke ✓').waitFor();
    // The rep's own tracker (Itron) is its own step, and Today nags until it's done.
    assert.ok(await p.evaluate(()=>glanceCard([],[]).includes('to log in your tracker')));
    await p.getByRole('button',{name:'In Itron'}).click();
    await p.waitForFunction(()=>!!S.notes.d.enroll.tracked);
    await p.getByText('In Itron ✓').waitFor();
    assert.ok(!(await p.evaluate(()=>glanceCard([],[]).includes('to log in your tracker'))));
    // Hit Enrolled by accident on a pin you just dropped: delete the stop right here.
    await p.getByRole('button',{name:'Delete stop'}).click();
    await p.locator('#modalYes').click();
    await p.waitForFunction(()=>!S.accounts.d && !S.notes.d && !_pinLayers.d);
    assert.equal(await p.locator('.kc.in').count(),0);
    // List stops can't be deleted from the card; only stops you added.
    await p.evaluate(()=>openKnockCard('b'));
    assert.equal(await p.locator('[data-kc="delstop"]').count(),0);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('BYOK-only upgrade with the owner\'s other location in the same log: two enrollments, one off the route',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.route('https://nominatim.openstreetmap.org/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify([{lat:'35.2600',lon:'-77.6300',display_name:'9 Sample Rd, Pink Hill',address:{house_number:'9',road:'Sample Rd',town:'Pink Hill',postcode:'28572'}}])}));
    await p.evaluate(()=>openKnockCard('a'));
    await p.getByRole('button',{name:'Enrolled'}).click();
    await p.getByRole('button',{name:'BYOK only'}).click();
    await p.getByRole('button',{name:'Save enrollment'}).click();
    await p.locator('.kc-q.kc-miss',{hasText:'What changed'}).waitFor();
    await p.getByRole('button',{name:'30 → 50%'}).click();
    await p.getByRole('button',{name:/Another location/}).click();
    await p.locator('[data-kc-o="addr"]').fill('9 Sample Rd, Pink Hill');
    await p.getByRole('button',{name:'Save enrollment'}).click();
    await p.locator('.kc-done').waitFor();
    const r=await p.evaluate(()=>{ const other=Object.values(S.accounts).find(x=>x.otherOf==='a'); return {e:S.notes.a.enroll, kinds:S.notes.a.participation.map(x=>x.kind), other, on:other&&S.notes[other.id], text:document.querySelector('.kc-done').parentElement.textContent}; });
    assert.equal(r.e.upgrade,'30-50'); assert.equal(r.e.level,'50'); assert.equal(r.e.devices,'');
    assert.deepEqual(r.kinds,['upgrade','byok']);
    assert.ok(r.other,'the other location is its own stop'); assert.equal(r.other.addr,'9 Sample Rd'); assert.equal(r.other.city,'Pink Hill'); assert.deepEqual(r.other.pin,{lat:35.26,lon:-77.63});
    assert.equal(r.on.visits[0].result,'optin'); assert.equal(r.on.enroll.upgrade,'30-50');
    assert.match(r.text,/1 other location pinned and counted/);
    assert.ok(!(await p.evaluate(()=>UI.mapRoute.ids.includes(Object.values(S.accounts).find(x=>x.otherOf==='a').id))),'kept off the route');
    // Undo takes back both.
    await p.getByRole('button',{name:'Undo'}).click();
    await p.waitForFunction(()=>!S.notes.a.enroll && !Object.values(S.accounts).some(x=>x.otherOf==='a'));
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('saving right after "+ Another location" (before its field takes focus) throws nothing',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {p,errors}=await setup(b);
    await p.evaluate(()=>openKnockCard('a'));
    await p.getByRole('button',{name:'Enrolled'}).click();
    // Same tick: add the location, then replace the card state the way a finished save does.
    await p.evaluate(()=>{ document.querySelector('[data-kc="addother"]').click(); KC.d={logged:null}; });
    await p.waitForTimeout(150);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
