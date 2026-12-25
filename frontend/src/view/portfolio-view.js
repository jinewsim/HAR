// 포트폴리오: 화면과 문서(PDF, 웹 문서)가 같은 내용을 쓴다. 고르지 않은 정보는 여기서부터 담지 않는다.
import { FIELDS, TRACKS, courseMap, passedGrade } from "../domain/engine.js";
import {
  activePlan,
  planning,
  reportPlanning,
} from "../domain/academic/academic-plan.js";
import { detailedRole } from "../domain/analysis/experience.js";
import { studentContext } from "../domain/student-context.js";
import { gpaText } from "./graduation-view.js";
import { josa } from "./job-view.js";
import {
  courseRow,
  creditsPassed,
  gradeText,
  isMajor,
  longDate,
  termText,
  today,
} from "./records.js";
import { fieldOf, jobName, yearOf } from "./student-view.js";

/* 밖으로 보내는 문서라 처음에는 모두 빠져 있다. */
export const NOTHING = {
  grades: false,
  points: false,
  graduation: false,
  counsel: false,
  email: false,
};
export const isCounsel = (a) => a.type === "상담";
/* 1학년에게는 졸업요건을, 상담 기록이 없는 학생에게는 상담을 묻지 않는다. */
export const optionsFor = (state) =>
  [
    ["grades", "성적과 평균 평점"],
    ["points", "비교과 포인트"],
    !studentContext(state).firstYear && ["graduation", "졸업요건 현황"],
    state.activities.some(isCounsel) && ["counsel", "상담 기록"],
    ["email", "이메일"],
  ].filter(Boolean);
export const validEmail = (text) =>
  text.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>".]+$/.test(text);

const monthOf = (date) => {
  const [y, m] = date.split("-").map(Number);
  return `${y}년 ${m}월`;
};
const text = (value) => (value || "").trim();

/* 긴 글은 첫 문장만 굵게, 나머지는 그 아래에 보여 준다. */
export function opening(value) {
  const line = value.replace(/\s+/g, " ").trim(),
    end = line.search(/[.!?](\s|$)/) + 1;
  return end ? [line.slice(0, end), line.slice(end).trim()] : [line, ""];
}

/* ---------- 학생이 적는 글 ---------- */
/* 로드맵을 저장하면 그때의 목표가 계획에 함께 남는다. */
export const goalOf = (state) =>
  text(reportPlanning(state, activePlan(state)).goal) ||
  text(planning(state).goal);
export const reflectionOf = (state) => text(planning(state).reflection);
/* 대표 로드맵에 남은 목표도 함께 고쳐야 화면마다 같은 목표가 나온다. */
export function withGoal(state, goal) {
  const plan = activePlan(state);
  return {
    ...state,
    planning: { ...planning(state), goal },
    savedPlans: state.savedPlans.map((p) =>
      p === plan && p.careerGoal !== undefined ? { ...p, careerGoal: goal } : p,
    ),
  };
}
export const withReflection = (state, reflection) => ({
  ...state,
  planning: { ...planning(state), reflection },
});
export const withEmail = (state, email) => ({
  ...state,
  planning: { ...planning(state), email },
});

/* ---------- 문서에 담을 내용 ---------- */
export const jobOf = (state) =>
  detailedRole(state.roleId)?.name || jobName(state);
/* 최근 활동부터. 상담 기록은 고른 때만 담는다. */
export const activitiesOf = (state, options = NOTHING) =>
  state.activities
    .filter((a) => options.counsel || !isCounsel(a))
    .map((a, i) => ({ a, i }))
    .sort((x, y) => y.a.date.localeCompare(x.a.date) || x.i - y.i)
    .map(({ a }) => ({
      id: a.id,
      name: a.name,
      month: monthOf(a.date),
      kind: [
        { 교외: "교외 활동", 기타: "" }[a.type] ?? a.type,
        text(a.organization),
      ]
        .filter(Boolean)
        .join(" · "),
      learned: text(a.description),
      link: text(a.evidenceUrl),
    }));
