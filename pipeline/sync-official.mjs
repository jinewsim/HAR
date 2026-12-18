import { writeFile } from "node:fs/promises";
import { loadOfficial } from "./official.mjs";
const data = await loadOfficial();

await writeFile(
  new URL("../frontend/src/data/official-data.js", import.meta.url),
  `export const OFFICIAL = ${JSON.stringify(data)};\n`,
);
console.log("Updated the generated official catalogue module.");
