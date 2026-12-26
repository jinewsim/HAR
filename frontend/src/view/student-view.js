// 화면에 보여 줄 말과 순서만 정한다. 추천·학점·졸업 계산은 domain의 결과를 그대로 쓴다.
import {
  COURSES,
  FIELDS,
  JOBS,
  PROGRAMS,
  TRACKS,
  courseMap,
  membership,
  passedGrade,
  semesterName,
} from "../domain/engine.js";
import { activePlan, planning } from "../domain/academic/academic-plan.js";
import { majorCategory } from "../domain/recommendation/restrictions.js";
import {
  TRACK_POLICY_SOURCE,
  studentContext,
} from "../domain/student-context.js";
import { courseName } from "./graduation-view.js";
import { firstCourse, learns } from "./track-guide.js";

export const VIEWS = {
  home: { title: "홈", icon: "home" },
  tracks: { title: "분야 탐색", icon: "search" },
  track: { title: "트랙 자세히" },
  alltracks: { title: "전체 트랙 찾기" },
  compare: { title: "트랙 비교", icon: "branch" },
  roadmap: { title: "로드맵", icon: "roadmap" },
  records: { title: "기록", icon: "records" },
  competency: { title: "직무 준비", icon: "target" },
  replay: { title: "리플레이", icon: "replay" },
  graduation: { title: "졸업요건", icon: "graduation" },
  portfolio: { title: "포트폴리오", icon: "portfolio" },
  public: { title: "공개 로드맵", icon: "recommend" },
  monitoring: { title: "계획과 실적", icon: "dashboard" },
  // 다른 화면에서 들어가는 안쪽 화면
  profile: { title: "학업 프로필" },
  goal: { title: "목표·트랙 변경", parent: "roadmap" },
  saved: { title: "저장한 로드맵", parent: "roadmap" },
  connect: { title: "학교 기록 가져오기", parent: "records" },
  course: { title: "교과 추가하기", parent: "records" },
  activity: { title: "활동 추가하기", parent: "records" },
  points: { title: "비교과 포인트", parent: "records" },
  programs: { title: "비교과 프로그램 찾기", parent: "records" },
  login: { title: "로그인" },
};
/* 안쪽 화면이 속한 메뉴. 1학년에게는 탐색이 메뉴에 있고, 2학년부터는 로드맵에서 들어간다. */
export function parentOf(view, state) {
  const first = yearOf(state) === 1;
  if (["track", "alltracks"].includes(view))
    return first ? "tracks" : "roadmap";
  if (["tracks", "compare"].includes(view)) return first ? null : "roadmap";
  return VIEWS[view].parent || null;
}
/* 메뉴에서 바로 갈 수 있는 안쪽 화면. 어떤 화면이든 메뉴를 펼치고 한 번 더 누르면 도착한다.
   전체 트랙 찾기만 분야 탐색 안에 둔다.
   펼치면 위의 이름이 묶음 제목처럼 보이므로, 그 화면도 첫 줄에 한 번 더 둔다. */
const SUB = {
  roadmap: [
    ["roadmap", "내 로드맵"],
    ["goal", "목표·트랙 변경"],
    ["compare", "트랙 비교"],
    ["tracks", "분야 탐색"],
    ["saved", "저장한 로드맵"],
  ],
  records: [
    ["records", "내 기록"],
    ["course", "교과 추가"],
    ["activity", "활동 추가"],
    ["connect", "학교 기록 가져오기"],
    ["points", "비교과 포인트"],
    ["programs", "비교과 프로그램 찾기"],
  ],
};
/* 1학년은 목표와 저장한 로드맵을 쓰지 않고, 비교와 탐색은 메뉴에 있다.
   4학년은 새 분야를 둘러볼 일이 적어 분야 탐색을 뺀다. */
