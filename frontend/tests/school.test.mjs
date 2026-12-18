import { test } from "node:test";
import assert from "node:assert/strict";
import {
  schoolSourceUrl,
  schoolTerm,
  schoolGrade,
  parseSchoolTable,
  parseSchoolPaste,
  schoolCaptureFromTables,
  validateSchoolCapture,
} from "../src/domain/academic/school-parser.js";
import {
  prepareSchoolImport,
  applySchoolImport,
} from "../src/domain/academic/school-import.js";
import {
  defaultState,
  registerSchoolCourses,
  validateState,
  analyze,
  recommend,
  courseMap,
} from "../src/domain/engine.js";
import { pointStats, graduationStats } from "../src/domain/academic/academic.js";
const packet = (courses = [], points = []) => ({
  schema: "har.school.capture",
  version: 1,
  source: "https://info.hansung.ac.kr/jsp_21/student/grades.jsp",
  capturedAt: "2026-12-01T11:00:00Z",
  courses,
  points,
  issues: [],
});
const course = (overrides = {}) => ({
  code: "V020002",
  name: "자료구조",
  credits: 3,
  grade: "A+",
  term: "20261",
  category: "전선",
  ...overrides,
});
const ownState = () => ({
  ...defaultState(),
  records: [],
  generalCredits: 0,
  schoolCourses: [],
  pointEntries: [],
});

