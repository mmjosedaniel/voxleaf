import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import { runPortfolioArm } from "./bilingual-portfolio-host.mjs";
import { PIPER_PAIRS } from "./tts-host/profiles.mjs";

const script = fileURLToPath(
  new URL("./native-startup-smoke.mjs", import.meta.url),
);
for (const { profileId: profile, language } of PIPER_PAIRS) {
  try {
    await runPortfolioArm({
      runner: script,
      arguments_: [
        "--adaptive-tts-exact-host",
        "--exercise-reader-corrections",
        "--exercise-playback-speeds",
        `--tts-profile=${profile}`,
        `--tts-language=${language}`,
      ],
    });
    process.stdout.write(
      `reader-corrections-host:${profile}:${language}:exit=0\n`,
    );
  } catch {
    process.stderr.write(
      `reader-corrections-host:${profile}:${language}:failed-or-cleanup-unconfirmed\n`,
    );
    process.exitCode = 1;
    break;
  }
}
