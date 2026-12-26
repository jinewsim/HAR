import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  defaultState,
  projected,
  recommend,
  validateState,
} from "../src/domain/engine.js";
import {
  graduationStats,
  pointStats,
} from "../src/domain/academic/academic.js";
import { planning } from "../src/domain/academic/academic-plan.js";
import { portfolioHtml } from "../src/view/portfolio-document.js";
import {
  NOTHING,
  filledOf,
  goalOf,
  opening,
  optionsFor,
  portfolioOf,
  validEmail,
  withEmail,
  withGoal,
  withReflection,
} from "../src/view/portfolio-view.js";

const adviceOf = (s) => {
  const roadmap = recommend(s);
  return {
    roadmap,
    analysis: analyze(s),
    points: pointStats(s),
    graduation: graduationStats(s, roadmap),
    projection: projected(s, roadmap),
  };
};
const activity = (extra = {}) => ({
  id: "a1",
  name: "합성 활동",
  type: "비교과",
  date: "2026-05-02",
  semester: 1,
  hours: 0,
  description: "배운 점입니다.",
  organization: "",
  evidenceUrl: "",
  track: "all",
  skills: [0, 0, 0, 0, 0],
  ...extra,
});
const state = (extra = {}) => ({
  ...defaultState(),
  name: "합성 학생",
  ...extra,
});
const html = (s, options = {}, email) =>
  portfolioHtml(portfolioOf(s, adviceOf(s), { ...NOTHING, ...options }, email));
const body = (text) => text.slice(text.indexOf("<main>"));

test("portfolio escapes personal text everywhere it is written", () => {
  const evil = "</style><script>alert(1)</script>",
    s = withReflection(withGoal(state({ name: evil }), evil), evil);
  s.activities = [activity({ name: evil, description: evil })];
  const out = html(s);
  assert.ok(!out.includes("<script>"));
  assert.equal(out.split("</style>").length, 2);
  assert.ok(out.includes("&lt;script&gt;"));
});
test("grades, points, graduation and email appear only when chosen", () => {
  const s = state();
  const plain = body(html(s, {}, "me@example.com"));
  for (const word of [
    "평균 평점",
    "비교과 포인트",
    "졸업요건",
    "me@example.com",
    "<b>A",
  ])
    assert.ok(!plain.includes(word), word);
  const all = body(
    html(s, { grades: true, graduation: true, email: true }, "me@example.com"),
  );
  assert.ok(all.includes("졸업요건"));
  assert.ok(all.includes("me@example.com"));
});
test("graduation chosen alone does not reveal the average or points", () => {
  const out = body(html(state(), { graduation: true }));
  assert.ok(!out.includes("평균 평점"));
  assert.ok(!out.includes("비교과 포인트"));
});
test("counselling records stay out until chosen", () => {
  const s = state({
    activities: [activity({ name: "진로 상담", type: "상담" })],
  });
  assert.ok(optionsFor(s).some(([key]) => key === "counsel"));
  assert.ok(!body(html(s)).includes("진로 상담"));
  assert.ok(body(html(s, { counsel: true })).includes("진로 상담"));
  assert.ok(
    !optionsFor(state({ activities: [] })).some(([k]) => k === "counsel"),
  );
});
test("only approved points are written", () => {
  const entry = (name, approved) => ({
    id: name,
    name,
    points: 40,
    term: "20251",
    approved,
  });
  const s = state({
    pointEntries: [entry("승인된 활동", true), entry("기다리는 활동", false)],
  });
  const out = body(html(s, { points: true }));
  assert.ok(out.includes("승인된 활동"));
  assert.ok(!out.includes("기다리는 활동"));
});
test("empty items leave no heading behind", () => {
  const s = state({ activities: [], records: [], savedPlans: [] });
  s.planning = { ...s.planning, goal: "", reflection: "", semesterGoals: {} };
  const out = body(html(s, { grades: true, points: true }));
  for (const name of ["활동", "돌아보기", "교과", "성적", "학년별 목표"])
    assert.ok(!out.includes(`<h2>${name}</h2>`), name);
  assert.equal(filledOf(s).empty, true);
});
test("a goal edited here also updates the saved main roadmap", () => {
  const s = state();
  s.savedPlans = [{ id: "main", careerGoal: "예전 목표" }, { id: "other" }];
  s.planning = { ...s.planning, goal: "예전 목표", activePlanId: "main" };
  const next = withGoal(s, "새 목표");
  assert.equal(goalOf(next), "새 목표");
  assert.equal(next.savedPlans[0].careerGoal, "새 목표");
  assert.equal("careerGoal" in next.savedPlans[1], false);
});
test("email is optional, checked and kept with the plan", () => {
  assert.ok(validEmail("me@example.com"));
  for (const bad of ["", "me", "me@", "me@example", 'a"b@example.com'])
    assert.ok(!validEmail(bad), bad);
  assert.ok(validateState(withEmail(defaultState(), "me@example.com")));
  assert.ok(!validateState(withEmail(defaultState(), 3)));
});
test("a saved email stays in the record when it is left out of the document", () => {
  const mail = "student-a@example.com",
    s = withEmail(state(), mail);
  assert.ok(!html(s, { email: false }, mail).includes(mail));
  assert.equal(s.planning.email, mail);
  assert.ok(html(s, { email: true }, mail).includes(mail));
  // 주소가 틀리면 고르더라도 문서에 넣지 않는다.
  assert.ok(!html(s, { email: true }, "student-a@").includes("student-a@"));
});
test("records without an email open, and a cleared email stays cleared", () => {
  const old = state();
  delete old.planning?.email;
  assert.ok(validateState(old));
  assert.equal(planning(old).email, "");
  const cleared = withEmail(withEmail(state(), "student-a@example.com"), ""),
    reopened = JSON.parse(JSON.stringify(cleared));
  assert.ok(validateState(reopened));
  assert.equal(planning(reopened).email, "");
  assert.ok(!html(reopened, { email: true }, "").includes("student-a"));
  assert.ok(validateState(withEmail(state(), "a".repeat(254))));
  assert.ok(!validateState(withEmail(state(), "a".repeat(255))));
});
test("a long text is led by its first sentence", () => {
  assert.deepEqual(opening("첫 문장. 다음 문장."), ["첫 문장.", "다음 문장."]);
  assert.deepEqual(opening("마침표 없음"), ["마침표 없음", ""]);
  assert.deepEqual(opening("평점 3.5를 받았습니다."), [
    "평점 3.5를 받았습니다.",
    "",
  ]);
});