export function submenuOf(id, state) {
  const year = yearOf(state);
  if (id === "roadmap" && year === 1) return [];
  return (SUB[id] || []).filter(([to]) => to !== "tracks" || year < 4);
}
const ALIAS = { dashboard: "home" };
export const resolveView = (id) =>
  Object.hasOwn(VIEWS, id) ? id : Object.hasOwn(ALIAS, id) ? ALIAS[id] : "home";

export const yearOf = (state) => Math.min(4, Math.ceil(state.semester / 2));
const MENUS = {
  1: ["tracks", "compare", "roadmap", "records"],
  2: ["roadmap", "records", "competency", "replay"],
  3: ["roadmap", "competency", "records", "graduation"],
  4: ["graduation", "portfolio", "roadmap", "records"],
};
const REST = ["competency", "graduation", "portfolio", "replay"];
/* 홈 아래 네 개는 학년마다 중요한 순서. 나머지는 더보기에 넣는다. */
export function menuFor(state) {
  const year = yearOf(state),
    main = ["home", ...MENUS[year]];
  return {
    main,
    more: [
      ...REST.filter(
        (id) => !main.includes(id) && !(year === 1 && id === "competency"),
      ),
      "public",
      ...(year === 1 ? [] : ["monitoring"]),
    ],
  };
}

/* ---------- 1학년: 관심 분야와 트랙 조합 ---------- */
const EXAMPLE = {
  data: "data",
  ai: "ai",
  web: "web",
  design: "visualdesign",
  human: "historycontent",
  business: "management",
  engineering: "electronics",
  arts: "koreandance",
  global: "englishcontent",
  life: "entrepreneur",
};
export const FIELD_TILES = Object.entries(FIELDS).map(([id, f]) => ({
  id,
  name: f.name,
  example: `${TRACKS[EXAMPLE[id]].name} 등`,
}));
export const fieldOf = (state) =>
  Object.keys(FIELDS).find((id) =>
    (state.interests || []).includes(FIELDS[id].name),
  ) || null;
export const withField = (state, id) => ({
  ...state,
  interests: [
    FIELDS[id].name,
    ...(state.interests || []).filter(
      (x) => !Object.values(FIELDS).some((f) => f.name === x),
    ),
  ],
  // 1학년은 분야가 바뀌면 전에 고른 조합이 맞지 않으므로 다시 고르게 한다. 2학년부터는 트랙을 지킨다.
  ...(yearOf(state) === 1 ? { track: "auto", secondaryTrack: "auto" } : {}),
});
const PAIRS = {
  data: [
    ["web", "분석한 결과를 웹 서비스로 만드는 법까지 배웁니다."],
    ["businessanalytics", "데이터로 경영의 문제를 푸는 법까지 배웁니다."],
    ["mobile", "분석한 결과를 모바일 앱에 담는 법까지 배웁니다."],
  ],
};
/* AI·수학에는 트랙이 없어서, 다른 학과 학생에게는 AI를 배우는 두 트랙을 보여 준다. */
const AI_PAIRS = [
  {
    primary: "data",
    secondary: "robotics",
    text: "데이터를 다루고 로봇에 적용하는 법까지 배웁니다.",
  },
  {
    primary: "data",
    secondary: "industrialdata",
    text: "데이터와 AI로 생산 현장의 문제를 푸는 법까지 배웁니다.",
  },
  {
    primary: "robotics",
    secondary: "mechanical",
    text: "로봇의 몸체를 설계하고 제어하는 법까지 배웁니다.",
  },
];
/* 둘러볼 조합. 분야의 트랙 하나에 같은 학부, 같은 분야의 트랙을 하나씩 붙인다. */
export function trackPairs(field, homeUnit) {
  if (!field) return [];
  if (field === "ai" && homeUnit !== TRACKS.ai.name) return AI_PAIRS;
  const usable = Object.entries(TRACKS).filter(
      ([, t]) => t.kind === "트랙" && !t.legacy && !t.special,
    ),
    own = usable.filter(
      ([id, t]) => t.field === field && !t.secondOnly && id !== "selfdesigned",
    ),
    second = Object.entries(TRACKS).find(
      ([, t]) => t.field === field && t.secondOnly && !t.legacy,
    )?.[0];
  // 창업트랙처럼 제2트랙으로만 고를 수 있으면 앞에 올 트랙을 바꿔 가며 보여 준다.
  if (!own.length && second) {
    const first = usable.filter(([, t]) => !t.secondOnly),
      mine = first.filter(([, t]) => homeUnit && t.faculty === homeUnit),
      common = first.filter(([id]) =>
        ["management", "web", "visualdesign"].includes(id),
      );
    return (mine.length >= 3 ? mine : common).slice(0, 3).map(([id, t]) => ({
      primary: id,
      secondary: second,
      text: learns(id),
    }));
  }
  const base = (own.find(
    ([id, t]) => id === EXAMPLE[field] && t.faculty === homeUnit,
  ) ||
    own.find(([, t]) => t.faculty === homeUnit) ||
    own.find(([id]) => id === EXAMPLE[field]) ||
    own[0])?.[0];
  if (!base)
    return Object.entries(TRACKS)
      .filter(([, t]) => t.field === field && !t.special && !t.legacy)
      .slice(0, 3)
      .map(([id, t]) => ({
        primary: id,
        secondary: null,
        text: learns(id),
      }));
  if (PAIRS[field] && base === EXAMPLE[field])
    return PAIRS[field].map(([secondary, text]) => ({
      primary: base,
      secondary,
      text,
    }));
  const same = usable.filter(
      ([id, t]) =>
        id !== base &&
        id !== "selfdesigned" &&
        t.faculty === TRACKS[base].faculty,
    ),
    near = own.filter(
      ([id, t]) => id !== base && t.faculty !== TRACKS[base].faculty,
    );
  const picked = [same[0], near[0], same[1], near[1], same[2]]
    .filter(Boolean)
    .slice(0, 3);
  return picked.map(([id, t]) => ({
    primary: base,
    secondary: id,
    text: learns(id),
  }));
}
export const pairName = (p) =>
  [p.primary, p.secondary]
    .filter(Boolean)
    .map((id) => TRACKS[id].name)
    .join(" + ");
