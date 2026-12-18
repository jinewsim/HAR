import { studentContext } from "../student-context.js";
export const ACTIVITY_TYPES = ["비교과", "교외", "상담", "기타"];
export function planning(state) {
  return {
    goal: "",
    reflection: "",
    semesterGoals: {},
    tasks: [],
    activePlanId: "",
    ...(state.planning || {}),
  };
}
const short = (value, max) => typeof value === "string" && value.length <= max;
export function safeEvidence(value) {
  if (!value) return true;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
}
const validGoals = (g) =>
  !!g &&
  typeof g === "object" &&
  !Array.isArray(g) &&
  Object.entries(g).every(([k, v]) => /^[1-8]$/.test(k) && short(v, 1000));
const validTasks = (tasks) =>
  Array.isArray(tasks) &&
  tasks.length <= 200 &&
  tasks.every((t) => {
    if (
      !t ||
      typeof t !== "object" ||
      Array.isArray(t) ||
      !short(t.id, 100) ||
      !t.id ||
      !short(t.name, 200) ||
      !t.name.trim() ||
      !ACTIVITY_TYPES.includes(t.type) ||
      !Number.isInteger(t.semester) ||
      t.semester < 1 ||
      t.semester > 8 ||
      !short(t.note || "", 2000) ||
      typeof t.dueDate !== "string"
    )
      return false;
    if (
      t.dueDate !== "" &&
      (!/^20\d{2}-\d{2}-\d{2}$/.test(t.dueDate) ||
        Number.isNaN(Date.parse(t.dueDate)) ||
        new Date(t.dueDate).toISOString().slice(0, 10) !== t.dueDate)
    )
      return false;
    return true;
  }) &&
  new Set(tasks.map((t) => t.id)).size === tasks.length;
