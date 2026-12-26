import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  applySettings,
  importCourses,
  parseCsv,
  validate,
} from "../../pipeline/build-analysis-data.mjs";
import { FIELDS } from "../src/data/catalog.js";

const load = (path) =>
  JSON.parse(readFileSync(new URL("../../" + path, import.meta.url), "utf8"));
const { meta, courses } = load("data/analysis/course-areas.json");
const { jobs } = load("data/analysis/jobs.json");
const settings = load("data/analysis/settings.json");

test("course areas cover the official catalog and match the settings", () => {
  validate(courses, load("data/hansung-official.json").courses);
  const list = Object.values(courses);
  const classified = list.filter((c) => c.status === "classified").length;
  assert.deepEqual(
    [meta.total, meta.classified, meta.onHold],
    [list.length, classified, list.length - classified],
  );
  const { rule } = settings.practice;
  for (const c of list)
    assert.equal(c.hasPractice, rule ? c.practiceCandidates[rule] : null);
  assert.deepEqual(applySettings(courses, jobs, settings).jobs, jobs);
});

test("syllabus sentences and private columns stay out of the public files", () => {
  const keys = new Set(Object.values(courses).flatMap(Object.keys));
  assert.deepEqual([...keys].sort(), [
    "confidence",
    "evidence",
    "hasPractice",
    "method",
    "name",
    "practiceCandidates",
    "primary",
    "reviewed",
    "secondary",
    "status",
  ]);
  if (!settings.evidence.publish)
    assert.ok(Object.values(courses).every((c) => c.evidence === null));
  assert.deepEqual([...new Set(jobs.flatMap(Object.keys))].sort(), [
    "family",
    "id",
    "inGap",
    "name",
    "task",
    "work24Match",
  ]);
});

test("every job is reachable from the ten interest fields", () => {
  const { fields } = load("data/analysis/field-jobs.json");
  assert.deepEqual(Object.keys(fields).sort(), Object.keys(FIELDS).sort());
  const families = new Set(jobs.map((job) => job.family));
  const ids = new Set(jobs.map((job) => job.id));
  assert.equal(ids.size, jobs.length);
  const reached = new Set();
  for (const link of Object.values(fields)) {
    assert.ok(link.families.every((name) => families.has(name)));
    assert.ok(link.jobs.every((id) => ids.has(id)));
    const found = jobs.filter(
      (job) => link.families.includes(job.family) || link.jobs.includes(job.id),
    );
    assert.ok(found.length > 0);
    found.forEach((job) => reached.add(job.id));
  }
  assert.equal(reached.size, jobs.length);
});

test("team decisions change only the setting's own values", () => {
  const rows = parseCsv(
    "\uFEFFcode,name,status,primary,secondary,confidence,method,reviewed,has_practice,evidence,review_note\r\n" +
      'X1,디자인 실습,판정,디자인,예술,high,ai,False,True,"문장, ""하나""",비공개 메모\r\n' +
      "X2,미정 과목,판단 보류,,,,,,,,\r\n",
  );
  const source = importCourses(rows);
  const work = [
    { id: "start", inGap: true },
    { id: "biz", inGap: true },
  ];
  const base = {
    practice: { rule: null },
    gapExclusion: { decided: false, jobs: ["start"] },
    evidence: { publish: false },
  };
  const before = applySettings(source, work, base);
  const reviewed = { ...base, reviewedPrimaryOnly: { "hsu-X1": "디자인" } };
  const confirmed = applySettings(source, work, reviewed).courses["hsu-X1"];
  assert.deepEqual(confirmed, {
    ...before.courses["hsu-X1"],
    secondary: [],
    reviewed: true,
    method: "human",
  });
  assert.throws(
    () =>
      applySettings(source, work, {
        ...base,
        reviewedPrimaryOnly: { "hsu-X1": "예술" },
      }),
    /Review primary area/,
  );
  assert.equal(before.courses["hsu-X1"].hasPractice, null);
  assert.equal(before.courses["hsu-X1"].evidence, null);
  assert.ok(!JSON.stringify(before).includes("비공개"));
  assert.deepEqual(
    before.jobs.map((j) => j.inGap),
    [null, true],
  );

  const after = applySettings(source, work, {
    practice: { rule: "C" },
    gapExclusion: { decided: true, jobs: ["start"] },
    evidence: { publish: true },
  });
  assert.equal(after.courses["hsu-X1"].hasPractice, true);
  assert.equal(after.courses["hsu-X2"].hasPractice, null);
  assert.equal(after.courses["hsu-X1"].evidence, '문장, "하나"');
  assert.deepEqual(
    after.jobs.map((j) => j.inGap),
    [false, true],
  );
  assert.throws(
    () => applySettings(source, work, { ...base, practice: { rule: "B2" } }),
    /no results yet/,
  );
});
