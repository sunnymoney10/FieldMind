// "1309 Fifth Ave" finds nothing when the map spells it "5th Ave": the search retries with the other spelling.
const test=require("node:test"), assert=require("node:assert");
const src=require("fs").readFileSync(require("path").join(__dirname,"..","index.html"),"utf8");
const ordinalSwap=new Function(src.match(/const ORD_WORDS[\s\S]*?\n(?=function addressNumber)/)[0]+";return ordinalSwap")();
test("ordinal street names swap between words and numbers",()=>{
  assert.equal(ordinalSwap("1309 Fifth Ave Garner, NC"),"1309 5th Ave Garner, NC");
  assert.equal(ordinalSwap("1309 5th Ave Garner"),"1309 Fifth Ave Garner");
  assert.equal(ordinalSwap("40 first st"),"40 1st st");
  assert.equal(ordinalSwap("12 Main St"),"12 Main St");
  assert.equal(ordinalSwap("200 21st St"),"200 21st St");
});
test("an address search with no match retries the other spelling",()=>{
  assert.match(src,/if\(!places\.length && ordinalSwap\(q\)!==q\) places=await geocodeQuery\(ordinalSwap\(q\)/);
});
