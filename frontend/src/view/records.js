// 기록 화면에 보여 줄 묶음과 순서만 정한다. 저장하는 값의 모양은 바꾸지 않는다.
import {
  COURSES,
  TRACKS,
  activitySemester,
  courseMap,
  membership,
  passedGrade,
  semesterName,
} from "../domain/engine.js";
import { currentAcademicTerm } from "../domain/academic/academic.js";
import { majorCategory } from "../domain/recommendation/restrictions.js";
import { schoolStableId } from "../domain/academic/school-import.js";
import { studentContext } from "../domain/student-context.js";
import { OFFICIAL } from "../data/official-data.js";

export const GRADES = [
  "A+",
  "A",
  "B+",
  "B",
  "C+",
  "C",
  "D+",
  "D",
  "F",
  "P",
  "NP",
];
/* 저장은 A, 화면은 학교 성적표처럼 A0. */
export const gradeText = (g) => (/^[ABCD]$/.test(g) ? `${g}0` : g);
export const nameKey = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[\s·ㆍ\-(),.:]/g, "");

/* 되돌리기: 방금 바꾼 값만 전으로 돌린다. */
export function restore(state, before, keys) {
  const next = { ...state };
  for (const key of keys)
    if (before[key] === undefined) delete next[key];
    else next[key] = before[key];
  return next;
}

/* ---------- 학기 ---------- */
const termIndex = (t) => Number(t.slice(0, 4)) * 2 + Number(t.slice(-1));
/* 20252 같은 학교 학기를 재학 학기로 바꾼다. 포인트 계산(pointStats)과 같은 기준이다. */
export const semesterOf = (term, state, now = currentAcademicTerm()) =>
  state.semester + termIndex(term) - termIndex(now);
export function termOf(semester, state, now = currentAcademicTerm()) {
  const i = termIndex(now) + semester - state.semester,
    half = i % 2 ? 1 : 2;
  return `${(i - half) / 2}${half}`;
}
export const termText = (term) => `${term.slice(0, 4)}년 ${term.slice(-1)}학기`;
export const semesterTitle = (semester, term) =>
  semester >= 1 && semester <= 8 ? semesterName(semester) : termText(term);

/* ---------- 교과 ---------- */
const MAJOR = ["전기", "전필", "전선"];
export const isMajor = (category) => !category || MAJOR.includes(category);
export const CATEGORY = {
  전기: "전공기초",
  전필: "전공필수",
  전선: "전공선택",
  교필: "교양필수",
  선필교: "선택교양",
  자율: "자율선택",
  일선: "일반선택",
};
/* 그 트랙에서의 이수 구분. 학교 자료가 '전공필수'처럼 풀어 쓴 곳(AI응용학과)도 저장하는 말인 '전필'로 맞춘다. */
export const categoryIn = (course, unit) =>
  majorCategory(membership(course || {}, unit));
/* 1학년은 트랙이 없어서 이수 구분으로, 2학년부터는 재학 트랙으로 묶는다. */
export function courseLabel(r, state, plan) {
  const c = studentContext(state);
  if (c.firstYear) {
    if (isMajor(r.category))
      return {
        order: 0,
        tone: "primary",
        text: CATEGORY[r.category] || "전공",
      };
    if (r.category === "교필")
      return { order: 1, tone: "secondary", text: CATEGORY.교필 };
    return { order: 2, tone: "general", text: CATEGORY[r.category] };
  }
  const basis = c.enrolled ? c : plan,
    unit = isMajor(r.category) && (r.unit || courseMap.get(r.course)?.unit);
  if (unit && unit === basis?.primary)
    return { order: 0, tone: "primary", text: "제1트랙" };
  if (unit && unit === basis?.secondary)
    return { order: 1, tone: "secondary", text: "제2트랙" };
  return { order: 2, tone: "general", text: "교양·기타" };
}
/* 이웃한 같은 이름은 한 번만 적는다. */
export function grouped(rows) {
  const groups = [];
  for (const row of rows) {
    const last = groups.at(-1);
    if (last?.label.text === row.label.text) last.rows.push(row);
    else groups.push({ label: row.label, rows: [row] });
  }
  return groups;
}
const byOrder = (a, b) =>
  a.label.order - b.label.order || a.label.text.localeCompare(b.label.text);
export function courseRow(r, state, plan) {
  const c = courseMap.get(r.course),
    again =
      !passedGrade(r.grade) &&
      plan?.terms?.find((t) => t.courses.includes(r.course));
  return {
    key: r.id,
    record: r,
    name: c?.name || r.course,
    credits: c?.credits || 0,
    passed: passedGrade(r.grade),
    label: courseLabel(r, state, plan),
    text: passedGrade(r.grade)
      ? ""
      : again
        ? `미이수입니다. ${semesterName(again.semester)}에 다시 들을 계획입니다.`
        : "미이수입니다.",
  };
}
export const creditsPassed = (rows) =>
  rows.reduce((n, r) => n + (r.passed ? r.credits : 0), 0);
