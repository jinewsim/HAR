import { careerRecommendations } from "../analysis/career-recommendations.js";
import { studentContext, roadmapWithinEnrollment } from "../student-context.js";
import {
  COURSES,
  TRACKS,
  JOBS,
  SKILLS,
  defaultState,
  recommend,
} from "../engine.js";
const official = new Map(
  COURSES.filter((c) => c.id.startsWith("hsu-") && !c.schoolImported).map(
    (c) => [c.id, c],
  ),
);
export function roadmapExamples(state) {
  const context = state
    ? studentContext(state)
    : { firstYear: true, enrolled: false };
  if (!context.firstYear && !context.enrolled) return [];
  const careerIds = context.enrolled
    ? new Set(careerRecommendations(state).map((j) => j.id))
    : null;
  const entries = Object.entries(JOBS).filter(
    ([id]) => !context.enrolled || careerIds.has(id),
  );
  return entries.map(([job, j]) => {
    const tracks = (j.tracks || []).filter((id) => TRACKS[id]);
    const seed = {
      ...defaultState(),
      semester: 1,
      records: [],
      activities: [],
      schoolCourses: [],
      savedPlans: [],
      generalCredits: 0,
      job,
      track: context.enrolled ? context.primary : tracks[0] || "auto",
      secondaryTrack: context.enrolled ? context.secondary : "auto",
      creditLimit: 18,
    };
    const plan = recommend(seed);
    return {
      id: `har-example-${job}${context.enrolled ? `-${context.primary}-${context.secondary}` : ""}`,
      source: "har",
      title: `${j.name}${context.enrolled ? " · 재학 트랙" : " 진로"} 로드맵`,
      summary: `${j.description || j.name} · 공식 교과 자료를 바탕으로 구성한 HAR 탐색용 예시입니다.`,
      job,
      primary: plan.primary,
      secondary: plan.secondary,
      creditLimit: 18,
      terms: plan.terms.map((t) => ({
        semester: t.semester,
        courses: t.courses,
      })),
      activities: [],
      created: null,
    };
  });
}
export function rankPublicRoadmaps(items, state, advice) {
  const careerIds =
    state.semester > 2
      ? new Set(careerRecommendations(state, advice.analysis).map((j) => j.id))
      : null;
  return items
    .filter(
      (item) =>
        roadmapWithinEnrollment(item, state) &&
        (!careerIds || careerIds.has(item.job)),
    )
    .map((item) => {
      let score = 0;
      const reasons = [];
      if (TRACKS[item.primary]?.college === TRACKS[item.secondary]?.college) {
        score += 12;
        reasons.push("같은 단과대학의 트랙 조합");
      }
      if (item.job === state.job) {
        score += 50;
        reasons.unshift("희망 직무 일치");
      }
      const context = studentContext(state);
      const selected = context.enrolled
        ? [context.primary, context.secondary]
        : [advice.roadmap.primary, advice.roadmap.secondary];
      const overlap = [item.primary, item.secondary].filter((id) =>
        selected.includes(id),
      );
      if (overlap.length) {
        score += overlap.length * 15;
        reasons.push(`${overlap.map((id) => TRACKS[id]?.name).join("·")} 연결`);
      }
      const gap = advice.analysis.gaps.indexOf(
        Math.max(...advice.analysis.gaps),
      );
      const done = new Set(
        state.records
          .filter((r) => !["F", "NP"].includes(r.grade))
          .map((r) => r.course),
      );
      const relevant = item.terms
        .flatMap((t) => t.courses)
        .filter(
          (id) => !done.has(id) && (official.get(id)?.skills[gap] || 0) > 0,
        );
      if (relevant.length) {
        score += Math.min(10, relevant.length);
        reasons.push(`${SKILLS[gap]} 보완 교과 포함`);
      }
      return {
        ...item,
        score,
        reasons: reasons.length ? reasons : ["새로운 진로·트랙 조합 탐색"],
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.created || "").localeCompare(a.created || "") ||
        a.title.localeCompare(b.title),
    );
}
export function applyRoadmapCombination(state, item) {
  if (
    !JOBS[item.job] ||
    !TRACKS[item.primary] ||
    !TRACKS[item.secondary] ||
    ![6, 9, 12, 15, 18].includes(item.creditLimit)
  )
    throw Error("현재 자료에서 적용할 수 없는 직무·트랙입니다.");
  const context = studentContext(state);
  if (!roadmapWithinEnrollment(item, state))
    throw Error(
      context.enrolled
        ? "2학년 이상은 재학 중인 두 트랙과 일치하는 로드맵만 적용할 수 있습니다."
        : "먼저 프로필에서 재학 트랙을 등록해 주세요.",
    );
  if (
    context.enrolled &&
    !careerRecommendations(state).some((j) => j.id === item.job)
  )
    throw Error("재학 트랙과 연결된 추천 직무의 로드맵을 선택해 주세요.");
  if (context.enrolled)
    return {
      ...state,
      job: item.job,
      track: context.primary,
      secondaryTrack: context.secondary,
      creditLimit: item.creditLimit,
      trackScenario: "enrolled",
    };
  return {
    ...state,
    job: item.job,
    track: item.primary,
    secondaryTrack: item.secondary,
    creditLimit: item.creditLimit,
  };
}
export function publicRoadmapPayload(
  saved,
  { title, summary, includeActivities = false },
  id,
  manageToken,
) {
  if (!saved) throw Error("먼저 대표 로드맵을 저장해 주세요.");
  return {
    id,
    manageToken,
    title: title.trim(),
    summary: summary.trim(),
    job: saved.job,
    primary: saved.primary,
    secondary: saved.secondary,
    creditLimit: saved.creditLimit,
    terms: saved.terms.map((t) => ({
      semester: t.semester,
      courses: t.courses.filter((id) => official.has(id)),
    })),
    activities: includeActivities
      ? (saved.plannedActivities || []).map((a) => ({
          semester: a.semester,
          type: a.type,
          name: a.name,
        }))
      : [],
  };
}
