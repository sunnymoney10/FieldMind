// Synthetic-only latency baseline for FieldMind main. Headless Chromium, no throttling.
// Usage: node benchmarks/latency-baseline.cjs index.html   (THROTTLE=4 for a slower-device proxy)
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{
 const html=fs.readFileSync(process.argv[2],'utf8');
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const out={};
 for(const N of [5,500,2000]){
  const page=await browser.newPage({viewport:{width:390,height:844}});if(process.env.THROTTLE){const c=await page.context().newCDPSession(page);await c.send('Emulation.setCPUThrottlingRate',{rate:+process.env.THROTTLE});}
  await page.route('**/*',r=>r.request().url()==='https://fm.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());
  const t0=Date.now();await page.goto('https://fm.test/');await page.waitForFunction(()=>Store.mode==='local');const load=Date.now()-t0;
  const res=await page.evaluate(async N=>{
   if(N>5){const acc={};for(let i=0;i<N;i++){const a={name:'Synthetic Biz '+i,addr:(100+i)+' Example '+(['St','Ave','Rd','Blvd'][i%4]),city:'Exampleton',zip:'27'+String(600+i%50),list:'mimo'};a.id=accountId(a);a.ord=i;acc[a.id]=a;}S={accounts:acc,notes:{},meta:{target:200},demo:true};}
   const m=async f=>{const t=performance.now();f();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return +(performance.now()-t).toFixed(1);};
   const r={};const med=async f=>{const xs=[];for(let i=0;i<7;i++)xs.push(await m(f));xs.sort((a,b)=>a-b);return xs[3];};
   r.tab_route=await med(()=>setTab('route'));r.tab_search=await med(()=>setTab('search'));r.tab_saves=await med(()=>setTab('saves'));
   const id=Object.keys(S.accounts)[Math.min(3,N-1)];r.open_business=await med(()=>{openAccount(id);});closeSheet();
   setTab('search');r.search_keystroke=await med(()=>{const q=document.querySelector('#q');q.value='Biz 1'+Math.floor(Math.random()*9);q.dispatchEvent(new Event('input',{bubbles:true}));});
   return r;},N);
  out[N]={cold_load_ms:load,...res};await page.close();
 }
 console.log(JSON.stringify(out,null,1));await browser.close();
})();
