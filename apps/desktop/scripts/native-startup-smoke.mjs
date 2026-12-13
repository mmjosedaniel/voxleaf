import console from "node:console";
import { access, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveNativeSmokeExecutable } from "./native-smoke-invariants.mjs";
import {
  assert,
  nativeSmokeFailureCodes,
} from "./native-smoke/diagnostics.mjs";
import { prepareNativeFixtures } from "./native-smoke/fixtures.mjs";
import { createFileIngressMatrix } from "./native-smoke/file-ingress.mjs";
import {
  createReaderControls,
  injectNativeFile,
} from "./native-smoke/reader-controls.mjs";
import { createStartupReaderChecks } from "./native-smoke/startup-reader.mjs";
import {
  createNativeSession,
  cleanupSession,
  runNativeOperation,
} from "./native-smoke/session.mjs";
import { createNativeReaderScenarios } from "./native-smoke/reader-scenarios.mjs";
import {
  externalResourceCountScript,
  createNativeResourceObservation,
} from "./native-smoke/resource-observation.mjs";
import {
  EXACT_QWEN_SERENA_PROFILE_ID,
  EXACT_QWEN_AIDEN_PROFILE_ID,
  CHATTERBOX_BILINGUAL_PROFILE_ID,
  BILINGUAL_PAIRS,
} from "./tts-host/profiles.mjs";
import { createNativeTtsScenarios } from "./native-smoke/tts-scenarios.mjs";

export { runNativeOperation, nativeSmokeFailureCodes };
export {
  captureCurrentChildProcesses,
  closeNativeSessionForRestart,
} from "./native-smoke/session.mjs";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const desktopRoot = path.resolve(scriptDirectory, "..");
const STARTUP_TIMEOUT_MS = 90_000;
const OPTIONAL_PROFILE_SELECTION_TIMEOUT_MS = 180_000;
const OPTIONAL_PROFILE_VERIFICATION_TIMEOUT_MS = 300_000;
const INTERACTION_TIMEOUT_MS = 15_000;
const MAX_OPERATION_TIMEOUT_MS = 30 * 60 * 1_000;
let operationSignal;

function delay(milliseconds) {
  return wait(milliseconds, undefined, { signal: operationSignal });
}

export function nativeOperationTimeout(arguments_) {
  const values = arguments_.filter((value) =>
    value.startsWith("--operation-timeout-ms="),
  );
  const value =
    values.length === 0
      ? MAX_OPERATION_TIMEOUT_MS
      : Number(values[0].slice("--operation-timeout-ms=".length));
  if (
    values.length > 1 ||
    !Number.isSafeInteger(value) ||
    value <= 0 ||
    value > MAX_OPERATION_TIMEOUT_MS
  ) {
    throw new Error("Native smoke operation deadline is invalid.");
  }
  return value;
}

const OBSERVATION_WINDOW_MS = 500;
const ADAPTIVE_TTS_PROFILE_ARGUMENT = "--tts-profile=";
const ADAPTIVE_TTS_LANGUAGE_ARGUMENT = "--tts-language=";
const EXPECTED_UNAVAILABLE_PROFILE_REASON_ARGUMENT =
  "--allow-profile-unavailable-reason=";

function resolveNativeSmokeMode(args) {
  const modes = [
    "--exercise-nov23-reader",
    "--reader-performance",
    "--adaptive-tts-exact-host",
    "--scrollbar-probe-only",
  ].filter((flag) => args.includes(flag));
  if (modes.length > 1) {
    if (modes.includes("--exercise-nov23-reader")) {
      throw new Error(
        "The focused November reader probe requires its own mode.",
      );
    }
    throw new Error("Native smoke modes are mutually exclusive.");
  }
  return modes[0] ?? "startup";
}

