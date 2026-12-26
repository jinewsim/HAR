// 졸업요건 화면에 보여 줄 줄과 문장을 만든다. 이수 학점은 domain의 결과를 쓰고,
// 여기서는 로드맵에 있는 학점과 자유 학점을 나눠 '더 필요한 학점'을 구한다.
import {
  TRACKS,
  courseMap,
  membership,
  passedGrade,
  semesterName,
} from "../domain/engine.js";
import {
  majorCategory,
  restrictedCourse,
} from "../domain/recommendation/restrictions.js";
import { studentContext } from "../domain/student-context.js";
import { OFFICIAL } from "../data/official-data.js";
import { coursesIn, openSemester, takenNames } from "./added-courses.js";
import { nameKey } from "./records.js";

/* 두 전공을 함께 이수할 때 트랙마다 채우는 학점(융합전공Ⅰ). */
const MAJOR = [
    ["basic", "전공기초", "전기", 3],
    ["required", "전공필수", "전필", 15],
    ["elective", "전공선택", "전선", 21],
  ],
  GENERAL = [
    ["required", "교양필수", "교필", 13],
    ["elective", "선택필수교양", "선필교", 15],
    ["free", "자율선택", "자율", 3],
  ],
  GENERAL_TEXT = {
    교필: "모든 학생이 듣는 기본 과목입니다.",
    선필교: "여러 영역에서 골라 듣는 과목입니다.",
    자율: "원하는 교양 과목으로 채웁니다.",
  },
  COUNT = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟"];
export const countWord = (n) => COUNT[n] || n;
export const gpaText = (n) =>
  (Math.floor((n + Number.EPSILON) * 100) / 100).toFixed(2);
/* 받침에 따라 '이'와 '가'를 고른다. */
export function withGa(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return `${word}${code >= 0 && code < 11172 && code % 28 ? "이" : "가"}`;
}
/* 학교 자료의 띄어쓰기와 대문자 실수만 고쳐 보여 준다. */
const NAMES = {
  "경영데이터 베이스론": "경영데이터베이스론",
  Ios프로그래밍: "iOS프로그래밍",
};
export const courseName = (course) => NAMES[course?.name] || course?.name || "";
const nameOf = (id) => courseName(courseMap.get(id)) || id;

export const graduationTracks = (state, plan) => {
  const c = studentContext(state),
    { primary, secondary } = c.enrolled ? c : plan;
  return [...new Set([primary, secondary])];
};
/* 졸업인증에 필요한 과목. 학교 안내에 과목 이름이 적힌 트랙만 있다. */
export const certificateCourses = (unit) =>
  coursesIn(unit).filter((c) =>
    (OFFICIAL.units[unit]?.review?.graduationCoursePatterns || []).some((p) =>
      nameKey(c.name).includes(nameKey(p)),
    ),
  );

function plannedText(row) {
  const names = row.courses.map((x) => nameOf(x.id));
  if (!row.left) return "남은 과목이 모두 로드맵에 있습니다.";
  if (!names.length) return "로드맵에 아직 과목이 없습니다.";
  return names.length > 1
    ? `${names[0]} 외 ${names.length - 1}과목이 로드맵에 있습니다.`
    : `${withGa(names[0])} 로드맵에 있습니다.`;
}

