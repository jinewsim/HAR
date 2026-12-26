// Read-only audit of existing catalogues. Do not write raw syllabus text.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { audit } from "./candidates.mjs";
import { parseCsv } from "../build-analysis-data.mjs";
import { CAREER_DATA } from "../../frontend/src/data/official-data.js";
import { TRACKS, JOBS } from "../../frontend/src/domain/engine.js";
import { careerRecommendations } from "../../frontend/src/domain/analysis/career-recommendations.js";

const root = new URL("../../", import.meta.url);
const read = (path) =>
  readFileSync(new URL(path, root), "utf8").replace(/^\uFEFF/, "");
const norm = (text) =>
  text
    .normalize("NFKC")
    .replace(/\s+/g, "")
    .replace(/\(상상더학기\)$/, "");
const count = (rows, predicate) => rows.filter(predicate).length;

export function sourceIndex(courses, plans, comments) {
  const byCode = new Map(courses.map((c) => [c.code, c]));
  const index = new Map(
    courses.map((c) => [c.id, { terms: [], comment: false }]),
  );
  function match(row) {
    const course = byCode.get(row.code);
    if (course && norm(course.name) === norm(row.name))
      return index.get(course.id);
  }
  for (const row of plans) {
    const item = match(row);
    if (
      item &&
      ["20261", "20262"].includes(row.term) &&
      !item.terms.includes(row.term)
    )
      item.terms.push(row.term);
  }
  for (const row of comments) {
    const item = match(row);
    const text = (row.text || row.en || "").trim();
    if (
      item &&
      text.length >= 4 &&
      norm(text) !== norm(row.name) &&
      norm(text) !== "해당없음"
    )
      item.comment = true;
  }
  return index;
}

export function checkPathways(units) {
  const links = parseCsv(read("data/analysis/careers/pathways.csv"));
  return units.map((track) => {
    const link = links.find((row) => row.id === track);
    const roles = CAREER_DATA.pathways[track];
    const jobs = careerRecommendations({
      semester: 1,
      track,
      secondaryTrack: "auto",
    });
    const expanded = new Set(
      jobs.flatMap((job) => CAREER_DATA.legacyRoles[job.id] ?? []),
    );
    return {
      track,
      name: TRACKS[track].name,
      basis: link.basis,
      source: link.source,
      level: jobs[0]?.level,
      goals: jobs.map((job) => job.id),
      roles,
      overlap: roles.filter((id) => expanded.has(id)),
    };
  });
}

function localRows(name) {
  try {
    return read("outputs/analysis/" + name + ".jsonl")
      .split(/\r?\n/)
      .filter((x) => x.trim())
      .map(JSON.parse);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

function run() {
  const data = JSON.parse(read("data/hansung-official.json"));
  const { courses: areas } = JSON.parse(
    read("data/analysis/course-areas.json"),
  );
  const { courses, unlinked, samples } = audit({
    ...data,
    tracks: TRACKS,
    jobs: JOBS,
  });
  const plans = localRows("plans"),
    comments = localRows("comments");
  const index =
    plans && comments ? sourceIndex(data.courses, plans, comments) : null;
  const raw = new Map(data.courses.map((c) => [c.id, c]));
  const review = courses.map((c) => {
    const course = raw.get(c.id),
      area = areas[c.id];
    const memberships = course.memberships.map(
      ({ unit, category, year, semester }) => {
        const keywords = (TRACKS[unit]?.keywords || "")
          .split("·")
          .map((k) => k.trim())
          .filter((k) => k && norm(c.name).includes(norm(k)));
        return { unit, category, year, semester, keywords };
      },
    );
    const reason =
      area.status === "on_hold"
        ? "미분류"
        : area.confidence === "low" && !area.reviewed
          ? "저신뢰 미검토"
          : null;
    return {
      ...c,
      credits: course.credits,
      memberships,
      evidence: index?.get(c.id) ?? null,
      primary: area.primary,
      areaReviewed: area.reviewed,
      held: reason,
    };
  });
  const pathways = checkPathways(unlinked);
  const summary = {
    courses: review.length,
    matched: count(review, (c) => c.method === "title"),
    held: count(review, (c) => c.held),
    plans: index ? count(review, (c) => c.evidence.terms.length) : null,
    comments: index ? count(review, (c) => c.evidence.comment) : null,
    sourceAvailable: index
      ? count(review, (c) => c.evidence.comment || c.evidence.terms.length)
      : null,
    indirect: pathways.length,
    overlap: count(pathways, (p) => p.overlap.length),
    noOverlap: count(pathways, (p) => p.roles.length && !p.overlap.length),
    noRole: count(pathways, (p) => !p.roles.length),
    configured: count(
      CAREER_DATA.roles,
      (r) => r.inGap && r.areas?.length === 8,
    ),
  };
  const out = new URL("outputs/analysis/", root);
  mkdirSync(out, { recursive: true });
  writeFileSync(
    new URL("integration-review.json", out),
    JSON.stringify({ summary, samples, pathways, review }, null, 2) + "\n",
  );
  console.table(summary);
  console.table(
    pathways
      .filter((p) => !p.overlap.length)
      .map(({ name, level, roles }) => ({
        name,
        level,
        roles: roles.join(", "),
      })),
  );
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  run();
