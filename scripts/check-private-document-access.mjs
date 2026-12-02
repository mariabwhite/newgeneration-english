import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";

// Local fixture. Production must obtain the family identity from a verified session.
const sessions = new Map([[randomUUID(), "family-a"], [randomUUID(), "family-b"]]);
const documents = new Map([
  ["/documents/report-a/index.html", {
    owner: "family-a",
    type: "text/html; charset=utf-8",
    body: '<a href="notes.txt">Notes</a>',
  }],
  ["/documents/report-a/notes.txt", {
    owner: "family-a",
    type: "text/plain; charset=utf-8",
    body: "Synthetic attachment A",
  }],
  ["/documents/report-b/index.html", {
    owner: "family-b",
    type: "text/html; charset=utf-8",
    body: "<p>Synthetic report B</p>",
  }],
]);

const server = createServer((request, response) => {
  const session = /(?:^|;\s*)family_session=([^;]+)/.exec(request.headers.cookie ?? "");
  const family = sessions.get(session?.[1]);
  const document = documents.get(new URL(request.url, "http://localhost").pathname);
  response.setHeader("Cache-Control", "private, no-store");
  if (!family || document?.owner !== family) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "Content-Type": document.type }).end(document.body);
});

server.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const [sessionA, sessionB] = sessions.keys();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const reportA = new URL("/documents/report-a/index.html", origin);
  const reportB = new URL("/documents/report-b/index.html", origin);
  const attachment = new URL("notes.txt", reportA);
  const get = (url, token) => fetch(url, {
    headers: token ? { Cookie: `family_session=${token}` } : {},
  });
  for (const [url, token, status] of [
    [reportA, sessionA, 200],
    [attachment, sessionA, 200],
    [reportB, sessionB, 200],
    [reportA, sessionB, 404],
    [attachment, sessionB, 404],
    [reportB, sessionA, 404],
    [reportA, undefined, 404],
    [attachment, undefined, 404],
    [reportB, "invalid", 404],
  ]) {
    const response = await get(url, token);
    assert.equal(response.status, status, url.pathname);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(await response.text(), status === 200 ? documents.get(url.pathname).body : "");
  }
  console.log("Passed 9 local document and attachment access checks.");
} finally {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
