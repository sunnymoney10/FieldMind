const test=require('node:test'); const assert=require('node:assert');
const {app}=require('./harness.cjs');

// Monday 12 PM deadline for the week ending Sunday. All dates are synthetic.
const setup=a=>a.run(`S.meta.payroll={day:1,time:'12:00',end:0}; S.meta.workdays={}; S.notes={}; S.accounts={};`);

test('the pay week ends on the set day before the deadline, and the next deadline is the coming one',()=>{
  const a=app(); setup(a);
  const D=JSON.parse(a.run(`(D=>JSON.stringify({n:[D.next.from,D.next.to,D.next.key],p:[D.prev.from,D.prev.to,D.prev.key]}))(payDeadlines(new Date(2026,11,9,9,0)))`));
  assert.deepEqual(D.n,['2026-12-07','2026-12-13','2026-12-14'],'Wednesday: next is Monday the 14th for Dec 7 to 13');
  assert.deepEqual(D.p,['2026-11-30','2026-12-06','2026-12-07']);
  const M=JSON.parse(a.run(`JSON.stringify(payDeadlines(new Date(2026,11,14,13,0)).next.key)`));
  assert.equal(M,'2026-12-21','past noon Monday, the next deadline is a week out');
});

test('Today stays quiet until two days out, turns late after the deadline, and Mark as sent clears it',()=>{
  const a=app(); setup(a);
  a.run(`for(const d of ['2026-12-08','2026-12-09']) S.meta.workdays[d]={entries:[{id:d,kind:'field',start:d+'T09:00:00',end:d+'T10:00:00'}]};`);
  assert.equal(a.run(`String(payStatus(new Date(2026,11,9,9,0)))`),'null','Wednesday: nothing to say');
  assert.equal(a.run(`(s=>s.late+'|'+s.w.key)(payStatus(new Date(2026,11,13,10,0)))`),'false|2026-12-14','Sunday: due tomorrow');
  assert.equal(a.run(`payStatus(new Date(2026,11,14,10,0)).soon`),true,'two hours left');
  assert.equal(a.run(`(s=>s.late+'|'+s.w.key)(payStatus(new Date(2026,11,14,13,0)))`),'true|2026-12-14','past noon and not sent: late');
  assert.match(a.run(`payRowHtml(new Date(2026,11,14,13,0))`),/pay-row late[\s\S]*Payroll was due/);
  a.run(`S.meta.payroll.sent={'2026-12-14':new Date(2026,11,14,13,5).toISOString()}`);
  assert.equal(a.run(`String(payStatus(new Date(2026,11,14,13,10)))`),'null','sent: quiet again');
  assert.equal(a.run(`payRowHtml(new Date(2026,11,14,13,10))`),'');
});

test('a week with no hours is never called late, and no deadline set means no payroll anywhere',()=>{
  const a=app(); setup(a);
  assert.equal(a.run(`String(payStatus(new Date(2026,11,14,13,0)))`),'null');
  a.run(`delete S.meta.payroll`);
  assert.equal(a.run(`String(payDeadlines())`),'null');
  assert.equal(a.run(`payRowHtml()`),'');
});

test('the week export covers exactly the pay week',()=>{
  const a=app();
  a.run(`S.meta.workdays={}; S.notes={}; S.accounts={};
    for(const d of ['2026-12-06','2026-12-07','2026-12-13','2026-12-14']) S.meta.workdays[d]={entries:[{id:d,kind:'field',start:d+'T09:00:00',end:d+'T10:00:00'}]};`);
  const csv=a.run(`workdaysCSV(null,'2026-12-07','2026-12-13')`);
  assert.match(csv,/2026-12-07/); assert.match(csv,/2026-12-13/);
  assert.doesNotMatch(csv,/2026-12-06|2026-12-14/);
});
