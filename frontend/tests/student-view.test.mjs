import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultState,
  recommend,
  TRACKS,
  FIELDS,
  validateState,
} from "../src/domain/engine.js";
import { graduationStats } from "../src/domain/academic/academic.js";
import {
  VIEWS,
  chosenPair,
  creditText,
  currentSuggestions,
  fieldOf,
  isFirstHome,
  menuFor,
  remainingRequirements,
  resolveView,
  roadmapTable,
  stepsFor,
  trackLine,
  trackPairs,
  withField,
  withRo,
} from "../src/view/student-view.js";
const enrollment = {
  primary: "data",
  secondary: "web",
  source: "manual",
  confirmedAt: "2026-12-01T00:00:00Z",
};
const advice = (state) => {
  const roadmap = recommend(state);
  return { roadmap, graduation: graduationStats(state, roadmap) };
};
const year = (semester, extra = {}) => ({
  ...defaultState(),
  semester,
  records: defaultState().records.filter((r) => r.semester <= semester),
  ...(semester > 2 ? { enrollment } : {}),
  ...extra,
});
test("every year keeps home first and every menu item opens a real view", () => {
  const order = {
    2: "tracks",
    4: "roadmap",
    6: "roadmap",
    8: "graduation",
  };
  for (const semester of [2, 4, 6, 8]) {
    const { main, more } = menuFor(year(semester)),
      all = [...main, ...more];
    assert.equal(main[0], "home");
    assert.equal(main[1], order[semester]);
    assert.equal(main.length, 5);
    assert.equal(new Set(all).size, all.length);
    for (const id of all) assert.ok(VIEWS[id]?.icon, id);
    assert.ok(all.includes("public"));
  }
  assert.ok(
    !Object.values(menuFor(year(2)))
      .flat()
      .includes("competency"),
  );
  assert.equal(resolveView("dashboard"), "home");
  assert.equal(resolveView("points"), "points");
  assert.equal(VIEWS.points.parent, "records");
  assert.equal(resolveView("constructor"), "home");
  assert.equal(resolveView(""), "home");
});
test("first year starts from a field, never from an assumed track", () => {
  const empty = year(2, { interests: [] });
  assert.equal(isFirstHome(empty), true);
  assert.equal(chosenPair(empty), null);
  const picked = withField(empty, "data");
  assert.equal(validateState(picked), true);
  assert.equal(fieldOf(picked), "data");
  assert.equal(isFirstHome(picked), false);
  assert.equal(withField(picked, "design").interests.length, 1);
  assert.equal(roadmapTable(picked, advice(picked)).columns.length, 2);
  const paired = { ...picked, track: "data", secondaryTrack: "web" };
  const table = roadmapTable(paired, advice(paired));
  assert.deepEqual(
    table.columns.map((c) => c.title),
    ["1학년 1학기", "1학년 2학기", "2학년", "3학년", "4학년"],
  );
  assert.ok(table.columns[3].courses.length > 0);
});
test("조합을 고르기 전에는 고른 분야의 전공기초만 보여 준다", () => {
  const blank = year(1, { records: [], interests: [] }),
    names = (s) =>
      roadmapTable(s, advice(s)).columns.flatMap((c) =>
        c.courses.map((x) => x.name),
      );
  assert.deepEqual(names(blank), []);
  assert.ok(roadmapTable(blank, advice(blank)).guide);
  for (const field of Object.keys(FIELDS)) {
    const s = withField(blank, field),
      table = roadmapTable(s, advice(s)),
      courses = table.columns.flatMap((c) => c.courses);
    assert.ok(courses.length >= 1 && courses.length <= 3, field);
    assert.equal(table.major, "전공기초", field);
    assert.equal(table.guide, "");
    for (const x of courses) assert.match(x.why, /전공기초 과목입니다/, field);
  }
  assert.deepEqual(names(withField(blank, "design")), ["기초시각디자인"]);
  const mixed = {
      ...withField(blank, "design"),
      records: year(1).records.map((r) => ({ ...r, category: "전선" })),
    },
    table = roadmapTable(mixed, advice(mixed));
  assert.equal(table.major, "전공");
});
test("재학 트랙을 등록하기 전에는 예상 트랙이라고 밝힌다", () => {
  const plan = { primary: "data", secondary: "web" };
  assert.equal(trackLine(year(3), plan), "빅데이터트랙 + 웹공학트랙");
  assert.equal(
    trackLine(year(3, { enrollment: undefined }), plan),
    "예상 트랙 빅데이터트랙 + 웹공학트랙",
  );
  assert.equal(
    trackLine(year(3), { primary: "ai", secondary: "ai" }),
    TRACKS.ai.name,
  );
});
test("every field offers combinations that really exist", () => {
  for (const field of Object.keys(FIELDS))
    for (const unit of ["컴퓨터공학부", "ICT디자인학부", ""]) {
      const pairs = trackPairs(field, unit);
      assert.ok(pairs.length >= 1 && pairs.length <= 3, field);
      for (const p of pairs) {
        assert.ok(TRACKS[p.primary]);
        assert.ok(p.secondary === null || TRACKS[p.secondary]);
        assert.notEqual(p.primary, p.secondary);
      }
      assert.equal(
        new Set(pairs.map((p) => p.primary + p.secondary)).size,
        pairs.length,
      );
    }
});
test("the table keeps every record and suggestion in its own semester", () => {
  const s = year(5),
    a = advice(s),
    { columns } = roadmapTable(s, a);
  assert.equal(columns.length, 8);
  assert.equal(
    columns.flatMap((c) => c.courses).filter((x) => x.kind === "record").length,
    s.records.length,
  );
  assert.equal(
    columns.flatMap((c) => c.courses).filter((x) => x.kind === "course").length,
    a.roadmap.terms.flatMap((t) => t.courses).length,
  );
  for (const c of columns) {
    assert.equal(new Set(c.courses.map((x) => x.key)).size, c.courses.length);
    for (const x of c.courses)
      if (x.kind === "course") assert.match(x.why, /과목입니다\.$/);
  }
  const now = currentSuggestions(s, a).courses;
  assert.deepEqual(
    now.map((x) => x.id),
    a.roadmap.terms.find((t) => t.semester === 5).courses,
  );
});
test("steps and remaining requirements follow the student's own data", () => {
  const go = () => {};
  assert.equal(stepsFor(year(4, { enrollment: undefined }), go)[0].done, false);
  assert.equal(stepsFor(year(4), go)[0].done, true);
  assert.equal(stepsFor(year(8), go)[0].title, "대표 로드맵 저장하기");
  const s = year(8),
    rows = remainingRequirements(advice(s)),
    major = advice(s).graduation.major[0];
  assert.equal(rows[0].end, `${major.goal - major.total}학점`);
  assert.equal(rows.at(-1).title, "졸업인증");
});
test("short sentences read naturally", () => {
  assert.equal(creditText([]), "");
  assert.equal(
    creditText([
      { state: "passed", credits: 3 },
      { state: "recommended", credits: 6 },
      { state: "failed", credits: 3 },
    ]),
    "이수 3 · 추천 6학점",
  );
  assert.equal(withRo("데이터·통계"), "데이터·통계로");
  assert.equal(withRo("기획·디자인"), "기획·디자인으로");
});
