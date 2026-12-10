const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const html=fs.readFileSync(require("node:path").join(__dirname,"../index.html"),"utf8");
const src=html.slice(html.indexOf("function osmAddressParts("),html.indexOf("function osmFillNeeded("));
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim(),OSM_MATCH_MI=.125,nameTokens=x=>norm(x).split(" ").filter(t=>t.length>2);
const account={name:"Example Nails",addr:"100 Main Street Suite 2",city:"Exampletown",zip:"12345"};
const candidate={name:"Example Nails",addr:"100 Main St",city:"Exampletown",zip:"12345",tags:{"addr:unit":"2"},ll:[0,0]};
const S={accounts:{a:account}},geoOf=()=>[0,0],geoDist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const api=new Function("norm","S","geoOf","geoDist","OSM_MATCH_MI","nameTokens",src+";return {osmAddressParts,osmExactIdentity,osmMatchFor}")(norm,S,geoOf,geoDist,OSM_MATCH_MI,nameTokens);
const ok=(x,y=candidate)=>api.osmExactIdentity(x,y),rows=[
["exact suite",ok(account)],
["different suite",!ok(account,{...candidate,tags:{"addr:unit":"3"}})],
["missing source suite",!ok(account,{...candidate,tags:{}})],
["missing account suite",!ok({...account,addr:"100 Main St"})],
["different street number",!ok(account,{...candidate,addr:"101 Main St"})],
["different street name",!ok(account,{...candidate,addr:"100 Other St"})],
["partial business name",!ok(account,{...candidate,name:"Example Nails and Spa"})],
["city conflict",!ok(account,{...candidate,city:"Elsewhere"})],
["zip conflict",!ok(account,{...candidate,zip:"99999"})],
["missing locality",!ok(account,{...candidate,city:"",zip:""})],
["same zip only",ok(account,{...candidate,city:""})],
["same city only",ok(account,{...candidate,zip:""})],
["hash notation",ok({...account,addr:"100 Main St #2"})],
["conflicting unit tags",!ok(account,{...candidate,addr:"100 Main St Suite 3"})],
["street direction distinct",!ok({...account,addr:"100 Main St N Suite 2"},{...candidate,addr:"100 Main St S"})],
["no suite on both",ok({...account,addr:"100 Main St"},{...candidate,tags:{}})],
["unique matched record",api.osmMatchFor("a",[candidate])===candidate],
["multiple matching records abstain",api.osmMatchFor("a",[candidate,{...candidate}])===null],
["faraway exact match abstains",api.osmMatchFor("a",[{...candidate,ll:[1,1]}])===null],
["nearby longer name at another address not copied",api.osmMatchFor("a",[{...candidate,name:"Example Nails and Spa",addr:"104 Main St"}])===null],
["nearby longer name with no address is the match",api.osmMatchFor("a",[{...candidate,name:"Example Nails and Spa",addr:"",tags:{}}])?.name==="Example Nails and Spa"],
["listing with no address and same name matches",api.osmMatchFor("a",[{...candidate,addr:"",tags:{}}])?.name==="Example Nails"],
["other suite in the same building not copied",api.osmMatchFor("a",[{...candidate,tags:{"addr:unit":"3"}}])===null],
["two same-name listings without addresses abstain",api.osmMatchFor("a",[{...candidate,addr:"",tags:{}},{...candidate,addr:"",tags:{}}])===null],
["different business nearby not copied",api.osmMatchFor("a",[{...candidate,name:"Sample Dental",addr:"",tags:{}}])===null],
["city conflict blocks a name-only match",api.osmMatchFor("a",[{...candidate,addr:"",tags:{},city:"Elsewhere"}])===null],
["invalid coordinate rejected",api.osmMatchFor("a",[{...candidate,ll:[NaN,0]}])===null],
["missing address rejected",!ok(account,{...candidate,addr:""})]
];
for(const [name,pass] of rows)test(name,()=>assert.equal(pass,true));