export function resolveNativeSmokeCommand(cliArgs) {
  const executablePath = resolveNativeSmokeExecutable(
    cliArgs,
    path.join(
      desktopRoot,
      "src-tauri",
      "target",
      "release",
      "voxleaf-desktop.exe",
    ),
  );

  const mode = resolveNativeSmokeMode(cliArgs);
  const ADAPTIVE_TTS_EXACT_HOST_MODE = mode === "--adaptive-tts-exact-host";
  const EXERCISE_EXACT_HOST_PROFILE_SWITCH = cliArgs.includes(
    "--exercise-profile-switch",
  );
  const EXERCISE_PLAYBACK_SPEEDS = cliArgs.includes(
    "--exercise-playback-speeds",
  );
  const EXERCISE_READER_CORRECTIONS = cliArgs.includes(
    "--exercise-reader-corrections",
  );
  const KEYBOARD_PLACEMENT_ONLY = cliArgs
    .find((argument) => argument.startsWith("--keyboard-placement-only="))
    ?.split("=")[1];
  if (
    KEYBOARD_PLACEMENT_ONLY !== undefined &&
    (!ADAPTIVE_TTS_EXACT_HOST_MODE ||
      !["shift-space", "ctrl-home", "ctrl-end"].includes(
        KEYBOARD_PLACEMENT_ONLY,
      ))
  ) {
    throw new Error("Unknown focused native keyboard placement scenario.");
  }

  const adaptiveTtsProfileArgument = cliArgs.find((argument) =>
    argument.startsWith(ADAPTIVE_TTS_PROFILE_ARGUMENT),
  );
  const ADAPTIVE_TTS_PROFILE_ID =
    adaptiveTtsProfileArgument?.slice(ADAPTIVE_TTS_PROFILE_ARGUMENT.length) ??
    EXACT_QWEN_SERENA_PROFILE_ID;
  const languages = BILINGUAL_PAIRS.filter(
    ({ profileId }) => profileId === ADAPTIVE_TTS_PROFILE_ID,
  ).map(({ language }) => language);
  const adaptiveTtsLanguageArgument = cliArgs.find((argument) =>
    argument.startsWith(ADAPTIVE_TTS_LANGUAGE_ARGUMENT),
  );
  const ADAPTIVE_TTS_LANGUAGE =
    adaptiveTtsLanguageArgument?.slice(ADAPTIVE_TTS_LANGUAGE_ARGUMENT.length) ??
    languages[0];
  const expectedUnavailableReasonArgument = cliArgs.find((argument) =>
    argument.startsWith(EXPECTED_UNAVAILABLE_PROFILE_REASON_ARGUMENT),
  );
  const EXPECTED_UNAVAILABLE_PROFILE_REASON =
    expectedUnavailableReasonArgument?.slice(
      EXPECTED_UNAVAILABLE_PROFILE_REASON_ARGUMENT.length,
    );
  if (
    ADAPTIVE_TTS_EXACT_HOST_MODE &&
    !languages.includes(ADAPTIVE_TTS_LANGUAGE)
  ) {
    throw new Error("Unknown exact-host TTS profile or language.");
  }
  if (EXERCISE_EXACT_HOST_PROFILE_SWITCH && !ADAPTIVE_TTS_EXACT_HOST_MODE) {
    throw new Error("Exact-host profile switching requires adaptive TTS mode.");
  }
  if (EXERCISE_PLAYBACK_SPEEDS && !ADAPTIVE_TTS_EXACT_HOST_MODE) {
    throw new Error("Playback-speed exercise requires adaptive TTS mode.");
  }
  if (EXERCISE_READER_CORRECTIONS && !ADAPTIVE_TTS_EXACT_HOST_MODE) {
    throw new Error("Reader corrections require adaptive TTS mode.");
  }
  if (
    EXPECTED_UNAVAILABLE_PROFILE_REASON !== undefined &&
    (!ADAPTIVE_TTS_EXACT_HOST_MODE ||
      ![EXACT_QWEN_SERENA_PROFILE_ID, EXACT_QWEN_AIDEN_PROFILE_ID].includes(
        ADAPTIVE_TTS_PROFILE_ID,
      ) ||
      EXPECTED_UNAVAILABLE_PROFILE_REASON !== "available-dedicated-vram")
  ) {
    throw new Error("Unknown exact-host unavailable-profile expectation.");
  }

  return {
    executablePath,
    mode,
    timeoutMs: nativeOperationTimeout(cliArgs),
    EXERCISE_EXACT_HOST_PROFILE_SWITCH,
    tts: {
      ADAPTIVE_TTS_LANGUAGE,
      ADAPTIVE_TTS_PROFILE_ID,
      EXERCISE_PLAYBACK_SPEEDS,
      EXERCISE_READER_CORRECTIONS,
      KEYBOARD_PLACEMENT_ONLY,
      EXPECTED_UNAVAILABLE_PROFILE_REASON,
    },
  };
}

