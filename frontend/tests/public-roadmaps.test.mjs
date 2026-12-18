import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultState,
  analyze,
  recommend,
  JOBS,
  TRACKS,
} from "../src/domain/engine.js";
import {
  roadmapExamples,
  rankPublicRoadmaps,
  applyRoadmapCombination,
  publicRoadmapPayload,
} from "../src/domain/recommendation/public-roadmaps.js";
test("HAR examples cover jobs and carry honest source labels", () => {
  const items = roadmapExamples();
  assert.equal(items.length, Object.keys(JOBS).length);
  for (const item of items) {
    assert.equal(item.source, "har");
    assert.equal(item.created, null);
    assert.ok(TRACKS[item.primary]);
    assert.ok(TRACKS[item.secondary]);
    assert.equal(item.terms.length, 8);
    assert.notEqual(item.primary, item.secondary);
  }
});
test("applying a public combination preserves private records and saved baselines", () => {
  const state = {
    ...defaultState(),
    semester: 2,
    records: [],
    planning: { goal: "private", tasks: [] },
  };
  const item = roadmapExamples().find((i) => i.job === "frontend");
  const next = applyRoadmapCombination(state, item);
  assert.equal(next.job, "frontend");
  assert.equal(next.track, item.primary);
  assert.equal(next.records, state.records);
  assert.equal(next.activities, state.activities);
  assert.equal(next.savedPlans, state.savedPlans);
  assert.equal(next.planning, state.planning);
});
test("publication whitelists structure and never copies student data or activity notes", () => {
  const state = defaultState(),
    plan = {
      ...recommend(state),
      job: state.job,
      creditLimit: state.creditLimit,
      name: "private student",
      records: state.records,
      plannedActivities: [
        {
          id: "private-id",
          semester: 4,
          type: "교외",
          name: "project",
          note: "private note",
          evidenceUrl: "https://example.com/private",
        },
      ],
    };
  plan.terms[0].courses.push("school-private-id");
  const payload = publicRoadmapPayload(
    plan,
    { title: " Public plan ", summary: "intro" },
    "id",
    "token",
  );
  assert.deepEqual(
    Object.keys(payload).sort(),
    [
      "id",
      "manageToken",
      "title",
      "summary",
      "job",
      "primary",
      "secondary",
      "creditLimit",
      "terms",
      "activities",
    ].sort(),
  );
  assert.equal(payload.title, "Public plan");
  assert.deepEqual(payload.activities, []);
  const activity = publicRoadmapPayload(
    plan,
    { title: "title", summary: "", includeActivities: true },
    "id",
    "token",
  ).activities[0];
  assert.deepEqual(activity, { semester: 4, type: "교외", name: "project" });
  assert.ok(!JSON.stringify(payload).includes("private"));
});
test("recommendation ranking explains exact job matches without invented popularity", () => {
  const state = {
      ...defaultState(),
      semester: 2,
      records: [],
      job: "frontend",
    },
    advice = {
      analysis: analyze({ ...defaultState(), job: "frontend" }),
      roadmap: recommend({ ...defaultState(), job: "frontend" }),
    };
  const ranked = rankPublicRoadmaps(roadmapExamples(), state, advice);
  assert.equal(ranked[0].job, "frontend");
  assert.ok(ranked[0].reasons.includes("희망 직무 일치"));
  assert.ok(!("likes" in ranked[0]));
});
