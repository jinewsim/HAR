import { test } from "node:test";
import { review } from "../../pipeline/analysis/review.mjs";
import assert from "node:assert/strict";

test("AI suggestions preserve total and abstain on missing or conflicting hours", () => {
  const rows = review();
  assert.equal(rows.length, 15);
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  for (const row of rows) {
    assert.equal(row.humanReviewed, false);
    assert.equal(sum(row.proposed), sum(row.baseline));
    assert.ok(
      row.proposed.every(
        (n, i) =>
          Number.isInteger(n) &&
          n >= 0 &&
          n <= 40 &&
          Math.abs(n - row.baseline[i]) <= 4,
      ),
    );
    if (row.hours.includes(null)) assert.deepEqual(row.proposed, row.baseline);
  }
  assert.ok(rows.some((r) => r.proposed.some((n, i) => n !== r.baseline[i])));
});
import { readFileSync } from "node:fs";
import {
  analyze,
  projected,
  recommend,
  validateState,
  JOBS,
  SKILLS,
  TRACKS,
} from "../src/domain/engine.js";
import { learningReport } from "../src/domain/analysis/report.js";
import { CAREER_DATA, COURSE_AREAS } from "../src/data/official-data.js";
import {
  courseExperience,
  detailedRole,
  setConfirmedRole,
  explorationUnits,
  roleExperience,
  roleOptions,
} from "../src/domain/analysis/experience.js";
import {
  careerRecommendations,
  careerTrackBasis,
  chooseCareer,
} from "../src/domain/analysis/career-recommendations.js";
import { audit } from "../../pipeline/analysis/candidates.mjs";
import {
  checkPathways,
  sourceIndex,
} from "../../pipeline/analysis/integration-review.mjs";
import { topAreas } from "../../pipeline/analysis/role-ranking.mjs";
import { savePlan, planSummary } from "../src/view/saved-plans.js";
import { publicRoadmapPayload } from "../src/domain/recommendation/public-roadmaps.js";
import { allowsSingleMajor } from "../src/domain/student-context.js";
const load = (path) =>
  JSON.parse(
    readFileSync(new URL("../../data/" + path, import.meta.url), "utf8"),
  );
const { state } = load("academic/student-profile.json");
const report = (s) => learningReport(s, analyze(s));

test("work24 ranks by equal occupation weight, breaking ties in catalogue order", () => {
  const areas = load("analysis/course-areas.json").areas;
  const row = (a, b) =>
    new Map(areas.map((name, i) => [name, i === 31 ? a : i === 32 ? b : 0]));
  const rows = [row(100, 60), row(0, 60)];
  const expected = [areas[32], areas[31], ...areas.slice(0, 6)];
  assert.deepEqual(topAreas(areas, rows), expected);
  assert.deepEqual(topAreas(areas, rows.reverse()), expected);
  assert.throws(() => topAreas(areas, []));
  assert.throws(() => topAreas(areas, [new Map()]));
  for (const invalid of [NaN, 101, -1, null])
    assert.throws(() => topAreas(areas, [row(invalid, 10)]));
});

test("source review checks term, code and title and omits syllabus text", () => {
  const c = { id: "sample", code: "X", name: "자료 구조" };
  const matching = { ...c, name: "자료구조(상상더학기)", term: "20261" };
  const plans = [
    matching,
    matching,
    { ...matching, term: "20252" },
    { ...matching, name: "다른 과목", term: "20262" },
    { ...matching, code: "Y", term: "20262" },
  ];
  const index = (comments) => sourceIndex([c], plans, comments).get(c.id);
  assert.deepEqual(index([{ ...c, text: "자료구조" }]), {
    terms: ["20261"],
    comment: false,
  });
  assert.deepEqual(index([{ ...c, text: "", en: "sample content" }]), {
    terms: ["20261"],
    comment: true,
  });
});

test("all indirect curricula are traceable and self-designed majors have no fixed role", () => {
  const { unlinked } = audit({
    ...load("hansung-official.json"),
    tracks: TRACKS,
    jobs: JOBS,
  });
  const rows = checkPathways(unlinked);
  assert.equal(rows.length, 29);
  assert.deepEqual(
    rows.filter((x) => !x.roles.length).map((x) => x.track),
    ["selfdesigned"],
  );
  for (const row of rows) {
    assert.ok(row.source && row.basis && row.goals.length, row.track);
    assert.ok(["faculty", "field"].includes(row.level));
    assert.ok(row.roles.every((id) => detailedRole(id)));
    assert.ok(row.overlap.every((id) => row.roles.includes(id)));
  }
});

