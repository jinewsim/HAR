import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  defaultState,
  registerSchoolCourses,
  analyze,
  recommend,
} from "../frontend/src/domain/engine.js";
const base = process.env.HAR_TEST_API || "http://127.0.0.1:8080";
const request = JSON.parse(
  await readFile(
    new URL("../docs/api/examples/advice-request.json", import.meta.url),
    "utf8",
  ),
);
const normalized = (x) =>
  JSON.parse(
    JSON.stringify(x, (_key, value) =>
      value instanceof Set ? [...value] : value,
    ),
  );
let assertions = 0;
async function check(
  path,
  { body = request, status = 200, method = "GET", headers = {} } = {},
) {
  const response = await fetch(base + path, {
    method,
    headers:
      method === "POST"
        ? { "Content-Type": "application/json", ...headers }
        : headers,
    body:
      method === "POST"
        ? typeof body === "string"
          ? body
          : JSON.stringify(body)
        : undefined,
  });
  assert.equal(response.status, status, path);
  assertions++;
  return response.json();
}
assert.equal((await check("/api/v1/catalog")).data.counts.units, 82);
assertions++;
const result = (await check("/api/v1/advice", { method: "POST" })).data;
registerSchoolCourses([]);
assert.deepEqual(result.analysis, normalized(analyze(request.state)));
assert.deepEqual(result.roadmap, normalized(recommend(request.state)));
assertions += 2;
await check("/api/v1/tracks?pageSize=101", { status: 400 });
await check("/api/v1/tracks/missing", { status: 404 });
await check("/api/v1/analysis", { method: "POST", body: "{", status: 400 });
await check("/api/v1/analysis", {
  method: "POST",
  body: { state: {} },
  status: 422,
});
await check("/api/v1/analysis", {
  method: "POST",
  headers: { Origin: "https://example.com" },
  status: 403,
});
const first = {
  ...request.state,
  schoolCourses: [
    {
      id: "school-abc123",
      name: "합성 교양 A",
      code: "SYNTH-A",
      credits: 2,
      source: "https://info.hansung.ac.kr/",
    },
  ],
  records: [
    {
      id: "synthetic-a",
      course: "school-abc123",
      grade: "P",
      hours: 0,
      semester: 1,
      category: "교필",
    },
  ],
};
const second = { ...request.state };
const [one, two] = await Promise.all([
  check("/api/v1/analysis", { method: "POST", body: { state: first } }),
  check("/api/v1/analysis", { method: "POST", body: { state: second } }),
]);
assert.equal(one.data.credits, 2);
assert.equal(two.data.credits, 0);
assertions += 2;
const proxy = await fetch("http://127.0.0.1:5173/api/v1/health");
assert.equal(proxy.status, 200);
assert.equal((await proxy.json()).data.service, "har-backend");
assertions += 2;
console.log(
  JSON.stringify({
    target: base,
    proxy: "http://127.0.0.1:5173",
    assertions,
    result: "passed",
    data: "synthetic only",
  }),
);
