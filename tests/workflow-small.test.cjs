// Small workflow upgrades: a first stop on Today when nothing is booked, Come back grouped by day,
// and batched local saves. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
function fresh(){ const a=app(); a.run(`startReal(); Store.saveMeta=async()=>true; render=()=>{};
  var mk=(id,lat,lon,extra={})=>{ S.accounts[id]={id,name:id+" Fiction Co",addr:id+" Fiction Ln",city:"Raleigh",list:"approved",pin:{lat,lon},...extra}; };`); return a; }

test('nothing booked: Today leads with the closest stop not yet knocked, and today\'s plan wins',()=>{
  const a=fresh();
  a.run('mk("far",35.90,-78.60); mk("near",35.7801,-78.6401); mk("held",35.7800,-78.6400,{suppressed:true}); _gpsLast=[35.78,-78.64];');
  assert.equal(a.run('nextUpToday()'), null, 'no comebacks or saved stops');
  const f=JSON.parse(a.run('JSON.stringify(firstStopToday())'));
  assert.equal(f.id, 'near', 'the held stop next to you is skipped');
  assert.match(f.why, /^Closest to knock/);
  a.run('S.meta.planned={[todayStr()]:["far","near"]}');
  assert.deepEqual(JSON.parse(a.run('JSON.stringify(firstStopToday())')), {id:'far', why:"On today's plan"});
  a.run('S.notes.far={visits:[{id:"v1",at:new Date().toISOString(),result:"not_interested"}]}');
  assert.equal(a.run('firstStopToday().id'), 'near', 'a stop knocked today drops off the plan');
  a.run('UI.tab="today"; UI.todayPage="day"');
  const h=a.run('viewToday()');
  assert.match(h, /Next up · On today&#39;s plan|Next up · On today's plan/);
  assert.doesNotMatch(h, /Nothing booked yet/);
});

test('nothing to knock: no filler card takes the space',()=>{
  const a=fresh();
  a.run('mk("x",35.78,-78.64,{suppressed:true}); UI.tab="today"; UI.todayPage="day"');
  assert.equal(a.run('firstStopToday()'), null);
  const h=a.run('viewToday()');
  assert.doesNotMatch(h, /Nothing booked yet|next-up/);
  assert.match(h, /class="tstrip"/,'the day still reads in one row');
});

test('Come back is grouped by day: overdue, today, tomorrow, the week by name, then later',()=>{
  const a=fresh();
  a.run(`mk("o",35.78,-78.64); mk("t",35.78,-78.64); mk("m",35.78,-78.64); mk("w",35.78,-78.64); mk("l",35.78,-78.64);
    const set=(id,d,extra={})=>S.notes[id]={ret:{date:addDays(todayStr(),d),kind:"vague",...extra}};
    set("o",-2); set("t",0,{time:"14:00"}); set("m",1); set("w",3); set("l",20);`);
  const h=a.run('followUps()');
  const heads=[...h.matchAll(/<h2>([^<]+)<\/h2>/g)].map(m=>m[1]);
  const wd=a.run('new Date(addDays(todayStr(),3)+"T12:00:00").toLocaleDateString("en-US",{weekday:"long"})');
  assert.deepEqual(heads, ['Overdue','Today','Tomorrow',wd,'Later']);
  assert.match(h, /2:00 PM/, 'a timed comeback under Today leads with its time');
  assert.doesNotMatch(h, />Today · 2:00 PM</, 'the heading says Today once');
});

test('taking many stops back writes the local copy once, not once per stop',async()=>{
  const a=fresh();
  a.run(`var writes=0; Store.saveLocal=()=>{ writes++; return true; };
    for(let i=0;i<30;i++){ mk("s"+i,35.78,-78.64); S.notes["s"+i]={visits:[]}; }`);
  await a.run('Store.deleteNotes(Object.keys(S.notes))');
  assert.equal(a.run('writes'), 1);
  a.run('writes=0');
  await a.run('Store.saveNotes(Object.keys(S.accounts))');
  assert.equal(a.run('writes'), 1);
});
