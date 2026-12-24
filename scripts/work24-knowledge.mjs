// 고용24 직업정보 API로 직업 하나의 '지식' 중요도를 조회해 KNOW 재직자조사 33개 지식 항목과 비교한다.
// 사용: node scripts/work24-knowledge.mjs [직업명 키워드]   (기본: 빅데이터분석가)
// 인증키는 backend/.env의 WORK24_JOB_INFO_KEY에서 읽고, 화면에는 앞 4자리만 표시한다.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const BASE = "https://www.work24.go.kr/cm/openApi/call/wk";

// KNOW 2019 재직자조사 코드북의 지식 33개 (Notion 설계 검토 문서 18.1)
const KNOW_33 = [
  "경영 및 행정", "사무", "경제와 회계", "영업과 마케팅", "고객서비스", "인사",
  "상품제조 및 공정", "식품생산", "컴퓨터와 전자공학", "공학과 기술", "디자인",
  "건축 및 설계", "기계", "산수와 수학", "물리", "화학", "생물", "심리",
  "사회와 인류", "지리", "의료", "상담", "교육 및 훈련", "국어", "영어", "예술",
  "역사", "철학과 신학", "안전과 보안", "법", "통신", "의사소통과 미디어", "운송",
];

function readKey() {
  const text = readFileSync(root + "backend/.env", "utf8");
  const line = text.split(/\r?\n/).find((l) => l.startsWith("WORK24_JOB_INFO_KEY="));
  const key = line?.slice("WORK24_JOB_INFO_KEY=".length).trim();
  if (!key) throw new Error("backend/.env에 WORK24_JOB_INFO_KEY가 없습니다.");
  return key;
}

const key = readKey();
const mask = (s) => String(s).split(key).join(key.slice(0, 4) + "****");

async function call(path, params) {
  const query = new URLSearchParams({ authKey: key, returnType: "XML", ...params });
  const res = await fetch(`${BASE}/${path}?${query}`);
  const body = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${mask(body.slice(0, 300))}`);
  return body;
}

const tag = (xml, name) => xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1]?.trim();
const blocks = (xml, name) => [...xml.matchAll(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, "g"))].map((m) => m[1]);
const clean = (s) => (s ?? "").replace(/<!\[CDATA\[|\]\]>/g, "").trim();

// 항목마다 블록이 반복되든, 한 블록에 여러 항목이 들어 있든 이름·값을 순서대로 짝지어 읽는다.
function items(xml, block, prefix) {
  const suffix = block.endsWith("Cmpr") ? "Cmpr" : "";
  const all = (b, name) => blocks(b, name).map(clean);
  return blocks(xml, block).flatMap((b) => {
    const names = all(b, `${prefix}Nm${suffix}`);
    const values = all(b, `${prefix}Status${suffix}`);
    return names.map((name, i) => ({ name, value: Number(values[i]) }));
  });
}

try {
  const keyword = process.argv[2] ?? "빅데이터분석가";
  console.log(`인증키 ${key.slice(0, 4)}**** (길이 ${key.length})로 '${keyword}' 조회`);

  const list = await call("callOpenApiSvcInfo212L01.do", { target: "JOBCD", srchType: "K", keyword });
  const jobs = blocks(list, "jobList").map((b) => ({ cd: clean(tag(b, "jobCd")), nm: clean(tag(b, "jobNm")) }));
  if (!jobs.length) throw new Error("직업 목록이 비어 있습니다. 응답 앞부분: " + mask(list.slice(0, 300)));
  console.log("검색된 직업:", jobs.map((j) => `${j.nm}(${j.cd})`).join(", "));
  const job = jobs.find((j) => j.nm.replace(/\s/g, "") === keyword.replace(/\s/g, "")) ?? jobs[0];

  const detail = await call("callOpenApiSvcInfo212D05.do", { target: "JOBDTL", jobGb: "1", jobCd: job.cd, dtlGb: "5" });
  const between = items(detail, "Knwldg", "knwldg"); // 직업 간 비교 0~100
  const within = items(detail, "KnwldgCmpr", "knwldg"); // 직업 내 비교 5점 만점
  const levelBetween = items(detail, "KnwldgLvl", "knwldgLvl"); // 수준 0~100
  const levelWithin = items(detail, "KnwldgLvlCmpr", "knwldgLvl"); // 수준 7점 만점
  if (!between.length && !within.length) throw new Error("지식 항목이 없습니다. 응답 앞부분: " + mask(detail.slice(0, 400)));

  console.log(`\n[${job.nm}] 지식 항목 수: 중요도 직업간 ${between.length} · 직업내 ${within.length} · 수준 직업간 ${levelBetween.length} · 직업내 ${levelWithin.length}`);
  const range = (xs) => (xs.length ? `${Math.min(...xs.map((x) => x.value))} ~ ${Math.max(...xs.map((x) => x.value))}` : "-");
  console.log(`값 범위: 중요도 직업간 ${range(between)}, 직업내 ${range(within)} / 수준 직업간 ${range(levelBetween)}, 직업내 ${range(levelWithin)}`);

  console.log("\n중요도 상위 (직업 내 비교, 5점 만점 / 직업 간 비교, 0~100):");
  const byName = new Map(between.map((x) => [x.name, x.value]));
  for (const x of [...within].sort((a, b) => b.value - a.value))
    console.log(`  ${x.name.padEnd(12, "　")} ${x.value}  /  ${byName.get(x.name) ?? "-"}`);

  const names = new Set([...between, ...within].map((x) => x.name));
  const missing = KNOW_33.filter((n) => !names.has(n));
  const extra = [...names].filter((n) => !KNOW_33.includes(n));
  console.log(`\nKNOW 33개와 이름 비교: 일치 ${KNOW_33.length - missing.length}/33`);
  if (missing.length) console.log("  API에 없는 KNOW 항목:", missing.join(", "));
  if (extra.length) console.log("  KNOW에 없는 API 항목:", extra.join(", "));
} catch (e) {
  console.error("실패:", mask(e.message));
  process.exitCode = 1;
}
