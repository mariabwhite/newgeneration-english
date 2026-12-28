if ((window.ngeLab || (["localhost", "127.0.0.1"].includes(location.hostname) && window.localLessonClient))) {
  function readSession() {
    try { return JSON.parse(localStorage.getItem("nge_session_v2")); } catch { return null; }
  }
  const session = readSession();
  if (session && /^\/lingua-boost-lab\/[^/]+\//.test(location.pathname)) {
    const params = new URLSearchParams(location.search);
    const vocabularyOwner = session.role === "teacher"
      ? params.has("sync") && params.get("localStudent")
      : session.studentId;
    if (vocabularyOwner) window.addEventListener("lesson-vocabulary-save", async ({detail}) => {
      const {word, ru, ipa, example} = detail;
      if (!word?.trim()) return;
      try {
        if (word.length > 80) throw new Error("Word too long");
        const response = await window.ngeLessonRequest("events", {
          method: "POST", headers: {"Content-Type":"application/json"}, keepalive: true,
          body: JSON.stringify({topic:"local-student-materials:" + vocabularyOwner,
            kind:"word", word, ru, ipa, example, lesson:location.pathname})
        });
        if (!response.ok) throw new Error("Vocabulary sync failed");
      } catch {
        alert("Saved in this lesson only. Could not update the dashboard vocabulary.");
      }
    });
    const bar = document.createElement("div");
    bar.id = "lesson-tools-bar";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Lesson controls");
    document.body.append(bar);
    // Some lesson templates rebuild their dock after load. Keep the actual
    // controls and listeners, including the mounted board and chat dialogs.
    function arrange() {
      const dock = document.querySelector(".speaking-bottom-dock");
      const roomTools = document.getElementById("local-lesson-room-tools");
      const reset = document.getElementById("lab-reset-btn");
      for (const el of [roomTools, dock, reset]) {
        if (el && el.parentElement !== bar) bar.append(el);
      }
    }
    arrange();
    if(window.ngeLab){
      const init=()=>import('./solo-tools.mjs').then(m=>m.install(bar));
      if(document.readyState==='complete') init();else window.addEventListener('load',init,{once:true});
    }
    new MutationObserver(arrange).observe(document.body, { childList: true });
    new ResizeObserver(() => {
      document.documentElement.style.setProperty("--lesson-tools-height", bar.offsetHeight + "px");
    }).observe(bar);
  }
  function setupLessonTabs() {
    const link = document.getElementById("lessonCabinetLink");
    if (link) link.textContent = "My dashboard";
    if (session && document.getElementById("lesson-tools-bar")) {
      import("./local-lesson-materials.mjs?v=6").then(m => m.connectHomeworkTabs(session));
    }
  }
  if (document.readyState === "complete") setupLessonTabs();
  else document.addEventListener("DOMContentLoaded", setupLessonTabs, {once:true});
  const room = new URLSearchParams(location.search).get("sync");
  if (room && session && location.pathname.startsWith("/lingua-boost-lab/") &&
      !document.querySelector('script[src*="lab-sync.js"], #local-lesson-room-tools')) {
    const role = session.role === "teacher" ? "teacher" : "student";
    const channel = (window.localLessonClient || window.ngeLab).createClient().channel("lab-sync:" + room);
    const tools = document.createElement("div");
    tools.id = tools.className = "local-lesson-room-tools";
    const board = document.createElement("div"), chat = document.createElement("div");
    tools.append(board, chat);
    document.body.append(tools);
    const [{ mountLessonBoard }, { mountChat }] = await Promise.all([
      import("./local-shared-board.mjs"), import("./local-lesson-workspace.mjs"),
    ]);
    mountLessonBoard(room, board, channel, role);
    mountChat(channel, role, room, chat);
    channel.subscribe();
  }
  // Legacy homework baskets allow local editing and don't reflect teacher assignments.
  if (session?.role === "student" && /\/\.homework\/(?:index\.html)?$/.test(location.pathname)) {
    location.replace("/cabinet/student.html#localLessonMaterials");
  }
  // Some lessons have no lab-sync script. Load the same module for those pages too.
  if (/^\/lingua-boost-lab\/[^/]+\//.test(location.pathname) &&
      (session?.role === "teacher" || new URLSearchParams(location.search).has("labHomework"))) {
    import("./local-lesson-materials.mjs?v=6").then(m => m.mountLessonMaterials());
  }
  const isStudent = account => ["student", "family","parent"].includes(account?.role) && Boolean(account.studentId);
  if (isStudent(session)) {
    const { createApp, h, nextTick, onMounted, onUnmounted, ref } = await import("./assets/vendor/vue-3.5.47.mjs");
    const cabinetMount = document.getElementById("localLessonInvite");
    const mount = cabinetMount ?? document.body.appendChild(document.createElement("div"));
    if (!document.getElementById("lesson-dialog-styles")) {
      const link = document.createElement("link");
      link.id = "lesson-dialog-styles";
      link.rel = "stylesheet";
      link.href = location.origin + "/cabinet/lesson-dialogs.css?v=1";
      document.head.appendChild(link);
    }
    createApp({
      setup() {
        const invitation = ref(null);
        const popup = ref(null);
        const controller = new AbortController();
        const handledKey = "nge-local-handled-lesson:" + session.studentId;
        const topic = encodeURIComponent("local-cabinet-lesson:" + session.studentId);
        let cursor = 0;
        let timer;
        let polling = false;

        function acknowledge() {
          if (invitation.value) localStorage.setItem(handledKey, invitation.value.id);
        }

        function lessonUrl(value) {
          if (typeof value !== "string") return null;
          try {
            const url = new URL(value, location.origin);
            return url.origin === location.origin && url.pathname.startsWith("/lingua-boost-lab/") &&
              url.searchParams.get("sync") && url.searchParams.get("role") === "student" ? url.href : null;
          } catch {
            return null;
          }
        }

        async function poll() {
          if (polling || controller.signal.aborted) return;
          polling = true;
          clearTimeout(timer);
          try {
            const current = readSession();
            if (!isStudent(current) || current.studentId !== session.studentId) {
              invitation.value = null;
              controller.abort();
              return;
            }
            const response = await window.ngeLessonRequest("events?topic=" + topic + "&after=" + cursor, {
              signal: controller.signal,
            });
            if (!response.ok) return;
            const { events } = await response.json();
            for (const [id, event] of events) {
              cursor = id;
              if (event.closed && invitation.value &&
                  new URL(invitation.value.url).searchParams.get("sync") === event.closed) {
                invitation.value = null;
              }
              const url = lessonUrl(event.url);
              if (url) invitation.value = {
                id: String(id), url, title: typeof event.title === "string" ? event.title.slice(0, 150) : "",
              };
            }
            const latest = invitation.value;
            if (latest && localStorage.getItem(handledKey) === latest.id && popup.value?.open) popup.value.close();
            if (events.length < 200 && latest && !document.hidden && localStorage.getItem(handledKey) !== latest.id) {
              const currentRoom = new URL(location.href).searchParams.get("sync");
              const invitedRoom = new URL(latest.url).searchParams.get("sync");
              await nextTick();
              if (currentRoom !== invitedRoom && popup.value && !popup.value.open) popup.value.showModal();
            }
          } catch {
            // Retry while the cabinet is open.
          } finally {
            polling = false;
            if (!controller.signal.aborted) timer = setTimeout(poll, 400);
          }
        }

        onMounted(() => {
          window.addEventListener("focus", poll);
          document.addEventListener("visibilitychange", poll);
          poll();
        });
        onUnmounted(() => {
          controller.abort();
          clearTimeout(timer);
          window.removeEventListener("focus", poll);
          document.removeEventListener("visibilitychange", poll);
        });

        const join = () => h("a", {
          href: invitation.value.url,
          class: "lesson-action lesson-action--primary",
          onClick: acknowledge,
        }, "Join lesson");
        return () => invitation.value ? [
          cabinetMount ? h("aside", { class: "cab-card" }, [
            invitation.value.title ? h("p", invitation.value.title) : null, join(),
          ]) : null,
          h("dialog", {
            ref: popup, class: "lesson-dialog", "aria-labelledby": "localLessonPopupTitle",
            onCancel: acknowledge,
          }, [
            h("header", { class: "lesson-dialog__header" }, [
              h("div", [
                h("h2", { id: "localLessonPopupTitle" }, "Your teacher invited you to a lesson"),
                invitation.value.title ? h("p", invitation.value.title) : null,
              ]),
            ]),
            h("div", { class: "lesson-dialog__body lesson-dialog__actions" }, [
              join(),
              h("form", { method: "dialog", onSubmit: acknowledge }, [h("button", { class: "lesson-action" }, "Later")]),
            ]),
          ]),
        ] : null;
      },
    }).mount(mount);
  }
}
