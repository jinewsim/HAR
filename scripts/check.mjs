import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
for (const args of [
  ["pipeline/sync-official.mjs"],
  [
    "--test",
    "frontend/tests/analysis-data.test.mjs",
    "frontend/tests/engine.test.mjs",
    "frontend/tests/handoff.test.mjs",
    "frontend/tests/analysis.test.mjs",
    "frontend/tests/school.test.mjs",
    "frontend/tests/priority.test.mjs",
    "frontend/tests/public-roadmaps.test.mjs",
    "frontend/tests/records.test.mjs",
    "frontend/tests/student-context.test.mjs",
    "frontend/tests/student-view.test.mjs",
    "frontend/tests/job-view.test.mjs",
    "frontend/tests/explore-view.test.mjs",
    "frontend/tests/portfolio.test.mjs",
    "frontend/tests/route.test.mjs",
    "frontend/tests/stream.test.mjs",
    "frontend/tests/track-options.test.mjs",
    "frontend/tests/recommendation-scope.test.mjs",
    "frontend/tests/career-recommendations.test.mjs",
    "frontend/tests/recommendation-plan.test.mjs",
  ],
  ["pipeline/compile-catalog.mjs"],
  ["scripts/gradle.mjs", "test", "--console=plain"],
]) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
