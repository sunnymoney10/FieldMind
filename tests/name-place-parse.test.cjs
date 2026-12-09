// Pure parsing for pasted map shares and known names. Synthetic data only.
const {test}=require('node:test');const assert=require('node:assert/strict');const {app:mk}=require('./harness.cjs');
const app=()=>{ const a=mk(); return {run:c=>JSON.parse(JSON.stringify(a.run(c)))}; };
test('reads a Google Maps place link: name and map spot',()=>{
  const a=app();
  const p=a.run(`parseSharedPlace("https://www.google.com/maps/place/Synthetic+Tire+%26+Lube/@35.0012,-78.3301,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d35.0011!4d-78.3299")`);
  assert.equal(p.name,'Synthetic Tire & Lube'); assert.deepEqual(p.pin,{lat:35.0011,lon:-78.3299});
});
test('reads shared text: name, address, phone, website',()=>{
  const a=app();
  const p=a.run(`parseSharedPlace("Synthetic Nails, 9 Fictional Blvd Ste 4, Clinton, NC 28328 · 4.6 ★★★★★ (88) · (910) 555-0142 · syntheticnails.example.com https://maps.app.goo.gl/x")`);
  assert.equal(p.name,'Synthetic Nails'); assert.equal(p.addr,'9 Fictional Blvd Ste 4'); assert.equal(p.city,'Clinton'); assert.equal(p.zip,'28328');
  assert.equal(p.phone,'(910) 555-0142'); assert.equal(p.website,'https://syntheticnails.example.com/');
});
test('reads an Apple Maps share',()=>{
  const a=app();
  const p=a.run(`parseSharedPlace("https://maps.apple.com/?address=3%20Imaginary%20Way,%20Clinton,%20NC%20%2028328&ll=35.002,-78.331&q=Synthetic%20Florist")`);
  assert.equal(p.name,'Synthetic Florist'); assert.equal(p.addr,'3 Imaginary Way'); assert.deepEqual(p.pin,{lat:35.002,lon:-78.331});
});
test('county owner names read the way people say them; companies are not people',()=>{
  const a=app();
  assert.deepEqual(a.run(`parcelPeople({ownname:"QUILL TESSA M & QUILL DEV", ownname2:"SYNTHETIC HOLDINGS LLC"})`),['Tessa M Quill','Dev Quill']);
  assert.deepEqual(a.run(`parcelPeople({ownname:"Quill, Tessa"})`),['Tessa Quill']);
  assert.equal(a.run(`personName("Owner: Marisol Synthetic (since 2019)")`),'Marisol Synthetic');
  assert.equal(a.run(`personName("Synthetic Ventures LLC")`),'');
});
test('names match by any word, three letters in',()=>{
  const a=app();
  const r=a.run(`peopleMatching("synth", [{name:"Marisol Synthetic"},{name:"Dev Quill"}]).map(p=>p.name)`);
  assert.deepEqual([...r],['Marisol Synthetic']);
  assert.equal(a.run(`peopleMatching("ma", [{name:"Marisol Synthetic"}]).length`),0);
});
