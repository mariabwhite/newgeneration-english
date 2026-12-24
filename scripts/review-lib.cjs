const {chromium}=require('playwright'),fs=require('fs'),base='http://127.0.0.1:' + Number(process.env.NGE_TEST_PORT || 18794);
async function login(b,teacher=false,second=false){
const c=await b.newContext({baseURL:base,serviceWorkers:'block'});
await c.route('**/*',r=>r.request().url().startsWith(base+'/')&&!['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
const {session,data}=await (await c.request.post('/__test/login',{data:{password:teacher?'1111':second?'3333':'2222'}})).json();
if(!teacher)session.role='student';await c.request.post('/__test/premium',{data:{password:teacher?'1111':second?'3333':'2222'}});await c.addInitScript(({session,data})=>{if(window!==top)return;localStorage.setItem('nge_session_v2',JSON.stringify(session));window.qaData=data;sessionStorage.setItem("nge_data_cache_v18",JSON.stringify({build:"20260918-cabinet-data-contract-v18",ts:Date.now(),data}))},{session,data});
c.setDefaultTimeout(15000);return c}
module.exports={chromium,login,base}
