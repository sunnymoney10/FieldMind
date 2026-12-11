// The 2027 surface rules (design-system/direction-2027.md): reading surfaces are solid, glass stays only on
// controls floating over the map, reduce-transparency and more-contrast make every surface solid, and small
// numbers stay in Urbanist (the dot numerals blur below 20px). Synthetic data only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const launch=()=>chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});

async function open(browser,media={}){
  const page=await browser.newPage({viewport:{width:390,height:844}}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  if(Object.keys(media).length){ const cdp=await page.context().newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia',{features:Object.entries(media).map(([name,value])=>({name,value}))}); }
  await page.route('**/*',r=>{ const u=new URL(r.request().url());
    if(u.href==='https://fieldmind.test/') return r.fulfill({contentType:'text/html',body:html});
    const v=u.href.match(/^https:\/\/fieldmind\.test\/(vendor\/[\w./-]+)$/);
    if(v){ const f=path.join(__dirname,'..',v[1]); if(fs.existsSync(f)) return r.fulfill({body:fs.readFileSync(f)}); }
    return r.abort(); });
  await page.goto('https://fieldmind.test/');
  await page.waitForFunction(()=>Store.mode==='local');
  return {page,errors};
}
const probe=(page,sel,html)=>page.evaluate(([sel,html])=>{
  const host=document.createElement('div'); host.innerHTML=html; document.body.appendChild(host);
  const el=host.querySelector(sel), cs=getComputedStyle(el);
  const out={bg:cs.backgroundColor, blur:cs.backdropFilter, font:cs.fontFamily}; host.remove(); return out; },[sel,html]);
const solid=c=>!/rgba\(.*,\s*0?\.\d+\)$/.test(c)&&c!=='transparent';

test('reading surfaces are solid; floating map controls keep their glass',async()=>{
  const browser=await launch();
  try{
    const {page,errors}=await open(browser);
    for(const [sel,h] of [['header','<div class="sheet"><header>x</header></div>'],['.foot','<div class="sheet"><div class="foot">x</div></div>'],['.toast','<div class="toast">x</div>']]){
      const s=await probe(page,sel,h);
      assert.ok(solid(s.bg),`${sel} reads on a solid surface, got ${s.bg}`);
      assert.equal(s.blur,'none',`${sel} has no frosted blur`);
    }
    const dock=await probe(page,'.round-btn','<button class="round-btn">x</button>');
    assert.notEqual(dock.blur,'none','a control floating over the map keeps its glass');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

for(const media of [{'prefers-reduced-transparency':'reduce'},{'prefers-contrast':'more'}]){
  test(`${Object.keys(media)[0]}: every floating control turns solid`,async()=>{
    const browser=await launch();
    try{
      const {page,errors}=await open(browser,media);
      const supported=await page.evaluate(m=>matchMedia(`(${m})`).matches,Object.entries(media)[0].join(': '));
      if(!supported) return; // this Chromium can't emulate the feature; the CSS is still checked below
      for(const [sel,h] of [['.round-btn','<button class="round-btn">x</button>'],['nav','<nav class="tabs">x</nav>'],['.fm-q','<div class="fm-q">x</div>']]){
        const s=await probe(page,sel,h);
        assert.equal(s.blur,'none',`${sel} drops its blur`); assert.ok(solid(s.bg),`${sel} is solid, got ${s.bg}`);
      }
      assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
  });
}

test('the stylesheet answers reduce-transparency and more-contrast on purpose',()=>{
  assert.match(html,/@media \(prefers-reduced-transparency: reduce\),\(prefers-contrast: more\)\{/);
});

test('small numbers stay in Urbanist; big stand-alone numbers keep the dots',async()=>{
  const browser=await launch();
  try{
    const {page,errors}=await open(browser);
    for(const [sel,h] of [['.wd-timer','<div class="clock-pop"><span class="wd-timer">3:42</span></div>'],['.dn','<div class="wdm-scale"><b class="dn">6</b></div>'],['.re-n','<b class="re-n">12</b>']]){
      const s=await probe(page,sel,h);
      assert.doesNotMatch(s.font,/^"?FieldMind Dots/,`${sel} at small size reads in Urbanist, got ${s.font}`);
    }
    const big=await probe(page,'b','<div class="t3"><b>18</b></div>');
    assert.match(big.font,/FieldMind Dots/,'stat tile numbers keep the dot numerals');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
