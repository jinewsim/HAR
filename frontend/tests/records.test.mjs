import test from "node:test";
import assert from "node:assert/strict";
import {
  COURSES,
  defaultState,
  registerSchoolCourses,
  validateState,
} from "../src/domain/engine.js";
import { currentAcademicTerm } from "../src/domain/academic/academic.js";
import { keepProfile } from "../src/state/useHarState.js";
import {
  activityRows,
  activityTerms,
  categoryIn,
  courseTerms,
  gradeText,
  manualCourse,
  pointTerms,
  programName,
  programs,
  restore,
  searchCourses,
  semesterOf,
  termOf,
  withTrackUnits,
} from "../src/view/records.js";
import {
  applyImport,
  creditsAfter,
  readTable,
  resolveImport,
  reviewImport,
} from "../src/view/import-review.js";

const enrolled = (primary, secondary, more = {}) => ({
  ...defaultState(),
  demo: false,
  semester: 5,
  entryYear: 2024,
  records: [],
  generalCredits: 0,
  schoolCourses: [],
  pointEntries: [],
  activities: [],
  track: primary,
  secondaryTrack: secondary,
  enrollment: {
    primary,
    secondary,
    source: "manual",
    confirmedAt: "2026-12-01T00:00:00Z",
  },
  ...more,
});
const first = "web",
  second = "mobile",
  alone = COURSES.filter(
    (c) => c.official && COURSES.filter((x) => x.name === c.name).length === 1,
  ),
  both = alone.find((c) => c.units.includes(first) && c.units.includes(second)),
  major = alone.find(
    (c) => c.units.includes(first) && !c.units.includes(second),
  );
const table = (...rows) =>
  [
    "년도\t학기\t이수구분\t학수번호\t과목명\t학점\t성적",
    ...rows.map((r) => r.join("\t")),
  ].join("\n");
const rowOf = (c, year, half, grade, kind = "전선") => [
  year,
  half,
  kind,
  c.code,
  c.name,
  c.credits,
  grade,
];

