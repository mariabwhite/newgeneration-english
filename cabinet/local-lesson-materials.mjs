import { createApp, h, nextTick, onMounted, onUnmounted, ref, shallowRef, Teleport } from "./assets/vendor/vue-3.5.47.mjs";

const topicFor = studentId => "local-student-materials:" + studentId;
const isLocal = (window.ngeLab || (["localhost", "127.0.0.1"].includes(location.hostname) && window.localLessonClient));
import {lessonParts,partContent,collect,trackChoices} from "./homework-exercises.mjs";
import {labels as homeworkLabels, reviewLink, dateLabel} from "./homework-common.mjs";

function positionHomeworkControl() {
  const bars = document.querySelectorAll(".topbar, .lesson-tabs, .master-tabs");
  if (!bars.length) return;
  function place() {
    let top = 62;
    for (const bar of bars) {
      const style = getComputedStyle(bar);
      if (!["fixed", "sticky"].includes(style.position) || !bar.offsetHeight) continue;
      top = Math.max(top, (parseFloat(style.top) || 0) + bar.offsetHeight + 10);
    }
    document.documentElement.style.setProperty("--lesson-homework-top", top + "px");
  }
  const size = new ResizeObserver(place);
  const changes = new MutationObserver(place);
  for (const bar of bars) {
    size.observe(bar);
    changes.observe(bar, { attributes: true, attributeFilter: ["class", "style"] });
  }
  place();
}

function mountHomeworkSubmission(assignment, module) {
  trackChoices();
  let version = 0;
  const target = document.createElement("div");
  positionHomeworkControl();
  target.className = "lesson-homework-fixed";
  document.body.appendChild(target);
  createApp({
    setup() {
      const status = ref("assigned");
      const error = ref("");
      const busy = ref(false);
      async function update(next) {
        if (busy.value) return;
        busy.value = true;
        error.value = "";
        try {
          if (next === "submitted") await window.labPersist.flush();
          const response = await window.ngeLessonRequest("homework-status", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ assignment, module, lesson: location.pathname, status: next, version,
              sections: next === "submitted" ? collect(module) : undefined }),
          });
          if (!response.ok) throw new Error("Homework status failed");
          const result = await response.json();
          status.value = result.status;
          version = result.version || 0;
          if(result.status==="revision") showRevision(assignment,module);
        } catch {
          error.value = "Could not update the status. Please try again.";
        } finally {
          busy.value = false;
        }
      }
      onMounted(() => update("started"));
      return () => h("div", { style: "display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:16px 0" }, [
        h("strong", { role: "status" }, homeworkLabels[status.value]),
        !["started","revision"].includes(status.value) ? h("a",{class:"lesson-action",href:reviewLink(assignment)},"View work") : h("button", {
          type: "button", class: "lesson-action lesson-action--primary", disabled: busy.value,
          onClick: () => update("submitted"),
        }, status.value==="revision" ? "Resubmit" : "Submit homework"),
        error.value ? h("span", { role: "alert" }, error.value) : null,
      ]);
    },
  }).mount(target);
}

