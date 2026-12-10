// Gas stops: a pause inside a drive that still counts as driving. Synthetic times only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
const T=h=>`new Date("2030-01-07T${h}:00Z")`;

test('a gas stop keeps the drive clock running and labels the time',async()=>{
  const a=app(); a.run('S.meta.workdays={}');
  await a.run(`switchActivity("drive", ${T('13:00')})`);
  assert.equal(await a.run(`toggleGasStop(${T('13:40')})`),'stop');
  const d=a.run(`todayStr(${T('13:40')})`);
  assert.equal(a.run(`runningEntry(${JSON.stringify(d)}).kind`),'drive','still driving at the pump');
  assert.ok(a.run(`!!openGasStop(runningEntry(${JSON.stringify(d)}))`));
  assert.equal(await a.run(`toggleGasStop(${T('13:52')})`),'back');
  await a.run(`switchActivity("field", ${T('14:20')})`);
  const t=JSON.parse(a.run(`JSON.stringify(dayTotals(${JSON.stringify(d)}))`));
  assert.equal(t.drive,80,'the 12 minutes at the pump stay in drive time');
  const e=JSON.parse(a.run(`JSON.stringify(dayEntries(${JSON.stringify(d)}).find(x=>x.kind==="drive"))`));
  assert.equal(e.stops.length,1); assert.equal(e.stops[0].kind,'fuel'); assert.ok(e.stops[0].end);
  assert.match(a.run(`gasStopText(dayEntries(${JSON.stringify(d)}).find(x=>x.kind==="drive"))`),/gas stop 12/);
  const csv=a.run(`workdaysCSV(${JSON.stringify(d.slice(0,7))})`);
  assert.match(csv,/Driving,.*,80,.*gas stop 12m? \(counted as driving\)/);
});

test('tapping Driving again is a gas stop, never a split drive',async()=>{
  const a=app(); a.run('S.meta.workdays={}');
  await a.run(`switchActivity("drive", ${T('09:00')})`);
  await a.run(`switchActivity("drive", ${T('09:30')})`);
  const d=a.run(`todayStr(${T('09:30')})`);
  assert.equal(a.run(`dayEntries(${JSON.stringify(d)}).length`),1,'one drive, not two');
  assert.ok(a.run(`!!openGasStop(runningEntry(${JSON.stringify(d)}))`));
  await a.run(`switchActivity("drive", ${T('09:38')})`);
  assert.ok(a.run(`!openGasStop(runningEntry(${JSON.stringify(d)}))`),'second tap: back on the road');
});

test('switching away mid-stop closes the stop; no gas stop outside a drive',async()=>{
  const a=app(); a.run('S.meta.workdays={}');
  await a.run(`switchActivity("field", ${T('08:00')})`);
  assert.equal(await a.run(`toggleGasStop(${T('08:05')})`),null);
  await a.run(`switchActivity("drive", ${T('08:10')})`);
  await a.run(`toggleGasStop(${T('08:30')})`);
  await a.run(`switchActivity("break", ${T('08:45')})`);
  const d=a.run(`todayStr(${T('08:45')})`);
  const e=JSON.parse(a.run(`JSON.stringify(dayEntries(${JSON.stringify(d)}).find(x=>x.kind==="drive"))`));
  assert.equal(e.stops[0].end,e.end,'the stop ends with the drive');
});

test('the not-moving nudge waits during a stop and offers a break after 30 minutes',async()=>{
  if(new Date().getHours()<2) return; // times are relative to now; skip the hour a day boundary could split the drive
  const a=app(); a.run('S.meta.workdays={}');
  const ago=m=>`new Date(Date.now()-${m}*60000)`;
  await a.run(`switchActivity("drive", ${ago(70)})`);
  a.run(`(()=>{ const e=runningEntry(todayStr()); e.gpsMiles=12; e.lastMove=${ago(41)}.toISOString(); })()`);
  await a.run(`toggleGasStop(${ago(40)})`);
  assert.equal(a.run(`stillDriving(runningEntry(todayStr()), ${ago(16)})`),null,'24 minutes at the pump: no nag');
  const s=JSON.parse(a.run(`JSON.stringify(stillDriving(runningEntry(todayStr())))`));
  assert.equal(s.kind,'break'); assert.match(s.msg,/gas stop/);
  await a.run(`fixStuckDrive(${JSON.stringify('PLACEHOLDER')}.replace('PLACEHOLDER', openGasStop(runningEntry(todayStr())).start), "break")`);
  const es=JSON.parse(a.run(`JSON.stringify(dayEntries(todayStr()))`));
  assert.equal(es.at(-1).kind,'break'); assert.equal(es[0].end,es[0].stops?.[0]?.end??es[0].end,'the stop is closed with the drive');
  assert.ok(!es[0].stops,'a stop that turned into the break is not also kept on the drive');
});

test('time at the pump is not counted as slow driving',()=>{
  const a=app();
  // 50 min for 3 mi looks like a forgotten switch; with a 25-minute gas stop it is 25 min of real driving
  assert.ok(a.run(`!!implausibleDrive("2030-01-07T10:00:00Z","2030-01-07T10:50:00Z",3)`));
  assert.equal(a.run(`implausibleDrive("2030-01-07T10:00:00Z","2030-01-07T10:50:00Z",3,25)`),null);
});

test('Ask FieldMind understands gas stop and back on the road',()=>{
  const a=app();
  for(const q of ['gas stop','getting gas','filling up','stopping for gas']) assert.ok(a.run(`!!parseCommand(${JSON.stringify(q)})`),q);
  assert.ok(a.run(`!!parseCommand("back on the road")`));
  assert.match(a.run(`parseCommand("on the road").label`),/Driving/,'"on the road" starts Driving (road was read as "rd")');
  assert.equal(a.run(`parseCommand("gas station near me")?.label?.includes("Gas stop")||false`),false,'a search is not a gas stop');
});

test('the card shows the Gas stop pill while driving and the pump strip during a stop',async()=>{
  const a=app(); a.run('S.meta.workdays={}');
  const now=T('15:00');
  await a.run(`switchActivity("drive", ${T('14:30')})`);
  assert.match(a.run(`workdayCard(${now})`),/data-act="wd-gas"[^>]*>.*Gas stop/);
  await a.run(`toggleGasStop(${T('14:50')})`);
  const h=a.run(`workdayCard(${now})`);
  assert.match(h,/wd-gas on/); assert.match(h,/At the pump/); assert.match(h,/Back on the road/);
  assert.match(a.run('FMI.fuel'),/path/,'its own icon in the FieldMind set');
});