/* 최근 학기부터. 거르지 않을 때는 이번 학기와 비어 있는 지난 학기도 보여 준다. */
export function courseTerms(state, plan, { query = "", semester = 0 } = {}) {
  const key = nameKey(query),
    rows = state.records
      .filter((r) => !semester || r.semester === semester)
      .map((r) => courseRow(r, state, plan))
      .filter(
        (r) =>
          !key ||
          nameKey(r.name).includes(key) ||
          nameKey(courseMap.get(r.record.course)?.code).includes(key),
      ),
    first = Math.min(state.semester, ...state.records.map((r) => r.semester)),
    terms = [];
  for (let s = state.semester; s >= first; s--) {
    const own = rows.filter((r) => r.record.semester === s).sort(byOrder);
    if (!own.length && (key || (semester && semester !== s))) continue;
    terms.push({
      semester: s,
      title: semesterName(s),
      now: s === state.semester,
      rows: own,
      credits: creditsPassed(own),
      groups: grouped(own),
    });
  }
  return terms;
}

/* ---------- 과목 찾기와 직접 적기 ---------- */
const own = (state) => {
  const c = studentContext(state);
  return c.enrolled
    ? [c.primary, c.secondary]
    : [state.track, state.secondaryTrack].filter((id) => TRACKS[id]);
};
export function courseUnit(course, state) {
  const mine = own(state).filter((u) => course.units?.includes(u));
  return { mine, unit: mine[0] || course.units?.[0] };
}
export function courseNote(course, state) {
  if (course.schoolImported)
    return [course.code, course.manual ? "직접 적은 과목" : "가져온 과목"]
      .filter(Boolean)
      .join(" · ");
  const { unit } = courseUnit(course, state),
    kind = categoryIn(course, unit),
    track = TRACKS[unit]?.name;
  return [
    course.code,
    [track, kind && kind !== "전선" && CATEGORY[kind]]
      .filter(Boolean)
      .join(" "),
  ]
    .filter(Boolean)
    .join(" · ");
}
/* 이름이 그 말로 시작하는 과목, 재학 트랙의 과목 순서로 보여 준다. */
export function searchCourses(query, state, limit = 40) {
  const key = nameKey(query);
  if (!key) return [];
  const mine = own(state),
    recorded = new Map(state.records.map((r) => [r.course, r]));
  return COURSES.filter((c) => !c.legacy || recorded.has(c.id))
    .map((c) => {
      const name = nameKey(c.name),
        code = nameKey(c.code),
        rank =
          name === key
            ? 0
            : name.startsWith(key) || code.startsWith(key)
              ? 1
              : name.includes(key)
                ? 2
                : 9;
      return {
        course: c,
        record: recorded.get(c.id),
        rank,
        near: mine.some((u) => c.units?.includes(u)) ? 0 : 1,
      };
    })
    .filter((x) => x.rank < 9)
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.near - b.near ||
        a.course.name.localeCompare(b.course.name, "ko"),
    )
    .slice(0, limit);
}
export const sameNameRecord = (name, state, except) =>
  state.records.find(
    (r) =>
      r.course !== except &&
      nameKey(courseMap.get(r.course)?.name) === nameKey(name),
  );
/* 과목 목록에 없는 과목. 가져온 과목과 같은 곳(schoolCourses)에 담고, 직접 적었다는 표시를 남긴다. */
export function manualCourse(name, credits, known = []) {
  let salt = "",
    id;
  do {
    id = `school-${schoolStableId(nameKey(name) + salt)}`;
    salt += "+";
  } while (known.some((c) => c.id === id && nameKey(c.name) !== nameKey(name)));
  return {
    id,
    code: "",
    name: name.trim(),
    credits,
    source: "https://info.hansung.ac.kr/",
    manual: true,
  };
}
/* 1학년 때 적은 전공 과목에는 트랙이 없다. 재학 트랙을 등록하면 그 트랙의 과목으로 잇는다. */
export const withTrackUnits = (records, primary, secondary) =>
  records.map((r) => {
    const c = courseMap.get(r.course),
      unit = [primary, secondary].find((u) => c?.units?.includes(u));
    return r.unit || !c?.official || !unit || !isMajor(r.category)
      ? r
      : { ...r, unit };
  });

/* ---------- 활동과 포인트 ---------- */
const TYPE = {
  비교과: { order: 0, tone: "program", text: "비교과" },
  교외: { order: 1, tone: "outside", text: "교외·상담" },
  상담: { order: 1, tone: "outside", text: "교외·상담" },
  기타: { order: 2, tone: "general", text: "기타" },
};
export const longDate = (d) => {
  const [y, m, day] = d.split("-").map(Number);
  return `${y}년 ${m}월 ${day}일`;
};
export const semesterOfDate = (date, state) =>
  activitySemester(date, state.semester);
