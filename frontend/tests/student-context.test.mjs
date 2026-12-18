import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultState,
  recommend,
  validateState,
  analyze,
  JOBS,
} from "../src/domain/engine.js";
import { studentContext } from "../src/domain/student-context.js";
import { graduationStats } from "../src/domain/academic/academic.js";
import {
  applyRoadmapCombination,
  rankPublicRoadmaps,
  roadmapExamples,
} from "../src/domain/recommendation/public-roadmaps.js";
import {
  prepareSchoolImport,
  applySchoolImport,
} from "../src/domain/academic/school-import.js";
const enrollment = {
  primary: "web",
  secondary: "mobile",
  source: "manual",
  confirmedAt: "2026-12-02T00:00:00.000Z",
};
const state = () => ({
  ...defaultState(),
  semester: 4,
  enrollment,
  job: "data",
  track: "data",
  secondaryTrack: "ai",
});
test("first year remains exploration and legacy upper years stay unconfirmed", () => {
  const first = { ...defaultState(), semester: 2, records: [], enrollment };
  assert.equal(studentContext(first).stage, "exploration");
  assert.equal(studentContext(first).enrolled, false);
  assert.equal(studentContext(defaultState()).stage, "unconfirmed");
  assert.equal(validateState(state()), true);
});
test("changing career goals never changes the enrolled pair used by default", () => {
  for (const job of Object.keys(JOBS)) {
    const s = { ...state(), job };
    const plan = recommend(s);
    assert.equal(plan.primary, "web");
    assert.equal(plan.secondary, "mobile");
    assert.equal(s.enrollment, enrollment);
  }
});
test("comparison changes the draft while graduation stays on real enrolled tracks", () => {
  const s = { ...state(), trackScenario: "compare" };
  const plan = recommend(s);
  assert.equal(plan.primary, "data");
  assert.equal(plan.secondary, "ai");
  assert.deepEqual(
    graduationStats(s, plan).major.map((m) => m.unit),
    ["web", "mobile"],
  );
  const normal = recommend({ ...s, trackScenario: "enrolled" });
  assert.equal(normal.primary, "web");
});
test("public recommendations accept only the full enrolled pair and preserve its order", () => {
  const s = state(),
    examples = roadmapExamples(s),
    item = examples.find((i) => i.job === "data");
  const next = applyRoadmapCombination(s, item);
  assert.equal(next.enrollment, enrollment);
  assert.equal(next.trackScenario, "enrolled");
  assert.equal(next.records, s.records);
  const wrong = { ...item, secondary: "ai" };
  assert.throws(() => applyRoadmapCombination(s, wrong), /두 트랙/);
  const ranked = rankPublicRoadmaps([wrong, ...examples], s, {
    roadmap: recommend(s),
    analysis: analyze(s),
  });
  assert.ok(ranked.length > 0);
  assert.ok(
    ranked.every(
      (i) =>
        new Set([i.primary, i.secondary]).size === 2 &&
        [i.primary, i.secondary].every((id) => ["web", "mobile"].includes(id)),
    ),
  );
});

test("malformed or claimed school enrollment is not trusted", () => {
  for (const patch of [
    { primary: "bad" },
    { secondary: "web" },
    { source: "school-login" },
    { confirmedAt: "bad" },
  ])
    assert.equal(
      validateState({ ...state(), enrollment: { ...enrollment, ...patch } }),
      false,
    );
  assert.equal(
    validateState({ ...state(), trackScenario: "automatic-switch" }),
    false,
  );
});
test("school ordinal allocation follows enrolled tracks even during comparisons", () => {
  const s = { ...state(), trackScenario: "compare" },
    packet = {
      schema: "har.school.capture",
      version: 1,
      source: "https://info.hansung.ac.kr/",
      capturedAt: "2026-12-02T00:00:00Z",
      courses: [
        {
          code: "V020002",
          name: "자료구조",
          credits: 3,
          grade: "A+",
          term: "20261",
          category: "전선",
          trackOrder: 1,
        },
      ],
      points: [],
      issues: [],
    };
  const d = prepareSchoolImport(packet, s);
  assert.equal(d.courses[0].unit, "web");
  d.courses[0].unit = null;
  d.courses[0].requiresTrackReview = true;
  assert.throws(() => applySchoolImport({ ...s, records: [] }, d), /인정 트랙/);
});
