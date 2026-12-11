const test=require('node:test'); const assert=require('node:assert');
const {app}=require('./harness.cjs');

test('each outcome names what it cannot be saved without, and nothing more',()=>{
  const a=app(); const m=(s,d)=>a.run(`JSON.stringify(kcMissing(${JSON.stringify(s)},${JSON.stringify(d)}))`);
  assert.match(m('dm_absent',{when:'none'}),/"sub"/,'who you reached');
  assert.equal(m('dm_absent',{sub:'nobody',when:'none'}),'null','No follow-up is a real answer');
  assert.match(m('followup',{when:'none',kind:'vague'}),/"sub"/,'why follow up');
  assert.equal(m('followup',{sub:'corporate_referral',when:'none',kind:'vague'}),'null','a referral can wait without a date');
  assert.match(m('followup',{sub:'busy',when:'2030-01-02|',kind:'confirmed'}),/"when"/,'a set appointment needs a time');
  assert.equal(m('followup',{sub:'busy',when:'2030-01-02|10:00',kind:'confirmed'}),'null');
  assert.match(m('not_interested',{again:'none'}),/"sub"/);
  assert.equal(m('not_interested',{sub:'no_reason',again:'none'}),'null','No reason given counts');
  assert.match(m('not_eligible',{}),/"sub"/);
  assert.match(m('optin',{}),/"level"/);
});

test('the slide shortcut still logs in one move, saying the detail is unknown',async()=>{
  const a=app();
  a.run(`S.demo=true;S.accounts={x:{id:'x',name:'Synthetic',addr:'1 Main St'}};S.notes={};toast=()=>{};kcRender=()=>{};mapRefresh=()=>{};pulseAt=()=>{};Store.saveNote=async()=>true;`);
  await a.run(`quickRingLog('x','followup')`);
  assert.equal(a.run(`S.notes.x.visits[0].result+'/'+S.notes.x.visits[0].sub`),'followup/unknown');
});