export function validPlanning(state) {
  if (
    Array.isArray(state.savedPlans) &&
    state.savedPlans.some(
      (p) =>
        (p?.plannedActivities !== undefined &&
          !validTasks(p.plannedActivities)) ||
        (p?.semesterGoals !== undefined && !validGoals(p.semesterGoals)) ||
        (p?.careerGoal !== undefined && !short(p.careerGoal, 2000)),
    )
  )
    return false;
  const p = state.planning;
  if (p === undefined) return true;
  if (!p || typeof p !== "object" || Array.isArray(p)) return false;
  return !(
    (p.goal !== undefined && !short(p.goal, 2000)) ||
    (p.reflection !== undefined && !short(p.reflection, 10000)) ||
    (p.activePlanId !== undefined && !short(p.activePlanId, 100)) ||
    (p.semesterGoals !== undefined && !validGoals(p.semesterGoals)) ||
    (p.tasks !== undefined && !validTasks(p.tasks))
  );
}
export function reportPlanning(state, plan) {
  const p = planning(state);
  return {
    ...p,
    goal: plan?.careerGoal ?? p.goal,
    semesterGoals: plan?.semesterGoals ?? p.semesterGoals,
    tasks: plan?.plannedActivities ?? p.tasks,
  };
}
export function activityWeights(field, hours, fields) {
  const result = [0, 0, 0, 0, 0],
    indices = fields[field]?.skills || [],
    weight = Math.min(40, Math.round(Math.sqrt(Math.max(0, hours)) * 3));
  for (const i of indices)
    if (Number.isInteger(i) && i >= 0 && i < 5) result[i] = weight;
  return result;
}
export function validActivityDetails(a, currentSemester) {
  return (
    (a.type === undefined || ACTIVITY_TYPES.includes(a.type)) &&
    (a.semester === undefined ||
      (Number.isInteger(a.semester) &&
        a.semester >= 1 &&
        a.semester <= currentSemester)) &&
    (a.organization === undefined || short(a.organization, 120)) &&
    (a.description === undefined || short(a.description, 4000)) &&
    (a.evidenceUrl === undefined ||
      (short(a.evidenceUrl, 1000) && safeEvidence(a.evidenceUrl))) &&
    (a.planTaskId === undefined || short(a.planTaskId, 100))
  );
}
export function activePlan(state) {
  const plans = state.savedPlans || [],
    id = planning(state).activePlanId;
  return plans.find((p) => p.id === id) || plans.at(-1) || null;
}
export function semesterProgress(
  state,
  plan,
  semester = state.semester,
  today = new Date().toISOString().slice(0, 10),
) {
  const p = reportPlanning(state, plan),
    term = plan?.terms.find((t) => t.semester === semester),
    ids = [...new Set(term?.courses || [])],
    completed = new Set(
      state.records
        .filter((r) => !["F", "NP"].includes(r.grade))
        .map((r) => r.course),
    );
  const tasks = p.tasks
    .filter((t) => t.semester === semester)
    .map((t) => ({
      ...t,
      completed: state.activities.some((a) => a.planTaskId === t.id),
      overdue:
        !!t.dueDate &&
        t.dueDate < today &&
        !state.activities.some((a) => a.planTaskId === t.id),
    }));
  const doneCourses = ids.filter((id) => completed.has(id)),
    missingCourses = ids.filter((id) => !completed.has(id)),
    doneTasks = tasks.filter((t) => t.completed),
    overdue = tasks.filter((t) => t.overdue);
  return {
    hasPlan: !!term,
    courseIds: ids,
    doneCourses,
    missingCourses,
    tasks,
    doneTasks,
    overdue,
    total: ids.length + tasks.length,
    done: doneCourses.length + doneTasks.length,
  };
}
export function portfolioHtml(state, advice, courses, tracks) {
  const esc = (v) =>
      String(v ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      ),
    get = (id) => courses.find((c) => c.id === id),
    plan = activePlan(state),
    p = reportPlanning(state, plan),
    table = (heads, rows) =>
      `<table><thead><tr>${heads.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const context = studentContext(state);
  const academicLabel = context.firstYear
    ? "1학년 트랙 탐색 중"
    : context.enrolled
      ? `${tracks[context.primary]?.name} + ${tracks[context.secondary]?.name} (직접 입력한 재학 트랙)`
      : "재학 트랙 미등록 · 계획은 탐색용 가정";
  const gpa = (
    Math.floor((advice.analysis.gpa + Number.EPSILON) * 100) / 100
  ).toFixed(2);
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(state.name)} 학업·진로 포트폴리오</title><style>body{max-width:1000px;margin:40px auto;padding:24px;font:15px/1.8 sans-serif;color:#203950}h1,h2{color:#0068b5}h2{margin-top:36px}table{border-collapse:collapse;width:100%;margin:16px 0}td,th{border:1px solid #d5e2ef;padding:8px;text-align:left}th{background:#edf5fc}p{white-space:pre-wrap}.note{color:#687e91;font-size:13px}@media print{body{margin:0;padding:0}h2{break-after:avoid}tr{break-inside:avoid}}</style><body><h1>학업·진로 포트폴리오</h1><p>${esc(state.name)} · ${esc(state.homeUnit)} · ${state.entryYear}학년도 입학</p><p>이수 ${advice.analysis.credits}학점 · GPA ${gpa}/4.5 · 비교과 ${advice.points.total}/${advice.points.required}pt</p><h2>재학 트랙과 설계 기준</h2><p>${esc(academicLabel)}</p><h2>진로 목표</h2><p>${esc(p.goal || "미입력")}</p><h2>두 전공과 대표 로드맵</h2><p>${esc(tracks[plan?.primary || advice.roadmap.primary]?.name)} + ${esc(tracks[plan?.secondary || advice.roadmap.secondary]?.name)}</p><p>${esc(plan?.label || "저장된 대표 로드맵 없음")}</p>${table(
    ["학기", "목표", "계획 교과", "계획 활동"],
    Array.from({ length: 8 }, (_, i) => {
      const sem = i + 1,
        t = plan?.terms.find((t) => t.semester === sem);
      return [
        `${Math.ceil(sem / 2)}학년 ${sem % 2 ? 1 : 2}학기`,
        p.semesterGoals[sem] || "",
        t?.courses.map((id) => get(id)?.name || id).join(", ") || "",
        p.tasks
          .filter((t) => t.semester === sem)
          .map((t) => t.name)
          .join(", "),
      ];
    }),
  )}<h2>교과 이수 내역</h2>${table(
    ["교과", "학점", "성적", "재학 학기", "이수구분"],
    state.records.map((r) => [
      get(r.course)?.name || r.course,
      get(r.course)?.credits || 0,
      r.grade,
      r.semester,
      r.category || "",
    ]),
  )}<h2>비교과·교외·상담 활동</h2>${table(
    ["구분", "활동", "기관", "일자", "시간", "성과·근거"],
    state.activities.map((a) => [
      a.type || "기타",
      a.name,
      a.organization || "",
      a.date,
      a.hours,
      [a.description, a.evidenceUrl].filter(Boolean).join("\n"),
    ]),
  )}<h2>비교과 승인 포인트</h2>${table(
    ["활동", "인정 학기", "포인트", "상태"],
    (state.pointEntries || []).map((a) => [
      a.name,
      a.term,
      a.points,
      a.approved ? "승인 확인" : "대기",
    ]),
  )}<h2>졸업요건 참고 현황</h2>${table(
    ["조건", "현재", "기준"],
    advice.graduation.requirements.map((r) => [
      r.name,
      r.id === "gpa" ? gpa : r.value,
      r.target,
    ]),
  )}<h2>성찰과 다음 계획</h2><p>${esc(p.reflection || "미입력")}</p><p class="note">직접 기록하거나 학교 표에서 가져온 자료로 작성한 참고 포트폴리오입니다. 계획과 이수 실적을 구분하며 학교의 최종 이수·졸업 판정이나 증명서를 대신하지 않습니다.</p></body></html>`;
}
