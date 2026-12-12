const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {app,html}=require('./harness.cjs');

test('geoDist returns miles and is symmetric',()=>{
  const a=app();
  const d=a.run('geoDist([35.7796,-78.6382],[35.9940,-78.8986])'); // Raleigh → Durham, synthetic points
  assert.ok(d>19 && d<23, String(d));
  assert.equal(a.run('geoDist([35,-78],[36,-79])').toFixed(6), a.run('geoDist([36,-79],[35,-78])').toFixed(6));
  assert.equal(a.run('geoDist([35,-78],[35,-78])'),0);
});

test('planRoute visits every stop once and beats a scrambled order',()=>{
  const a=app();
  // 12 synthetic stops along a line, given in scrambled order
  a.run(`globalThis.stops=[7,2,11,0,5,9,1,10,3,8,4,6].map(i=>({id:'s'+i, ll:[35.7+i*0.002,-78.6]}));`);
  const ids=a.run(`planRoute([35.699,-78.6], stops)`);
  assert.equal(ids.length,12);
  assert.equal(new Set(ids).size,12);
  assert.deepEqual([...ids], Array.from({length:12},(_,i)=>'s'+i), 'walks the street in order from the start');
  const planned=a.run(`pathMiles([35.699,-78.6], planRoute([35.699,-78.6], stops).map(id=>stops.find(s=>s.id===id).ll))`);
  const scrambled=a.run(`pathMiles([35.699,-78.6], stops.map(s=>s.ll))`);
  assert.ok(planned<scrambled/3, `${planned} vs ${scrambled}`);
});

test('planRoute works without a GPS start and with tiny inputs',()=>{
  const a=app();
  assert.deepEqual([...a.run('planRoute(null,[])')],[]);
  assert.deepEqual([...a.run("planRoute(null,[{id:'a',ll:[35,-78]}])")],['a']);
  const ids=a.run("planRoute(null,[{id:'a',ll:[35,-78]},{id:'c',ll:[35.02,-78]},{id:'b',ll:[35.01,-78]}])");
  assert.deepEqual([...ids],['a','b','c'],'first stop anchors the route');
});

test('pointInPolygon handles inside, outside and concave shapes',()=>{
  const a=app();
  a.run(`globalThis.sq=[[35,-79],[35,-78],[36,-78],[36,-79]]; globalThis.L_=[[0,0],[0,2],[1,2],[1,1],[2,1],[2,0]];`);
  assert.equal(a.run('pointInPolygon([35.5,-78.5],sq)'),true);
  assert.equal(a.run('pointInPolygon([36.5,-78.5],sq)'),false);
  assert.equal(a.run('pointInPolygon([0.5,1.5],L_)'),true);
  assert.equal(a.run('pointInPolygon([1.5,1.5],L_)'),false,'the notch of an L shape is outside');
});

test('gridClusters groups nearby screen points and keeps every id',()=>{
  const a=app();
  const out=a.run(`gridClusters([{id:'a',x:1,y:1},{id:'b',x:10,y:12},{id:'c',x:30,y:20},{id:'d',x:500,y:500}],56)`);
  assert.equal(out.length,2);
  assert.deepEqual(JSON.parse(JSON.stringify(out.flatMap(c=>[...c.ids]))).sort(),['a','b','c','d']);
  const big=out.find(c=>c.ids.length===3);
  assert.ok(Math.abs(big.x-41/3)<1e-9 && Math.abs(big.y-11)<1e-9);
});

test('territories count only geocoded stops inside and report progress',()=>{
  const a=app();
  a.run(`S.accounts={};S.notes={};S.meta={territories:[]};
    for(const [id,lat,lng,addr] of [['p1',35.5,-78.5,'10 Oak St'],['p2',35.6,-78.4,'20 Oak St'],['p3',40,-70,'1 Far Rd'],['p4',35.55,-78.45,'30 Elm St']]){
      S.accounts[id]={id,name:'Synthetic '+id,addr}; if(id!=='p4') note(id).geo={lat,lng};
    }
    note('p1').visits.push({id:'v',at:new Date().toISOString(),result:'optin',sub:'',gates:[]});
    globalThis.T={id:'t',name:'x',pts:[[35,-79],[35,-78],[36,-78],[36,-79]]};`);
  assert.deepEqual([...a.run('territoryIds(T)')].sort(),['p1','p2']);
  const pr=a.run('territoryProgress(T)');
  assert.equal(pr.total,2); assert.equal(pr.worked,1); assert.equal(pr.enrolled,1); assert.equal(pr.pct,50);
  assert.equal(a.run('territoryName(T.pts)'),'Oak St area');
});

test('route candidates exclude suppressed, enrolled, closed and already-worked stops',()=>{
  const a=app();
  a.run(`S.accounts={};S.notes={};
    for(const id of ['ok','sup','enr','today','nogeo']){ S.accounts[id]={id,name:'Synthetic '+id,addr:'1 Main St'}; if(id!=='nogeo') note(id).geo={lat:35,lng:-78}; }
    S.accounts.sup.suppressed=true;
    note('enr').visits.push({id:'1',at:'2020-01-01T12:00:00Z',result:'optin',sub:'',gates:[]});
    note('today').visits.push({id:'2',at:new Date().toISOString(),result:'dm_absent',sub:'nobody',gates:[]});`);
  const c=id=>a.run(`routeCandidate('${id}')`);
  assert.equal(c('sup'),false); assert.equal(c('enr'),false); assert.equal(c('today'),false); assert.equal(c('nogeo'),false);
  assert.equal(c('ok'), a.run(`stopHours('ok').rank<=3`));
  // Told to come back on a later day: off today's route until then.
  a.run(`S.accounts.later={id:'later',name:'Synthetic later',addr:'2 Main St'}; note('later').geo={lat:35,lng:-78};
    note('later').visits.push({id:'3',at:'2020-01-01T12:00:00Z',result:'followup',sub:'',gates:[]});
    const d=new Date(); d.setDate(d.getDate()+3); note('later').ret={date:todayStr(d)};`);
  assert.equal(c('later'),false);
});

