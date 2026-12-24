import { writeFile } from "node:fs/promises";
import { LEGACY_DATA } from "../frontend/src/data/legacy-data.js";
import { OFFICIAL, COURSE_AREAS } from "../frontend/src/data/official-data.js";
import { TRACKS, FIELDS, SKILLS, JOBS } from "../frontend/src/domain/engine.js";
import { CATALOG, COLLEGES, FACULTIES } from "../frontend/src/data/catalog.js";
import { loadOfficial } from "./official.mjs";
const canonical = await loadOfficial();

if (JSON.stringify(canonical) !== JSON.stringify(OFFICIAL))
  throw Error(
    "Canonical data differs from compiled module. Run node pipeline/sync-official.mjs first.",
  );
for (const course of OFFICIAL.courses)
  if (!course.code || !course.name || !Number.isFinite(course.credits))
    throw Error("Invalid official course");
const data = {
  meta: OFFICIAL.meta,
  catalog: CATALOG,
  colleges: COLLEGES,
  faculties: FACULTIES,
  skills: SKILLS,
  fields: FIELDS,
  jobs: JOBS,
  tracks: TRACKS,
  units: OFFICIAL.units,
  courses: OFFICIAL.courses,
  courseAreas: COURSE_AREAS,
  legacyCourses: LEGACY_DATA.courses.map((c) => ({
    ...c,
    legacy: true,
    official: false,
    units: [c.unit],
  })),
  programs: OFFICIAL.programs,
};
await writeFile(
  new URL("../data/advisor-catalog.json", import.meta.url),
  JSON.stringify(data),
);
console.log(
  `Catalog compiled: ${Object.keys(TRACKS).length} units, ${OFFICIAL.courses.length} courses, ${OFFICIAL.programs.length} programs.`,
);
