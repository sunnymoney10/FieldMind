// How FieldMind feels in the hand: haptics that speak by meaning, motion that knows whether the rep is still,
// walking or driving, and gestures that read a flick as surely as a long pull. Synthetic data only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const launch=()=>chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
async function open(browser,{noVibrate=false,reduced=false}={}){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:reduced?'reduce':'no-preference'}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(nv=>{ window.__vib=[]; if(nv) Object.defineProperty(Navigator.prototype,'vibrate',{value:undefined,configurable:true});
    else Object.defineProperty(Navigator.prototype,'vibrate',{value:p=>{ window.__vib.push(p); return true; },configurable:true}); },noVibrate);
  await page.route('**/*',r=>{ const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:html});
    const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
    if(v){ const f=path.join(__dirname,'..',v[1]); if(fs.existsSync(f)) return r.fulfill({body:fs.readFileSync(f)}); }
    return r.abort(); });
  await page.goto('https://fieldmind.test/');
  await page.waitForFunction(()=>Store.mode==='local');
  await page.evaluate(()=>{ startReal(); Haptics.last={t:-1e9,rank:-1}; Haptics.burst=[]; Haptics.log=[]; window.__vib.length=0; });
  return {page,errors};
}
const wait=ms=>new Promise(ok=>setTimeout(ok,ms));

