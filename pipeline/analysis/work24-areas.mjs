import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { parseCsv } from "../build-analysis-data.mjs";

const root = new URL("../../", import.meta.url);
const read = (file) => readFile(new URL(file, root), "utf8");
const { areas } = JSON.parse(await read("data/analysis/course-areas.json"));
const { jobs } = JSON.parse(await read("data/analysis/jobs.json"));
const links = parseCsv(await read("data/analysis/careers/role-work24.csv"));
const env = await read("backend/.env").catch((error) => {
  if (error.code !== "ENOENT") throw error;
  return "";
});
const key =
  process.env.WORK24_JOB_INFO_KEY ||
  env.match(/^WORK24_JOB_INFO_KEY=(.+)$/m)?.[1].trim();
if (!key) throw Error("WORK24_JOB_INFO_KEY가 필요합니다.");
const cache = new Map();
async function importance(code) {
  if (cache.has(code)) return cache.get(code);
  if (!/^K\d+$/.test(code)) throw Error("직업코드 확인 필요");
  const query = new URLSearchParams({
    authKey: key,
    returnType: "XML",
    target: "JOBDTL",
    jobGb: "1",
    jobCd: code,
    dtlGb: "5",
  });
  const response = await fetch(
    "https://www.work24.go.kr/cm/openApi/call/wk/callOpenApiSvcInfo212D05.do?" +
      query,
    { signal: AbortSignal.timeout(15000), redirect: "error" },
  ).catch((error) => {
    throw Error(error.cause?.code || "고용24 연결 실패");
  });
  if (!response.ok) throw Error("고용24 HTTP " + response.status);
  const xml = await response.text();
  const values = (tag) =>
    Array.from(
      xml.matchAll(new RegExp("<" + tag + ">(.*?)</" + tag + ">", "gs")),
      (match) => match[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim(),
    );
  const names = values("knwldgNm");
  const scores = values("knwldgStatus");
  const map = new Map(names.map((name, i) => [name, Number(scores[i])]));
  if (
    names.length !== areas.length ||
    scores.length !== names.length ||
    scores.includes("") ||
    areas.some((area) => !(map.get(area) >= 0 && map.get(area) <= 100))
  ) {
    throw Error(code + " 지식 33개 검증 실패 " + names.length + "개");
  }
  cache.set(code, map);
  return map;
}

const profiles = {};
for (const job of jobs.filter((job) => job.inGap)) {
  const codes = links
    .find((row) => row.id === job.id)
    .work24JobCodes.split("|");
  const rows = [];
  for (const code of codes) rows.push(await importance(code));
  // Equal weights for occupations linked to the same role. Preserve catalog order on ties.
  const total = (area) => rows.reduce((sum, row) => sum + row.get(area), 0);
  profiles[job.id] = areas
    .slice()
    .sort((a, b) => total(b) - total(a))
    .slice(0, 8);
}
const dir = new URL("outputs/analysis/work24/", root);
await mkdir(dir, { recursive: true });
const temp = new URL("role-areas-" + process.pid + ".tmp", dir);
await writeFile(temp, JSON.stringify(profiles));
await rename(temp, new URL("role-areas.json", dir));
console.log(
  Object.keys(profiles).length +
    "개 직무, " +
    cache.size +
    "개 고용24 직업 검증 완료",
);
