// Your lists: only lists you built export, and nothing from an imported list or a utility system goes out. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
const seed=`startReal();
  S.accounts.imp={id:'imp',name:'Synthetic Imported Diner',addr:'1 Fiction Ln',city:'Wilson',list:'approved',origin:'list'};
  S.accounts.mimo={id:'mimo',name:'Synthetic Mimo Cafe',addr:'2 Fiction Ln',city:'Wilson',list:'mimo',origin:'list'};
  S.accounts.mine={id:'mine',name:'Synthetic Corner Shop',addr:'3 Fiction Ln',city:'Wilson',phone:'252-555-0103',list:'rep',origin:'rep'};`;
test('stops export carries only stops you added, never an imported approved or MIMO stop',()=>{
  const a=app(); a.run(seed);
  assert.deepEqual(JSON.parse(a.run(`JSON.stringify(ownStopIds())`)),['mine']);
  const csv=a.run(`stopsCsv(Object.keys(S.accounts))`);
  assert.match(csv,/Synthetic Corner Shop/); assert.doesNotMatch(csv,/Imported Diner|Mimo Cafe/);
});
test('no export says whether a business is on your list, and identifier-shaped values are blanked',()=>{
  const a=app(); a.run(seed);
  const csv=a.run(`bizListCsv([{name:'Synthetic Nails',addr:'1 Fiction Ln',city:'Wilson',zip:'27893',phone:'2525550101',type:'Premise 123456789',website:'https://example.com/a/12345678901',onList:true,acct:'99887766554',ll:[35.7,-77.9]}])`);
  const [head,row]=csv.split('\n');
  assert.doesNotMatch(head,/On my list|Account|Premise|Meter|MIMO/i);
  assert.doesNotMatch(row,/99887766554|Premise|123456789\b/);
  assert.match(row,/2525550101/); // a phone stays
});
test('a saved list keeps public fields only and exports to CSV, Excel and PDF',async()=>{
  const a=app(); a.run(seed);
  await a.run(`saveBizList('Salons in Wilson',[{name:'Synthetic Salon',addr:'4 Fiction Ln',city:'Wilson',zip:'27893',phone:'252-555-0104',onList:true,acct:'12345678',tags:{shop:'hairdresser'}}])`);
  const l=JSON.parse(a.run(`JSON.stringify(savedLists()[0])`));
  assert.equal(l.name,'Salons in Wilson'); assert.equal(l.items.length,1);
  assert.equal(l.items[0].acct,undefined); assert.equal(l.items[0].onList,undefined);
  const t=`listTable(savedLists()[0])`;
  const x=a.run(`Array.from(xlsxBytes('Salons', ${t}).slice(0,4)).join(',')`); assert.equal(x,'80,75,3,4'); // a zip, as .xlsx is
  const pdf=a.run(`new TextDecoder().decode(pdfBytes('Salons', ${t}))`);
  assert.match(pdf,/^%PDF-1\.4/); assert.match(pdf,/Synthetic Salon/); assert.match(pdf,/%%EOF$/);
  // every xref offset points at its object
  const offs=[...pdf.matchAll(/^(\d{10}) 00000 n $/gm)].map(m=>+m[1]);
  offs.forEach((o,i)=>assert.equal(pdf.slice(o,o+String(i+1).length+6),`${i+1} 0 obj`));
});
test('the crc in the Excel zip matches a known value',()=>{
  const a=app(); assert.equal(a.run(`crc32(new TextEncoder().encode('The quick brown fox jumps over the lazy dog')).toString(16)`),'414fa339');
});
