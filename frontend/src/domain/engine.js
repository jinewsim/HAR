import { validPlanning, validActivityDetails } from "./academic-plan.js";
import { schoolSourceUrl } from "./school-parser.js";
import { TRACKS, FIELDS, COLLEGES } from "../data/catalog.js";
import { CAREERS } from "../data/careers.js";
import { OFFICIAL } from "../data/official-data.js";
import { LEGACY_DATA } from "../data/legacy-data.js";
export { TRACKS, FIELDS } from "../data/catalog.js";
export const SKILLS = [
  "전공 기초",
  "분석·문제해결",
  "실무·도구",
  "기획·창의",
  "협업·소통",
];
export const COLORS = Object.values(FIELDS).map((f) => f.color);
export const JOBS = {
  ...CAREERS,
  data: {
    name: "데이터 분석가",
    english: "Data Analyst",
    target: [72, 90, 75, 62, 75],
    tracks: ["data", "ai"],
    description: "데이터에서 의미를 발견하고, 더 나은 의사결정을 만드는 사람",
  },
  frontend: {
    name: "프론트엔드 개발자",
    english: "Frontend Developer",
    target: [90, 50, 45, 88, 80],
    tracks: ["web", "design"],
    description: "사용자와 기술을 연결하는, 더 나은 디지털 경험의 설계자",
  },
  ai: {
    name: "AI 엔지니어",
    english: "AI Engineer",
    target: [90, 82, 95, 60, 75],
    tracks: ["ai", "data"],
    description: "모델과 알고리즘으로 일상의 가능성을 넓히는 사람",
  },
  product: {
    name: "서비스 기획자",
    english: "Product Planner",
    target: [45, 75, 40, 95, 95],
    tracks: ["design", "web"],
    description: "사용자의 문제를 발견하고, 서비스의 다음 방향을 만드는 사람",
  },
};
export const COURSES = [
  ...OFFICIAL.courses,
  ...LEGACY_DATA.courses.map((c) => ({
    ...c,
    legacy: true,
    official: false,
    units: [c.unit],
  })),
];
export const PROGRAMS = [
  ...OFFICIAL.programs,
  ...LEGACY_DATA.programs.map((p) => ({ ...p, legacy: true, official: false })),
];
export const courseMap = new Map(COURSES.map((c) => [c.id, c]));
export function membership(c, unit) {
  const ms = (c.memberships || []).filter((m) => m.unit === unit);
  return ms.find((m) => !m.source.includes("info.hansung")) || ms[0] || null;
}
export const semesterName = (s) =>
  `${Math.ceil(s / 2)}학년 ${s % 2 ? 1 : 2}학기`;
export const gradeValue = (g) =>
  ({
    "A+": 4.5,
    A: 4,
    "B+": 3.5,
    B: 3,
    "C+": 2.5,
    C: 2,
    "D+": 1.5,
    D: 1,
    F: 0,
  })[g] ?? 0;
