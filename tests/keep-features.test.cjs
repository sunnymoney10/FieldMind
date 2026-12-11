// Features reps rely on. A "cleanup", restraint pass or old branch must never quietly remove one of these.
// If a test here fails, the change broke something reps use: put the feature back. Remove or loosen a test here
// only when the owner has asked in so many words for that feature to go (see docs/release-guardrails.md).
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'), path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const fn=name=>{ const i=src.indexOf('function '+name+'('); assert.ok(i>=0, name+' is missing'); return src.slice(i, src.indexOf('\n}\n', i)); };

test('business pins: a color and icon per kind of business, with the name beside the pin',()=>{
  const m=src.match(/const BIZ_ICON=\{([\s\S]*?)\};/); assert.ok(m,'BIZ_ICON is missing');
  const colors=new Set([...m[1].matchAll(/\["(#[0-9A-Fa-f]{6})"/g)].map(x=>x[1].toUpperCase()));
  assert.ok(colors.size>=8, `each kind keeps its own color (found ${colors.size})`);
  const d=fn('drawBizPins');
  assert.match(d,/const \[color,glyph\]=bizIconOf\(i\)/,'pin color comes from the kind of business');
  assert.match(d,/background:\$\{color\}/);
  assert.match(d,/<b\$\{show\?"":" hidden"\}>\$\{esc\(clip\(i\.name,28\)\)\}<\/b>/,'the business name label sits beside the pin');
  assert.match(d,/names=z>=16/,'names show from zoom 16');
});

test('satellite: sharp NC aerials, road and town names drawn on top',()=>{
  assert.match(src,/Orthoimagery_Latest_cached/,'NC OneMap aerials');
  assert.match(fn('satImageryLayers'),/maxNativeZoom:20/);
  assert.match(src,/pane:labelsOnly\?"fmLabels":"tilePane"/,'names have their own pane above the photo');
  assert.match(src,/labels=sat && S\.meta\.satLabels!==false/,'names are on by default over satellite');
  assert.match(src,/Roads and town names/,'and the rep can switch them');
});

test('business search: one request per area, remembered, with the kept list as a fallback',()=>{
  assert.doesNotMatch(src,/BIZ_CELLS|_cellCache/,'the split-into-squares search overloaded OpenStreetMap; keep one request per area');
  assert.match(src,/_bizCache/); assert.match(src,/bizKeptCovering/);
});

test('field tools stay: Open now, Find a strip, Come back, power check, Duke check, address search',()=>{
  for(const [what,re] of [['Open now chip',/"Open now"/],['Find a strip',/Find a strip/],['Come back filter',/sf==="return"/],
    ['power check on place cards',/function kcPowerSlot\(/],['Check with Duke',/Check with Duke/],
    ['Nominatim rate limit',/function nominatimFetch\(/],['Fifth/5th address retry',/ordinalSwap\(q\)!==q/],
    ['locally run vs chain',/function isLocallyRun\(/]])
    assert.match(src,re,what+' is missing');
});

test('workday, Days, payroll and enrollment flows stay',()=>{
  for(const name of ['openDays','openPayroll','enrollCard','enrollStages','techLine','markTracked','pendingInstalls'])
    assert.ok(src.includes('function '+name+'('), name+' is missing');
});
