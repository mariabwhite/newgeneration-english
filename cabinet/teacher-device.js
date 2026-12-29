(async () => {
  if (!window.isSecureContext || window.localLessonClient) return;
  const login = !!document.querySelector("#loginSection");
  const call = async (action, pin) => {
    const res = await (window.ngeDeviceFetch||fetch)("/api/teacher-device/" + action, {
      method:"POST", mode:"same-origin", credentials:"same-origin", redirect:"error",
      cache:"no-store", headers:{"Content-Type":"application/json","X-NGE-Device":"1"},
      body:JSON.stringify({pin})
    });
    if (!res.ok) throw res.status;
    return res.json();
  };
  let state;
  try { state = await call("status"); }
  catch (err) {
    if(login && err===401) document.querySelector("#deviceOption").hidden=false;
    return;
  }
  if(login) document.querySelector("#deviceOption").hidden=false;
  const unlocking=login && state.paired;
  if (!state.paired && !state.enroll) return;
  const form = document.createElement("form");
  form.className = "cab-login";
  form.id = "teacherDevice";
  form.innerHTML = '<h2>Быстрый вход преподавателя</h2><p role="status"></p>';
  const note = form.querySelector("p");
  function button(text, action) {
    const b = document.createElement("button");
    b.className = "control-btn";
    b.type = action ? "button" : "submit";
    b.textContent = text;
    if (action) b.onclick = async () => {
      try { await call(action); leave(); }
      catch { note.textContent = "Действие не подтверждено. Повторите попытку."; }
    };
    form.append(b);
  }
  function leave() {
    NGECabinet.clearSession();
    NGECabinet.invalidateData();
    location.replace("./login.html");
  }
  if (!login && state.paired) {
    button("Заблокировать", "lock");
    button("Забыть устройство", "revoke");
  } else {
    note.textContent = unlocking ? "Введите четыре цифры." : "Только на личном устройстве. До 7 дней или окончания сессии.";
    function field(label) {
      const el = document.createElement("input");
      Object.assign(el,{type:"password",inputMode:"numeric",pattern:"[0-9]{4}",maxLength:4,required:true,autocomplete:"off",placeholder:label});
      el.setAttribute("aria-label", label);
      form.append(el);
      return el;
    }
    const first = field(unlocking ? "PIN преподавателя" : "Новый PIN");
    const again = unlocking ? null : field("Повторите PIN");
    button(unlocking ? "Войти как преподаватель" : "Доверять этому устройству");
    let busy = false;
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      if (again && first.value !== again.value) {
        form.reset(); note.textContent = "Цифры не совпадают."; return;
      }
      busy = true;
      try {
        const pending = call(unlocking ? "unlock" : "enroll",first.value);
        form.reset();
        await pending;
        NGECabinet.invalidateData();
        if (!unlocking) return leave();
        NGECabinet.setSession({role:"teacher",deviceUnlock:true});
        location.replace("./teacher.html");
      } catch (err) {
        note.textContent = err===403 ? "Проверьте PIN." : "Выполните полный вход.";
      } finally { busy=false; }
    };
  }
  document.querySelector("main").prepend(form);
})();
