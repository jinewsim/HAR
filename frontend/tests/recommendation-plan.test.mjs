import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  JOBS,
  TRACKS,
  COURSES,
  defaultState,
  recommend,
} from "../src/domain/engine.js";
import {
  JOB_FOCUS_WEIGHT,
  jobFocus,
  jobKeywords,
} from "../src/domain/recommendation/job-focus.js";
import { OFFICIAL } from "../src/data/official-data.js";
import { restrictedCourse } from "../src/domain/recommendation/restrictions.js";
import {
  checkRoadmap,
  compareRoadmaps,
  redesignForJob,
} from "../src/domain/recommendation/redesign.js";

const load = (path) =>
  JSON.parse(readFileSync(new URL("../../" + path, import.meta.url), "utf8"));
const demo = (name) => load(`data/academic/demo/${name}.json`).state;
const courses = (plan) => new Set(plan.terms.flatMap((t) => t.courses));
const fixedDate = (t) =>
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2026-12-01T03:00:00Z"),
  });

test("job keywords come from the job name and its tracks in order", () => {
  const ai = jobKeywords(JOBS.ai);
  assert.ok(ai.some((k) => k.word === "ai" && k.rank === 0));
  assert.ok(ai.some((k) => k.word === "인공지능" && k.rank === 0));
  assert.ok(ai.some((k) => k.word === "빅데이터" && k.rank === 1));
  assert.ok(!ai.some((k) => k.word === "엔지니어"));
  const course = (name) => ({ name });
  assert.equal(jobFocus(course("인공지능 개론"), ai), JOB_FOCUS_WEIGHT[0]);
  assert.equal(jobFocus(course("빅데이터기초"), ai), JOB_FOCUS_WEIGHT[1]);
  assert.equal(jobFocus(course("디지털 논리 및 회로"), ai), 0);
  for (const job of Object.values(JOBS)) assert.ok(jobKeywords(job).length > 0);
});

test("changing only the target job changes courses within the enrolled tracks", (t) => {
  fixedDate(t);
  for (const [name, from, to] of [
    ["it", "data", "ai"],
    ["business", "management", "finance"],
    ["design", "visual", "culture"],
  ]) {
    const state = { ...demo(name), job: from };
    const result = redesignForJob(state, to);
    assert.equal(result.base.primary, result.next.primary, name);
    assert.equal(result.base.secondary, result.next.secondary, name);
    assert.equal(result.base.primary, state.enrollment.primary, name);
    const before = courses(result.base),
      after = courses(result.next);
    assert.ok(
      [...after].some((id) => !before.has(id)),
      `${name}: ${from} → ${to} 추천 과목이 같아요`,
    );
    assert.equal(
      result.summary.added,
      [...after].filter((id) => !before.has(id)).length,
    );
    assert.equal(
      result.summary.removed,
      [...before].filter((id) => !after.has(id)).length,
    );
    assert.ok(result.checks.base.ok, JSON.stringify(result.checks.base.issues));
    assert.ok(result.checks.next.ok, JSON.stringify(result.checks.next.issues));
    assert.equal(result.trigger.type, "JOB_CHANGED");
    assert.ok(Number.isFinite(result.summary.readinessBefore));
    assert.ok(Number.isFinite(result.summary.readinessAfter));
  }
});

test("demo students never get duplicate, over-limit or off-season plans for any job", (t) => {
  fixedDate(t);
  for (const name of ["it", "business", "design"])
    for (const job of Object.keys(JOBS))
      for (const creditLimit of [6, 12, 18]) {
        const state = { ...demo(name), job, creditLimit };
        const report = checkRoadmap(state, recommend(state));
        assert.ok(
          report.ok,
          `${name}/${job}/${creditLimit}: ${JSON.stringify(report.issues)}`,
        );
      }
});

test("sample curricula pass the same checks in first-year exploration", (t) => {
  fixedDate(t);
  for (const track of [
    "data",
    "ai",
    "management",
    "visualdesign",
    "historycontent",
  ]) {
    assert.ok(TRACKS[track], track);
    for (const job of ["data", "ai", "management", "visual", "culture"]) {
      const state = {
        ...defaultState(),
        semester: 2,
        job,
        track,
        secondaryTrack: "auto",
        homeUnit: TRACKS[track].faculty,
      };
      const plan = recommend(state);
      assert.equal(plan.primary, track);
      const report = checkRoadmap(state, plan);
      assert.ok(report.ok, `${track}/${job}: ${JSON.stringify(report.issues)}`);
    }
  }
});

