const fs=require("node:fs");
const assert=require("node:assert/strict");
const test=require("node:test");
const html=fs.readFileSync(require("node:path").join(__dirname,"../index.html"),"utf8");
const start=html.indexOf("// ---- Retail utility evidence:"),end=html.indexOf("const HUD_LMI_SVC=",start);
assert.ok(start>=0&&end>start);
const code=html.slice(start,end);
const api=new Function(code+";return {utilityIdentity,reconcileUtilityClaims,parseUtilityClaims,utilityPointKey,servedLine,refineByTown,townUtility,powerLine,parseTownName};")();
const ok=(id,claims)=>({id,status:"ok",claims:claims.map(c=>typeof c==="string"?{name:c}:c)}),bad=id=>({id,status:"error"}),dep=ok("PNNL",["Duke Energy Progress, LLC"]),city=ok("city",[{name:"Wilson Energy",kind:"municipal"}]),coop=ok("coop",[{name:"South River EMC",kind:"cooperative"}]),none=ok("none",[]);
const rows=[
["DEP alias",[dep,none,none],"likely_campaign"],
["DEC not DEP",[ok("PNNL",["Duke Energy Carolinas LLC"]),none,none],"likely_other"],
["city only",[city,none,none],"likely_other"],
["coop only",[coop,none,none],"likely_other"],
["DEP + city",[dep,city,none],"conflict"],
["DEP + coop",[dep,coop,none],"conflict"],
["city + coop",[city,coop,none],"conflict"],
["multiple city names",[ok("city",["City A","City B"]),none,none],"conflict"],
["duplicate same provider",[dep,ok("alt",["Duke Energy Progress"]),none],"likely_campaign"],
["no data",[none,none,none],"unknown"],
["failed layer",[dep,none,bad("coop")],"unknown"],
["conflict survives failure",[dep,city,bad("coop")],"conflict"],
["generic Duke",[ok("PNNL",["Duke Energy"]),none,none],"unknown"],
["same name contradictory type",[ok("city",[{name:"X",kind:"municipal"}]),ok("coop",[{name:"X",kind:"cooperative"}]),none],"conflict"]
];
let tests=rows.map(([n,src,expected])=>[n,api.reconcileUtilityClaims(src,"Duke Energy Progress").status===expected]);
for(const [n,j] of [["malformed",{}],["partial",{features:[],exceededTransferLimit:true}],["unnamed",{features:[{attributes:{}}]}],["server error",{error:{code:500}}]]){let pass=false;try{api.parseUtilityClaims(j,{nameField:"NAME"})}catch(e){pass=true}tests.push([n,pass])}
tests.push(["cache separates adjacent points",api.utilityPointKey([35.123451,-78],"Duke Energy Progress")!==api.utilityPointKey([35.123459,-78],"Duke Energy Progress")],["cache separates campaigns",api.utilityPointKey([35,-78],"Duke Energy Progress")!==api.utilityPointKey([35,-78],"Duke Energy Carolinas")],["preserves claim date",api.parseUtilityClaims({features:[{attributes:{NAME:"City A"}}]},{nameField:"NAME",sourceDate:"2018"})[0].sourceDate==="2018"],["does not assert unknown as Duke",api.servedLine(api.reconcileUtilityClaims([none,none,none],"Duke Energy Progress")).startsWith("Utility unknown")]);
for(const [name,pass] of tests)test(name,()=>assert.equal(pass,true));

// Town limits sharpen the county-level map (the Smithfield case: every Johnston County point lists
// Duke and three town utilities; the town limits say which one). Synthetic points; public utility names.
const johnston=[ok("PNNL",[{name:"TOWN OF SELMA - (NC)",kind:"municipal"},{name:"TOWN OF SMITHFIELD - (NC)",kind:"municipal"},{name:"TOWN OF CLAYTON",kind:"municipal"},{name:"DUKE ENERGY PROGRESS - (NC)",kind:"investor"}]),none,none];
test("the federal map's Duke name is Duke",()=>assert.equal(api.utilityIdentity("DUKE ENERGY PROGRESS - (NC)"),"dep"));
test("inside Smithfield town limits: likely the town's power, not Duke",()=>{
  const r=api.refineByTown(api.reconcileUtilityClaims(johnston,"Duke Energy Progress"),"Smithfield");
  assert.equal(r.status,"town_power"); assert.equal(r.duke,false);
  const l=api.powerLine(r); assert.equal(l.tone,"bad"); assert.match(l.t,/Town Of Smithfield|Town of Smithfield/i); assert.match(l.t,/not Duke/);
});
test("outside every town's limits in a Duke county: likely Duke",()=>{
  const r=api.refineByTown(api.reconcileUtilityClaims(johnston,"Duke Energy Progress"),"");
  assert.equal(r.status,"likely_campaign"); assert.equal(api.powerLine(r).tone,"good");
});
test("a town without its own power changes nothing",()=>{
  const r=api.refineByTown(api.reconcileUtilityClaims(johnston,"Duke Energy Progress"),"Four Oaks");
  assert.equal(r.status,"likely_campaign");
});
test("a co-op overlap is never turned into a Duke answer",()=>{
  const sampson=[ok("PNNL",[{name:"SOUTH RIVER ELEC MEMBER CORP",kind:"cooperative"},{name:"DUKE ENERGY PROGRESS - (NC)",kind:"investor"}]),none,none];
  const r=api.refineByTown(api.reconcileUtilityClaims(sampson,"Duke Energy Progress"),"");
  assert.equal(r.status,"conflict"); assert.equal(api.powerLine(r).tone,"warn");
});
test("town map unreachable: the county answer stands",()=>{
  const r=api.refineByTown(api.reconcileUtilityClaims(johnston,"Duke Energy Progress"),null);
  assert.equal(r.status,"conflict");
});
test("town names parse from the Census answer",()=>{
  assert.equal(api.parseTownName({features:[{attributes:{NAME:"Smithfield town",BASENAME:"Smithfield"}}]}),"Smithfield");
  assert.equal(api.parseTownName({features:[]}),"");
  assert.throws(()=>api.parseTownName({error:{code:500}}));
});
