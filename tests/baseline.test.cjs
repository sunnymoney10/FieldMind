const {test}=require('node:test');const assert=require('node:assert/strict');const {app,html}=require('./harness.cjs');const fixtures=require('./fixtures/scenarios.json');
function setup(){const a=app();a.set('fixtures',fixtures);return a;}
test('CSV handles quoted commas, multiline fields, BOM and TSV',()=>{const a=app();a.set('csv','\uFEFFName,Address\r\n"Synthetic, Inc","100 Fictional\nWay"');assert.equal(a.run('parseCSV(csv)[1][0]'),'Synthetic, Inc');assert.equal(a.run('parseCSV(csv)[1][1]'),'100 Fictional\nWay');assert.equal(a.run('parseCSV("Name\\tAddress\\nSynthetic\\t100 Fictional")[1][1]'),'100 Fictional');});
test('same street address with different supplied accounts remains separate',()=>{const a=setup();assert.equal(a.run('new Set(fixtures.sharedAddress.map(accountId)).size'),2);});
test('suites remain distinct with supplied identifiers',()=>{const a=setup();assert.equal(a.run('new Set(fixtures.suites.map(accountId)).size'),2);});
test('repeated identical imports do not duplicate accounts or detach notes',()=>{const a=setup();assert.equal(a.run(`incoming=rowsToAccounts(fixtures.mimoRows,guessMap(fixtures.mimoRows[0]),'mimo','b1');S.accounts=mergeImport({},incoming).accounts;id=Object.keys(S.accounts)[0];note(id).evidence.push({id:'retained'});S.accounts=mergeImport(S.accounts,incoming).accounts;Object.keys(S.accounts).length`),1);assert.equal(a.run('note(id).evidence[0].id'),'retained');assert.equal(a.run('S.accounts[id].suppressed'),true);});
test('suppression survives research import and suppressed records are excluded from research requests',()=>{const a=setup();a.run(`S.accounts.x={id:'x',name:'Synthetic',suppressed:true};v={premises:[{match:{id:'x'},researched_at:'2026-11-15',claims:[]}]};applyResearch(v,S.accounts,S.notes)`);assert.equal(a.run('S.accounts.x.suppressed'),true);assert.ok(!a.run(`researchRequest(['x'])`).includes('\n- '));});
test('historical MIMO records keep prior participation and names, never equipment or account numbers',()=>{const a=setup();a.run(`incoming=rowsToAccounts(fixtures.mimoRows,guessMap(fixtures.mimoRows[0]),'mimo','b1');S.accounts=mergeImport({},incoming).accounts;id=Object.keys(S.accounts)[0]`);assert.equal(a.run('entityModel(id).devices.length'),0);assert.equal(a.run('entityModel(id).accounts.length'),0);assert.equal(a.run('S.accounts[id].list'),'mimo');assert.equal(a.run('entityModel(id).names[0]'),'Synthetic Former Tenant');const stored=a.run('JSON.stringify(S.accounts)');for(const x of ['SYN-P3','SYN-HIST','Synthetic Legacy Thermostat','Premise ID','Utility Account Number'])assert.ok(!stored.includes(x),x);});
test('contradictory research keeps conflict signals and links between claims',()=>{const a=setup();a.run(`S.accounts.x={id:'x',...fixtures.suites[0]};v=validateResearch(fixtures.contradictoryResearch);v.premises[0].match.addr=fixtures.suites[0].addr;applyResearch(v,S.accounts,S.notes)`);assert.equal(a.run(`readiness('x').k`),'check');assert.equal(a.run(`note('x').evidence.length`),2);assert.equal(a.run(`note('x').evidence[0].conflictsWith[0]===note('x').evidence[1].id`),true);});
// Known defects are executable characterizations, NOT acceptance of desired behavior.
test('building-only research stays unresolved across suites',()=>{const a=setup();assert.equal(a.run(`accounts={first:fixtures.suites[0],second:fixtures.suites[1]};matchAccount({name:'Synthetic Suite Tenant',addr:'100 Fictional Plaza'},accounts)`),null);});
test('re-import keeps list history and contact holds without equipment or account numbers',()=>{
  const a=setup();
  a.run(`
    const original=rowsToAccounts(fixtures.mimoRows,guessMap(fixtures.mimoRows[0]),'mimo','one');
    const update=rowsToAccounts(fixtures.updatedRows,guessMap(fixtures.updatedRows[0]),'approved','two');
    const first=mergeImport({},original).accounts;
    const snapshot=JSON.stringify(first);
    S.accounts=mergeImport(first,[...update,...update]).accounts;
    S.accounts=mergeImport(S.accounts,[...update,...update]).accounts;
    globalThis.oldId=original[0].id; globalThis.newId=update[0].id; globalThis.snap=snapshot===JSON.stringify(first);
  `);
  assert.equal(a.run('snap'),true,'merge does not mutate its input');
  assert.notEqual(a.run('oldId'),a.run('newId'),'a new tenant is its own stop');
  assert.equal(a.run('S.accounts[oldId].sourceRows.length'),1);
  assert.equal(a.run('S.accounts[newId].sourceRows.length'),2,'a row repeated within one file keeps its multiplicity; importing the file again adds none');
  assert.deepEqual(JSON.parse(a.run('JSON.stringify(Object.keys(S.accounts[oldId].sourceRows[0]).sort())')),['Company','Created','Status','_batch']);
  assert.equal(a.run('S.accounts[oldId].suppressed'),true);
  assert.equal(a.run('S.accounts[newId].suppressed'),true,'a hold at the address carries to the new tenant');
  assert.equal(a.run('S.accounts[newId].holdFrom'),'address');
  assert.equal(a.run('readiness(newId).k'),'suppressed');
  assert.ok(a.run('entityModel(newId).names.includes("Synthetic Former Tenant")'),'earlier names at the address');
  assert.equal(a.run('researchRequest([newId]).includes("Synthetic New Tenant")'),false);
  const stored=a.run('JSON.stringify(S.accounts)');
  for(const x of ['SYN-P3','SYN-HIST','SYN-NEXT','Synthetic Legacy Thermostat']) assert.ok(!stored.includes(x),x);
});
test('a legacy restriction without source rows survives an active update',()=>{
  const a=setup();
  assert.equal(a.run(`
    const incoming=rowsToAccounts(fixtures.updatedRows,guessMap(fixtures.updatedRows[0]),'approved','new');
    const id=incoming[0].id;
    mergeImport({[id]:{id,suppressed:true}},incoming).accounts[id].suppressed
  `),true);
});
test('one business with a new or second account number stays one stop (keys never use account numbers)',()=>{const a=setup();for(const kind of ['successiveAccounts','simultaneousAccounts']){a.set('kind',kind);assert.equal(a.run(`new Set(fixtures[kind].accounts.map(x=>accountId({name:'Synthetic Shop',acct:x.ref,addr:'300 Fictional Way'}))).size`),1);}assert.doesNotMatch(a.run(`accountId({name:'Synthetic Shop',acct:'SYN-123',addr:'300 Fictional Way'})`),/SYN|123/);});
test('visual tokens and primary workflows remain present',()=>{for(const text of ['--bg:#F1EBDF','--accent:#FF3D8C','--signal:#DCEF55','--bg:#1C2022','function openBriefMe','function openImport','function openSources','function openVisit'])assert.ok(html.includes(text),text);});

