// The same business written with and without accents is one stop; stops saved before accents folded keep their notes. Synthetic data.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('accents fold instead of vanishing',()=>{
  const a=app();
  assert.equal(a.run('norm("Café Olé")'),'cafe ole');
  assert.equal(a.run('accountId({name:"Café Olé",addr:"14 Main St",zip:"27893"})'),a.run('accountId({name:"cafe ole",addr:"14 main st.",zip:"27893"})'));
  assert.equal(a.run('norm("Taquería Sol")'),'taqueria sol');
});
test('a stop saved under the old key is found again on re-import',()=>{
  const a=app();
  a.run(`(()=>{ const x={name:"Café Olé",addr:"14 Main St",city:"Wilson",zip:"27893",list:"approved",origin:"list"}; x.id=legacyAccountId(x); S.accounts={[x.id]:x}; S.notes={[x.id]:{visits:[{at:"2030-01-07T13:00:00Z",result:"followup"}]}}; globalThis._old=x.id; })()`);
  assert.notEqual(a.run('_old'),a.run('accountId({name:"Café Olé",addr:"14 Main St",zip:"27893"})'),'the key did change');
  const r=JSON.parse(a.run(`JSON.stringify(Object.keys(mergeImport(S.accounts, rowsToAccounts([["Business Name","Address","City","ZIP"],["Café Olé","14 Main St","Wilson","27893"]], {name:0,addr:1,city:2,zip:3}, "approved", "b1")).accounts))`));
  assert.deepEqual(r,[a.run('_old')],'one stop, under the key its notes use');
});
