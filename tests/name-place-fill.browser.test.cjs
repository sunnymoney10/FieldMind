// Typing a name FieldMind already has fills it in, with the role; Add business fills itself from a pasted
// Google Maps share or from the public listings nearby. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');const R=path.join(__dirname,'..')+'/';
const OSM={elements:[
  {type:'node',id:7,lat:35.00020,lon:-78.33020,tags:{name:'Synthetic Bakery Co',shop:'bakery','addr:housenumber':'12','addr:street':'Fictional Ave','addr:city':'Clinton','addr:postcode':'28328',phone:'+1 910-555-0177',website:'https://bakery.example.test',opening_hours:'Mo-Fr 07:00-15:00'}},
  {type:'node',id:8,lat:35.00500,lon:-78.32000,tags:{name:'Synthetic Barber',shop:'hairdresser'}},
]};
const PARCEL={features:[{attributes:{ownname:'QUILL TESSA M',ownname2:'',siteadd:'1 FICTIONAL ST',mailadd:'1 FICTIONAL ST',cntyname:'Sampson'}}]};
async function open(b){
  const page=await b.newPage({viewport:{width:390,height:844}}), errors=[], sent=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(R+'index.html','utf8')});
    const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);if(v&&fs.existsSync(R+v[1]))return r.fulfill({contentType:v[1].endsWith('.js')?'text/javascript':'text/css',body:fs.readFileSync(R+v[1])});
    if(/overpass|interpreter/.test(u.href)){ sent.push(decodeURIComponent(r.request().postData()||'')); return r.fulfill({contentType:'application/json',body:JSON.stringify(OSM)}); }
    if(/nconemap/.test(u.href)){ sent.push(u.href); return r.fulfill({contentType:'application/json',body:JSON.stringify(PARCEL)}); }
    return r.abort();});
  await page.goto('https://fieldmind.test/');await page.waitForFunction(()=>Store.mode==='local');
  return {page,errors,sent};
}
test('a known owner fills in after three letters, and the role comes with it',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {page,errors,sent}=await open(b);
    await page.evaluate(()=>{ startReal();
      S.accounts.s={id:'s',name:'Quill Synthetic Cafe',addr:'1 Fictional St',city:'Clinton',list:'approved'}; note('s').geo={lat:35,lng:-78.33};
      note('s').brief={schemaVersion:2, profile:{owner:{status:'found',value:'Marisol Synthetic (owner)'}}, decision:{route:'unknown'}};
      render(); openVisit('s',{result:'followup'}); });
    await page.waitForSelector('#dmName');
    await page.waitForFunction(()=>_parcelSeen.size && [..._parcelSeen.values()][0]);
    await page.click('#dmName');
    assert.match(await page.textContent('.name-assist'),/Marisol Synthetic.*Owner/,'known names are offered before typing');
    await page.keyboard.type('Mar');
    assert.equal(await page.inputValue('#dmName'),'Marisol Synthetic','three letters in, the only match is finished for you');
    assert.equal(await page.inputValue('#dmRole'),'Owner','and its role comes with it');
    assert.match(await page.textContent('.name-assist'),/Owner · from the research brief/);
    await page.keyboard.type('k'); // keep typing a different name: the guess and its role step aside
    assert.equal(await page.inputValue('#dmName'),'Mark');
    assert.equal(await page.inputValue('#dmRole'),'');
    // The county record's owner (LAST FIRST M) is offered the way people say it; it shares the business's name.
    await page.fill('#dmName',''); await page.keyboard.type('Tes');
    assert.equal(await page.inputValue('#dmName'),'Tessa M Quill');
    assert.equal(await page.inputValue('#dmRole'),'Owner');
    // A role you typed yourself is never overwritten.
    await page.fill('#dmName',''); await page.fill('#dmRole','Manager'); await page.click('#dmName'); await page.keyboard.type('Mar');
    assert.equal(await page.inputValue('#dmRole'),'Manager');
    await page.keyboard.press('End'); if(await page.$('input[name="sub"]')) await page.click('input[name="sub"] + span >> nth=0'); await page.fill('#retDate','2030-01-08'); await page.click('[data-act="savevisit"]');
    await page.waitForFunction(()=>S.notes.s.dm?.name, null, {timeout:5000}).catch(async()=>{ throw Error('not saved: '+await page.evaluate(()=>document.querySelector('.toast,#toast')?.textContent)); });
    const dm=await page.evaluate(()=>S.notes.s.dm);
    assert.deepEqual([dm.name,dm.role],['Marisol Synthetic','Manager']);
    assert.ok(sent.every(x=>!/Quill|Marisol|Fictional/i.test(x)),'only the map spot is sent for the property record');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
test('Add business fills in from a pasted Google Maps share and from nearby listings',async()=>{
  const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const {page,errors,sent}=await open(b);
    await page.evaluate(()=>{ startReal(); render(); _gpsLast=[35,-78.33]; _fmMap?.setView([35,-78.33],15,{animate:false}); openAccountForm(null); });
    await page.waitForSelector('#aform');
    // Typing the name: matched against the listings around you, fetched once for the area.
    await page.click('#f_name'); await page.keyboard.type('synth bak');
    await page.waitForSelector('[data-pick="0"]');
    assert.match(await page.textContent('#placeFill'),/Synthetic Bakery Co.*12 Fictional Ave/);
    const osmAsks=()=>sent.filter(x=>/overpass|interpreter|out:json/.test(x)).length, asked=osmAsks();
    assert.ok(asked>=1 && asked<=4,'the area is asked for in a few fixed squares');
    await page.keyboard.type('e'); await page.waitForTimeout(400);
    assert.equal(osmAsks(),asked,'each letter is matched on the phone; the area is not asked for again');
    await page.click('[data-pick="0"]');
    assert.equal(await page.inputValue('#f_addr'),'12 Fictional Ave');
    assert.equal(await page.inputValue('#f_zip'),'28328');
    assert.equal(await page.inputValue('#f_phone'),'(910) 555-0177');
    await page.click('[data-act="saveacct"]');
    await page.waitForFunction(()=>Object.values(S.accounts).some(a=>a.name==='Synthetic Bakery Co'));
    const saved=await page.evaluate(()=>{ const a=Object.values(S.accounts).find(a=>a.name==='Synthetic Bakery Co'); return {a, h:S.notes[a.id]?.postedHours}; });
    assert.equal(saved.a.website,'https://bakery.example.test/');
    assert.equal(saved.a.publicContact,true);
    assert.equal(saved.h?.close_by_day?.mon,'15:00','posted hours come along from the same listing');
    // Pasting what Google Maps shares fills the form without sending anything.
    const before=sent.length;
    await page.evaluate(()=>openAccountForm(null)); await page.waitForSelector('#aform');
    await page.evaluate(()=>{ const dt=new DataTransfer(); dt.setData('text/plain','Synthetic Shoe Repair\n45 Imaginary Rd, Clinton, NC 28328\n(910) 555-0199\nhttps://maps.app.goo.gl/SyntheticExample');
      document.querySelector('#f_name').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true})); });
    assert.equal(await page.inputValue('#f_name'),'Synthetic Shoe Repair');
    assert.equal(await page.inputValue('#f_addr'),'45 Imaginary Rd');
    assert.equal(await page.inputValue('#f_city'),'Clinton');
    assert.equal(await page.inputValue('#f_phone'),'(910) 555-0199');
    assert.equal(sent.length,before,'reading a pasted place sends nothing');
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
});