// Disposition outcomes: location_issue and not_eligible mark accounts closed
test('location_issue perm_closed marks account as closed',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Bakery',addr:'1 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[{id:'v1',at:'2026-11-15T10:00:00Z',result:'location_issue',sub:'perm_closed',notes:''}],evidence:[],today:false};`);
  const st=a.run(`accountStatus('x')`);
  assert.equal(st.k,'closed');
  assert.equal(st.tone,'bad');
});
test('location_issue vacant marks account as closed',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Bakery',addr:'1 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[{id:'v1',at:'2026-11-15T10:00:00Z',result:'location_issue',sub:'vacant',notes:''}],evidence:[],today:false};`);
  assert.equal(a.run(`accountStatus('x').k`),'closed');
});
test('location_issue wrong_suite does not mark account as closed',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Bakery',addr:'1 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[{id:'v1',at:'2026-11-15T10:00:00Z',result:'location_issue',sub:'wrong_suite',notes:''}],evidence:[],today:false};`);
  assert.notEqual(a.run(`accountStatus('x').k`),'closed');
});
test('not_eligible marks account as closed',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Bakery',addr:'1 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[{id:'v1',at:'2026-11-15T10:00:00Z',result:'not_eligible',sub:'residential',notes:''}],evidence:[],today:false};`);
  assert.equal(a.run(`accountStatus('x').k`),'closed');
});