const MEBIBYTE = 1_048_576;
const MAX_LOCAL_EPUB_FILE_BYTES = 100 * MEBIBYTE;
const WEBDRIVER_TAB = "\uE004";
const WEBDRIVER_ENTER = "\uE007";
const WEBDRIVER_SPACE = "\uE00D";
const WEBDRIVER_PAGE_DOWN = "\uE00F";
const WEBDRIVER_END = "\uE010";

const {
  waitForCondition,
  openReaderSettings,
  closeReaderSettings,
  openReaderContents,
  closeReaderContents,
} = createReaderControls({ delay, STARTUP_TIMEOUT_MS });
const exerciseNativeFileIngressMatrix = createFileIngressMatrix({
  waitForCondition,
  delay,
});
const {
  rounded,
  percentile95,
  generatedAudioFileCount,
  memoryDelta,
  processWorkingSetBytes,
  nativeMemorySnapshot,
  nvidiaSnapshot,
  waitForAdaptiveResourceCleanup,
  startAdaptiveResourceSampler,
  installNativeResourceInstrumentation,
  nativeResourceInstrumentation,
  inspectPerformanceLogs,
  settleObservations,
} = createNativeResourceObservation({
  assert,
  INTERACTION_TIMEOUT_MS,
  MEBIBYTE,
  delay,
  signal: () => operationSignal,
});

const {
  observeSavedPositionRestoration,
  exerciseNativeReaderInteractionMatrix,
  exerciseNovemberReaderInteractions,
  exerciseNativeSynchronizationFeasibility,
  replaceNativePublicationForCleanup,
  runNativeReaderPerformanceBenchmark,
  exerciseNativeImageLifecycle,
  restoreNativeImageCheckpoint,
} = createNativeReaderScenarios({
  delay,
  assert,
  waitForCondition,
  openReaderSettings,
  closeReaderSettings,
  openReaderContents,
  closeReaderContents,
  injectNativeFile,
  INTERACTION_TIMEOUT_MS,
  OBSERVATION_WINDOW_MS,
  STARTUP_TIMEOUT_MS,
  WEBDRIVER_END,
  WEBDRIVER_ENTER,
  WEBDRIVER_PAGE_DOWN,
  WEBDRIVER_SPACE,
  WEBDRIVER_TAB,
  inspectPerformanceLogs,
  installNativeResourceInstrumentation,
  memoryDelta,
  nativeMemorySnapshot,
  nativeResourceInstrumentation,
  rounded,
});

const {
  openStartupPublication,
  seedRestoration,
  verifyRestoration,
  verifyRestartImages,
} = createStartupReaderChecks({
  waitForCondition,
  openReaderSettings,
  closeReaderSettings,
  openReaderContents,
  WEBDRIVER_ENTER,
  observeSavedPositionRestoration,
  replaceNativePublicationForCleanup,
  restoreNativeImageCheckpoint,
});

export function cleanupNativeRun(options) {
  return cleanupSession({ ...options, settleObservations });
}

