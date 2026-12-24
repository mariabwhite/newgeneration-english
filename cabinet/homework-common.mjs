export const labels={assigned:"Assigned",started:"In progress",submitted:"Submitted",reviewing:"Under review",revision:"Needs revision",resubmitted:"Resubmitted",accepted:"Accepted"};
export const marks={correct:"Correct",error:"Incorrect",revise:"Needs correction",partial:"Partially correct",missing:"Not completed"};
export const reviewLink=id=>"/cabinet/homework-review.html?id="+id;
export const dateLabel=iso=>iso?new Date(iso).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'}):'Date unavailable';
export function link(item){
  const params=new URLSearchParams(item.query);
  params.set("labAssignment",item.id);
  params.set("labHomework","1");
  return item.path+"?"+params;
}
export function el(tag,attrs={},...children){
  const node=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(k.startsWith("on"))node.addEventListener(k.slice(2),v);
    else if(v!=null)node.setAttribute(k,v);
  }
  node.append(...children.flat().filter(x=>x!=null&&x!==false));
  return node;
}
export const button=(text,fn,cls="")=>el("button",{type:"button",class:cls,onclick:fn},text);
export async function api(id,body,keepalive=false){
  const response=await window.ngeLessonRequest('reviews'+(id?'?id='+id:''),body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive}:{cache:"no-store"});
  if(!response.ok)throw new Error(response.status===409?'Work changed elsewhere. Reload before continuing.':'Unable to load or save this work. Check your account and connection.');
  return response.json();
}
