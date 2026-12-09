// Plain-English answers for the words on the screen. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('"what does unrecorded mean" finds the Discovery source answer when you came from Results',()=>{
  const a=app(); a.run('UI.lastTab="more"');
  const r=JSON.parse(a.run('JSON.stringify(askedMeaning("hey, what does unrecorded mean?").map(g=>g.where))'));
  assert.equal(r[0],'Discovery source'); assert.ok(r.includes('Participation outcomes'));
  const ctx=JSON.parse(a.run('JSON.stringify(askedMeaning("what does unrecorded mean in discovery source").map(g=>g.k))'));
  assert.equal(ctx[0],'discovery.unknown');
});
test('numbers are explained, and ordinary searches are left alone',()=>{
  const a=app();
  assert.match(a.run('explainNumbers("2|0")'),/2 visits at businesses in this group this month, and none of them ended in an enrollment/);
  assert.equal(a.run('askedMeaning("Sample Deli")'),null);
  assert.equal(a.run('JSON.stringify(askedMeaning("what is MIMO").map(g=>g.k))'),'["mimo"]');
});
test('every outcome and discovery kind has an answer',()=>{
  const a=app();
  assert.equal(a.run('Object.keys(OUTCOMES).filter(k=>!glossaryEntry("outcome."+k)).length'),0);
  assert.equal(a.run('Object.keys(DISCOVERY_LABELS).filter(k=>!glossaryEntry("discovery."+k)).length'),0);
});
