import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultState,
  recommend,
  validateState,
  analyze,
  JOBS,
} from "../src/domain/engine.js";
import { registerSchoolCourses } from "../src/domain/core.js";
import { TRACKS } from "../src/data/catalog.js";
import { allowsSingleMajor, roadmapWithinEnrollment, studentContext } from "../src/domain/student-context.js";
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
test("single majors count once and plan toward 78 credits", () => {
  assert.equal(Object.keys(TRACKS).filter(allowsSingleMajor).length, 26);
  for (const id of ["ai", "orientalart"]) {
    const pair = { primary: id, secondary: id };
    const s = {
      ...state(),
      semester: 8,
      records: [{
        id: "passed", unit: id, course: id === "ai" ? "hsu-Y030002" : "hsu-CTH0013",
        semester: 1, hours: 42, grade: "A",
      }],
      enrollment: { ...enrollment, ...pair },
    };
    assert.equal(validateState(s), true);
    const plan = recommend(s);
    assert.equal(plan.primary, id);
    assert.equal(plan.secondary, id);
    const { major } = graduationStats(s, plan);
    assert.equal(major.length, 1);
    assert.equal(major[0].goal, 78);
    assert.equal(major[0].total, 3);
    if (id === "ai") assert.equal(major[0].elective, 3);
    assert.deepEqual(plan.shortfalls, [{ unit: id, credits: 78 - major[0].total - plan.totalCredits }]);
    const courses = plan.terms.flatMap((term) => term.courses);
    assert.equal(new Set(courses).size, courses.length);
    assert.equal(roadmapWithinEnrollment(pair, s), true);
    assert.equal(roadmapWithinEnrollment(enrollment, s), false);
    assert.equal(roadmapWithinEnrollment(pair, state()), false);
    const comparison = { ...s, trackScenario: "compare", track: id };
    assert.equal(recommend({ ...comparison, secondaryTrack: id }).secondary, id);
    assert.notEqual(recommend({ ...comparison, secondaryTrack: "auto" }).secondary, id);
  }
  for (const id of ["web", Object.keys(TRACKS).find((k) => TRACKS[k].legacy)])
    assert.equal(validateState({
      ...state(), enrollment: { ...enrollment, primary: id, secondary: id },
    }), false);
});
test("imported courses cannot earn major credits", () => {
  const s = {
    ...state(), semester: 8, records: [],
    enrollment: { ...enrollment, primary: "ai", secondary: "ai" },
  };
  const baseline = recommend(s);
  s.schoolCourses = [{
    id: "school-a1", code: "", name: "학교 이력 과목", credits: 3,
    source: "https://info.hansung.ac.kr/",
  }];
  s.records.push({
    id: "passed", course: "school-a1", unit: "ai", category: "전선",
    grade: "A", semester: 1, hours: 42,
  });
  assert.equal(validateState(s), true);
  registerSchoolCourses(s.schoolCourses);
  try {
    const plan = recommend(s);
    assert.equal(graduationStats(s, plan).major[0].total, 0);
    assert.deepEqual(plan.shortfalls, baseline.shortfalls);
  } finally {
    registerSchoolCourses([]);
  }
});
test("a single major receives one public roadmap overlap bonus", () => {
  const s = { ...state(), semester: 1, records: [], job: "ai" };
  const item = { primary: "ai", secondary: "ai", job: "ai", terms: [] };
  const [ranked] = rankPublicRoadmaps([item], s, {
    roadmap: item, analysis: analyze(s),
  });
  assert.equal(ranked.score, 12 + 50 + 15);
  assert.deepEqual(ranked.reasons.filter((r) => r.endsWith(" 연결")), [
    TRACKS.ai.name + " 연결",
  ]);
});
test("saved plan pairs and optional role formats are validated", () => {
  const plan = {
    id: "p", label: "AI", job: "ai", track: "ai", primary: "ai", secondary: "ai",
    creditLimit: 18, created: enrollment.confirmedAt, terms: [], totalCredits: 0,
    readiness: 0, forecast: 0, roleId: "ml",
  };
  const s = { ...state(), roleId: "ais", savedPlans: [plan] };
  for (const id of ["web", Object.keys(TRACKS).find((k) => TRACKS[k].legacy)]) {
    const duplicate = { ...plan, primary: id, secondary: id };
    assert.equal(validateState({ ...s, savedPlans: [duplicate] }), false);
  }
  assert.equal(validateState(s), true);
  for (const roleId of [null, "", "Bad Id", 123, "a".repeat(65)]) {
    assert.equal(validateState({ ...s, roleId }), false);
    assert.equal(validateState({ ...s, savedPlans: [{ ...plan, roleId }] }), false);
  }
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
