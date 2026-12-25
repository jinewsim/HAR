import { allowsSingleMajor, validEnrollment } from "./student-context.js";
import { validPlanning, validActivityDetails } from "./academic/academic-plan.js";
import { schoolSourceUrl } from "./academic/school-parser.js";
import { TRACKS, FIELDS } from "../data/catalog.js";
import { JOBS } from "./analysis/jobs.js";
export { JOBS };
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
function validRoleId(id) {
  return id === undefined || (typeof id === "string" && /^[a-z0-9_-]{1,64}$/.test(id));
}
export function validateState(s) {
  if (!s || !validPlanning(s) || !validEnrollment(s)) return false;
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
    !validRoleId(s.roleId) ||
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
        !validRoleId(p.roleId) ||
        !JOBS[p.job] ||
        !TRACKS[p.primary] ||
        !TRACKS[p.secondary] ||
        (p.primary === p.secondary && !allowsSingleMajor(p.primary)) ||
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
