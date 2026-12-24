import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  analyze,
  validateState,
  JOBS,
  TRACKS,
  SKILLS,
  COURSES,
} from "../../frontend/src/domain/engine.js";
import {
  chooseCareer,
  careerRecommendations,
} from "../../frontend/src/domain/analysis/career-recommendations.js";
import { learningReport } from "../../frontend/src/domain/analysis/report.js";

const { state } = JSON.parse(
  readFileSync(
    new URL("../../data/academic/student-profile.json", import.meta.url),
    "utf8",
  ),
);
const enrollment = (primary, secondary) => ({
  primary,
  secondary,
  source: "manual",
  confirmedAt: "2026-12-01T00:00:00Z",
});
const demo = {
  ...state,
  track: "data",
  secondaryTrack: "web",
  enrollment: enrollment("data", "web"),
};
const summarize = (student) => {
  assert.ok(validateState(student));
  const result = analyze(student);
  const report = learningReport(student, result);
  return {
    직무: JOBS[student.job].name,
    현재: result.scores.join(" "),
    목표: result.target.join(" "),
    GAP: result.gaps.join(" "),
    우선보완:
      report.priorities.map((r) => r.name).join(" · ") || report.summary,
  };
};
console.log("가상 학생 ·", SKILLS.join(" / "));
console.log(learningReport(demo, analyze(demo)).highlight);
console.table(
  ["data", "ai", "frontend"].map((job) => summarize(chooseCareer(demo, job))),
);
console.log(
  "빈 기록 ·",
  summarize({ ...demo, records: [], activities: [] }).우선보완,
);

// Fixed grades and hours are synthetic. Do not infer actual degree eligibility.
const samples = [
  ["data", "web"],
  ["ai", "data"],
  ["management", "web"],
  ["visualdesign", "web"],
  ["historycontent", "web"],
];
console.table(
  samples.map(([primary, secondary]) => {
    const job = Object.keys(JOBS).find((id) =>
      JOBS[id].tracks.includes(primary),
    );
    const records = COURSES.filter(
      (c) =>
        c.official &&
        c.offerings?.some((o) => o.unit === primary && o.term === "20261"),
    )
      .slice(0, 3)
      .map((c, i) => ({
        id: "demo-" + i,
        course: c.id,
        unit: primary,
        grade: ["A", "B+", "A+"][i],
        semester: 3,
        hours: 30,
      }));
    assert.equal(records.length, 3, primary);
    const s = {
      ...demo,
      homeUnit: TRACKS[primary].faculty,
      track: primary,
      secondaryTrack: secondary,
      enrollment: enrollment(primary, secondary),
      job,
      records,
    };
    return { 표본: TRACKS[primary].name, ...summarize(s) };
  }),
);
const coverage = {};
for (const track of Object.keys(TRACKS).filter(
  (k) => !k.startsWith("existing-"),
)) {
  const first = careerRecommendations({
    ...state,
    semester: 1,
    records: [],
    track,
    secondaryTrack: "auto",
  })[0];
  const basis = first?.level ?? "missing";
  coverage[basis] = (coverage[basis] ?? 0) + 1;
}
console.log("1학년 단일 관심 트랙 기준 직무 연결", coverage);