let mounted = false;
export function mountLessonMaterials() {
  if (!isLocal || mounted) return;
  mounted = true;
  const params = new URLSearchParams(location.search);
  if (params.has("labHomework")) {
    for (const key of ["tab", "sub", "m"]) {
      const value = params.get("lab" + key);
      if (value) document.querySelector('button[data-' + key + '="' + CSS.escape(value) + '"]')?.click();
    }
  }
  let sections = lessonParts();
  const assigned = params.get("labModule");
  if (assigned !== null && /^\d+$/.test(assigned)) {
    const section = sections[Number(assigned)];
    if (section) {
      if (params.get("labHomework") === "1") {
        for (const other of sections) {
          if (other !== section && !other.contains(section) && !section.contains(other)) {
            for (const node of partContent(other)) node.style.setProperty("display", "none", "important");
          }
        }
      }
      requestAnimationFrame(() => {
        const panel = section.closest('[role="tabpanel"],.tab-pane,.tab-panel,.master-panel,.tab-content');
        if (panel?.id && !panel.getClientRects().length) {
          const id = CSS.escape(panel.id);
          const shortId = CSS.escape(panel.id.replace(/^tab-/, ""));
          document.querySelector(`button[aria-controls="${id}"],button[data-master-tab="${id}"],button[data-tab="${id}"],button[data-tab="${shortId}"]`)?.click();
        }
        section.scrollIntoView({ block: "start" });
      });
    }
  }
  let session;
  try { session = JSON.parse(localStorage.getItem("nge_session_v2")); } catch { return; }
  const assignment = Number(params.get("labAssignment"));
  if (["student","parent","family"].includes(session?.role) && params.get("labHomework") === "1" &&
      Number.isSafeInteger(assignment) && assignment > 0) {
    const target = assigned === "all" ? document.body : /^\d+$/.test(assigned ?? "") && sections[Number(assigned)];
    if (target) mountHomeworkSubmission(assignment, assigned);
  }
  if (session?.role !== "teacher" || params.get("role") === "student" || params.has("labHomework")) return;
  const recipient = params.get("role") === "teacher" && params.has("sync") ? params.get("localStudent") : null;
  positionHomeworkControl();
  const mount = document.createElement("div");
  // Lesson themes often give every direct child of body a stacking context.
  mount.style.setProperty("display", "contents", "important");
  document.body.appendChild(mount);
  const homeworkButtons = shallowRef([]);
  const titles = [];
  function refreshParts() {
    const next = lessonParts();
    if (next.length === homeworkButtons.value.length && next.every((part, i) =>
        part === sections[i] && homeworkButtons.value[i].isConnected &&
        (part.matches(".ex-hdr") || part.lastElementChild === homeworkButtons.value[i]))) return;
    sections = next;
    homeworkButtons.value.forEach(node => node.remove());
    titles.length = 0;
    homeworkButtons.value = sections.map((part, index) => {
      const target = document.createElement("div");
      target.className = "local-homework-footer";
      const label = part.querySelector("h2,h3,.game-title,.mech-title,.ri-title")?.textContent.trim().slice(0,120);
      titles.push(label || "Section " + (index + 1));
      if (part.matches(".ex-hdr")) partContent(part).at(-1).after(target);
      else part.appendChild(target);
      return target;
    });
  }
  refreshParts();
  createApp({
    setup() {
      const status = ref("");
      const busy = ref(false);
      const activeHomework = ref(null);
      const dialog = ref(null);
      const choice = ref("all");
      const studentId = ref(recipient || "");
      const students = ref([]);
      const inviteDialog = ref(null);
      const guest = ref(recipient || "");
      const inviteStatus = ref("");
      const sending = ref(false);
      async function openInvite() {
        inviteStatus.value = "";
        inviteDialog.value.showModal();
        try {
          students.value = (await (window.localLessonClient || window.ngeLab).cabinet()).students;
          if (!students.value.length) inviteStatus.value = "No students yet.";
        } catch {
          inviteStatus.value = "Could not load students. Please try again.";
        }
      }
      async function sendInvite() {
        const student = students.value.find(s => s.id === guest.value);
        if (!student || sending.value) return;
        const sameRoom = recipient === student.id && params.get("sync");
        const room = sameRoom || crypto.randomUUID();
        const url = new URL(location.pathname, location.origin);
        for (const key of ["theme","lang","tab","sub","m"]) {
          if (params.has(key)) url.searchParams.set(key, params.get(key));
        }
        url.searchParams.set("sync", room);
        url.searchParams.set("role", "student");
        sending.value = true;
        inviteStatus.value = "Sending invitation…";
        try {
          const response = await window.ngeLessonRequest("events", {
            method:"POST", headers:{"Content-Type":"application/json"},
            body:JSON.stringify({topic:"local-cabinet-lesson:"+student.id, url:url.href, title:lessonTitle})
          });
          if (!response.ok) throw Error();
          inviteStatus.value = "Invitation sent to " + student.name + ".";
          if (!sameRoom) {
            url.searchParams.set("role","teacher");
            url.searchParams.set("localStudent",student.id);
            url.hash = location.hash;
            location.assign(url.href);
          }
        } catch {
          inviteStatus.value = "Could not send the invitation. Please try again.";
        } finally {
          sending.value = false;
        }
      }
      async function showAssignment(index) {
        choice.value = String(index);
        status.value = "";
        dialog.value.showModal();
        if (recipient || students.value.length) return;
        try {
          students.value = (await (window.localLessonClient || window.ngeLab).cabinet()).students;
          if (!students.value.length) status.value = "No students yet.";
        } catch {
          status.value = "Could not load students. Please reopen this window.";
        }
      }
      const lessonTitle = (document.title || document.querySelector("h1")?.textContent || location.pathname).trim().slice(0, 150);
      async function save(index) {
        if (!recipient && !dialog.value.open) return showAssignment(index);
        if (!studentId.value) return;
        const title = index === "all" ? lessonTitle + " · entire lesson" : titles[index];
        if (busy.value || !title) return;
        const url = new URL(location.pathname, location.origin);
        for (const key of ["theme", "lang"]) if (params.has(key)) url.searchParams.set(key, params.get(key));
        if (sections[index]?.matches(".mech[id],.tab-content")) {
          for (const key of ["tab", "sub", "m"]) {
            const value = sections[index].matches(".tab-content")
              ? (key === "tab" ? sections[index].id : null)
              : document.querySelector('button.active[data-' + key + ']')?.dataset[key];
            if (value) url.searchParams.set("lab" + key, value);
          }
        }
        url.searchParams.set("labModule", index);
        url.searchParams.set("labHomework", "1");
        const item = { kind: "homework", url: url.pathname + url.search, title, lesson:lessonTitle };
        busy.value = true;
        status.value = "";
        activeHomework.value = index;
        try {
          const response = await window.ngeLessonRequest("events", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ topic: topicFor(studentId.value), room:params.get("sync"), ...item }),
          });
          if (!response.ok) throw new Error("Save failed");
          status.value = index === "all" ? "Entire lesson assigned." : "Section assigned.";
        } catch {
          status.value = "Could not save. Please try again.";
        } finally {
          busy.value = false;
        }
      }
      {
        let frame;
        const observer = new MutationObserver(records => {
          if (frame || !records.some(record => [...record.addedNodes, ...record.removedNodes].some(
              node => node.nodeType === 1 && !node.closest(".local-homework-footer,dialog")))) return;
          frame = requestAnimationFrame(() => { frame = null; refreshParts(); });
        });
        onMounted(() => observer.observe(document.body, {childList:true, subtree:true}));
        onUnmounted(() => { observer.disconnect(); cancelAnimationFrame(frame); });
        return () => [
          h("div", {class:"lesson-teacher-actions"}, [
            h("button", {type:"button", class:"lesson-action lesson-invite", onClick:openInvite}, "Invite student"),
            h("button", {
              type: "button", class: "lesson-action lesson-homework-fixed",
              onClick: () => showAssignment("all"),
            }, "Assign homework"),
          ]),
          h("dialog", {ref:inviteDialog, class:"lesson-dialog", "aria-label":"Invite student"}, [
            h("header", {class:"lesson-dialog__header"}, [
              h("h2","Invite student"),
              h("button",{type:"button",class:"lesson-action","aria-label":"Close invitation",onClick:()=>inviteDialog.value.close()},"×")
            ]),
            h("div",{class:"lesson-dialog__body"},[
              h("p",lessonTitle),
              h("label",{for:"lessonInviteStudent"},"Student"),
              h("select",{id:"lessonInviteStudent",value:guest.value,disabled:sending.value,
                onChange:e=>{guest.value=e.target.value;inviteStatus.value=""}},[
                h("option",{value:""},"Choose a student"),
                ...students.value.map(s=>h("option",{value:s.id},s.name))
              ]),
              h("p",guest.value===recipient?"Send another invitation to this room.":"This tab will open a new private room for the selected student."),
              h("button",{type:"button",class:"lesson-action lesson-action--primary",disabled:sending.value||!students.value.some(s=>s.id===guest.value),onClick:sendInvite},"Send invitation"),
              h("p",{role:"status"},inviteStatus.value)
            ])
          ]),
          h("dialog", { ref: dialog, class: "lesson-dialog", "aria-label": "Homework" }, [
            h("header", { class: "lesson-dialog__header" }, [
              h("h2", "Homework"),
              h("button", { type: "button", class: "lesson-action", "aria-label": "Close homework",
                onClick: () => dialog.value.close() }, "×"),
            ]),
            h("div", { class: "lesson-dialog__body" }, [
              h("p", lessonTitle),
              !recipient ? h("select", { id: "lessonHomeworkStudent", "aria-label": "Student",
                value: studentId.value, disabled: busy.value,
                onChange: e => { studentId.value = e.target.value; status.value = ""; } }, [
                h("option", { value: "" }, "Choose a student"),
                ...students.value.map(s => h("option", { value: s.id }, s.name)),
              ]) : null,
              h("label", { for: "lessonHomeworkChoice" }, "What would you like to assign?"),
              h("select", { id: "lessonHomeworkChoice", value: choice.value, disabled: busy.value,
                onChange: e => { choice.value = e.target.value; status.value = ""; } }, [
                h("option", { value: "all" }, "Entire lesson"),
                ...titles.map((title, i) => h("option", { value: String(i) }, (i + 1) + ". " + title)),
              ]),
              h("button", { type: "button", class: "lesson-action lesson-action--primary", disabled: busy.value || !studentId.value,
                onClick: () => save(choice.value === "all" ? "all" : Number(choice.value)) },
                busy.value ? "Saving…" : "Assign"),
              h("p", { role: "status" }, status.value),
            ]),
          ]),
          ...homeworkButtons.value.map((target, index) =>
          h(Teleport, { to: target, key: index }, [
            h("button", {
              type: "button", class: "lesson-action local-assign-part", "data-part": index, disabled: busy.value,
              onClick: () => save(index),
            }, "Assign this section"),
            activeHomework.value === index ? h("span", { role: "status" }, status.value) : null,
          ]))];
      }
    },
  }).mount(mount);
}

