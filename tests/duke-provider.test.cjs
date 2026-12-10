// "Is Duke the provider here?": a link to Duke's public lookup, only on businesses the rep found or added. Synthetic data.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('the link goes to Duke\'s public page and carries the address only as data to copy',()=>{
  const a=app(); const h=a.run('dukeCheckHtml("10 Fiction Ln, Wilson, 27893")');
  assert.match(h,/href="https:\/\/www\.duke-energy\.com\/home\/start-stop-move\/is-duke-my-provider"/);
  assert.match(h,/data-addr="10 Fiction Ln, Wilson, 27893"/);
  assert.doesNotMatch(h,/href="[^"]*Fiction/,'the address is never sent in the URL');
});
test('shown on stops the rep added, never on imported list stops',()=>{
  const a=app();
  a.run(`(()=>{ const r={name:"Synthetic Rep Shop",addr:"1 Fiction Ln",city:"Wilson",zip:"27893",list:"rep",origin:"rep",manual:true,pin:{lat:35.73,lon:-77.91}}; r.id=accountId(r);
    const l={name:"Synthetic List Shop",addr:"2 Fiction Ln",city:"Wilson",zip:"27893",list:"approved",origin:"list",pin:{lat:35.731,lon:-77.911}}; l.id=accountId(l);
    S.accounts={[r.id]:r,[l.id]:l}; globalThis._r=r.id; globalThis._l=l.id; })()`);
  const card=id=>a.run(`(()=>{ let out=""; const keep=kcShow; kcShow=h=>{ out=h; }; try{ KC.mode="stop"; KC.id=${JSON.stringify('X')}.replace("X",${id}); KC.step="main"; kcRenderStop(); }finally{ kcShow=keep; } return out; })()`);
  assert.match(card('_r'),/data-kc="duke"/);
  assert.doesNotMatch(card('_l'),/data-kc="duke"/);
});
test('the provider row is the place card\'s own line, with town-aware wording',()=>{
  const a=app(); const h=a.run('kcPowerSlot([35.5,-78.3],"1 Fiction Ln, Smithfield")');
  assert.match(h,/id="kcPower"/); assert.match(h,/data-ll="35.5,-78.3"/); assert.match(h,/data-kc="duke"/);
});
test('Paste from Google is gone: browsers only see the clipboard, never Google',()=>{
  const fs=require('node:fs'); const src=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
  assert.doesNotMatch(src,/clipboard\.readText/); assert.doesNotMatch(src,/data-pf="paste"/); assert.doesNotMatch(src,/_pfPaste/);
  assert.match(src,/paste a Google Maps share here/,'the hint still says a share can be pasted into the name');
});
test('a Google Maps share pasted into the name still fills the place',()=>{
  const a=app(); const r=a.run('parseSharedPlace("Synthetic Diner\\n10 Fiction Ln, Wilson, NC 27893\\nhttps://maps.app.goo.gl/abc123")');
  assert.equal(r.addr,"10 Fiction Ln"); assert.equal(r.city,"Wilson");
});
