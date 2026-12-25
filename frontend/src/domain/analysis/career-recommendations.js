import { JOBS, TRACKS, SKILLS } from "../engine.js";
import { studentContext } from "../student-context.js";
import { explorationUnits } from "./experience.js";
export function careerTrackBasis(state) {
  const context = studentContext(state);
  const units = explorationUnits(state);
  if (context.enrolled)
    return {
      tracks: units,
      label: units.length === 1 ? "소속 학과·전공" : "재학 트랙",
      stage: "enrolled",
    };
  if (units.length === 1 && TRACKS[units[0]].name === state.homeUnit?.trim())
    return { tracks: units, label: "소속 학과·전공", stage: "exploration" };
  if (!context.firstYear)
    return { tracks: [], label: "재학 트랙 등록 필요", stage: "unconfirmed" };
  const selected = [
    ...new Set(
      [state.track, state.secondaryTrack].filter(
        (id) => id && id !== "auto" && TRACKS[id],
      ),
    ),
  ];
  if (selected.length)
    return { tracks: selected, label: "관심 트랙", stage: "exploration" };
  return {
    tracks: units,
    label: "소속 학부 탐색",
    stage: "exploration",
  };
}
export function careerRecommendations(
  state,
  analysis = { scores: [0, 0, 0, 0, 0] },
) {
  const basis = careerTrackBasis(state);
  if (!basis.tracks.length) return [];
  const jobs = Object.entries(JOBS)
    .map(([id, job]) => {
      const direct = basis.tracks.filter((track) => job.tracks.includes(track));
      const faculty = basis.tracks.filter((track) =>
        job.tracks.some((t) => TRACKS[t]?.faculty === TRACKS[track].faculty),
      );
      const field = basis.tracks.filter((track) =>
        job.tracks.some((t) => TRACKS[t]?.field === TRACKS[track].field),
      );
      const level = direct.length
        ? "direct"
        : faculty.length
          ? "faculty"
          : field.length
            ? "field"
            : null;
      const linked = direct.length ? direct : faculty.length ? faculty : field;
      const alignment = job.target.reduce(
        (n, target, i) =>
          n + Math.min(analysis.scores?.[i] || 0, target) / target,
        0,
      );
      const needs = SKILLS.map((name, i) => ({
        name,
        gap: Math.max(0, job.target[i] - (analysis.scores?.[i] || 0)),
      }))
        .sort((a, b) => b.gap - a.gap)
        .filter((x) => x.gap > 0)
        .slice(0, 2);
      const reason =
        level === "direct"
          ? `${direct.map((t) => TRACKS[t].name).join(" · ")}에 직접 연결된 직무예요.`
          : level === "faculty"
            ? `${faculty.map((t) => TRACKS[t].name).join(" · ")}의 소속 학부와 연계된 직무예요.`
            : `${linked.map((t) => TRACKS[t].name).join(" · ")}의 학습 분야로 확장해 볼 수 있어요.`;
      return {
        id,
        ...job,
        level,
        linked,
        reason,
        needs,
        score:
          direct.length * 1000 +
          faculty.length * 100 +
          field.length * 10 +
          alignment,
      };
    })
    .filter((j) => j.level);
  const connected = jobs.filter((j) => j.level !== "field");
  return (connected.length ? connected : jobs).sort(
    (a, b) => b.score - a.score || a.id.localeCompare(b.id),
  );
}
export function chooseCareer(state, jobId) {
  if (!careerRecommendations(state).some((j) => j.id === jobId))
    throw Error("현재 트랙과 연결된 추천 직무에서 선택해 주세요.");
  return { ...state, job: jobId };
}
