/**
 * Adapter for a server-verified lesson session. Nothing is enabled on page load.
 * The caller supplies an authenticated Edge Function invoker returning Response.
 * Never forward login PINs, teacher passwords or student lists in the URL.
 */
export function createLessonRequest(invoke) {
  if (typeof invoke !== "function") throw new TypeError("A lesson invoker is required");
  const routes = new Map([
    ["calendar", []], ["lessons", []], ["events", ["topic", "after", "history"]],
    ["reviews", ["id"]], ["homework-status", []], ["lesson-progress", ["lesson"]]
  ]);
  return async function request(route, init = {}) {
    const [resource, ...parts] = route.split("?");
    const keys = routes.get(resource);
    const method = init.method ?? "GET";
    if (!keys || !["GET", "POST"].includes(method) || (resource === "lessons" && method !== "GET")) {
      throw new TypeError("Unsupported lesson request");
    }
    const params = new URLSearchParams(parts.join("?"));
    for (const key of params.keys()) {
      if (!keys.includes(key) || params.getAll(key).length !== 1) throw new TypeError("Invalid query");
    }
    const data = method === "POST" ? JSON.parse(init.body) : null;
    if (method === "POST" && (!data || typeof data !== "object" || Array.isArray(data))) {
      throw new TypeError("Invalid request body");
    }
    // No fallback or automatic write retries on conflicts or transport failures.
    return invoke({resource, method, query: Object.fromEntries(params), data},
      {signal: init.signal, keepalive: init.keepalive ?? false, cache: "no-store"});
  };
}
