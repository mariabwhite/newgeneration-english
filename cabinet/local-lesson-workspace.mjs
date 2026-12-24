import { toolLauncher } from "./local-lesson-tools.mjs";
import { LessonTimer } from "./lesson-timer.mjs";
import { createApp, h, nextTick, reactive, ref } from "./assets/vendor/vue-3.5.47.mjs";

export function mountChat(channel, role, roomId, mount) {
  const messages = reactive([]);
  const open = ref(false);
  const unread = ref(false);
  const text = ref("");
  const status = ref("");
  const sending = ref(false);
  const list = ref(null);
  const dialog = ref(null);
  const launch = toolLauncher(channel, role, roomId, "chat", () => {
    if (!dialog.value.open) dialog.value.showModal();
    open.value = true;
    unread.value = false;
  }, status);
  function receive({ payload }) {
    if (!payload || !["teacher", "student"].includes(payload.role) ||
        typeof payload.text !== "string" || payload.text.length > 1000) return;
    messages.push(payload);
    unread.value = !open.value;
    nextTick(() => { if (list.value) list.value.scrollTop = list.value.scrollHeight; });
  }
  // One ordered cursor for history and new messages, including our own sends.
  let cursor = 0;
  async function readChat() {
    if (!mount.isConnected) return;
    let delay = 450;
    try {
      const topic = encodeURIComponent("lab-sync:" + roomId);
      const response = await window.ngeLessonRequest("events?history=chat&topic=" + topic + "&after=" + cursor);
      if (!response.ok) throw new Error();
      const { events } = await response.json();
      for (const [id, message] of events) {
        if (id <= cursor) continue;
        receive(message);
        cursor = id;
      }
      if (events.length === 200) delay = 0;
    } catch { delay = 1000; }
    setTimeout(readChat, delay);
  }
  readChat();
  async function send(event) {
    event.preventDefault();
    const message = text.value.trim();
    if (!message || sending.value) return;
    sending.value = true;
    try {
      const result = await window.ngeLessonRequest("events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "lab-sync:" + roomId, type: "broadcast",
          event: "lesson-chat", payload: { role, text: message },
        }),
      });
      if (!result.ok) throw new Error("Chat delivery failed");
      if (text.value.trim() === message) text.value = "";
      status.value = "";
    } catch {
      status.value = "Could not send the message.";
    } finally {
      sending.value = false;
    }
  }
  createApp({
    render: () => [
      h(LessonTimer, {role, roomId}),
      h("button", {
        type: "button", class: "lesson-action",
        onClick: launch,
      }, unread.value ? "Chat · new message" : "Lesson chat"),
      h("dialog", { ref: dialog, "data-tool": "chat", class: "lesson-dialog", onClose: () => { open.value = false; } }, [
        h("header", { class: "lesson-dialog__header" }, [
          h("h2", "Lesson chat"),
          h("form", { method: "dialog" }, [
            h("button", { class: "lesson-action lesson-action--close", "aria-label": "Close chat" }, "×"),
          ]),
        ]),
        h("div", { class: "lesson-dialog__body" }, [
          h("ol", { ref: list, "aria-live": "polite", class: "lesson-chat__messages" },
            messages.map(item => h("li", (item.role === "teacher" ? "Teacher: " : "Student: ") + item.text))),
          h("form", { onSubmit: send, class: "lesson-chat__form" }, [
            h("input", {
              "aria-label": "Message", placeholder: "Write a message", maxlength: 1000, required: true, value: text.value,
              onInput: event => { text.value = event.target.value; },
            }),
            h("button", { class: "lesson-action lesson-action--primary", type: "submit", disabled: sending.value }, "Send"),
          ]),
          h("p", { class: "lesson-dialog__status", role: "status" }, status.value),
        ]),
      ]),
    ],
  }).mount(mount);
}

export function mountBoardControls(board, openMount, closeMount) {
  const expanded = ref(false);
  const expandButton = ref(null);
  function collapse() {
    board.close();
    board.show();
    expanded.value = false;
    nextTick(() => expandButton.value?.focus());
  }
  function expand() {
    board.close();
    expanded.value = true;
    board.showModal();
    nextTick(() => closeMount.querySelector("button")?.focus());
  }
  board.addEventListener("cancel", event => { event.preventDefault(); collapse(); });
  createApp({
    render: () => h("button", { ref: expandButton, type: "button", onClick: expand }, "Expand board"),
  }).mount(openMount);
  createApp({
    render: () => expanded.value ? h("button", { type: "button", onClick: collapse }, "Back to controls") : null,
  }).mount(closeMount);
}
