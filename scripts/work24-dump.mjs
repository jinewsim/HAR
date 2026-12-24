// 고용24 직업정보 API에서 전체 직업 목록과 지식 33개 설명을 받아 outputs/analysis/work24/에 저장한다(Git 제외 폴더).
// 사용: node scripts/work24-dump.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const BASE = "https://www.work24.go.kr/cm/openApi/call/wk";
const out = root + "outputs/analysis/work24/";
const line = readFileSync(root + "backend/.env", "utf8").split(/\r?\n/).find((l) => l.startsWith("WORK24_JOB_INFO_KEY="));
const key = line?.slice("WORK24_JOB_INFO_KEY=".length).trim();
if (!key) throw new Error("backend/.env에 WORK24_JOB_INFO_KEY가 없습니다.");
const mask = (s) => String(s).split(key).join(key.slice(0, 4) + "****");

async function call(path, params) {
  const res = await fetch(`${BASE}/${path}?${new URLSearchParams({ authKey: key, returnType: "XML", ...params })}`);
  const body = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${mask(body.slice(0, 300))}`);
  return body;
}
const blocks = (xml, n) => [...xml.matchAll(new RegExp(`<${n}>([\\s\\S]*?)</${n}>`, "g"))].map((m) => m[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim());

try {
  mkdirSync(out, { recursive: true });
  const list = await call("callOpenApiSvcInfo212L01.do", { target: "JOBCD", srchType: "K" });
  const jobs = blocks(list, "jobList").map((b) => ({
    jobCd: blocks(b, "jobCd")[0], jobNm: blocks(b, "jobNm")[0], jobClcd: blocks(b, "jobClcd")[0], jobClcdNM: blocks(b, "jobClcdNM")[0],
  }));
  console.log(`직업 목록: total=${blocks(list, "total")[0]} 받은 수=${jobs.length}`);
  if (!jobs.length) throw new Error("빈 목록. 응답 앞부분: " + mask(list.slice(0, 300)));
  writeFileSync(out + "jobs.json", JSON.stringify(jobs, null, 1));

  const d = await call("callOpenApiSvcInfo212D05.do", { target: "JOBDTL", jobGb: "1", jobCd: "K000001080", dtlGb: "5" });
  const names = blocks(d, "knwldgNmCmpr"), conts = blocks(d, "knwldgContCmpr");
  const knowledge = names.map((name, i) => ({ name, description: conts[i] ?? "" }));
  console.log(`지식 설명: ${knowledge.length}개, 설명 있는 항목 ${knowledge.filter((k) => k.description).length}개`);
  writeFileSync(out + "knowledge.json", JSON.stringify(knowledge, null, 1));
  console.log("저장: outputs/analysis/work24/jobs.json, knowledge.json");
} catch (e) {
  console.error("실패:", mask(e.message));
  process.exitCode = 1;
}
