// 저장한 로드맵: 저장한 때의 계획을 그대로 남기고, 하나를 대표로 정한다.
import { JOBS, TRACKS, semesterName } from "../domain/engine.js";
import { planning } from "../domain/academic/academic-plan.js";
import { detailedRole } from "../domain/analysis/experience.js";

export const MAX_PLANS = 10;
/* 이름이 겹치면 뒤에 번호를 붙인다. */
export function planLabel(state, plans = state.savedPlans) {
  const base = `${semesterName(state.semester)} 계획`,
    used = new Set(plans.map((p) => p.label));
  let label = base;
  for (let n = 2; used.has(label); n++) label = `${base} ${n}`;
  return label;
}
/* 지금 로드맵을 대표로 저장한 상태를 돌려준다. 자리가 없으면 null. */
export function savePlan(state, advice) {
  if (state.savedPlans.length >= MAX_PLANS) return null;
  const p = planning(state),
    saved = {
      ...advice.roadmap,
      id: crypto.randomUUID(),
      created: new Date().toISOString(),
      label: planLabel(state),
      job: state.job,
      ...(state.roleId ? { roleId: state.roleId } : {}),
      track: state.track,
      creditLimit: state.creditLimit,
      readiness: advice.analysis.readiness,
      forecast: advice.projection.readiness,
      plannedActivities: structuredClone(p.tasks),
      semesterGoals: { ...p.semesterGoals },
      careerGoal: p.goal,
    };
  return {
    ...state,
    savedPlans: [...state.savedPlans, saved],
    planning: { ...p, activePlanId: saved.id },
  };
}
export const planSummary = (plan) =>
  [
    JOBS[plan.job]?.name || "직무를 정하기 전",
    detailedRole(plan.roleId)?.name,
    [...new Set([plan.primary, plan.secondary])]
      .map((id) => TRACKS[id]?.name)
      .filter(Boolean)
      .join(" + "),
  ]
    .filter(Boolean)
    .join(" · ");
export const savedDate = (plan) => {
  const d = new Date(plan.created);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일에 저장했습니다.`;
};