/* 이수, 로드맵에 있음, 더 필요로 나눈 졸업까지의 학점. */
export function creditRows(state, advice) {
  const g = advice.graduation,
    plan = advice.roadmap,
    units = graduationTracks(state, plan),
    single = units.length === 1,
    total = g.requirements.find((r) => r.id === "total"),
    rows = [];
  let counted = 0;
  const row = (key, group, title, value, target, more = {}) => {
    const r = {
      key,
      group,
      title,
      value: Math.min(value, target),
      target,
      planned: 0,
      courses: [],
      ...more,
    };
    counted += r.value;
    rows.push(r);
    return r;
  };
  const places = {};
  units.forEach((unit, i) => {
    const m = g.major.find((x) => x.unit === unit),
      group = {
        tone: i ? "secondary" : "primary",
        text: single ? "전공" : i ? "제2트랙" : "제1트랙",
      };
    if (single) {
      places[unit] = {
        all: row(`${unit}-all`, group, "전공 학점", m.total, m.goal, { unit }),
      };
      return;
    }
    places[unit] = {};
    let over = 0;
    for (const [id, title, category, target] of MAJOR) {
      // 전공기초와 전공필수를 기준보다 많이 들으면 전공선택으로 센다.
      const value = m[id] + (id === "elective" ? over : 0);
      if (id !== "elective") over += Math.max(0, m[id] - target);
      places[unit][category] = row(
        `${unit}-${id}`,
        group,
        title,
        value,
        target,
        {
          unit,
          category,
        },
      );
    }
  });
  const other = { tone: "general", text: "교양·기타" },
    majorTarget = rows.reduce((n, r) => n + r.target, 0);
  let generalTarget = 0;
  if (g.hasDetailedGeneral)
    for (const [id, title, category, target] of GENERAL) {
      generalTarget += target;
      row(`general-${id}`, other, title, g.general[id], target, {
        general: category,
      });
    }
  const free = row(
    "free",
    other,
    g.hasDetailedGeneral ? "자유 학점" : "교양과 자유 학점",
    Math.max(0, total.value - counted),
    total.target - majorTarget - generalTarget,
    { free: true },
  );
  for (const t of plan.terms)
    for (const id of t.courses) {
      const unit = t.units?.[id],
        course = courseMap.get(id),
        place = places[unit];
      if (!course || !place) continue;
      let credits = course.credits;
      const own = place.all || place[majorCategory(membership(course, unit))];
      for (const r of [own, place["전선"], free]) {
        const use = r ? Math.min(credits, r.target - r.value - r.planned) : 0;
        if (use <= 0) continue;
        r.planned += use;
        r.courses.push({ id, unit, semester: t.semester });
        credits -= use;
      }
    }
  for (const r of rows) {
    r.left = r.target - r.value - r.planned;
    r.done = r.value >= r.target;
    r.text = r.free
      ? "전공이나 교양 중 원하는 과목으로 채웁니다."
      : r.general
        ? GENERAL_TEXT[r.general]
        : plannedText(r);
  }
  return rows;
}

/* 이 줄을 채우려고 로드맵에 넣을 수 있는 과목. */
export function openCourses(r, state, plan) {
  if (!r.left || r.general) return [];
  const units = r.free ? graduationTracks(state, plan) : [r.unit],
    taken = takenNames(state, plan),
    found = [];
  for (const unit of units) {
    const needed = new Set(certificateCourses(unit).map((c) => c.id));
    for (const course of coursesIn(unit)) {
      const category = majorCategory(membership(course, unit)),
        key = nameKey(course.name);
      if (r.category && category !== r.category) continue;
      if (taken.has(key)) continue;
      // 신청과 선발이 따로 있는 과목은 전공필수일 때만 권한다.
      if (restrictedCourse(course) && category !== "전필") continue;
      const semester = openSemester(
        course,
        unit,
        plan.terms,
        state.creditLimit,
      );
      if (!semester) continue;
      taken.add(key);
      found.push({
        id: course.id,
        unit,
        semester,
        name: courseName(course),
        credits: course.credits,
        needed: needed.has(course.id),
        required: category === "전필",
        text: [
          `${semester === state.semester ? "이번 학기" : semesterName(semester)}에 열립니다.`,
          needed.has(course.id) && "졸업인증에 필요합니다.",
          r.free && `${TRACKS[unit].name} 과목입니다.`,
        ]
          .filter(Boolean)
          .join(" "),
      });
    }
  }
  return found.sort(
    (a, b) =>
      b.needed - a.needed ||
      b.required - a.required ||
      a.semester - b.semester ||
      a.name.localeCompare(b.name, "ko"),
  );
}
export const plannedCourses = (r, state) =>
  r.courses.map(({ id, semester }) => {
    const again = state.records.some(
      (x) => x.course === id && !passedGrade(x.grade),
    );
    return {
      id,
      name: nameOf(id),
      credits: courseMap.get(id)?.credits || 0,
      text: `${semester === state.semester ? "이번 학기" : semesterName(semester)}에 ${again ? "다시 " : ""}듣습니다.`,
    };
  });
export const takenCourses = (categories, state) =>
  state.records
    .filter((r) => passedGrade(r.grade) && categories.includes(r.category))
    .map((r) => ({
      id: r.id,
      name: nameOf(r.course),
      credits: courseMap.get(r.course)?.credits || 0,
      text: `${semesterName(r.semester)}에 이수했습니다.`,
    }));

