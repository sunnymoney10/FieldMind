// The data boundary: FieldMind keeps business names, addresses, contact holds, the rep's follow-up log,
// public research, and public contacts the rep typed in. Never account, premise, meter or device numbers.
const test=require('node:test');
const assert=require('node:assert/strict');
const {app,html}=require('./harness.cjs');

const SECRETS=['7700112233','PRM-55501','MTR-9001','SER-4444'];

function legacyState(a){
  a.run(`S.demo=false;S.meta={target:200,route:{date:'2030-01-01',ids:['a-7700112233']}};
    S.accounts={
      'a-7700112233':{id:'a-7700112233',name:'Synthetic Grill',addr:'10 Example St',city:'Sample City',zip:'27000',acct:'7700112233',
        phone:'919-555-0100',contact:'Private Person',device:'Synthetic Thermostat',extra:{'Meter Number':'MTR-9001','Rate Code':'SGS'},
        sourceRows:[{'Business Name':'Synthetic Grill','Premise ID':'PRM-55501','Utility Account Number':'7700112233','Device Serial':'SER-4444','Status':'Active','Created':'2024-02-01',_batch:'b1'}],list:'mimo',ord:1},
      'a-7700112299':{id:'a-7700112299',name:'Synthetic Grill',addr:'10 Example St',city:'Sample City',zip:'27000',acct:'7700112299',suppressed:true,
        sourceRows:[{'Business Name':'Synthetic Grill','Utility Account Number':'7700112299','Status':'Do Not Contact','Created':'2024-05-01'}],list:'mimo',ord:2},
      'n-keep':{id:'n-keep',name:'Synthetic Bakery',addr:'12 Example St',city:'Sample City',zip:'27000',phone:'919-555-0199',contact:'Owner From Card',publicContact:true,origin:'rep',list:'rep'}
    };
    S.notes={
      'a-7700112233':{today:true,visits:[{id:'v1',at:'2026-11-01T12:00:00Z',result:'followup',sub:'vague',gates:[],notes:'Acct 7700112233 per bill; meter MTR-9001'}],evidence:[{id:'e1',claim:'Public hours posted'}],ret:{date:'2030-01-02',kind:'vague'},dm:{name:'Owner From Card'}},
      'a-7700112299':{visits:[{id:'v2',at:'2026-11-05T12:00:00Z',result:'dm_absent',sub:'nobody',gates:[],notes:''}],evidence:[]},
      'n-keep':{visits:[],evidence:[]}
    };`);
}

test('stored data from before the rule is cleaned: identifiers gone, stops re-keyed, follow-ups kept',()=>{
  const a=app(); legacyState(a);
  const res=JSON.parse(a.run('JSON.stringify(redactWorkspace(S))'));
  assert.equal(res.changed,true);
  assert.equal(res.merged,1,'two account numbers for one business become one stop');
  assert.deepEqual(res.removedIds.sort(),['a-7700112233','a-7700112299']);
  const all=a.run('JSON.stringify(S)');
  for(const x of SECRETS) assert.ok(!all.includes(x), x+' must be gone');
  for(const x of ['Synthetic Thermostat','Private Person','919-555-0100','Rate Code','acct']) assert.ok(!all.includes(x), x+' must be gone');
  const id=a.run(`Object.keys(S.accounts).find(k=>S.accounts[k].name==='Synthetic Grill')`);
  assert.match(id,/^n-/);
  assert.equal(a.run(`S.accounts['${id}'].suppressed`),true,'the hold survives the merge');
  assert.equal(a.run(`S.notes['${id}'].visits.length`),2,'visit log carried over from both old records');
  assert.equal(a.run(`S.notes['${id}'].ret.date`),'2030-01-02','follow-up date kept');
  assert.equal(a.run(`S.notes['${id}'].visits.find(v=>v.id==='v1').notes`),'Acct [redacted] per bill; meter [redacted]');
  assert.equal(a.run(`S.notes['${id}'].evidence[0].claim`),'Public hours posted','public research kept');
  assert.equal(a.run(`S.meta.route.ids[0]`),id,"today's route follows the new key");
  assert.equal(a.run(`S.accounts['n-keep'].phone`),'919-555-0199','public contact the rep typed in is kept');
  assert.equal(a.run(`S.notes['${id}'].dm.name`),'Owner From Card');
  assert.equal(a.run('redactWorkspace(S).changed'),false,'running it again changes nothing');
});

