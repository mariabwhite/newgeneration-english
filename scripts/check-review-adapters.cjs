const {chromium,login,base}=require('./review-lib.cjs'), assert=require('node:assert/strict');
assert.equal(base,'http://127.0.0.1:18797');
(async()=>{
const b=await chromium.launch();
try{
const t=await login(b,true),s=await login(b);
await s.addInitScript(()=>{if(window===top)localStorage.setItem('nge-lab-unlocked','yes')});
const p=await t.newPage(),q=await s.newPage();
for(const name of ['practice/katya-vocab-02/','city-speaking/','julia-recap-01/','a2/zhenya-02-my-family/']){
 const path='/lingua-boost-lab/'+(name.startsWith('practice')||name.startsWith('a2/')?'':'a1/')+name,url=path+'?labModule=all&labHomework=1';
 assert.ok((await t.request.post('/__test/events',{data:{topic:'local-student-materials:test-student',kind:'homework',url,title:'Adapter check'}})).ok());
 const id=(await(await t.request.get('/__test/reviews')).json()).items.filter(x=>x.path===path).at(-1).id;
 await q.goto(url+'&labAssignment='+id);
 await q.locator('html[data-progress-ready]').waitFor({state:'attached'});
 await q.locator('.lesson-homework-fixed strong').filter({hasText:'In progress'}).waitFor({state:'attached'});
 const expected=await q.evaluate(name=>{
 const one=s=>document.querySelector(s),text=x=>x.textContent.trim().replace(/\s+/g,' ');
 if(name.startsWith('practice')){
 one('.mech-btn[data-m=tf]').click();
 const option=one('.tf-b[data-a=true][data-v=F],.tf-b[data-a=false][data-v=T]');
 option.click();
 one('.mech-btn[data-m=sb]').click();
 const [a,b]=one('.sb-bank').querySelectorAll('.sb-w');a.click();b.click();
 return [text(option),text(a)+' → '+text(b)]
 }
 if(name.startsWith('city')){
 const left=one('.match-row .match-card:not(.right-col)'),right=left.closest('.match-row').querySelector('.right-col:not([data-pair="'+left.dataset.pair+'"])');
 left.click();right.click();
 const [a,b]=one('.reorder').querySelectorAll('.ro-pill');a.click();b.click();
 return [text(left)+' ↔ '+text(right),text(a)+' → '+text(b)]
 }
 if(name.startsWith('julia')){
 const sel=[...document.querySelectorAll('select')].find(x=>x.options.length>2&&!x.id.match(/speed|voice|palette/i));
 sel.selectedIndex=2;sel.dispatchEvent(new Event('change',{bubbles:true}));return [text(sel.options[2])]
 }
 const field=one('textarea'),check=one('label input[type=checkbox]');
 field.value='Writing test '+Date.now();field.dispatchEvent(new Event('input',{bubbles:true}));if(check.checked)check.click();check.click();
 return [field.value,text(check.closest('label'))]
 },name);
 await q.waitForTimeout(900);
 await q.locator('.lesson-homework-fixed button').evaluate(x=>x.click());
 await q.locator('.lesson-homework-fixed strong').filter({hasText:'Submitted'}).waitFor({state:'attached'});
 await p.goto('/cabinet/homework-review.html?id='+id);await p.locator('#general').waitFor();
 const actual=await p.locator('.answer').allTextContents();
 for(const value of expected){console.log(name,value,actual.includes(value));if(!value||!actual.includes(value)){process.exitCode=1;console.log(actual.filter(x=>!x.startsWith('No answer')).slice(0,8))}}
}
}finally{await b.close()}
})()