test('haptics speak by meaning: a strong tap swallows a weaker one, detents never buzz, bursts are capped',async()=>{
  const browser=await launch();
  try{
    const {page,errors}=await open(browser);
    const r=await page.evaluate(async()=>{ const sleep=ms=>new Promise(ok=>setTimeout(ok,ms)), out={};
      haptic('success'); haptic('tap'); out.coalesce=[...window.__vib];
      await sleep(120); haptic('tap'); out.after=window.__vib.at(-1);
      window.__vib.length=0; await sleep(120); for(let i=0;i<5;i++) haptic('detent'); out.detents=window.__vib.length;
      Haptics.last={t:-1e9,rank:-1}; Haptics.burst=[]; window.__vib.length=0;
      for(let i=0;i<20;i++){ haptic('warn'); await sleep(95); } out.burst=window.__vib.length;
      out.legacy=[Haptics.kindOf(6),Haptics.kindOf(8),Haptics.kindOf(14),Haptics.kindOf(30)];
      return out; });
    assert.deepEqual(r.coalesce,[[10,70,16]],'the tap right after a success is dropped, not stacked into a buzz');
    assert.equal(r.after,9,'a tap a moment later plays');
    assert.equal(r.detents,1,'five detents in a row give one tick');
    assert.equal(r.burst,10,'no more than ten pulses in two seconds');
    assert.deepEqual(r.legacy,['select','tap','confirm','alert'],'older number calls keep their meaning');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test('haptics know the context: quiet while driving except warnings, off when the rep turns them off',async()=>{
  const browser=await launch();
  try{
    const {page,errors}=await open(browser);
    const r=await page.evaluate(async()=>{ const sleep=ms=>new Promise(ok=>setTimeout(ok,ms)), out={};
      Motion.note(34); out.state=Motion.now(); render(); out.attr=document.documentElement.dataset.motion;
      out.tap=haptic('tap'); out.warn=haptic('warn'); out.why=Haptics.log.find(l=>l.kind==='tap').why;
      Motion.note(3); out.walking=Motion.now(); Motion.note(34, Date.now()-200000); out.stale=Motion.now();
      await sleep(120); S.meta.haptics=false; out.off=haptic('error'); S.meta.haptics=true;
      return out; });
    assert.equal(r.state,'driving'); assert.equal(r.attr,'driving','the layout can read the motion state too');
    assert.equal(r.tap,false); assert.equal(r.why,'driving'); assert.equal(r.warn,true,'a warning still gets through on the road');
    assert.equal(r.walking,'walking'); assert.equal(r.stale,'still','an old speed reading goes stale');
    assert.equal(r.off,false,'the setting turns every haptic off');
    assert.match(html,/id="hapticsOn"/,'the rep can turn haptics off in Settings');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test('iPhone: with no Vibration API a hidden system switch gives real taps, and the page never sees the click',async()=>{
  const browser=await launch();
  try{
    const {page,errors}=await open(browser,{noVibrate:true});
    const r=await page.evaluate(async()=>{ let doc=0; document.addEventListener('click',e=>{ if(e.target.closest?.('.fm-hap')) doc++; },false);
      haptic('success'); const sw=document.querySelector('.fm-hap input[switch]'); let taps=0; sw.addEventListener('click',()=>taps++);
      await new Promise(ok=>setTimeout(ok,250)); return {taps, doc, hidden:getComputedStyle(document.querySelector('.fm-hap')).pointerEvents}; });
    assert.equal(r.taps,2,'a success is two taps');
    assert.equal(r.doc,0,'the switch click never reaches the app\'s own click handlers');
    assert.equal(r.hidden,'none');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

async function drag(page,from,to,{steps=2,gap=0}={}){
  await page.mouse.move(from[0],from[1]); await page.mouse.down();
  for(let i=1;i<=steps;i++){ await page.mouse.move(from[0]+(to[0]-from[0])*i/steps, from[1]+(to[1]-from[1])*i/steps); if(gap) await wait(gap); }
  await page.mouse.up(); await wait(260);
}

test('sheets: a slow short pull springs back, a flick or a long pull steps back, the left edge swipes back',async()=>{
  const browser=await launch();
  try{
    const {page,errors}=await open(browser);
    const openTwo=()=>page.evaluate(()=>{ openSheet('First',()=>'<p>one</p>'); openSheet('Second',()=>'<p>two</p>'); });
    await openTwo();
    const h=await page.locator('#sheetTitle').boundingBox(), x=h.x+h.width-8, y=h.y+h.height/2;
    await drag(page,[x,y],[x,y+40],{steps:4,gap:70});
    assert.equal(await page.evaluate(()=>UI.sheet?.title),'Second','a slow short pull springs back');
    await drag(page,[x,y],[x,y+60],{steps:2});
    assert.equal(await page.evaluate(()=>UI.sheet?.title),'First','a flick steps back one sheet');
    await drag(page,[x,y],[x,y+200],{steps:8,gap:30});
    assert.equal(await page.evaluate(()=>UI.sheet),null,'a long pull closes the last sheet');
    await openTwo();
    await drag(page,[6,420],[220,420],{steps:8,gap:20});
    assert.equal(await page.evaluate(()=>UI.sheet?.title),'First','a swipe in from the left edge goes back');
    assert.equal(await page.evaluate(()=>document.getElementById('sheet').style.transform),'','the sheet is left clean after the gesture');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

test('tabs slide in from their side of the dock on a spring; reduced motion keeps them still',async()=>{
  const browser=await launch();
  try{
    let {page,errors}=await open(browser);
    const r=await page.evaluate(()=>{ setTab('today'); setTab('stops'); const v=document.getElementById('view'), a=v.dataset.dir, anim=getComputedStyle(v.firstElementChild).animationName;
      setTab('today'); return {a, anim, b:v.dataset.dir, spring:getComputedStyle(document.documentElement).getPropertyValue('--spring').trim().slice(0,7)}; });
    assert.equal(r.a,'fwd'); assert.equal(r.anim,'fm-tab-fwd'); assert.equal(r.b,'back'); assert.equal(r.spring,'linear(');
    assert.deepEqual(errors,[]); await page.close();
    ({page,errors}=await open(browser,{reduced:true}));
    const still=await page.evaluate(()=>{ setTab('today'); setTab('stops'); return getComputedStyle(document.getElementById('view').firstElementChild).animationName; });
    assert.equal(still,'none');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