export const passedGrade = (g) => g === "P" || gradeValue(g) > 0;
export function validSchoolCourse(c) {
  try {
    return (
      !!c &&
      /^school-[a-f0-9]{1,8}$/.test(c.id) &&
      typeof c.name === "string" &&
      c.name.trim().length > 0 &&
      c.name.length <= 200 &&
      typeof c.code === "string" &&
      c.code.length <= 32 &&
      Number.isFinite(c.credits) &&
      c.credits >= 0 &&
      c.credits <= 10 &&
      schoolSourceUrl(c.source) === c.source
    );
  } catch {
    return false;
  }
}
export function schoolCourseModel(c) {
  return {
    ...c,
    schoolImported: true,
    official: false,
    legacy: false,
    units: ["all"],
    unit: "all",
    track: "all",
    skills: [0, 0, 0, 0, 0],
    prereq: [],
    earliest: 1,
  };
}
export function registerSchoolCourses(items = []) {
  if (
    !Array.isArray(items) ||
    items.length > 500 ||
    items.some((c) => !validSchoolCourse(c))
  )
    throw Error("학교 교과 이력 형식이 올바르지 않아요.");
  for (let i = COURSES.length - 1; i >= 0; i--)
    if (COURSES[i].schoolImported) {
      courseMap.delete(COURSES[i].id);
      COURSES.splice(i, 1);
    }
  for (const c of items) {
    const model = schoolCourseModel(c);
    COURSES.push(model);
    courseMap.set(c.id, model);
  }
}
export function activitySemester(date, currentSemester, now = new Date()) {
  const currentYear = now.getFullYear() - (now.getMonth() < 2 ? 1 : 0),
    entryYear = currentYear - Math.floor((currentSemester - 1) / 2);
  const year = Number(date.slice(0, 4)),
    month = Number(date.slice(5, 7));
  const academicYear = year - (month < 3 ? 1 : 0);
  return (academicYear - entryYear) * 2 + (month >= 3 && month <= 8 ? 1 : 2);
}
export function defaultState() {
  const seeds = [
    ["CTE0001", "A+", 1, 42],
    ["CTE0002", "A", 1, 24],
    ["V020004", "B+", 2, 32],
    ["V020001", "A", 3, 38],
    ["V020002", "B+", 3, 30],
    ["V020003", "A+", 3, 22],
    ["V020005", "B+", 3, 44],
    ["V020006", "A", 3, 36],
    ["V020008", "A", 4, 18],
  ];
  const records = seeds
    .filter(([code]) => courseMap.has("hsu-" + code))
    .map(([code, grade, semester, hours], i) => {
      const c = courseMap.get("hsu-" + code);
      const unit = c.units.includes("data")
        ? "data"
        : c.units.includes("web")
          ? "web"
          : c.units[0];
      return {
        id: "seed-" + i,
        course: c.id,
        grade,
        semester,
        hours,
        unit,
        category: membership(c, unit)?.category || "전선",
      };
    });
  return {
    version: 3,
    demo: true,
    name: "한서연",
    semester: 4,
    entryYear: 2025,
    entryType: "freshman",
    expectedGraduation: "2029-02",
    job: "data",
    track: "auto",
    secondaryTrack: "auto",
    homeUnit: "컴퓨터공학부",
    creditLimit: 12,
    generalCredits: 27,
    generalBreakdown: { required: 13, elective: 11, free: 3, areas: 3 },
    pointBaseline: 0,
    pointEntries: [],
    graduationChecks: [],
    interests: ["데이터 분석", "서비스 기획"],
    records,
    activities: [],
    savedPlans: [],
    checked: [],
  };
}
export function validateState(s) {
  if (!s || !validPlanning(s)) return false;
  if (
    !s ||
    ![2, 3].includes(s.version) ||
    typeof s.name !== "string" ||
    s.name.length > 30 ||
    !JOBS[s.job] ||
    !Number.isInteger(s.semester) ||
    s.semester < 1 ||
    s.semester > 8 ||
    !["auto", ...Object.keys(TRACKS)].includes(s.track) ||
    ![6, 9, 12, 15, 18].includes(s.creditLimit) ||
    !Number.isFinite(s.generalCredits) ||
    s.generalCredits < 0 ||
    s.generalCredits > 200 ||
    !Array.isArray(s.records) ||
    !Array.isArray(s.activities) ||
    !Array.isArray(s.savedPlans) ||
    !Array.isArray(s.checked)
  )
    return false;
  if (
    s.schoolCourses !== undefined &&
    (!Array.isArray(s.schoolCourses) ||
      s.schoolCourses.length > 500 ||
      s.schoolCourses.some((c) => !validSchoolCourse(c)) ||
      new Set(s.schoolCourses.map((c) => c.id)).size !== s.schoolCourses.length)
  )
    return false;
  const validationCourses = new Map(
    [
      ...COURSES.filter((c) => !c.schoolImported),
      ...(s.schoolCourses || []).map(schoolCourseModel),
    ].map((c) => [c.id, c]),
  );
  if (
    s.records.length > validationCourses.size ||
    s.activities.length > 500 ||
    s.savedPlans.length > 10
  )
    return false;
  const seen = new Set();
  for (const r of s.records) {
    if (
      !validationCourses.has(r.course) ||
      seen.has(r.course) ||
      !["A+", "A", "B+", "B", "C+", "C", "D+", "D", "F", "P", "NP"].includes(
        r.grade,
      ) ||
      !Number.isInteger(r.semester) ||
      r.semester < 1 ||
      r.semester > s.semester ||
      !Number.isFinite(r.hours) ||
      r.hours < 0 ||
      r.hours > 1000 ||
      typeof r.id !== "string"
    )
      return false;
    const c = validationCourses.get(r.course);
    if (
      r.unit !== undefined &&
      (!TRACKS[r.unit] || (c.official && !c.units.includes(r.unit)))
    )
      return false;
    if (
      r.category !== undefined &&
      !["전기", "전필", "전선", "일선", "교필", "선필교", "자율"].includes(
        r.category,
      )
    )
      return false;
    seen.add(r.course);
  }
  for (const a of s.activities)
    if (
      !validActivityDetails(a, s.semester) ||
      typeof a.id !== "string" ||
      typeof a.name !== "string" ||
      a.name.length > 200 ||
      !Number.isFinite(a.hours) ||
      a.hours < 0 ||
      a.hours > 1000 ||
      !Array.isArray(a.skills) ||
      a.skills.length !== 5 ||
      a.skills.some((v) => !Number.isFinite(v) || v < 0 || v > 40) ||
      !["all", ...Object.keys(FIELDS)].includes(a.track) ||
      typeof a.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(a.date)
    )
      return false;
  if (
    s.secondaryTrack !== undefined &&
    !["auto", ...Object.keys(TRACKS)].includes(s.secondaryTrack)
  )
    return false;
  if (
    s.homeUnit !== undefined &&
    (typeof s.homeUnit !== "string" || s.homeUnit.length > 80)
  )
    return false;
  if (
    s.savedPlans.some(
      (p) =>
        typeof p.id !== "string" ||
        !JOBS[p.job] ||
        !TRACKS[p.primary] ||
        !TRACKS[p.secondary] ||
        !["auto", ...Object.keys(TRACKS)].includes(p.track) ||
        ![6, 9, 12, 15, 18].includes(p.creditLimit) ||
        typeof p.created !== "string" ||
        !Number.isFinite(Date.parse(p.created)) ||
        typeof p.label !== "string" ||
        p.label.length > 100 ||
        !Array.isArray(p.terms) ||
        p.terms.length > 8 ||
        !Number.isFinite(p.totalCredits) ||
        p.totalCredits < 0 ||
        !Number.isFinite(p.readiness) ||
        p.readiness < 0 ||
        p.readiness > 100 ||
        !Number.isFinite(p.forecast) ||
        p.forecast < 0 ||
        p.forecast > 100 ||
        p.terms.some(
          (t) =>
            !Number.isInteger(t.semester) ||
            t.semester < 1 ||
            t.semester > 8 ||
            !Number.isFinite(t.credits) ||
            t.credits < 0 ||
            !Array.isArray(t.courses) ||
            t.courses.length > 32 ||
            t.courses.some((id) => !validationCourses.has(id)) ||
            (t.program && !PROGRAMS.some((p) => p.id === t.program)),
        ),
    )
  )
    return false;
  if (s.checked.some((id) => !validationCourses.has(id))) return false;
  if (
    s.entryYear !== undefined &&
    (!Number.isInteger(s.entryYear) || s.entryYear < 2000 || s.entryYear > 2030)
  )
    return false;
  if (
    s.entryType !== undefined &&
    !["freshman", "transfer"].includes(s.entryType)
  )
    return false;
  if (
    s.expectedGraduation !== undefined &&
    !/^20\d{2}-(02|08)$/.test(s.expectedGraduation)
  )
    return false;
  if (
    s.schoolPointCarry &&
    (!/^20\d{2}[12]$/.test(s.schoolPointCarry.term) ||
      !Number.isFinite(s.schoolPointCarry.points) ||
      s.schoolPointCarry.points < 0 ||
      s.schoolPointCarry.points > 200 ||
      !String(s.schoolPointCarry.source).startsWith(
        "https://hsportal.hansung.ac.kr/",
      ))
  )
    return false;
  if (
    s.pointBaseline !== undefined &&
    (!Number.isFinite(s.pointBaseline) ||
      s.pointBaseline < 0 ||
      s.pointBaseline > 10000)
  )
    return false;
  if (
    s.pointEntries !== undefined &&
    (!Array.isArray(s.pointEntries) ||
      s.pointEntries.length > 1000 ||
      s.pointEntries.some(
        (p) =>
          typeof p.id !== "string" ||
          typeof p.name !== "string" ||
          !p.name.trim() ||
          p.name.length > 200 ||
          !Number.isFinite(p.points) ||
          p.points < 0 ||
          p.points > 200 ||
          !/^20\d{2}[12]$/.test(p.term) ||
          typeof p.approved !== "boolean",
      ))
  )
    return false;
  if (
    s.generalBreakdown &&
    (["required", "elective", "free"].some(
      (k) =>
        !Number.isFinite(s.generalBreakdown[k]) ||
        s.generalBreakdown[k] < 0 ||
        s.generalBreakdown[k] > 200,
    ) ||
      !Number.isInteger(s.generalBreakdown.areas) ||
      s.generalBreakdown.areas < 0 ||
      s.generalBreakdown.areas > 5)
  )
    return false;
  if (
    s.graduationChecks !== undefined &&
    (!Array.isArray(s.graduationChecks) ||
      s.graduationChecks.some((v) => typeof v !== "string" || v.length > 200))
  )
    return false;
  return true;
}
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
    a.skills.forEach((v, i) => (raw[i] += v));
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
    tracks,
    totalHours:
      s.records.reduce((sum, r) => sum + r.hours, 0) +
      s.activities.reduce((sum, a) => sum + a.hours, 0),
  };
}
export function recommend(s) {
  const a = analyze(s),
    job = JOBS[s.job],
    primary = s.track === "auto" ? job.tracks[0] : s.track,
    requested = s.secondaryTrack || "auto";
  const secondary =
    requested !== "auto" && requested !== primary
      ? requested
      : job.tracks.find((t) => t !== primary) || "web";
  const preferred = [primary, secondary],
    done = new Set(a.completed),
    terms = [];
  const earned = Object.fromEntries(
    preferred.map((u) => [
      u,
      s.records
        .filter(
          (r) =>
            passedGrade(r.grade) &&
            (!r.category || ["전기", "전필", "전선"].includes(r.category)) &&
            (r.unit || courseMap.get(r.course)?.unit) === u &&
            !courseMap.get(r.course)?.legacy,
        )
        .reduce((n, r) => n + courseMap.get(r.course).credits, 0),
    ]),
  );
  const targets = Object.fromEntries(
      preferred.map((u) => [u, Math.max(39, earned[u])]),
    ),
    allocation = {};
  const candidates = OFFICIAL.courses.filter(
    (c) => c.units.some((u) => preferred.includes(u)) && !done.has(c.id),
  );
  const now = new Date(),
    today = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }),
    currentAcademicYear = now.getFullYear() - (now.getMonth() < 2 ? 1 : 0),
    entryYear = currentAcademicYear - Math.floor((s.semester - 1) / 2);
  const usedPrograms = new Set(s.activities.map((a) => a.program));
  const gradRequired = (c, u) =>
    (OFFICIAL.units[u]?.review?.graduationCoursePatterns || []).some((p) =>
      c.name
        .replace(/\s/g, "")
        .toLowerCase()
        .includes(p.replace(/\s/g, "").toLowerCase()),
    );
  const gradSatisfied = new Set(
    preferred.filter((u) =>
      s.records.some(
        (r) =>
          passedGrade(r.grade) &&
          (r.unit || courseMap.get(r.course)?.unit) === u &&
          gradRequired(courseMap.get(r.course), u),
      ),
    ),
  );
  const needsGrad = (c, u) => !gradSatisfied.has(u) && gradRequired(c, u);
  for (let sem = s.semester; sem <= 8; sem++) {
    const termYear = entryYear + Math.floor((sem - 1) / 2),
      season = sem % 2 ? 1 : 2,
      termCode = String(termYear) + season;
    let credits = 0;
    const selected = [],
      units = {};
    const choices = [];
    for (const c of candidates) {
      if (done.has(c.id)) continue;
      for (const unit of preferred) {
        if (
          !c.units.includes(unit) ||
          (earned[unit] >= targets[unit] && !needsGrad(c, unit))
        )
          continue;
        const m = membership(c, unit);
        if (
          !m ||
          m.year > Math.ceil(sem / 2) ||
          (m.semester && m.semester !== season)
        )
          continue;
        const priority =
          (needsGrad(c, unit) ? 5000 : 0) +
          (m.category === "전필" ? 3000 : m.category === "전기" ? 2500 : 1000) +
          c.skills.reduce((n, v, i) => n + v * a.gaps[i], 0) +
          (unit === primary ? 120 : 0) +
          (targets[unit] - earned[unit]) * 5;
        choices.push({ c, unit, priority });
      }
    }
    choices.sort(
      (x, y) => y.priority - x.priority || x.c.code.localeCompare(y.c.code),
    );
    for (const { c, unit } of choices) {
      if (
        done.has(c.id) ||
        (earned[unit] >= targets[unit] && !needsGrad(c, unit)) ||
        credits + c.credits > s.creditLimit
      )
        continue;
      if (gradSatisfied.has(unit) && gradRequired(c, unit)) continue;
      selected.push(c.id);
      if (gradRequired(c, unit)) gradSatisfied.add(unit);
      units[c.id] = unit;
      allocation[c.id] = unit;
      credits += c.credits;
      earned[unit] += c.credits;
      done.add(c.id);
    }
    const programs = OFFICIAL.programs
      .filter(
        (p) =>
          !usedPrograms.has(p.id) &&
          p.start &&
          p.deadline >= today &&
          (preferred.some((u) => TRACKS[u].field === p.track) ||
            p.track === "all") &&
          Number(p.start.slice(0, 4)) -
            (Number(p.start.slice(5, 7)) < 3 ? 1 : 0) ===
            termYear &&
          (Number(p.start.slice(5, 7)) >= 3 && Number(p.start.slice(5, 7)) <= 8
            ? 1
            : 2) === season &&
          !COLLEGES.some(
            (college) =>
              p.institution.includes(college) &&
              !preferred.some((u) => TRACKS[u].college === college),
          ) &&
          (!/외국인|유학생/.test(p.name) ||
            preferred.some((u) => TRACKS[u].special?.includes("외국인"))),
      )
      .sort((x, y) => (y.points || 0) - (x.points || 0));
    const program = programs[0]?.id;
    if (program) usedPrograms.add(program);
    terms.push({
      semester: sem,
      calendarTerm: termCode,
      credits,
      courses: selected,
      units,
      ...(program ? { program } : {}),
    });
  }
  const shortfalls = preferred
    .filter((u) => earned[u] < targets[u])
    .map((unit) => ({ unit, credits: targets[unit] - earned[unit] }));
  const remaining = candidates
    .filter(
      (c) =>
        !done.has(c.id) &&
        c.units.some((u) => shortfalls.some((s) => s.unit === u)),
    )
    .map((c) => c.id);
  return {
    primary,
    secondary,
    terms,
    remaining,
    shortfalls,
    allocation,
    totalCredits: terms.reduce((n, t) => n + t.credits, 0),
    courseBasis: "official",
    note: "공식 교과·권장 학년/학기를 참고한 계획. 미래 개설, 선수조건, 이수 인정은 학교 확인 필요.",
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
