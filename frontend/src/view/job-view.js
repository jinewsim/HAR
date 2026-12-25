// 직무 준비 화면에 보여 줄 묶음과 문장만 정한다. 세는 기준은 domain/analysis/experience.js를 따른다.
import { FIELDS, TRACKS, courseMap, semesterName } from "../domain/engine.js";
import {
  explorationUnits,
  roleExperience,
} from "../domain/analysis/experience.js";
import { careerRecommendations } from "../domain/analysis/career-recommendations.js";
import { CAREER_DATA, COURSE_AREAS } from "../data/official-data.js";
import { nameKey } from "./records.js";
import { fieldOf, yearOf } from "./student-view.js";

const ROLES = CAREER_DATA.roles,
  roleOf = new Map(ROLES.map((r) => [r.id, r])),
  pathwayOf = (unit) =>
    (CAREER_DATA.pathways[unit] ?? [])
      .map((id) => roleOf.get(id))
      .filter(Boolean);

/* ---------- 문장 ---------- */
/* 받침에 따라 조사를 고른다. 숫자로 끝나면 읽는 소리를 따른다. */
export function josa(word, closed, open) {
  const last = word.at(-1),
    code = last.charCodeAt(0) - 0xac00,
    ends =
      code >= 0 && code < 11172
        ? code % 28 > 0
        : /[013678LMNRlmnrⅠⅢ]/.test(last);
  return `${word}${ends ? closed : open}`;
}
export const taskText = (role) => `${josa(role.task, "을", "를")} 다룹니다.`;
const more = (names) =>
  names.length > 1 ? `${names[0]} 외 ${names.length - 1}과목` : names[0];
const nameIn = (state, id) =>
  courseMap.get(id)?.name ??
  state.schoolCourses?.find((c) => c.id === id)?.name ??
  id;
const isMain = (id, area) => COURSE_AREAS[id]?.[0] === area;

/* ---------- 직무 목록 ---------- */
/* 직무마다 중요하게 보는 영역 자료가 있는지. 없으면 영역을 세는 줄과 찾기를 보여 주지 않는다. */
export const hasAreas = (role) => !!role?.inGap && !!role.areas?.length;
export const areasReady = (roles = ROLES) => roles.some(hasAreas);

/* 로드맵 목표는 여러 직무를 넓게 묶은 이름이다. 이름이 그대로 이어지는 것만 잇고, 애매한 직무는 비워 둔다. */
export const GOAL_ROLES = {
  culture: ["cp"],
  archive: ["lib", "arc"],
  language: ["en", "ko", "tr", "edu"],
  global: ["trade", "sales", "log"],
  finance: ["invest", "bank", "acc", "tax", "fin"],
  management: ["biz", "mkt"],
  public: ["admin", "policy"],
  urban: ["estate", "broker", "city", "traffic"],
  fashion: ["fd", "md"],
  visual: ["visual", "video", "edit", "anim"],
  spatial: ["interior", "vmd"],
  game: ["game", "xr"],
  electronics: ["circuit", "chip", "fab"],
  robot: ["mech", "robot"],
  industrial: ["prod", "quality", "smart"],
  arts: ["paint", "dance", "choreo", "stage"],
  entrepreneur: ["start"],
  data: ["data"],
  frontend: ["front"],
  ai: ["ml", "ais"],
  product: ["product"],
};
/* 직무를 확정할 때 함께 바꿀 만한 로드맵 목표. 지금 목표와 같거나 고를 수 없는 목표면 묻지 않는다. */
export function goalFor(role, state, analysis) {
  if (yearOf(state) === 1) return null;
  const goal = Object.keys(GOAL_ROLES).find((id) =>
    GOAL_ROLES[id].includes(role.id),
  );
  return goal &&
    goal !== state.job &&
    careerRecommendations(state, analysis).some((j) => j.id === goal)
    ? goal
    : null;
}
/* 재학 중인 트랙이나 전공에서 이어지는 직무. 이어지는 직무가 없으면 묶음도 없다. */
export function ownRoles(state) {
  const units = explorationUnits(state),
    // 트랙과 학과를 함께 다니면 다른 화면처럼 제1트랙, 제2트랙으로 부른다.
    track = units.some((id) => TRACKS[id].kind === "트랙") || !units.length,
    home = track ? "트랙" : "전공";
  const groups =
    // 1학년이 아직 고르지 않으면 학부의 모든 트랙이 나온다. 내 것이라고 부를 수 없다.
    units.length > 2
      ? []
      : units
          .map((id, i) => ({
            key: id,
            label:
              units.length > 1
                ? {
                    tone: i ? "secondary" : "primary",
                    text: `제${i + 1}${home}`,
                  }
                : null,
            roles: pathwayOf(id),
          }))
          .filter((g) => g.roles.length);
  return {
    home,
    groups,
    reason: groups.length
      ? ""
      : [...units, state.track].includes("selfdesigned")
        ? "자기설계전공은 이어지는 직무가 정해져 있지 않아 관심 분야로 보여 드립니다."
        : units.length
          ? "트랙을 고르기 전이라 관심 분야로 보여 드립니다."
          : "재학 트랙을 등록하면 이어지는 직무부터 보여 드립니다.",
  };
}
export function roleFamilies() {
  const families = new Map();
  for (const role of ROLES) {
    if (!families.has(role.family)) families.set(role.family, []);
    families.get(role.family).push(role);
  }
  return [...families].map(([name, roles]) => ({ key: name, name, roles }));
}
/* 분석에서 정한 표(field-jobs.json)대로 관심 분야로 묶는다. 고른 분야를 맨 위에, 그 안에서는 내 트랙의 직무를 먼저 둔다. */
export function roleFields(state) {
  const chosen = fieldOf(state),
    mine = new Set(
      ownRoles(state).groups.flatMap((g) => g.roles.map((r) => r.id)),
    );
  return Object.entries(FIELDS)
    .map(([id, field]) => {
      const roles = (CAREER_DATA.fieldRoles[id] ?? [])
        .map((role) => roleOf.get(role))
        .filter(Boolean)
        .sort((a, b) => mine.has(b.id) - mine.has(a.id));
      return { key: id, name: field.name, roles, chosen: id === chosen };
    })
    .filter((f) => f.roles.length)
    .sort((a, b) => b.chosen - a.chosen);
}
/* 이름이 맞는 직무가 먼저, 다루는 내용이 맞는 직무가 다음이다. 같은 순서면 내 트랙의 직무를 앞에 둔다. */
export function searchRoles(query, mine = []) {
  const key = nameKey(query);
  if (!key) return [];
  const rank = (r) =>
    nameKey(r.name).startsWith(key)
      ? 0
      : nameKey(r.name).includes(key)
        ? 1
        : nameKey(r.task + r.family).includes(key)
          ? 2
          : 9;
  return ROLES.map((role) => ({ role, rank: rank(role) }))
    .filter((x) => x.rank < 9)
    .sort(
      (a, b) =>
        a.rank - b.rank || mine.includes(b.role) - mine.includes(a.role),
    )
    .map((x) => x.role);
}
/* 수업에서 경험한 영역이 많은 순서. */
export function learnedRoles(experience, roles = ROLES) {
  return roles
    .map((role) => ({ role, report: roleExperience(experience, role) }))
    .filter((x) => x.report?.covered)
    .sort((a, b) => b.report.covered - a.report.covered)
    .map(({ role, report }) => {
      const names = report.rows
        .filter((r) => r.stage === "이수")
        .map((r) => r.name);
      return {
        role,
        count: report.covered,
        text:
          names.length > 2
            ? `${names.slice(0, 2).join(", ")} 외 ${names.length - 2}개를 경험했습니다.`
            : `${josa(names.join(", "), "을", "를")} 경험했습니다.`,
      };
    });
}
/* A0 이상을 받은 과목이 주로 다룬 영역. 가장 많은 두 영역까지만 본다. */
export function strongAreas(state) {
  const count = new Map();
  for (const r of state.records) {
    const area = COURSE_AREAS[r.course]?.[0];
    if (area && ["A+", "A"].includes(r.grade))
      count.set(area, (count.get(area) || 0) + 1);
  }
  return [...count]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([name]) => name);
}
export function strongRoles(areas, roles = ROLES) {
  return roles
    .filter(hasAreas)
    .map((role) => {
      const names = areas.filter((a) => role.areas.includes(a));
      return {
        role,
        names,
        order: Math.min(...names.map((a) => role.areas.indexOf(a))),
      };
    })
    .filter((x) => x.names.length)
    .sort((a, b) => b.names.length - a.names.length || a.order - b.order)
    .map(({ role, names }) => ({
      role,
      text: `${josa(names.join(", "), "을", "를")} 중요하게 봅니다.`,
    }));
}

