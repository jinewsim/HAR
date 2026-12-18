import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyze, recommend, validateState } from "../src/domain/engine.js";

const load = (path) =>
  JSON.parse(readFileSync(new URL("../../" + path, import.meta.url), "utf8"));

test("shared student produces the documented browser analysis and plan", (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-01T03:00:00Z"),
  });
  const { state } = load("data/academic/student-profile.json");
  assert.ok(validateState(state));
  const analysis = analyze(state);
  analysis.completed = [...analysis.completed];
  analysis.tracks = analysis.tracks.map(({ id, fit, priority }) => ({
    id,
    fit,
    priority,
  }));
  assert.deepEqual(analysis, load("docs/contracts/analysis-result.json"));
  assert.deepEqual(
    recommend(state),
    load("docs/contracts/roadmap-result.json"),
  );
});