// Legacy lesson tabs poll a browser-only basket. Replace their controls so
// those timers cannot overwrite the count from the student's assignments.
export function connectHomeworkTabs(account) {
  const nav = document.querySelector(".lesson-tabs");
  const old = nav?.querySelector('[data-tab="homework"]');
  if (!isLocal || nav?.dataset.accountHomework) return;
  if (nav) nav.dataset.accountHomework = "true";
  const teacher = account.role === "teacher";
  const params = new URLSearchParams(location.search);
  const viewStudentId = teacher ? params.get("localStudent") : account.studentId;
  const lesson = nav?.querySelector('[data-tab="lesson"]');
  if (lesson) {
    const back = lesson.cloneNode(false);
    back.textContent = "📖 Lesson";
    back.onclick = () => {
      if (!params.has("labHomework")) return window.scrollTo({top: 0, behavior: "smooth"});
      for (const key of ["labHomework","labAssignment","labModule","labtab","labsub","labm"]) params.delete(key);
      location.assign(location.pathname + (params.size ? "?" + params : ""));
    };
    lesson.replaceWith(back);
  }
  if (!viewStudentId) {
    old?.remove();
    return;
  }
  const vocabulary = document.createElement("div");
  vocabulary.id = "lessonVocabulary";
  document.body.append(vocabulary);
  if (!old) {
    mountMaterialsList(document.createElement("div"), {viewStudentId,isPreview:teacher}, {open:ref(false)}, vocabulary);
    return;
  }
  const button = old.cloneNode(false);
  button.textContent = teacher ? "📚 Homework " : "📚 My Homework ";
  const badge = document.createElement("span");
  badge.className = "ltab-count";
  badge.textContent = "…";
  button.append(badge);
  old.replaceWith(button);
  const dialog = document.createElement("dialog");
  dialog.className = "lesson-dialog hw-window";
  dialog.setAttribute("aria-label","Homework");
  button.setAttribute("aria-haspopup", "dialog");
  button.title = "All assignments for this lesson, including submitted work";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "lesson-action";
  close.textContent = "Back to lesson";
  close.onclick = () => dialog.close();
  const content = document.createElement("div");
  content.className = "hw-content";
  dialog.append(close,content);
  document.body.append(dialog);
  const open = ref(false);
  const showHomework = active => {
    open.value = active;
    button.classList.toggle("is-active", active);
    nav.querySelector('[data-tab="lesson"]')?.classList.toggle("is-active", !active);
  };
  button.onclick = () => { showHomework(true); dialog.showModal(); };
  dialog.onclose = () => showHomework(false);
  mountMaterialsList(content, {viewStudentId, isPreview:teacher}, {badge,open}, vocabulary);
}

