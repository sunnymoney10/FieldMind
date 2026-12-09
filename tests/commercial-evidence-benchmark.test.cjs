const test=require("node:test"),assert=require("node:assert/strict");
const {evaluate}=require("../benchmarks/commercial-evidence.cjs");
const fixtures=[
  {
    "caseId": "synthetic-1",
    "truth": {
      "identityVerified": true,
      "utility": "dep",
      "hoursAtVisit": "open",
      "operatingModel": "independent",
      "authority": "local_authorized"
    },
    "prediction": {
      "identity": "correct",
      "utility": "dep",
      "hoursAtVisit": "open",
      "operatingModel": "independent",
      "authority": "local_authorized"
    }
  },
  {
    "caseId": "synthetic-2",
    "truth": {
      "identityVerified": true,
      "utility": "dep",
      "hoursAtVisit": "closed",
      "authority": "centralized"
    },
    "prediction": {
      "identity": "wrong",
      "utility": "dep",
      "hoursAtVisit": "closed",
      "authority": "centralized"
    }
  },
  {
    "caseId": "synthetic-3",
    "truth": {
      "identityVerified": true,
      "utility": "cooperative",
      "hoursAtVisit": "open"
    },
    "prediction": {
      "identity": "correct",
      "utility": "unknown",
      "hoursAtVisit": "conflict"
    }
  },
  {
    "caseId": "synthetic-4",
    "truth": {
      "identityVerified": true,
      "operatingModel": "local_franchise"
    },
    "prediction": {
      "identity": "correct",
      "operatingModel": "company_operated"
    }
  },
  {
    "caseId": "synthetic-5",
    "truth": {
      "identityVerified": false
    },
    "prediction": {
      "identity": "correct",
      "authority": "local_authorized"
    }
  },
  {
    "caseId": "synthetic-6",
    "truth": {
      "identityVerified": true,
      "authority": "landlord"
    },
    "prediction": {
      "identity": "unknown",
      "authority": "landlord"
    }
  }
];
const report=evaluate(fixtures),empty=evaluate([]);
let duplicate=false,invalid=false;
try{evaluate([fixtures[0],fixtures[0]])}catch(e){duplicate=true}
try{evaluate([{...fixtures[0],prediction:{utility:"invented"}}])}catch(e){invalid=true}
const checks=[
["all rows counted",report.records===6],
["identity verified denominator",report.identity.verified===5],
["identity precision",report.identity.precision===.75],
["utility correct coverage",report.fields.utility.coverage===2/3],
["coincidental correct value wrong identity fails",report.fields.utility.incorrect===1],
["unknown truth not rewarded",report.fields.authority.claimsWithoutVerifiedTruth===1],
["unknown prediction abstains",report.fields.hoursAtVisit.abstained===1],
["franchise distinct from company-operated",report.fields.operatingModel.incorrect===1],
["unresolved identity claim penalized",report.fields.authority.incorrect===2],
["wrong identity claim count",report.wrongIdentityClaims===3],
["empty benchmark not perfect",empty.identity.precision===null],
["duplicate cases rejected",duplicate],
["invalid category rejected",invalid],
["aggregate output omits case identifiers",!JSON.stringify(report).includes("synthetic-")]
];
for(const [name,pass] of checks)test(name,()=>assert.equal(pass,true));
