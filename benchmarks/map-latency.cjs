// Map latency benchmark: synthetic stops only. Run: node benchmarks/map-latency.cjs  (needs playwright + Chrome)
// Serves the repo on a local port, blocks every outside request (tiles, geocoder), and times each
// interaction from start to two animation frames later (≈33 ms floor), median of N runs.
const {chromium}=require('playwright');
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const ROOT=path.join(__dirname,'..'), RUNS=Number(process.env.RUNS||5);
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff':'font/woff','.woff2':'font/woff2','.png':'image/png'};
const server=http.createServer((q,r)=>{ const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0])); if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return;} r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'}); fs.createReadStream(f).pipe(r); });
const median=a=>{ const s=[...a].sort((x,y)=>x-y); return s[Math.floor(s.length/2)]; };
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}/index.html`;
  const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.FIELDMIND_CHROMIUM?{executablePath:process.env.FIELDMIND_CHROMIUM}:{})});
  const rows=[];
  for(const n of [500,2000]) for(const cpu of [1,4]){
    const ctx=await browser.newContext({viewport:{width:390,height:844}}), p=await ctx.newPage();
    await p.route(u=>!u.href.startsWith('http://127.0.0.1'),r=>r.abort());
    await p.goto(base); await p.waitForTimeout(600);
    await p.evaluate(n=>{
      S.accounts={}; S.notes={}; S.meta={target:200};
      const st=['Oak St','Glenwood Ave','Hillsborough St','Peace St','Person St','Wade Ave','Capital Blvd','Six Forks Rd'];
      for(let i=0;i<n;i++){ const id='syn'+i; S.accounts[id]={id,name:'Synthetic Business '+i,addr:(100+i)+' '+st[i%8],city:'Raleigh',ord:i};
        note(id).geo={lat:35.70+((i*37)%211)*0.0009, lng:-78.75+((i*53)%223)*0.0009};
        if(i%4===0) note(id).visits.push({id:'v'+i,at:'2026-11-20T15:00:00Z',result:'dm_absent',sub:'nobody',gates:[]}); }
      window.__t=async fn=>{ const t=performance.now(); await fn(); await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); return performance.now()-t; };
    },n);
    const cdp=await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});
    const time=async code=>{ const xs=[]; for(let i=0;i<RUNS;i++) xs.push(await p.evaluate(code)); return Math.round(median(xs)); };
    const r={stops:n, cpu:cpu+'x'};
    r.openMap=await time(`__t(async()=>{ UI.tab='route'; UI.routeMode='map'; _fmView=null; render(); await new Promise(r=>setTimeout(r,0)); await new Promise(r=>{ const w=()=>_fmMap&&_fmMap.getContainer()===document.getElementById('fm-map')?r():setTimeout(w,5); w(); }); })`);
    r.zoomRecluster=await time(`__t(async()=>{ _fmMap.setZoom(_fmMap.getZoom()===12?13:12,{animate:false}); })`);
    r.quickDisposition=await time(`(()=>{ const id=Object.keys(S.accounts).find(id=>!visitedToday(id)); return __t(()=>logQuickDisposition(id,'dm_absent')); })()`);
    r.planRoute=await time(`__t(async()=>{ UI.mapRoute=null; planMapRoute(); })`);
    r.listView=await time(`__t(async()=>{ UI.routeMode='list'; render(); })`);
    r.backToMap=await time(`__t(async()=>{ UI.mapRoute=null; UI.routeMode='map'; render(); await new Promise(r=>setTimeout(r,0)); await new Promise(r=>{ const w=()=>_fmMap&&_fmMap.getContainer()===document.getElementById('fm-map')?r():setTimeout(w,5); w(); }); })`);
    rows.push(r); console.log(JSON.stringify(r));
    await ctx.close();
  }
  await browser.close(); server.close();
  fs.writeFileSync(path.join(__dirname,'results-map.json'), JSON.stringify({at:new Date().toISOString(), runs:RUNS, note:'ms, median, includes 2 frames (~33 ms floor); headless Chrome 390x844; synthetic stops', rows},null,2));
})().catch(e=>{ console.error(e); process.exit(1); });