/* 1학년이 고른 조합. 하나라도 비어 있으면 아직 고르기 전이다. */
export const chosenPair = (state) =>
  studentContext(state).firstYear &&
  TRACKS[state.track] &&
  TRACKS[state.secondaryTrack] &&
  state.track !== state.secondaryTrack
    ? { primary: state.track, secondary: state.secondaryTrack }
    : null;
/* 학년마다 꼭 듣는 전공필수 과목. */
export function requiredByYear(unit, year) {
  return COURSES.filter((c) => {
    const m = c.units?.includes(unit) && membership(c, unit);
    return m && majorCategory(m) === "전필" && m.year === year;
  })
    .map((course) => ({ course, semester: membership(course, unit).semester }))
    .sort((a, b) => (a.semester || 3) - (b.semester || 3));
}

/* ---------- 과목 ---------- */
export const courseOf = (id) => courseMap.get(id);
const CATEGORY = { 전기: "전공기초", 전필: "전공필수", 전선: "전공선택" };
export function courseReason(id, unit, plan) {
  const course = courseOf(id),
    m = course && TRACKS[unit] && membership(course, unit);
  if (!m) return "";
  const kind = CATEGORY[majorCategory(m)] || "전공",
    shared =
      course.units.includes(plan.primary) &&
      course.units.includes(plan.secondary);
  if (majorCategory(m) === "전필")
    return `${TRACKS[unit].name} ${kind} 과목입니다.`;
  const when = [m.year && `${m.year}학년`, m.semester && `${m.semester}학기`]
    .filter(Boolean)
    .join(" ");
  return `${shared ? "두 트랙 공통" : TRACKS[unit].name} ${[when, kind].filter(Boolean).join(" ")} 과목입니다.`;
}

/* ---------- 홈 ---------- */
export const isFirstHome = (state) =>
  studentContext(state).firstYear
    ? !fieldOf(state)
    : !state.records.length && !state.activities.length;