test("성적은 화면에서만 A0처럼 적는다", () => {
  assert.deepEqual(["A+", "A", "F", "P"].map(gradeText), [
    "A+",
    "A0",
    "F",
    "P",
  ]);
});
test("학교 학기와 재학 학기를 서로 바꾼다", () => {
  const state = { semester: 5 };
  assert.equal(semesterOf("20262", state, "20262"), 5);
  assert.equal(semesterOf("20251", state, "20262"), 2);
  for (let s = 1; s <= 8; s++)
    assert.equal(semesterOf(termOf(s, state, "20262"), state, "20262"), s);
});
test("교과는 최근 학기부터, 같은 트랙끼리 모은다", () => {
  const s = enrolled(first, second, {
    records: [
      {
        id: "a",
        course: major.id,
        grade: "A",
        semester: 2,
        hours: 0,
        category: "전선",
        unit: first,
      },
      {
        id: "b",
        course: both.id,
        grade: "F",
        semester: 4,
        hours: 0,
        category: "전선",
        unit: second,
      },
    ],
  });
  const terms = courseTerms(s, null);
  assert.deepEqual(
    terms.map((t) => t.semester),
    [5, 4, 3, 2],
  );
  assert.equal(terms[1].credits, 0);
  assert.equal(terms[1].groups[0].label.text, "제2트랙");
  assert.match(terms[1].rows[0].text, /미이수/);
  assert.equal(terms[3].groups[0].label.text, "제1트랙");
  assert.deepEqual(
    courseTerms(s, null, { query: major.name }).map((t) => t.semester),
    [2],
  );
  const year1 = { ...s, semester: 2, enrollment: undefined };
  assert.equal(
    courseTerms({ ...year1, records: [s.records[0]] }, null)[0].groups[0].label
      .text,
    "전공선택",
  );
});
test("이미 기록한 과목은 찾을 때 함께 알려 준다", () => {
  const s = enrolled(first, second, {
    records: [
      {
        id: "a",
        course: major.id,
        grade: "A",
        semester: 2,
        hours: 0,
        category: "전선",
      },
    ],
  });
  const found = searchCourses(major.name.slice(0, 3), s);
  assert.equal(found.find((x) => x.course.id === major.id).record.id, "a");
  assert.equal(searchCourses(major.code, s)[0].course.id, major.id);
  assert.deepEqual(searchCourses("  ", s), []);
});
test("직접 적은 과목은 저장할 수 있는 모양이다", () => {
  const c = manualCourse("  나만의 교양 ", 2),
    s = enrolled(first, second, {
      schoolCourses: [c],
      records: [
        {
          id: "a",
          course: c.id,
          grade: "A",
          semester: 2,
          hours: 0,
          category: "자율",
        },
      ],
    });
  assert.equal(c.name, "나만의 교양");
  registerSchoolCourses([c]);
  assert.equal(validateState(s), true);
  const other = manualCourse("다른 교양", 2, [
    { id: manualCourse("다른 교양", 2).id, name: "겹친 이름" },
  ]);
  assert.notEqual(other.id, manualCourse("다른 교양", 2).id);
  registerSchoolCourses([]);
});
test("트랙을 등록하면 1학년 때 적은 전공 과목을 그 트랙에 잇는다", () => {
  const r = { id: "a", course: both.id, category: "전기" };
  assert.equal(withTrackUnits([r], second, first)[0].unit, second);
  assert.equal(
    withTrackUnits([{ ...r, unit: first }], second, first)[0].unit,
    first,
  );
  assert.equal(
    withTrackUnits([{ ...r, category: "자율" }], second, first)[0].unit,
    undefined,
  );
});
test("이름과 학기가 같은 활동과 포인트는 한 줄로 보인다", () => {
  const now = currentAcademicTerm(),
    s = enrolled(first, second, {
      activities: [
        {
          id: "a",
          name: "진로 워크숍",
          type: "비교과",
          date: "2026-11-02",
          semester: 5,
          hours: 2,
          description: "",
        },
      ],
      pointEntries: [
        { id: "p", name: "진로워크숍", term: now, points: 30, approved: false },
        { id: "q", name: "학습 모임", term: now, points: 20, approved: true },
      ],
    }),
    rows = activityRows(s);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].entry.id, "p");
  assert.match(rows[0].text, /승인을 기다리고/);
  assert.equal(activityTerms(s)[0].rows.length, 2);
  assert.equal(pointTerms(s)[0].text, "20pt · 승인 대기 30pt");
});
test("마감된 프로그램은 뒤로 보내고 이름의 학기는 뗀다", () => {
  assert.equal(
    programName("2026학년도 2학기 내외국인 표현능력 상담"),
    "내외국인 표현능력 상담",
  );
  const list = programs("", "2026-12-10"),
    closed = list.findIndex((x) => !x.open);
  assert.ok(closed > 0);
  assert.ok(list.slice(closed).every((x) => !x.open));
  assert.equal(list[0].left, "오늘까지");
  assert.ok(list.every((x) => x.name && !/^2026/.test(x.name)));
});
test("되돌리기는 바꾼 값만 돌린다", () => {
  assert.deepEqual(restore({ a: 2, b: 2, c: 3 }, { a: 1, c: 9 }, ["a", "b"]), {
    a: 1,
    c: 3,
  });
});