/* ---------- 한 직무의 영역 ---------- */
const doneText = (id, main, state) => {
  const terms = state.records
      .filter((r) => r.course === id)
      .map((r) => r.semester),
    how = main ? "이 영역을 주로 다뤘습니다." : "이 영역을 함께 다뤘습니다.";
  return terms.length ? `${semesterName(Math.max(...terms))} · ${how}` : how;
};
/* 줄마다 설명 한 문장과, 눌렀을 때 보여 줄 과목. */
export function areaRows(report, state) {
  const name = (id) => nameIn(state, id);
  return report.rows.map((row) => {
    const main = row.courses.filter((id) => isMain(id, row.name)),
      side = row.courses.filter((id) => !isMain(id, row.name)),
      next = row.next.map((n) => name(n.id));
    return {
      key: row.name,
      name: row.name,
      stage: row.stage,
      text:
        row.stage === "이수"
          ? `${more(main.map(name))}에서 배웠습니다.`
          : row.stage === "접함"
            ? `${more(side.map(name))}에서 함께 다뤘습니다.`
            : row.stage === "판단 보류"
              ? `${more(row.pending.map(name))}의 분류를 검토하고 있습니다.`
              : next.length
                ? `${josa(more(next), "이", "가")} 로드맵에 있습니다.`
                : "관련 수업 기록이 없습니다.",
      done: [...main, ...side, ...row.pending].map((id) => ({
        id,
        name: name(id),
        text: row.pending.includes(id)
          ? "과목 분류를 검토하고 있습니다."
          : doneText(id, main.includes(id), state),
        source: courseMap.get(id)?.source,
      })),
      next: row.next.map((n) => ({
        id: n.id,
        name: name(n.id),
        text: `${semesterName(n.semester)}에 들을 예정입니다.`,
        source: courseMap.get(n.id)?.source,
      })),
    };
  });
}
/* 직무 자료가 없을 때는 지금까지 배운 영역만 보여 준다. */
export const learnedAreas = (experience, state) =>
  Object.entries(experience.primary)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([area, ids]) => ({
      key: area,
      name: area,
      text: `${more(ids.map((id) => nameIn(state, id)))}에서 배웠습니다.`,
      done: ids.map((id) => ({
        id,
        name: nameIn(state, id),
        text: doneText(id, true, state),
        source: courseMap.get(id)?.source,
      })),
      next: [],
    }));
