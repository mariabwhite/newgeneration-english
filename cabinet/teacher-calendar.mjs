import {el, button} from "./homework-common.mjs";

const actions = {move:"Перенести", completed:"Завершить", missed:"Отметить пропуск", cancelled:"Отменить урок"};
const dateLabel = date => date.split("-").reverse().join(".");
const div = (cls,...children) => el("div",{class:cls},...children);

export function mountTeacherCalendar(container, api) {
  if (container.querySelector("#calendar")) return;
  const status = el("p",{role:"status","aria-live":"polite"});
  const login = el("form",{class:"cal-actions"});
  const email = el("input",{type:"email",required:"",placeholder:"Почта преподавателя",autocomplete:"username","aria-label":"Почта преподавателя"});
  const password = el("input",{type:"password",required:"",placeholder:"Пароль Supabase Auth",autocomplete:"current-password","aria-label":"Пароль Supabase Auth"});
  login.append(email,password,el("button",{type:"submit",class:"cal-primary"},"Открыть календарь"));
  const hint = el("p",{},"Для изменения занятий войдите в учётную запись преподавателя Supabase Auth.");
  if(window.ngeLab)hint.textContent+=" \u0412\u0445\u043e\u0434 \u0442\u0430\u043a\u0436\u0435 \u043e\u0442\u043a\u0440\u043e\u0435\u0442 \u0441\u043e\u0432\u043c\u0435\u0441\u0442\u043d\u044b\u0435 \u0443\u0440\u043e\u043a\u0438 \u0438 \u043f\u0440\u043e\u0432\u0435\u0440\u043a\u0443 \u0440\u0430\u0431\u043e\u0442.";
  const body = el("div");
  const root = el("article",{class:"cab-card cab-card--wide nge-cal",id:"calendar"},
    el("h2",{},"Запланированные уроки"),hint,login,status,body);
  container.querySelector(".cab-hero")?.after(root);
  let token = "", busy = false, selected = "", rows = [], generation = 0;
  function clear() {
    generation++;
    token = "";
    rows = [];
    selected = "";
    login.reset();
    login.hidden = hint.hidden = false;
    body.replaceChildren();
    status.textContent = "";
  }
  window.addEventListener("pagehide",clear);
  document.getElementById("signOut")?.addEventListener("click",clear,true);
  window.addEventListener("storage",e=>{if(!e.key || e.key==="nge_session_v2") clear()});

  async function request(path, payload) {
    const version = generation;
    const headers = {apikey:api.key,"Content-Type":"application/json"};
    if (token) headers.Authorization="Bearer "+token;
    const res = await fetch(api.url+path,{method:"POST",headers,body:JSON.stringify(payload),
      cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
    const result = await res.json();
    if (version!==generation) throw new Error("session");
    if (!res.ok) {
      if (res.status===401 || res.status===403) clear();
      throw new Error(result.code || "request");
    }
    return result;
  }
  const pinSession=window.ngeLab?.pinSession;
  async function rpc(payload){
    if(!pinSession)return api.device ? requestDevice(payload) : request("/rest/v1/rpc/nge_teacher_calendar",payload);
    const version=generation;
    const res=await window.ngeLessonRequest("calendar",{method:"POST",body:JSON.stringify(payload)});
    if(!res.ok || generation!==version)throw Error(res.status===409?"40001":"calendar");
    return res.json();
  }
  async function requestDevice(payload){
    const v=generation;
    const res=await (window.ngeDeviceFetch||fetch)("/api/teacher-device/calendar",{method:"POST",mode:"same-origin",redirect:"error",cache:"no-store",
      headers:{"Content-Type":"application/json","X-NGE-Device":"1"},body:JSON.stringify(payload)});
    if(v!==generation)throw Error("closed");
    if(!res.ok){
      if(res.status!==409){clear();location.replace("./login.html");}
      throw Error("calendar");
    }
    return res.json();
  }
  if(api.device){login.hidden=hint.hidden=true;rows=api.initial;render();}
  if(pinSession){
    login.remove();
    hint.remove();
    login.hidden=hint.hidden=true;
    run(refresh);
  }
  async function run(task) {
    if (busy) return;
    busy = true;
    status.textContent = "Загрузка…";
    root.querySelectorAll("input,select,button").forEach(node=>node.disabled=true);
    try { await task(); }
    catch (e) {
      if (!login.hidden) {
        clear();
        status.textContent = "Вход не выполнен. Проверьте почту, пароль и права преподавателя.";
      } else {
        status.textContent = e.message==="40001" ? "Урок уже изменён. Обновите список." :
          "Не удалось подтвердить результат. Обновите список перед повторной попыткой.";
        if(pinSession && !body.childElementCount)status.append(" ",button("Повторить загрузку",()=>run(refresh)));
      }
    } finally {
      busy = false;
      root.querySelectorAll("input,select,button").forEach(node=>node.disabled=false);
    }
  }
  async function refresh() {
    const result = await rpc({operation:"list"});
    if (!Array.isArray(result)) throw new Error("list");
    rows = result;
    login.hidden = hint.hidden = true;
    status.textContent = "";
    render();
  }
  login.onsubmit = event=>{
    event.preventDefault();
    const credentials = {email:email.value.trim(),password:password.value};
    password.value="";
    run(async()=>{
      const user = await request("/auth/v1/token?grant_type=password",credentials);
      if (!user.access_token) throw new Error("auth");
      token=user.access_token;
      if(window.ngeLab){
        const ticket=await request('/rest/v1/rpc/nge_teacher_ticket',{});
        localStorage.setItem('nge-room-session',JSON.stringify(ticket));
      }
      await refresh();
    });
  };
  function edit(row, operation, controls) {
    const date = el("input",{type:"date",value:row.date,required:"","aria-label":"Новая дата"});
    const warning = operation==="completed" ? (row.linked ?
      "Будет списано одно занятие." : "Абонемент не привязан. Списания не будет.") : "";
    const form = el("form",{class:"cal-actions"},
      el("strong",{},actions[operation]+"? "+warning),operation==="move"?date:null,
      el("button",{type:"submit",class:"cal-primary"},"Подтвердить"),button("Назад",render));
    form.onsubmit = e=>{
      e.preventDefault();
      if (operation==="move" && date.value===row.date) {status.textContent="Выберите другую дату.";return;}
      run(async()=>{
        const change = {operation,lesson_id:row.id,expected_revision:row.revision};
        if(operation==="move") change.target_date=date.value;
        const result = await rpc(change);
        window.NGE_DATA_INVALIDATE?.();
        await refresh();
        status.textContent = result.warning==="NO_SUBSCRIPTION" ?
          "Урок завершён без списания. Абонемент не привязан." : "Изменения сохранены.";
        status.append(" ",el("a",{href:location.pathname+"?bust="+Date.now()},"Обновить кабинет"));
      });
    };
    controls.replaceChildren(form);
  }
  function render() {
    const names = new Map(rows.map(row=>[row.student,row.name]));
    if (!names.has(selected)) selected="";
    const filter = el("select",{"aria-label":"Ученик"},el("option",{value:""},"Все ученики"),
      [...names].sort((a,b)=>a[1].localeCompare(b[1],"ru")).map(([id,name])=>el("option",{value:id},name)));
    filter.value=selected;
    filter.onchange=()=>{selected=filter.value;render()};
    const visible=rows.filter(r=>!selected || r.student===selected);
    const list=div("cal-planned");
    for (const row of visible) {
      const controls=div("cal-actions");
      if(window.ngeLab)controls.append(button("Start lesson",()=>{
        const launch=Array.from(container.querySelectorAll('[data-start-lesson]')).find(b=>b.dataset.startLesson===row.student);
        if(launch && !launch.disabled)launch.click();
        else status.textContent="Open the student from the dashboard.";
      }));
      for (const [key,label] of Object.entries(actions)) controls.append(button(label,()=>edit(row,key,controls)));
      list.append(div("cal-entry",div("cal-info",el("strong",{},dateLabel(row.date)+" · "+row.name),
        el("span",{},row.topic || "Урок"),!row.linked?el("small",{},"Без абонемента · без списания"):null),controls));
    }
    body.replaceChildren(div("cal-bar",filter,el("b",{},"Уроков: "+visible.length),
      button("Обновить",()=>run(refresh)),pinSession?null:button("Закрыть календарь",api.device ? ()=>location.replace("./login.html") : clear)),
      visible.length?list:el("p",{},"Запланированных уроков нет."));
  }
}
