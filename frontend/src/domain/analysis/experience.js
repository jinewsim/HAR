import { CAREER_DATA, COURSE_AREAS } from "../../data/official-data.js";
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

export function roleExperience(experience, role) {
  if (!role?.inGap || !role.areas?.length) return null;
  const rows = role.areas.map((name) => {
    const main = experience.primary[name] ?? [];
    const others = experience.secondary[name] ?? [];
    return {
      name,
      stage: main.length ? "수강" : others.length ? "접함" : "미확인",
      courses: [...new Set([...main, ...others])],
    };
  });
  const missing = rows
    .filter((row) => !row.courses.length)
    .map((row) => row.name);
  return { rows, missing, covered: rows.length - missing.length };
}

export function explorationUnits(state) {
  const context = studentContext(state);
  if (context.enrolled) return [context.primary, context.secondary];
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
