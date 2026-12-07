const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const html=fs.readFileSync(require("node:path").join(__dirname,"../index.html"),"utf8");
const src=html.slice(html.indexOf("function parseOsmHours("),html.indexOf("// One day of a week's hours"));
const WEEKDAYS=["sun","mon","tue","wed","thu","fri","sat"],isClockTime=v=>typeof v==="string"&&/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(v),pad=v=>String(v).padStart(2,"0");
const api=new Function("WEEKDAYS","isClockTime","pad",src+";return {parseOsmHours,hoursStatusAt};")(WEEKDAYS,isClockTime,pad);
const p=api.parseOsmHours, status=(v,d,h,m)=>api.hoursStatusAt(p(v),new Date(2026,11,d,h,m));
const rows=[
["normal weekday",status("Mo-Fr 09:00-17:00",7,10,0)==="open"],
["before opening",status("Mo-Fr 09:00-17:00",7,8,0)==="closed"],
["exact close",status("Mo-Fr 09:00-17:00",7,17,0)==="closed"],
["closing soon",status("Mo-Fr 09:00-17:00",7,16,30)==="soon"],
["explicit closure",status("Mo-Fr 09:00-17:00; Sa off",12,12,0)==="closed"],
["unspecified day unknown",status("Mo-Fr 09:00-17:00",12,12,0)==="unknown"],
["split schedule abstains",p("Mo-Fr 09:00-12:00,13:00-17:00")===null],
["duplicate weekday abstains",p("Mo-Fr 09:00-17:00; Fr 18:00-23:00")===null],
["overnight abstains",p("Fr-Sa 18:00-02:00")===null],
["holiday rule abstains",p("Mo-Fr 09:00-17:00; PH off")===null],
["invalid hour rejected",p("Mo-Fr 99:00-99:30")===null],
["invalid minute rejected",p("Mo-Fr 09:99-17:00")===null],
["24h midnight",status("24/7",7,0,0)==="open"],
["24h last minute",status("24/7",7,23,59)==="open"],
["midnight close not rounded",p("Mo-Fr 09:00-24:00")===null],
["unknown syntax abstains",p("by appointment")===null],
["nonoverlapping rules",status("Mo-Fr 09:00-17:00; Sa 10:00-14:00",12,11,0)==="open"],
["wrap days",status("Fr-Mo 09:00-17:00",7,11,0)==="open"]
];
for(const [name,pass] of rows)test(name,()=>assert.equal(pass,true));
