import {
  FIELDS,
  JOBS,
  TRACKS,
  courseMap,
  gradeValue,
  passedGrade,
} from "../core.js";
import { courseExperience } from "./experience.js";
export function analyze(s) {
  let raw = [0, 0, 0, 0, 0],
    hours = Array(Object.keys(FIELDS).length).fill(0),
    credits = 0,
    gradeSum = 0;
  const completed = new Set();
  for (const r of s.records) {
    const c = courseMap.get(r.course);
    if (!c) continue;
    const g = gradeValue(r.grade);
    if (passedGrade(r.grade)) {
      credits += c.credits;
      completed.add(c.id);
    }
    gradeSum += g * c.credits;
    const weight = g / 4.5;
    c.skills.forEach((v, i) => (raw[i] += v * weight));
    const idx = Object.keys(FIELDS).indexOf(c.track);
    if (idx >= 0) hours[idx] += r.hours;
  }
  for (const a of s.activities) {
    // Activity hours belong to replay only. Job scores use coursework.
    const idx = Object.keys(FIELDS).indexOf(a.track);
    if (idx >= 0) hours[idx] += a.hours;
  }
  const scores = raw.map((v) => Math.round(100 * (1 - Math.exp(-v / 145))));
  const target = JOBS[s.job].target;
  const gaps = target.map((v, i) => Math.max(0, v - scores[i]));
  const readiness = Math.round(
    (target.reduce((sum, v, i) => sum + Math.min(1, scores[i] / v), 0) / 5) *
      100,
  );
  const strongest = scores.indexOf(Math.max(...scores));
  const need = gaps.indexOf(Math.max(...gaps));
  const totalCourseCredits = s.records
    .filter((r) => !["P", "NP"].includes(r.grade))
    .reduce((sum, r) => sum + (courseMap.get(r.course)?.credits || 0), 0);
  const tracks = Object.entries(TRACKS)
    .map(([id, t]) => ({
      id,
      ...t,
      fit: Math.min(
        98,
        Math.round(
          (t.skills.reduce((sum, i) => sum + scores[i], 0) / 2) * 0.55 +
            (JOBS[s.job].tracks.includes(id) ? 37 : 15),
        ),
      ),
      priority: t.skills.reduce((sum, i) => sum + gaps[i], 0),
    }))
    .sort((a, b) => b.fit - a.fit);
  return {
    scores,
    target,
    gaps,
    readiness,
    strongest,
    need,
    hours,
    credits: credits + s.generalCredits,
    majorCredits: credits,
    gpa: totalCourseCredits ? gradeSum / totalCourseCredits : 0,
    completed,
    experience: courseExperience(completed),
    tracks,
    totalHours:
      s.records.reduce((sum, r) => sum + r.hours, 0) +
      s.activities.reduce((sum, a) => sum + a.hours, 0),
  };
}
export function projected(s, plan) {
  const copy = JSON.parse(JSON.stringify(s));
  const seen = new Set(
    copy.records.filter((r) => passedGrade(r.grade)).map((r) => r.course),
  );
  for (const t of plan.terms)
    for (const id of t.courses)
      if (!seen.has(id)) {
        copy.records = copy.records.filter((r) => r.course !== id);
        copy.records.push({
          id: `p-${id}`,
          course: id,
          grade: "B+",
          semester: t.semester,
          hours: 30,
          unit: t.units?.[id] || courseMap.get(id)?.unit,
        });
        seen.add(id);
      }
  return analyze(copy);
}
