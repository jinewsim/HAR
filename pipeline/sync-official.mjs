import { readFile, writeFile } from "node:fs/promises";
import { parseCsv } from "./build-analysis-data.mjs";
import { loadOfficial } from "./official.mjs";
const data = await loadOfficial();
const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const { courses, areas } = JSON.parse(
  await read("data/analysis/course-areas.json"),
);
const courseAreas = {};
const pendingAreas = {};
for (const [id, course] of Object.entries(courses)) {
  if (course.status !== "classified") continue;
  const target =
    course.confidence === "low" && !course.reviewed
      ? pendingAreas
      : courseAreas;
  target[id] = [course.primary, ...course.secondary];
}
const { jobs } = JSON.parse(await read("data/analysis/jobs.json"));
const profiles = JSON.parse(
  await read("outputs/analysis/work24/role-areas.json").catch((error) => {
    if (error.code !== "ENOENT") throw error;
    console.warn(
      "직무별 지식 영역 미설정. node pipeline/analysis/work24-areas.mjs 로 생성할 수 있습니다.",
    );
    return "{}";
  }),
);
const roles = jobs.map((job) => {
  const names = job.inGap ? profiles[job.id] : undefined;
  if (
    names &&
    (!Array.isArray(names) ||
      names.length !== 8 ||
      new Set(names).size !== 8 ||
      !names.every((name) => areas.includes(name)))
  )
    throw Error("Invalid role areas: " + job.id);
  return { ...job, areas: names };
});
async function links(file, key) {
  const rows = parseCsv(await read("data/analysis/careers/" + file));
  return Object.fromEntries(
    rows.map((row) => [row[key], row.roleIds.split("|").filter(Boolean)]),
  );
}
const pathways = await links("pathways.csv", "id");
const legacyRoles = await links("legacy.csv", "oldId");

await writeFile(
  new URL("../frontend/src/data/official-data.js", import.meta.url),
  `export const OFFICIAL = ${JSON.stringify(data)};\n` +
    `export const COURSE_AREAS = ${JSON.stringify(courseAreas)};\n` +
    `export const PENDING_AREAS = ${JSON.stringify(pendingAreas)};\n` +
    `export const CAREER_DATA = ${JSON.stringify({ roles, pathways, legacyRoles })};\n`,
);
console.log("Updated the generated official catalogue module.");