const termsLeft = (state) => 9 - state.semester;
export function summary(rows, state) {
  const sum = (key) => rows.reduce((n, r) => n + r[key], 0),
    earned = sum("value"),
    planned = sum("planned"),
    left = sum("left"),
    terms = termsLeft(state),
    rest = planned + left;
  return {
    earned,
    planned,
    left,
    rest,
    target: sum("target"),
    text: !rest
      ? "학점은 모두 채웠습니다."
      : terms === 1
        ? "이번 학기에 채우면 됩니다."
        : `${countWord(terms)} 학기가 남았고, 한 학기 평균 ${Math.ceil(rest / terms)}학점입니다.`,
  };
}
export function pointRow(state, advice) {
  const p = advice.graduation.point,
    terms = termsLeft(state);
  if (!p.required) return null;
  return {
    key: "points",
    group: { tone: "program", text: "비교과" },
    title: "비교과 포인트",
    value: Math.min(p.total, p.required),
    total: p.total,
    target: p.required,
    left: p.remaining,
    done: !p.remaining,
    text:
      terms === 1
        ? "이번 학기에 모으면 채워집니다."
        : `남은 ${countWord(terms)} 학기에 ${Math.ceil(p.remaining / terms / 10) * 10}pt씩 모으면 채워집니다.`,
  };
}
/* 채운 조건은 오른쪽에 짧게 모은다. 같은 이름의 조건은 두 트랙을 더해 한 줄로 쓴다. */
export function doneRows(rows, points, advice) {
  const out = [],
    gpa = advice.graduation.requirements.find((r) => r.id === "gpa"),
    all = (list, title) => {
      if (!list.length) return;
      if (list.every((r) => r.done)) {
        const n = list.reduce((s, r) => s + r.target, 0);
        out.push([title, `${n}/${n}학점`]);
      } else
        for (const r of list.filter((r) => r.done))
          out.push([
            r.unit ? `${r.group.text} ${r.title}` : r.title,
            `${r.target}/${r.target}학점`,
          ]);
    };
  for (const title of ["전공기초", "전공필수", "전공선택", "전공 학점"])
    all(
      rows.filter((r) => r.unit && r.title === title),
      title,
    );
  all(
    rows.filter((r) => r.general),
    "교양",
  );
  all(
    rows.filter((r) => r.free),
    rows.find((r) => r.free).title,
  );
  if (points?.done)
    out.push([points.title, `${points.total}/${points.target}pt`]);
  if (gpa.value >= gpa.target)
    out.push(["평균 평점", `${gpaText(gpa.value)} (기준 2.0)`]);
  return out;
}

/* ---------- 졸업인증 ---------- */
const where = (course, state, plan) => {
  const same = (id) =>
    nameKey(courseMap.get(id)?.name) === nameKey(course.name);
  return state.records.some((r) => passedGrade(r.grade) && same(r.course))
    ? "done"
    : plan.terms.some((t) => t.courses.some(same))
      ? "planned"
      : "none";
};
export const certificateLink = (unit) =>
  OFFICIAL.units[unit]?.sources?.graduation?.[0]?.url ||
  OFFICIAL.meta.rules.graduation;
/* 학교 안내를 읽고 정리한 항목. 정리하지 못한 트랙은 빈 목록이라 학교 안내로 잇는다.
   plan이 없으면 과목이 열리는 학년만 알려 준다. */