test("confirmed roles survive reload and saved snapshots independently of preview and public sharing", () => {
  const student = { ...load("academic/demo/it.json").state, job: "ai" };
  const roadmap = recommend(student);
  const advice = {
    roadmap,
    analysis: analyze(student),
    projection: projected(student, roadmap),
  };
  assert.deepEqual(roleOptions(student, explorationUnits(student)).candidates, [
    "ml",
    "ais",
  ]);
  assert.ok(
    !Object.hasOwn(savePlan(student, advice).savedPlans.at(-1), "roleId"),
  );
  for (const role of CAREER_DATA.roles) {
    const saved = JSON.parse(
      JSON.stringify(setConfirmedRole(student, role.id)),
    );
    assert.equal(detailedRole(saved.roleId), role);
    assert.equal(validateState(saved), true);
  }
  assert.throws(() => setConfirmedRole(student, "unknown"));
  assert.ok(!Object.hasOwn(student, "roleId"));
  const confirmed = setConfirmedRole(student, "ais");
  roleExperience(advice.analysis.experience, detailedRole("ml"));
  assert.equal(confirmed.roleId, "ais");
  assert.deepEqual(recommend(confirmed), roadmap);
  const first = savePlan(confirmed, advice);
  const second = savePlan(setConfirmedRole(first, "ml"), advice);
  const cleared = setConfirmedRole(second);
  assert.equal(validateState(cleared), true);
  assert.equal(cleared.job, "ai");
  assert.ok(!Object.hasOwn(cleared, "roleId"));
  assert.deepEqual(
    cleared.savedPlans.slice(-2).map((p) => p.roleId),
    ["ais", "ml"],
  );
  const plan = cleared.savedPlans.at(-1);
  assert.ok(planSummary(plan).includes(detailedRole("ml").name));
  assert.ok(
    !Object.hasOwn(
      publicRoadmapPayload(plan, { title: "demo", summary: "" }),
      "roleId",
    ),
  );
});

test("a single major supplies only one unit to exploration, career scoring and plan summaries", () => {
  const base = load("academic/demo/it.json").state;
  const singles = Object.keys(TRACKS).filter(allowsSingleMajor);
  assert.equal(singles.length, 26);
  for (const id of singles) {
    const s = {
      ...base,
      enrollment: { ...base.enrollment, primary: id, secondary: id },
    };
    assert.deepEqual(explorationUnits(s), [id]);
    assert.deepEqual(careerTrackBasis(s).tracks, [id]);
    for (const job of careerRecommendations(s))
      assert.deepEqual(job.linked, [id]);
    assert.equal(
      planSummary({ job: s.job, primary: id, secondary: id }).split(
        TRACKS[id].name,
      ).length,
      2,
    );
  }
});

test("experience uses passed courses once, separates secondary evidence and holds uncertain records", () => {
  const records = ["P", "A", "NP", "F"].map((grade, i) => ({
    ...state.records[i],
    course: i < 2 ? "hsu-V020004" : state.records[i + 1].course,
    grade,
  }));
  const experience = analyze({ ...state, records }).experience;
  assert.deepEqual(experience, {
    primary: { "컴퓨터와 전자공학": ["hsu-V020004"] },
    secondary: { "산수와 수학": ["hsu-V020004"] },
    held: [],
  });
  const role = {
    inGap: true,
    areas: ["산수와 수학", "컴퓨터와 전자공학", "영어"],
  };
  const summary = roleExperience(experience, role);
  assert.deepEqual(
    summary.rows.map((row) => row.stage),
    ["접함", "이수", "미확인"],
  );
  assert.equal(summary.covered, 1);
  assert.deepEqual(summary.missing, ["영어"]);
  const both = courseExperience(["hsu-V020004", "hsu-V020006"]);
  assert.equal(roleExperience(both, role).rows[0].stage, "이수");
  const held = Object.entries(load("analysis/course-areas.json").courses)
    .filter(
      ([, c]) =>
        c.status === "on_hold" || (c.confidence === "low" && !c.reviewed),
    )
    .map(([id]) => id);
  assert.equal(Object.keys(COURSE_AREAS).length + held.length, 1123);
  assert.deepEqual(courseExperience([...held, "school-1"]).held, [
    ...held,
    "school-1",
  ]);
  assert.equal(roleExperience(experience, { ...role, inGap: false }), null);
  assert.equal(roleExperience(experience, { inGap: true }), null);
});

