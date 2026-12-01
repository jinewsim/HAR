import { readFile, writeFile } from "node:fs/promises";
const data = JSON.parse(
  await readFile(
    new URL("../data/hansung-official.json", import.meta.url),
    "utf8",
  ),
);
await writeFile(
  new URL("../frontend/src/data/official-data.js", import.meta.url),
  `export const OFFICIAL = ${JSON.stringify(data)};\n`,
);
console.log("Updated the generated official catalogue module.");