export function certificateSteps(units, state, plan) {
  const steps = [],
    courses = units
      .map((unit) => {
        const all = certificateCourses(unit);
        return (
          all.find((c) => plan && where(c, state, plan) !== "none") || all[0]
        );
      })
      .filter(Boolean),
    topics = units.flatMap((u) => OFFICIAL.units[u]?.graduationTopics || []),
    about = units.flatMap((u) => OFFICIAL.units[u]?.review?.graduation || []);
  if (courses.length) {
    const names = courses.map(courseName),
      states = plan ? courses.map((c) => where(c, state, plan)) : [],
      both = courses.length > 1;
    let text;
    if (!plan) text = `4학년에 ${withObject(names[0])} 듣습니다.`;
    else if (states.every((s) => s === "done"))
      text = both
        ? "두 트랙의 캡스톤디자인을 이수했습니다."
        : `${withObject(names[0])} 이수했습니다.`;
    else if (states.every((s) => s !== "none"))
      text = both
        ? "두 트랙의 캡스톤디자인이 로드맵에 있습니다."
        : `${withGa(names[0])} 로드맵에 있습니다.`;
    else {
      const missing = names.filter((_, i) => states[i] === "none");
      text = `${withGa(missing[0])} 로드맵에 아직 없습니다.`;
    }
    steps.push({ key: "capstone", title: "캡스톤디자인", text });
  }
  if (courses.length || topics.includes("졸업인증 제출"))
    steps.push({
      key: "submit",
      title: "증빙 제출",
      text: "기한은 학부 공지에서 확인해 주세요.",
    });
  if (steps.length && about.some((x) => x.includes("산학협력")))
    steps.push({
      key: "project",
      title: "산학협력 프로젝트",
      text: "졸업 시기에 따라 필요할 수 있습니다.",
    });
  return steps;
}
export function withObject(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return `${word}${code >= 0 && code < 11172 && code % 28 ? "을" : "를"}`;
}

/* ---------- 1학년 ---------- */
/* 학과제 학생은 소속 학과의 전공기초 한 과목을, 그 밖의 학생은 트랙마다 한 과목을 듣는다. */
export const departmentOf = (state) =>
  Object.keys(TRACKS).find(
    (id) => TRACKS[id].kind === "학과" && TRACKS[id].name === state.homeUnit,
  ) || null;
export function firstYearRows(state, advice) {
  const g = advice.graduation,
    department = departmentOf(state),
    basics = takenCourses(["전기"], state),
    points = g.point;
  return [
    {
      key: "basic",
      title: "전공기초",
      text: department
        ? "소속 학과에서 처음 듣는 입문 과목입니다."
        : "트랙마다 한 과목씩 듣는 입문 과목입니다.",
      value: basics.reduce((n, c) => n + c.credits, 0),
      target: department ? 3 : 6,
      courses: basics,
    },
    ...(g.hasDetailedGeneral
      ? GENERAL.slice(0, 2).map(([id, title, category, target]) => ({
          key: id,
          title,
          text: GENERAL_TEXT[category],
          value: g.general[id],
          target,
          courses: takenCourses([category], state),
        }))
      : []),
    ...(points.required
      ? [
          {
            key: "points",
            title: "비교과 포인트",
            text: "학년이 낮을 때 미리 모아 두면 편합니다.",
            value: points.total,
            target: points.required,
            end: `${points.total}pt`,
            points: true,
          },
        ]
      : []),
  ].map((r) => ({
    end: `${Math.min(r.value, r.target)}/${r.target}학점`,
    ...r,
  }));
}
/* 로드맵은 전공만 추천한다. 교양 줄에는 앞으로 채울 학점을 적는다. */
export function generalLeft(state, advice) {
  const sum = (rows, left) => rows.reduce((n, r) => n + left(r), 0);
  if (studentContext(state).firstYear) {
    const rows = firstYearRows(state, advice).filter((r) =>
      GENERAL.some(([id]) => id === r.key),
    );
    return {
      name: "교양",
      left: sum(rows, (r) => Math.max(0, r.target - r.value)),
    };
  }
  const rows = creditRows(state, advice),
    general = rows.filter((r) => r.general);
  return general.length
    ? { name: "교양", left: sum(general, (r) => r.left) }
    : { name: "교양과 자유", left: rows.find((r) => r.free).left };
}
export function firstYearText(state, advice) {
  const basic = takenCourses(["전기"], state).reduce(
      (n, c) => n + c.credits,
      0,
    ),
    total = advice.graduation.requirements.find((r) => r.id === "total").value,
    general = Object.entries(advice.graduation.general)
      .filter(([k]) => k !== "areas")
      .reduce((n, [, v]) => n + v, 0),
    rest = total - basic - general;
  return `${[
    general > 0 && `교양 ${general}학점`,
    basic > 0 && `전공기초 ${basic}학점`,
    rest > 0 && `그 밖에 ${rest}학점`,
  ]
    .filter(Boolean)
    .join(", ")}입니다.`;
}
