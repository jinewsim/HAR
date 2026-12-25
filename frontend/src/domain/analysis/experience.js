import {
  CAREER_DATA,
  COURSE_AREAS,
  PENDING_AREAS,
} from "../../data/official-data.js";
import { TRACKS } from "../../data/catalog.js";
import { studentContext } from "../student-context.js";

export function courseExperience(completed) {
  const primary = {},
    secondary = {},
    held = [];
  for (const id of new Set(completed)) {
    const areas = COURSE_AREAS[id];
    if (!areas?.length) {
      held.push(id);
      continue;
    }
    const [main, ...others] = areas;
    (primary[main] ??= []).push(id);
    for (const area of others) (secondary[area] ??= []).push(id);
  }
  return { primary, secondary, held };
}

export function roleExperience(experience, role, terms = []) {
  if (!role?.inGap || !role.areas?.length) return null;
  const completed = new Set([
    ...Object.values(experience.primary).flat(),
    ...experience.held,
  ]);
  const planned = new Map();
  for (const { semester, courses } of terms) {
    for (const id of courses) {
      if (completed.has(id) || planned.has(id) || !COURSE_AREAS[id]) continue;
      planned.set(id, semester);
    }
  }
  const rows = role.areas.map((name) => {
    const main = experience.primary[name] ?? [];
    const others = experience.secondary[name] ?? [];
    const pending = experience.held.filter((id) =>
      PENDING_AREAS[id]?.includes(name),
    );
    const stage = main.length
      ? "이수"
      : others.length
        ? "접함"
        : pending.length
          ? "판단 보류"
          : "미확인";
    const next = [];
    if (stage === "접함" || stage === "미확인") {
      for (const [id, semester] of planned) {
        if (COURSE_AREAS[id][0] === name) next.push({ id, semester });
      }
    }
    return {
      name,
      stage,
      next,
      pending,
      courses: [...new Set([...main, ...others])],
    };
  });
  const missing = rows
    .filter((row) => row.stage === "미확인")
    .map((row) => row.name);
  const held = rows.filter((row) => row.stage === "판단 보류").length;
  const covered = rows.filter((row) => row.stage === "이수").length;
  return {
    roleId: role.id,
    rows,
    missing,
    covered,
    held,
    total: rows.length - held,
  };
}

export function detailedRole(id) {
  return CAREER_DATA.roles.find((role) => role.id === id);
}

// The student's confirmed role is independent of the roadmap job and preview.
export function setConfirmedRole(state, roleId) {
  const next = { ...state };
  if (roleId === undefined) delete next.roleId;
  else {
    if (!detailedRole(roleId)) throw Error("세부 직무를 다시 선택해 주세요.");
    next.roleId = roleId;
  }
  return next;
}

export function explorationUnits(state) {
  const context = studentContext(state);
  if (context.enrolled)
    return [...new Set([context.primary, context.secondary])];
  const home = state.homeUnit?.trim();
  const available = Object.entries(TRACKS).filter(
    ([, unit]) => !unit.legacy && !unit.special,
  );
  const fixed = available.find(
    ([, unit]) => unit.kind !== "트랙" && unit.name === home,
  );
  if (fixed) return [fixed[0]];
  if (!context.firstYear) return [];
  const selected = [state.track, state.secondaryTrack].filter((id) =>
    available.some(([key]) => key === id),
  );
  if (selected.length) return [...new Set(selected)];
  return available
    .filter(([, unit]) => {
      if (home === "상상력인재학부")
        return unit.faculty !== "예술학부" && !unit.secondOnly;
      return (
        unit.faculty === home ||
        (["IT공과대학", "미래융합사회과학대학"].includes(home) &&
          unit.college === home)
      );
    })
    .map(([id]) => id);
}

export function roleOptions(state, units) {
  const linked = new Set(units.flatMap((id) => CAREER_DATA.pathways[id] ?? []));
  const candidates = CAREER_DATA.legacyRoles[state.job] ?? [];
  const related = CAREER_DATA.roles.filter((role) => linked.has(role.id));
  const other = CAREER_DATA.roles.filter((role) => !linked.has(role.id));
  return { related, other, candidates };
}
