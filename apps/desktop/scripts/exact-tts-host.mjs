import console from "node:console";
import process from "node:process";
import { QWEN_ENVIRONMENT } from "./tts-host/profiles.mjs";
import { hasServiceEnvironment, runServiceHost } from "./tts-host/service.mjs";

if (process.platform !== "win32" || !hasServiceEnvironment(QWEN_ENVIRONMENT)) {
  console.error("Exact-host TTS diagnostic configuration is unavailable.");
  process.exit(1);
}

if (!runServiceHost(["--voxleaf-tts-exact-service-host"])) {
  console.error("Exact-host TTS diagnostic failed.");
  process.exit(1);
}
console.log("Exact-host TTS diagnostic passed.");
