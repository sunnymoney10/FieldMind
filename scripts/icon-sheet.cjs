// Regenerates design-system/assets/Icons/contact-sheet.png from the app's own icon set (FMI in index.html).
// Run: node scripts/icon-sheet.cjs
const fs=require('fs'),path=require('path');const {app}=require('../tests/harness.cjs');const {chromium}=require('playwright');
const FMI=JSON.parse(app().run('JSON.stringify(FMI)'));
const svg=(v,s)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${v}</svg>`;
const cells=Object.entries(FMI).map(([k,v])=>`<div class="c${k.startsWith('b_')?' b':''}">${svg(v,40)}${svg(v,20)}<span>${k.replace(/_/g,'-')}</span></div>`).join('');
const html=`<!doctype html><meta charset=utf-8><style>body{margin:0;padding:24px;background:#F1EBDF;color:#1C2022;font:500 12px Inter,system-ui}h1{font:800 22px Inter,system-ui;margin:0 0 4px}p{margin:0 0 16px;color:#5b5f60}
.g{display:grid;grid-template-columns:repeat(9,1fr);gap:10px}.c{background:#fff;border-radius:14px;padding:12px 4px 8px;display:flex;flex-direction:column;align-items:center;gap:8px}.c.b svg:first-child{background:#5F6B7A;color:#fff;border-radius:50%;padding:7px;box-sizing:content-box;width:26px;height:26px}span{color:#5b5f60}</style>
<h1>FieldMind icons</h1><p>One bold line, one point. 24 grid · 2.2 round stroke · currentColor. Shown at 40 and 20 px.</p><div class="g">${cells}</div>`;
(async()=>{ const b=await chromium.launch({executablePath:process.env.FIELDMIND_CHROMIUM,args:['--no-sandbox']}); const p=await b.newPage({viewport:{width:1000,height:400},deviceScaleFactor:2});
  await p.setContent(html); await p.screenshot({path:path.join(__dirname,'../design-system/assets/Icons/contact-sheet.png'),fullPage:true}); await b.close(); })();
