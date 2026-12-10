// Goals that follow the rep's schedule: 1.8 kW per thermostat, a goal for any one period fills in the others,
// and today's share comes from the workdays left (holidays and days off out). Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
function fresh(){ const a=app(); a.run(`startReal(); Store.saveMeta=async()=>true; render=()=>{};
  var opt=(id,at,extra)=>{ S.accounts[id]={id,name:id+" Fiction Co",addr:id+" Fiction Ln",list:"approved"}; S.notes[id]={visits:[{id:id+"v",at:new Date(at).toISOString(),result:"optin",...extra}]}; };`); return a; }
test('kW is 1.8 per thermostat enrolled; a cycling bump or BYOK only adds none',()=>{
  const a=fresh();
  assert.equal(a.run('kwOf({result:"optin",devices:3})'), 5.4);
  assert.equal(a.run('kwOf({result:"optin",devices:2,byok:"all"})'), 3.6, 'winter BYOK on Duke thermostats still counts');
  assert.equal(a.run('kwOf({result:"optin",plan:"byok",upgrade:"30-50",byok:"all",kw:4})'), 0, 'BYOK-only bump');
  assert.equal(a.run('kwOf({result:"optin",plan:"byok",upgrade:"new",byok:"all"})'), 0, 'BYOK only, refused the thermostat');
  assert.equal(a.run('kwOf({result:"dm_absent",devices:3})'), 0);
  assert.equal(a.run('kwOf({result:"optin",kw:2.5})'), 2.5, 'an older visit with only a typed kW keeps it');
  a.run('opt("x","2026-12-08T10:00:00",{devices:4}); opt("y","2026-12-08T11:00:00",{plan:"byok",upgrade:"50-75",byok:"all"})');
  assert.equal(a.run('periodStats("2026-12-08","2026-12-08").kw'), 7.2);
  assert.equal(a.run('Math.round(stats("2026-12").kw*10)/10'), 7.2);
});
test('a weekly goal fills in the day from your days, and the month from that month\'s workdays',()=>{
  const a=fresh(); a.run('S.meta.workWeek={days:[2,3,4,5],hours:40}; S.meta.goals={weekUnits:28}');
  const r=JSON.parse(a.run('JSON.stringify(goalRow("Units","2026-12-09"))'));
  assert.equal(r.day, 7, '28 a week over 4 days');
  // December 2026: 19 Tue–Fri days, minus Christmas Eve (Thu) and Christmas (Fri) = 17
  assert.equal(r.month, 7*17);
  assert.equal(r.src, 'week');
});
test('200 kW a month comes to about 111 thermostats with no thermostat goal typed',()=>{
  const a=fresh(); a.run('S.meta.target=200');
  assert.equal(a.run('goalFmt("Units", goalRow("Units","2026-12-09").month)'), '111');
  assert.equal(a.run('goalRow("Units","2026-12-09").fromKw'), true);
});
test('Settings shows typed goals as values and filled-in ones as placeholders; typing one clears the rest of its row',async()=>{
  const a=fresh(); a.run('S.meta.workWeek={days:[2,3,4,5]}; S.meta.goals={weekEnroll:20,dayEnroll:3}');
  await a.run('setGoalCell("g_weekEnroll","24")');
  assert.equal(a.run('JSON.stringify(S.meta.goals)'), '{"weekEnroll":24}');
  const h=a.run('settingsHtml()');
  assert.match(h, /id="g_weekEnroll"[^>]*placeholder="24" value="24"/);
  assert.match(h, /id="g_dayEnroll"[^>]*placeholder="6" value=""/, 'per day filled in from 4 days');
  assert.match(h, /data-act="setworkday" data-v="1" aria-pressed="false"/, 'Monday off');
  assert.match(h, /About 10h a day over 4 days/);
  await a.run('setGoalCell("g_weekKw","50")');
  assert.equal(a.run('S.meta.target'), undefined, 'a weekly kW goal replaces the monthly one');
  await a.run('setGoalCell("g_monthKw","84")');
  assert.equal(a.run('S.meta.target'), 84); assert.equal(a.run('S.meta.goals.weekKw'), undefined);
});
test('holidays fall on the observed weekday',()=>{
  const a=fresh(); const h=JSON.parse(a.run('JSON.stringify(holidaysOf(2026))'));
  assert.equal(h['2026-11-26'], 'Thanksgiving'); assert.equal(h['2026-12-25'], 'Christmas');
  assert.equal(h['2026-07-03'], 'Independence Day', 'July 4 2026 is a Saturday');
  assert.equal(a.run('holidayName("2027-12-31")'), "New Year's Day", 'Jan 1 2028 is a Saturday');
});
test('today\'s share is what the week still needs over the workdays left',()=>{
  const a=fresh(); a.run('S.meta.workWeek={days:[2,3,4,5],hours:40}; S.meta.goals={weekUnits:28}; opt("t","2026-12-08T10:00:00",{devices:10})');
  assert.equal(a.run('dayTarget("Units","2026-12-09")'), 6, '18 left over Wed, Thu, Fri');
  a.run('S.meta.workdays={"2026-12-08":{entries:[{id:"a",kind:"field",start:new Date("2026-12-08T08:00:00").toISOString(),end:new Date("2026-12-08T20:00:00").toISOString()}]}}');
  assert.equal(a.run('Math.round(plannedDayMin("2026-12-09"))'), 560, '28h left over 3 days, not an 8-hour day');
});
test('a holiday on one of your days says which day off to work instead, and raises the other days',()=>{
  const a=fresh(); a.run('S.meta.workWeek={days:[1,2,4,5],hours:40}; S.meta.goals={weekUnits:28}');
  // Thanksgiving week 2026: Thu and Fri are holidays, Wednesday was the planned day off.
  assert.equal(a.run('weekScheduleHint("2026-11-23")'), 'Thursday and Friday are Thanksgiving and the day after Thanksgiving. Working Wednesday instead gets back 1 of them.');
  assert.equal(a.run('dayTarget("Units","2026-11-23")'), 14, '28 over Mon and Tue');
  assert.equal(a.run('plannedDayMin("2026-11-23")'), 600, 'never more than a 9-to-7 day');
  a.run('S.meta.workWeek.days=[2,3,4,5]');
  assert.equal(a.run('weekScheduleHint("2026-12-21")'), 'Thursday and Friday are Christmas Eve and Christmas. Working Monday instead gets back 1 of them.');
  a.run('S.meta.workWeek.days=[1,2,3,4,5]');
  assert.equal(a.run('weekScheduleHint("2026-11-23")'), 'Thursday and Friday are Thanksgiving and the day after Thanksgiving, so this week has 3 workdays left.');
  assert.equal(a.run('weekScheduleHint("2026-12-07")'), '', 'nothing to say on a normal week');
});
test('the goal-hit nudge never plans field time past 7 pm',()=>{
  const a=fresh(); a.run(`S.meta.workWeek={days:[0,1,2,3,4,5,6],hours:80}; var N=new Date(); N.setHours(17,30,0,0); var D=todayStr(N);
    S.meta.workdays={[D]:{entries:[{id:"w",kind:"field",start:new Date(N.getTime()-3600e3).toISOString(),end:null}]}};`);
  assert.equal(a.run('Math.round(dayLeftMin(D,N))'), 90);
});
test('the week answer paces goals and hours over the days left',()=>{
  const a=fresh(); a.run('S.meta.workWeek={days:[1,2,3,4,5],hours:40,field:30,drive:6}; S.meta.goals={weekUnits:28}');
  const h=a.run('statsAnswer(periodRange("week"),true)');
  assert.match(h, /Thermostats: 0 of 28/); assert.match(h, /kW: 0 of /); assert.match(h, /Paid hours: 0m of 40h/);
  assert.match(h, /Field hours: 0m of 30h/); assert.match(h, /Driving: 0m of 6h at most/);
  assert.match(a.run('statsAnswer(periodRange("month"),true)'), /Thermostats: 0 of \d+/);
});
