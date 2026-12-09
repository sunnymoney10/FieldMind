// Money: job costs and paychecks against tracked hours and miles. Personal amounts only; synthetic data.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
const J=x=>JSON.parse(JSON.stringify(x));
test('categories guess from what reps type',()=>{
  const a=app();
  assert.deepEqual(J(a.run(`["gatorade and chips","gas station water","work pants","phone case","cologne at the stop","fill up gas","lunch","parking"].map(guessMoneyCat)`)),
    ["food","food","gear","phone","prospect","fuel","food","other"]);
});
test('take-home per hour: paycheck minus costs and estimated gas, over tracked hours; logged gas replaces the estimate',()=>{
  const a=app(); a.run(`startReal(); S.meta.mpg=25; S.meta.gas=3; S.meta.money={items:[]};
    S.meta.workdays={"2099-03-02":{entries:[{id:"e1",kind:"field",start:"2099-03-02T09:00:00",end:"2099-03-02T17:00:00",miles:50}]}};
    S.meta.money.items=[{id:"p",kind:"pay",amount:400,date:"2099-03-06"},{id:"x",kind:"spend",amount:10,cat:"food",date:"2099-03-02"},{id:"r",kind:"spend",amount:30,cat:"gear",date:"2099-03-02",reimb:true}];`);
  const s=J(a.run('moneySummary("2099-03-01","2099-03-07")'));
  assert.equal(s.hours,8); assert.equal(s.pay,400); assert.equal(s.spent,10,'paid back is not a cost');
  assert.equal(s.gasEst,6,'50 mi at 25 mpg and $3'); assert.equal(s.take,384); assert.equal(s.perHour,48);
  a.run(`S.meta.money.items.push({id:"g",kind:"spend",amount:20,cat:"fuel",date:"2099-03-03"})`);
  const t=J(a.run('moneySummary("2099-03-01","2099-03-07")'));
  assert.equal(t.gasEst,0); assert.equal(t.spent,30); assert.equal(t.take,370);
  assert.deepEqual(J(a.run('payPeriod({id:"p",kind:"pay",date:"2099-03-06"})')),{from:"2099-02-21",to:"2099-03-06"},'first check covers two weeks');
  a.run(`S.meta.money.items.push({id:"p2",kind:"pay",amount:400,date:"2099-03-20"})`);
  assert.deepEqual(J(a.run('payPeriod({id:"p2",kind:"pay",date:"2099-03-20"})')),{from:"2099-03-07",to:"2099-03-20"},'next check starts after the last');
});
test('two devices: money combines item by item and a delete sticks',()=>{
  const a=app();
  const m=J(a.run(`mergeMeta({money:{items:[{id:"a",kind:"spend",amount:2,date:"2099-01-01"}],deleted:["c"]}},{money:{items:[{id:"b",kind:"pay",amount:9,date:"2099-01-02"},{id:"c",kind:"spend",amount:5,date:"2099-01-01"}]}})`));
  assert.deepEqual(m.money.items.map(x=>x.id).sort(),["a","b"]); assert.deepEqual(m.money.deleted,["c"]);
});
test('Ask logs spending and paychecks in plain words',()=>{
  const a=app(); a.run('startReal()');
  assert.match(a.run('parseCommand("spent 4.50 on gatorade").label'),/\$4\.50 spent on gatorade · Food & drinks/);
  assert.match(a.run('parseCommand("got paid 1234.56").label'),/\$1234\.56 paycheck/);
  assert.match(a.run('parseCommand("what is my take home").label'),/take-home/);
});
test('pay rate: tracked hours times rate, compared with the checks',()=>{
  const a=app(); a.run(`startReal(); S.meta.payRate=20; S.meta.ownGas=false;
    S.meta.workdays={"2099-03-02":{entries:[{id:"e1",kind:"field",start:"2099-03-02T09:00:00",end:"2099-03-02T17:00:00"}]}};
    S.meta.money={items:[{id:"p",kind:"pay",amount:130,date:"2099-03-06"}]};`);
  const s=JSON.parse(JSON.stringify(a.run('moneySummary("2099-03-01","2099-03-07")')));
  assert.equal(s.expected,160); assert.equal(s.rate,20);
  assert.match(a.run('moneyRateHtml("2099-03", moneySummary("2099-03-01","2099-03-07"))'),/\$30\.00 under/);
});