export function creditsOf(advice) {
  const total = advice.graduation.requirements.find((r) => r.id === "total");
  return {
    earned: total.value,
    target: total.target,
    left: Math.max(0, total.target - total.value),
  };
}
export function currentSuggestions(state, advice) {
  const plan = advice.roadmap,
    term = plan.terms.find((t) => t.semester === state.semester);
  return {
    courses: (term?.courses || []).map((id) => {
      const unit = term.units?.[id];
      return {
        id,
        name: courseName(courseOf(id)) || id,
        credits: courseOf(id)?.credits || 0,
        tone: unit === plan.secondary ? "secondary" : "primary",
        track: unit === plan.secondary ? "제2트랙" : "제1트랙",
        reason: state.records.some(
          (r) => r.course === id && !passedGrade(r.grade),
        )
          ? "지난 학기에 이수하지 못한 과목입니다."
          : courseReason(id, unit, plan),
      };
    }),
    program: PROGRAMS.find((p) => p.id === term?.program) || null,
  };
}
export function stepsFor(state, navigate) {
  const c = studentContext(state),
    p = planning(state),
    saved = {
      title: "대표 로드맵 저장하기",
      done: !!activePlan(state),
      onClick: () => navigate("roadmap"),
    };
  if (c.firstYear)
    return [
      {
        title: "관심 분야 고르기",
        done: !!fieldOf(state),
        onClick: () => navigate("profile"),
      },
      {
        title: "트랙 조합 비교하기",
        done: !!chosenPair(state),
        onClick: () => navigate("compare"),
      },
      {
        title: "학교에서 트랙 신청하기",
        done: false,
        href: TRACK_POLICY_SOURCE,
      },
    ];
  if (yearOf(state) === 4)
    return [
      saved,
      {
        title: "활동 성과 적기",
        done: state.activities.some((a) => a.description?.trim()),
        onClick: () => navigate("records", { tab: "activities" }),
      },
      {
        title: "배운 점 정리하기",
        done: !!p.reflection.trim(),
        onClick: () => navigate("portfolio"),
      },
    ];
  return [
    {
      title: "재학 트랙 등록하기",
      done: c.enrolled,
      onClick: () => navigate("profile"),
    },
    saved,
    {
      title: "학기가 끝나면 성적 기록하기",
      done: false,
      onClick: () => navigate("course"),
    },
  ];
}
/* 4학년 홈: 아직 채우지 못한 졸업요건만 보여 준다. */
export function remainingRequirements(advice) {
  const g = advice.graduation,
    rows = g.major
      .map((m, i) => ({
        id: m.unit,
        tone: i ? "secondary" : "primary",
        label: i ? "제2트랙" : "제1트랙",
        title: "전공 학점",
        text: `${m.goal}학점 중 ${m.total}학점을 이수했습니다.`,
        end: `${m.goal - m.total}학점`,
        left: m.goal - m.total,
      }))
      .filter((m) => m.left > 0);
  if (g.point.remaining > 0)
    rows.push({
      id: "points",
      tone: "program",
      label: "비교과",
      title: "비교과 포인트",
      text: `${g.point.required}pt 중 ${g.point.total}pt를 적립했습니다.`,
      end: `${g.point.remaining}pt`,
    });
  rows.push({
    id: "certificate",
    title: "졸업인증",
    text: "트랙마다 기준이 다릅니다. 학교 공지를 확인해 주세요.",
    end: "확인 필요",
  });
  return rows;
}

/* ---------- 로드맵 표 ---------- */
const MAJOR = ["전기", "전필", "전선"];
const toneOf = (unit, plan) =>
  unit === plan.primary
    ? "primary"
    : unit === plan.secondary
      ? "secondary"
      : "general";
