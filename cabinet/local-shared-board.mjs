import { toolLauncher } from "./local-lesson-tools.mjs";
import { createApp, h, onUnmounted, ref } from "./assets/vendor/vue-3.5.47.mjs";

const stylesheet = new URL("./lesson-dialogs.css?v=1", import.meta.url);
if (!document.getElementById("lesson-dialog-styles")) {
  const link = document.createElement("link");
  link.id = "lesson-dialog-styles";
  link.rel = "stylesheet";
  link.href = stylesheet.href;
  document.head.appendChild(link);
}

export const LessonBoard = {
  props: { room: { type: String, required: true }, floating: Boolean, role: String, channel: Object },
  setup(props) {
    const dialog = ref(null);
    const canvas = ref(null);
    const error = ref("");
    const strokes = [];
    const controller = new AbortController();
    const topic = "lesson-board:" + props.room;
    let cursor = 0;
    let timer;
    let draft = null;
    let polling = false;

    function paint() {
      const field = canvas.value;
      if (!field) return;
      const ctx = field.getContext("2d");
      ctx.clearRect(0, 0, field.width, field.height);
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#183d2f";
      for (const stroke of draft ? [...strokes, draft.points] : strokes) {
        ctx.beginPath();
        ctx.moveTo(stroke[0][0] * field.width, stroke[0][1] * field.height);
        for (const [x, y] of stroke) ctx.lineTo(x * field.width, y * field.height);
        ctx.stroke();
      }
    }

    function point(event) {
      const bounds = canvas.value.getBoundingClientRect();
      return [
        Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)),
        Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height)),
      ].map(value => Number(value.toFixed(4)));
    }

    async function publish(event, points) {
      try {
        const response = await window.ngeLessonRequest("events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic, event, points }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Board change was not saved");
        error.value = "";
        return true;
      } catch {
        error.value = "Could not update the board.";
        return false;
      }
    }

    function begin(event) {
      if (event.button !== 0 || draft) return;
      canvas.value.setPointerCapture(event.pointerId);
      draft = { id: event.pointerId, points: [point(event)] };
    }

    function move(event) {
      if (draft?.id !== event.pointerId || draft.points.length >= 500) return;
      draft.points.push(point(event));
      paint();
    }

    async function finish(event) {
      if (draft?.id !== event.pointerId) return;
      const points = draft.points;
      if (points.length === 1) points.push(point(event));
      draft = null;
      await publish("stroke", points);
      paint();
    }

    async function poll() {
      if (polling) return;
      polling = true;
      try {
        const response = await window.ngeLessonRequest("events?topic=" + encodeURIComponent(topic) + "&after=" + cursor, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const { events } = await response.json();
        for (const [id, event] of events) {
          if (id <= cursor) continue;
          cursor = id;
          if (event.event === "clear") strokes.length = 0;
          if (event.event === "undo") strokes.pop();
          if (event.event === "stroke" && Array.isArray(event.points) &&
              event.points.length >= 2 && event.points.length <= 500 &&
              event.points.every(pair => Array.isArray(pair) && pair.length === 2 &&
                pair.every(n => Number.isFinite(n) && n >= 0 && n <= 1))) {
            strokes.push(event.points);
          }
        }
        if (events.length) paint();
      } catch {
        // Retry while the board is open.
      } finally {
        polling = false;
        if (!controller.signal.aborted && dialog.value?.open) timer = setTimeout(poll, 250);
      }
    }

    function open() {
      if (dialog.value.open) return;
      dialog.value.showModal();
      clearTimeout(timer);
      poll();
    }

    const launch = toolLauncher(props.channel, props.role, props.room, "board", open, error);
    onUnmounted(() => { controller.abort(); clearTimeout(timer); });
    return () => [
      h("button", {
        class: ["lesson-action", props.floating && "lesson-action--primary lesson-action--board-launch"],
        type: "button", onClick: launch,
      }, "Open board"),
      h("dialog", {
        ref: dialog, "data-tool": "board", class: "lesson-dialog lesson-dialog--board", "aria-label": "Lesson board",
      }, [
        h("header", { class: "lesson-dialog__header" }, [
          h("h2", "Shared board"),
          h("form", { method: "dialog", class: "lesson-dialog__actions" }, [
            h("button", { class: "lesson-action", type: "button", onClick: () => publish("undo") }, "Undo stroke"),
            h("button", { class: "lesson-action", type: "button", onClick: () => publish("clear") }, "Clear for everyone"),
            h("button", { class: "lesson-action lesson-action--close", "aria-label": "Close board" }, "×"),
          ]),
        ]),
        h("div", { class: "lesson-dialog__body" }, [
          h("canvas", {
            ref: canvas, width: 1200, height: 700, "aria-label": "Drawing area",
            class: "lesson-dialog__canvas", onPointerdown: begin, onPointermove: move, onPointerup: finish,
            onPointercancel: finish, onLostpointercapture: finish,
          }),
          h("p", { class: "lesson-dialog__status", role: "status" }, error.value),
        ]),
      ]),
    ];
  },
};

export function mountLessonBoard(room, mount, channel, role) {
  createApp({ render: () => h(LessonBoard, { room, floating: true, channel, role }) }).mount(mount);
}