test("표의 제목 줄을 찾고, 없으면 알려 준다", () => {
  assert.throws(() => readTable("아무 글"), /제목 줄을 찾지 못했습니다/);
  assert.throws(() => readTable(table()), /제목 줄만 있습니다/);
  const text = `성적 조회\n${table(rowOf(major, 2024, 2, "A0"))}\n합계\t\t\t\t\t3\t`;
  assert.deepEqual(
    readTable(text).courses.map((c) => [c.name, c.term, c.grade]),
    [[major.name, "20242", "A"]],
  );
});
test("학기마다 나뉜 표는 위에 적힌 학기로 읽는다", () => {
  const head = "이수구분\t학수번호\t과목명\t학점\t성적",
    line = (c) => ["전선", c.code, c.name, c.credits, "B+"].join("\t");
  const packet = readTable(
    `2024학년도 1학기\n${head}\n${line(major)}\n2024학년도 2학기\n${head}\n${line(both)}`,
  );
  assert.deepEqual(
    packet.courses.map((c) => c.term),
    ["20241", "20242"],
  );
});
test("포인트 표는 스마트자기관리시스템 내역으로 읽는다", () => {
  const packet = readTable(
    "프로그램명\t학기\t포인트\t상태\n진로 특강\t2026-1\t30\t승인",
  );
  assert.equal(packet.points.length, 1);
  assert.match(packet.source, /hsportal/);
});
test("두 재학 트랙에 모두 있는 과목은 고르기 전까지 저장하지 않는다", () => {
  const s = enrolled(first, second),
    review = reviewImport(
      readTable(table(rowOf(major, 2024, 1, "A0"), rowOf(both, 2024, 2, "B0"))),
      s,
    ),
    ask = review.courses.find((c) => c.name === both.name);
  assert.deepEqual(
    ask.checks.map((c) => c.id),
    ["unit"],
  );
  const before = resolveImport(review, {}, s);
  assert.deepEqual([before.courses.length, before.waiting.length], [1, 1]);
  // 아직 고르지 않은 과목도 학점에는 더해 둔다.
  assert.equal(
    creditsAfter(review, before, {}, s, 0),
    major.credits + both.credits,
  );
  const answers = { [ask.key]: { unit: second } },
    done = resolveImport(review, answers, s),
    result = applyImport(review, done, answers, s);
  assert.equal(done.waiting.length, 0);
  assert.equal(result.added, 2);
  assert.equal(
    result.state.records.find((r) => r.course === both.id).unit,
    second,
  );
});
test("이미 있는 기록은 골라야만 바꾸고, 같은 내용은 묻지 않는다", () => {
  const s = enrolled(first, second, {
      records: [
        {
          id: "keep",
          course: major.id,
          grade: "C",
          semester: 1,
          hours: 7,
          category: "전선",
          unit: first,
        },
      ],
    }),
    review = reviewImport(readTable(table(rowOf(major, 2024, 1, "A0"))), s),
    item = review.courses[0];
  assert.deepEqual(
    item.checks.map((c) => c.id),
    ["exist"],
  );
  assert.equal(resolveImport(review, {}, s).courses.length, 0);
  const answers = { [item.key]: { exist: "replace" } },
    result = applyImport(review, resolveImport(review, answers, s), answers, s);
  assert.deepEqual(
    result.state.records.map((r) => [r.id, r.grade, r.hours]),
    [["keep", "A", 7]],
  );
  const same = reviewImport(readTable(table(rowOf(major, 2024, 1, "C0"))), s);
  assert.equal(same.courses[0].same, true);
});
test("학기가 없는 과목은 학기를 고르면 저장된다", () => {
  const s = enrolled(first, second),
    review = reviewImport(
      readTable(`과목명\t학점\t성적\n${major.name}\t${major.credits}\tA+`),
      s,
    ),
    item = review.courses[0];
  assert.ok(item.checks.some((c) => c.id === "semester"));
  const answers = { [item.key]: { semester: 3 } },
    resolved = resolveImport(review, answers, s);
  assert.deepEqual(
    [resolved.courses[0].semester, resolved.courses[0].term],
    [3, "20251"],
  );
  assert.equal(
    applyImport(review, resolved, answers, s).state.records[0].semester,
    3,
  );
});
test("로그인한 기록에도 목록에 없는 과목을 담고, 학점이 정수가 아니면 미리 알린다", () => {
  const s = enrolled(first, second),
    text = table(
      [2024, 1, "교필", "ZZZ9999", "목록에 없는 교양", 2, "A0"],
      [2024, 1, "교필", "ZZZ9998", "반 학점 교양", 1.5, "A0"],
      rowOf(major, 2024, 1, "A0"),
    );
  const local = reviewImport(readTable(text), s),
    student = reviewImport(readTable(text), s, { student: true });
  assert.ok(local.courses.every((c) => !c.blocked));
  assert.deepEqual(
    student.courses.map((c) => c.blocked),
    [false, true, false],
  );
  const next = applyImport(student, resolveImport(student, {}, s), {}, s).state,
    sent = keepProfile(next, s);
  assert.deepEqual(
    sent.schoolCourses.map((c) => c.name),
    ["목록에 없는 교양"],
  );
  assert.equal(sent.schoolImports, s.schoolImports);
  assert.equal(validateState(sent), true);
  assert.equal(sent.records.length, 2);
  registerSchoolCourses([]);
});
test("이름이 같아도 학수번호가 다르면 다른 교양으로 담는다", () => {
  const typed = manualCourse("글쓰기", 3),
    record = (course) => ({
      id: course,
      course,
      grade: "A",
      semester: 1,
      hours: 0,
      category: "교필",
    }),
    review = (known, credits) => {
      registerSchoolCourses([known]);
      const s = enrolled(first, second, {
        schoolCourses: [known],
        records: [record(known.id)],
      });
      return {
        s,
        r: reviewImport(
          readTable(
            table([2024, 1, "교필", "ZZZ9999", "글쓰기", credits, "A0"]),
          ),
          s,
        ),
      };
    };
  // 직접 적은 과목은 학수번호가 없으므로 이름으로 잇는다.
  assert.equal(review(typed, 3).r.courses[0].same, true);
  // 학점이 다르면 물어보고, 바꾸면 표의 학점을 따른다.
  const { s, r } = review(typed, 2),
    item = r.courses[0],
    answers = { [item.key]: { exist: "replace" } };
  assert.match(item.checks[0].text, /기록은 3학점 A0, 표는 2학점 A0/);
  const next = applyImport(r, resolveImport(r, answers, s), answers, s).state;
  assert.deepEqual(
    next.schoolCourses.map((c) => [c.id, c.credits]),
    [[typed.id, 2]],
  );
  assert.equal(next.records.length, 1);
  const other = { ...typed, id: "school-abc", code: "YYY1111", manual: false };
  assert.equal(review(other, 3).r.courses[0].before, undefined);
  registerSchoolCourses([]);
});
test("이수 구분을 풀어 쓴 학과의 과목도 저장할 수 있다", () => {
  const list = COURSES.filter((c) => c.official && c.units.includes("ai"));
  assert.ok(list.some((c) => categoryIn(c, "ai") === "전필"));
  for (const c of list) {
    const s = enrolled("data", "ai", {
      records: [
        {
          id: "a",
          course: c.id,
          grade: "A",
          semester: 3,
          hours: 0,
          unit: "ai",
          category: categoryIn(c, "ai") || "전선",
        },
      ],
    });
    assert.equal(validateState(s), true, c.name);
  }
});
test("합계로 적어 둔 학점은 겹치는지 묻는다", () => {
  const s = enrolled(first, second, { generalCredits: 12 }),
    review = reviewImport(readTable(table(rowOf(major, 2024, 1, "A0"))), s);
  assert.equal(review.extra, 12);
  assert.deepEqual(resolveImport(review, {}, s).waiting, ["extra"]);
  const answers = { extra: "inside" },
    resolved = resolveImport(review, answers, s);
  assert.equal(creditsAfter(review, resolved, answers, s, 12), major.credits);
  assert.equal(
    applyImport(review, resolved, answers, s).state.generalCredits,
    0,
  );
});
test("빈 학기가 있는 표는 쉰 학기가 없는 학생이면 달력대로 읽는다", () => {
  const now = currentAcademicTerm(),
    year = Number(now.slice(0, 4)),
    half = Number(now.slice(-1)),
    text = table(rowOf(major, year - 2, 1, "A0"), rowOf(both, year, 1, "B0")),
    read = (semester) =>
      reviewImport(
        readTable(text),
        enrolled(first, second, { entryYear: year - 2, semester }),
      ),
    straight = read(4 + half),
    paused = read(3);
  assert.deepEqual(
    [straight.guessed, straight.courses.map((c) => c.rows[0].semester)],
    [false, [1, 5]],
  );
  assert.deepEqual(
    [paused.guessed, paused.courses.map((c) => c.rows[0].semester)],
    [true, [1, 2]],
  );
});