const credit = (n) => `${n}학점`;
const kindOf = ({ record, course, unit }) => {
  const m = courseOf(course) && membership(courseOf(course), unit);
  return record?.category || (m && majorCategory(m));
};
function recordItem(r, plan) {
  const c = courseOf(r.course),
    major = !r.category || MAJOR.includes(r.category),
    own = r.unit || c?.unit,
    // 1학년이 트랙을 둘러볼 때는 그 트랙에서도 인정하는 과목이면 그 트랙에 놓는다.
    unit = !major
      ? null
      : plan.trial && toneOf(own, plan) === "general"
        ? [plan.primary, plan.secondary].find((u) => c?.units?.includes(u)) ||
          own
        : own,
    passed = passedGrade(r.grade);
  return {
    key: `${r.course}-${r.semester}`,
    kind: "record",
    record: r,
    course: r.course,
    unit,
    name: courseName(c) || r.course,
    credits: c?.credits || 0,
    tone: toneOf(unit, plan),
    state: passed ? "passed" : "failed",
    detail: `${r.grade} · ${credit(c?.credits || 0)}`,
    why: courseReason(r.course, unit, plan),
    semester: r.semester,
  };
}
function suggestedItem(id, term, plan, state) {
  const c = courseOf(id),
    unit = term.units?.[id],
    again = state.records.some((r) => r.course === id && !passedGrade(r.grade));
  return {
    key: `${id}-${term.semester}`,
    kind: "course",
    course: id,
    unit,
    name: courseName(c) || id,
    credits: c?.credits || 0,
    tone: toneOf(unit, plan),
    state: "recommended",
    detail: `${again ? "재수강 · " : ""}${credit(c?.credits || 0)}`,
    why: again
      ? "지난 학기에 이수하지 못한 과목입니다."
      : courseReason(id, unit, plan),
    semester: term.semester,
  };
}
const dateText = (d) => {
  const [, m, day] = d.split("-").map(Number);
  return `${m}월 ${day}일`;
};
function activityItems(state, semester, term) {
  const p = planning(state),
    tasks = p.tasks.filter((t) => t.semester === semester),
    done = state.activities.filter((a) => a.semester === semester),
    tone = (type) => (type === "비교과" ? "program" : "outside");
  const program = PROGRAMS.find((x) => x.id === term?.program);
  return [
    ...tasks.map((task) => {
      const passed = state.activities.some((a) => a.planTaskId === task.id);
      return {
        key: `task-${task.id}`,
        kind: "task",
        task,
        name: task.name,
        tone: tone(task.type),
        state: passed ? "passed" : "planned",
        detail: passed
          ? "활동 기록"
          : task.dueDate
            ? dateText(task.dueDate)
            : "날짜 미정",
        why: task.note || "",
        semester,
      };
    }),
    ...done
      .filter((a) => !tasks.some((t) => t.id === a.planTaskId))
      .map((activity) => ({
        key: `activity-${activity.id}`,
        kind: "activity",
        activity,
        name: activity.name,
        tone: tone(activity.type || "기타"),
        state: "passed",
        detail: activity.type === "상담" ? "상담 기록" : "활동 기록",
        why: activity.description || "",
        semester,
      })),
    ...(program
      ? [
          {
            key: `program-${program.id}`,
            kind: "program",
            program,
            name: program.name,
            tone: "program",
            state: "recommended",
            detail: program.points ? `${program.points}pt` : "공고 확인",
            why: "공고를 확인한 뒤 계획에 추가해 주세요.",
            semester,
          },
        ]
      : []),
  ];
}
const sum = (items, state) =>
  items.filter((x) => x.state === state).reduce((n, x) => n + x.credits, 0);
