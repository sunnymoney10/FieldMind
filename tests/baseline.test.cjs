const {test}=require('node:test');const assert=require('node:assert/strict');const {app,html}=require('./harness.cjs');const fixtures=require('./fixtures/scenarios.json');
function setup(){const a=app();a.set('fixtures',fixtures);return a;}
test('CSV handles quoted commas, multiline fields, BOM and TSV',()=>{const a=app();a.set('csv','\uFEFFName,Address\r\n"Synthetic, Inc","100 Fictional\nWay"');assert.equal(a.run('parseCSV(csv)[1][0]'),'Synthetic, Inc');assert.equal(a.run('parseCSV(csv)[1][1]'),'100 Fictional\nWay');assert.equal(a.run('parseCSV("Name\\tAddress\\nSynthetic\\t100 Fictional")[1][1]'),'100 Fictional');});
test('same street address with different supplied accounts remains separate',()=>{const a=setup();assert.equal(a.run('new Set(fixtures.sharedAddress.map(accountId)).size'),2);});
test('suites remain distinct with supplied identifiers',()=>{const a=setup();assert.equal(a.run('new Set(fixtures.suites.map(accountId)).size'),2);});
test('repeated identical imports do not duplicate accounts or detach notes',()=>{const a=setup();assert.equal(a.run(`incoming=rowsToAccounts(fixtures.mimoRows,guessMap(fixtures.mimoRows[0]),'mimo','b1');S.accounts=mergeImport({},incoming).accounts;id=Object.keys(S.accounts)[0];note(id).evidence.push({id:'retained'});S.accounts=mergeImport(S.accounts,incoming).accounts;Object.keys(S.accounts).length`),1);assert.equal(a.run('note(id).evidence[0].id'),'retained');assert.equal(a.run('S.accounts[id].suppressed'),true);});
test('suppression survives research import and suppressed records are excluded from research requests',()=>{const a=setup();a.run(`S.accounts.x={id:'x',name:'Synthetic',suppressed:true};v={premises:[{match:{id:'x'},researched_at:'2026-11-15',claims:[]}]};applyResearch(v,S.accounts,S.notes)`);assert.equal(a.run('S.accounts.x.suppressed'),true);assert.ok(!a.run(`researchRequest(['x'])`).includes('\n- '));});
test('historical MIMO records expose historical equipment and account context',()=>{const a=setup();a.run(`incoming=rowsToAccounts(fixtures.mimoRows,guessMap(fixtures.mimoRows[0]),'mimo','b1');S.accounts=mergeImport({},incoming).accounts;id=Object.keys(S.accounts)[0]`);assert.equal(a.run('entityModel(id).devices[0].device'),'Synthetic Legacy Thermostat');assert.ok(a.run('tabOverview(id)').includes('Not evidence of current equipment or eligibility'));});
test('contradictory research keeps conflict signals and links between claims',()=>{const a=setup();a.run(`S.accounts.x={id:'x',...fixtures.suites[0]};v=validateResearch(fixtures.contradictoryResearch);v.premises[0].match.addr=fixtures.suites[0].addr;applyResearch(v,S.accounts,S.notes)`);assert.equal(a.run(`readiness('x').k`),'check');assert.equal(a.run(`note('x').evidence.length`),2);assert.equal(a.run(`note('x').evidence[0].conflictsWith[0]===note('x').evidence[1].id`),true);});
// Known defects are executable characterizations, NOT acceptance of desired behavior.
test('building-only research stays unresolved across suites',()=>{const a=setup();assert.equal(a.run(`accounts={first:fixtures.suites[0],second:fixtures.suites[1]};matchAccount({name:'Synthetic Suite Tenant',addr:'100 Fictional Plaza'},accounts)`),null);});
test('re-import retains historical equipment, source rows, aliases and contact restrictions',()=>{
  const a=setup();
  a.run(`
    const original=rowsToAccounts(fixtures.mimoRows,guessMap(fixtures.mimoRows[0]),'mimo','one');
    const update=rowsToAccounts(fixtures.updatedRows,guessMap(fixtures.updatedRows[0]),'approved','two');
    const first=mergeImport({},original).accounts;
    const snapshot=JSON.stringify(first);
    S.accounts=mergeImport(first,[...update,...update]).accounts;
    S.accounts=mergeImport(S.accounts,[...update,...update]).accounts;
    const id=original[0].id, saved=S.accounts[id];
  `);
  assert.equal(a.run('saved.sourceRows.length'),3);
  assert.equal(a.run('saved.sourceRows[2]._batch'),'one');
  assert.equal(a.run('snapshot===JSON.stringify(first)'),true);
  assert.equal(a.run('update[0].sourceRows.length'),1);
  assert.equal(a.run('saved.altNames.includes(original[0].name)'),true);
  assert.equal(a.run('saved.suppressed'),true);
  assert.equal(a.run('devicesOf(saved)[0]'),'Synthetic Legacy Thermostat');
  assert.equal(a.run('researchRequest([id]).includes(saved.name)'),false);
  assert.equal(a.run('readiness(id).k'),'suppressed');
});
test('a legacy restriction without source rows survives an active update',()=>{
  const a=setup();
  assert.equal(a.run(`
    const incoming=rowsToAccounts(fixtures.updatedRows,guessMap(fixtures.updatedRows[0]),'approved','new');
    const id=incoming[0].id;
    mergeImport({[id]:{id,suppressed:true}},incoming).accounts[id].suppressed
  `),true);
});
test('KNOWN RISK: successive and simultaneous account changes both split premise identity',()=>{const a=setup();for(const kind of ['successiveAccounts','simultaneousAccounts']){a.set('kind',kind);assert.equal(a.run(`new Set(fixtures[kind].accounts.map(x=>accountId({acct:x.ref,addr:'300 Fictional Way'}))).size`),2);}});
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
