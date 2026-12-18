import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultState,
  validateState,
  COURSES,
  TRACKS,
  analyze,
  recommend,
  projected,
} from "../src/domain/engine.js";
import {
  planning,
  validPlanning,
  validActivityDetails,
  activePlan,
  reportPlanning,
  semesterProgress,
  portfolioHtml,
  activityWeights,
} from "../src/domain/academic/academic-plan.js";
import { pointStats, graduationStats } from "../src/domain/academic/academic.js";
const task = (extra = {}) => ({
  id: "task1",
  name: "합성 활동 계획",
  type: "교외",
  semester: 4,
  dueDate: "2026-11-01",
  note: "준비 내용",
  ...extra,
});
const state = () => ({
  ...defaultState(),
  planning: {
    goal: "진로 목표",
    reflection: "성찰",
    semesterGoals: { 4: "학기 목표" },
    tasks: [task()],
  },
});
test("legacy states remain readable and every semester goal can be stored", () => {
  assert.ok(validateState(defaultState()));
  const s = state();
  s.planning.semesterGoals = Object.fromEntries(
    Array.from({ length: 8 }, (_, i) => [i + 1, `${i + 1}학기 목표`]),
  );
  assert.ok(validateState(s));
  assert.equal(Object.keys(planning(s).semesterGoals).length, 8);
});
test("bad plans and unsafe evidence are rejected without crashing imports", () => {
  for (const tasks of [
    [null],
    [task(), task()],
    [task({ semester: 9 })],
    [task({ dueDate: "2026-02-31" })],
  ])
    assert.equal(validPlanning({ ...state(), planning: { tasks } }), false);
  assert.equal(
    validActivityDetails({ evidenceUrl: "javascript:alert(1)" }, 4),
    false,
  );
  assert.equal(
    validActivityDetails(
      { evidenceUrl: "https://user:secret@example.com/" },
      4,
    ),
    false,
  );
  assert.equal(
    validActivityDetails(
      { type: "교외", semester: 4, evidenceUrl: "https://example.com/result" },
      4,
    ),
    true,
  );
});
test("plan confirmation is not completion and failed grades do not count", () => {
  const s = state(),
    a = s.records[0].course,
    b = s.records[1].course,
    plan = { terms: [{ semester: 4, courses: [a, b, a] }] };
  s.checked = [a, b];
  s.records = [
    { ...s.records[0], grade: "F" },
    { ...s.records[1], grade: "P" },
  ];
  const m = semesterProgress(s, plan, 4, "2026-12-01");
  assert.equal(m.courseIds.length, 2);
  assert.deepEqual(m.doneCourses, [b]);
  assert.equal(m.doneTasks.length, 0);
  assert.equal(m.overdue.length, 1);
});
test("linked real activities complete tasks and deleting the activity reverses completion", () => {
  const s = state(),
    plan = {
      terms: [{ semester: 4, courses: [] }],
      plannedActivities: [task()],
    };
  s.activities = [{ id: "actual", planTaskId: "task1" }];
  assert.equal(semesterProgress(s, plan, 4, "2026-12-01").doneTasks.length, 1);
  s.activities = [];
  assert.equal(semesterProgress(s, plan, 4, "2026-12-01").doneTasks.length, 0);
});
test("saved baseline goals and activities do not shift with draft edits", () => {
  const s = state(),
    plan = {
      id: "saved",
      terms: [{ semester: 4, courses: [] }],
      careerGoal: "저장한 목표",
      semesterGoals: { 4: "저장한 학기 목표" },
      plannedActivities: [task()],
    };
  s.savedPlans = [plan];
  s.planning.tasks = [];
  s.planning.goal = "변경한 초안";
  s.planning.semesterGoals = { 4: "변경한 초안" };
  assert.equal(activePlan(s).id, "saved");
  assert.equal(reportPlanning(s, plan).goal, "저장한 목표");
  assert.equal(semesterProgress(s, plan, 4).tasks.length, 1);
});
test("portfolio exports eight semesters, real records and escaped personal text", () => {
  const s = state();
  s.name = "<script>alert(1)</script>";
  s.planning.goal = "<img src=x onerror=alert(1)>";
  const roadmap = recommend(s),
    analysis = analyze(s),
    advice = {
      roadmap,
      analysis,
      points: pointStats(s),
      graduation: graduationStats(s, roadmap),
      projection: projected(s, roadmap),
    };
  const html = portfolioHtml(s, advice, COURSES, TRACKS);
  assert.ok(html.includes("4학년 2학기"));
  assert.ok(html.includes("교과 이수 내역"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<img src=x"));
});
test("activity contributions keep five bounded dimensions and do not invent unknown fields", () => {
  assert.deepEqual(
    activityWeights("web", 4, { web: { skills: [0, 2] } }),
    [6, 0, 6, 0, 0],
  );
  assert.deepEqual(activityWeights("unknown", 1000, {}), [0, 0, 0, 0, 0]);
  assert.ok(
    activityWeights("web", 1000, { web: { skills: [0, 2] } }).every(
      (n) => n >= 0 && n <= 40,
    ),
  );
});
