import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));

const run = (command, args, cwd = root) => {
  const p = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: false,
    windowsHide: true,
  });
  if (p.status !== 0) process.exit(p.status || 1);
};
if (!existsSync(new URL("../frontend/node_modules/vite/", import.meta.url))) {
  console.error("먼저 npm --prefix frontend ci 를 실행해 주세요.");
  process.exit(1);
}
run(process.execPath, ["pipeline/sync-official.mjs"]);
run(process.execPath, ["pipeline/compile-catalog.mjs"]);
run(process.execPath, ["scripts/gradle.mjs", "bootJar", "--console=plain"]);
const children = [];
let closing = false;
function stop() {
  if (closing) return;
  closing = true;
  for (const p of children) {
    if (process.platform === "win32")
      spawnSync("taskkill", ["/PID", String(p.pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    else p.kill("SIGTERM");
  }
}
process.on("SIGINT", () => {
  stop();
  process.exit();
});
process.on("SIGTERM", () => {
  stop();
  process.exit();
});
process.on("exit", stop);
const backend = spawn(
  "java",
  ["-jar", "build/libs/hsu-advisor-backend-1.1.0.jar"],
  { cwd: root + "backend", stdio: "inherit", windowsHide: true },
);
children.push(backend);
const frontend = spawn(
  process.execPath,
  [root + "frontend/node_modules/vite/bin/vite.js", "--host", "127.0.0.1"],
  { cwd: root + "frontend", stdio: "inherit", windowsHide: true },
);
children.push(frontend);
for (const p of children)
  p.on("exit", (code) => {
    if (!closing) {
      stop();
      process.exit(code || 0);
    }
  });
console.log(
  "\nHAR React: http://127.0.0.1:5173\nHAR Spring API: http://127.0.0.1:8080/api/v1/health\n종료: Ctrl+C\n",
);
