// Builds data/analysis/course-areas.json and jobs.json.
//
// Re-apply settings.json to the committed files:
//   node pipeline/build-analysis-data.mjs
// Import a new classification or job table (keep the CSV files out of Git):
//   node pipeline/build-analysis-data.mjs --courses=course-knowledge.csv --roles=role-work24.csv
// Import B1/B2 practice results (columns: code,B1,B2 with True/False):
//   node pipeline/build-analysis-data.mjs --practice=course-practice.csv
// Write a private copy that contains syllabus sentences:
//   node pipeline/build-analysis-data.mjs --courses=course-knowledge.csv --with-evidence --out=<folder outside the repository>
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const dataDir = resolve(root, "data/analysis");

// Knowledge areas of the Korean job survey (KNOW), as named by the Work24 API.
const AREAS = [
  "경영 및 행정",
  "사무",
  "경제와 회계",
  "영업과 마케팅",
  "고객서비스",
  "인사",
  "상품 제조 및 공정",
  "식품생산",
  "컴퓨터와 전자공학",
  "공학과 기술",
  "디자인",
  "건축 및 설계",
  "기계",
  "산수와 수학",
  "물리",
  "화학",
  "생물",
  "심리",
  "사회와 인류",
  "지리",
  "의료",
  "상담",
  "교육 및 훈련",
  "국어",
  "영어",
  "예술",
  "역사",
  "철학과 신학",
  "안전과 보안",
  "법",
  "통신",
  "의사소통과 미디어",
  "운송",
];
const MATCH = { 직접: "direct", 근사: "similar", 약함: "weak" };
const PRACTICE_RULES = ["A", "B1", "B2", "C"];
const PRACTICE_TITLE =
  /실습|실기|실험|프로젝트|캡스톤|스튜디오|인턴|워크[숍샵]/;

export function parseCsv(text) {
  const rows = [];
  let row = [],
    cell = "",
    quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (quoted) throw Error("CSV ended inside a quoted cell");
  if (cell || row.length) rows.push([...row, cell.replace(/\r$/, "")]);
  const [header, ...body] = rows;
  return body.map((values) => {
    if (values.length !== header.length)
      throw Error("CSV row has a different column count: " + values[0]);
    return Object.fromEntries(header.map((key, i) => [key, values[i]]));
  });
}

const bool = (value) =>
  value === "True" ? true : value === "False" ? false : null;

export function importCourses(rows) {
  const courses = {};
  for (const row of rows) {
    const id = "hsu-" + row.code;
    if (courses[id]) throw Error("Duplicate course: " + id);
    const classified = row.status === "판정";
    if (!classified && row.status !== "판단 보류")
      throw Error("Unknown status: " + id);
    const ai = bool(row.has_practice);
    // Only listed columns are copied. Review notes and practice quotes stay private.
    courses[id] = {
      name: row.name,
      status: classified ? "classified" : "on_hold",
      primary: row.primary || null,
      secondary: row.secondary ? row.secondary.split("|") : [],
      confidence: row.confidence || null,
      method: row.method || null,
      reviewed: classified ? bool(row.reviewed) : null,
      hasPractice: null,
      practiceCandidates: {
        A: ai,
        B1: null,
        B2: null,
        C: ai === null ? null : PRACTICE_TITLE.test(row.name),
      },
      evidence: row.evidence || null,
    };
  }
  return courses;
}

export function importJobs(rows) {
  return rows.map(({ id, name, family, task, grade }) => {
    if (!MATCH[grade]) throw Error("Unknown match grade: " + id);
    return { id, name, family, task, work24Match: MATCH[grade], inGap: true };
  });
}

export function applySettings(courses, jobs, settings, withEvidence = false) {
  const { practice, gapExclusion, evidence } = settings;
  if (practice.rule !== null && !PRACTICE_RULES.includes(practice.rule))
    throw Error("Unknown practice rule: " + practice.rule);
  const values = Object.values(courses);
  if (
    practice.rule &&
    values.every((c) => c.practiceCandidates[practice.rule] === null)
  )
    throw Error(
      `Practice rule ${practice.rule} has no results yet. Import them with --practice.`,
    );
  const showEvidence = evidence.publish === true || withEvidence;
  if (
    showEvidence &&
    values.some((c) => c.status === "classified" && !c.evidence)
  )
    throw Error("Evidence is missing. Import it with --courses.");
  for (const id of gapExclusion.jobs)
    if (!jobs.some((job) => job.id === id)) throw Error("Unknown job: " + id);
  // Reapply confirmed primary-only decisions on CSV import. A changed
  // primary needs a fresh review, not a silent override.
  const primaryOnly = settings.reviewedPrimaryOnly ?? {};
  for (const [id, area] of Object.entries(primaryOnly))
    if (courses[id]?.status !== "classified" || courses[id].primary !== area)
      throw Error("Review primary area again: " + id);
  return {
    courses: Object.fromEntries(
      Object.entries(courses).map(([id, c]) => [
        id,
        {
          ...c,
          ...(Object.hasOwn(primaryOnly, id)
            ? { secondary: [], method: "human", reviewed: true }
            : {}),
          hasPractice: practice.rule
            ? c.practiceCandidates[practice.rule]
            : null,
          evidence: showEvidence ? c.evidence : null,
        },
      ]),
    ),
    jobs: jobs.map((job) => ({
      ...job,
      // null means the team has not decided yet.
      inGap: !gapExclusion.jobs.includes(job.id)
        ? true
        : gapExclusion.decided
          ? false
          : null,
    })),
  };
}

