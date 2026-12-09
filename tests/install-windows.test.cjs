// Install windows: 8–11, 11–2, 2–5. A window only works if the customer is there when it opens. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('arrival time picks the window and flags one the tech would sit through',()=>{
  const a=app(); a.run('startReal()');
  assert.equal(a.run('windowFor("10:00")?.k'),'mid','there at 10: book 11–2, not 8–11');
  assert.equal(a.run('windowFor("08:15")?.k'),'am','there at 8:15: 8–11 works');
  assert.equal(a.run('windowFor("13:20")?.k'),'pm');
  assert.equal(a.run('windowFor("15:00")'),null,'after every window opens: none fits');
  const c=JSON.parse(a.run('JSON.stringify(windowCheck("am","10:00"))'));
  assert.equal(c.ok,false); assert.equal(c.suggest.k,'mid'); assert.match(c.msg,/waits 2h/); assert.match(c.msg,/next install runs late/);
  assert.equal(JSON.parse(a.run('JSON.stringify(windowCheck("mid","10:00"))')).ok,true);
  assert.equal(JSON.parse(a.run('JSON.stringify(windowCheck("am","08:20"))')).ok,true,'a short wait is fine');
});
test('windows are saved, shown, counted per day and go on the calendar as the window',()=>{
  const a=app();
  a.run(`startReal(); for(const id of ["x","y","z"]) S.accounts[id]={id,name:"Synthetic "+id,addr:id+" Fiction Ln",list:"approved"};
    startEnrollment(note("x"),{install:"2099-03-02",installWindow:"mid",arrive:"10:30",devices:2});
    startEnrollment(note("y"),{install:"2099-03-02",installWindow:"am"});
    startEnrollment(note("z"),{install:"2099-03-02",installTime:"11:30"});
    for(const id of ["x","y","z"]) S.notes[id].enroll.stage="install_scheduled";`);
  assert.equal(a.run('installWhen(S.notes.x.enroll)'),'11 AM–2 PM');
  assert.equal(a.run('upcomingInstalls().join()'),'y,x,z','sorted by window start; an old exact time sorts with its window');
  assert.deepEqual(JSON.parse(a.run('JSON.stringify(windowLoad("2099-03-02"))')),{mid:2,am:1});
  assert.deepEqual(JSON.parse(a.run('JSON.stringify(windowLoad("2099-03-02","x"))')),{mid:1,am:1},'the stop being edited is not counted');
  const ev=JSON.parse(a.run('JSON.stringify(installEvent("x"))'));
  assert.equal(ev.time,'11:00'); assert.equal(ev.end,'14:00'); assert.match(ev.desc,/Customer there from 10:30 AM/);
  assert.match(a.run('enrollCard("x")'),/install .*11 AM–2 PM · there from 10:30 AM/);
});
test('parseBestTime reads how reps write a best time',()=>{
  const r=app().run(`[parseBestTime("after 10"),parseBestTime("10am"),parseBestTime("around 2"),parseBestTime("9:30"),parseBestTime("mornings"),parseBestTime("afternoons"),parseBestTime("2pm"),parseBestTime("noon"),parseBestTime(""),parseBestTime("call first"),windowFor(parseBestTime("after 10"))?.k]`);
  assert.deepEqual(JSON.parse(JSON.stringify(r)),["10:00","10:00","14:00","09:30","08:00","13:00","14:00","12:00","","","mid"]);
});
