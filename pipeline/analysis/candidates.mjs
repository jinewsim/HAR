// Offline review only. This never overwrites the approved weights.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

const signals = [
  /개론|기초|이론|이해|입문|원리|역사|수학|사상|철학|문법/,
  /분석|통계|조사|연구|데이터|알고리즘|추론|평가|비평|해석|인공지능|머신러닝|회계|경제/,
  /실습|실무|실기|제작|실험|프로그래밍|개발|연습|코딩|촬영|편집|구현|활용|회화|소프트웨어/,
  /설계|기획|디자인|창작|캡스톤|마케팅|전략|창업|콘텐츠|브랜딩|스토리/,
  /소통|협업|팀프로젝트|발표|토론|세미나|캡스톤|워크숍|커뮤니케이션|프로젝트|상담|협상/,
];

export function candidate(course) {
  const name = course.name.replace(/\s+/g, "");
  const matches = signals.map((pattern) => name.match(pattern)?.[0] ?? null);
  // Redistribute the existing total; never inflate it solely due to more matches.
  const base = course.skills;
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const total = sum(base);
  if (!matches.some(Boolean) || !total)
    return { weights: [...base], matches, method: "baseline" };
  const mixed = base.map((x, i) => x + (matches[i] ? 8 : 0));
  const exact = mixed.map((x) => (total * x) / sum(mixed));
  const weights = exact.map(Math.floor);
  const order = exact
    .map((x, i) => ({ i, fraction: x - weights[i] }))
    .sort((a, b) => b.fraction - a.fraction);
  for (const { i } of order.slice(0, total - sum(weights))) weights[i]++;
  return { weights, matches, method: "title" };
}

export function audit(data) {
  const current = Object.keys(data.tracks).filter(
    (id) => !id.startsWith("existing-"),
  );
  const jobs = Object.values(data.jobs);
  const unlinked = current.filter(
    (id) => !jobs.some((j) => j.tracks.includes(id)),
  );
  const courses = data.courses.map((c) => ({
    id: c.id,
    name: c.name,
    source: c.source,
    units: c.units,
    baseline: c.skills,
    ...candidate(c),
    reviewed: false,
  }));
  const samples = [
    "data",
    "ai",
    "management",
    "visualdesign",
    "historycontent",
  ].map((unit) => {
    const subset = courses.filter((c) => c.units.includes(unit));
    return {
      unit,
      count: subset.length,
      matched: subset.filter((c) => c.method === "title").length,
      example: subset.find((c) => c.method === "title")?.name,
    };
  });
  return { courses, unlinked, samples };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const load = (file) =>
    JSON.parse(
      readFileSync(new URL("../../data/" + file, import.meta.url), "utf8"),
    );
  const raw = load("hansung-official.json");
  const result = audit({
    ...load("advisor-catalog.json"),
    courses: raw.courses,
  });
  const dir = new URL("../../outputs/analysis/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    new URL("candidates.json", dir),
    JSON.stringify({ snapshot: raw.meta.verified, ...result }, null, 2) + "\n",
  );
  console.table(result.samples);
  console.log(
    "과목",
    result.courses.length,
    "과목명 단서 있음",
    result.courses.filter((c) => c.method === "title").length,
    "직무 직접 연결 없음",
    result.unlinked.length,
  );
}
