// Restoring a pasted backup never loses the current workspace. Synthetic data only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {app,html}=require('./harness.cjs');

test('restore validates record collections, drops orphan notes and accepts empty and legacy workspaces',()=>{
  const a=app();
  for(const input of [{accounts:[]},{accounts:'invalid'},{accounts:{s:null}},{accounts:{},notes:{'a-1':{}}},{fieldmind:2,accounts:{}}]){
    a.set('input',input); assert.throws(()=>a.run('readBackup(JSON.stringify(input))'));
  }
  for(const input of [{fieldmind:1,accounts:{},notes:{},meta:{}},{accounts:{s:{id:'s',name:'Synthetic'}}}]){
    a.set('input',input);assert.equal(a.run('Object.keys(readBackup(JSON.stringify(input)).accounts).length'),Object.keys(input.accounts).length);
  }
  a.set('input',{accounts:{s:{id:'s',name:'Synthetic'}},notes:{s:{},gone:{}}});
  assert.deepEqual(Object.keys(a.run('readBackup(JSON.stringify(input)).notes')),['s'],'a note whose stop is gone is dropped, not restored');
});

test('failed device restore keeps the live workspace and pasted backup, then retries and reloads',async()=>{
  const browser=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',r=>r.request().url()==='https://fieldmind.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());
    await page.goto('https://fieldmind.test/'); await page.waitForFunction(()=>Store.mode==='local');
    const before=await page.evaluate(()=>{
      S.accounts.existing={id:'existing',name:'Synthetic Original',addr:'1 Example Road'};
      note('existing').ret={kind:'vague',date:'2030-01-02'}; Store.saveLocal();
      openRestore();return localStorage.getItem('fieldmind.v1');
    });
    const backup=JSON.stringify({fieldmind:1,accounts:{
      anchor:{id:'anchor',name:'Synthetic Anchor',addr:'2 Example Road',list:'mimo'},
      found:{id:'found',name:'Synthetic Annex',addr:'3 Example Road',discovery:{kind:'assisted',anchorId:'anchor'}}
    },notes:{found:{visits:[],participation:[{id:'event',kind:'upgrade',date:'2030-01-01'}]}},meta:{_fieldMigration:{phase:'copy'}}});
    await page.locator('#rtext').fill(backup);
    await page.evaluate(()=>{
      window.originalWrite=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(key==='fieldmind.v1') throw Error('Synthetic quota');
        return originalWrite.call(this,key,value);
      };
    });
    const restore=async()=>{
      await page.locator('[data-act=dorestore]').click();
      await page.locator('#modalYes').click();
    };
    await restore(); await page.getByText('Restore could not be saved.',{exact:false}).waitFor();
    assert.equal(await page.locator('#rtext').inputValue(),backup);
    assert.equal(await page.evaluate(()=>localStorage.getItem('fieldmind.v1')),before);
    assert.equal(await page.evaluate(()=>S.notes.existing.ret.date),'2030-01-02');
    await page.evaluate(()=>{Storage.prototype.setItem=originalWrite;});
    await restore(); await page.getByText('Backup restored',{exact:true}).waitFor();
    await page.reload(); await page.waitForFunction(()=>Store.ready && S.accounts.found);
    assert.deepEqual(await page.evaluate(()=>Object.keys(S.accounts).sort()),['anchor','found']);
    assert.equal(await page.evaluate(()=>S.accounts.found.discovery.anchorId),'anchor');
    assert.equal(await page.evaluate(()=>S.notes.found.participation[0].kind),'upgrade');
    assert.equal(await page.evaluate(()=>S.meta._fieldMigration),undefined);
  }finally{await browser.close();}
});

test('signed in, a restore that fails partway writes the current records back to the account',async()=>{
  const a=app();
  a.run(`S={accounts:{keep:{id:'keep',name:'Synthetic Keep'}},notes:{keep:{visits:[{id:'v',result:'dm_absent',at:'2030-01-01T10:00:00Z'}]}},meta:{target:200},demo:false};
    Store.mode='cloud'; globalThis.calls=[]; globalThis.failOn='new';
    Store.saveAccounts=async()=>{calls.push('accounts:'+Object.keys(S.accounts).join(','));};
    Store.deleteNote=async id=>{calls.push('delete:'+id);};
    Store.saveNote=async id=>{calls.push('note:'+id); if(id===failOn) throw Error('Synthetic write failure');};
    globalThis.toast=m=>{globalThis.lastToast=m;};`);
  const ok=await a.run(`applyRestore({accounts:{new:{id:'new',name:'Synthetic New'}},notes:{new:{}},meta:{target:200},demo:false})`);
  assert.equal(ok,false);
  assert.equal(a.run('Object.keys(S.accounts).join()'),'keep','the current records are back on screen');
  assert.equal(a.run('calls.join()'),'accounts:new,delete:keep,note:new,accounts:keep,delete:new,note:keep','and written back to the account');
  assert.match(a.run('lastToast'),/current records are still here/);
  a.run(`calls=[]; Store.saveNote=async id=>{calls.push('note:'+id); throw Error('Synthetic write failure');};`);
  await a.run(`applyRestore({accounts:{new:{id:'new',name:'Synthetic New'}},notes:{new:{}},meta:{target:200},demo:false})`);
  assert.match(a.run('lastToast'),/copy a backup/,'when the write-back fails too, it says so');
});