async function run({
  executablePath,
  mode,
  timeoutMs,
  EXERCISE_EXACT_HOST_PROFILE_SWITCH,
  tts,
}) {
  const NOVEMBER_READER_MODE = mode === "--exercise-nov23-reader";
  const READER_PERFORMANCE_MODE = mode === "--reader-performance";
  const SCROLLBAR_PROBE_ONLY = mode === "--scrollbar-probe-only";
  const ADAPTIVE_TTS_EXACT_HOST_MODE = mode === "--adaptive-tts-exact-host";
  const {
    ADAPTIVE_TTS_LANGUAGE,
    ADAPTIVE_TTS_PROFILE_ID,
    EXPECTED_UNAVAILABLE_PROFILE_REASON,
  } = tts;
  const {
    runAdaptiveTtsExactHostMatrix,
    selectAdaptiveTtsProfile,
    exerciseNarrationLanguagePreference,
    exerciseNativeTtsProtocolProbe,
    exerciseNativeTtsServiceLifecycle,
  } = createNativeTtsScenarios({
    delay,
    assert,
    waitForCondition,
    openReaderSettings,
    closeReaderSettings,
    injectNativeFile,
    ...tts,
    CHATTERBOX_BILINGUAL_PROFILE_ID,
    INTERACTION_TIMEOUT_MS,
    OPTIONAL_PROFILE_SELECTION_TIMEOUT_MS,
    OPTIONAL_PROFILE_VERIFICATION_TIMEOUT_MS,
    STARTUP_TIMEOUT_MS,
    WEBDRIVER_SPACE,
    generatedAudioFileCount,
    inspectPerformanceLogs,
    nvidiaSnapshot,
    percentile95,
    processWorkingSetBytes,
    rounded,
    startAdaptiveResourceSampler,
    waitForAdaptiveResourceCleanup,
  });

  const runLabel = NOVEMBER_READER_MODE
    ? "Native November reader interactions"
    : READER_PERFORMANCE_MODE
      ? "Native reader performance benchmark"
      : ADAPTIVE_TTS_EXACT_HOST_MODE
        ? "Adaptive exact-host TTS matrix"
        : "Native startup smoke";
  assert(
    process.platform === "win32",
    "Native startup smoke must run on Windows.",
  );
  await access(executablePath);

  const temporaryDirectory = await mkdtemp(
    path.join(tmpdir(), "voxleaf-native-startup-"),
  );
  let stage = "fixture preparation";
  const setStage = (nextStage) => {
    stage = nextStage;
  };
  const session = createNativeSession({
    desktopRoot,
    executablePath,
    STARTUP_TIMEOUT_MS,
    delay,
    waitForCondition,
    setStage,
    temporaryDirectory,
    settleObservations,
  });
  try {
    await runNativeOperation({
      timeoutMs,
      work: async (signal) => {
        operationSignal = signal;
        const fixtures = await prepareNativeFixtures({
          temporaryDirectory,
          desktopRoot,
          mode,
          tts,
          MAX_LOCAL_EPUB_FILE_BYTES,
        });
        const {
          profileDirectory,
          fixturePath,
          terminalFixturePath,
          imageLifecyclePath,
          imageLifecycleLocator,
          novemberReaderLocator,
          novemberRestorationPath,
          dismissalFixturePath,
          fileIngressFixturePaths,
          performanceFixturePaths,
        } = fixtures;
        const { driver, rootProcessId, rootMounted } = await session.start(
          profileDirectory,
          signal,
          mode === "startup" || READER_PERFORMANCE_MODE,
        );
        if (NOVEMBER_READER_MODE) {
          setStage("native November reader interactions");
          await exerciseNovemberReaderInteractions(
            driver,
            fixturePath,
            novemberRestorationPath,
            novemberReaderLocator,
            setStage,
          );
          return;
        }
        if (READER_PERFORMANCE_MODE) {
          setStage("native reader performance and resource benchmark");
          await runNativeReaderPerformanceBenchmark(
            driver,
            performanceFixturePaths,
            rootProcessId,
            setStage,
          );
          return;
        }
        if (ADAPTIVE_TTS_EXACT_HOST_MODE) {
          setStage("adaptive exact-host profile setup publication");
          await injectNativeFile(driver, fixturePath);
          await waitForCondition(
            driver,
            `return document.querySelector("article.semantic-document") !== null;`,
          );
          setStage("native bilingual narration preference");
          await openReaderSettings(driver);
          await exerciseNarrationLanguagePreference(
            driver,
            ADAPTIVE_TTS_LANGUAGE,
          );
          setStage("adaptive exact-host profile selection");
          const profileSelected = await selectAdaptiveTtsProfile(
            driver,
            ADAPTIVE_TTS_PROFILE_ID,
            EXERCISE_EXACT_HOST_PROFILE_SWITCH,
          );
          await closeReaderSettings(driver);
          if (!profileSelected) {
            setStage("adaptive exact-host unavailable-profile assertions");
            await delay(OBSERVATION_WINDOW_MS);
            const browserLogs = await driver.getLogs("browser");
            const performanceLogs = inspectPerformanceLogs(
              await driver.getLogs("performance"),
            );
            const externalLoadedResourceCount = await driver.execute(
              externalResourceCountScript,
            );
            assert(
              browserLogs.every((entry) => entry?.level !== "SEVERE") &&
                performanceLogs.runtimeErrorCount === 0,
              "Native application emitted a page or console error.",
            );
            assert(
              externalLoadedResourceCount === 0 &&
                performanceLogs.externalRequestCount === 0,
              "Native application attempted an external request.",
            );
            console.log(
              `Adaptive exact-host unavailable-profile matrix passed: ${JSON.stringify(
                {
                  externalRequests: 0,
                  language: ADAPTIVE_TTS_LANGUAGE,
                  profileId: ADAPTIVE_TTS_PROFILE_ID,
                  reason: EXPECTED_UNAVAILABLE_PROFILE_REASON,
                },
              )}`,
            );
            return;
          }
          await runAdaptiveTtsExactHostMatrix(
            driver,
            fixturePath,
            rootProcessId,
            setStage,
            terminalFixturePath,
          );
          return;
        }

        if (SCROLLBAR_PROBE_ONLY) {
          await injectNativeFile(driver, fixturePath);
          await waitForCondition(
            driver,
            `return document.querySelector('article.semantic-document') !== null;`,
          );
          await exerciseNativeReaderInteractionMatrix(driver, setStage);
          return;
        }
        await exerciseNativeTtsProtocolProbe(driver, setStage);
        await exerciseNativeTtsServiceLifecycle(driver, setStage);

        await openStartupPublication(
          driver,
          fixturePath,
          setStage,
          exerciseNarrationLanguagePreference,
        );
        setStage("native file-ingress lifecycle matrix");
        await exerciseNativeFileIngressMatrix(
          driver,
          fileIngressFixturePaths,
          setStage,
        );

        setStage("native reader interaction matrix");
        await exerciseNativeImageLifecycle(
          driver,
          imageLifecyclePath,
          dismissalFixturePath,
          imageLifecycleLocator,
          setStage,
        );
        await injectNativeFile(driver, fixturePath);
        await exerciseNativeReaderInteractionMatrix(driver, setStage);

        setStage("native synchronization feasibility");
        await exerciseNativeSynchronizationFeasibility(driver, setStage);

        await seedRestoration(driver, setStage);
        const collectedBrowserLogs = [];
        const collectedPerformanceLogs = [];
        setStage("native restart preparation");
        await delay(OBSERVATION_WINDOW_MS);
        collectedBrowserLogs.push(...(await driver.getLogs("browser")));
        collectedPerformanceLogs.push(...(await driver.getLogs("performance")));
        await session.restart(profileDirectory, signal);
        await verifyRestoration(driver, fixtures, setStage);
        await verifyRestartImages(driver, fixtures, setStage);
        const externalLoadedResourceCount = await driver.execute(
          externalResourceCountScript,
        );

        await delay(OBSERVATION_WINDOW_MS);
        collectedBrowserLogs.push(...(await driver.getLogs("browser")));
        collectedPerformanceLogs.push(...(await driver.getLogs("performance")));
        const performanceLogs = inspectPerformanceLogs(
          collectedPerformanceLogs,
        );

        setStage("startup assertions");
        assert(rootMounted === true, "Native application root did not mount.");
        assert(
          (await driver.execute(
            `return document.querySelector("main")?.getClientRects().length > 0;`,
          )) === true,
          "Native application main landmark is not visible.",
        );
        assert(
          collectedBrowserLogs.every((entry) => entry?.level !== "SEVERE") &&
            performanceLogs.runtimeErrorCount === 0,
          "Native application emitted a page or console error.",
        );
        assert(
          externalLoadedResourceCount === 0 &&
            performanceLogs.externalRequestCount === 0,
          "Native application attempted an external request.",
        );

        console.log(
          "Native startup smoke passed: root mounted, bounded TTS protocol and supervised fake-service lifecycle passed with binary delivery/cancellation/crash recovery, local file reselection/cancellation/replacement and exact/max-plus-one boundaries passed, narrow and accessible keyboard reader matrix and synchronization feasibility proof passed, synthetic EPUB image decoded locally, exact position and preferences survived restart/reselection, publication replacement cleanup completed, no errors, no external requests.",
        );
      },
      cleanup: session.cleanup,
    });
  } catch (error) {
    console.error(
      `${runLabel} failed during ${stage} [${nativeSmokeFailureCodes(error).join(",")}].`,
    );
    process.exitCode = 1;
  }
}

if (
  process.argv[1] !== undefined &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url
) {
  let command;
  try {
    command = resolveNativeSmokeCommand(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
  if (command) await run(command);
}
