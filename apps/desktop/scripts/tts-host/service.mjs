import { spawnSync } from "node:child_process";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";

export function hasServiceEnvironment(requiredEnvironment) {
  return (
    process.env[requiredEnvironment[0]] === "1" &&
    requiredEnvironment.every((name) => Boolean(process.env[name]))
  );
}

export function runServiceHost(args) {
  const executable = fileURLToPath(
    new URL(
      "../../src-tauri/target/release/voxleaf-desktop.exe",
      import.meta.url,
    ),
  );
  const result = spawnSync(executable, args, {
    env: process.env,
    stdio: "ignore",
    windowsHide: true,
    timeout: 10 * 60 * 1_000,
  });
  return result.status === 0 && !result.error;
}