test("only explicit school HTTPS origins are accepted; query credentials are discarded", () => {
  assert.equal(
    schoolSourceUrl("https://info.hansung.ac.kr/view?token=private#x"),
    "https://info.hansung.ac.kr/view",
  );
  for (const u of [
    "https://info.hansung.ac.kr.evil.test/",
    "http://info.hansung.ac.kr/",
    "https://u:p@info.hansung.ac.kr/",
    "https://info.hansung.ac.kr:999/",
  ])
    assert.throws(() => schoolSourceUrl(u));
});
test("school year, grade and P/NP formats normalize without guessing percentage grades", () => {
  assert.equal(schoolTerm("2", "2026"), "20262");
  assert.equal(schoolTerm("2026학년도 1학기"), "20261");
  assert.equal(schoolTerm("", "", "2027.01.12"), "20262");
  assert.equal(schoolGrade("A0"), "A");
  assert.equal(schoolGrade("4.5"), "A+");
  assert.equal(schoolGrade("P"), "P");
  assert.equal(schoolGrade("D+"), "D+");
  assert.equal(schoolGrade("95"), "");
});
test("copied transcript parses only academic fields and flags invalid rows", () => {
  const r = parseSchoolTable(
    ["학년도", "학기", "학수번호", "교과목명", "학점", "성적", "이수구분"],
    [
      ["2026", "1", "V020002", "자료구조", "3", "A0", "전공선택"],
      ["2026", "2", "X100", "의사소통", "2", "P", "교양필수"],
      ["2026", "2", "x", "오류행", "3", "95", "교양필수"],
    ],
  );
  assert.equal(r.items.length, 2);
  assert.equal(r.items[0].term, "20261");
  assert.equal(r.items[1].category, "교필");
  assert.equal(r.items[1].grade, "P");
  assert.equal(r.issues.length, 1);
});
test("missing point approval remains pending, rejected entries are unselected, and source links are reduced", () => {
  const p = parseSchoolPaste(
    "프로그램명\t포인트\t학년도\t학기\t상태\n상담\t10pt\t2026\t2\t승인완료\n특강\t20\t2026\t2\t대기\n반려내역\t10\t2026\t2\t반려",
    "https://hsportal.hansung.ac.kr/ko/mypage?session=secret",
  );
  assert.equal(p.source, "https://hsportal.hansung.ac.kr/ko/mypage");
  const d = prepareSchoolImport(p, ownState());
  assert.equal(d.points[0].approved, true);
  assert.equal(d.points[1].approved, false);
  assert.equal(d.points[2].selected, false);
});
test("capture parser does not trust arbitrary approved flags or extra fields", () => {
  const p = validateSchoolCapture({
    ...packet(
      [],
      [
        {
          name: "x",
          points: 10,
          term: "20262",
          approved: true,
          status: "대기",
          password: "secret",
        },
      ],
    ),
    password: "secret",
  });
  assert.equal(p.points[0].approved, false);
  assert.equal(JSON.stringify(p).includes("secret"), false);
  for (const bad of [
    packet([course({ credits: -1 })]),
    packet([course({ grade: "unknown" })]),
    packet([], [{ name: "x", points: 201, term: "20262" }]),
    { ...packet(), schema: "anything" },
  ])
    assert.throws(() => validateSchoolCapture(bad));
});
test("unknown general education and pass grades persist without lowering GPA or assigning a major", () => {
  const s = ownState(),
    d = prepareSchoolImport(
      packet([
        course(),
        course({
          code: "GENERAL001",
          name: "가져온 글쓰기",
          credits: 2,
          grade: "P",
          category: "교필",
        }),
      ]),
      s,
    );
  const result = applySchoolImport(s, d, { replaceCourses: true }),
    a = analyze(result.state),
    g = graduationStats(result.state);
  assert.equal(a.credits, 5);
  assert.equal(a.gpa, 4.5);
  assert.equal(g.general.required, 2);
  assert.equal(result.state.records[1].hours, 0);
  assert.equal(result.state.records[1].unit, undefined);
  assert.equal(result.state.schoolCourses.length, 1);
  assert.equal(courseMap.get(result.state.records[1].course).official, false);
  assert.ok(validateState(JSON.parse(JSON.stringify(result.state))));
  assert.ok(
    !recommend(result.state)
      .terms.flatMap((t) => t.courses)
      .includes(result.state.records[0].course),
  );
  registerSchoolCourses([]);
});
test("NP earns no credit or GPA denominator, and D+ is 1.5", () => {
  const s = ownState(),
    d = prepareSchoolImport(
      packet([
        course({ grade: "D+" }),
        course({
          code: "GEN002",
          name: "미이수 교양",
          grade: "NP",
          credits: 2,
          category: "교필",
        }),
      ]),
      s,
    ),
    r = applySchoolImport(s, d, { replaceCourses: true });
  assert.equal(analyze(r.state).credits, 3);
  assert.equal(analyze(r.state).gpa, 1.5);
  registerSchoolCourses([]);
});
test("credit mismatches are separate imported records and are not asserted as official major credit", () => {
  const s = ownState(),
    d = prepareSchoolImport(packet([course({ credits: 2 })]), s);
  assert.equal(d.courses[0].official, false);
  assert.match(d.courses[0].warning, /학점/);
  const r = applySchoolImport(s, d);
  assert.equal(analyze(r.state).credits, 2);
  assert.equal(
    graduationStats(r.state).major.reduce((n, m) => n + m.total, 0),
    0,
  );
  registerSchoolCourses([]);
});
test("retake duplicates preselect latest term but selecting both requires correction", () => {
  const s = ownState(),
    d = prepareSchoolImport(
      packet([course({ grade: "F", term: "20251" }), course()]),
      s,
    );
  assert.equal(d.courses.filter((r) => r.selected).length, 1);
  assert.equal(d.courses.find((r) => r.selected).grade, "A+");
  d.courses.forEach((r) => (r.selected = true));
  assert.throws(() => applySchoolImport(s, d), /한 개/);
});
test("merge keeps existing records unless update is explicitly selected; replacement removes other-credit baseline", () => {
  const s = defaultState(),
    d = prepareSchoolImport(packet([course({ grade: "A" })]), s),
    before = s.records.find((r) => r.course === "hsu-V020002").grade;
  const kept = applySchoolImport(s, d);
  assert.equal(kept.skipped, 1);
  assert.equal(
    kept.state.records.find((r) => r.course === "hsu-V020002").grade,
    before,
  );
  const updated = applySchoolImport(s, d, { updateExisting: true });
  assert.equal(updated.updated, 1);
  assert.equal(
    updated.state.records.find((r) => r.course === "hsu-V020002").grade,
    "A",
  );
  const replaced = applySchoolImport(s, d, { replaceCourses: true });
  assert.equal(replaced.state.records.length, 1);
  assert.equal(replaced.state.generalCredits, 0);
  assert.equal(s.records.length, 9);
});
test("point imports deduplicate and preserve pending totals separately", () => {
  const s = ownState(),
    p = packet(
      [],
      [
        { name: "승인", points: 10, term: "20262", status: "승인" },
        { name: "대기", points: 30, term: "20262", status: "대기" },
        { name: "승인", points: 10, term: "20262", status: "승인" },
      ],
    );
  const d = prepareSchoolImport(p, s),
    r = applySchoolImport(s, d);
  assert.equal(r.points, 2);
  assert.equal(r.pointDuplicates, 1);
  assert.equal(pointStats(r.state).total, 10);
  assert.equal(pointStats(r.state).pending, 30);
});
test("sample and missing academic term never mutate the learner state", () => {
  const s = ownState(),
    before = JSON.stringify(s),
    d = prepareSchoolImport(packet([course({ term: "" })]), s);
  assert.throws(() => applySchoolImport(s, d), /학기/);
  assert.equal(JSON.stringify(s), before);
  const sample = prepareSchoolImport(
    { ...packet([course()]), sample: true },
    s,
  );
  assert.throws(() => applySchoolImport(s, sample), /체험용/);
});
test("verified grade-table headers retain current track order and general-course sparse cells", () => {
  const r = parseSchoolTable(
    ["구분", "교과명", "교과코드", "학점", "성적", "현재트랙(변경시)"],
    [
      [
        "전선",
        "데이터베이스",
        "V020012",
        "3",
        "A0",
        "현재 : 제2트랙 제1트랙변경시(전선)",
      ],
      ["일교", "검증용 일반교양", "GEN-TEST", "2", "P"],
    ],
    "20262",
  );
  assert.equal(r.items[0].trackOrder, 2);
  assert.equal(r.items[0].category, "전선");
  assert.equal(r.items[1].category, "자율");
  assert.equal(r.items[1].term, "20262");
  const d = prepareSchoolImport(packet(r.items), {
    ...ownState(),
    track: "vr",
    secondaryTrack: "web",
  });
  assert.equal(d.courses[0].unit, "web");
});
test("calendar gaps use the sequence of studied terms and preserve school first/second track allocation", () => {
  const s = {
      ...ownState(),
      semester: 6,
      entryYear: 2022,
      track: "vr",
      secondaryTrack: "web",
    },
    d = prepareSchoolImport(
      packet([
        course({ term: "20221", trackOrder: 1 }),
        course({
          code: "V020012",
          name: "데이터베이스",
          term: "20251",
          trackOrder: 2,
        }),
      ]),
      s,
    );
  assert.equal(d.courses[0].semester, 1);
  assert.equal(d.courses[1].semester, 2);
  assert.equal(d.courses[0].unit, "vr");
  assert.equal(d.courses[1].unit, "web");
  assert.ok(d.packet.issues.some((x) => x.includes("공백")));
});
test("portal ledger numbers retain legitimate repeated same-name payments and reject reimport duplicates", () => {
  const p = parseSchoolPaste(
    "원장번호\t활동명\t포인트\t날짜\t상태\n101\t반복 상담\t+5\t2026-09-12(토) 12:00\t원장반영\n102\t반복 상담\t+5\t2026-10-12(월) 12:00\t원장반영",
    "https://hsportal.hansung.ac.kr/ko/mypage/point/1",
  );
  const s = ownState(),
    r = applySchoolImport(s, prepareSchoolImport(p, s));
  assert.equal(r.points, 2);
  assert.equal(pointStats(r.state).total, 10);
  const again = applySchoolImport(r.state, prepareSchoolImport(p, r.state));
  assert.equal(again.points, 0);
  assert.equal(pointStats(again.state).total, 10);
  assert.equal(again.pointDuplicates, 2);
});
test("school confirmed carryover reduces remaining term capacity without adding to total points", () => {
  const s = ownState(),
    raw = {
      ...packet(
        [],
        [
          {
            name: "활동",
            points: 5,
            term: "20262",
            status: "원장반영",
            ledgerKey: "1",
          },
        ],
      ),
      source: "https://hsportal.hansung.ac.kr/ko/mypage/point",
      pointCarry: { term: "20262", points: 160 },
    };
  const r = applySchoolImport(s, prepareSchoolImport(raw, s)),
    p = pointStats(r.state, "20262");
  assert.equal(p.total, 5);
  assert.equal(p.carry, 160);
  assert.equal(p.currentAvailable, 35);
});
