import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FIELDS,
  TRACKS,
  defaultState,
  recommend,
  registerSchoolCourses,
  validateState,
} from "../src/domain/engine.js";
import { graduationStats } from "../src/domain/academic/academic.js";
import {
  addCourse,
  isAdded,
  removeCourse,
  withAdded,
} from "../src/view/added-courses.js";
import {
  creditRows,
  firstYearRows,
  generalLeft,
  openCourses,
  pointRow,
  summary,
} from "../src/view/graduation-view.js";
import {
  careersOf,
  fieldGroups,
  firstCourse,
  learns,
  shortNames,
  suits,
  trackCourses,
} from "../src/view/track-guide.js";
import {
  carried,
  commonTrack,
  differences,
  overlap,
  pairKey,
  progressOf,
  startPairs,
  tracksOf,
} from "../src/view/compare-view.js";

const demo = (id) => {
  const { state } = JSON.parse(
    readFileSync(
      new URL(`../../data/academic/demo/${id}.json`, import.meta.url),
    ),
  );
  registerSchoolCourses(state.schoolCourses || []);
  return state;
};
const adviceOf = (state) => {
  const roadmap = withAdded(state, recommend(state));
  return { roadmap, graduation: graduationStats(state, roadmap) };
};
const STUDENTS = ["it", "business", "design", "junior", "senior"];
const current = Object.entries(TRACKS)
  .filter(([, t]) => !t.legacy && !t.special)
  .map(([id]) => id);

test("졸업까지 남은 학점은 줄마다 더 필요한 학점과 로드맵 학점의 합과 같다", () => {
  for (const id of STUDENTS) {
    const s = demo(id),
      a = adviceOf(s),
      rows = creditRows(s, a),
      total = a.graduation.requirements[0],
      sum = summary(rows, s);
    assert.equal(sum.target, total.target, id);
    assert.equal(sum.earned, total.value, id);
    assert.equal(sum.earned + sum.planned + sum.left, total.target, id);
    for (const r of rows) assert.ok(r.left >= 0 && r.planned >= 0, r.title);
  }
});
test("로드맵의 교양 학점은 졸업요건의 더 필요한 학점과 같다", () => {
  for (const id of STUDENTS) {
    const s = demo(id),
      a = adviceOf(s),
      rows = creditRows(s, a),
      general = rows.filter((r) => r.general),
      sum = (general.length ? general : rows.filter((r) => r.free)).reduce(
        (n, r) => n + r.left,
        0,
      );
    assert.equal(generalLeft(s, a).left, sum, id);
  }
  const s = demo("freshman"),
    left = generalLeft(s, adviceOf(s));
  assert.ok(left.left >= 0 && left.left <= 28);
});
test("한 전공만 이수하면 전공 학점을 78학점 한 줄로 보여 준다", () => {
  const s = {
      ...demo("it"),
      enrollment: {
        primary: "ai",
        secondary: "ai",
        source: "manual",
        confirmedAt: "2026-03-02T00:00:00Z",
      },
    },
    rows = creditRows(s, adviceOf(s)).filter((r) => r.unit);
  assert.deepEqual(
    rows.map((r) => r.target),
    [78],
  );
});
test("로드맵에 넣은 과목은 그 학기에 한 번만 더해지고 다시 뺄 수 있다", () => {
  const s = demo("senior"),
    before = adviceOf(s),
    row = creditRows(s, before).find((r) => r.left && !r.general),
    course = openCourses(row, s, before.roadmap)[0],
    next = addCourse(s, course.id, course.unit, course.semester),
    after = adviceOf(next);
  assert.ok(validateState(next));
  assert.ok(isAdded(next, course.id));
  assert.equal(
    after.roadmap.totalCredits,
    before.roadmap.totalCredits + course.credits,
  );
  assert.equal(
    summary(creditRows(next, after), next).left,
    summary(creditRows(s, before), s).left - course.credits,
  );
  assert.equal(
    after.roadmap.terms.flatMap((t) => t.courses).filter((x) => x === course.id)
      .length,
    1,
  );
  // 다시 넣어도 두 번 들어가지 않는다.
  assert.equal(
    adviceOf(addCourse(next, course.id, course.unit, course.semester)).roadmap
      .totalCredits,
    after.roadmap.totalCredits,
  );
  assert.equal(
    adviceOf(removeCourse(next, course.id)).roadmap.totalCredits,
    before.roadmap.totalCredits,
  );
});
test("넣은 과목은 학기 최대 학점을 넘기지 않는다", () => {
  for (const id of STUDENTS) {
    const s = demo(id),
      a = adviceOf(s);
    for (const r of creditRows(s, a))
      for (const c of openCourses(r, s, a.roadmap)) {
        const term = a.roadmap.terms.find((t) => t.semester === c.semester);
        assert.ok(term.credits + c.credits <= s.creditLimit, c.name);
      }
  }
});
test("포인트 안내는 남은 학기에 맞춘다", () => {
  const s = demo("senior");
  assert.equal(pointRow(s, adviceOf(s)).text, "이번 학기에 모으면 채워집니다.");
});
test("1학년은 두 트랙의 전공기초 6학점, 학과제는 3학점을 본다", () => {
  const s = demo("freshman"),
    basic = (state) => firstYearRows(state, adviceOf(state))[0].target;
  assert.equal(basic({ ...s, homeUnit: "컴퓨터공학부" }), 6);
  assert.equal(basic({ ...s, homeUnit: "AI응용학과" }), 3);
});

