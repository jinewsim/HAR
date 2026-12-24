import { JOBS, courseMap, membership, semesterName } from "../core.js";
import { analyze, projected } from "../analysis/learning.js";
import { recommend } from "./plan.js";
import { majorCategory, restrictedCourse } from "./restrictions.js";

// 추천 계획 점검과 재설계 비교. 현재 API 응답(roadmap v1)은 바꾸지 않고
// 같은 roadmap 객체를 읽어서 확인한다. 형식은 docs/contracts/drafts/recommendation.json의
// redesign 예시를 따른다.
const sameName = (c) => c.name.replace(/\s/g, "").toLowerCase();

export function checkRoadmap(state, roadmap) {
  const issues = [];
  const add = (code, semester, courseId, text) =>
    issues.push({ code, semester, courseId, text });
  const completed = analyze(state).completed;
  const names = new Map();
  for (const id of completed) {
    const c = courseMap.get(id);
    if (c) names.set(sameName(c), { id, semester: null });
  }
  const planned = new Map();
  const tracks = [roadmap.primary, roadmap.secondary];
  for (const term of roadmap.terms) {
    const season = term.semester % 2 ? 1 : 2;
    let sum = 0;
    for (const id of term.courses) {
      const c = courseMap.get(id);
      if (!c) {
        add("UNKNOWN_COURSE", term.semester, id, "카탈로그에 없는 과목이에요.");
        continue;
      }
      sum += c.credits;
      if (completed.has(id))
        add(
          "DUPLICATE_COMPLETED",
          term.semester,
          id,
          `이미 이수한 ${c.name}이 다시 들어 있어요.`,
        );
      if (planned.has(id))
        add(
          "DUPLICATE_PLANNED",
          term.semester,
          id,
          `${c.name}이 ${planned.get(id)}학기와 겹쳐요.`,
        );
      else {
        const prior = names.get(sameName(c));
        if (prior && prior.id !== id)
          add(
            "DUPLICATE_NAME",
            term.semester,
            id,
            `같은 이름의 ${c.name}이 이미 이수 또는 계획에 있어요.`,
          );
      }
      planned.set(id, term.semester);
      names.set(sameName(c), { id, semester: term.semester });
      const unit = term.units?.[id];
      const m = unit ? membership(c, unit) : null;
      if (!unit || !tracks.includes(unit) || !c.units.includes(unit) || !m)
        add(
          "UNIT_MISMATCH",
          term.semester,
          id,
          `${c.name}의 인정 트랙이 계획의 두 트랙과 맞지 않아요.`,
        );
      else {
        if (m.semester && m.semester !== season)
          add(
            "NOT_OFFERED",
            term.semester,
            id,
            `${c.name}은 권장 개설 학기가 ${m.semester}학기예요.`,
          );
        if (restrictedCourse(c) && majorCategory(m) !== "전필")
          add(
            "RESTRICTED_ELECTIVE",
            term.semester,
            id,
            `${c.name}은 별도 신청·선발이 필요한 선택 과목이에요.`,
          );
        if (m.year > Math.ceil(term.semester / 2))
          add(
            "RECOMMENDED_YEAR",
            term.semester,
            id,
            `${c.name}은 ${m.year}학년 권장 과목이에요.`,
          );
      }
    }
    if (sum !== term.credits)
      add(
        "CREDIT_SUM",
        term.semester,
        null,
        `${semesterName(term.semester)} 학점 합계가 과목 학점과 달라요.`,
      );
    if (sum > state.creditLimit)
      add(
        "CREDIT_LIMIT",
        term.semester,
        null,
        `${semesterName(term.semester)}이 학기 상한 ${state.creditLimit}학점을 넘어요.`,
      );
  }
  return { ok: issues.length === 0, issues };
}

const placed = (roadmap) => {
  const map = new Map();
  for (const term of roadmap.terms)
    for (const id of term.courses) if (!map.has(id)) map.set(id, term.semester);
  return map;
};

export function compareRoadmaps(base, next) {
  const before = placed(base),
    after = placed(next),
    changes = [];
  const name = (id) => courseMap.get(id)?.name || id;
  for (const [id, from] of before)
    if (!after.has(id))
      changes.push({
        type: "removed",
        courseId: id,
        name: name(id),
        fromSemester: from,
        toSemester: null,
        reason: `새 계획에서 ${semesterName(from)} 추천에서 빠졌어요.`,
      });
  for (const [id, to] of after) {
    if (!before.has(id))
      changes.push({
        type: "added",
        courseId: id,
        name: name(id),
        fromSemester: null,
        toSemester: to,
        reason: `새 계획에서 ${semesterName(to)}에 추가됐어요.`,
      });
    else if (before.get(id) !== to)
      changes.push({
        type: "moved",
        courseId: id,
        name: name(id),
        fromSemester: before.get(id),
        toSemester: to,
        reason: `${semesterName(before.get(id))}에서 ${semesterName(to)}로 옮겼어요.`,
      });
  }
  const order = { removed: 0, added: 1, moved: 2 };
  changes.sort(
    (x, y) =>
      order[x.type] - order[y.type] ||
      (x.toSemester ?? x.fromSemester) - (y.toSemester ?? y.fromSemester) ||
      x.courseId.localeCompare(y.courseId),
  );
  const count = (type) => changes.filter((c) => c.type === type).length;
  const kept = [...after].filter(([id, to]) => before.get(id) === to).length;
  return {
    changes,
    summary: {
      added: count("added"),
      removed: count("removed"),
      moved: count("moved"),
      kept,
    },
  };
}

export function redesignForJob(state, job) {
  if (!JOBS[job]) throw Error("알 수 없는 직무예요: " + job);
  const nextState = { ...state, job };
  const base = recommend(state),
    next = recommend(nextState);
  const { changes, summary } = compareRoadmaps(base, next);
  return {
    trigger: {
      type: "JOB_CHANGED",
      from: state.job,
      to: job,
      text: `목표 직무를 ${JOBS[state.job]?.name || state.job}에서 ${JOBS[job].name}로 바꿨어요.`,
    },
    base,
    next,
    checks: {
      base: checkRoadmap(state, base),
      next: checkRoadmap(nextState, next),
    },
    changes,
    summary: {
      ...summary,
      readinessBefore: projected(state, base).readiness,
      readinessAfter: projected(nextState, next).readiness,
    },
  };
}
