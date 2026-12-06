// Pulling a list by kind and hours, routing it by when places are open (synthetic data only).
const test=require('node:test');
const assert=require('node:assert/strict');
const {app}=require('./harness.cjs');

const q=(a,s)=>JSON.parse(a.run(`(()=>{const o=parseMapQuery(${JSON.stringify(s)}); return JSON.stringify({kind:o.kind, local:o.local, cat:o.cat?.k||"", sub:o.sub?.label||"", at:o.at||"", closeBy:o.closeBy||"", day:o.day??null, named:!!o.named, where:o.where})})()`));

test('search reads kind, local, and time words',()=>{
  const a=app();
  assert.deepEqual(q(a,'locally owned nail salons'),{kind:'biz',local:true,cat:'beauty',sub:'Nail salons',at:'',closeBy:'',day:null,named:false,where:''});
  const b=q(a,"barbershops open at 1 o'clock today"); assert.equal(b.cat,'beauty'); assert.equal(b.sub,'Barbershops'); assert.equal(b.at,'13:00');
  const c=q(a,'local businesses that close by 3 in 27601'); assert.equal(c.closeBy,'15:00'); assert.equal(c.where,'27601'); assert.equal(c.local,true);
  assert.equal(q(a,'smoke shops near me').sub,'Smoke and vape shops');
  assert.equal(q(a,'nail salons open tomorrow').day,1);
  assert.equal(q(a,'coffee shops open at 9:30 am').at,'09:30');
  assert.equal(q(a,'star beauty world').named,true,'a business name is still looked up by name');
});

test('hours: next open day, open-at and close-by fits',()=>{
  const a=app();
  a.run(`globalThis.H={open_by_day:{mon:"09:00",tue:"09:00",wed:"09:00",thu:"09:00",fri:"09:00"}, close_by_day:{sun:null,sat:null,mon:"14:30",tue:"14:30",wed:"14:30",thu:"14:30",fri:"14:30"}}`);
  const sat=`new Date(2030,0,5,10,0)`, mon=`new Date(2030,0,7,10,0)`, monLate=`new Date(2030,0,7,16,0)`;
  assert.equal(a.run(`openStatusLine(H,${sat}).t`),'Closed today · Open Monday 9 AM–2:30 PM');
  assert.equal(a.run(`openStatusLine(H,${mon}).t`),'Open · Closes 2:30 PM');
  assert.equal(a.run(`openStatusLine(H,${monLate}).t`),'Closed for today · Open tomorrow 9 AM–2:30 PM');
  assert.equal(a.run(`openStatusLine(H,new Date(2030,0,7,7,0)).t`),'Closed · Opens 9 AM today');
  assert.equal(a.run(`hoursFit(H,{day:0,at:"13:00"},${mon})`),'yes');
  assert.equal(a.run(`hoursFit(H,{day:0,at:"15:00"},${mon})`),'no');
  assert.equal(a.run(`hoursFit(H,{day:0,closeBy:"15:00"},${mon})`),'yes');
  assert.equal(a.run(`hoursFit(H,{day:0,closeBy:"14:00"},${mon})`),'no');
  assert.equal(a.run(`hoursFit(H,{day:0},${sat})`),'no','closed on Saturday');
  assert.equal(a.run(`hoursFit(H,{day:2},${sat})`),'yes','open Monday');
  assert.equal(a.run(`hoursFit(H,{day:0},${monLate})`),'no','already closed today');
  assert.equal(a.run(`hoursFit(null,{day:0,at:"13:00"},${mon})`),'unknown');
});

test('a timed route reaches places before they close',()=>{
  const a=app();
  // Three synthetic stops along a street. The far one closes at 10:30; the near ones are open all day.
  a.run(`globalThis.T=[{id:'near',ll:[35.700,-78.6],open:540,close:1080},{id:'mid',ll:[35.705,-78.6],open:540,close:1080},{id:'far',ll:[35.760,-78.6],open:540,close:630}]`);
  const timed=a.run(`planTimedRoute([35.699,-78.6], T, 600)`);
  assert.equal(timed[0],'far','the one closing soon comes first');
  assert.equal(new Set(timed).size,3);
  const late=a.run(`planTimedRoute([35.699,-78.6], T, 700)`);
  assert.equal(late[late.length-1],'far','one that will be closed goes last');
  assert.deepEqual([...a.run(`planTimedRoute([35.699,-78.6], T.map(s=>({...s,open:null,close:null})), 600)`)],['near','mid','far'],'no hours: plain nearest route');
});