export function mountStudentMaterials(cabinet, session, vocabulary) {
  if (isLocal) mountMaterialsList(cabinet, session, null, vocabulary);
}

function mountMaterialsList(cabinet, session, tab, vocabulary) {
  const card = cabinet.closest("#cabinet-homework");
  const empty = card?.querySelector(".cab-hw-empty");
  const badge = card?.querySelector(".cab-hw-badge") ?? document.createElement("span");
  const journalCount = Number(badge.textContent);
  if (card) {
    badge.className = "cab-hw-badge";
    badge.style.display = "none";
    card.querySelector("h3").append(badge);
    empty?.remove();
  }
  if (session?.viewStudentId) createApp({
    setup() {
      const assignments = ref([]);
      const words = ref([]);
      const dictionary = ref(null);
      const search = ref("");
      const saving = ref(false);
      const message = ref("");
      async function addWord(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const word = form.elements.term.value.trim();
        if (!word || saving.value) return;
        saving.value = true;
        try {
          const response = await window.ngeLessonRequest("events", {
            method: "POST", headers: {"Content-Type":"application/json"},
            body: JSON.stringify({topic:topicFor(session.viewStudentId),kind:"word",word,ru:form.elements.meaning.value.trim()})
          });
          if (!response.ok) throw new Error();
          form.reset();
          search.value = "";
          message.value = "Saved";
        } catch { message.value = "Could not save the word. Try again."; }
        finally { saving.value = false; }
      }
      const vocabularyModules = ref([]);
      const topic = encodeURIComponent(topicFor(session.viewStudentId));
      const controller = new AbortController();
      const seen = new Set();
      const homeworkStatus = ref({});
      const loaded = ref(false);
      const actionError = ref("");

      async function withdraw(item) {
        if (!confirm("Withdraw this assignment? The student's answers will be saved.")) return;
        actionError.value = "";
        try {

          const response = await window.ngeLessonRequest("events", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ topic: topicFor(session.viewStudentId), kind: "withdraw", assignment: item.id }),
          });
          if (!response.ok) throw new Error();
        } catch { actionError.value = "Something went wrong. Please try again."; }
      }
      let cursor = 0;
      let timer;
      async function poll() {
        let more = false;
        try {
          const response = await window.ngeLessonRequest("events?topic=" + topic + "&after=" + cursor, {
            signal: controller.signal,
          });
          if (!response.ok) return;
          const { events } = await response.json();
          for (const [id, item] of events) {
            cursor = id;
            if (["homework", "vocabulary-module"].includes(item.kind) &&
                typeof item.url === "string" && typeof item.title === "string") {
              const url = new URL(item.url, location.origin);
              if (tab && (item.kind !== "homework" || lessonPath(url.pathname) !== lessonPath(location.pathname))) continue;
              const key = JSON.stringify([item.kind, lessonPath(url.pathname), ...["labModule","labtab","labsub","labm"].map(k => url.searchParams.get(k))]);
              if (url.origin !== location.origin || !url.pathname.startsWith("/lingua-boost-lab/") ||
                  !/^(?:all|\d+)$/.test(url.searchParams.get("labModule") ?? "")) continue;
              if (item.kind === "vocabulary-module" && seen.has(key)) continue;
              seen.add(key);
              const list = item.kind === "homework" ? assignments : vocabularyModules;
              if (item.kind === "homework") {
                url.searchParams.set("labHomework", "1");
                url.searchParams.set("labAssignment", id);
              }
              const previous = list.value.findIndex(entry => entry.key === key);
              if (previous >= 0) list.value.splice(previous, 1);
              list.value.push({ id, key, title: item.title, lesson:item.lesson, assigned:item.at, url: url.pathname + url.search });
            } else if (item.kind === "withdraw") {
              assignments.value = assignments.value.filter(entry => entry.id !== item.assignment);
            } else if (item.kind === "homework-status" && homeworkLabels[item.status]) {
              const prev=homeworkStatus.value[item.assignment];
              homeworkStatus.value[item.assignment] = {...prev,...item,
                submitted:["submitted","resubmitted"].includes(item.status)?item.at:prev?.submitted};
            } else if (item.kind === "word" && typeof item.word === "string" && item.word.trim() && item.word.length <= 80) {
              const key = item.word.trim().toLowerCase().normalize();
              const previous = words.value.find(entry => entry.key === key);
              const entry = previous || {key,word:item.word.trim()};
              for (const field of ["ru","ipa","example"]) {
                if (typeof item[field] === "string" && item[field].trim()) entry[field] = item[field].slice(0,500);
              }
              if (!previous) words.value.unshift(entry);
            }
          }
          more = events.length === 200;
          if (more) return;
          loaded.value = true;
          if (!tab && /^#assignment-\d+$/.test(location.hash) && !cabinet.dataset.focusedAssignment) {
            nextTick(()=>{
              const target=document.getElementById(location.hash.slice(1));
              if(target){cabinet.dataset.focusedAssignment="1";target.scrollIntoView({block:"center"})}
            });
          }
          if (tab?.badge) tab.badge.textContent = String(assignments.value.length);
          if (card) {
            const pending = journalCount + assignments.value.filter(a=>[undefined,"started","revision"].includes(homeworkStatus.value[a.id]?.status)).length;
            badge.textContent = String(pending);
            badge.style.display = pending ? "inline-flex" : "none";
            const done = card.querySelector(".cab-hw-allgreen");
            if (done) done.hidden = pending > 0;
          }
        } catch {
          // Retry while the local student cabinet is open.
        } finally {
          if (!controller.signal.aborted) timer = setTimeout(poll, more ? 0 : 750);
        }
      }
      onMounted(poll);
      onUnmounted(() => { controller.abort(); clearTimeout(timer); });
      function openVocabulary(event) {
        const button = event.target.closest(".speaking-bottom-dock [data-clean-lex]");
        if (!button || button.dataset.lessonWords) return;
        event.stopImmediatePropagation();
        dictionary.value.showModal();
      }
      if (tab) onMounted(()=>document.addEventListener("click",openVocabulary,true));
      onUnmounted(()=>document.removeEventListener("click",openVocabulary,true));
      const filter=ref("all");
      function homeworkWindow(){
        if(!tab.open.value)return null;
        const teacher=session.isPreview;
        const groups={all:"All",todo:"To do",waiting:"In review",done:"Accepted"};
        const rows=assignments.value.map(item=>{
          const update=homeworkStatus.value[item.id]||{};
          const state=update.status||"assigned";
          const group=state==="accepted"?"done":update.submitted&&state!=="revision"?"waiting":"todo";
          return {item,update,state,group};
        });
        const visible=rows.filter(r=>filter.value==="all"||r.group===filter.value);
        return h("section",{class:"hw-list"},[
          h("h2",teacher?"Student homework":"My homework"),
          h("div",{class:"hw-filters",role:"group","aria-label":"Filter homework"},
            Object.entries(groups).map(([key,name])=>h("button",{
              type:"button","aria-pressed":filter.value===key,onClick:()=>{filter.value=key}
            },[name,h("span",key==="all"?rows.length:rows.filter(r=>r.group===key).length)]))),
          actionError.value&&h("p",{role:"alert"},actionError.value),
          visible.length?h("ul",visible.map(({item,update,state,group})=>{
            const review=update.submitted&&state!=="revision";
            const task=state==="revision"?"Revise work":state==="started"?"Continue":"Open task";
            const action=teacher&&group==="waiting"?"Review work":update.feedback?"View feedback":"View work";
            return h("li",{key:item.id},[
              h("div",{class:"hw-info"},[
                h("strong",{"data-status":state},homeworkLabels[state]),
                h("a",{class:"hw-title",href:review?reviewLink(item.id):item.url,target:"_blank",rel:"noopener"},item.title),
                h("div",{class:"hw-meta"},[
                  update.recorded>0&&h("span",update.answered+" of "+update.recorded+" answered"),
                  update.submitted?h("span","Submitted "+dateLabel(update.submitted)):item.assigned&&h("span","Assigned "+dateLabel(item.assigned)),
                  ["accepted","revision"].includes(state)&&h("span","Reviewed "+dateLabel(update.at))
                ])
              ]),
              h("div",{class:"hw-actions"},[
                !review&&!teacher&&h("a",{class:"lesson-action lesson-action--primary",href:item.url,target:"_blank",rel:"noopener"},task),
                update.submitted&&h("a",{class:"lesson-action"+(teacher&&review&&group==="waiting"?" lesson-action--primary":""),href:reviewLink(item.id)},action),
                teacher&&h("button",{type:"button",class:"lesson-action",onClick:()=>withdraw(item)},"Withdraw")
              ])
            ]);
          })):h("p",{role:"status"},!loaded.value?"Loading homework…":rows.length?"No assignments in this group.":"No homework assigned yet.")
        ]);
      }
      return () => [
        tab ? homeworkWindow() : h("section", { class: "dashboard-assignments" }, [
          actionError.value && h("p", { role: "alert" }, actionError.value),
          assignments.value.length ? h("ul", assignments.value.map(item => {
            const update = homeworkStatus.value[item.id];
            return h("li", { key: item.id, id:"assignment-"+item.id, class:"cab-hw-item" }, [
              !tab && item.lesson && h("small",item.lesson),
              h("a", { href: update?.submitted && update.status!=="revision" ? reviewLink(item.id) : item.url, target: tab ? "_blank" : undefined, rel: "noopener", class:tab ? "" : "cab-hw-title" }, item.title),
              h("strong", { class:"assignment-status", "data-status":update?.status, style:tab ? "margin-inline-start:12px" : undefined }, homeworkLabels[update?.status ?? "assigned"]),
              !tab && h("small",[session.isPreview && session.name,session.level,item.assigned && "Assigned "+dateLabel(item.assigned)].filter(Boolean).join(" · ")),
              update?.submitted && h("small","Submitted "+dateLabel(update.submitted)),
              update?.recorded>0 && h("small",update.answered+" / "+update.recorded+" responses"),
              update?.feedback && h("small","Teacher feedback available"),
              update?.submitted && h("a",{class:"lesson-action",href:reviewLink(item.id)},session.isPreview?"Review work":"View work"),
              session.isPreview && h("button", { type: "button", class: "lesson-action", onClick: () => withdraw(item) }, "Withdraw"),
              ["accepted","revision"].includes(update?.status) && h("small","Reviewed "+dateLabel(update.at)),
            ]);
          })) : !loaded.value || tab || empty ? h("p", { role: "status" }, loaded.value ? "No homework assigned yet." : "Loading homework…") : null,
        ]),
        vocabulary ? h(Teleport, {to:vocabulary}, [
          !tab && h("button", {type:"button", class:"lesson-action lesson-action--primary", onClick:()=>dictionary.value.showModal()}, "Vocabulary · " + words.value.length),
          h("dialog", {ref:dictionary,class:"lesson-dialog student-dictionary","aria-label":"Vocabulary"}, [
          h("header", {class:"lesson-dialog__header"}, [
            h("h2","Vocabulary"),
            h("button",{type:"button",class:"lesson-action","aria-label":"Close vocabulary",onClick:()=>dictionary.value.close()},"×")
          ]),
          h("div",{class:"lesson-dialog__body"},[
          tab && h("button",{type:"button",class:"lesson-action",onClick:()=>{
            const trigger = document.querySelector(".speaking-bottom-dock [data-clean-lex]");
            dictionary.value.close();
            if (trigger) {
              trigger.dataset.lessonWords = "1";
              try { trigger.click(); } finally { delete trigger.dataset.lessonWords; }
            }
          }},"Lesson vocabulary"),
          h("form",{onSubmit:addWord},[
            h("input",{name:"term",maxlength:80,required:true,placeholder:"Word or phrase","aria-label":"Word or phrase"}),
            h("input",{name:"meaning",maxlength:250,placeholder:"Translation","aria-label":"Translation"}),
            h("button",{class:"lesson-action lesson-action--primary",disabled:saving.value},"Add word")
          ]),
          message.value && h("small",{role:"status"},message.value),
          h("input",{type:"search","aria-label":"Search vocabulary",placeholder:"Search vocabulary",value:search.value,onInput:e=>search.value=e.target.value}),
          h("ul",{class:"dictionary-words"},words.value.filter(w=>[w.word,w.ru,w.example].join(" ").toLowerCase().includes(search.value.trim().toLowerCase())).map(w=>
            h("li",{key:w.key},[h("strong",w.word), w.ipa && " "+w.ipa, w.ru && " — "+w.ru, w.example && h("div",w.example)]))),
          h("p",{class:"dictionary-empty"},words.value.length ? "No matching words." : "Add your first word or phrase."),
          vocabularyModules.value.length ? h("h3", "Saved sections") : null,
          vocabularyModules.value.length ? h("ul", vocabularyModules.value.map(item =>
            h("li", [h("a", { href: item.url }, item.title)]))) : null,
          ])])
        ]) : null,
      ];
    },
  }).mount(cabinet);
}

