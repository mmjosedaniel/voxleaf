import console from "node:console";
import process from "node:process";
import { BILINGUAL_PAIRS } from "./tts-host/profiles.mjs";
import { hasServiceEnvironment, runServiceHost } from "./tts-host/service.mjs";

const hostArgument = "--voxleaf-tts-bilingual-profile-service-host";
const requestedProfile = process.argv
  .find((argument) => argument.startsWith("--profile="))
  ?.slice("--profile=".length);

const selected =
  requestedProfile === undefined
    ? BILINGUAL_PAIRS
    : BILINGUAL_PAIRS.filter(({ profileId }) => profileId === requestedProfile);

if (
  process.platform !== "win32" ||
  selected.length === 0 ||
  selected.some(
    ({ requiredEnvironment }) => !hasServiceEnvironment(requiredEnvironment),
  )
) {
  console.error("Exact bilingual-profile configuration is unavailable.");
  process.exit(1);
}

for (const { profileId, language } of selected) {
  if (!runServiceHost([hostArgument, profileId, language])) {
    console.error("Exact bilingual-profile service matrix failed.");
    process.exit(1);
  }
}

console.log("Exact bilingual-profile service matrix passed.");