test('importing a list keeps names, addresses and holds; drops numbers, devices and list contacts',()=>{
  const a=app();
  a.set('rows',[['Business Name','Service Address','City','Zip','Premise ID','Utility Account Number','Meter #','Device','Phone','Contact Name','Status','Created','Usage kWh'],
    ['Synthetic Florist','20 Example Ave','Sample City','27000','PRM-55501','7700112233','MTR-9001','Synthetic Thermostat','919-555-0100','Private Person','Do Not Contact','2024-01-01','12345']]);
  a.run(`globalThis.map=guessMap(rows[0]); globalThis.recs=rowsToAccounts(rows,map,'mimo','b1'); S.accounts=mergeImport({},recs).accounts;`);
  assert.equal(a.run('map.phone'),undefined,'list phone columns are never mapped');
  assert.equal(a.run('map.contact'),undefined);
  const r=JSON.parse(a.run('JSON.stringify(Object.values(S.accounts)[0])'));
  assert.equal(r.name,'Synthetic Florist'); assert.equal(r.addr,'20 Example Ave'); assert.equal(r.suppressed,true);
  assert.deepEqual(Object.keys(r.sourceRows[0]).sort(),['Company','Created','Status','_batch']);
  const all=JSON.stringify(r);
  for(const x of [...SECRETS,'Synthetic Thermostat','919-555-0100','Private Person','12345']) assert.ok(!all.includes(x),x);
  assert.match(r.id,/^n-/);
});

test('the import column picker offers no identifier or contact fields',()=>{
  const a=app();
  const keys=JSON.parse(a.run('JSON.stringify(FIELDS.filter(f=>f.list!==false).map(f=>f.k))'));
  assert.deepEqual(keys,['name','addr','city','zip','bizType']);
});

test('files from outside (research, a WiseGuy handoff) are stripped of identifiers before use',()=>{
  const a=app();
  const out=JSON.parse(a.run(`JSON.stringify(redactInbound({
    business:{name:'Synthetic Cafe',address:'1 Example Rd',account_number:'7700112233',premise_id:'PRM-55501',meter:'MTR-9001',usage_kwh:900,phone:'919-555-0111'},
    followup:{date:'2030-01-03',note:'call about 7700112233'},
    premises:[{match:{name:'Synthetic Cafe',addr:'1 Example Rd',acct:'7700112233'},claims:[{claim:'Open 7-3 per Google'}]}]
  }, ['7700112233']))`));
  assert.deepEqual(Object.keys(out.business).sort(),['address','name','phone'],'a public phone field from a handoff is kept; identifiers are not');
  assert.equal(out.followup.note,'call about [redacted]');
  assert.deepEqual(Object.keys(out.premises[0].match).sort(),['addr','name']);
  assert.equal(out.premises[0].claims[0].claim,'Open 7-3 per Google','public research content is untouched');
});

test('a research file carrying an account number still matches by name and address, and keeps no number',()=>{
  const a=app();
  a.run(`S.accounts={x:{id:'x',name:'Synthetic Cafe',addr:'1 Example Rd',city:'Sample City'}};S.notes={};
    globalThis.v=validateResearch({schema:'fieldmind.research',version:2,premises:[{match:{name:'Synthetic Cafe',addr:'1 Example Rd',acct:'7700112233'},researched_at:'2026-12-01',claims:[]}]});`);
  assert.equal(a.run('JSON.stringify(v).includes("7700112233")'),false);
  assert.equal(a.run('matchAccount(v.premises[0].match,S.accounts)'),'x');
});

test('exports and on-screen text carry no account column or premise number',()=>{
  const a=app(); legacyState(a); a.run('redactWorkspace(S)');
  const csv=a.run('visitsCSV()');
  assert.doesNotMatch(csv.split('\n')[0],/account/i);
  for(const x of SECRETS) assert.ok(!csv.includes(x),x);
  assert.doesNotMatch(html,/Premise <span class="mono">/,'no premise-number display');
  assert.doesNotMatch(html,/Other list columns/,'raw list columns are never shown');
});

