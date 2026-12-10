// Design pass: buttons say where they go, Workday explains itself, badges only turn pink when something needs you.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app}=require('./harness.cjs');
test('direction marks: in-app arrow vs leaving-the-app arrow',()=>{
  const a=app();
  assert.match(a.run(`dirMark()`),/M5 12h14/); assert.match(a.run(`dirMark("out")`),/M7 17 17 7/);
});
test('Workday explains itself before it starts and holds the day-off switch',()=>{
  const a=app(); a.run(`startReal();`);
  const h=a.run(`workdayCard(new Date('2030-01-08T09:00:00'))`);
  assert.match(h,/Tap what you(&#39;|')re doing/); assert.match(h,/data-act="dayoff"/); assert.match(h,/wk-drive/);
});
test('Today badges: neutral count, pink only for comebacks due today',()=>{
  const a=app(); a.run(`startReal(); const t=todayStr(); S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln'}; S.notes.a={visits:[{id:'v',at:new Date().toISOString(),result:'dm_absent'}],ret:{date:t,method:'visit'}}; S.accounts.b={id:'b',name:'Fiction Diner',addr:'2 Fiction Ln'}; S.notes.b={today:true};`);
  const h=a.run(`viewToday()`);
  assert.match(h,/data-v="back"[^>]*>Come back<span class="tbadge hot">1</); assert.match(h,/data-v="saved"[^>]*>Saved<span class="tbadge">1</);
});
test('You shows doors per week for 8 weeks, hidden until there are two weeks to compare',()=>{
  const a=app(); a.run(`startReal();`);
  assert.equal(a.run(`weekTrendHtml()`),'','no trend line from a single week');
  a.run(`const now=new Date('2030-01-09T12:00:00'); globalThis.__now=now;
    [['x','2030-01-08T10:00:00','optin'],['y','2030-01-07T10:00:00','dm_absent'],['z','2030-01-02T10:00:00','dm_absent'],['w','2029-11-01T10:00:00','dm_absent']].forEach(([id,at,result])=>{ S.accounts[id]={id,name:'Synthetic '+id,addr:id+' Fiction Ln'}; S.notes[id]={visits:[{id:'v'+id,at,result}]}; });`);
  const t=JSON.parse(a.run(`JSON.stringify(weekTrend(8, new Date('2030-01-09T12:00:00')))`));
  assert.deepEqual(t.doors,[0,0,0,0,0,0,1,2],'weeks start Monday; this week holds Mon and Tue, last week holds the 2nd; older visits fall off');
  assert.deepEqual(t.enrolled,[0,0,0,0,0,0,0,1]);
});
test('the trend switches to the last six months; a sentence stays in the interface face',()=>{
  const a=app(); a.run(`startReal();`);
  [['x','2030-01-08T10:00:00','optin'],['y','2029-12-07T10:00:00','dm_absent'],['z','2029-12-02T10:00:00','dm_absent'],['w','2029-06-01T10:00:00','dm_absent']].forEach(([id,at,result])=>a.run(`S.accounts['${id}']={id:'${id}',name:'Synthetic ${id}',addr:'1 Fiction Ln'}; S.notes['${id}']={visits:[{id:'v${id}',at:'${at}',result:'${result}'}]};`));
  assert.equal(a.run(`monthTrend(6, new Date('2030-01-09T12:00:00')).doors.join()`),'0,0,0,0,2,1','this month last; June 2029 falls outside six months');
  a.run(`UI.trendMode='month'`); const h=a.run(`weekTrendHtml()`);
  assert.match(h,/Doors per month/); assert.match(h,/data-v="month" aria-pressed="true"/);
  assert.match(h,/<em>\d+ enrolled in 6 months<\/em>/,'digits inside a sentence stay in the interface face');
});
test('numbers count up only once per page visit, and never with Reduce Motion or in automated browsers',()=>{
  const a=app(); const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
  assert.match(src,/function countUpNumbers\(root\)\{[\s\S]{0,300}if\(key===_countKey\) return;[\s\S]{0,300}navigator\.webdriver \|\| window\.matchMedia\?\.\("\(prefers-reduced-motion: reduce\)"\)/);
});
test('numerical style: digits in a value get the dot-matrix face, words do not',()=>{
  const a=app();
  assert.equal(a.run(`numify("6 stops")`),'<span class="num">6</span> stops');
  assert.equal(a.run(`numify("0/6")`),'<span class="num">0/6</span>');
  assert.equal(a.run(`numify("Hidden")`),'Hidden');
  assert.equal(a.run(`numify('<b class="x2">3h 20m</b>')`),'<b class="x2"><span class="num">3</span>h <span class="num">20</span>m</b>','tags are left alone');
});
test('a visit result the app no longer knows reads as Other instead of breaking every screen',()=>{
  const a=app(); a.run(`startReal(); S.accounts.q={id:'q',name:'Synthetic Q',addr:'1 Fiction Ln'}; S.notes.q={visits:[{id:'vq',at:new Date().toISOString(),result:'callback'}]};`);
  assert.equal(a.run(`accountStatus('q').k`),'visited'); assert.match(a.run(`accountStatus('q').t`),/Other/);
});
test('a stop logged Not interested says Not interested, not Not eligible',()=>{
  const {app}=require('./harness.cjs'); const a=app();
  a.run(`startReal(); S.accounts.x={id:'x',name:'Synthetic Bakery',addr:'1 Fiction Ln'}; S.notes.x={visits:[{id:'v',at:new Date().toISOString(),result:'not_interested'}]};
    S.accounts.y={id:'y',name:'Synthetic Auto',addr:'2 Fiction Ln'}; S.notes.y={visits:[{id:'w',at:new Date().toISOString(),result:'not_eligible'}]};`);
  assert.equal(a.run(`pinLabel('x')`),'Not interested'); assert.equal(a.run(`pinLabel('y')`),'Not eligible');
});
test('small counts in chips, rows, group headers and badges stay in the interface face; the dock fade skips the map',()=>{
  const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
  assert.match(src,/html body \.sg-n,html body \.chip \.muted,html body \.num,[^{]*\{font-family:var\(--body\)!important/,'inline counts use Urbanist');
  assert.match(src,/html body \.tbadge,html body \.badge,html body nav\.tabs \.badge\{font-family:var\(--body\)!important/,'badges use Urbanist');
  assert.match(src,/html body \.goal-bar b\{font:700 17px\/1 var\(--body\)!important/,'the goal line reads as one sentence');
  assert.match(src,/html body main:not\(:has\(#fm-map\)\)\{-webkit-mask-image:linear-gradient/,'lists fade under the dock, the map does not');
});
test('quiet pass: one decoration per idea (no bolt on Next, no arrow on the secondary button, You offers sync as a row)',()=>{
  const a=app(); a.run(`startReal(); S.accounts.a={id:'a',name:'Synthetic Salon',addr:'1 Fiction Ln'}; S.notes.a={today:true};`);
  const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
  assert.doesNotMatch(src,/<div class="sn-k">\$\{fmIcon\("bolt"/,'Next on Stops is a plain section label');
  assert.match(src,/\.next-up \.btn\.cta\.quiet \.dir\{display:none\}/,'only the primary button carries the arrow');
  assert.match(src,/\.t3::after\{display:none!important\}/,'number tiles carry no arrow chip');
  assert.doesNotMatch(src,/RDL/,'no studio initials in the code');
});