test("현재 트랙마다 설명과 1학년 전공기초가 있다", () => {
  for (const id of current) {
    assert.match(
      learns(id),
      /(배웁니다|디자인합니다|설계합니다|제어합니다|응용합니다|만듭니다|개선합니다)\.$/,
      id,
    );
    assert.match(suits(id), /다면\.$/, id);
    assert.ok(firstCourse(id), id);
    assert.ok(
      trackCourses(id).every((c) => c.year >= 1 && c.year <= 4),
      id,
    );
  }
});
test("분야마다 트랙을 보여 주고 빠지는 트랙이 없다", () => {
  const shown = new Set();
  for (const field of Object.keys(FIELDS)) {
    const groups = fieldGroups(field);
    assert.ok(groups.length, field);
    groups.flatMap((g) => g.ids).forEach((id) => shown.add(id));
  }
  assert.deepEqual(
    current.filter((id) => !shown.has(id)),
    [],
  );
});
test("접은 줄에는 이름 몇 개와 나머지 과목 수를 적는다", () => {
  const list = ["데이터베이스", "운영체제", "영상처리", "네트워크"].map(
    (name) => ({ name }),
  );
  assert.equal(shortNames(list), "데이터베이스, 운영체제, 영상처리 외 1과목");
  assert.equal(shortNames(list.slice(0, 1)), "데이터베이스");
});
test("창업·사업개발은 이어지는 진로에 넣지 않는다", () => {
  assert.deepEqual(careersOf("entrepreneur"), []);
  assert.ok(careersOf("data").length);
});

test("트랙 비교는 빈칸 없이 서로 다른 두 조합으로 시작한다", () => {
  const s = demo("freshman");
  for (const field of Object.values(FIELDS))
    for (const homeUnit of ["", "컴퓨터공학부", "AI응용학과"]) {
      const state = { ...s, homeUnit, interests: [field.name] },
        { first, second } = startPairs(state, adviceOf(state));
      assert.ok(first && second, field.name);
      assert.notEqual(pairKey(first), pairKey(second), field.name);
    }
  for (const track of current) {
    const { first, second } = startPairs(s, adviceOf(s), track);
    assert.ok(tracksOf(first).includes(track), track);
    assert.ok(tracksOf(second).includes(track), track);
    assert.notEqual(pairKey(first), pairKey(second), track);
  }
  const { first, second } = startPairs(
    defaultState(),
    adviceOf(defaultState()),
  );
  assert.ok(first && second);
});
test("2학년부터는 현재 조합이 왼쪽에 놓이고 고른 트랙이 옆에 온다", () => {
  const s = demo("junior"),
    { first, second } = startPairs(s, adviceOf(s), "data");
  assert.equal(pairKey(first), "web+mobile");
  assert.ok(first.now);
  assert.equal(pairKey(second), "web+data");
});
test("겹치는 과목과 달라지는 과목은 서로 빠지거나 겹치지 않는다", () => {
  const a = { primary: "data", secondary: "web" },
    b = { primary: "data", secondary: "businessanalytics" },
    o = overlap(a);
  assert.equal(commonTrack(a, b), "data");
  assert.equal(o.first + o.both, trackCourses("data").length);
  assert.equal(o.second + o.both, trackCourses("web").length);
  assert.equal(overlap(b).both, 0);
  const d = differences(a, b),
    left = d.years.flatMap((y) => y.left.map((c) => c.key)),
    right = d.years.flatMap((y) => y.right.map((c) => c.key));
  assert.ok(left.length && right.length);
  assert.ok(!left.some((k) => right.includes(k)));
  assert.ok(
    !d.shared.some((c) => left.includes(c.key) || right.includes(c.key)),
  );
});
test("이어지는 전공은 과목마다 한 트랙에만 센다", () => {
  for (const id of STUDENTS) {
    const s = demo(id),
      a = adviceOf(s),
      { first, second } = startPairs(s, a),
      earned = a.graduation.major.reduce((n, m) => n + m.total, 0);
    assert.equal(carried(first, s).total, earned, id);
    assert.ok(carried(second, s).total <= earned, id);
    for (const unit of tracksOf(second)) {
      const p = progressOf(second, unit, s, a.roadmap);
      assert.equal(p.value + p.planned + p.left, p.target);
      assert.ok(p.left >= 0 && p.planned >= 0);
    }
  }
});
