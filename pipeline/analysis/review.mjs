import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { candidate } from "./candidates.mjs";

const load = (name) =>
  JSON.parse(
    readFileSync(
      new URL("../../data/" + name + ".json", import.meta.url),
      "utf8",
    ),
  );

export function review(
  courses = load("hansung-official").courses,
  sample = load("analysis/ai-sample"),
) {
  const byCode = new Map(courses.map((c) => [c.code, c]));
  const seen = new Set();
  return sample.rows.map(
    ([source, code, name, theory, practice, to, from, reason]) => {
      const c = byCode.get(code);
      const hours = [theory, practice];
      const missing = hours.every((x) => x === null);
      if (
        !c ||
        seen.has(code) ||
        c.name !== name ||
        c.credits !== 3 ||
        !sample.sources[source] ||
        !reason ||
        (!missing &&
          (!hours.every((x) => Number.isInteger(x) && x >= 0) ||
            theory + practice !== 3)) ||
        ![to, from].every((x) => Number.isInteger(x) && x >= 0 && x <= 5) ||
        Boolean(to) !== Boolean(from) ||
        (to && (missing || to === from))
      )
        throw new Error("표본 근거 재확인 필요 " + code);
      seen.add(code);
      const proposed = [...c.skills];
      if (to) {
        const delta = Math.min(4, proposed[from - 1]);
        proposed[to - 1] += delta;
        proposed[from - 1] -= delta;
      }
      return {
        id: c.id,
        name,
        hours,
        source: sample.sources[source],
        baseline: c.skills,
        keyword: candidate(c).weights,
        proposed,
        reason,
        humanReviewed: false,
      };
    },
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const rows = review();
  const dir = new URL("../../outputs/analysis/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  const report = [
    "# AI 과목 검토 후보 15건",
    "",
    "학교 표의 이론/실습 시간과 팀 추정값을 구분한다. — 표시는 시간 미확정이다. 모든 후보는 사람 검토 전이다.",
    "",
    "| 과목 | 이론/실습 | 기존 | 키워드 | AI 제안 | 이유 |",
    "|---|---|---|---|---|---|",
    ...rows.map(
      (r) =>
        "| [" +
        r.name +
        "](" +
        r.source +
        ") | " +
        [
          r.hours[0] === null ? "—" : r.hours.join("/"),
          r.baseline.join(" "),
          r.keyword.join(" "),
          r.proposed.join(" "),
          r.reason,
        ].join(" | ") +
        " |",
    ),
  ];
  writeFileSync(new URL("review.md", dir), report.join("\n") + "\n");
  console.log(
    "검토",
    rows.length,
    "변경 후보",
    rows.filter((r) => r.proposed.some((v, i) => v !== r.baseline[i])).length,
  );
}