test("pending classifications only hold affected areas and planned courses never count as completed", () => {
  const source = load("analysis/course-areas.json").courses;
  const pending = Object.keys(source).filter(
    (id) => source[id].confidence === "low" && !source[id].reviewed,
  );
  assert.deepEqual(pending.sort(), [
    "hsu-CTS0015",
    "hsu-P017011",
    "hsu-R01E001",
    "hsu-V020035",
    "hsu-W030040",
  ]);
  assert.deepEqual(courseExperience(["hsu-T022002"]), {
    primary: { "의사소통과 미디어": ["hsu-T022002"] },
    secondary: {},
    held: [],
  });
  for (const id of pending) {
    const role = {
      id: "sample",
      inGap: true,
      areas: [source[id].primary, ...source[id].secondary],
    };
    const r = roleExperience(courseExperience([id]), role);
    assert.equal(r.held, role.areas.length);
    assert.equal(r.total, 0);
    assert.deepEqual(r.missing, []);
  }
  const done = "hsu-V020004",
    next = "hsu-V020006";
  const role = {
    id: "sample",
    inGap: true,
    areas: [COURSE_AREAS[next][0], COURSE_AREAS[done][0], "영어"],
  };
  const r = roleExperience(courseExperience([done, "unknown"]), role, [
    { semester: 5, courses: [done, next, next, ...pending] },
  ]);
  assert.equal(r.total, 3);
  assert.equal(r.covered, 1);
  assert.deepEqual(
    r.rows.flatMap((row) => row.next),
    [{ id: next, semester: 5 }],
  );
  assert.deepEqual(r.missing, ["영어"]);
});

test("six demo profiles keep job and roadmap intact across all detailed roles", () => {
  const roles = CAREER_DATA.roles.filter((role) => role.inGap);
  assert.equal(roles.length, 86);
  const configured = roles.some((role) => role.areas);
  for (const name of [
    "business",
    "design",
    "freshman",
    "it",
    "junior",
    "senior",
  ]) {
    const { state: s } = load("academic/demo/" + name + ".json");
    const experience = analyze(s).experience,
      { terms } = recommend(s);
    const before = structuredClone({ experience, terms, job: s.job });
    for (const role of roles) {
      const r = roleExperience(experience, role, terms);
      if (!configured) {
        assert.equal(r, null);
        continue;
      }
      assert.equal(r.roleId, role.id);
      assert.equal(r.total + r.held, 8);
      assert.deepEqual(
        r.rows.map((row) => row.name),
        role.areas,
      );
      assert.equal(
        r.covered,
        role.areas.filter((area) => experience.primary[area]?.length).length,
      );
      for (const row of r.rows)
        for (const { id, semester } of row.next) {
          assert.ok(
            terms.some(
              (t) => t.semester === semester && t.courses.includes(id),
            ),
          );
          assert.equal(COURSE_AREAS[id][0], row.name);
          assert.ok(!experience.primary[row.name]?.includes(id));
        }
    }
    assert.deepEqual({ experience, terms, job: s.job }, before);
  }
});

test("exploration respects admission type and separates legacy jobs from 87 roles", () => {
  const first = {
    ...state,
    semester: 1,
    track: "auto",
    secondaryTrack: "auto",
  };
  const units = (homeUnit) => explorationUnits({ ...first, homeUnit });
  assert.equal(units("IT공과대학").length, 10);
  assert.equal(units("ICT디자인학부").length, 7);
  assert.deepEqual(units("AI응용학과"), ["ai"]);
  const fixed = careerRecommendations({ ...state, homeUnit: "AI응용학과" });
  assert.ok(fixed.some((job) => job.id === "ai" && job.linked.includes("ai")));
  assert.deepEqual(explorationUnits({ ...state, homeUnit: "AI응용학과" }), [
    "ai",
  ]);
  const free = units("상상력인재학부");
  assert.ok(free.includes("selfdesigned") && free.includes("ai"));
  assert.ok(
    free.every(
      (id) =>
        !TRACKS[id].special &&
        !TRACKS[id].secondOnly &&
        TRACKS[id].faculty !== "예술학부",
    ),
  );
  const options = roleOptions({ ...state, job: "ai" }, ["ai"]);
  assert.deepEqual(options.candidates, ["ml", "ais"]);
  assert.deepEqual(
    new Set(options.related.map((r) => r.id)),
    new Set(["ml", "ais", "data"]),
  );
  assert.equal(CAREER_DATA.roles.filter((role) => role.inGap).length, 86);
  assert.equal(CAREER_DATA.roles.find((r) => r.id === "start").inGap, false);
  assert.equal(Object.keys(CAREER_DATA.pathways).length, 66);
  assert.deepEqual(
    new Set(Object.values(CAREER_DATA.pathways).flat()),
    new Set(CAREER_DATA.roles.map((r) => r.id)),
  );
  for (const id of [
    "data",
    "ai",
    "management",
    "visualdesign",
    "historycontent",
  ]) {
    assert.ok(roleOptions(state, [id]).related.length);
  }
});