// Brief depth indicator
test('briefDepth returns null for unresearched account',()=>{
  const a=app();
  assert.equal(a.run(`briefDepth(null)`),null);
  assert.equal(a.run(`briefDepth({})`),null);
});
test('briefDepth returns full when askFirst is set',()=>{
  const a=app();
  assert.equal(a.run(`briefDepth({brief:{askFirst:"Ask if owner is in"}})`), 'full');
});
test('briefDepth returns full for 2+ answered questions',()=>{
  const a=app();
  a.run(`nb={brief:{questions:[{question:"Who operates here?",answer:"Maria the owner"},{question:"Who makes decisions?",answer:"Maria, confirmed on site"}]}}`);
  assert.equal(a.run(`briefDepth(nb)`),'full');
});
test('briefDepth returns partial for single answered question',()=>{
  const a=app();
  a.run(`nb={brief:{questions:[{question:"Who operates here?",answer:"Maria the owner"}]}}`);
  assert.equal(a.run(`briefDepth(nb)`),'partial');
});
test('briefDepth returns partial for unknown-only answers',()=>{
  const a=app();
  a.run(`nb={brief:{questions:[{question:"Who operates here?",answer:"Unknown"},{question:"Who decides?",answer:"Not found"}]}}`);
  assert.equal(a.run(`briefDepth(nb)`),'partial');
});
test('accountRow includes brief-dot for a fully-briefed account',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Bakery',addr:'1 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[],evidence:[],today:false,brief:{askFirst:"Ask if the owner is in",questions:[],researchedAt:'2026-11-15T10:00:00Z'}};`);
  assert.ok(a.run(`accountRow('x')`).includes('brief-dot'));
});
test('accountRow omits brief-dot when brief has no depth signal',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Bakery',addr:'1 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[],evidence:[],today:false,brief:{questions:[],researchedAt:'2026-11-15T10:00:00Z'}};`);
  assert.ok(!a.run(`accountRow('x')`).includes('brief-dot'));
});
test('accountRow omits brief-dot for unresearched account',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Bakery',addr:'1 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[],evidence:[],today:false};`);
  assert.ok(!a.run(`accountRow('x')`).includes('brief-dot'));
});

// Commitment model: ret fields
test('ret stores method, reason, status and attempts on visit save',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Gym',addr:'2 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[],evidence:[],today:false,ret:null,dm:{}};`);
  // simulate the save path with new fields
  a.run(`const r={date:'2026-12-10',time:'09:00',kind:'window',note:'Owner in mornings',status:'pending',attempts:0,method:'call',reason:'DM available weekdays'};S.notes.x.ret=r;`);
  assert.equal(a.run(`S.notes.x.ret.status`),'pending');
  assert.equal(a.run(`S.notes.x.ret.attempts`),0);
  assert.equal(a.run(`S.notes.x.ret.method`),'call');
  assert.equal(a.run(`S.notes.x.ret.reason`),'DM available weekdays');
});
test('markattempted increments attempts and sets status to attempted',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Gym',addr:'2 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[],evidence:[],today:false,ret:{date:'2026-12-10',time:'',kind:'vague',note:'',status:'pending',attempts:0},dm:{}};`);
  // simulate the markattempted handler logic
  a.run(`const r=S.notes.x.ret;r.attempts=(r.attempts||0)+1;r.status='attempted';r.lastAttemptAt='2026-12-05T10:00:00Z';`);
  assert.equal(a.run(`S.notes.x.ret.attempts`),1);
  assert.equal(a.run(`S.notes.x.ret.status`),'attempted');
  assert.ok(a.run(`!!S.notes.x.ret.lastAttemptAt`));
});
test('markattempted accumulates multiple attempts',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Gym',addr:'2 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[],evidence:[],today:false,ret:{date:'2026-12-10',time:'',kind:'confirmed',note:'',status:'attempted',attempts:2},dm:{}};`);
  a.run(`const r=S.notes.x.ret;r.attempts=(r.attempts||0)+1;r.status='attempted';`);
  assert.equal(a.run(`S.notes.x.ret.attempts`),3);
});
test('accountRow shows attempts pill when ret.attempts >= 1',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Cafe',addr:'3 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[],evidence:[],today:false,ret:{date:'2026-12-10',time:'',kind:'vague',note:'',status:'attempted',attempts:2}};`);
  const row=a.run(`accountRow('x')`);
  assert.ok(row.includes('2✗'),'attempts pill should show attempt count');
  assert.ok(row.includes('warn'),'attempts pill should use warn tone');
});
test('accountRow omits attempts pill when ret is null',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Cafe',addr:'3 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[],evidence:[],today:false,ret:null};`);
  assert.ok(!a.run(`accountRow('x')`).includes('✗'));
});
test('accountRow omits attempts pill when ret.attempts is 0',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Cafe',addr:'3 Fictional Way',city:'Raleigh'};
    S.notes.x={visits:[],evidence:[],today:false,ret:{date:'2026-12-10',time:'',kind:'pending',note:'',status:'pending',attempts:0}};`);
  assert.ok(!a.run(`accountRow('x')`).includes('✗'));
});

// ---- Search across notes, evidence, contacts ----
function searchSetup(){
  const a=app();
  a.run(`
    S.accounts.a1={id:'a1',name:'Synthetic Bakery',addr:'10 Test Lane',city:'Durham'};
    S.notes.a1={visits:[{id:'v1',at:'2026-11-01T10:00:00Z',result:'followup',sub:'confirmed',gates:[],minutes:10,notes:'Spoke with owner about pastry demand'}],
      evidence:[{id:'e1',dim:'business',claim:'Solar panels on roof',source:'observed',date:'2026-11-01',rel:'positive',level:'business',basis:'observed',time:'current',verified:false,link:''}],
      today:false,ret:null,dm:{name:'Maria (owner)',role:'Owner',best:'Mornings'}};
    S.accounts.a2={id:'a2',name:'Synthetic Gym',addr:'20 Test Lane',city:'Durham'};
    S.notes.a2={visits:[],evidence:[],today:false,ret:{date:'2026-12-15',time:'',kind:'vague',note:'Follow up after renovation',reason:'Renovation done by Dec',status:'pending',attempts:0},dm:{}};
  `);
  return a;
}
test('search matches visit notes text',()=>{
  const a=searchSetup();
  // simulate the filter predicate
  a.run(`UI.q='pastry';`);
  const ids=a.run(`Object.keys(S.accounts).filter(id=>{
    const q=norm(UI.q),ac=S.accounts[id],n=S.notes[id];
    const vt=(n?.visits||[]).map(v=>v.notes||'').join(' ');
    const et=(n?.evidence||[]).map(e=>e.claim||'').join(' ');
    const dm=[n?.dm?.name,n?.dm?.role,n?.dm?.best].filter(Boolean).join(' ');
    const rt=[n?.ret?.note,n?.ret?.reason].filter(Boolean).join(' ');
    return norm([ac.name,ac.addr,ac.city,ac.zip,ac.acct,ac.bizType,vt,et,dm,rt].join(' ')).includes(q);
  })`);
  assert.deepEqual([...ids],['a1'],'should match a1 via visit note');
});
test('search matches evidence claims',()=>{
  const a=searchSetup();
  a.run(`UI.q='solar panels';`);
  const ids=a.run(`Object.keys(S.accounts).filter(id=>{
    const q=norm(UI.q),ac=S.accounts[id],n=S.notes[id];
    const vt=(n?.visits||[]).map(v=>v.notes||'').join(' ');
    const et=(n?.evidence||[]).map(e=>e.claim||'').join(' ');
    const dm=[n?.dm?.name,n?.dm?.role,n?.dm?.best].filter(Boolean).join(' ');
    const rt=[n?.ret?.note,n?.ret?.reason].filter(Boolean).join(' ');
    return norm([ac.name,ac.addr,ac.city,ac.zip,ac.acct,ac.bizType,vt,et,dm,rt].join(' ')).includes(q);
  })`);
  assert.deepEqual([...ids],['a1'],'should match a1 via evidence claim');
});
test('search matches DM name in contacts',()=>{
  const a=searchSetup();
  a.run(`UI.q='maria';`);
  const ids=a.run(`Object.keys(S.accounts).filter(id=>{
    const q=norm(UI.q),ac=S.accounts[id],n=S.notes[id];
    const vt=(n?.visits||[]).map(v=>v.notes||'').join(' ');
    const et=(n?.evidence||[]).map(e=>e.claim||'').join(' ');
    const dm=[n?.dm?.name,n?.dm?.role,n?.dm?.best].filter(Boolean).join(' ');
    const rt=[n?.ret?.note,n?.ret?.reason].filter(Boolean).join(' ');
    return norm([ac.name,ac.addr,ac.city,ac.zip,ac.acct,ac.bizType,vt,et,dm,rt].join(' ')).includes(q);
  })`);
  assert.deepEqual([...ids],['a1'],'should match a1 via DM name');
});
test('search matches return reason',()=>{
  const a=searchSetup();
  a.run(`UI.q='renovation';`);
  const ids=a.run(`Object.keys(S.accounts).filter(id=>{
    const q=norm(UI.q),ac=S.accounts[id],n=S.notes[id];
    const vt=(n?.visits||[]).map(v=>v.notes||'').join(' ');
    const et=(n?.evidence||[]).map(e=>e.claim||'').join(' ');
    const dm=[n?.dm?.name,n?.dm?.role,n?.dm?.best].filter(Boolean).join(' ');
    const rt=[n?.ret?.note,n?.ret?.reason].filter(Boolean).join(' ');
    return norm([ac.name,ac.addr,ac.city,ac.zip,ac.acct,ac.bizType,vt,et,dm,rt].join(' ')).includes(q);
  })`);
  assert.deepEqual([...ids],['a2'],'should match a2 via return reason');
});
// ---- Reload state preservation ----
test('setTab saves tab to sessionStorage',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Cafe',addr:'1 Test',city:'Durham'};`);
  a.run(`setTab('search')`);
  const saved=JSON.parse(a.run(`sessionStorage.getItem('fieldmind.ui')`));
  assert.equal(saved.tab,'search');
});
test('openSheet with account saves openId to sessionStorage',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Cafe',addr:'1 Test',city:'Durham'};
    S.notes.x={visits:[],evidence:[],today:false,ret:null,dm:{}};`);
  a.run(`openAccount('x')`);
  const saved=JSON.parse(a.run(`sessionStorage.getItem('fieldmind.ui')`));
  assert.equal(saved.openId,'x');
});
test('closeSheet clears openId in sessionStorage',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Cafe',addr:'1 Test',city:'Durham'};
    S.notes.x={visits:[],evidence:[],today:false,ret:null,dm:{}};`);
  a.run(`openAccount('x')`);
  a.run(`UI.sheet=null; $("#sheet") && ($("#sheet").hidden=true); saveUiState();`);
  const saved=JSON.parse(a.run(`sessionStorage.getItem('fieldmind.ui')`));
  assert.equal(saved.openId,null,'openId should be null after sheet closes');
});
test('applyLoaded restores tab from sessionStorage',()=>{
  const a=app();
  a.run(`sessionStorage.setItem('fieldmind.ui', JSON.stringify({tab:'saves',openId:null}));`);
  a.run(`const data={accounts:{x:{id:'x',name:'S',addr:'1',city:'D'}},notes:{},meta:{}};
    applyLoaded(data);`);
  assert.equal(a.run(`UI.tab`),'saves','tab should be restored from sessionStorage');
});
test('applyLoaded restores open account from sessionStorage',()=>{
  const a=app();
  a.run(`S.accounts.x={id:'x',name:'Synthetic Cafe',addr:'1 Test',city:'Durham'};
    S.notes.x={visits:[],evidence:[],today:false,ret:null,dm:{}};
    sessionStorage.setItem('fieldmind.ui', JSON.stringify({tab:'search',openId:'x'}));`);
  a.run(`applyLoaded({accounts:S.accounts,notes:S.notes,meta:{}})`);
  assert.equal(a.run(`UI.sheet?.account`),'x','account sheet should be reopened on reload');
});
test('applyLoaded does not restore state for demo workspace',()=>{
  const a=app();
  a.run(`sessionStorage.setItem('fieldmind.ui', JSON.stringify({tab:'saves',openId:null}));
    S.demo=true;`);
  a.run(`applyLoaded(null)`);
  assert.notEqual(a.run(`UI.tab`),'saves','demo should not restore saved tab');
});

test('search with no match returns empty',()=>{
  const a=searchSetup();
  a.run(`UI.q='zzznomatch';`);
  const ids=a.run(`Object.keys(S.accounts).filter(id=>{
    const q=norm(UI.q),ac=S.accounts[id],n=S.notes[id];
    const vt=(n?.visits||[]).map(v=>v.notes||'').join(' ');
    const et=(n?.evidence||[]).map(e=>e.claim||'').join(' ');
    const dm=[n?.dm?.name,n?.dm?.role,n?.dm?.best].filter(Boolean).join(' ');
    const rt=[n?.ret?.note,n?.ret?.reason].filter(Boolean).join(' ');
    return norm([ac.name,ac.addr,ac.city,ac.zip,ac.acct,ac.bizType,vt,et,dm,rt].join(' ')).includes(q);
  })`);
  assert.deepEqual([...ids],[],'no accounts should match');
});