test('the rep\'s own number survives only as a rep-entered contact',()=>{
  const a=app();
  const kept=a.run(`redactAccount({id:'x',name:'Synthetic Shop',myPhone:'919-555-0100',myPhoneFrom:'owner',publicContact:true,website:'https://example.test'})`);
  assert.equal(kept.myPhone,'919-555-0100'); assert.equal(kept.myPhoneFrom,'owner'); assert.equal(kept.website,'https://example.test');
  const dropped=a.run(`redactAccount({id:'x',name:'Synthetic Shop',myPhone:'919-555-0100',website:'javascript:alert(1)'})`);
  assert.equal(dropped.myPhone,undefined,'a number that arrived without the rep confirming it is dropped');
  assert.equal(dropped.website,undefined);
});

test('new businesses and owner-vs-tenant',()=>{
  const a=app();
  assert.equal(JSON.parse(a.run(`JSON.stringify(parseMapQuery("new nail salons"))`)).newer,true);
  const now='new Date(2030,5,1)';
  assert.equal(a.run(`bizNewish({start_date:"2030-02"},null,${now})`),true);
  assert.equal(a.run(`bizNewish({start_date:"2012"},{version:1,timestamp:"2030-05-01T00:00:00Z"},${now})`),false,'an old opening date wins');
  assert.equal(a.run(`bizNewish({},{version:1,timestamp:"2030-03-01T00:00:00Z"},${now})`),true);
  assert.equal(a.run(`bizNewish({},{version:9,timestamp:"2030-03-01T00:00:00Z"},${now})`),false,'edited many times: been around');
  assert.equal(a.run(`ownerRelation("Synthetic Bakery",{ownname:"SYNTHETIC BAKERY PROPERTIES LLC",mailadd:"9 OTHER RD",siteadd:"1 EXAMPLE ST"}).k`),'owner');
  const t=JSON.parse(a.run(`JSON.stringify(ownerRelation("Synthetic Bakery",{ownname:"EXAMPLE HOLDINGS LLC",mailadd:"9 OTHER RD",siteadd:"1 EXAMPLE ST"}))`));
  assert.equal(t.k,'tenant'); assert.match(t.s,/EXAMPLE HOLDINGS LLC/);
  assert.equal(a.run(`ownerRelation("Synthetic Bakery",{}).k`),'unknown');
});

test('Sampson County parcels link to the county card with heat and A/C',()=>{
  const a=app();
  const c=JSON.parse(a.run(`JSON.stringify(countyCardLink({cntyname:"Sampson",parno:"2405.10-26-8092",altparno:"12000206001"}))`));
  assert.equal(c.href,'https://sampsonlandrecords.com/PT/Datalets/Datalet.aspx?UseSearch=no&pin=12000206001');
  assert.match(JSON.parse(a.run(`JSON.stringify(countyCardLink({cntyname:"SAMPSON",parno:"x"}))`)).href,/commonsearch/);
  assert.equal(a.run(`countyCardLink({cntyname:"Wake",parno:"1"})`),null);
});

test('open at means open at that time: an 8 AM opener counts for open at 10; a late opener or a past-midnight closer is handled',()=>{
  const a=app(), mon=`new Date(2030,0,7,7,0)`;
  const fit=(o,c,f)=>a.run(`hoursFit({open_by_day:{mon:${JSON.stringify(o)}},close_by_day:{mon:${JSON.stringify(c)}}},${JSON.stringify(f)},${mon})`);
  assert.equal(fit('08:00','17:00',{day:0,at:'10:00'}),'yes','opened at 8, still open at 10');
  assert.equal(fit('11:00','19:00',{day:0,at:'10:00'}),'no','not open yet at 10');
  assert.equal(fit('06:00','10:00',{day:0,at:'10:00'}),'no','closes right at 10');
  assert.equal(fit('18:00','02:00',{day:0,at:'22:00'}),'yes','open past midnight');
  assert.equal(fit('18:00','02:00',{day:0,closeBy:'18:00'}),'no','a past-midnight closer does not close by 6');
});