test("12/24 demo: two career changes preserve the student's evidence and enrolled pair", () => {
  let s = {
    ...state,
    enrollment: {
      primary: "data",
      secondary: "web",
      source: "manual",
      confirmedAt: "2026-12-01T00:00:00Z",
    },
  };
  const original = structuredClone(s);
  for (const [id, gaps] of [
    ["data", [0, 55, 0, 27, 47]],
    ["ai", [14, 47, 19, 25, 47]],
    ["frontend", [14, 15, 0, 53, 52]],
  ]) {
    s = chooseCareer(s, id);
    assert.ok(validateState(s));
    assert.deepEqual(s, { ...original, job: id });
    const a = analyze(s);
    assert.deepEqual(a.scores, [76, 35, 76, 35, 28]);
    assert.deepEqual(a.gaps, gaps);
    const r = report(s);
    assert.equal(r.count, 9);
    assert.deepEqual(
      r.strengths.map((row) => row.name),
      [SKILLS[0], SKILLS[2]],
    );
    assert.equal(r.priorities.length, id === "ai" ? 2 : 1);
    assert.ok(r.rows.every((row) => row.evidence.length === 2));
    assert.deepEqual(
      r.terms.map((t) => t.cumulative),
      [66, 98, 268, 286],
    );
  }
});
test("empty, P/NP, F, limited evidence and met targets avoid fabricated priorities", () => {
  for (const records of [
    [],
    state.records
      .slice(0, 3)
      .map((r, i) => ({ ...r, grade: ["P", "NP", "F"][i] })),
  ]) {
    const r = report({ ...state, records });
    assert.equal(r.status, "noEvidence");
    assert.deepEqual(r.priorities, []);
    assert.deepEqual(r.strengths, []);
  }
  for (let count of [1, 2])
    assert.equal(
      report({ ...state, records: state.records.slice(0, count) }).status,
      "limited",
    );
  const r = learningReport(state, { ...analyze(state), gaps: [0, 0, 0, 0, 0] });
  assert.deepEqual(r.priorities, []);
  assert.match(r.summary, /도달/);
  assert.equal(validateState({ ...state, job: "unknown" }), false);
});
test("replay separates undated activity hours and keeps all tied peaks", () => {
  const activity = { name: "캡스톤", hours: 8, skills: [0, 0, 0, 0, 20] };
  const s = {
    ...state,
    records: [],
    activities: [
      activity,
      { ...activity, semester: 1 },
      { ...activity, semester: 2 },
    ],
  };
  const r = report(s);
  assert.equal(r.undatedHours, 8);
  assert.equal(
    r.terms.at(-1).cumulative + r.undatedHours,
    analyze(s).totalHours,
  );
  assert.match(r.highlight, /1학년 1학기.*1학년 2학기/);
  assert.equal(r.rows[0].sourceCount, 0);
  assert.equal(r.rows[4].sourceCount, 0);
  assert.equal(r.status, "noEvidence");
  assert.deepEqual(analyze(s).scores, [0, 0, 0, 0, 0]);
  const mixed = analyze({ ...state, activities: s.activities });
  for (const key of ["scores", "gaps", "readiness", "tracks"])
    assert.deepEqual(mixed[key], analyze(state)[key]);
});
test("all job targets are valid and every active curriculum gets a traceable career basis", () => {
  for (const job of Object.values(JOBS)) {
    assert.equal(job.target.length, 5);
    assert.ok(
      job.target.every((n) => Number.isInteger(n) && n > 0 && n <= 100),
    );
  }
  const current = Object.keys(TRACKS).filter(
    (id) => !id.startsWith("existing-"),
  );
  for (const track of current) {
    const jobs = careerRecommendations({
      ...state,
      semester: 1,
      track,
      secondaryTrack: "auto",
      records: [],
    });
    const direct = Object.values(JOBS).some((j) => j.tracks.includes(track));
    assert.ok(jobs.length > 0, track);
    assert.ok(
      jobs.every((j) => j.reason.length > 0 && j.linked.includes(track)),
    );
    assert.equal(
      jobs.some((j) => j.level === "direct"),
      direct,
    );
  }
});
test("review candidates preserve weight budgets and cover five sample curricula", () => {
  const d = load("hansung-official.json");
  const r = audit({ ...d, tracks: TRACKS, jobs: JOBS });
  assert.equal(r.courses.length, d.courses.length);
  assert.equal(r.samples.length, 5);
  for (const sample of r.samples) assert.ok(sample.matched > 0, sample.unit);
  for (const c of r.courses) {
    assert.equal(c.weights.length, 5);
    assert.ok(
      c.weights.every((w) => Number.isInteger(w) && w >= 0 && w <= 40),
      c.id,
    );
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    assert.equal(sum(c.baseline), sum(c.weights));
    if (c.method === "baseline") assert.deepEqual(c.weights, c.baseline);
  }
});
