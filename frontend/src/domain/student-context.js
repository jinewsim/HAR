import { TRACKS } from "../data/catalog.js";
export const TRACK_POLICY_SOURCE =
  "https://www.hansung.ac.kr/bbs/hansung/2127/225681/artclView.do";
export function allowsSingleMajor(id) {
  const t = TRACKS[id];
  return !!t && !t.legacy && (t.kind === "학과" || t.kind === "전공");
}
export function validEnrollment(state) {
  if (
    state.trackScenario !== undefined &&
    !["enrolled", "compare"].includes(state.trackScenario)
  )
    return false;
  const e = state.enrollment;
  if (e === undefined) return true;
  return (
    !!e &&
    typeof e === "object" &&
    !Array.isArray(e) &&
    !!TRACKS[e.primary] &&
    !!TRACKS[e.secondary] &&
    (e.primary !== e.secondary || allowsSingleMajor(e.primary)) &&
    e.source === "manual" &&
    typeof e.confirmedAt === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(
      e.confirmedAt,
    ) &&
    Number.isFinite(Date.parse(e.confirmedAt))
  );
}
export function studentContext(state) {
  const firstYear = state.semester <= 2;
  const enrolled = !firstYear && !!state.enrollment && validEnrollment(state);
  const compare = enrolled && state.trackScenario === "compare";
  return {
    firstYear,
    enrolled,
    compare,
    stage: firstYear ? "exploration" : enrolled ? "enrolled" : "unconfirmed",
    primary: enrolled ? state.enrollment.primary : null,
    secondary: enrolled ? state.enrollment.secondary : null,
    label: firstYear
      ? "1학년 · 트랙 탐색"
      : !enrolled
        ? "재학 트랙 확인 필요"
        : compare
          ? "트랙 변경 시나리오"
          : "재학 트랙 중심 설계",
  };
}
export function automaticSecondaryTrack(primary, job) {
  const base = TRACKS[primary];
  const eligible = Object.entries(TRACKS).filter(
    ([id, t]) =>
      id !== primary &&
      !t.legacy &&
      id !== "selfdesigned" &&
      (!t.special || t.college === base.college),
  );
  const peers = eligible.filter(([, t]) => t.college === base.college);
  const candidates = peers.length ? peers : eligible;
  const score = ([id, t]) =>
    (job.tracks.includes(id) ? 1000 - job.tracks.indexOf(id) : 0) +
    (t.faculty === base.faculty ? 100 : 0) +
    (t.field === base.field ? 50 : 0) +
    (t.skills || []).filter((i) => (base.skills || []).includes(i)).length * 10;
  return (
    candidates.reduce(
      (best, t) => (!best || score(t) > score(best) ? t : best),
      null,
    )?.[0] ||
    job.tracks.find((id) => id !== primary) ||
    (primary === "web" ? "mobile" : "web")
  );
}
export function recommendationTracks(state, job) {
  const c = studentContext(state);
  if (c.enrolled && !c.compare)
    return { primary: c.primary, secondary: c.secondary };
  const primary =
    state.track === "auto"
      ? job.tracks.find((id) => TRACKS[id]?.faculty === state.homeUnit) ||
        job.tracks[0]
      : state.track;
  const requested = state.secondaryTrack || "auto";
  const secondary =
    requested !== "auto" && (requested !== primary || allowsSingleMajor(primary))
      ? requested
      : automaticSecondaryTrack(primary, job);
  return { primary, secondary };
}
export function roadmapWithinEnrollment(item, state) {
  const c = studentContext(state);
  if (c.firstYear) return true;
  if (!c.enrolled) return false;
  if (c.primary === c.secondary)
    return item.primary === c.primary && item.secondary === c.secondary;
  return (
    item.primary !== item.secondary &&
    [item.primary, item.secondary].every((id) =>
      [c.primary, c.secondary].includes(id),
    )
  );
}
export function planMatchesEnrollment(state, plan) {
  const c = studentContext(state);
  return (
    !c.enrolled ||
    !plan ||
    (plan.primary === c.primary && plan.secondary === c.secondary)
  );
}
