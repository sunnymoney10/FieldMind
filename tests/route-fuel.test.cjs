// Fuel-smart routing: shortest order, stops not worth the drive left off, go-backs and installs kept in their windows. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('route order is within 2% of the best possible order on small days',()=>{
  const a=app(); a.run('startReal()');
  const r=JSON.parse(a.run(`(()=>{ let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647; let worst=0, tot=0, opt=0;
    const len=(st,o)=>pathMiles(st,o.map(s=>s.ll));
    const perms=a=>a.length<=1?[a]:a.flatMap((x,i)=>perms([...a.slice(0,i),...a.slice(i+1)]).map(p=>[x,...p]));
    for(let t=0;t<40;t++){ const st=[35.78+rnd()*.1,-78.64+rnd()*.1], stops=Array.from({length:7},(_,i)=>({id:"s"+i, ll:[35.78+rnd()*.1,-78.64+rnd()*.1]}));
      const by=Object.fromEntries(stops.map(s=>[s.id,s])); const got=len(st, planRoute(st, stops.map(s=>({...s}))).map(id=>by[id]));
      const best=Math.min(...perms(stops).map(p=>len(st,p))); worst=Math.max(worst, got/best); tot+=got; opt+=best; }
    return JSON.stringify({worst, avg:tot/opt}); })()`));
  assert.ok(r.avg<1.02, 'average '+r.avg); assert.ok(r.worst<1.12, 'worst '+r.worst);
});
test('a lone stop far off the route is left off; a cluster out there is kept; commitments always stay',()=>{
  const a=app();
  a.run(`startReal(); const mk=(id,lat,lon)=>S.accounts[id]={id,name:id,addr:id+" Fiction Ln",list:"approved",pin:{lat,lon}};
    mk("a",35.780,-78.640); mk("b",35.781,-78.641); mk("c",35.782,-78.642); mk("far",35.900,-78.640);
    mk("d",35.783,-78.643); mk("e",35.784,-78.644);`);
  let r=JSON.parse(a.run('JSON.stringify(pruneDetours([35.779,-78.639], ["a","b","far","c","d","e"]))'));
  assert.deepEqual(r.ids,['a','b','c','d','e']); assert.equal(r.skipped[0].id,'far'); assert.ok(r.skipped[0].mi>15);
  r=JSON.parse(a.run('JSON.stringify(pruneDetours([35.779,-78.639], ["a","b","far","c","d","e"], new Set(["far"])))'));
  assert.equal(r.skipped.length,0,'a go-back out there stays');
  a.run('mk("far2",35.9005,-78.6405); mk("far3",35.901,-78.641)');
  r=JSON.parse(a.run('JSON.stringify(pruneDetours([35.779,-78.639], ["a","b","c","d","e","far","far2","far3"], new Set(), 4))'));
  assert.ok(r.ids.includes('far2'), 'three stops out there together are worth the trip at the end of the day: '+JSON.stringify(r));
  a.run('S.meta.mpg=20; S.meta.gas=3');
  assert.match(a.run('fuelText(40)'),/40 mi · about \$6\.00 in gas/);
});
test('go-backs and installs today become commitments with their windows',()=>{
  const a=app();
  a.run(`startReal(); const mk=(id,lat,lon)=>S.accounts[id]={id,name:id,addr:id+" Fiction Ln",list:"approved",pin:{lat,lon}};
    mk("g",35.78,-78.64); mk("o",35.79,-78.65); mk("i",35.80,-78.66); mk("later",35.81,-78.67);
    S.notes.g={ret:{date:todayStr(),time:"15:00",status:"pending"}};
    S.notes.o={ret:{date:addDays(todayStr(),-2),status:"pending"}};
    S.notes.i={enroll:{stage:"install_scheduled",install:todayStr(),installWindow:"mid",history:[]}};
    S.notes.later={ret:{date:addDays(todayStr(),3),status:"pending"}};`);
  assert.ok(!JSON.parse(a.run('JSON.stringify(routeCommitments().map(x=>x.id))')).includes('i'),'installs are asked about first, not added on their own');
  assert.equal(a.run('installsOn().join()'),'i');
  a.run('UI.addInstalls=todayStr()');
  const c=JSON.parse(a.run('JSON.stringify(routeCommitments())'));
  const by=Object.fromEntries(c.map(x=>[x.id,x]));
  assert.deepEqual(Object.keys(by).sort(),['g','i','o']);
  assert.equal(by.g.open,14*60+45); assert.equal(by.g.close,15*60+30);
  assert.equal(by.o.open,null); assert.equal(by.o.when,'overdue');
  assert.equal(by.i.open,11*60); assert.equal(by.i.close,14*60);
  a.run('UI.addInstalls=null; S.meta.routeInstalls="always"');
  assert.ok(JSON.parse(a.run('JSON.stringify(routeCommitments().map(x=>x.id))')).includes('i'),'Always add puts them on');
  a.run('S.meta.routeInstalls="never"');
  assert.ok(!JSON.parse(a.run('JSON.stringify(routeCommitments().map(x=>x.id))')).includes('i'),'installs can be left off in Settings');
});
test('a day of installs routes window by window',()=>{
  const a=app();
  a.run(`startReal(); const mk=(id,lat,lon,w)=>{ S.accounts[id]={id,name:id,addr:id+" Fiction Ln",list:"approved",pin:{lat,lon}}; S.notes[id]={enroll:{stage:"install_scheduled",install:"2099-05-04",installWindow:w,history:[]}}; };
    mk("pm1",35.780,-78.640,"pm"); mk("am1",35.900,-78.640,"am"); mk("mid1",35.700,-78.640,"mid"); mk("am2",35.901,-78.641,"am"); mk("other",35.78,-78.64,"am"); S.notes.other.enroll.install="2099-05-05";`);
  const ids=JSON.parse(a.run('JSON.stringify(installDayRoute("2099-05-04", [35.78,-78.64]))'));
  assert.deepEqual(ids.slice(0,2).sort(),['am1','am2']); assert.deepEqual(ids.slice(2),['mid1','pm1']);
});
test('days in plain words, and "route my installs friday"',()=>{
  const a=app(); a.run('startReal()');
  const now='new Date(2026,11,9,10)'; // a Wednesday
  assert.equal(a.run(`parseDay("tomorrow",${now})`),'2026-12-10');
  assert.equal(a.run(`parseDay("friday",${now})`),'2026-12-11');
  assert.equal(a.run(`parseDay("dec 16",${now})`),'2026-12-16');
  assert.equal(a.run(`parseDay("jan 3",${now})`),'2027-01-03');
  assert.equal(a.run(`parseDay("12/16",${now})`),'2026-12-16');
  assert.equal(a.run(`parseDay("pizza",${now})`),'');
  assert.match(a.run('parseCommand("route my installs tomorrow")?.label'),/^Route installs on /);
  assert.match(a.run('parseCommand("route installs")?.label'),/next install day/);
});
test('a far stop that may hold 3+ thermostats stays; a small one goes, and each skip says why',()=>{
  const a=app();
  a.run(`startReal(); const mk=(id,lat,lon,x={})=>S.accounts[id]={id,name:id,addr:id+" Fiction Ln",list:"approved",pin:{lat,lon},...x};
    mk("a",35.780,-78.640); mk("b",35.781,-78.641); mk("c",35.782,-78.642);
    mk("church",35.860,-78.640,{name:"Grace Fellowship Church"}); mk("nails",35.700,-78.640,{name:"Synthetic Nails"});
    mk("counted",35.780,-78.740); S.notes.counted={equip:{thermostats:4}};
    mk("small",35.780,-78.540); S.notes.small={equip:{thermostats:1}};`);
  const r=JSON.parse(a.run('JSON.stringify(pruneDetours([35.779,-78.639], planRoute([35.779,-78.639], ["a","church","b","nails","counted","c","small"].map(id=>({id,ll:geoOf(id)})))))'));
  assert.ok(r.ids.includes('church'),'a church can hold 2-15 thermostats: kept however far');
  assert.ok(r.ids.includes('counted'),'4 counted on site: kept');
  const sk=Object.fromEntries(r.skipped.map(x=>[x.id,x]));
  assert.deepEqual(Object.keys(sk).sort(),['nails','small']);
  assert.equal(sk.nails.dev,null); assert.deepEqual(sk.small.dev,{low:1,high:1,basis:'counted'});
  assert.equal(a.run('devicePotential("church").basis'),'type');
  a.run('S.notes.nails={brief:{thermostats:{low:2,high:3,status:"inferred"}}}');
  assert.ok(JSON.parse(a.run('JSON.stringify(pruneDetours([35.779,-78.639], ["a","b","nails","c"]).ids)')).includes('nails'),'a research estimate of 2-3 is enough to keep it');
  const why=JSON.parse(a.run('JSON.stringify(routeSkips(pruneDetours([35.779,-78.639], ["a","b","c","small"]).skipped))'));
  assert.match(a.run(`skipReason(${JSON.stringify(why.skipWhy.small)})`),/^Adds \d+(\.\d)? mi · 1 thermostat counted$/);
});
test('a stop closed by the time you would get there is left off and never counted',()=>{
  const a=app();
  a.run(`startReal(); const mk=(id,lat,lon)=>S.accounts[id]={id,name:id,addr:id+" Fiction Ln",list:"approved",pin:{lat,lon}};
    mk("open",35.780,-78.640); mk("shuts",35.790,-78.640); mk("late",35.800,-78.640); mk("unknown",35.801,-78.640);
    const all=d=>Object.fromEntries(WEEKDAYS.map(x=>[x,d]));
    S.notes.open={siteSchedule:{days:all({open:"08:00",close:"18:00"})}};
    S.notes.shuts={siteSchedule:{days:all({open:"08:00",close:"10:05"})}};
    S.notes.late={siteSchedule:{days:all({open:"13:00",close:"18:00"})}};`);
  const st=a.run('JSON.stringify(["open","shuts","late","unknown"].map(id=>({id,ll:geoOf(id)})))');
  const d=JSON.parse(a.run(`JSON.stringify(fitDay([35.779,-78.640], ${st}, new Set(), {startMin:600, door:10, date:"2026-12-10"}))`));
  assert.deepEqual(d.ids,['open','unknown'],'hours not known still fit; closed and not-yet-open do not');
  const by=Object.fromEntries(d.closed.map(x=>[x.id,x]));
  assert.equal(by.shuts.close,605); assert.equal(by.late.open,780);
  const r=JSON.parse(a.run(`JSON.stringify(routeSkips([], ${JSON.stringify(d.closed)}))`));
  assert.equal(a.run(`skippedPotential(${JSON.stringify(r)}).high`),0,'closed doors are not potential');
  assert.match(a.run(`skipReason(${JSON.stringify(r.skipWhy.shuts)})`),/^Closes 10:05 AM · you'd get there about 10:\d\d AM$/);
  assert.deepEqual(JSON.parse(a.run(`JSON.stringify(fitDay([35.779,-78.640], ${st}, new Set(["shuts"]), {startMin:600, door:10, date:"2026-12-10"}).ids)`)).slice(0,2),['open','shuts'],'a go-back stays whatever the hours');
  assert.equal(a.run('routeStartMin(new Date(2026,11,10,7))'),540); assert.equal(a.run('routeStartMin(new Date(2026,11,10,19))'),null);
  assert.equal(a.run('(delete S.meta.dayEnd, routeStartMin(new Date(2026,11,10,18)))'),1080,'the day runs to the 7 PM field cutoff goals plan to, not 5 PM');
  assert.equal(a.run('(delete S.meta.dayEnd, dayMinutesLeft(new Date(2026,11,10,17)))'),120,'5 PM leaves two hours of knocking');
});
