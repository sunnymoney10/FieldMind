const test=require('node:test');
const assert=require('node:assert/strict');
const {app}=require('./harness.cjs');

// Synthetic techs and stops only.
const setup=`S.accounts={};S.notes={};S.meta={techs:[{id:'ta',name:'Tech A',place:'Sample Town, NC',ll:[35.0,-78.3]},{id:'tb',name:'Tech B',place:'Other Town, NC',ll:[35.4,-78.3]}]};
  globalThis.mk=(id,lat,install,win,tech)=>{ S.accounts[id]={id,name:'Synthetic '+id,addr:id+' Main St',city:'Sample City',zip:'28000'}; const n=note(id); n.geo={lat,lng:-78.3};
    n.visits.push({id:'v'+id,at:'2026-11-01T12:00:00Z',result:'optin',sub:'',gates:[],install,kw:3,level:'50'});
    n.enroll={stage:'install_scheduled',install,installWindow:win,history:[]}; if(tech) n.tech=tech; };
  mk('a1',35.05,'2030-01-08','am','ta'); mk('a2',35.10,'2030-01-08','mid','ta'); mk('b1',35.35,'2030-01-08','am','tb'); mk('u1',35.2,'2030-01-09','pm');`;

test('the older single installer carries over as the only tech, and owns every install',()=>{
  const a=app();
  a.run(`S.accounts={};S.notes={};S.meta={installer:{name:'Synthetic Installer',place:'Sample Town, NC',ll:[35,-78.3]}};
    S.accounts.x={id:'x',name:'X',addr:'1 Main St'}; note('x').visits.push({id:'v',at:'2026-11-01T12:00:00Z',result:'optin',install:'2030-01-08'});`);
  assert.equal(a.run(`techList().length`),1);
  assert.equal(a.run(`techList()[0].id`),'t1','a fixed id, so two phones carry it over the same way');
  assert.equal(a.run(`techOf('x').name`),'Synthetic Installer');
  assert.equal(a.run(`installRuns('2026-12-04')[0].tech`),'t1');
});

test('install runs split by tech, each from its own base; unassigned installs come last',()=>{
  const a=app(); a.run(setup);
  const runs=JSON.parse(a.run(`JSON.stringify(installRuns('2026-12-04'))`));
  assert.deepEqual(runs.map(r=>[r.tech,r.date,r.ids.join()]),[['ta','2030-01-08','a1,a2'],['tb','2030-01-08','b1'],['','2030-01-09','u1']]);
  assert.match(a.run(`installRunText(installRuns('2026-12-04')[0])`),/^Install run for Tech A · /);
  assert.doesNotMatch(a.run(`installRunText(installRuns('2026-12-04')[0])`),/Synthetic b1/,"another tech's stop stays off the run");
});

test('who is on what: stops per tech, and a clash when one tech has two installs in a window',()=>{
  const a=app(); a.run(setup);
  assert.deepEqual([...a.run(`techStops('ta','2026-12-04')`)].sort(),['a1','a2']);
  assert.deepEqual([...a.run(`techStops('','2026-12-04')`)],['u1']);
  assert.equal(a.run(`techClash('b1','ta')`),'a1','Tech A already has a1 at 8–11');
  assert.equal(a.run(`techClash('b1','tb')`),null);
  assert.deepEqual({...a.run(`windowLoad('2030-01-08',null,'ta')`)},{am:1,mid:1});
  assert.deepEqual({...a.run(`windowLoad('2030-01-08',null,'tb')`)},{am:1});
  assert.deepEqual({...a.run(`windowLoad('2030-01-08')`)},{am:2,mid:1},'without a tech, every install counts');
});

test('assigning saves on the stop, can be undone, and removing a tech frees its stops',async()=>{
  const a=app(); a.run(setup);
  await a.run(`assignTech('u1','tb')`);
  assert.equal(a.run(`S.notes.u1.tech`),'tb');
  assert.match(a.run(`techLine('u1')`),/Tech <b>Tech B<\/b>/);
  await a.run(`assignTech('u1','')`);
  assert.equal(a.run(`S.notes.u1.tech`),undefined);
  assert.match(a.run(`techLine('u1')`),/Not on a tech yet/);
  a.run(`openTechForm('ta')`); await a.run(`UI.delInstaller()`);
  assert.equal(a.run(`techList().map(t=>t.id).join()`),'tb');
  assert.equal(a.run(`S.notes.a1.tech`),undefined);
});

test('the clash shows on the stop card, and an installed stop says who installed it',()=>{
  const a=app(); a.run(setup+`note('b1').tech='ta';`);
  assert.match(a.run(`techLine('b1')`),/Tech A also has Synthetic a1 in the 8–11 AM window that day/);
  a.run(`S.notes.a2.enroll.stage='installed'`);
  assert.match(a.run(`techLine('a2')`),/Installed by <b>Tech A<\/b>/);
  assert.doesNotMatch(a.run(`techLine('a2')`),/data-act="techpick"/);
});
