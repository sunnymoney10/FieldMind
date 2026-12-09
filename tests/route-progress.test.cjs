// Route progress: worked stops stay as progress, deleted stops don't count. Synthetic data only.
const test=require('node:test'), assert=require('node:assert/strict');
const {app}=require('./harness.cjs');
test('logging a route stop counts it as done; the card reads "3 of 6" with no extra map marks',()=>{
  const a=app(); a.run('startReal(); mapRefresh=()=>{};');
  a.run(`for(let i=0;i<6;i++){ S.accounts['r'+i]={id:'r'+i,name:'Synthetic '+i,addr:i+' Fiction Ln'}; S.notes['r'+i]={}; }
    UI.mapRoute={ids:['r0','r1','r2','r3','r4','r5']}; routeDrop('r0'); routeDrop('r1');`);
  assert.equal(a.run('UI.mapRoute.done.join()'),'r0,r1');
  assert.equal(a.run('S.meta.route.done.join()'),'r0,r1');
  assert.equal(a.run('typeof routeProgress'),'undefined','no progress bar: the route card just counts "3 of 6"');
  assert.match(require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8'),/\$\{\(r\.done\?\.length\|\|0\)\+1\} of \$\{\(r\.done\?\.length\|\|0\)\+r\.ids\.length\}/);
});
test('a deleted stop leaves the route without counting as done',()=>{
  const a=app(); a.run('startReal(); mapRefresh=()=>{};');
  a.run(`S.accounts.x={id:'x',name:'Synthetic X',addr:'1 Fiction Ln'}; S.accounts.y={id:'y',name:'Synthetic Y',addr:'2 Fiction Ln'};
    UI.mapRoute={ids:['x','y']}; routeDrop('x', false);`);
  assert.equal(a.run('(UI.mapRoute.done||[]).length'),0);
});
test('finishing the route says how many stops were worked',()=>{
  const a=app(); a.run('startReal(); mapRefresh=()=>{};');
  a.run(`globalThis._t=[]; toast=(m)=>_t.push(m); ['p','q','s'].forEach((id,i)=>{ S.accounts[id]={id,name:'Synthetic '+id,addr:i+' Fiction Ln'}; });
    UI.mapRoute={ids:['p','q','s']}; routeDrop('p'); routeDrop('q'); routeDrop('s');`);
  assert.equal(a.run('UI.mapRoute'),null);
  assert.match(a.run('_t.at(-1)'),/all 3 stops worked/);
});
