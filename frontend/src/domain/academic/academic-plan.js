export const ACTIVITY_TYPES = ["비교과", "교외", "상담", "기타"];
export function planning(state) {
  return {
    goal: "",
    reflection: "",
    email: "",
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
    (p.email !== undefined && !short(p.email, 254)) ||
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