export function creditText(items) {
  const done = sum(items, "passed"),
    next = sum(items, "recommended");
  return [done && `이수 ${done}`, next && `추천 ${next}`]
    .filter(Boolean)
    .join(" · ")
    .concat(done || next ? "학점" : "");
}
/* 조합을 고르기 전에는 목표도 트랙도 없다. 고른 분야의 트랙에서 처음 듣는 전공기초만 놓는다. */
function firstTerm(state, semester) {
  const units = {},
    names = new Set(
      state.records
        .filter((r) => passedGrade(r.grade))
        .map((r) => courseName(courseOf(r.course))),
    );
  for (const { primary } of trackPairs(fieldOf(state), state.homeUnit)) {
    const course = firstCourse(primary),
      open = course?.seasons.find((n) => n >= state.semester);
    if (!course || open !== semester || names.has(course.name)) continue;
    names.add(course.name);
    units[course.id] = primary;
  }
  return { semester, units, courses: Object.keys(units) };
}
/* 여덟 학기 표. 1학년이 조합을 고르면 2학년부터는 학년별 전공필수로 묶는다. */
export function roadmapTable(state, advice) {
  const plan = advice.roadmap,
    pair = chosenPair(state),
    first = studentContext(state).firstYear,
    open = first && !pair,
    goals = planning(state).semesterGoals,
    basis = pair
      ? { ...pair, trial: true }
      : open
        ? { primary: "", secondary: "" }
        : plan;
  const columns = Array.from({ length: first ? 2 : 8 }, (_, i) => {
    const semester = i + 1,
      term = open
        ? firstTerm(state, semester)
        : plan.terms.find((t) => t.semester === semester);
    const courses = [
      ...state.records
        .filter((r) => r.semester === semester)
        .map((r) => recordItem(r, basis)),
      ...(term?.courses || []).map((id) =>
        suggestedItem(id, term, basis, state),
      ),
    ].map((x) => (open && x.unit ? { ...x, tone: "primary" } : x));
    return {
      id: semester,
      semester,
      title: semesterName(semester),
      when:
        semester < state.semester
          ? "past"
          : semester === state.semester
            ? "now"
            : "next",
      goal: goals[semester] || "",
      courses,
      activities: activityItems(state, semester, term),
      credits: creditText(courses),
    };
  });
  if (pair)
    for (const year of [2, 3, 4])
      columns.push({
        id: `y${year}`,
        title: `${year}학년`,
        when: "next",
        goal: "",
        activities: [],
        credits: "",
        courses: [pair.primary, pair.secondary].flatMap((unit) =>
          requiredByYear(unit, year).map(({ course, semester }) => ({
            key: `${course.id}-${unit}-y${year}`,
            kind: "required",
            course: course.id,
            unit,
            name: course.name,
            credits: course.credits,
            tone: unit === pair.primary ? "primary" : "secondary",
            state: "recommended",
            status: "전공필수",
            detail: semester ? `${semester}학기` : credit(course.credits),
            why: `${TRACKS[unit].name} ${year}학년 전공필수 과목입니다.`,
          })),
        ),
      });
  const major = columns.flatMap((x) => x.courses).filter((x) => x.unit);
  return {
    columns,
    plan: basis,
    pair,
    first,
    // 조합을 고르기 전에는 전공이 한 줄이다. 전공기초만 있을 때만 전공기초라고 부른다.
    major: major.every((x) => kindOf(x) === "전기") ? "전공기초" : "전공",
    guide:
      open && !fieldOf(state)
        ? "관심 분야를 고르면 처음 듣는 전공 과목을 보여 드릴게요."
        : "",
  };
}
export const FIRST_YEAR_TODO = [
  "입문 과목 듣기",
  "트랙 신청하기",
  "전공 시작하기",
  "전공필수 채우기",
  "졸업인증 준비하기",
];
/* 로드맵을 그린 두 트랙. 재학 트랙을 등록하기 전이면 '예상 트랙'이라고 밝힌다. */
export function trackLine(state, plan) {
  const names = [...new Set([plan.primary, plan.secondary])].map(
    (id) => TRACKS[id].name,
  );
  return `${studentContext(state).enrolled ? "" : "예상 트랙 "}${names.join(" + ")}`;
}
export const jobName = (state) => JOBS[state.job].name;
/* 받침에 따라 '으로'와 '로'를 고른다. */
export function withRo(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const last = code >= 0 && code < 11172 ? code % 28 : 0;
  return `${word}${last === 0 || last === 8 ? "로" : "으로"}`;
}
