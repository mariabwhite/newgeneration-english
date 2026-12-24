import {strict as assert} from "node:assert";
import {test} from "node:test";
import {createLessonRequest} from "../cabinet/lesson-request.mjs";

test("reject unknown resources and query parameters before invoking the backend", async () => {
  let calls = 0;
  const request = createLessonRequest(() => { calls++; });
  for (const route of ["../students", "reviews?id=2&id=3", "calendar?role=teacher", "events?pin=1"]) {
    await assert.rejects(request(route), TypeError);
  }
  await assert.rejects(request("lessons", {method:"POST", body:"{}"}), TypeError);
  assert.equal(calls, 0);
});

test("pass version conflicts through without retry or fallback", async () => {
  const calls = [];
  const request = createLessonRequest((payload, options) => {
    calls.push({payload, options});
    return new Response(null, {status:409});
  });
  const data = {action:"completed", id:8, rev:2};
  const response = await request("calendar", {method:"POST", body:JSON.stringify(data)});
  assert.equal(response.status, 409);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].payload, {resource:"calendar", method:"POST", query:{}, data});
  assert.equal(calls[0].options.cache, "no-store");
});
