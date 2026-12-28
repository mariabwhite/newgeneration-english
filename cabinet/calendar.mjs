import {el,button,dateLabel} from "./homework-common.mjs";

const fmt=(date,options)=>new Date(date).toLocaleDateString("en-GB",options);
const pad=n=>String(n).padStart(2,"0");
const dayKey=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const time=d=>pad(d.getHours())+":"+pad(d.getMinutes());
const plus=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const monday=d=>plus(d,-((d.getDay()+6)%7));
const labels={planned:"Scheduled",live:"Live",completed:"Completed",missed:"Missed",cancelled:"Cancelled by teacher",student_cancelled:"Cancelled by student",create:"Scheduled",move:"Updated",start:"Started"};
const div=(cls,...children)=>el("div",{class:cls},...children);
const option=(value,label)=>el("option",{value},label);
const field=(name,input)=>el("label",{},name,input);
const input=(type,value,attrs={})=>el("input",{type,value,required:"",...attrs});
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
const endpoint="calendar";

// Family data has calendar dates but no start times or writable event IDs.
export function mountProgramCalendar(container, student) {
  const months = new Map();
  for (const lesson of student.lessons || []) {
    if (!/^\d{4}-\d\d-\d\d$/.test(lesson.date)) continue;
    const month = lesson.date.slice(0,7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(lesson);
  }
  if (!months.size || container.querySelector("#calendar")) return;
  const states = new Map(Object.entries({
    completed:"Пройдено", planned:"Запланирован", missed:"Пропущен",
    rescheduled:"Перенесён", cancelled:"Отменён"
  }));
  const keys = [...months.keys()].sort();
  const current = dayKey(new Date()).slice(0,7);
  const select = el("select",{"aria-label":"Месяц занятий"},keys.map(key =>
    option(key,new Date(key+"-01T12:00:00").toLocaleDateString("ru-RU",{month:"long",year:"numeric"}))));
  select.value = keys.find(key => key >= current) || keys.at(-1);
  const list = el("div",{"aria-live":"polite"});
  const summary = el("summary",{});
  const details = el("details",{class:"cal-collapse"},summary,list);
  function render() {
    const lessons = [...months.get(select.value)].sort((a,b)=>a.date.localeCompare(b.date));
    summary.textContent = (details.open ? "Скрыть занятия · " : "Показать занятия · ") + lessons.length;
    list.replaceChildren(...lessons.map(l =>
      div("cal-entry",el("time",{datetime:l.date},l.date.slice(8)+"."+l.date.slice(5,7)),
        div("cal-info",el("strong",{},l.topic || "Урок"),
          l.homework ? el("small",{},l.homework.done ? "Домашнее задание выполнено" : "Есть домашнее задание") : null),
        el("span",{"data-status":l.status},states.get(l.status) || l.status))));
  }
  select.addEventListener("change",render);
  details.addEventListener("toggle",render);
  render();
  container.querySelector(".cab-hero")?.after(el("article",{class:"cab-card nge-cal",id:"calendar"},
    div("cal-bar",el("h2",{},"Календарь занятий"),select),details));
}

export function mountCalendar(container,students,teacher){
  const root=el("article",{class:"cab-card nge-cal",id:"calendar"});
  const dialog=el("dialog",{class:"nge-cal cal-dialog"});
  document.body.append(dialog);
  const old=container.querySelector(".cab-schedule-grid")?.closest("article");
  if(old)old.before(root);
  else container.querySelector(".cab-hero").after(root);
  const next=div("cal-next"), notices=div("cal-notices"), calendar=div(""), detail=div(""), history=el("details",{}), packages=div("cal-packages");
  const error=el("p",{role:"alert"});
  const ids=students.map(s=>s.id);
  const seenKey="calendar-read-"+(teacher?"teacher":ids[0]);
  let data={lessons:[],changes:[],packages:[],people:{}},catalog=[],selected=new Date(),mode="Week",filter="",last="",busy=false,serial=0;
  const name=id=>data.people[id]||"";
  const active=()=>data.lessons.filter(x=>ids.includes(x.student)&&(!filter||x.student===filter));
  const selectStudent=()=>el("select",{"aria-label":"Student"},students.map(s=>option(s.id,s.name)));
  const picker=selectStudent();
  picker.prepend(option("","All students"));picker.value="";
  picker.onchange=()=>{filter=picker.value;render()};
  const add=button("+ New lesson",()=>edit(selected),"cal-primary");
  add.disabled=true;
  root.append(div("cal-bar",el("h2",{},"Schedule"),teacher&&picker,teacher&&add),
    el("small",{},"Local time · "+zone),error,next,notices,calendar,detail,packages,history);
  async function refresh(){
    const ticket=++serial;
    try{
      const res=await window.ngeLessonRequest(endpoint,{cache:"no-store"});
      if(!res.ok)throw Error();
      const text=await res.text();
      if(ticket!==serial)return;
      error.textContent="";
      if(text!==last){
        data=JSON.parse(text);last=text;render();
        if(old)old.hidden=true;
      }
    }catch{error.textContent="Schedule unavailable. Retrying…"}
  }
  function modal(title,...children){
    const alert=el("p",{role:"alert"});
    dialog.replaceChildren(div("cal-bar",el("h2",{},title),button("Close",()=>dialog.close())),...children,alert);
    dialog.showModal();
  }
  async function save(body,focus){
    if(busy)return;
    busy=true;
    const alert=dialog.querySelector('[role="alert"]');
    alert.textContent="Saving…";
    try{
      const res=await window.ngeLessonRequest(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const result=await res.json();
      if(!res.ok)throw Error(result?.error||"Could not save this change.");
      if(focus)selected=focus;
      dialog.close();
      await refresh();render();
      return result;
    }catch(e){alert.textContent=e.message}
    finally{busy=false}
  }
  function edit(day,row,student){
    const who=selectStudent();
    who.value=row?.student||student||filter||ids[0];who.disabled=!!row;
    const date=input("date",dayKey(day));
    const start=input("time",row?time(day):"16:00");
    const duration=input("number",row?.minutes||60,{min:5,max:480});
    const repeat=input("number",1,{min:1,max:52});
    const material=el("select",{required:""},option("","Choose a lesson"),catalog.map(x=>option(x.path,x.title)));
    material.value=row?.path||"";
    const form=el("form",{},field("Student",who),field("Lesson material",material),
      div("cal-pair",field("Date",date),field("Start · "+zone,start)),
      div("cal-pair",field("Minutes",duration),!row&&field("Weekly lessons (1–52)",repeat)),
      el("button",{class:"cal-primary"},row?"Save changes":"Schedule lesson"));
    form.onsubmit=e=>{
      e.preventDefault();
      const d=new Date(date.value+"T"+start.value);
      const slots=[];
      for(let i=0;i<Number(repeat.value);i++){
        const occurrence=new Date(d);
        occurrence.setDate(d.getDate()+7*i);
        if(time(occurrence)!==start.value){dialog.querySelector('[role=alert]').textContent="This time does not exist after the clock change.";return}
        slots.push({start:+occurrence,offset:occurrence.getTimezoneOffset()});
      }
      if(!row&&filter&&filter!==who.value){filter="";picker.value=""}
      save({action:row?"move":"create",id:row?.id,rev:row?.rev,student:who.value,path:material.value,minutes:+duration.value,slots},d);
    };
    modal(row?"Edit this lesson":"New lesson",form);
  }
  function packageForm(id,month,total){
    const count=input("number",total??"",{min:0,max:500});
    const form=el("form",{},field("Lessons in package",count),el("button",{class:"cal-primary"},"Save package"));
    form.onsubmit=e=>{e.preventDefault();save({action:"package",student:id,month,total:+count.value})};
    modal(name(id)+" · "+month,form);
  }
  const roomLink=(x,role)=>"/lingua-boost-lab/"+x.path+"?sync="+x.room+"&role="+role+(role==="teacher"?"&localStudent="+encodeURIComponent(x.student):"");
  function change(x,action){
    const choice=el("select",{},option("cancelled","Teacher cancelled"),option("student_cancelled","Student cancelled"),option("missed","Student absent"));
    const charge=el("input",{type:"checkbox"});
    const line=field("Count against package ",charge);line.hidden=true;
    choice.onchange=()=>{line.hidden=choice.value==="cancelled";charge.checked=false};
    const title=action==="start"?"Start and invite":action==="completed"?"Finish lesson":"Cancel or mark missed";
    modal(title,el("p",{},name(x.student)+" · "+dateLabel(x.start)),el("b",{},x.title),
      ...(action==="cancel"?[choice,line]:[el("p",{},action==="completed"?"This counts as one lesson and ends the invitation.":"The student will receive an invitation now.")]),
      button("Confirm",async()=>{
        if(busy)return;
        const tab=action==="start"?window.open("about:blank","_blank"):null;
        if(tab)tab.opener=null;
        const result=await save({id:x.id,rev:x.rev,action:action==="cancel"?choice.value:action,charge:charge.checked});
        if(tab){
          const live=result&&data.lessons.find(r=>r.id===x.id&&r.state==="live");
          if(live)tab.location.href=roomLink(live,"teacher");else tab.close();
        }
      },"cal-primary"));
  }
  function card(x){
    const planned=x.state==="planned",live=x.state==="live";
    const homework=teacher?"/cabinet/student.html?student="+encodeURIComponent(x.student):"/cabinet/student.html";
    return div("cal-entry",div("cal-info",
      el("small",{},dateLabel(x.start)+" · "+x.minutes+" min"+(teacher?" · "+name(x.student):"")),
      el("b",{},x.title),el("small",{},labels[x.state]+(planned||live?"":x.charged?" · 1 lesson counted":" · Not counted"))),
      div("cal-actions",
        live&&el("a",{class:"cal-primary",href:roomLink(x,teacher||students[0].preview?"teacher":"student"),target:"_blank",rel:"noopener"},"Join lesson"),
        teacher&&planned&&button("Start lesson",()=>change(x,"start"),"cal-primary"),
        teacher&&live&&button("Finish lesson",()=>change(x,"completed")),
        teacher&&planned&&button("Edit",()=>edit(new Date(x.start),x)),
        teacher&&(planned||live)&&button("Cancel / missed",()=>change(x,"cancel")),
        !live&&el("a",{href:"/lingua-boost-lab/"+x.path,target:"_blank",rel:"noopener"},"Material"),
        (x.homework||[]).map((id,i)=>el("a",{href:homework+"#assignment-"+id},"Homework "+(i+1)))));
  }
  let nextId, today=dayKey(new Date());
  function upcoming(force=false){
    const now=Date.now();
    if(!force&&dayKey(new Date())!==today){
      if(dayKey(selected)===today)selected=new Date();
      today=dayKey(new Date());render();return;
    }
    const find=list=>list.find(x=>x.state==="live")||list.find(x=>x.state==="planned"&&x.start+x.minutes*60000>now);
    const x=find(active());
    if(force||nextId!==x?.id){
      nextId=x?.id;
      next.classList.remove("soon");
      next.replaceChildren(el("strong",{},x?.state==="live"?"Live now":"Next lesson"),el("span",{class:"cal-count"}),
        x?card(x):el("p",{},"No upcoming lessons"));
      const alert=container.querySelector(".cab-alert--next");
      if(alert){
        alert.querySelector(".cab-alert-num").textContent=x?time(new Date(x.start)):"—";
        alert.querySelector(".cab-alert-list").textContent=x?name(x.student)+" · "+dateLabel(x.start):"No upcoming lessons";
      }
      for(const cell of container.querySelectorAll("[data-schedule-for]")){
        const r=find(data.lessons.filter(z=>z.student===cell.dataset.scheduleFor));
        cell.textContent=r?dateLabel(r.start):"—";
      }
    }
    const count=next.querySelector(".cal-count");
    if(!count||!x||x.state==="live")return;
    const sec=Math.ceil((x.start-now)/1000);
    count.textContent=sec<=0?"Scheduled now":sec>=86400?"In "+Math.floor(sec/86400)+"d "+Math.floor(sec%86400/3600)+"h":(sec<=900?"Starting soon · ":"In ")+pad(Math.floor(sec/3600))+":"+pad(Math.floor(sec%3600/60))+":"+pad(sec%60);
    next.classList.toggle("soon",sec>0&&sec<=900);
  }
  function render(){
    upcoming(true);
    const unseen=data.changes.filter(x=>ids.includes(x.student)&&x.id>Number(localStorage.getItem(seenKey)||0));
    notices.replaceChildren();
    if(unseen.length)notices.append(el("details",{},el("summary",{},"Schedule notifications · "+unseen.length),
      unseen.map(x=>el("p",{},labels[x.action]+" · "+name(x.student)+" · "+x.title+" · "+(x.previous?dateLabel(x.previous)+" → ":"")+dateLabel(x.start))),
      button("Mark as read",()=>{localStorage.setItem(seenKey,unseen[0].id);render()})));
    const month=dayKey(selected).slice(0,7);
    const items=active();
    const rowsFor=d=>items.filter(x=>dayKey(new Date(x.start))===dayKey(d));
    const first=new Date(selected.getFullYear(),selected.getMonth(),1);
    const from=mode==="Day"?selected:monday(mode==="Month"?first:selected);
    function shift(n){
      selected=mode==="Month"?new Date(first.getFullYear(),first.getMonth()+n,1):plus(selected,n*(mode==="Day"?1:7));render();
    }
    const grid=div("cal-grid");
    if(mode!=="Day")for(let i=0;i<(mode==="Week"?7:42);i++){
      const day=plus(from,i), rows=rowsFor(day).filter(x=>!["cancelled","student_cancelled","missed"].includes(x.state));
      const cell=button("",()=>{selected=day;render();if(teacher&&!rowsFor(day).length&&catalog.length)edit(day)},"cal-day");
      cell.setAttribute("aria-label",dayKey(day));
      cell.setAttribute("aria-pressed",dayKey(day)===dayKey(selected));
      if(dayKey(day)===dayKey(new Date()))cell.classList.add("today");
      cell.append(el("small",{},fmt(day,{weekday:"short"})),el("b",{},fmt(day,{day:"numeric",month:"short"})));
      for(const x of rows)cell.append(el("span",{class:x.state},time(new Date(x.start))+" "+(teacher?name(x.student):labels[x.state])));
      grid.append(cell);
    }
    calendar.replaceChildren(div("cal-nav",div("cal-actions",button("‹",()=>shift(-1)),el("b",{},fmt(selected,{month:"long",year:"numeric"})),button("›",()=>shift(1)),
      button("Today",()=>{selected=new Date();render()})),div("cal-actions",...["Day","Week","Month"].map(m=>button(m,()=>{mode=m;render()},mode===m?"cal-primary":"")))),grid);
    const dayRows=rowsFor(selected).filter(x=>!["cancelled","student_cancelled","missed"].includes(x.state));
    detail.replaceChildren(div("cal-bar",el("b",{},fmt(selected,{dateStyle:"full"})),teacher&&button("+ Add lesson",()=>edit(selected))),
      ...dayRows.map(card));
    if(!dayRows.length)detail.append(el("small",{},"No lessons on this day."));
    packages.replaceChildren(el("b",{},"Lesson packages · "+month));
    for(const s of students.filter(s=>!filter||filter===s.id)){
      const total=data.packages.find(p=>p.student===s.id&&p.month===month)?.total;
      const used=items.filter(x=>x.student===s.id&&x.month===month&&x.charged).length;
      packages.append(div("cal-bar",el("strong",{},s.name),el("span",{},used+" used"+(total==null?" · No limit set":" of "+total+" · "+(used>total?(used-total)+" over limit":(total-used)+" left"))),
        teacher&&button("Set package",()=>packageForm(s.id,month,total))));
    }
    const past=items.filter(x=>!["planned","live"].includes(x.state)).reverse();
    history.replaceChildren(el("summary",{},"Lesson history · "+past.length),...past.map(card));
  }
  if(teacher)window.ngeLessonRequest("lessons").then(r=>r.json()).then(list=>{
    catalog=list;add.disabled=false;
    for(const cell of container.querySelectorAll("[data-schedule-for]")){
      const actions=cell.closest("tr").querySelector(".cab-student-actions");
      if(actions)actions.append(button("Schedule",()=>edit(new Date(),null,cell.dataset.scheduleFor),"cab-preview-link cab-action-text"));
    }
  }).catch(()=>{add.title="Reload to get lesson materials"});
  refresh();
  setInterval(()=>{if(!document.hidden)refresh()},4000);
  setInterval(()=>upcoming(),1000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
}
