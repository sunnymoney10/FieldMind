// The opening screen: our own mark, never stuck on screen, never in the way of automated checks.
const {test}=require('node:test');const assert=require('node:assert/strict');const {html}=require('./harness.cjs');
test('the opening screen shows the brain and beacon, then leaves once stops load or after a failsafe',()=>{
  assert.match(html,/<div id="fmLaunch" aria-hidden="true">/);
  assert.match(html,/the brains of the operation/);
  assert.match(html,/Store\.init\(\)\.catch\(\(\)=>\{\}\)\.finally\(\(\)=>window\.fmLaunchDone\?\.\(\)\)/);
  assert.match(html,/setTimeout\(window\.fmLaunchDone,3500\)/);
  assert.match(html,/prefers-reduced-motion:reduce\)\{ #fmLaunch .fl-glow/);
  assert.doesNotMatch(html.match(/<div id="fmLaunch"[\s\S]*?<\/script>/)[0],/meta|instagram|threads/i);
});
