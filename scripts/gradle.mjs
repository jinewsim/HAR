import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const backend = fileURLToPath(new URL("../backend/", import.meta.url));
const args = process.argv.slice(2);
if (!args.length) args.push("test");
if (args.some((arg) => !/^[a-zA-Z0-9:._=/\-]+$/.test(arg)))
  throw Error("Unsupported Gradle argument");
const windows = process.platform === "win32";
const command = windows ? process.env.ComSpec : "sh";
const invocation = windows
  ? ["/d", "/c", ".\\gradlew.bat", ...args]
  : ["./gradlew", ...args];
const result = spawnSync(command, invocation, {
  cwd: backend,
  stdio: "inherit",
  windowsHide: true,
});
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