const clampTerm = (n, max) => Math.min(max, Math.max(1, n));
/* 활동과 포인트는 따로 저장한다. 이름이 같고 학기가 가까우면 한 줄로 보여 준다. */
export function activityRows(state) {
  const left = [...(state.pointEntries || [])],
    rows = state.activities.map((a) => {
      const semester =
          a.semester ||
          clampTerm(semesterOfDate(a.date, state), state.semester),
        far = (p) => Math.abs(semesterOf(p.term, state) - semester),
        entry = left
          .filter((p) => nameKey(p.name) === nameKey(a.name) && far(p) <= 1)
          .sort((x, y) => far(x) - far(y))[0];
      if (entry) left.splice(left.indexOf(entry), 1);
      return {
        key: `activity-${a.id}`,
        activity: a,
        entry,
        name: a.name,
        semester,
        term: "",
        date: a.date,
        label: TYPE[a.type] || TYPE.기타,
      };
    });
  for (const p of left)
    rows.push({
      key: `point-${p.id}`,
      entry: p,
      name: p.name,
      semester: semesterOf(p.term, state),
      term: p.term,
      date: "",
      label: TYPE.비교과,
    });
  return rows.map((r) => {
    const a = r.activity,
      waiting = r.entry && !r.entry.approved;
    return {
      ...r,
      text: [
        a && longDate(a.date),
        a?.hours > 0 && `${a.hours}시간`,
        waiting
          ? "승인을 기다리고 있습니다."
          : a?.description?.trim() ||
            "배운 점을 적으면 포트폴리오에 옮겨 드릴게요.",
      ]
        .filter(Boolean)
        .join(" · "),
    };
  });
}
export function activityTerms(state, { query = "", semester = 0 } = {}) {
  const key = nameKey(query),
    terms = new Map();
  for (const row of activityRows(state)) {
    if (key && !nameKey(row.name).includes(key)) continue;
    if (semester && row.semester !== semester) continue;
    if (!terms.has(row.semester)) terms.set(row.semester, []);
    terms.get(row.semester).push(row);
  }
  return [...terms]
    .sort(([a], [b]) => b - a)
    .map(([s, rows]) => ({
      semester: s,
      title: semesterTitle(s, rows.find((r) => r.term)?.term || ""),
      rows,
      groups: grouped(
        rows.sort((a, b) => byOrder(a, b) || a.date.localeCompare(b.date)),
      ),
    }));
}
export function pointTerms(state) {
  const terms = new Map();
  for (const p of state.pointEntries || []) {
    if (!terms.has(p.term)) terms.set(p.term, []);
    terms.get(p.term).push(p);
  }
  const sum = (rows) => rows.reduce((n, p) => n + p.points, 0);
  return [...terms]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([term, rows]) => {
      const done = sum(rows.filter((p) => p.approved)),
        wait = sum(rows.filter((p) => !p.approved));
      return {
        term,
        title: semesterTitle(semesterOf(term, state), term),
        rows,
        text: [done > 0 && `${done}pt`, wait > 0 && `승인 대기 ${wait}pt`]
          .filter(Boolean)
          .join(" · "),
      };
    });
}

/* ---------- 비교과 프로그램 ---------- */
const DAY = 86400000;
export const today = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(now);
/* 모든 이름 앞에 붙은 학년도와 학기는 떼고 보여 준다. 원래 이름은 학교 공고에 있다. */
export const programName = (name) =>
  name
    .replace(
      /^(\[[^\]]+\]\s*)?(?:20\d{2}학년도|20\d{2}년|20\d{2}|\d{2}(?=-))(?:\s*-\s*[12])?(?:\s*[12]?\s*학기)?\s+/,
      "$1",
    )
    .trim() || name;
export function programs(query = "", now = today()) {
  const key = nameKey(query);
  return OFFICIAL.programs
    .filter((p) => !key || nameKey(p.name).includes(key))
    .map((p) => {
      const left = p.deadline
          ? Math.round((Date.parse(p.deadline) - Date.parse(now)) / DAY)
          : null,
        [, month, day] = (p.deadline || "").split("-").map(Number);
      return {
        id: p.id,
        program: p,
        name: programName(p.name),
        place: p.institution.replace(/^행정부서\s+/, ""),
        points: p.points,
        open: left === null || left >= 0,
        date: month ? `${month}월 ${day}일` : "",
        left: left === null ? "" : left === 0 ? "오늘까지" : `${left}일 남음`,
      };
    })
    .sort((a, b) => {
      const x = a.program.deadline || "9999",
        y = b.program.deadline || "9999";
      return (
        b.open - a.open || (a.open ? x.localeCompare(y) : y.localeCompare(x))
      );
    });
}
