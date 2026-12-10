// Aggregate-only evaluation. Private real input belongs outside the repository.
const FIELDS={
  utility:["dep","dec","municipal","cooperative","other"],
  hoursAtVisit:["open","closed"],
  operatingModel:["independent","local_multi_site","local_franchise","company_operated","regional_national"],
  authority:["local_authorized","local_needs_approval","centralized","landlord","other"]
};
function metric(){return {verified:0,correct:0,incorrect:0,abstained:0,unverifiedTruth:0,claimsWithoutVerifiedTruth:0};}
function valueOrNull(value,allowed){
  if(value==null||value==="unknown"||value==="conflict") return null;
  if(!allowed.includes(value)) throw Error("Invalid evaluation category");
  return value;
}
function finish(m){
  const claimed=m.correct+m.incorrect;
  return {...m,coverage:m.verified?claimed/m.verified:null,precision:claimed?m.correct/claimed:null,correctPerVerified:m.verified?m.correct/m.verified:null};
}
function evaluate(records){
  if(!Array.isArray(records)) throw Error("Expected an array of evaluation records");
  const seen=new Set(),out={records:0,identity:metric(),fields:Object.fromEntries(Object.keys(FIELDS).map(k=>[k,metric()])),wrongIdentityClaims:0,unresolvedIdentityClaims:0};
  for(const row of records){
    if(!row||typeof row.caseId!=="string"||!row.caseId||seen.has(row.caseId)) throw Error("Missing or duplicate caseId");
    seen.add(row.caseId);out.records++;
    const truth=row.truth||{},pred=row.prediction||{};
    const identity=valueOrNull(pred.identity,["correct","wrong"]),targetVerified=truth.identityVerified===true;
    if(targetVerified){out.identity.verified++;if(identity===null)out.identity.abstained++;else if(identity==="correct")out.identity.correct++;else out.identity.incorrect++;}
    else{out.identity.unverifiedTruth++;if(identity!==null)out.identity.claimsWithoutVerifiedTruth++;}
    for(const [key,allowed] of Object.entries(FIELDS)){
      const actual=valueOrNull(truth[key],allowed),claim=valueOrNull(pred[key],allowed),m=out.fields[key];
      if(claim!==null&&identity==="wrong")out.wrongIdentityClaims++;
      if(claim!==null&&(identity===null||!targetVerified))out.unresolvedIdentityClaims++;
      if(actual===null||!targetVerified){m.unverifiedTruth++;if(claim!==null)m.claimsWithoutVerifiedTruth++;continue;}
      m.verified++;
      if(claim===null){m.abstained++;continue;}
      // Never reward a coincidentally correct value attached to the wrong/unresolved business.
      if(identity==="correct"&&claim===actual)m.correct++;else m.incorrect++;
    }
  }
  return {...out,identity:finish(out.identity),fields:Object.fromEntries(Object.entries(out.fields).map(([k,v])=>[k,finish(v)]))};
}
module.exports={evaluate,FIELDS};
if(require.main===module){
  const fs=require("node:fs");
  if(process.argv.length!==3)throw Error("Usage: node benchmarks/commercial-evidence.cjs /private/evaluation.json");
  process.stdout.write(JSON.stringify(evaluate(JSON.parse(fs.readFileSync(process.argv[2],"utf8"))),null,2)+"\n");
}
