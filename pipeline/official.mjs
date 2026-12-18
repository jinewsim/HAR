import { readFile } from "node:fs/promises";

async function readData(path) {
  return JSON.parse(
    await readFile(new URL("../data/" + path, import.meta.url), "utf8"),
  );
}

// Keep the school snapshot intact. Teams edit separate ID-keyed overlays.
export async function loadOfficial() {
  const data = await readData("hansung-official.json");
  const courses = new Map(data.courses.map((c) => [c.id, c]));
  const items = new Map([...courses, ...data.programs.map((p) => [p.id, p])]);
  const skills = await readData("analysis/skills.json");
  const prerequisites = await readData("recommendation/prerequisites.json");
  for (const map of [skills, prerequisites]) {
    if (!map || Array.isArray(map) || typeof map !== "object")
      throw Error("Expected a JSON object keyed by ID");
  }
  for (const [id, values] of Object.entries(skills)) {
    if (
      !items.has(id) ||
      !Array.isArray(values) ||
      values.length !== 5 ||
      !values.every((x) => Number.isFinite(x) && x >= 0)
    )
      throw Error("Invalid competency weights: " + id);
    items.get(id).skills = values;
  }
  for (const [id, required] of Object.entries(prerequisites)) {
    if (
      !courses.has(id) ||
      !Array.isArray(required) ||
      !required.every((x) => x !== id && courses.has(x)) ||
      new Set(required).size !== required.length
    )
      throw Error("Invalid prerequisite list: " + id);
    courses.get(id).prereq = required;
  }
  return data;
}
