import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultState,
  TRACKS,
  JOBS,
  recommend,
  analyze,
} from "../src/domain/engine.js";
import {
  roadmapExamples,
  rankPublicRoadmaps,
  applyRoadmapCombination,
} from "../src/domain/recommendation/public-roadmaps.js";
import {
  recommendationTracks,
  roadmapWithinEnrollment,
} from "../src/domain/student-context.js";
const enrollment = {
  primary: "vr",
  secondary: "web",
  source: "manual",
  confirmedAt: "2026-12-02T00:00:00.000Z",
};
const enrolled = () => ({
  ...defaultState(),
  enrollment,
  semester: 4,
  job: "gamexr",
  track: "auto",
  secondaryTrack: "auto",
});
test("automatic job examples prefer two tracks in one college", () => {
  for (const item of roadmapExamples())
    assert.equal(
      TRACKS[item.primary].college,
      TRACKS[item.secondary].college,
      item.title,
    );
  for (const primary of ["web", "data", "vr", "ai", "management", "design"]) {
    const p = recommendationTracks(
      {
        ...defaultState(),
        semester: 2,
        track: primary,
        secondaryTrack: "auto",
      },
      JOBS.data,
    );
    assert.equal(TRACKS[p.primary].college, TRACKS[p.secondary].college);
    assert.notEqual(p.primary, p.secondary);
  }
});
test("one overlapping track cannot leak into upper-year recommendations", () => {
  const s = { ...enrolled(), job: "frontend" },
    items = roadmapExamples(s),
    base = items[0];
  const half = {
    ...base,
    id: "outside",
    primary: "web",
    secondary: "design",
    job: "frontend",
  };
  const reverse = { ...base, id: "reverse", primary: "web", secondary: "vr" };
  const ranked = rankPublicRoadmaps([half, reverse, ...items], s, {
    roadmap: recommend(s),
    analysis: analyze(s),
  });
  assert.ok(ranked.length > 0);
  assert.ok(!ranked.some((x) => x.id === "outside"));
  assert.ok(ranked.some((x) => x.id === "reverse"));
  assert.equal(roadmapWithinEnrollment(half, s), false);
  assert.ok(items.every((x) => x.primary === "vr" && x.secondary === "web"));
});
test("upper years without declared enrollment get no guessed roadmap recommendations", () => {
  const s = defaultState();
  assert.equal(roadmapExamples(s).length, 0);
  assert.equal(
    rankPublicRoadmaps(roadmapExamples(), s, {
      roadmap: recommend(s),
      analysis: analyze(s),
    }).length,
    0,
  );
  assert.throws(() => applyRoadmapCombination(s, roadmapExamples()[0]), /등록/);
});
test("same-college preference never overwrites a manually selected cross-college pair", () => {
  const first = {
    ...defaultState(),
    semester: 2,
    track: "data",
    secondaryTrack: "ai",
  };
  assert.deepEqual(recommendationTracks(first, JOBS.data), {
    primary: "data",
    secondary: "ai",
  });
  const s = {
    ...first,
    semester: 4,
    enrollment: { ...enrollment, primary: "data", secondary: "ai" },
    job: "frontend",
  };
  const p = recommend(s);
  assert.equal(p.primary, "data");
  assert.equal(p.secondary, "ai");
});