function lessonPath(path) {
  return path.replace(/\/(?:index\.html)?$/, "");
}

async function showRevision(id,module){
  const {api,el,marks}=await import("./homework-common.mjs");
  const {versions}=await api(id);
  const last=versions.at(-1);
  if(!last?.decision)return;
  function attach(key,anchor,row){
    const note=last.notes[key];
    if(!note||!anchor)return;
    const box=el("aside",{"data-review-note":key},el("strong",{},marks[note.mark]||"Teacher feedback"),
      row?.answer&&el("p",{},"Previously: "+row.answer),note.correction&&el("p",{},"Correction: "+note.correction),
      ...note.comments.map(text=>el("p",{},text)));
    if(anchor===document.body)anchor.prepend(box);
    else (anchor.closest("td,th")||anchor).after(box);
  }
    collect(module,document,null,(i,targets,section,rows)=>{
    const prev=last.sections.find(s=>s.index===i);
      prev?.rows.forEach((row,j)=>{
        const same=x=>x?.type===row.type&&x.prompt===row.prompt;
        const matches=rows.map((x,k)=>same(x)?k:-1).filter(k=>k>=0);
        const k=same(rows[j])?j:matches.length===1?matches[0]:-1;
        attach(i+"."+j,targets[k]||section,row);
      });
    attach(i,section);
  });
  attach("general",document.body);
}