/* 이수한 과목만. 재학 트랙을 등록한 학생은 트랙마다, 그 밖에는 전공과 교양으로 나눈다. */
export function courseGroups(state) {
  const c = studentContext(state),
    plan = activePlan(state),
    single = c.enrolled && c.primary === c.secondary,
    groups = new Map(),
    put = (key, order, name, screen, row) => {
      if (!groups.has(key))
        groups.set(key, { key, order, name, screen, rows: [] });
      groups.get(key).rows.push(row);
    };
  for (const r of state.records) {
    if (!passedGrade(r.grade)) continue;
    const row = courseRow(r, state, plan),
      unit = r.unit || courseMap.get(r.course)?.unit;
    if (!isMajor(r.category)) {
      put("general", 3, "교양", "교양", {
        ...row,
        other: r.category === "일선",
      });
      continue;
    }
    if (c.firstYear) put("major", 0, row.label.text, row.label.text, row);
    else if (c.enrolled && !single && unit === c.primary)
      put("primary", 0, TRACKS[unit].name, "제1트랙 전공", row);
    else if (c.enrolled && !single && unit === c.secondary)
      put("secondary", 1, TRACKS[unit].name, "제2트랙 전공", row);
    else if (c.enrolled && !(single && unit === c.primary))
      put("other", 2, "그 밖의 전공", "그 밖의 전공", row);
    else put("major", 0, "전공", "전공", row);
  }
  return [...groups.values()]
    .sort((a, b) => a.order - b.order)
    .map((g) => {
      const mixed = g.key === "general" && g.rows.some((r) => r.other),
        same = g.rows.every((r) => r.label.text === g.rows[0].label.text),
        name = mixed
          ? "교양·일반선택"
          : c.firstYear && g.key === "major" && !same
            ? "전공"
            : g.name;
      return {
        key: g.key,
        name,
        screen: c.firstYear || mixed ? name : g.screen,
        credits: creditsPassed(g.rows),
        rows: g.rows
          .sort(
            (a, b) =>
              a.record.semester - b.record.semester ||
              a.name.localeCompare(b.name, "ko"),
          )
          .map((r) => ({
            key: r.key,
            name: r.name,
            credits: r.credits,
            semester: r.record.semester,
            when: c.firstYear
              ? `${r.record.semester}학기`
              : `${Math.ceil(r.record.semester / 2)}학년`,
            grade: gradeText(r.record.grade),
          })),
      };
    });
}
export const courseLine = (rows) =>
  rows.length > 3
    ? `${rows
        .slice(0, 2)
        .map((r) => r.name)
        .join(", ")} 외 ${rows.length - 2}과목`
    : rows.map((r) => r.name).join(", ");
