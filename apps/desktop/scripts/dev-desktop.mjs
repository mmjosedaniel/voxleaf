import { statSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";

import core from "../../../services/tts/release/core/source-manifest-v1.json" with { type: "json" };
import { PIPER_PAIRS } from "./tts-host/profiles.mjs";

function fileSize(path) {
  try {
    const file = statSync(path);
    return file.isFile() ? file.size : undefined;
  } catch {
    return undefined;
  }
}

export function configureDevVoices(root, env) {
  const python = join(
    root,
    "services/tts/release/core/.venv/Scripts/python.exe",
  );
  if (!fileSize(python)) return;

  // Windows keys are case-insensitive. Even a partial override owns its profile.
  const explicit = new Set(Object.keys(env).map((key) => key.toUpperCase()));
  for (const { profileId, requiredEnvironment } of PIPER_PAIRS) {
    if (requiredEnvironment.some((key) => explicit.has(key))) continue;
    const voice = core.voices.find((item) => item.profileId === profileId);
    if (!voice) continue;
    const modelRoot = join(root, voice.sourceDirectory);
    const complete = voice.artifacts.every(
      ({ filename, sizeBytes }) =>
        fileSize(join(modelRoot, filename)) === sizeBytes,
    );
    if (!complete) continue;
    const [enabledKey, pythonKey, rootKey] = requiredEnvironment;
    env[enabledKey] = "1";
    env[pythonKey] = python;
    env[rootKey] = modelRoot;
  }
}

if (import.meta.main) {
  configureDevVoices(resolve(import.meta.dirname, "../../.."), process.env);
  const { default: cli } = await import("@tauri-apps/cli");
  cli
    .run(["dev", ...process.argv.slice(2)], "pnpm run tauri")
    .catch((error) => {
      cli.logError(error.message);
      process.exit(1);
    });
}