test('map pins and discovery snapshots survive legacy anchor migration and a local reload',()=>{
  const a=app(); legacyState(a);
  a.run(`const business=S.accounts['n-keep'];
    business.pin={lat:35.7,lon:-77.9,serial:'SER-4444'};
    business.discovery={kind:'assisted',anchorId:'a-7700112299',acct:'7700112233'};
    S.notes['n-keep'].geo={lat:35,lng:-78};
    S.notes['n-keep'].visits=[{id:'visit',discovery:{...business.discovery}}];
    const primary=S.notes['a-7700112233'], duplicate=S.notes['a-7700112299'];
    primary.participation=[{id:'first',kind:'upgrade',discovery:{kind:'independent'}}];
    duplicate.participation=[...primary.participation,{id:'second',kind:'byok',discovery:{...business.discovery}}];
    S.accounts=Object.fromEntries(Object.entries(S.accounts).reverse());
    redactWorkspace(S);
    Store.ready=true;
    Store.saveLocal();
    const serialized=localStorage.getItem('fieldmind.v1');
    S=JSON.parse(serialized);
    globalThis.anchor=Object.keys(S.accounts).find(id=>id!=='n-keep');`);
  const anchor=a.run('anchor');
  const saved=JSON.parse(a.run('serialized'));
  for(const secret of [...SECRETS,'7700112299']) assert.ok(!JSON.stringify(saved).includes(secret));
  assert.deepEqual(saved.accounts['n-keep'].pin,{lat:35.7,lon:-77.9});
  assert.deepEqual(JSON.parse(a.run("JSON.stringify(geoOf('n-keep'))")),[35.7,-77.9]);
  const source={kind:'assisted',anchorId:anchor};
  assert.deepEqual(saved.accounts['n-keep'].discovery,source);
  assert.deepEqual(saved.notes['n-keep'].visits[0].discovery,source);
  assert.deepEqual(saved.notes[anchor].participation.map(e=>e.discovery),[{kind:'independent'},source]);
  assert.equal(a.run('redactWorkspace(S).changed'),false);
});

test('invalid pin falls back to cached position and missing anchor keeps only the discovery category',()=>{
  const a=app(); legacyState(a);
  a.run(`S.accounts['n-keep'].pin={lat:91,lon:0};
    S.accounts['n-keep'].discovery={kind:'assisted',anchorId:'a-deleted-synthetic'};
    S.notes['n-keep'].geo={lat:0,lng:0};
    redactWorkspace(S);`);
  const record=JSON.parse(a.run("JSON.stringify(S.accounts['n-keep'])"));
  assert.equal(record.pin,undefined);
  assert.deepEqual(record.discovery,{kind:'assisted'});
  assert.deepEqual(JSON.parse(a.run("JSON.stringify(geoOf('n-keep'))")),[0,0]);
});

test('merging duplicate stops preserves dated field actions and keeps completed callbacks closed',()=>{
  for(const reverse of [false,true]){
    const a=app(); legacyState(a);
    a.run(`const first=S.notes['a-7700112233'], second=S.notes['a-7700112299'];
      const at='2030-01-01T10:00:00Z', later='2030-01-02T10:00:00Z', date='2030-01-03';
      const plan={commitmentId:'callback',date,kind:'vague'};
      const planned={action:'planned',at,plan};
      first.ret=plan; first.commitmentHistory=[planned];
      second.ret=null; second.commitmentHistory=[planned,{action:'completed',at:later,plan}];
      first.prepDecisions=[{action:'defer',at,date}]; second.prepDecisions=[{action:'restore',at:later,date}];
      first.centerHistory=[{action:'confirm',centerId:'center',at}]; second.centerHistory=[{action:'remove',centerId:'center',at:later}];
      if(${reverse}) S.notes=Object.fromEntries(Object.entries(S.notes).reverse());
      redactWorkspace(S); Store.ready=true; Store.saveLocal(); S=JSON.parse(localStorage.getItem('fieldmind.v1'));
      const id=Object.keys(S.accounts).find(k=>S.accounts[k].name==='Synthetic Grill');
    `);
    assert.equal(a.run('S.notes[id].ret'),null);
    assert.equal(a.run('S.notes[id].commitmentHistory.map(e=>e.action).join(",")'),'planned,completed');
    assert.equal(a.run('currentPrepDecision(id,date).action'),'restore');
    assert.equal(a.run('currentCenter(id)'),null);
    assert.equal(a.run('S.notes[id].centerHistory.length'),2);
    assert.equal(a.run('redactWorkspace(S).changed'),false);
  }
});

test('three duplicate stops keep a distinct pending appointment after another callback closes',()=>{
  const a=app(); legacyState(a);
  a.run(`const id1='a-7700112233',id2='a-7700112299',id3='a-FAKE9000';
    S.accounts[id3]={...S.accounts[id2],id:id3};
    const appointment={commitmentId:'meeting',date:'2030-01-06',kind:'confirmed'};
    const callback={commitmentId:'call',date:'2030-01-05',kind:'vague'};
    S.notes[id1]={ret:appointment,commitmentHistory:[{at:'2030-01-01',action:'planned',plan:appointment}]};
    S.notes[id2]={ret:callback,commitmentHistory:[{at:'2030-01-02',action:'planned',plan:callback}]};
    S.notes[id3]={ret:null,commitmentHistory:[{at:'2030-01-03',action:'closed',plan:callback}]};
    redactWorkspace(S);
    const id=Object.keys(S.accounts).find(k=>S.accounts[k].name==='Synthetic Grill');`);
  assert.equal(a.run('S.notes[id].ret.commitmentId'),'meeting');
});
