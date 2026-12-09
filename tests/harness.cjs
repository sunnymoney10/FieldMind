const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const html=fs.readFileSync(process.env.FIELDMIND_TEST_HTML || path.join(__dirname,'../index.html'),'utf8');
function makeStorage(){ const s={}; return { getItem(k){return Object.prototype.hasOwnProperty.call(s,k)?s[k]:null;}, setItem(k,v){s[k]=String(v);}, removeItem(k){delete s[k];}, clear(){for(const k in s)delete s[k];} }; }
function app(){
  const listeners={};
  const context=vm.createContext({URL,TextEncoder,TextDecoder,console,document:{querySelectorAll(){return [];},querySelector(){return {addEventListener(){},focus(){},hidden:false,innerHTML:""};},addEventListener(type,fn){listeners[type]=fn;}},setTimeout,clearTimeout,localStorage:makeStorage(),sessionStorage:makeStorage()});
  // Evaluate the actual production script, stopping only its side-effectful boot.
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1].split('/* ============ Boot ============ */')[0];
  vm.runInContext(script,context);
  return {run:code=>vm.runInContext(code,context),set:(name,value)=>{context[name]=value;},listeners};
}
module.exports={app,html};
