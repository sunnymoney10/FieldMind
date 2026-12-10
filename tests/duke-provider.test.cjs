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
