import console from "node:console";
import process from "node:process";
import { PIPER_ENVIRONMENT } from "./tts-host/profiles.mjs";
import { hasServiceEnvironment, runServiceHost } from "./tts-host/service.mjs";

if (
  process.platform !== "win32" ||
  !hasServiceEnvironment(PIPER_ENVIRONMENT) ||
  process.argv.slice(2).some((argument) => argument !== "--profile=piper")
) {
  console.error("Piper resilience configuration is unavailable.");
  process.exit(1);
}

if (!runServiceHost(["--voxleaf-tts-piper-service-host"])) {
  console.error("Piper resilience check failed.");
  process.exit(1);
}
console.log("Piper resilience check passed.");
