import test from "node:test";
import assert from "node:assert/strict";
import { defaultState, analyze, TRACKS, SKILLS } from "../src/domain/engine.js";
import {
  careerRecommendations,
  careerTrackBasis,
  chooseCareer,
} from "../src/domain/analysis/career-recommendations.js";
import {
  roadmapExamples,
  applyRoadmapCombination,
} from "../src/domain/recommendation/public-roadmaps.js";
const enrollment = {
  primary: "vr",
  secondary: "web",
  source: "manual",
  confirmedAt: "2026-12-02T00:00:00.000Z",
};
const learner = () => ({
  ...defaultState(),
  enrollment,
  job: "game",
  track: "data",
  secondaryTrack: "ai",
});
test("careers follow enrolled tracks and exclude unrelated disciplines", () => {
  const s = learner(),
    jobs = careerRecommendations(s, analyze(s));
  const ids = jobs.map((j) => j.id);
  assert.ok(ids.includes("game"));
  assert.ok(ids.includes("frontend"));
  assert.ok(ids.includes("product"));
  assert.ok(!ids.includes("language"));
  assert.ok(!ids.includes("finance"));
  assert.deepEqual(careerTrackBasis(s).tracks, ["vr", "web"]);
  assert.ok(
    jobs
      .filter((j) => j.level === "direct")
      .every((j) => j.linked.some((t) => ["vr", "web"].includes(t))),
  );
  assert.ok(
    jobs.every(
      (j) =>
        j.reason.length > 0 && j.needs.every((n) => SKILLS.includes(n.name)),
    ),
  );
});
test("recommendations are independent of the already-selected career", () => {
  const a = learner(),
    b = { ...a, job: "language" };
  assert.deepEqual(
    careerRecommendations(a, analyze(a)).map((j) => j.id),
    careerRecommendations(b, analyze(b)).map((j) => j.id),
  );
});
test("choosing a recommended career changes only the target job", () => {
  const s = learner(),
    next = chooseCareer(s, "frontend");
  assert.equal(next.job, "frontend");
  assert.equal(next.enrollment, s.enrollment);
  assert.equal(next.track, s.track);
  assert.equal(next.secondaryTrack, s.secondaryTrack);
  assert.equal(next.records, s.records);
  assert.equal(next.savedPlans, s.savedPlans);
  assert.notDeepEqual(analyze(next).target, analyze(s).target);
  assert.throws(() => chooseCareer(s, "language"), /추천 직무/);
});
test("first-year exploration uses declared interests or home faculty, never the old job", () => {
  const s = {
    ...defaultState(),
    semester: 2,
    records: [],
    track: "finance",
    secondaryTrack: "accounting",
    job: "game",
  };
  const jobs = careerRecommendations(s);
  assert.ok(jobs.some((j) => j.id === "finance"));
  assert.ok(!jobs.some((j) => j.id === "game"));
  const home = {
    ...s,
    track: "auto",
    secondaryTrack: "auto",
    homeUnit: "컴퓨터공학부",
  };
  assert.ok(careerTrackBasis(home).tracks.includes("web"));
  assert.ok(careerRecommendations(home).some((j) => j.id === "frontend"));
});
test("upper years without enrollment do not receive guessed career recommendations", () => {
  const s = defaultState();
  assert.deepEqual(careerRecommendations(s), []);
  assert.throws(() => chooseCareer(s, "frontend"), /추천 직무/);
});
test("current tracks have either a traceable career connection or an explicit empty result", () => {
  for (const [id, t] of Object.entries(TRACKS).filter(
    ([, t]) => !t.legacy && t.kind === "트랙",
  )) {
    const jobs = careerRecommendations({
      ...defaultState(),
      semester: 2,
      records: [],
      track: id,
      secondaryTrack: "auto",
    });
    assert.ok(jobs.length > 0, id);
    assert.ok(
      jobs.every(
        (j) =>
          j.linked.includes(id) &&
          ["direct", "faculty", "field"].includes(j.level),
      ),
    );
  }
  const s = learner(),
    allowed = new Set(careerRecommendations(s).map((j) => j.id));
  assert.ok(roadmapExamples(s).every((item) => allowed.has(item.job)));
  const item = { ...roadmapExamples(s)[0], job: "language" };
  assert.throws(() => applyRoadmapCombination(s, item), /추천 직무/);
});
