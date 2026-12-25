import { test } from "node:test";
import assert from "node:assert/strict";
import {
  COURSES,
  JOBS,
  TRACKS,
  courseMap,
  membership,
  activitySemester,
  defaultState,
  validateState,
  analyze,
  recommend,
  projected,
} from "../src/domain/engine.js";
import { OFFICIAL } from "../src/data/official-data.js";
import { LEGACY_DATA } from "../src/data/legacy-data.js";
import {
  currentAcademicTerm,
  pointStats,
  pointPlan,
  graduationStats,
  parsePointImport,
  mergePointEntries,
} from "../src/domain/academic/academic.js";

const officialTracks = Object.keys(TRACKS).filter(
  (id) => TRACKS[id].kind === "트랙" && !TRACKS[id].legacy,
);
const empty = () => ({
  ...defaultState(),
  records: [],
  activities: [],
  generalCredits: 0,
});

test("official catalog covers 40 current tracks, separately labels old tracks, and keeps source provenance", () => {
  assert.equal(officialTracks.length, 40);
  assert.equal(Object.values(TRACKS).filter((t) => t.legacy).length, 16);
  assert.equal(Object.keys(TRACKS).length, 82);
  assert.equal(
    new Set(OFFICIAL.courses.map((c) => c.code)).size,
    OFFICIAL.courses.length,
  );
  for (const id of officialTracks) {
    const d = OFFICIAL.units[id];
    assert.ok(d.review.summary.length > 20, id);
    assert.ok(d.review.graduation.length, id);
    assert.ok(d.courseCount > 0, id);
  }
  for (const c of OFFICIAL.courses) {
    assert.ok(c.official && !c.example && !c.legacy);
    assert.ok(c.credits > 0 && c.credits <= 10);
    assert.ok(c.source.startsWith("https://"));
    assert.ok(c.memberships.length > 0);
    for (const m of c.memberships) {
      assert.ok(TRACKS[m.unit]);
      assert.ok(m.year >= 1 && m.year <= 4);
      assert.ok([0, 1, 2].includes(m.semester));
      assert.match(m.source, /hansung\.ac\.kr/);
    }
  }
  for (const j of Object.values(JOBS))
    for (const id of j.tracks) assert.ok(TRACKS[id]);
});
test("real demo records validate and credit, GPA and hours calculations remain correct", () => {
  const s = defaultState(),
    a = analyze(s);
  assert.ok(validateState(s));
  assert.equal(s.records.length, 9);
  assert.ok(s.records.every((r) => courseMap.get(r.course).official));
  assert.equal(a.majorCredits, 27);
  assert.equal(a.credits, 54);
  assert.equal(a.totalHours, 286);
  assert.ok(Math.abs(a.gpa - 35.5 / 9) < 1e-10);
});
test("roadmaps across current tracks respect unit membership, recommended semester, credit cap, and no duplicate credit", () => {
  for (const track of officialTracks)
    for (const semester of [1, 4, 8])
      for (const creditLimit of [6, 12, 18]) {
        const s = { ...empty(), track, semester, creditLimit },
          p = recommend(s),
          seen = new Set();
        assert.equal(p.terms.length, 9 - semester);
        assert.notEqual(p.primary, p.secondary);
        for (const t of p.terms) {
          let total = 0;
          for (const id of t.courses) {
            const c = courseMap.get(id),
              u = t.units[id],
              m = membership(c, u);
            assert.ok(c.official && !c.legacy);
            assert.ok(c.units.includes(u));
            assert.ok([p.primary, p.secondary].includes(u));
            assert.ok(!seen.has(id), "course must have one allocation");
            seen.add(id);
            assert.ok(m.year <= Math.ceil(t.semester / 2));
            assert.ok(!m.semester || m.semester === (t.semester % 2 ? 1 : 2));
            total += c.credits;
          }
          assert.equal(total, t.credits);
          assert.ok(total <= creditLimit);
        }
        assert.equal(
          p.totalCredits,
          p.terms.reduce((sum, t) => sum + t.credits, 0),
        );
      }
});
test("all job choices generate finite readiness and use actual official courses", () => {
  for (const job of Object.keys(JOBS)) {
    const s = { ...empty(), job },
      p = recommend(s),
      a = analyze(s),
      f = projected(s, p);
    assert.equal(a.readiness, 0);
    assert.ok(f.readiness >= 0 && f.readiness <= 100);
    assert.ok(
      p.terms
        .flatMap((t) => t.courses)
        .every((id) => courseMap.get(id).official),
    );
  }
});
test("learning history changes competencies and removes a passed course from future recommendations", () => {
  const s = empty(),
    before = analyze(s),
    plan = recommend(s),
    term = plan.terms.find((t) => t.courses.length),
    id = term.courses[0],
    c = courseMap.get(id);
  s.records.push({
    id: "record",
    course: id,
    unit: term.units[id],
    grade: "A",
    semester: 4,
    hours: 25,
  });
  assert.ok(analyze(s).scores.some((v, i) => v > before.scores[i]));
  assert.equal(analyze(s).credits, c.credits);
  assert.ok(
    !recommend(s)
      .terms.flatMap((t) => t.courses)
      .includes(id),
  );
  s.records[0].grade = "F";
  assert.equal(analyze(s).credits, 0);
  assert.ok(
    recommend(s)
      .terms.flatMap((t) => t.courses)
      .includes(id),
  );
});
test("cross-listed passed course is credited to exactly one selected unit", () => {
  const c = OFFICIAL.courses.find(
      (c) => c.units.includes("data") && c.units.includes("web"),
    ),
    s = { ...empty(), track: "data", secondaryTrack: "web" };
  s.records = [
    {
      id: "shared",
      course: c.id,
      unit: "web",
      category: "전선",
      grade: "A",
      semester: 2,
      hours: 20,
    },
  ];
  const g = graduationStats(s);
  assert.equal(g.major.find((m) => m.unit === "data").total, 0);
  assert.equal(g.major.find((m) => m.unit === "web").total, c.credits);
  const plan = recommend(s);
  assert.ok(!plan.terms.flatMap((t) => t.courses).includes(c.id));
});
test("capstone alternatives are not both forced, and a completed one satisfies the planning group", () => {
  const s = {
      ...empty(),
      semester: 7,
      creditLimit: 18,
      track: "semiconductor",
      secondaryTrack: "data",
    },
    p = recommend(s);
  const caps = p.terms
    .flatMap((t) => t.courses)
    .map((id) => courseMap.get(id))
    .filter(
      (c) =>
        c.units.includes("semiconductor") &&
        /시스템반도체캡스톤|SoC캡스톤/.test(c.name),
    );
  assert.equal(caps.length, 1);
  s.records = [
    {
      id: "cap",
      course: caps[0].id,
      unit: "semiconductor",
      grade: "A",
      semester: 7,
      hours: 30,
    },
  ];
  assert.equal(
    recommend(s)
      .terms.flatMap((t) => t.courses)
      .map((id) => courseMap.get(id))
      .filter(
        (c) =>
          c.units.includes("semiconductor") &&
          /시스템반도체캡스톤|SoC캡스톤/.test(c.name),
      ).length,
    0,
  );
});
test("old demo imports are retained but excluded from official unit graduation credits and new plans", () => {
  const c = LEGACY_DATA.courses[0],
    s = { ...empty(), version: 2 };
  s.records = [{ id: "old", course: c.id, grade: "A", semester: 1, hours: 20 }];
  assert.ok(validateState(s));
  const g = graduationStats(s);
  assert.equal(g.legacyRecords, 1);
  assert.equal(
    g.major.reduce((n, m) => n + m.total, 0),
    0,
  );
  assert.ok(
    recommend(s)
      .terms.flatMap((t) => t.courses)
      .every((id) => !courseMap.get(id).legacy),
  );
});
test("imports reject invalid references, point ledgers, unit allocations and duplicate records", () => {
  for (const mutate of [
    (s) => s.records.push({ ...s.records[0] }),
    (s) => (s.records[0].unit = "fashionmarketing"),
    (s) => (s.records[0].hours = -1),
    (s) => (s.records[0].course = "missing"),
    (s) => (s.records[0].category = "unsafe"),
    (s) => (s.job = "missing"),
    (s) => (s.semester = 0),
    (s) =>
      (s.pointEntries = [
        { id: "x", name: "x", points: -1, term: "20262", approved: true },
      ]),
    (s) => (s.checked = ["missing"]),
  ]) {
    const s = defaultState();
    mutate(s);
    assert.equal(validateState(s), false);
  }
});
test("saved official plans survive JSON round trip", () => {
  const s = defaultState(),
    p = recommend(s);
  s.savedPlans = [
    {
      ...p,
      id: "saved",
      job: s.job,
      track: s.track,
      creditLimit: s.creditLimit,
      created: new Date().toISOString(),
      label: "실제 과목 로드맵",
      readiness: analyze(s).readiness,
      forecast: projected(s, p).readiness,
    },
  ];
  assert.ok(validateState(JSON.parse(JSON.stringify(s))));
});
test("limited final semester exposes missing credit instead of claiming a complete degree plan", () => {
  const s = { ...empty(), semester: 8, creditLimit: 6 },
    p = recommend(s);
  assert.equal(p.terms.length, 1);
  assert.ok(p.totalCredits <= 6);
  assert.ok(p.shortfalls.length);
  assert.ok(p.remaining.length);
});
test("academic term uses Korea time and January/February belong to prior academic year", () => {
  assert.equal(currentAcademicTerm(new Date("2027-02-28T14:59:00Z")), "20262");
  assert.equal(currentAcademicTerm(new Date("2027-02-28T15:00:00Z")), "20271");
  assert.equal(activitySemester("2027-01-15", 4, new Date(2026, 11, 1)), 4);
});
test("points aggregate approved entries only, apply transfer target, and do not silently clip or carry", () => {
  const s = {
    ...empty(),
    pointBaseline: 100,
    pointEntries: [
      { id: "a", name: "승인", term: "20262", points: 150, approved: true },
      { id: "b", name: "승인2", term: "20262", points: 100, approved: true },
      { id: "c", name: "대기", term: "20262", points: 80, approved: false },
    ],
  };
  let p = pointStats(s, "20262");
  assert.equal(p.total, 350);
  assert.equal(p.pending, 80);
  assert.equal(p.remaining, 450);
  assert.equal(p.currentAvailable, 0);
  assert.equal(p.overLimit.length, 1);
  assert.equal(p.byTerm["20271"], undefined);
  s.entryType = "transfer";
  assert.equal(pointStats(s, "20262").remaining, 50);
  s.entryYear = 2015;
  assert.equal(pointStats(s, "20262").required, 0);
});
test("seventh semester sums approved fractions before adding the baseline", () => {
  const s = {
    ...empty(),
    semester: 7,
    pointBaseline: 600,
    pointEntries: [0.3, 0.8, 0.9].map((points) => ({
      id: "p" + points, name: "activity", points, term: "20251", approved: true,
    })),
  };
  assert.equal(pointStats(s).total, 602);
  assert.equal(pointPlan(s).terms[0].target, 99);
});
test("eighth semester allows 400-point reference cap and excess demand remains visible", () => {
  const s = { ...empty(), semester: 8 },
    p = pointStats(s, "20262");
  assert.equal(p.currentCap, 400);
  const pp = pointPlan(s);
  assert.equal(pp.terms[0].target, 400);
  assert.equal(pp.unplanned, 400);
  const fractional = pointPlan({ ...s, pointBaseline: 799.5 });
  assert.equal(fractional.terms[0].target, 0.5);
  assert.equal(fractional.unplanned, 0);
});
test("CSV/TSV imports handle quotes, BOM, Korean headers, status and deduplication", () => {
  const rows = parsePointImport(
    '\uFEFF활동명,포인트,학기,승인여부\r\n"상담, 진로",10,20262,승인\r\n참여,20,20262,대기\r\n"상담, 진로",10,20262,승인',
  );
  const merged = mergePointEntries([], rows);
  assert.equal(merged.added, 2);
  assert.equal(merged.duplicates, 1);
  assert.equal(
    pointStats({ ...empty(), pointEntries: merged.entries }).total,
    10,
  );
  const tsv = parsePointImport(
    "프로그램명\t포인트\t학년도\t학기\t상태\n튜터링\t30\t2026\t2\t이수완료",
  );
  assert.equal(tsv[0].term, "20262");
  assert.ok(tsv[0].approved);
  for (const text of [
    "활동명,포인트,학기\nx,-1,20262",
    "활동명,포인트,학기\nx,201,20262",
    "활동명,포인트,학기\nx,10,20263",
    '활동명,포인트,학기\n"x,10,20262',
  ])
    assert.throws(() => parsePointImport(text));
});
