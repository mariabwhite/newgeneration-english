if ((window.localLessonClient || window.ngeLab) && window.NGECabinet.getSession()?.role === "teacher") {
  const { createApp, h, nextTick, ref } = await import("./assets/vendor/vue-3.5.47.mjs");
  const dialog = ref(null);
  const student = ref(null);
  const lesson = ref("");
  const catalog = ref([]);
  const lessonLink = ref("");
  const openedLesson = ref(null);
  const { LessonBoard } = await import("./local-shared-board.mjs");
  const status = ref("");
  let invitationUrl = "";
  const sending = ref(false);

  async function open(button) {
    if(window.ngeLab && !window.ngeLab.current()){
      document.querySelector('#calendar input')?.focus();
      alert('Sign in to the teacher calendar to start a lesson.');
      return;
    }
    student.value = { id: button.dataset.startLesson, name: button.dataset.lessonStudentName };
    lesson.value = "";
    lessonLink.value = "";
    openedLesson.value = null;
    invitationUrl = "";
    status.value = "";
    await nextTick();
    if (!dialog.value.open) dialog.value.showModal();
    if (catalog.value.length) return;
    try {
      const response = await fetch("./teacher-lab.html");
      if (!response.ok) throw new Error("Lesson catalog unavailable");
      const catalogPage = new DOMParser().parseFromString(await response.text(), "text/html");
      catalog.value = Array.from(catalogPage.querySelectorAll("#lessonSelect option[value]"))
        .filter(option => option.value && !option.disabled)
        .map(option => ({ path: option.value, title: option.textContent.trim() }));
      const extra = await window.ngeLessonRequest("lessons");
      if (extra.ok) {
        const known = new Set(catalog.value.map(item => item.path));
        for (const item of await extra.json()) {
          if (!known.has(item.path)) catalog.value.push(item);
        }
      }
    } catch {
      status.value = "Could not load the lessons.";
    }
  }

  async function start(event) {
    event.preventDefault();
    if (sending.value) return;
    const selected = catalog.value.find(item => item.path === lesson.value);
    if (!selected) return;
    const url = new URL("/lingua-boost-lab/" + selected.path, location.origin);
    openedLesson.value = selected;
    url.searchParams.set("sync", crypto.randomUUID());
    url.searchParams.set("role", "student");
    invitationUrl = url.href;
    url.searchParams.set("role", "teacher");
    url.searchParams.set("localStudent", student.value.id);
    if(window.ngeLab){
      const popup=window.open('about:blank','_blank');
      if(popup)popup.opener=null;
      if(!await invite()){popup?.close();return;}
      lessonLink.value=url.href;
      if(popup)popup.location.replace(url.href);
      return;
    }
    lessonLink.value = url.href;
    const link = document.createElement("a");
    link.href = lessonLink.value;
    link.target = "_blank";
    link.rel = "noopener";
    link.click();
    void invite();
  }

  async function invite(close = false) {
    if (!invitationUrl || sending.value || openedLesson.value?.path !== lesson.value) return;
    const recipient = student.value;
    sending.value = true;
    status.value = "Sending invitationвЂ¦";
    try {
      const response = await window.ngeLessonRequest("events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "local-cabinet-lesson:" + recipient.id,
          ...(close === true ? { closed: new URL(invitationUrl).searchParams.get("sync") }
            : { url: invitationUrl, title: openedLesson.value.title }),
        }),
      });
      if (!response.ok) throw new Error("Invitation failed");
      if (student.value === recipient) status.value = close === true ? "Lesson ended." : "Invitation sent.";
      return true;
    } catch {
      if (student.value === recipient) status.value = "Could not send the invitation.";
    } finally {
      sending.value = false;
    }
  }

  document.getElementById("cabinetContent").addEventListener("click", event => {
    const button = event.target.closest("[data-start-lesson]");
    if (button) open(button);
  });
  createApp({
    render: () => h("dialog", {
      ref: dialog, class: "lesson-dialog", "aria-labelledby": "teacherLessonTitle",
    }, [
      h("header", { class: "lesson-dialog__header" }, [
        h("div", [
          h("h2", { id: "teacherLessonTitle" }, "Start lesson"),
          student.value ? h("p", student.value.name) : null,
        ]),
        h("form", { method: "dialog" }, [
          h("button", { class: "lesson-action lesson-action--close", "aria-label": "Close window" }, "Г—"),
        ]),
      ]),
      h("div", { class: "lesson-dialog__body" }, [
        h("form", { class: "lesson-dialog__choice", onSubmit: start }, [
          h("label", { for: "teacherLessonChoice" }, "Lesson"),
          h("select", {
            id: "teacherLessonChoice", value: lesson.value,
            onChange: event => {
              lesson.value = event.target.value;
              status.value = openedLesson.value && openedLesson.value.path !== lesson.value
                ? "Open the selected lesson to invite your student." : "";
            },
          }, [
            h("option", { value: "" }, catalog.value.length ? "Choose a lesson" : "Loading lessonsвЂ¦"),
            ...catalog.value.map(item => h("option", { value: item.path, key: item.path }, item.title)),
          ]),
          h("div", { class: "lesson-dialog__actions" }, [
            h("button", { class: "lesson-action lesson-action--primary", disabled: !lesson.value || sending.value }, "Start lesson and invite student в†—"),
          ]),
        ]),
        lessonLink.value ? h("div", { class: "lesson-dialog__actions lesson-dialog__actions--separated" }, [
          h("p", { style: "flex-basis:100%;margin:0" }, "Current lesson: " + openedLesson.value.title),
          h("button", {
            class: "lesson-action", type: "button", onClick: invite, disabled: sending.value || openedLesson.value.path !== lesson.value,
          }, "Resend invitation"),
          h("button", { class: "lesson-action", type: "button", onClick: () => invite(true),
            disabled: sending.value || openedLesson.value.path !== lesson.value }, "End lesson"),
          h(LessonBoard, { role: "teacher", key: lessonLink.value, room: new URL(lessonLink.value).searchParams.get("sync") }),
          h("a", { class: "lesson-action", href: lessonLink.value, target: "_blank", rel: "noopener" }, "Go to lesson в†—"),
        ]) : null,
        h("p", { class: "lesson-dialog__status", role: "status" }, status.value),
      ]),
    ]),
  }).mount("#teacherLessonDialog");
  for (const button of document.querySelectorAll("[data-start-lesson]")) button.disabled = false;
}
