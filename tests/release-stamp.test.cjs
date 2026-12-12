// The offline helper's cache name comes from the deploy, never from a hand-bumped number.
// Hand bumps were the one line every parallel branch changed, so every merge between agents conflicted there.
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const R=path.join(__dirname,'..');
test('sw.js carries the placeholder the deploy stamps, and the deploy stamps and checks it',()=>{
  const sw=fs.readFileSync(path.join(R,'sw.js'),'utf8'), deploy=fs.readFileSync(path.join(R,'.github/workflows/deploy.yml'),'utf8');
  assert.match(sw,/const CACHE = "fieldmind-shell-dev";/,'no hand-numbered shell cache: the deploy names it');
  assert.match(deploy,/sed -i "s\/fieldmind-shell-dev\/fieldmind-shell-\$\{GITHUB_SHA::12\}\/" _site\/sw\.js/);
  assert.match(deploy,/grep -q "fieldmind-shell-\$\{GITHUB_SHA::12\}" _site\/sw\.js/,'the deploy fails if the stamp did not land');
});

test('only the latest main deploys, so an older run never overwrites a newer app',()=>{
  const wf=require('node:fs').readFileSync(require('node:path').join(__dirname,'../.github/workflows/deploy.yml'),'utf8');
  assert.match(wf,/git rev-parse origin\/main\)" != "\$GITHUB_SHA"/);
});

test('the deploy never publishes older than the live app, and CI refuses hand-bumped versions',()=>{
  const wf=require('node:fs').readFileSync(require('node:path').join(__dirname,'../.github/workflows/deploy.yml'),'utf8');
  const ci=require('node:fs').readFileSync(require('node:path').join(__dirname,'../.github/workflows/ci.yml'),'utf8');
  assert.match(wf,/merge-base --is-ancestor "\$full" "\$GITHUB_SHA"/,'live commit must be an ancestor of the one deploying');
  assert.doesNotMatch(wf,/fieldmind-shell-v\[0-9\]/,'no numeric version gate that the stamp would break');
  assert.match(ci,/const CACHE = "fieldmind-shell-dev"/,'CI keeps the placeholder');
  assert.match(ci,/Branch includes the latest main/,'old branches must take main first');
});

test('AGENTS.md tells agents the same release rule the workflows enforce',()=>{
  const a=require('node:fs').readFileSync(require('node:path').join(__dirname,'../AGENTS.md'),'utf8');
  assert.doesNotMatch(a,/bump `sw\.js`|fieldmind-shell-vN/,'no instruction to hand-bump the shell version');
  assert.match(a,/fieldmind-shell-dev/);
});