export function validate(courses, official) {
  const names = new Map(official.map((c) => [c.id, c.name]));
  if (Object.keys(courses).length !== names.size)
    throw Error("Course count differs from the official catalog");
  for (const [id, c] of Object.entries(courses)) {
    if (names.get(id) !== c.name)
      throw Error("Course differs from the official catalog: " + id);
    const areas = [...(c.primary ? [c.primary] : []), ...c.secondary];
    if (
      (c.status === "classified") !== Boolean(c.primary) ||
      (c.status === "on_hold" && c.secondary.length) ||
      c.secondary.length > 2 ||
      new Set(areas).size !== areas.length ||
      !areas.every((area) => AREAS.includes(area))
    )
      throw Error("Invalid classification: " + id);
  }
}

// One record per line keeps yearly updates reviewable.
function coursesJson(meta, courses) {
  const lines = Object.entries(courses).map(
    ([id, c]) => `    ${JSON.stringify(id)}: ${JSON.stringify(c)}`,
  );
  return `{\n  "meta": ${JSON.stringify(meta)},\n  "areas": ${JSON.stringify(AREAS)},\n  "courses": {\n${lines.join(",\n")}\n  }\n}\n`;
}
function jobsJson(meta, jobs) {
  const lines = jobs.map((job) => "    " + JSON.stringify(job));
  return `{\n  "meta": ${JSON.stringify(meta)},\n  "jobs": [\n${lines.join(",\n")}\n  ]\n}\n`;
}

async function main() {
  const { values: args } = parseArgs({
    options: {
      courses: { type: "string" },
      roles: { type: "string" },
      practice: { type: "string" },
      out: { type: "string" },
      "with-evidence": { type: "boolean", default: false },
    },
  });
  const out = args.out ? resolve(args.out) : dataDir;
  const fromRoot = relative(root, out);
  const outside = fromRoot.startsWith("..") || isAbsolute(fromRoot);
  if (args["with-evidence"] && !outside)
    throw Error("--with-evidence needs --out=<folder outside the repository>");

  const json = async (path) =>
    JSON.parse(await readFile(resolve(root, path), "utf8"));
  const csv = async (path) => parseCsv(await readFile(resolve(path), "utf8"));
  const committed = async (name, key) => {
    try {
      return (await json("data/analysis/" + name))[key];
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      throw Error(`${name} does not exist yet. Import the CSV files first.`);
    }
  };
  let courses = args.courses
    ? importCourses(await csv(args.courses))
    : await committed("course-areas.json", "courses");
  const jobs = args.roles
    ? importJobs(await csv(args.roles))
    : await committed("jobs.json", "jobs");
  if (args.practice)
    for (const row of await csv(args.practice)) {
      const course = courses["hsu-" + row.code];
      if (!course) throw Error("Unknown course: " + row.code);
      course.practiceCandidates.B1 = bool(row.B1);
      course.practiceCandidates.B2 = bool(row.B2);
    }

  const result = applySettings(
    courses,
    jobs,
    await json("data/analysis/settings.json"),
    args["with-evidence"],
  );
  validate(result.courses, (await json("data/hansung-official.json")).courses);
  const list = Object.values(result.courses);
  const classified = list.filter((c) => c.status === "classified").length;

  await mkdir(out, { recursive: true });
  await writeFile(
    resolve(out, "course-areas.json"),
    coursesJson(
      {
        version: "v5",
        classifiedAt: "2026-12-26",
        source:
          "한성대학교 강의계획서·교과목 해설을 AI(gpt-5-mini)가 분류하고 일부를 사람이 검토",
        areaSource: "고용24 직업정보(한국직업정보, KNOW) 지식 항목 이름",
        total: list.length,
        classified,
        onHold: list.length - classified,
      },
      result.courses,
    ),
  );
  await writeFile(
    resolve(out, "jobs.json"),
    jobsJson(
      {
        updated: "2026-12-21",
        source: "HAR 직무 87개와 고용24 직업 이름 대조",
        total: result.jobs.length,
      },
      result.jobs,
    ),
  );
  console.log(
    `Analysis data built: ${classified}/${list.length} courses classified, ${result.jobs.length} jobs.`,
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await main();