test('map loads vendored Leaflet first; only OpenFreeMap and public-domain aerials are kept offline',()=>{
  const vendor=path.join(__dirname,'../vendor/leaflet');
  for(const f of ['leaflet.js','leaflet.css','LICENSE','SOURCE.md']) assert.ok(fs.existsSync(path.join(vendor,f)),f);
  assert.ok(html.indexOf('"vendor/leaflet/leaflet.js"') < html.indexOf('"https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"'),'local copy is tried before the CDN');
  const sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
  const rules=new Function(sw.match(/const MAP_RULES = (\[[\s\S]*?\]);/)[0]+';return MAP_RULES;')();
  const kept=u=>rules.some(r=>r.test(new URL(u)));
  assert.ok(kept('https://tiles.openfreemap.org/planet/20261201/14/4600/6500.pbf'));
  assert.ok(kept('https://services.nconemap.gov/secure/rest/services/Imagery/Orthoimagery_Latest_cached/ImageServer/tile/16/1/2'));
  for(const u of ['https://tile.openstreetmap.org/1/2/3.png','https://nominatim.openstreetmap.org/search?q=x','https://services.nconemap.gov/secure/rest/services/NC1Map_Parcels/MapServer/1/query','https://overpass-api.de/api/interpreter','https://eyvwbxfudthqaahclxrj.supabase.co/rest/v1/x'])
    assert.ok(!kept(u), u+' is never stored');
  assert.doesNotMatch(sw.replace(/\/\*[\s\S]*?\*\//g,''),/tile\.openstreetmap|nominatim/i,'no OSM tile or geocoder caching');
});

test('quick disposition refuses suppressed stops and records only explicit or unknown detail',async()=>{
  const a=app();
  a.run(`S.demo=true;S.accounts={x:{id:'x',name:'Synthetic',addr:'1 Main St'},s:{id:'s',name:'Synthetic 2',addr:'2 Main St',suppressed:true}};S.notes={};globalThis.toasts=[];toast=m=>toasts.push(m);kcRender=()=>{};mapRefresh=()=>{};pulseAt=()=>{};Store.saveNote=async()=>true;`);
  await a.run(`logQuickDisposition('s','dm_absent')`);
  assert.equal(a.run(`(S.notes.s?.visits||[]).length`),0);
  await a.run(`logQuickDisposition('x','dm_absent')`);
  assert.equal(a.run(`(S.notes.x?.visits||[]).length`),0,'opening the card is not a visit');
  await a.run(`kcSave()`);
  assert.equal(a.run(`(S.notes.x?.visits||[]).length`),0,'Save waits until the rep says who they reached');
  assert.match(a.run(`toasts.at(-1)`),/Who did you reach/);
  await a.run(`KC.d.sub='nobody';kcSave()`);
  assert.equal(a.run(`S.notes.x.visits.length`),1);
  assert.equal(a.run(`S.notes.x.visits[0].result+'/'+S.notes.x.visits[0].sub`),'dm_absent/nobody');
  assert.equal(a.run(`S.notes.x.ret`),null);
  assert.equal(a.run(`S.notes.x.visits[0].minutes`),null);
});

test('shared quick log Undo restores follow-up and saved state; failed Undo preserves visit',async()=>{
  const a=app();
  a.set('structuredClone',structuredClone);
  a.run(`S.demo=true;S.accounts={x:{id:'x',name:'Synthetic',addr:'1 Main St'}};S.notes={};note('x').ret={date:'2030-01-02',kind:'vague'};note('x').today=true;toast=()=>{};kcRender=()=>{};mapRefresh=()=>{};pulseAt=()=>{};Store.saveNote=async()=>true;`);
  await a.run(`logQuickDisposition('x','not_interested');KC.d.sub='no_reason';kcSave()`);
  assert.equal(a.run(`S.notes.x.visits.length+'/'+S.notes.x.ret+'/'+S.notes.x.today`),'1/null/false');
  await a.run(`Store.saveNote=async()=>false;kcUndo()`);
  assert.equal(a.run(`S.notes.x.visits.length+'/'+S.notes.x.ret+'/'+S.notes.x.today`),'1/null/false');
  await a.run(`Store.saveNote=async()=>true;kcUndo()`);
  assert.equal(a.run(`S.notes.x.visits.length+'/'+S.notes.x.ret.date+'/'+S.notes.x.today`),'0/2030-01-02/true');
});

test('map search is an icon that opens a field, not a standing bar',()=>{
  assert.match(html,/data-tool="search"/);
  assert.match(html,/box\.hidden=!UI\.mapSearchOpen/);
  assert.match(html,/class="fm-cancel">Cancel</);
});

test('fonts are self-hosted: no Google Fonts request and every face file exists',()=>{
  assert.doesNotMatch(html,/fonts\.googleapis|fonts\.gstatic/);
  const faces=[...html.matchAll(/@font-face\{font-family:"([^"]+)";src:url\("([^"]+)"\)/g)];
  assert.deepEqual(faces.map(f=>f[1]).sort(),['Caveat','FieldMind Dots','IBM Plex Mono','Inter','Inter Display','Urbanist']);
  for(const [,,file] of faces){ assert.ok(fs.existsSync(path.join(__dirname,'..',file)),file); }
  for(const lic of ['LICENSE-Inter.txt','LICENSE-Caveat.txt','LICENSE-IBM-Plex.txt','LICENSE-urbanist.txt','LICENSE-fieldmind-dots.txt']) assert.ok(fs.existsSync(path.join(__dirname,'../vendor/fonts',lic)),lic);
  const sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
  for(const [,,file] of faces) assert.ok(sw.includes('./'+file),'service worker caches '+file);
});

test('long route lists draw the first 200 stops and offer the rest',()=>{
  const a=app();
  a.run(`S.demo=false;S.accounts={};S.notes={};for(let i=0;i<250;i++){S.accounts['s'+i]={id:'s'+i,name:'Synthetic '+i,addr:(i+1)+' Oak St',ord:i};}
    UI.tab='route';UI.routeMode='list';UI.routeHoursFilter='all';UI.routeShowAll=false;`);
  const out=a.run('viewRoute()');
  assert.equal((out.match(/class="item"/g)||[]).length,200);
  assert.match(out,/Show all 250 stops/);
  a.run('UI.routeShowAll=true');
  assert.equal((a.run('viewRoute()').match(/class="item"/g)||[]).length,250);
});

test('a day route keeps the nearest 60 open stops',()=>{
  const a=app();
  a.run(`globalThis.c=Array.from({length:150},(_,i)=>({id:'r'+i,ll:[35+i*0.001,-78]}));`);
  assert.equal(a.run('ROUTE_MAX'),60);
  assert.equal(a.run('planRoute([34.999,-78], c.slice(0,ROUTE_MAX)).length'),60);
});

test('address search parses map-service results into street, city and ZIP',()=>{
  const a=app();
  const r=a.run(`parsePlaces([{lat:'35.1',lon:'-78.3',display_name:'100, Example Road, Sample Town, NC, 28000, United States',name:'',address:{house_number:'100',road:'Example Road',town:'Sample Town',postcode:'28000-1234',state:'North Carolina'}},
    {lat:'x',lon:'1'}, {lat:'35.2',lon:'-78.4',name:'Synthetic Diner',address:{road:'Main St',city:'Sample City'}}])`);
  assert.equal(r.length,2,'bad coordinates are dropped');
  assert.equal(r[0].street,'100 Example Road'); assert.equal(r[0].city,'Sample Town'); assert.equal(r[0].zip,'28000'); assert.equal(r[0].name,'');
  assert.equal(r[1].name,'Synthetic Diner'); assert.equal(r[1].city,'Sample City');
  assert.equal(a.run('parsePlaces(null).length'),0);
});

test('search on your list ranks name matches before address matches',()=>{
  const a=app();
  a.run(`S.accounts={a:{id:'a',name:'Oak Cafe',addr:'1 Elm St'},b:{id:'b',name:'Elm Bakery',addr:'2 Oak Ave'},c:{id:'c',name:'Cafe Oak',addr:'3 Pine St'},d:{id:'d',name:'Pine Shop',addr:'4 Pine St'}};`);
  assert.deepEqual(JSON.parse(a.run(`JSON.stringify(localMatches('oak'))`)),['a','c','b']);
  assert.deepEqual(JSON.parse(a.run(`JSON.stringify(localMatches('o'))`)),[],'one letter is not a search');
});

test('Google Maps links carry at most 3 waypoints and chain end to start',()=>{
  const a=app();
  const links=JSON.parse(a.run(`JSON.stringify(mapsLegLinks(['Base','S1','S2','S3','S4','S5','S6','Base']))`));
  assert.equal(links.length,2);
  const q=u=>Object.fromEntries(new URL(u).searchParams);
  assert.equal(q(links[0]).origin,'Base'); assert.equal(q(links[0]).destination,'S4'); assert.equal(q(links[0]).waypoints,'S1|S2|S3');
  assert.equal(q(links[1]).origin,'S4'); assert.equal(q(links[1]).destination,'Base'); assert.equal(q(links[1]).waypoints,'S5|S6');
  for(const u of links){ assert.ok(u.length<2048); assert.ok(q(u).waypoints.split('|').length<=3); }
  assert.equal(JSON.parse(a.run(`JSON.stringify(mapsLegLinks(['A','B']))`)).length,1);
});

test('install runs group pending enrollments by date, route from the base, and share no account data',()=>{
  const a=app();
  a.run(`S.accounts={};S.notes={};S.meta={installer:{name:'Synthetic Installer',place:'Sample Town, NC',ll:[35.0,-78.3]}};
    const mk=(id,lat,res,install,extra={})=>{ S.accounts[id]={id,name:'Synthetic '+id,addr:id+' Main St',city:'Sample City',zip:'28000',acct:'9999000'+id.length,contact:'Private Person',...extra}; if(lat) note(id).geo={lat,lng:-78.3}; note(id).visits.push({id:'v'+id,at:'2026-11-01T12:00:00Z',result:res,sub:'',gates:[],install,kw:3,level:'50'}); };
    mk('far',35.30,'optin','2030-01-08'); mk('near',35.05,'optin','2030-01-08'); mk('mid',35.15,'optin','2030-01-08');
    mk('nodate',35.1,'optin',''); mk('nomap',null,'optin','2030-01-08'); mk('past',35.1,'optin','2020-01-01'); mk('no',35.1,'not_interested','');
    mk('sup',35.1,'optin','2030-01-08',{suppressed:true});`);
  const runs=JSON.parse(a.run(`JSON.stringify(installRuns('2026-12-04'))`));
  assert.deepEqual(runs.map(r=>r.date),['2030-01-08',''],'dated runs first, unscheduled last');
  assert.deepEqual(runs[0].ids,['near','mid','far'],'ordered outward from the base');
  assert.deepEqual(runs[0].unplaced,['nomap']);
  assert.ok(runs[0].miles>40 && runs[0].miles<45, String(runs[0].miles));
  const text=a.run(`installRunText(installRuns('2026-12-04')[0])`);
  assert.match(text,/^Install run for Synthetic Installer · /);
  assert.match(text,/1\. Synthetic near — near Main St, Sample City, 28000 · 3 kW · 50% level/);
  assert.match(text,/Not on the map yet:\n- Synthetic nomap/);
  assert.match(text,/origin=Sample\+Town%2C\+NC|origin=Sample%20Town%2C%20NC/);
  assert.doesNotMatch(text,/9999000|Private Person/,'no account numbers or contact names');
  assert.doesNotMatch(text,/Synthetic (past|no|sup)\b/);
});

test('techs are a user setting, never a constant in this public repo',()=>{
  // A tech record is only ever built from the rep's own form input (or carried over from the older installer setting).
  const recs=[...html.matchAll(/\{id(?::"t1")?, name(?::[^,}]*)?, place(?::[^,}]*)?, ll(?::[^}]*)?\}/g)].map(m=>m[0]);
  assert.equal(recs.length,2,recs.join(' | '));
  assert.doesNotMatch(html,/name:\s*["'][A-Z][a-z]+ [A-Z][a-z]+["'],\s*place:/,'no named tech hard-coded');
});

test('stop geocoding drops suite and unit, which the free geocoder often fails on',async()=>{
  const a=app(); const seen=[];
  a.set('fetch',async u=>{ seen.push(new URL(u).searchParams.get('q')); return {ok:true,json:async()=>[]}; });
  a.run(`S.demo=true;S.accounts={x:{id:'x',name:'Synthetic',addr:'412 Example Pkwy, Ste 3',city:'Raleigh',zip:'27606'},y:{id:'y',name:'Synthetic 2',addr:'9 Main St #200',city:'Garner'}};S.notes={};`);
  await a.run(`geocodeAccount('x')`); await a.run(`geocodeAccount('y')`);
  assert.deepEqual(seen,['412 Example Pkwy, Raleigh, NC, 27606','9 Main St, Garner, NC']);
  assert.equal(a.run(`S.notes.x.geoMiss>''`),true,'a miss is remembered so it is not retried every visit');
});

test('every stop with an address is placed automatically, without a consent prompt',async()=>{
  const a=app(); const seen=[];
  a.set('navigator',{onLine:true});
  a.set('fetch',async u=>{ seen.push(new URL(u).searchParams.get('q')); return {ok:true,json:async()=>[{lat:'35.78',lon:'-78.64'}]}; });
  a.run(`S.demo=false;S.accounts={x:{id:'x',name:'Synthetic A',addr:'1 Fiction Ln',city:'Raleigh'},y:{id:'y',name:'Synthetic B',addr:'2 Fiction Ln',city:'Garner'},z:{id:'z',name:'No address'}};S.notes={};Store.saveNote=async()=>true;`);
  a.run('placeAllStops()');
  await new Promise(r=>setTimeout(r,1400));
  assert.deepEqual(seen,['1 Fiction Ln, Raleigh, NC','2 Fiction Ln, Garner, NC'].slice(0,seen.length));
  assert.equal(a.run(`geoOf('x')[0]`),35.78,'first stop pinned with no prompt');
  assert.doesNotMatch(html,/data-g="ok"|Place them\?/,'no "Place them?" gate before pins appear');
  a.run('_geoQueue.length=0');
});

test('workday: one tap per change of activity, totals exclude breaks, miles add up, export has no identifiers',()=>{
  const a=app();
  a.run(`S.demo=true;S.accounts={};S.notes={};S.meta={target:200};
    const D='2030-01-07', at=(h,m)=>new Date(2030,0,7,h,m).toISOString(), w=workdayFor(D);
    w.entries.push({id:'1',kind:'meeting',start:at(8,0),end:at(9,0),miles:null,note:'Team meeting'});
    w.entries.push({id:'2',kind:'drive',start:at(11,18),end:at(12,30),miles:68,note:'Drive to territory'});
    w.entries.push({id:'3',kind:'field',start:at(12,30),end:at(14,30),miles:null,note:''});
    w.entries.push({id:'4',kind:'break',start:at(14,30),end:at(15,0),miles:null,note:''});
    w.entries.push({id:'5',kind:'field',start:at(15,0),end:at(17,0),miles:null,note:''});
    w.entries.push({id:'6',kind:'drive',start:at(17,0),end:at(18,12),miles:68,note:'Drive home'});
    S.accounts={p:{id:'p',name:'Synthetic A',addr:'1 Main St'},q:{id:'q',name:'Synthetic B',addr:'2 Main St'}};
    note('p').geo={lat:35.00,lng:-78.30}; note('q').geo={lat:35.01,lng:-78.30};
    note('p').visits.push({id:'v1',at:new Date(2030,0,7,13,0).toISOString(),result:'dm_absent',sub:'',gates:[]});
    note('q').visits.push({id:'v2',at:new Date(2030,0,7,13,30).toISOString(),result:'dm_absent',sub:'',gates:[]});`);
  const t=JSON.parse(a.run(`JSON.stringify(dayTotals('2030-01-07', new Date(2030,0,7,20,0)))`));
  assert.equal(t.meeting,60); assert.equal(t.drive,144); assert.equal(t.field,240); assert.equal(t.break,30);
  assert.equal(t.work,444,'7h 24m worked: meetings + driving + field, breaks excluded');
  assert.equal(t.miles,136);
  assert.equal(t.between,0.9, 'between-stop estimate uses visits in order x 1.25: '+t.between);
  assert.equal(a.run('fmtDur(444)'),'7h 24m'); assert.equal(a.run('fmtDur(45)'),'45m'); assert.equal(a.run('fmtDur(120)'),'2h');
  const csv=a.run(`workdaysCSV('2030-01')`);
  assert.equal(csv.split('\n')[0],'date,activity,start,end,minutes,miles,note,edited');
  assert.match(csv,/2030-01-07,Driving,.*,72,68,Drive to territory/);
  assert.match(csv,/Driving between stops \(estimate\)/);
  const m=JSON.parse(a.run(`JSON.stringify(monthTotals('2030-01'))`)); assert.equal(m.days,1); assert.equal(m.work,444);
});

test('workday: switching activity closes the running block and drops zero-length taps',async()=>{
  const a=app();
  a.run(`S.demo=true;S.meta={target:200};render=()=>{};openEntryForm=()=>{ globalThis.askedMiles=true; };`);
  await a.run(`switchActivity('drive', new Date(2030,0,8,7,0))`);
  await a.run(`switchActivity('field', new Date(2030,0,8,8,12))`);
  assert.equal(a.run('askedMiles'),true,'ending a drive asks for miles');
  await a.run(`switchActivity('break', new Date(2030,0,8,8,12,20))`); // a mis-tap under a minute
  await a.run(`switchActivity(null, new Date(2030,0,8,9,0))`);
  const es=JSON.parse(a.run(`JSON.stringify(dayEntries('2030-01-08').map(e=>[e.kind,entryMinutes(e)]))`));
  assert.deepEqual(es,[['drive',72],['break',48]],'the zero-minute field tap is dropped; every block is closed');
  assert.equal(a.run(`runningEntry('2030-01-08')`),null);
});

test('finder understands searches the way a rep types them',()=>{
  const a=app();
  const k=q=>a.run(`(()=>{const x=parseMapQuery(${JSON.stringify(q)});return [x.kind,x.cat?.k||"",x.where,x.local,x.openNow,x.generic].join("|");})()`);
  assert.equal(k('small business'),'biz|||true|false|true');
  assert.equal(k('restaurants in Raleigh'),'biz|food|Raleigh|false|false|false');
  assert.equal(k('27601'),'zip||27601|false|false|false');
  assert.equal(k('Wake County'),'place|||false|false|false');
  assert.equal(k('local shops open now'),'biz|retail||true|true|false');
  assert.equal(k('100 Main St Cary'),'place|||false|false|false');
  assert.equal(k('coffee near me'),'biz|food|me|false|false|false');
});

test('OpenStreetMap hours become FieldMind hours; split days span first opening to last closing, overnight closes at midnight',()=>{
  const a=app();
  assert.equal(a.run(`JSON.stringify(parseOsmHours("Mo-Fr 08:00-17:00; Sa 09:00-12:00"))`),
    JSON.stringify({open_by_day:{mon:"08:00",tue:"08:00",wed:"08:00",thu:"08:00",fri:"08:00",sat:"09:00"},close_by_day:{mon:"17:00",tue:"17:00",wed:"17:00",thu:"17:00",fri:"17:00",sat:"12:00",sun:null}}));
  assert.equal(a.run(`(()=>{const h=parseOsmHours("Mo-Su 11:00-14:00,17:00-21:00");return h.open_by_day.mon+"-"+h.close_by_day.mon})()`),"11:00-21:00");
  assert.equal(a.run(`(()=>{const h=parseOsmHours("Fr 18:00-02:00");return h.open_by_day.fri+"-"+h.close_by_day.fri})()`),"18:00-23:59");
  assert.equal(a.run(`(()=>{const h=parseOsmHours("Mo-Fr 08:00-17:00; PH off");return h.close_by_day.tue})()`),"17:00",'a holiday clause never wipes the week');
  assert.equal(a.run(`(()=>{const h=parseOsmHours("Mo-Fr 07:00-15:30, Sa 08:00-12:00");return h.close_by_day.sat})()`),"12:00");
  assert.equal(a.run(`parseOsmHours("sunrise-sunset")`),null);
  assert.equal(a.run(`parseOsmHours("Mo-Fr 99:00-99:30")`),null,'impossible hours are rejected, not stored');
  assert.equal(a.run(`parseOsmHours("Mo-Fr 09:75-17:00")`),null);
  assert.equal(a.run(`hoursStatusAt(parseOsmHours("Mo-Fr 08:00-17:00"), new Date(2026,11,7,16,30))`),'soon'); // Monday
  assert.equal(a.run(`hoursStatusAt(parseOsmHours("Mo-Fr 08:00-17:00"), new Date(2026,11,6,10,0))`),'closed'); // Sunday
  assert.equal(a.run(`likelyRush({amenity:"restaurant"}, new Date(2026,11,7,12,0))`),'Meal rush likely');
  assert.equal(a.run(`likelyRush({office:"insurance"}, new Date(2026,11,7,12,0))`),'');
});

test('service-area holes count as outside, and outlines are simplified',()=>{
  const a=app();
  a.run(`globalThis.sq=(cx,cy,d)=>[[cy-d,cx-d],[cy-d,cx+d],[cy+d,cx+d],[cy+d,cx-d],[cy-d,cx-d]];globalThis.P=[[sq(-78.3,35,0.1),sq(-78.3,35,0.01)]];`);
  assert.equal(a.run(`inUtility([35.05,-78.3],P)`),true);
  assert.equal(a.run(`inUtility([35.0,-78.3],P)`),false);
  assert.equal(a.run(`inUtility([36,-78.3],P)`),false);
  assert.equal(a.run(`inUtility([35,-78.3],null)`),null);
  assert.ok(a.run(`simplifyRing(Array.from({length:5000},(_,i)=>[35+Math.sin(i/800),-78+Math.cos(i/800)])).length`)<=400);
});

test('bigger-HVAC types and the property record stay on screen only',()=>{
  const a=app();
  assert.equal(a.run(`energyHeavy({amenity:"place_of_worship"})`),'Several units likely');
  assert.equal(a.run(`energyHeavy({amenity:"restaurant"})`),'Dining room plus kitchen');
  assert.equal(a.run(`energyHeavy({shop:"convenience"})`),'');
  assert.equal(a.run(`energyHeavy({office:"insurance"})`),'Office suites');
  assert.match(html,/geometryType=esriGeometryPoint/);
  const fn=html.slice(html.indexOf('async function showParcel'), html.indexOf('// ---- Per-stop address lookup'));
  assert.doesNotMatch(fn,/Store\.save|note\(/,'property record is never saved');
  assert.doesNotMatch(fn,/mailadd/,'owner mailing address is not shown');
});

test('lodging and big-box stores are not flagged: room units and building controls are ineligible',()=>{
  const a=app();
  assert.equal(a.run(`energyHeavy({tourism:"motel"})`),'');
  assert.equal(a.run(`energyHeavy({shop:"supermarket"})`),'');
  assert.equal(a.run(`energyHeavy({shop:"department_store"})`),'');
  assert.match(html,/\$100 at 50% cycling, \$150 at 75%/);
  assert.match(html,/\$50 per average kW/);
});

test('enrollment records thermostats and shows the summer credit',()=>{
  const a=app();
  assert.equal(a.run(`creditHint("75",3)`),'About $450 a year in summer credits ($150 × 3).');
  assert.equal(a.run(`creditHint("50",2)`),'About $200 a year in summer credits ($100 × 2).');
  assert.match(a.run(`creditHint("",3)`),/Pick a level/);
  assert.match(a.run(`visitsCSV()`),/,devices$/m);
});

test('business names with a category word are looked up by name first',()=>{
  const a=app();
  assert.equal(a.run(`parseMapQuery("star beauty world").named`),true);
  assert.equal(a.run(`parseMapQuery("beauty salons").named`),false);
  assert.equal(a.run(`parseMapQuery("small business").named`),false);
  assert.equal(a.run(`parseMapQuery("restaurants open now").named`),false);
});

test('enrollment lifecycle: agreement is not installation, and each step is dated',async()=>{
  const a=app();
  a.run(`S.demo=true;S.accounts={x:{id:'x',name:'Synthetic',addr:'1 Main St'}};S.notes={};toast=()=>{};`);
  a.run(`startEnrollment(note('x'),{at:'2026-11-01T12:00:00Z',install:'2026-11-10',devices:3,level:'75'})`);
  assert.equal(a.run(`S.notes.x.enroll.stage`),'install_scheduled');
  assert.equal(a.run(`enrollAction('x', new Date('2026-11-20T12:00:00')).k`),'confirm_install');
  await a.run(`advanceEnrollment('x')`);
  assert.equal(a.run(`S.notes.x.enroll.stage`),'installed');
  a.run(`S.notes.x.enroll.history.find(h=>h.stage==='installed').at='2026-11-11T12:00:00Z'`);
  assert.equal(a.run(`enrollAction('x', new Date('2026-12-01T12:00:00'))`),null);
  assert.equal(a.run(`enrollAction('x', new Date('2027-01-15T12:00:00')).k`),'credit');
});

test('recap and calendar file are built on the phone from confirmed details only',()=>{
  const a=app();
  a.run(`S.demo=true;S.accounts={x:{id:'x',name:'Synthetic Salon',addr:'1 Main St',city:'Raleigh',phone:'919-555-0100'}};S.notes={};note('x').dm={name:'Kim',role:'Owner'};startEnrollment(note('x'),{install:'2026-12-12',devices:3,level:'75'})`);
  const r=a.run(`enrollRecap('x')`);
  assert.match(r,/^Hi Kim,/); assert.match(r,/3 thermostats at 75% cycling, about \$450/); assert.match(r,/866-821-8423/);
  const ics=a.run(`icsFor('Install: Synthetic Salon','2026-12-12','x, y; z','1 Main St')`);
  assert.match(ics,/DTSTART;VALUE=DATE:20261212/); assert.match(ics,/DTEND;VALUE=DATE:20261213/); assert.ok(ics.includes('DESCRIPTION:x\\, y\\; z'));
});

test('salons and auto shops are not filed under retail',()=>{
  const a=app();
  assert.equal(a.run(`bizCategory({shop:"hairdresser"}).k`),'beauty');
  assert.equal(a.run(`bizCategory({shop:"car_repair"}).k`),'auto');
  assert.equal(a.run(`bizCategory({shop:"clothes"}).k`),'retail');
});

test('follow-up calendar files use the local time and a reminder',()=>{
  const a=app();
  const t=a.run(`icsFor("Call: Synthetic","2026-12-10","Call back","1 Main St","14:30","")`);
  assert.match(t,/DTSTART:20261210T143000/); assert.match(t,/DTEND:20261210T150000/); assert.match(t,/TRIGGER:-PT30M/);
  assert.match(a.run(`icsFor("Install","2026-12-10","x","y")`),/DTSTART;VALUE=DATE:20261210/);
});

test('event weather flags hot afternoons, cold nights and advisories only',()=>{
  const a=app();
  const f=a.run(`JSON.stringify(wxFlags({alerts:["Heat Advisory"],periods:[{name:"Mon",day:true,t:95,unit:"F"},{name:"Tue",day:true,t:85,unit:"F"},{name:"Tonight",day:false,t:20,unit:"F"}]}))`);
  assert.equal(f, JSON.stringify([{k:"alert",t:"Heat Advisory"},{k:"hot",t:"Mon: 95°F"},{k:"cold",t:"Tonight: 20°F"}]));
  assert.equal(a.run(`wxFlags({alerts:[],periods:[{name:"Mon",day:true,t:80,unit:"F"}]}).length`),0);
});

test('upcoming installs are sorted and all go into one calendar file',()=>{
  const a=app();
  a.run(`S.accounts={x:{id:'x',name:'Synthetic X',addr:'1 A St'},y:{id:'y',name:'Synthetic Y',addr:'2 A St'},z:{id:'z',name:'Past',addr:'3 A St'}};S.notes={};`);
  a.run(`startEnrollment(note('y'),{install:'2099-01-05'});startEnrollment(note('x'),{install:'2099-01-02',installTime:'09:30'});startEnrollment(note('z'),{install:'2000-01-01'});`);
  assert.equal(a.run(`upcomingInstalls().join()`),'x,y');
  assert.match(a.run(`JSON.stringify(installEvent('x'))`),/"time":"09:30"/);
});

test('when to go: busy times by business type are estimates, not facts',()=>{
  const a=app();
  a.run(`S.accounts={r:{id:'r',name:'Synthetic Grill',addr:'1 A St'},o:{id:'o',name:'Synthetic Insurance Agency',addr:'2 A St'},x:{id:'x',name:'Synthetic Holdings',addr:'3 A St'}};S.notes={};`);
  const r=a.run(`JSON.stringify(whenToGo('r', new Date(2026,11,7,12,0)).rows)`);
  assert.match(r,/lunch rush \(estimate for a restaurant\)/);
  assert.match(a.run(`JSON.stringify(whenToGo('o', new Date(2026,11,7,12,0)).rows)`),/mid-morning/);
  assert.equal(a.run(`whenToGo('x').unknown.join()`),'hours,business type,who decides');
});

test('first credit: "not yet" keeps the step open and re-arms the check 30 days later',async()=>{
  const a=app();
  a.run(`S.demo=true;S.accounts={x:{id:'x',name:'Synthetic',addr:'1 Main St'}};S.notes={};toast=()=>{};openAccount=()=>{};openSheet=()=>{};`);
  a.run(`startEnrollment(note('x'),{install:'2026-09-10',devices:3,level:'75'});const e=S.notes.x.enroll;e.stage='installed';e.history.push({stage:'installed',at:'2026-09-10T15:00:00Z'});`);
  assert.equal(a.run(`expectedCredit(S.notes.x.enroll)`),450);
  a.run(`UI.creditForm={id:'x',V:{found:'no',date:'2026-11-15',amount:'',where:'',how:'customer',note:''},sync(){}}`);
  await a.run(`saveCreditCheck('x')`);
  assert.equal(a.run(`S.notes.x.enroll.stage`),'installed');
  a.run(`S.notes.x.enroll.creditChecks[0].at='2026-11-15T12:00:00Z'`);
  assert.equal(a.run(`enrollAction('x', new Date('2026-11-30T12:00:00'))`),null);
  assert.equal(a.run(`enrollAction('x', new Date('2026-12-20T12:00:00')).k`),'credit');
  a.run(`UI.creditForm={id:'x',V:{found:'yes',date:'2026-12-15',amount:'450',where:'Products and Services',how:'saw',note:''},sync(){}}`);
  await a.run(`saveCreditCheck('x')`);
  assert.equal(a.run(`S.notes.x.enroll.stage+'/'+S.notes.x.enroll.credit.amount`),'credit_verified/450');
});

test('existing participants are recorded apart from new enrollments with upgrade paths',()=>{
  const a=app();
  a.run(`S.accounts={x:{id:'x',name:'Synthetic',addr:'1 Main St'}};S.notes={};note('x').existing={level:'30',devices:2,aware:'no',winter:'no'};`);
  const c=a.run(`existingCard('x')`);
  assert.match(c,/about \$200–\$300 a year for 2/); assert.match(c,/Winter option/); assert.match(c,/Show them the credit/);
  assert.equal(a.run(`stats(todayStr().slice(0,7)).optins`),0);
});

test('install label carries the date, time, thermostats and support number',()=>{
  const a=app();
  a.run(`S.meta.repName='Sample Rep';S.accounts={x:{id:'x',name:'Synthetic Grill',addr:'1 Main St'}};S.notes={};startEnrollment(note('x'),{install:'2026-12-09',installTime:'09:30',devices:3,level:'75'});`);
  const l=a.run(`labelHtml('x','install')`);
  assert.match(l,/Thermostat install/); assert.match(l,/3 thermostats/); assert.match(l,/866-821-8423/); assert.match(l,/Sample Rep/);
});

test('Duke outage feed rows parse, stale rows drop, nearby outages sum',()=>{
  const a=app();
  a.run(`globalThis.rows=[{attributes:{AFFECTED_CUSTOMERS:90,START_TIME:"2026-12-05 02:41:21",ETR:"2026-12-05 15:30:00",CAUSE:"Public Accident/Damage",CREW_STATUS:"Assigned",JURISDICTION:"DEC"},geometry:{x:-78.64,y:35.78}},
    {attributes:{AFFECTED_CUSTOMERS:1,ETR:"2026-11-02 16:45:00"},geometry:{x:-78.64,y:35.781}},
    {attributes:{AFFECTED_CUSTOMERS:5},geometry:{}}].map(parseOutage);`);
  assert.equal(a.run('rows[2]'),null,'no geometry, no row');
  assert.equal(a.run('outageLive(rows[0], new Date(2026,11,5,13,0))'),true);
  assert.equal(a.run('outageLive(rows[1], new Date(2026,11,5,13,0))'),false,'restore time a month ago is stale');
  const near=a.run('outagesNear([35.781,-78.641],[rows[0]])');
  assert.equal(near.length,1);
  assert.match(a.run('outageLine(outagesNear([35.781,-78.641],[rows[0]]))'),/Power out .* 90 customers .* Public Accident/);
  assert.equal(a.run('outagesNear([35.9,-78.9],[rows[0]]).length'),0,'far away is ignored');
  assert.equal(a.run('outageLine([])'),'');
});

test('city utilities and co-ops mean Duke programs do not apply',()=>{
  const a=app(), src=`[{id:"city",status:"ok",claims:[{name:"City of Sampletown",kind:"municipal"}]},{id:"coop",status:"ok",claims:[]},{id:"retail",status:"ok",claims:[]}]`;
  assert.equal(a.run(`reconcileUtilityClaims(${src},"Duke Energy Progress").duke`),false);
  assert.equal(a.run(`reconcileUtilityClaims([{id:"coop",status:"ok",claims:[{name:"Sample EMC",kind:"cooperative"}]}],"Duke Energy Progress").candidates[0].kinds[0]`),'cooperative');
  assert.equal(a.run(`reconcileUtilityClaims([{id:"a",status:"ok",claims:[]}],"Duke Energy Progress").duke`),null,'no local utility mapped: unknown, not a yes');
  assert.match(a.run(`servedLine(reconcileUtilityClaims(${src},"Duke Energy Progress"))`),/outside Duke Energy Progress campaign/);
});

test('shopping-center tenant status puts commitments ahead of visits',()=>{
  const a=app();
  a.run(`S.accounts={t1:{id:'t1',name:'A'},t2:{id:'t2',name:'B'},t3:{id:'t3',name:'C',suppressed:true},t4:{id:'t4',name:'D'}};
    S.notes={t1:{enroll:{stage:'submitted'}}, t2:{ret:{date:'2026-12-01'}, visits:[{result:'callback',at:'2026-11-20T10:00:00'}]}, t4:{}};`);
  const now='new Date(2026,11,5,13,0)';
  assert.equal(a.run(`tenantStatus('t1',${now}).k`),'enrolled');
  assert.equal(a.run(`tenantStatus('t2',${now}).k`),'followup');
  assert.equal(a.run(`tenantStatus('t2',${now}).tone`),'bad','overdue follow-up');
  assert.equal(a.run(`tenantStatus('t3',${now}).k`),'hold');
  assert.equal(a.run(`tenantStatus('t4',${now}).k`),'new');
});

test('a pasted public directory becomes businesses, junk lines ignored',()=>{
  const a=app();
  const txt=`Sample Salon - Featured Member
Hair Salon
100 Main St
Sampletown, NC 27601
(919) 555-0100
View Details

Sample Deli
200 Oak Ave, Sampletown, NC 27601-1234
Phone: 919.555.0111
www.sampledeli.example

Just a heading with nothing else

Sample Cleaners
919-555-0122`;
  const r=a.run(`parseDirectoryText(${JSON.stringify(txt)})`);
  assert.equal(r.length,3);
  assert.equal(r[0].name,'Sample Salon'); assert.equal(r[0].addr,'100 Main St'); assert.equal(r[0].city,'Sampletown'); assert.equal(r[0].zip,'27601'); assert.equal(r[0].phone,'(919) 555-0100'); assert.equal(r[0].type,'Hair Salon');
  assert.equal(r[1].addr,'200 Oak Ave'); assert.equal(r[1].zip,'27601'); assert.equal(r[1].phone,'(919) 555-0111'); assert.equal(r[1].type,'');
  assert.equal(r[2].name,'Sample Cleaners'); assert.equal(r[2].phone,'(919) 555-0122');
  assert.equal(a.run('parseDirectoryText("").length'),0);
});

test('a day by time: walking a strip fits many doors, driving between far-apart stops fits fewer',()=>{
  const a=app();
  const n=sp=>a.run(`fitDay(null, Array.from({length:40},(_,i)=>({id:'r'+i, ll:[35+i*${sp},-78]}))).ids.length`);
  assert.equal(n(0.0003),30,'about 30 m apart: capped at 30');
  const spread=n(0.07); // about 5 miles apart
  assert.ok(spread>=12 && spread<=20, 'spread out: '+spread);
  assert.equal(a.run(`fitDay(null, Array.from({length:40},(_,i)=>({id:'r'+i, ll:[35+i*0.07,-78]})), new Set(['r39'])).ids.includes('r39')`),true,'a due come-back always stays');
});

test('the day learns your pace: slow enrollments shrink the route, a short afternoon fits fewer',()=>{
  const a=app();
  assert.equal(a.run(`doorPace(new Date('2026-12-08T17:00:00')).door`),13,'defaults before there is history: 8 a door, 35 an enrollment, 1 in 5 enrolls');
  // A day of history (synthetic): quick doors 6 minutes apart, then three 50-minute enrollments.
  a.run(`(()=>{ S.notes={}; let t=new Date('2026-12-07T09:00:00').getTime(); const step=(id,m,r)=>{ t+=m*6e4; (S.notes[id]=S.notes[id]||{visits:[]}).visits.push({at:new Date(t).toISOString(), result:r}); };
    for(let i=0;i<10;i++) step('q'+i,6,'dm_absent'); for(let i=0;i<3;i++) step('e'+i,50,'optin'); })()`);
  const p=a.run(`doorPace(new Date('2026-12-08T17:00:00'))`);
  assert.equal(p.quick,6); assert.equal(p.enroll,50); assert.equal(p.learned,true);
  assert.ok(p.door>6 && p.door<50,'blended by how often you enroll: '+p.door);
  const fit=(min,door)=>a.run(`fitDay(null, Array.from({length:40},(_,i)=>({id:'r'+i, ll:[35+i*0.0003,-78]})), new Set(), {minutes:${min}, door:${door}}).ids.length`);
  assert.ok(fit(420,35)<=12,'a day of enrollments: about 10-12 stops');
  assert.ok(fit(120,8)<fit(420,8),'two hours left fits fewer than a full day');
  assert.equal(a.run(`(S.meta.dayEnd="17:00", dayMinutesLeft(new Date('2026-12-08T15:00:00')))`),120);
  assert.equal(a.run(`dayMinutesLeft(new Date('2026-12-08T07:30:00'))`),420,'before 9: a full day');
  assert.equal(a.run(`dayMinutesLeft(new Date('2026-12-08T21:00:00'))`),420,'after hours: planning tomorrow, a full day');
  assert.equal(a.run(`dayMinutesLeft(new Date('2026-12-08T16:45:00'))`),60,'late in the day: at least an hour');
});

test('parcel requests share pending work, reuse results and discard mailing addresses',async()=>{
  const a=app(); let calls=0;
  a.set('fetch',async()=>{calls++; return {ok:true,json:async()=>({features:[{attributes:{parno:'synthetic',siteadd:'100 Example St',mailadd:'100 Example St',mcity:'Example'}}]})};});
  const [first,second]=await a.run('Promise.all([parcelAt([35,-78]),parcelAt([35,-78])])');
  assert.equal(calls,1);
  assert.equal(first.parno,'synthetic');
  assert.equal(second.parno,'synthetic');
  assert.equal(first.mailadd,undefined);
  assert.equal(first.mcity,undefined);
  assert.match(first.occupancyHint,/likely owner-occupied/);
  await a.run('parcelAt([35,-78])');
  assert.equal(calls,1);
  a.run('_parcelCache.get("35.000000,-78.000000||0").at=0');
  await a.run('parcelAt([35,-78])');
  assert.equal(calls,2);
  await a.run('parcelAt([35.001,-78])');
  assert.equal(calls,3,'different locations are not assumed to share a parcel');
});

test('parcel lookup errors remain retryable and are not cached as absence',async()=>{
  const a=app(); let calls=0;
  a.set('fetch',async()=>{calls++; return {ok:true,json:async()=>calls===1?{error:{message:'temporary'}}:{features:[]}};});
  await assert.rejects(a.run('parcelAt([35,-78])'),/parcel query/);
  assert.equal(await a.run('parcelAt([35,-78])'),null);
  assert.equal(await a.run('parcelAt([35,-78])'),null);
  assert.equal(calls,5,'each miss tries the spot, then 25 m around it; absence is not cached');
});

test('a pin on the street finds the business\'s parcel by address, and the nearest only when asked',async()=>{
  const a=app(); const urls=[];
  const near=[{attributes:{parno:'a',siteadd:'104  FICTION   BLVD'},geometry:{rings:[[[-78.0003,35.0003],[-78.0002,35.0003],[-78.0002,35.0004]]]}},
              {attributes:{parno:'b',siteadd:'802 EXAMPLE ST'},geometry:{rings:[[[-78.0001,35.0001],[-78.00005,35.0001],[-78.00005,35.00015]]]}}];
  a.set('fetch',async u=>{ urls.push(u); return {ok:true,json:async()=>({features:/distance=25/.test(u)?near:[]})}; });
  assert.equal((await a.run('parcelAt([35,-78],"104 Fiction Blvd")')).parno,'a','the address match wins over the nearer lot');
  assert.equal(await a.run('parcelAt([35,-78],"9 Nowhere Rd")'),null,'no match and no nearest guess for quiet owner lookups');
  const n=await a.run('parcelAt([35,-78],"",true)'); assert.equal(n.parno,'b'); assert.equal(n.near,'nearest');
});

test('a timeout in an HTTP 200 response leaves the next business search mirror available', async()=>{
  const a=app();
  a.set('AbortController',AbortController);
  let requests=0;
  a.set('fetch',async()=>{
    const body=++requests===1 ? {elements:[],remark:'runtime error: timed out'} : {elements:[]};
    return {ok:true,json:async()=>body};
  });
  const items=await a.run('fetchBusinessesOnce({getSouth:()=>35,getWest:()=>-79,getNorth:()=>35.1,getEast:()=>-78.9})');
  assert.equal(items.length,0);
  assert.equal(requests,2);
});

test('a failed earlier search cannot replace a successful retry of the same query',async()=>{
  const a=app();
  await a.run(`
    document.querySelector=()=>null;
    _finderLayers=()=>true;
    _fmMap={getBounds:()=>({getNorth:()=>35.1,getSouth:()=>35,getWest:()=>-79,getEast:()=>-78.9,getCenter:()=>({lat:35,lng:-79})})};
    renderFinder=()=>{};
    loadLmi=async()=>{};
    const query={generic:true};
    let rejectFirst;
    fetchBusinesses=()=>new Promise((resolve,reject)=>{rejectFirst=reject;});
    const first=runBizSearch(query);
    fetchBusinesses=async()=>[];
    runBizSearch(query).then(async()=>{rejectFirst(Error('busy')); await first;});
  `);
  assert.equal(a.run('UI.biz.items.length'),0);
  assert.equal(a.run('!!UI.biz.error'),false);
});