test("a same-name course is not recommended again after it was completed", (t) => {
  fixedDate(t);
  const state = demo("it");
  const norm = (n) => n.replace(/\s/g, "").toLowerCase();
  const plan = recommend(state);
  const planned = [...courses(plan)].map((id) =>
    COURSES.find((c) => c.id === id),
  );
  const twin = planned.find((c) =>
    COURSES.some(
      (o) => o.id !== c.id && !o.legacy && norm(o.name) === norm(c.name),
    ),
  );
  assert.ok(twin, "동명 과목 예시가 필요해요");
  const other = COURSES.find(
    (o) => o.id !== twin.id && !o.legacy && norm(o.name) === norm(twin.name),
  );
  const next = {
    ...state,
    records: [
      ...state.records,
      {
        id: "same-name",
        course: other.id,
        grade: "A",
        semester: 3,
        hours: 30,
        unit: other.unit || other.units[0],
      },
    ],
  };
  const after = recommend(next);
  assert.ok(
    ![...courses(after)].some(
      (id) => norm(COURSES.find((c) => c.id === id).name) === norm(twin.name),
    ),
  );
  assert.ok(checkRoadmap(next, after).ok);
});

test("shared contract example passes the checks and compares as unchanged", () => {
  const { state } = load("data/academic/student-profile.json");
  const example = load("docs/contracts/roadmap-result.json");
  assert.deepEqual(checkRoadmap(state, example), { ok: true, issues: [] });
  const same = compareRoadmaps(example, example);
  assert.deepEqual(same.changes, []);
  assert.equal(same.summary.kept, courses(example).size);
});

test("broken plans and unknown jobs are reported", () => {
  const { state } = load("data/academic/student-profile.json");
  const example = load("docs/contracts/roadmap-result.json");
  const broken = structuredClone(example);
  const done = state.records[0].course;
  const first = broken.terms[0];
  first.courses.push(done, first.courses[0]);
  first.units[done] = "nowhere";
  first.credits = 99;
  broken.terms[1].courses.push(broken.terms[2].courses[0]);
  broken.terms[1].units[broken.terms[2].courses[0]] =
    broken.terms[2].units[broken.terms[2].courses[0]];
  const codes = new Set(
    checkRoadmap({ ...state, creditLimit: 6 }, broken).issues.map(
      (i) => i.code,
    ),
  );
  for (const code of [
    "DUPLICATE_COMPLETED",
    "DUPLICATE_PLANNED",
    "UNIT_MISMATCH",
    "CREDIT_SUM",
    "CREDIT_LIMIT",
  ])
    assert.ok(codes.has(code), code);
  const moved = compareRoadmaps(example, broken);
  assert.equal(moved.summary.removed, 0);
  assert.throws(() => redesignForJob(state, "nojob"), /알 수 없는 직무/);
});

test("application-only courses are placed only when required and always listed", (t) => {
  fixedDate(t);
  for (const name of ["it", "business", "design"])
    for (const job of Object.keys(JOBS)) {
      const state = { ...demo(name), job };
      const plan = recommend(state);
      const placed = courses(plan);
      for (const id of placed) {
        const c = COURSES.find((x) => x.id === id);
        if (!restrictedCourse(c)) continue;
        const item = plan.restricted.find((x) => x.course === id);
        assert.ok(item?.placed, `${name}/${job}: ${c.name}`);
      }
      for (const item of plan.restricted) {
        assert.ok(restrictedCourse(COURSES.find((x) => x.id === item.course)));
        assert.equal(item.placed, placed.has(item.course));
        assert.equal(item.semester === null, !item.placed);
        assert.ok(item.text.length > 0);
      }
    }
  const ai = recommend({ ...demo("it"), job: "ai" });
  const ipp = ai.restricted.find((x) => x.course === "hsu-V020026");
  assert.deepEqual([ipp.placed, ipp.semester], [true, 7]);
  assert.ok(ai.restricted.some((x) => x.course === "hsu-V020035" && !x.placed));
});

test("closed or finished programs are not recommended", (t) => {
  const state = demo("business");
  const extra = {
    ...OFFICIAL.programs.find((p) => p.id === "portal-14238"),
    id: "synthetic-ended",
    points: 999,
    deadline: "2026-12-31",
    end: "2026-12-20",
  };
  OFFICIAL.programs.push(extra);
  try {
    t.mock.timers.enable({
      apis: ["Date"],
      now: Date.parse("2026-12-24T03:00:00Z"),
    });
    assert.equal(recommend(state).terms[0].program, "portal-14238");
    t.mock.timers.setTime(Date.parse("2026-12-28T03:00:00Z"));
    const later = recommend(state);
    assert.ok(later.terms.every((term) => !term.program));
  } finally {
    OFFICIAL.programs.splice(OFFICIAL.programs.indexOf(extra), 1);
  }
});

test("spelled-out 전공필수 categories rank as required courses", (t) => {
  fixedDate(t);
  const ml = COURSES.find(
    (c) => c.name === "머신러닝" && c.units.includes("ai"),
  );
  assert.ok(
    ml.memberships.some((m) => m.unit === "ai" && m.category === "전공필수"),
  );
  const plan = recommend(demo("it"));
  const term = plan.terms.find((x) => x.courses.includes(ml.id));
  assert.equal(term?.semester, 4, "2학년 2학기 전공필수 머신러닝");
  assert.equal(term.units[ml.id], "ai");
});
