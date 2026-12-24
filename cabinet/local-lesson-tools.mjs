// Use the lesson's existing subscription, including for commands from the teacher cabinet.
export function toolLauncher(channel, role, room, tool, show, error) {
  const event = "lesson-open-" + tool;
  if (role === "student" && room) {
    channel.on("broadcast", { event }, ({ payload }) => {
      if (payload?.role !== "teacher") return;
      const current = document.querySelector("#local-lesson-room-tools dialog[open]");
      if (current && current.dataset.tool !== tool) current.close();
      show();
    });
  }
  return async () => {
    show();
    if (role !== "teacher" || !room) return;
    try {
      const response = await window.ngeLessonRequest("events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: "lab-sync:" + room, type: "broadcast", event, payload: { role },
        }),
      });
      if (!response.ok) throw new Error("Tool sync failed");
    } catch {
      error.value = "Could not open this window for the student. Close it and try again.";
    }
  };
}
