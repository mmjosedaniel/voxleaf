import console from "node:console";
import process from "node:process";
import { QWEN_ENVIRONMENT, PIPER_ENVIRONMENT } from "./tts-host/profiles.mjs";
import { hasServiceEnvironment, runServiceHost } from "./tts-host/service.mjs";

const profileArgument = process.argv.find((argument) =>
  argument.startsWith("--profile="),
);
const requestedProfile = profileArgument?.slice("--profile=".length);
const profiles = [
  {
    profile: "qwen",
    argument: "--voxleaf-tts-exact-service-host",
    requiredEnvironment: QWEN_ENVIRONMENT,
  },
  {
    profile: "piper",
    argument: "--voxleaf-tts-piper-service-host",
    requiredEnvironment: PIPER_ENVIRONMENT,
  },
];
const selectedProfiles =
  requestedProfile === undefined
    ? profiles
    : profiles.filter(({ profile }) => profile === requestedProfile);

if (
  process.platform !== "win32" ||
  selectedProfiles.length === 0 ||
  selectedProfiles.some(
    ({ requiredEnvironment }) => !hasServiceEnvironment(requiredEnvironment),
  )
) {
  console.error("Exact-host resilience configuration is unavailable.");
  process.exit(1);
}

for (const { argument } of selectedProfiles) {
  if (!runServiceHost([argument])) {
    console.error("Exact-host resilience matrix failed.");
    process.exit(1);
  }
}

console.log("Exact-host resilience matrix passed.");
