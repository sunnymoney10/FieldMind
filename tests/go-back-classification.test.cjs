const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const html=fs.readFileSync(require("node:path").join(__dirname,"../index.html"),"utf8");
const src=html.slice(html.indexOf("function classifyGoBack("),html.indexOf("function returnsList("));
const classify=new Function(src+";return classifyGoBack")();
const v=(result,sub="",at="2026-12-07T12:00:00Z")=>({result,sub,at,id:"v1"});
const note=(result,sub="",extra={})=>({visits:[v(result,sub)],...extra});
const cases=[
["no DM without date",note("dm_absent"),"","unscheduled"],
["interested busy",note("followup","interested_busy"),"","unscheduled"],
["temporary closure",note("location_issue","temp_closed"),"","unscheduled"],
["confirmed dated return",note("followup","confirmed",{ret:{date:"2026-12-08",method:"visit"}}),"","scheduled"],
["existing stop_by method",note("followup","confirmed",{ret:{date:"2026-12-08",method:"stop_by"}}),"","scheduled"],
["dated return without prior visit",{ret:{date:"2026-12-08"}},"","scheduled"],
["remote call",note("followup","vague",{ret:{date:"2026-12-08",method:"call"}}),"","remote"],
["remote text",note("dm_absent","",{ret:{date:"2026-12-08",method:"text"}}),"","remote"],
["unknown method",note("followup","vague",{ret:{date:"2026-12-08",method:"unknown"}}),"","review"],
["corporate referral",note("followup","corporate_referral"),"","review"],
["landlord referral",note("followup","landlord_referral"),"","review"],
["wrong suite",note("location_issue","wrong_suite"),"","review"],
["equipment review",note("followup","equipment_check"),"","review"],
["declined",note("not_interested"),"","excluded"],
["declined with future return",note("not_interested","",{ret:{date:"2027-01-01"}}),"","excluded"],
["suppressed",note("dm_absent"),"suppressed","excluded"],
["lockout",note("dm_absent"),"locked_out","excluded"],
["permanently closed",note("location_issue","perm_closed"),"","excluded"],
["ineligible",note("not_eligible"),"","excluded"],
["enrolled",note("optin"),"","customer"],
["existing participant",note("dm_absent","",{existing:{level:"50"}}),"","customer"],
["enrollment exists",note("followup","vague",{enroll:{stage:"submitted"}}),"","customer"],
["unvisited",{},"","excluded"],
["cancelled after visit",note("dm_absent","",{commitmentHistory:[{action:"cancelled",at:"2026-12-07T13:00:00Z"}]}),"","excluded"],
["completed after visit",note("dm_absent","",{commitmentHistory:[{action:"completed",at:"2026-12-07T13:00:00Z"}]}),"","excluded"],
["new observation after prior cancellation",note("dm_absent","",{commitmentHistory:[{action:"cancelled",at:"2026-12-06T13:00:00Z"}]}),"","unscheduled"],
["unknown cancellation timestamp",note("dm_absent","",{commitmentHistory:[{action:"cancelled"}]}),"","excluded"],
["same visit closed",note("dm_absent","",{commitmentHistory:[{action:"closed",at:"2026-12-06T13:00:00Z",visitId:"v1"}]}),"","excluded"]
];
for(const [name,n,restriction,expected] of cases)test(name,()=>assert.equal(classify(n,restriction),expected));
