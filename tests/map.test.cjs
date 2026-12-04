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
});

test('map loads vendored Leaflet first and never caches third-party tiles',()=>{
  const vendor=path.join(__dirname,'../vendor/leaflet');
  for(const f of ['leaflet.js','leaflet.css','LICENSE','SOURCE.md']) assert.ok(fs.existsSync(path.join(vendor,f)),f);
  assert.ok(html.indexOf('"vendor/leaflet/leaflet.js"') < html.indexOf('"https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"'),'local copy is tried before the CDN');
  const sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
  assert.match(sw,/url\.origin !== self\.location\.origin\) return/,'service worker ignores cross-origin requests');
  assert.doesNotMatch(sw.replace(/\/\*[\s\S]*?\*\//g,''),/tile\.openstreetmap|nominatim/i,'no tile or geocoder caching');
});

test('quick disposition refuses suppressed stops and logs a minimal visit otherwise',async()=>{
  const a=app();
  a.run(`S.demo=true;S.accounts={x:{id:'x',name:'Synthetic',addr:'1 Main St'},s:{id:'s',name:'Synthetic 2',addr:'2 Main St',suppressed:true}};S.notes={};globalThis.toasts=[];toast=m=>toasts.push(m);`);
  await a.run(`logQuickDisposition('s','dm_absent')`);
  assert.equal(a.run(`(S.notes.s?.visits||[]).length`),0);
  await a.run(`logQuickDisposition('x','dm_absent')`);
  assert.equal(a.run(`S.notes.x.visits.length`),1);
  assert.equal(a.run(`S.notes.x.visits[0].result+'/'+S.notes.x.visits[0].sub`),'dm_absent/nobody');
});

test('fonts are self-hosted: no Google Fonts request and every face file exists',()=>{
  assert.doesNotMatch(html,/fonts\.googleapis|fonts\.gstatic/);
  const faces=[...html.matchAll(/@font-face\{font-family:"([^"]+)";src:url\("([^"]+)"\)/g)];
  assert.deepEqual(faces.map(f=>f[1]).sort(),['Caveat','IBM Plex Mono','Inter','Inter Display']);
  for(const [,,file] of faces){ assert.ok(fs.existsSync(path.join(__dirname,'..',file)),file); }
  for(const lic of ['LICENSE-Inter.txt','LICENSE-Caveat.txt','LICENSE-IBM-Plex.txt']) assert.ok(fs.existsSync(path.join(__dirname,'../vendor/fonts',lic)),lic);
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