/* 학기 목표는 로드맵 화면에 적은 것을 쓴다. */
function yearGoals(state) {
  const now = planning(state).semesterGoals,
    goals = Object.values(now).some(text)
      ? now
      : activePlan(state)?.semesterGoals || {},
    years = [1, 2, 3, 4].map((year) => ({
      year,
      now: year === yearOf(state),
      past: year < yearOf(state),
      goals: [year * 2 - 1, year * 2]
        .map((s) => text(goals[s]))
        .filter(Boolean),
    }));
  return years.some((y) => y.goals.length) ? years : null;
}
function facts(state) {
  const c = studentContext(state),
    field = fieldOf(state),
    end = state.expectedGraduation && monthOf(state.expectedGraduation);
  return [
    c.firstYear
      ? field && ["관심 분야", FIELDS[field].name]
      : ["희망 직무", jobOf(state)],
    ["소속", "한성대학교", text(state.homeUnit)],
    c.enrolled
      ? [
          c.primary === c.secondary ? "전공" : "전공 트랙",
          ...new Set([c.primary, c.secondary].map((id) => TRACKS[id].name)),
        ]
      : ["학년", `${yearOf(state)}학년 ${state.semester % 2 ? 1 : 2}학기`],
    [
      "재학 기간",
      `${state.entryYear || 2025}년 ${state.entryType === "transfer" ? "편입" : "입학"}`,
      end && `${end} 졸업 예정`,
    ],
  ]
    .filter(Boolean)
    .map(([name, ...values]) => ({ name, values: values.filter(Boolean) }));
}
function pointsOf(state, advice) {
  const rows = (state.pointEntries || [])
      .filter((p) => p.approved)
      .sort((a, b) => b.term.localeCompare(a.term))
      .map((p) => [p.name, termText(p.term), `${p.points}pt`]),
    before = advice.points.baseline;
  if (before > 0) rows.push(["이전에 인정받은 포인트", "", `${before}pt`]);
  return rows.length ? { total: `${advice.points.total}pt`, rows } : null;
}
function requirementsOf(state, advice, points) {
  const g = advice.graduation,
    total = g.requirements.find((r) => r.id === "total"),
    general = ["required", "elective", "free"].reduce(
      (n, k) => n + (g.general[k] || 0),
      0,
    ),
    credit = (name, target, value) => [
      name,
      `기준 ${target}학점`,
      `${value}학점`,
    ];
  return {
    basis: `${state.entryYear || 2025}학번 기준`,
    rows: [
      credit("전체 학점", total.target, total.value),
      // 재학 트랙을 등록하기 전에는 추천 트랙으로 계산한 값이라 밖으로 내보내지 않는다.
      ...(studentContext(state).enrolled
        ? g.major.map((m) =>
            credit(
              g.major.length > 1 ? `${TRACKS[m.unit].name} 전공` : "전공",
              m.goal,
              m.total,
            ),
          )
        : []),
      ...(g.hasDetailedGeneral ? [credit("교양", 31, general)] : []),
      ...(points && g.point.required
        ? [
            [
              "비교과 포인트",
              `기준 ${g.point.required}pt`,
              `${g.point.total}pt`,
            ],
          ]
        : []),
    ],
  };
}
/* 문서 하나에 들어갈 모든 것. 비어 있는 항목은 null이거나 빈 목록이고, 문서에서는 이름까지 빠진다. */
export function portfolioOf(state, advice, options = NOTHING, email = "") {
  const first = studentContext(state).firstYear,
    groups = courseGroups(state);
  return {
    first,
    name: state.name,
    date: longDate(today()),
    goal: first ? "" : goalOf(state),
    email: options.email && validEmail(text(email)) ? text(email) : "",
    facts: facts(state),
    years: first ? null : yearGoals(state),
    activities: activitiesOf(state, options),
    reflection: reflectionOf(state),
    courses: options.grades
      ? groups
      : groups.map((g) => ({
          ...g,
          rows: g.rows.map(({ grade, ...row }) => row),
        })),
    gpa:
      options.grades && advice.analysis.gpa > 0
        ? gpaText(advice.analysis.gpa)
        : "",
    points: options.points ? pointsOf(state, advice) : null,
    graduation:
      options.graduation && !first
        ? requirementsOf(state, advice, options.points)
        : null,
  };
}

/* ---------- 채운 항목 ---------- */
export function filledOf(state, options = NOTHING) {
  const first = studentContext(state).firstYear,
    activities = activitiesOf(state, options),
    parts = [
      first ? [!!fieldOf(state), "관심 분야"] : [!!goalOf(state), "진로 목표"],
      !first && [!!activePlan(state), "로드맵"],
      [
        activities.length > 0 && activities.every((a) => a.learned),
        activities.length ? "활동에서 배운 점" : "활동",
      ],
      [!!reflectionOf(state), "돌아보기"],
      [state.records.some((r) => passedGrade(r.grade)), "교과"],
    ].filter(Boolean),
    left = parts.filter(([done]) => !done).map(([, name]) => name),
    names =
      left.length === 2
        ? `${josa(left[0], "과", "와")} ${left[1]}`
        : left.join(", ");
  return {
    done: parts.length - left.length,
    total: parts.length,
    // 아무것도 적지 않은 학생에게는 기록을 옮기는 일부터 권한다.
    empty:
      !state.records.length &&
      !state.activities.length &&
      !goalOf(state) &&
      !reflectionOf(state) &&
      !activePlan(state),
    text: left.length
      ? `${josa(names, "이", "가")} 비어 있습니다.`
      : "모든 항목을 채웠습니다.",
  };
}
