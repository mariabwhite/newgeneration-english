import {el,api,labels,link,reviewLink,dateLabel,button} from "./homework-common.mjs";
const inbox=document.getElementById("homeworkInbox");
const session=window.NGECabinet?.getSession();
if((window.localLessonClient || window.ngeLab) && session && !location.search.includes("student=")) {
  const teacher=session.role==="teacher";
  const alerts=el("div",{id:"alerts","aria-live":"polite"});
  const grid=el("div",{class:"queue"});
  const toggler=el("summary",{},"Домашние задания · Загружаю…");
  const filters=el("div",{class:"filters"});
  const fields={};
  let items=[],last;
  function render(){
    const list=items.filter(item=>Object.entries(fields).every(([key,field])=>!field.value||field.value===item[key]));
    const waiting=x=>["submitted","resubmitted","reviewing"].includes(x.status);
    toggler.textContent="Домашние задания · На проверке: "+items.filter(waiting).length;
    grid.replaceChildren(...list.sort((a,b)=>Number(waiting(b))-Number(waiting(a))||b.id-a.id).map(x=>
      el("article",{class:waiting(x)?"awaiting":""},
        el("div",{class:"kicker"},x.name+" · "+x.level),el("h3",{},x.lesson),
        el("p",{},x.title),el("span",{class:"pill "+x.status},labels[x.status]),
        el("p",{class:"muted"},"Assigned "+dateLabel(x.assigned)),
        x.submitted&&el("p",{class:"muted"},"Submitted "+dateLabel(x.submitted)),
        x.recorded>0 && el("p",{},x.answered+" / "+x.recorded+" responses"),
        x.feedback&&el("small",{},"Feedback published · "+dateLabel(x.reviewed)),
        el("div",{class:"tools"},x.submitted&&el("a",{class:"primary",href:reviewLink(x.id)},waiting(x)?"Review work":"View work"),
          el("a",{href:"/cabinet/student.html?student="+encodeURIComponent(x.student)+"#cabinet-homework"},"Student dashboard")))));
    if(!list.length)grid.append(el("p",{},"No matching assignments."));
  }
  function refresh(){
    const updates=[];
    for(const item of items){
      const events=[{status:"assigned",at:item.assigned},...item.history];
      for(const e of events){
        if(!(teacher?["submitted","resubmitted"]:["assigned","revision","accepted"]).includes(e.status))continue;
        const key=["hw-notice",session.role,item.student,item.id,e.status,e.at].join(":");
        if(localStorage.getItem(key))continue;
        const href=e.status==="assigned"&&!item.submitted?link(item):reviewLink(item.id)+(e.version?"&v="+e.version:"");
        const notice=el("a",{href,onclick:()=>localStorage.setItem(key,"read")},
          [teacher?item.name:null,labels[e.status],item.title,e.feedback?"New feedback":null].filter(Boolean).join(" · "));
        updates.push({notice,key});
      }
    }
    alerts.replaceChildren();
    if(updates.length){
      const notices=el("details",{},el("summary",{},"Notifications · "+updates.length),updates.reverse().map(x=>x.notice),
        button("Mark all as read",()=>{updates.forEach(x=>localStorage.setItem(x.key,"read"));alerts.replaceChildren()}));
      if(updates.length<=3)notices.open=true;
      alerts.append(notices);
    }
    if(teacher){
      for(const [key,label] of Object.entries({student:"All students",status:"All statuses",lesson:"All lessons"})){
        if(!fields[key]){
          fields[key]=el("select",{"aria-label":label,onchange:render});
          filters.append(fields[key]);
        }
        const field=fields[key],prev=field.value;
        const values=new Map(items.map(x=>[x[key],key==="student"?x.name:key==="status"?labels[x.status]:x.lesson]));
        field.replaceChildren(el("option",{value:""},label),...[...values].map(([value,text])=>el("option",{value},text)));
        if(values.has(prev))field.value=prev;
      }
      render();
    }
  }
  inbox.append(alerts);
  if(teacher)inbox.append(el("details",{class:"inbox-panel"},toggler,filters,grid));
  async function poll(){
    try{
      const data=await api();
      const signature=JSON.stringify(data.items);
      if(last!==signature){items=data.items;refresh();last=signature}
    }catch{
      if(!last && teacher)toggler.textContent=window.ngeLab && !window.ngeLab.current()
        ?"Домашние задания · Войдите в календарь"
        :"Домашние задания · Повторяю загрузку…";
      if(!last && !teacher)alerts.textContent="Homework is unavailable. Retrying…";
    }
    setTimeout(poll,3500);
  }
  poll();
}
