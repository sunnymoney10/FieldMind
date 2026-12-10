// Spacing: things center on what they belong to. The rules from the measured spacing pass, held in place.
const {test}=require('node:test');const assert=require('node:assert/strict');const {html}=require('./harness.cjs');
test('headers center trailing controls on the title line, labels sit with their group, one gutter',()=>{
  assert.match(html,/html body \.today-h\{align-items:flex-start\}/);
  assert.match(html,/html body \.wd-head\{align-items:flex-start\}/);
  assert.match(html,/html body \.sg-h\{padding:12px 4px 4px\}/);
  assert.match(html,/html body \.ql-q\{margin:24px 0 10px!important\}/);
  assert.match(html,/@media \(max-width:600px\)\{ html body \.sheet \.body\{padding-left:18px;padding-right:18px\} \}/);
  assert.match(html,/\$\{pill\?`<div class="kc-pills">\$\{pill\}<\/div>`:""\}<\/div><button class="kc-x"/);
});
test('the opening mark centers between the top of the screen and the tagline',()=>{
  assert.match(html,/#fmLaunch \.fl-center\{flex:1;display:grid;place-items:center\}/);
  assert.match(html,/<svg class="fl-mark" viewBox="-2 7 124 102">/);
});
