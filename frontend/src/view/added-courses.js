// 학생이 직접 로드맵에 넣은 과목. 추천 계산은 그대로 두고, 나온 계획 뒤에 덧붙인다.
import {
  COURSES,
  courseMap,
  membership,
  passedGrade,
} from "../domain/engine.js";
import { planning } from "../domain/academic/academic-plan.js";
import { nameKey } from "./records.js";

const list = (state) => {
  const added = planning(state).added;
  return Array.isArray(added) ? added : [];
};
export const isAdded = (state, id) => list(state).some((x) => x.course === id);
/* 과목이 열리는 학기(1·2). 자료에 학기가 없으면 두 학기 모두로 본다. */
export function seasonsOf(course, unit) {
  const found = [
    ...new Set(
      (course.memberships || [])
        .filter((m) => m.unit === unit && m.semester)
        .map((m) => m.semester),
    ),
  ].sort();
  return found.length ? found : [1, 2];
}
/* 넣을 수 있는 가장 이른 학기. 권장 학년이 되고, 과목이 열리고, 최대 학점이 남은 학기여야 한다. */
export function openSemester(course, unit, terms, creditLimit) {
  const year = membership(course, unit)?.year || 1,
    seasons = seasonsOf(course, unit);
  return (
    terms.find(
      (t) =>
        Math.ceil(t.semester / 2) >= year &&
        seasons.includes(t.semester % 2 ? 1 : 2) &&
        t.credits + course.credits <= creditLimit,
    )?.semester ?? null
  );
}
/* 이미 들었거나 계획에 있는 과목. 번호가 달라도 이름이 같으면 같은 과목으로 본다. */
export function takenNames(state, plan) {
  return new Set(
    [
      ...state.records.filter((r) => passedGrade(r.grade)).map((r) => r.course),
      ...plan.terms.flatMap((t) => t.courses),
    ].map((id) => nameKey(courseMap.get(id)?.name)),
  );
}
export function withAdded(state, plan) {
  const mine = list(state).filter(
    (x) =>
      courseMap.get(x?.course)?.units?.includes(x.unit) &&
      [plan.primary, plan.secondary].includes(x.unit),
  );
  if (!mine.length) return plan;
  const terms = plan.terms.map((t) => ({
      ...t,
      courses: [...t.courses],
      units: { ...t.units },
    })),
    next = { ...plan, terms, allocation: { ...plan.allocation } };
  for (const { course: id, unit, semester } of mine) {
    const course = courseMap.get(id);
    if (takenNames(state, next).has(nameKey(course.name))) continue;
    // 넣어 둔 학기가 지났으면 다음에 열리는 학기로 옮긴다.
    const term = terms.find(
      (t) =>
        t.semester ===
        (semester >= state.semester
          ? semester
          : openSemester(course, unit, terms, state.creditLimit)),
    );
    if (!term) continue;
    term.courses.push(id);
    term.units[id] = unit;
    term.credits += course.credits;
    next.allocation[id] = unit;
    next.totalCredits += course.credits;
  }
  next.remaining = plan.remaining.filter((id) => !next.allocation[id]);
  next.shortfalls = plan.shortfalls
    .map((s) => ({
      ...s,
      credits:
        s.credits -
        mine
          .filter((x) => x.unit === s.unit && next.allocation[x.course])
          .reduce((n, x) => n + courseMap.get(x.course).credits, 0),
    }))
    .filter((s) => s.credits > 0);
  return next;
}
const change = (state, added) => ({
  ...state,
  planning: { ...planning(state), added },
});
export const addCourse = (state, course, unit, semester) =>
  change(state, [
    ...list(state).filter((x) => x.course !== course),
    { course, unit, semester },
  ]);
export const removeCourse = (state, course) =>
  change(
    state,
    list(state).filter((x) => x.course !== course),
  );
export const coursesIn = (unit) =>
  COURSES.filter((c) => !c.legacy && c.units?.includes(unit));
