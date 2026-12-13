import console from "node:console";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import {
  runWebDriverElementInteractionWithRetry,
  WebDriverClientError,
} from "../native-webdriver-client.mjs";
import {
  assertNativeSmokeInvariant,
  assertNativeSmokeInvariants,
} from "../native-smoke-invariants.mjs";
import { PORTFOLIO_PLAYBACK_RATE_PERCENTS } from "../tts-host/profiles.mjs";
import { selectAdaptiveTtsAlternateProfile } from "../adaptive-tts-profile-selection.mjs";
import { externalResourceCountScript } from "./resource-observation.mjs";
import {
  installNarrationLifecycleScript,
  hasFreshSeekTransitionScript,
} from "./tts-instrumentation.mjs";
import { createSynchronizationProbes } from "./tts/synchronization.mjs";
import { createReaderCorrections } from "./tts/reader-corrections.mjs";
import {
  createPlaybackChecks,
  matchingNarrationElapsedMs,
} from "./tts/playback.mjs";
import { reportAdaptiveMatrix } from "./tts/report.mjs";

export { matchingNarrationElapsedMs };

export function createNativeTtsScenarios({
  assert,
  waitForCondition,
  openReaderSettings,
  closeReaderSettings,
  injectNativeFile,
  ADAPTIVE_TTS_LANGUAGE,
  ADAPTIVE_TTS_PROFILE_ID,
  CHATTERBOX_BILINGUAL_PROFILE_ID,
  EXERCISE_PLAYBACK_SPEEDS,
  EXERCISE_READER_CORRECTIONS,
  KEYBOARD_PLACEMENT_ONLY,
  EXPECTED_UNAVAILABLE_PROFILE_REASON,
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
  delay = wait,
  now = () => Date.now(),
}) {
  const {
    installAdaptiveSynchronizationInstrumentation,
    currentAdaptiveHighlightMarker,
    forbidAdaptiveHighlightKey,
    adaptiveSynchronizationObservation,
    adaptiveReaderExperienceObservation,
    prepareParagraphLeafForInteraction,
    paragraphLeafActivationDelivered,
    assertAdaptiveActiveHighlightPerceivable,
    stopAdaptiveSynchronizationInstrumentation,
  } = createSynchronizationProbes({
    assert,
    waitForCondition,
    STARTUP_TIMEOUT_MS,
  });
  const {
    runKeyboardPlacementCorrection,
    runSavedRatePauseCorrection,
    runPausedEndedCorrection,
  } = createReaderCorrections({
    injectNativeFile,
    waitForCondition,
    STARTUP_TIMEOUT_MS,
    delay,
    assert,
    ADAPTIVE_TTS_PROFILE_ID,
    ADAPTIVE_TTS_LANGUAGE,
    WEBDRIVER_SPACE,
    INTERACTION_TIMEOUT_MS,
    KEYBOARD_PLACEMENT_ONLY,
    now,
  });
  const {
    adaptivePlaybackRateObservation,
    selectAdaptivePlaybackRate,
    observeAdaptiveDepletionOrStablePlayback,
    observeAdaptiveRefill,
    exerciseAdaptivePlaybackSpeedMatrix,
    exerciseDepletionAndRefill,
  } = createPlaybackChecks({
    assert,
    waitForCondition,
    now,
    STARTUP_TIMEOUT_MS,
    percentile95,
    delay,
    processWorkingSetBytes,
    nvidiaSnapshot,
  });

  async function runAdaptiveTtsExactHostMatrix(
    driver,
    fixturePath,
    rootProcessId,
    setStage,
    terminalFixturePath,
  ) {
    const temporaryDirectory = path.dirname(fixturePath);
    if (KEYBOARD_PLACEMENT_ONLY !== undefined) {
      await runKeyboardPlacementCorrection(
        driver,
        fixturePath,
        setStage,
        KEYBOARD_PLACEMENT_ONLY,
      );
      return;
    }
    if (EXERCISE_READER_CORRECTIONS) {
      await runKeyboardPlacementCorrection(driver, fixturePath, setStage);
      await runSavedRatePauseCorrection(driver, fixturePath, setStage);
      await runPausedEndedCorrection(driver, fixturePath, setStage);
    }
    const setup = await prepareAdaptiveReader(driver, setStage, fixturePath);
    const baselineWorkingSetBytes = await processWorkingSetBytes(rootProcessId);
    const baselineGpu = await nvidiaSnapshot();
    const resourceSampler = startAdaptiveResourceSampler(rootProcessId);
    let results;
    let resourceSamples;
    try {
      const startup =
        ADAPTIVE_TTS_PROFILE_ID === CHATTERBOX_BILINGUAL_PROFILE_ID
          ? await cancelAdaptiveStartup(driver, setStage)
          : {
              startupCancellationMs: null,
              startupNativePhase: null,
              startupShutdownMs: null,
            };
      const quick = await exerciseQuickStart(driver, setStage);
      const leafReplacementMs = await replaceActiveLeaf(driver, setStage);
      const pauseResumeObservation = await exerciseKeyboardPauseResume(
        driver,
        setStage,
      );
      const playbackSpeedMatrix = EXERCISE_PLAYBACK_SPEEDS
        ? await exerciseAdaptivePlaybackSpeedMatrix(driver, setStage)
        : null;
      const seek = await exerciseNextSegmentSeek(driver, setStage);
      const passiveIsolationMs = await exercisePassiveNavigation(
        driver,
        setStage,
      );
      const chapter = await exerciseChapterTransition(driver, setStage);
      const buffering = await exerciseDepletionAndRefill(
        driver,
        setStage,
        chapter.priorPlaybackIndex,
        rootProcessId,
      );
      const cancellation = await exerciseActiveCancellation(driver, setStage);
      const prepared = await exercisePreparedPlayback(
        driver,
        setStage,
        rootProcessId,
      );
      const terminalSceneProof = ADAPTIVE_TTS_PROFILE_ID.startsWith("piper-")
        ? await exerciseTerminalScene(driver, setStage, terminalFixturePath)
        : null;
      const cleanup = await verifyPlaybackCleanup(
        driver,
        setStage,
        rootProcessId,
        baselineWorkingSetBytes,
        baselineGpu,
      );
      const generatedAudioFiles = await verifyPrivacyAndNetwork(
        driver,
        setStage,
        temporaryDirectory,
      );
      const synchronizationObservation =
        await adaptiveSynchronizationObservation(driver);
      results = {
        startup,
        quick,
        leafReplacementMs,
        pauseResumeObservation,
        playbackSpeedMatrix,
        seek,
        passiveIsolationMs,
        chapter,
        buffering,
        cancellation,
        prepared,
        terminalSceneProof,
        cleanup,
        generatedAudioFiles,
        synchronizationObservation,
      };
    } finally {
      resourceSamples = await resourceSampler.stop();
      await stopAdaptiveSynchronizationInstrumentation(driver);
      await driver.executeCdp("Emulation.setEmulatedMedia", {
        media: "",
        features: [],
      });
      await driver.setWindowRect(960, 720);
    }
    reportAdaptiveMatrix({
      assert,
      rounded,
      percentile95,
      ADAPTIVE_TTS_PROFILE_ID,
      ADAPTIVE_TTS_LANGUAGE,
      setup,
      baselineWorkingSetBytes,
      baselineGpu,
      resourceSamples,
      results,
    });
  }

  async function cancelAdaptiveStartup(driver, setStage) {
    setStage(
      "adaptive exact-host Cancel start during native model preparation",
    );
    const before = await driver.execute(
      `return globalThis.__TAURI_INTERNALS__.invoke("tts_service_lifecycle_observation");`,
    );
    assert(
      before?.schemaVersion === 1 &&
        before.state === "stopped" &&
        before.serviceInstanceId === null,
      "Native startup cancellation requires an unowned service.",
    );
    const play = await driver.findElement('[data-narration-action="play"]');
    await driver.sendKeys(play, WEBDRIVER_SPACE);
    await waitForCondition(
      driver,
      `return globalThis.__TAURI_INTERNALS__.invoke("tts_service_lifecycle_observation").then((state) => {
        const matched = state.schemaVersion === 1 && typeof state.serviceInstanceId === "string" && ["loading", "warming"].includes(state.state);
        if (matched) globalThis.__voxleafNarrationLifecycle.startupState = state;
        return matched;
      });`,
      STARTUP_TIMEOUT_MS,
    );
    const stillPreparing = await driver.execute(
      `return globalThis.__TAURI_INTERNALS__.invoke("tts_service_lifecycle_observation").then((state) =>
        state.serviceInstanceId === globalThis.__voxleafNarrationLifecycle.startupState.serviceInstanceId &&
        ["loading", "warming"].includes(state.state) &&
        document.querySelector('[data-narration-action="stop"]')?.textContent === "Cancel start");`,
    );
    assert(
      stillPreparing === true,
      "Native startup cancellation phase was not observed.",
    );
    const cancelStart = await driver.findElement(
      '[data-narration-action="stop"]',
    );
    const cancelAt = now();
    await driver.sendKeys(cancelStart, WEBDRIVER_SPACE);
    await waitForCondition(
      driver,
      `return globalThis.__TAURI_INTERNALS__.invoke("tts_service_lifecycle_observation").then((state) =>
        state.state === "stopped" && state.serviceInstanceId === null);`,
      Math.max(1, 2_000 - (now() - cancelAt)),
    );
    const startupShutdownMs = now() - cancelAt;
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".product-narration"); return owner?.getAttribute("data-narration-phase") === "idle" && owner?.getAttribute("data-narration-service-state") === "stopped";`,
      Math.max(1, 5_000 - (now() - cancelAt)),
    );
    const startupCancellationMs = now() - cancelAt;
    assert(
      startupShutdownMs <= 2_000 && startupCancellationMs <= 5_000,
      "Native startup cancellation exceeded final cleanup bound.",
    );
    return {
      startupCancellationMs,
      // Lifecycle states are sampled child output. They do not establish
      // which engine command was still executing when Cancel arrived.
      startupNativePhase: "phase-unverified",
      startupShutdownMs,
    };
  }

  async function waitForAdaptivePlaying(driver, timeoutMs) {
    const timeoutAt = now() + timeoutMs;
    let observation;
    while (now() < timeoutAt) {
      observation = await driver.execute(
        `const owner = document.querySelector(".product-narration");
       return owner === null ? undefined : {
         failure: owner.getAttribute("data-narration-failure"),
         phase: owner.getAttribute("data-narration-phase"),
         playIntent: owner.getAttribute("data-narration-play-intent"),
         recoveryCode: owner.getAttribute("data-narration-recovery-code"),
         recoveryPhase: owner.getAttribute("data-narration-recovery-phase"),
         retainedUnits: Number(
           owner.getAttribute("data-narration-retained-units"),
         ),
         serviceState: owner.getAttribute("data-narration-service-state"),
       };`,
      );
      if (observation?.phase === "playing") {
        return observation;
      }
      if (
        observation?.phase === "failed" ||
        observation?.failure !== "none" ||
        (observation?.playIntent !== "playing" &&
          ["idle", "stopped"].includes(observation?.phase))
      ) {
        console.error(
          `ADAPTIVE_TTS_STARTUP_OBSERVATION ${JSON.stringify(observation)}`,
        );
        throw new Error("Native synchronized narration proof failed.");
      }
      await delay(250);
    }
    console.error(
      `ADAPTIVE_TTS_STARTUP_OBSERVATION ${JSON.stringify(observation)}`,
    );
    throw new Error("Native synchronized narration proof failed.");
  }

  async function prepareAdaptiveReader(driver, setStage, fixturePath) {
    setStage("adaptive exact-host synthetic publication injection");
    await injectNativeFile(driver, fixturePath);
    await waitForCondition(
      driver,
      `const viewport = document.querySelector(
       '[data-reader-scroll-owner="true"]',
     );
     const article = document.querySelector("article.semantic-document");
     return viewport instanceof HTMLElement &&
       viewport.getClientRects().length > 0 &&
       article instanceof HTMLElement &&
       article.getClientRects().length > 0;`,
    );
    setStage("adaptive exact-host availability");
    await waitForCondition(
      driver,
      `return document.querySelector(".product-narration")
       ?.getAttribute("data-narration-availability") === "available";`,
    );

    setStage("adaptive exact-host synchronization instrumentation");
    await driver.execute(installNarrationLifecycleScript);
    await driver.setWindowRect(800, 480);
    await driver.executeCdp("Emulation.setEmulatedMedia", {
      media: "",
      features: [
        { name: "prefers-reduced-motion", value: "reduce" },
        { name: "forced-colors", value: "active" },
      ],
    });
    await installAdaptiveSynchronizationInstrumentation(driver);
    const accessibilityObservation =
      await adaptiveSynchronizationObservation(driver);
    assert(
      accessibilityObservation?.forcedColors === true &&
        accessibilityObservation.reducedMotion === true &&
        accessibilityObservation.readableHighlight === true &&
        accessibilityObservation.contrastRatio >= 4.5,
      "Native synchronized narration proof failed.",
    );

    setStage("adaptive exact-host collapsed reader experience");
    const initialReaderExperience =
      await adaptiveReaderExperienceObservation(driver);
    if (
      initialReaderExperience?.readerScrollOwnerCount !== 1 ||
      initialReaderExperience.readerScrollOwnerVisible !== true ||
      initialReaderExperience.compactVisible !== true ||
      initialReaderExperience.detailExpanded !== false ||
      initialReaderExperience.detailVisible !== false ||
      initialReaderExperience.progressBarCount !== 0 ||
      initialReaderExperience.leafCount !== 1 ||
      initialReaderExperience.leafVisible !== true ||
      initialReaderExperience.leafState !== "checkpoint" ||
      initialReaderExperience.leafAriaCurrent !== false
    ) {
      console.error(
        `Adaptive reader experience observation: ${JSON.stringify(initialReaderExperience)}`,
      );
    }
    assert(
      initialReaderExperience?.readerScrollOwnerCount === 1 &&
        initialReaderExperience.readerScrollOwnerVisible === true &&
        initialReaderExperience.compactVisible === true &&
        initialReaderExperience.detailExpanded === false &&
        initialReaderExperience.detailVisible === false &&
        initialReaderExperience.progressBarCount === 0 &&
        initialReaderExperience.leafCount === 1 &&
        initialReaderExperience.leafVisible === true &&
        initialReaderExperience.leafState === "checkpoint" &&
        initialReaderExperience.leafAriaCurrent === false,
      "Native synchronized narration proof failed.",
    );

    setStage("adaptive exact-host expanded reader experience");
    const detailToggle = await driver.findElement(
      '[data-narration-action="details-toggle"]',
    );
    await driver.sendKeys(detailToggle, WEBDRIVER_SPACE);
    await waitForCondition(
      driver,
      `return document.querySelector(
       '[data-narration-action="details-toggle"]',
     )?.getAttribute("aria-expanded") === "true" &&
       document.querySelector(".product-narration-detail")
         ?.getClientRects().length > 0;`,
    );
    const expandedReaderExperience =
      await adaptiveReaderExperienceObservation(driver);
    assert(
      expandedReaderExperience?.readerScrollOwnerCount === 1 &&
        expandedReaderExperience.compactVisible === true &&
        expandedReaderExperience.detailExpanded === true &&
        expandedReaderExperience.detailVisible === true &&
        expandedReaderExperience.progressBarCount === 0 &&
        expandedReaderExperience.leafCount === 1,
      "Native synchronized narration proof failed.",
    );

    setStage("adaptive exact-host pre-inference action contract");
    const actionContractValid = await driver.execute(
      `const narrationActions = [
       "details-toggle",
       "next-passage",
       "play",
       "previous-passage",
       "visible-passage",
     ];
     const readerActions = ["next-chapter", "previous-chapter"];
     return narrationActions.every(
       (action) =>
         document.querySelectorAll(
           '[data-narration-action="' + action + '"]',
         ).length === 1,
     ) &&
       readerActions.every(
         (action) =>
           document.querySelectorAll(
             '[data-reader-action="' + action + '"]',
           ).length === 1,
       ) &&
       document.querySelectorAll(".paragraph-leaf").length === 1;`,
    );
    assertNativeSmokeInvariant(actionContractValid === true, "action-contract");

    setStage("adaptive exact-host prepared-option selection");
    await openReaderSettings(driver);
    const optionsAccepted = await driver.execute(
      `const target = document.querySelector(
       ".reader-settings-dialog .adaptive-preparation-target select",
     );
     if (!(target instanceof HTMLSelectElement)) {
       return false;
     }
     return JSON.stringify(
       Array.from(target.options, (option) => Number(option.value)),
     ) === JSON.stringify([60000, 120000, 300000, 600000]);`,
    );
    assert(
      optionsAccepted === true,
      "Native application main landmark is not visible.",
    );
    await closeReaderSettings(driver);
    try {
      await waitForCondition(
        driver,
        `const speed = document.querySelector(
         'select[aria-label="Playback speed"]',
       );
       return speed instanceof HTMLSelectElement && !speed.disabled;`,
      );
    } catch (error) {
      const observation = await driver.execute(
        `const speed = document.querySelector(
         'select[aria-label="Playback speed"]',
       );
       return {
         disabled:
           speed instanceof HTMLSelectElement ? speed.disabled : null,
         exists: speed instanceof HTMLSelectElement,
         options:
           speed instanceof HTMLSelectElement
             ? Array.from(speed.options, (option) => Number(option.value))
             : [],
         value:
           speed instanceof HTMLSelectElement ? Number(speed.value) : null,
       };`,
      );
      console.error(
        `ADAPTIVE_TTS_PLAYBACK_RATE_READINESS ${JSON.stringify(observation)}`,
      );
      throw error;
    }
    const playbackRatePresentation = await driver.execute(
      `const speed = document.querySelector(
       'select[aria-label="Playback speed"]',
     );
     return speed instanceof HTMLSelectElement
       ? {
           disabled: speed.disabled,
           options: Array.from(speed.options, (option) =>
             Number(option.value),
           ),
           value: Number(speed.value),
         }
       : null;`,
    );
    console.error(
      `ADAPTIVE_TTS_PLAYBACK_RATE_PRESENTATION ${JSON.stringify(
        playbackRatePresentation,
      )}`,
    );
    assertNativeSmokeInvariant(
      playbackRatePresentation?.disabled === false &&
        JSON.stringify(playbackRatePresentation.options) ===
          JSON.stringify(PORTFOLIO_PLAYBACK_RATE_PERCENTS) &&
        playbackRatePresentation.value === 100,
      "action-contract",
    );
    await driver.sendKeys(detailToggle, WEBDRIVER_SPACE);
    await waitForCondition(
      driver,
      `return document.querySelector(
       '[data-narration-action="details-toggle"]',
     )?.getAttribute("aria-expanded") === "false" &&
       document.querySelector(".product-narration-detail") === null;`,
    );
    return {
      accessibilityObservation,
      initialReaderExperience,
      expandedReaderExperience,
    };
  }

  async function exerciseQuickStart(driver, setStage) {
    setStage("adaptive exact-host keyboard leaf quick start");
    const quickCommandAtMs = now();
    await runWebDriverElementInteractionWithRetry({
      action: async () => {
        const quickStartButton =
          await prepareParagraphLeafForInteraction(driver);
        await driver.sendKeys(quickStartButton, WEBDRIVER_SPACE);
      },
      accepted: async () => await paragraphLeafActivationDelivered(driver),
      onAttempt: async (attempt, maximumAttempts) => {
        setStage(
          `adaptive exact-host keyboard leaf quick start (attempt ${String(attempt)} of ${String(maximumAttempts)})`,
        );
      },
      onRetry: async () => await delay(250),
    });
    await waitForCondition(
      driver,
      `return document.querySelector(".paragraph-leaf")
         ?.getAttribute("data-leaf-state") === "preparing" &&
       document.querySelector(".paragraph-leaf")
         ?.getAttribute("aria-current") !== "true";`,
    );
    await driver.execute(
      `document.querySelector('select[name="theme"]')
         ?.focus({ preventScroll: true });
       return true;`,
    );
    await waitForAdaptivePlaying(driver, 3 * STARTUP_TIMEOUT_MS);
    await waitForCondition(
      driver,
      `return globalThis
         .__voxleafAdaptiveSynchronizationInstrumentation
         ?.transitionCount >= 1;`,
      STARTUP_TIMEOUT_MS,
    );
    const quickObservation = await driver.execute(
      `const owner = document.querySelector(".product-narration");
       return owner === null ? null : {
         acceptedSampleFrames: Number(
           owner.getAttribute("data-narration-accepted-sample-frames"),
         ),
         acceptedUnits: Number(
           owner.getAttribute("data-narration-accepted-units"),
         ),
         commandToAudibleMs: Number(
           owner.getAttribute("data-narration-command-to-audible-ms"),
         ),
         playableLeadAtStartMs: Number(
           owner.getAttribute("data-narration-initial-playback-lead-ms"),
         ),
         retainedUnits: Number(
           owner.getAttribute("data-narration-retained-units"),
         ),
       };`,
    );
    const synchronizationObservation =
      await adaptiveSynchronizationObservation(driver);
    const firstHighlightProof =
      await assertAdaptiveActiveHighlightPerceivable(driver);
    const firstAudibleLeaf = await adaptiveReaderExperienceObservation(driver);
    assert(
      quickObservation?.acceptedUnits > 0 &&
        quickObservation.acceptedSampleFrames > 0 &&
        quickObservation.commandToAudibleMs > 0 &&
        quickObservation.commandToAudibleMs <=
          now() - quickCommandAtMs + 1_000 &&
        quickObservation.playableLeadAtStartMs > 0 &&
        quickObservation.retainedUnits > 0 &&
        synchronizationObservation?.transitionCount >= 1 &&
        synchronizationObservation.highlightPresent === true &&
        synchronizationObservation.rangeValid === true &&
        synchronizationObservation.focusPreserved === true &&
        synchronizationObservation.followLatenciesMs.length >= 1 &&
        firstAudibleLeaf?.leafCount === 1 &&
        firstAudibleLeaf.leafState === "audible" &&
        firstAudibleLeaf.leafAriaCurrent === true &&
        firstAudibleLeaf.detailExpanded === false &&
        firstAudibleLeaf.progressBarCount === 0,
      "Native synchronized narration proof failed.",
    );
    return { quickObservation, firstHighlightProof };
  }

  async function replaceActiveLeaf(driver, setStage) {
    setStage("adaptive exact-host active leaf replacement");
    const leafReplacementMarker =
      await adaptiveSynchronizationObservation(driver);
    assert(
      typeof leafReplacementMarker?.currentKey === "string" &&
        Number.isSafeInteger(leafReplacementMarker.clearCount) &&
        Number.isSafeInteger(leafReplacementMarker.transitionCount),
      "Native synchronized narration proof failed.",
    );
    const leafReplacementStartedAtMs = now();
    await runWebDriverElementInteractionWithRetry({
      action: async () => {
        const activeLeaf = await prepareParagraphLeafForInteraction(driver);
        await driver.sendKeys(activeLeaf, WEBDRIVER_SPACE);
      },
      accepted: async () => await paragraphLeafActivationDelivered(driver),
      onAttempt: async (attempt, maximumAttempts) => {
        setStage(
          `adaptive exact-host active leaf replacement (attempt ${String(attempt)} of ${String(maximumAttempts)})`,
        );
      },
      onRetry: async () => await delay(250),
    });
    await waitForCondition(
      driver,
      `return document.querySelector(".paragraph-leaf")
         ?.getAttribute("data-leaf-state") === "preparing";`,
    );
    await waitForCondition(
      driver,
      `const state =
         globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
       return state?.clearCount >
         ${String(leafReplacementMarker.clearCount)};`,
      STARTUP_TIMEOUT_MS,
    );
    try {
      await waitForCondition(
        driver,
        `const owner = document.querySelector(".product-narration");
         const state =
           globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
         return owner?.getAttribute("data-narration-phase") === "playing" &&
           state?.transitionCount >
             ${String(leafReplacementMarker.transitionCount)} &&
           document.querySelector(".paragraph-leaf")
             ?.getAttribute("data-leaf-state") === "audible" &&
           document.querySelector(".paragraph-leaf")
             ?.getAttribute("aria-current") === "true";`,
        EXERCISE_PLAYBACK_SPEEDS ? STARTUP_TIMEOUT_MS : 4 * STARTUP_TIMEOUT_MS,
      );
    } catch (error) {
      const observation = await driver.execute(
        `const owner = document.querySelector(".product-narration");
         const leaf = document.querySelector(".paragraph-leaf");
         const state =
           globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
         return {
           acceptedUnits: Number(
             owner?.getAttribute("data-narration-accepted-units"),
           ),
           failure: owner?.getAttribute("data-narration-failure"),
           leafAriaCurrent: leaf?.getAttribute("aria-current") ?? null,
           leafState: leaf?.getAttribute("data-leaf-state") ?? null,
           navigationSettling:
             owner?.getAttribute("data-narration-navigation-settling"),
           phase: owner?.getAttribute("data-narration-phase"),
           playIntent: owner?.getAttribute("data-narration-play-intent"),
           preparationFailure:
             owner?.getAttribute("data-narration-preparation-failure"),
           recoveryCode:
             owner?.getAttribute("data-narration-recovery-code"),
           recoveryPhase:
             owner?.getAttribute("data-narration-recovery-phase"),
           serviceState:
             owner?.getAttribute("data-narration-service-state"),
           synchronizationClearCount: state?.clearCount ?? null,
           synchronizationTransitionCount: state?.transitionCount ?? null,
         };`,
      );
      console.error(
        `ADAPTIVE_TTS_LEAF_REPLACEMENT ${JSON.stringify(observation)}`,
      );
      throw error;
    }
    const leafReplacementMs = now() - leafReplacementStartedAtMs;
    const afterLeafReplacement =
      await adaptiveSynchronizationObservation(driver);
    assert(
      afterLeafReplacement?.stalePlaybackObserved === false &&
        afterLeafReplacement.rangeValid === true,
      "Native synchronized narration proof failed.",
    );
    return leafReplacementMs;
  }

  async function exerciseKeyboardPauseResume(driver, setStage) {
    setStage("adaptive exact-host keyboard pause and resume");
    const pauseButton = await driver.findElement(
      '[data-narration-action="pause"]',
    );
    await driver.sendKeys(pauseButton, WEBDRIVER_SPACE);
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".product-narration");
       return owner?.getAttribute("data-narration-phase") === "paused" &&
         owner.getAttribute("data-narration-play-intent") === "paused";`,
    );
    const pausedAtStart = await adaptiveSynchronizationObservation(driver);
    await delay(750);
    const pausedObservation = await adaptiveSynchronizationObservation(driver);
    assert(
      pausedObservation?.highlightPresent === true &&
        pausedObservation.currentKey === pausedAtStart?.currentKey &&
        pausedObservation.transitionCount === pausedAtStart?.transitionCount,
      "Native synchronized narration proof failed.",
    );
    const resumeButton = await driver.findElement(
      '[data-narration-action="resume"]',
    );
    await driver.sendKeys(resumeButton, WEBDRIVER_SPACE);
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".product-narration");
       return owner?.getAttribute("data-narration-phase") === "playing" &&
         owner.getAttribute("data-narration-play-intent") === "playing";`,
    );
    const resumedObservation = await adaptiveSynchronizationObservation(driver);
    const pauseResumeObservation = Object.freeze({
      highlightRetained:
        resumedObservation?.highlightPresent === true &&
        resumedObservation.rangeValid === true &&
        resumedObservation.stalePlaybackObserved === false,
      keyboardOperable: true,
      resumedAtSameBoundary:
        resumedObservation?.currentKey === pausedObservation.currentKey,
    });
    assert(
      pauseResumeObservation.highlightRetained,
      "Native synchronized narration proof failed.",
    );
    return pauseResumeObservation;
  }

  async function exerciseNextSegmentSeek(driver, setStage) {
    setStage("adaptive exact-host expanded active narration");
    const activeDetailToggle = await driver.findElement(
      '[data-narration-action="details-toggle"]',
    );
    await driver.sendKeys(activeDetailToggle, WEBDRIVER_SPACE);
    await waitForCondition(
      driver,
      `return document.querySelector(
         '[data-narration-action="details-toggle"]',
       )?.getAttribute("aria-expanded") === "true" &&
         document.querySelector(".product-narration-detail")
           ?.getClientRects().length > 0;`,
    );
    const expandedActiveExperience =
      await adaptiveReaderExperienceObservation(driver);
    assert(
      expandedActiveExperience?.compactVisible === true &&
        expandedActiveExperience.detailExpanded === true &&
        expandedActiveExperience.detailVisible === true &&
        expandedActiveExperience.leafState === "audible" &&
        expandedActiveExperience.leafAriaCurrent === true &&
        expandedActiveExperience.progressBarCount === 0,
      "Native synchronized narration proof failed.",
    );

    setStage("adaptive exact-host next-segment seek");
    let seekMarker;
    const diagnoseSeekWait = async (phase, timeoutMs, action) => {
      const startedAtMs = now();
      try {
        return await action();
      } catch (error) {
        let observation;
        try {
          observation = await driver.execute(
            `const state = globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
             const seek = state?.seekDiagnostic;
             const owner = document.querySelector(".product-narration");
             const phase = owner?.getAttribute("data-narration-phase");
             const next = document.querySelector('[data-narration-action="next-passage"]');
             return {
               initial: seek?.initial ?? null, current: seek?.current ?? null,
               sawTrue: seek?.sawTrue ?? null,
               mutationCount: seek?.mutationCount ?? null,
               firstTrueElapsedMs: seek?.firstTrueElapsedMs ?? null,
               clearCountDelta: ${seekMarker === undefined ? "null" : `state?.clearCount - ${String(seekMarker.clearCount)}`},
               transitionCountDelta: ${seekMarker === undefined ? "null" : `state?.transitionCount - ${String(seekMarker.transitionCount)}`},
               oldKeyEqual: ${seekMarker === undefined ? "null" : `typeof state?.currentKey === "string" ? state.currentKey === ${JSON.stringify(seekMarker.currentKey)} : null`},
               phase: ["idle", "preparing", "buffering", "playing", "paused", "stopped", "complete", "failed"].includes(phase) ? phase : null,
               nextDisabled: next instanceof HTMLButtonElement ? next.disabled : null,
             };`,
          );
        } catch {
          observation = null;
        }
        console.error(
          `ADAPTIVE_TTS_SEEK_DIAGNOSTIC ${JSON.stringify({
            phase,
            timeoutMs,
            elapsedMs: now() - startedAtMs,
            code:
              error instanceof WebDriverClientError &&
              error.code === "webdriver-condition-timeout"
                ? "webdriver-condition-timeout"
                : "seek-observation-unexpected",
            observation,
          })}`,
        );
        throw error;
      }
    };
    const seekWaitForCondition = (driver, script, timeoutMs, phase) =>
      diagnoseSeekWait(phase, timeoutMs, () =>
        waitForCondition(driver, script, timeoutMs),
      );
    await seekWaitForCondition(
      driver,
      `const next = document.querySelector(
         '[data-narration-action="next-passage"]',
       );
       return next instanceof HTMLButtonElement && !next.disabled;`,
      3 * STARTUP_TIMEOUT_MS,
      "next-button-enabled",
    );
    seekMarker = await currentAdaptiveHighlightMarker(driver);
    const seekStartedAtMs = now();
    const nextPassageButton = await driver.findElement(
      '[data-narration-action="next-passage"]',
    );
    await driver.sendKeys(nextPassageButton, WEBDRIVER_SPACE);
    await seekWaitForCondition(
      driver,
      `const state =
         globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
       return state?.clearCount > ${String(seekMarker.clearCount)};`,
      STARTUP_TIMEOUT_MS,
      "highlight-cleared",
    );
    await seekWaitForCondition(
      driver,
      hasFreshSeekTransitionScript,
      STARTUP_TIMEOUT_MS,
      "navigation-settling",
    );
    await diagnoseSeekWait("old-highlight-absent", STARTUP_TIMEOUT_MS, () =>
      forbidAdaptiveHighlightKey(driver, seekMarker.currentKey),
    );
    try {
      await seekWaitForCondition(
        driver,
        `const owner = document.querySelector(".product-narration");
         const state =
           globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
         return owner?.getAttribute("data-narration-phase") === "playing" &&
           state?.transitionCount > ${String(seekMarker.transitionCount)} &&
           typeof state.currentKey === "string" &&
           state.currentKey !== ${JSON.stringify(seekMarker.currentKey)};`,
        EXERCISE_PLAYBACK_SPEEDS ? STARTUP_TIMEOUT_MS : 4 * STARTUP_TIMEOUT_MS,
        "resumed-playback",
      );
    } catch (error) {
      console.error(
        `ADAPTIVE_TTS_SEEK_WAIT ${JSON.stringify({
          marker: seekMarker,
          observation: await adaptiveSynchronizationObservation(driver),
          readerExperience: await adaptiveReaderExperienceObservation(driver),
        })}`,
      );
      throw error;
    }
    const seekRestartMs = now() - seekStartedAtMs;
    const afterSeek = await adaptiveSynchronizationObservation(driver);
    const nextHighlightProof =
      await assertAdaptiveActiveHighlightPerceivable(driver);
    const nextAudibleLeaf = await adaptiveReaderExperienceObservation(driver);
    assert(
      afterSeek?.currentDocumentId === seekMarker.currentDocumentId &&
        afterSeek.passageContinuous === true &&
        afterSeek.stalePlaybackObserved === false &&
        afterSeek.rangeValid === true &&
        nextAudibleLeaf?.leafState === "audible" &&
        nextAudibleLeaf.leafAriaCurrent === true &&
        nextAudibleLeaf.detailExpanded === true,
      "Native synchronized narration proof failed.",
    );
    return { seekRestartMs, nextHighlightProof };
  }

  async function exercisePassiveNavigation(driver, setStage) {
    setStage("adaptive exact-host passive reader navigation");
    const passiveMarker = await adaptiveSynchronizationObservation(driver);
    assert(
      passiveMarker?.highlightPresent === true &&
        Number.isSafeInteger(passiveMarker.clearCount),
      "Native synchronized narration proof failed.",
    );
    const passiveStartedAtMs = now();
    const passiveScrollPrepared = await driver.execute(
      `const readerViewport = document.querySelector(
         '[data-reader-scroll-owner="true"]',
       );
       const article = document.querySelector("article.semantic-document");
       const highlight = CSS.highlights.get("voxleaf-narration-active");
       const range = highlight === undefined
         ? undefined
         : Array.from(highlight).at(0);
       const paragraphs = Array.from(article?.querySelectorAll("p") ?? []);
       const rangeElement =
         range?.startContainer instanceof Element
           ? range.startContainer
           : range?.startContainer.parentElement;
       const activeParagraph = rangeElement?.closest("p");
       const activeIndex = paragraphs.indexOf(activeParagraph);
       const targetIndex = Math.min(
         paragraphs.length - 1,
         Math.max(0, activeIndex) + 12,
       );
       const target = paragraphs[targetIndex];
       const owner = document.querySelector(".product-narration");
       if (
          !(readerViewport instanceof HTMLElement) ||
          !(article instanceof HTMLElement) ||
          !(target instanceof HTMLElement) ||
          !(owner instanceof HTMLElement) ||
          activeIndex < 0 ||
          targetIndex === activeIndex
       ) {
         return false;
       }
       const isolation = {
         sawSettling: false,
         startedAt: performance.now(),
       };
       const observeSettling = () => {
         isolation.sawSettling ||= owner?.getAttribute(
           "data-narration-navigation-settling",
         ) === "true";
       };
       observeSettling();
       isolation.observer = new MutationObserver(observeSettling);
       isolation.observer.observe(owner, {
         attributeFilter: ["data-narration-navigation-settling"],
       });
       globalThis.__voxleafAdaptivePassiveIsolation = isolation;
       globalThis.__voxleafAdaptivePassiveNavigationStartY =
         readerViewport.scrollTop;
       article.dispatchEvent(
         new WheelEvent("wheel", {
           bubbles: true,
           cancelable: true,
           deltaY: readerViewport.clientHeight,
         }),
       );
       readerViewport.scrollTop +=
         target.getBoundingClientRect().top -
         readerViewport.getBoundingClientRect().top;
       return true;`,
    );
    assert(
      passiveScrollPrepared === true,
      "Native synchronized narration proof failed.",
    );
    setStage("adaptive exact-host passive reader navigation scroll");
    await waitForCondition(
      driver,
      `const readerViewport = document.querySelector(
         '[data-reader-scroll-owner="true"]',
       );
       return readerViewport instanceof HTMLElement &&
         readerViewport.scrollTop >
            globalThis.__voxleafAdaptivePassiveNavigationStartY;`,
      2 * STARTUP_TIMEOUT_MS,
    );
    setStage("adaptive exact-host passive reader navigation isolation");
    await waitForCondition(
      driver,
      `const isolation = globalThis.__voxleafAdaptivePassiveIsolation;
       return performance.now() - isolation.startedAt >= 750;`,
      2 * STARTUP_TIMEOUT_MS,
    );
    const passiveIsolationMs = now() - passiveStartedAtMs;
    const afterPassiveNavigation =
      await adaptiveSynchronizationObservation(driver);
    const passiveIsolation = await driver.execute(
      `const isolation = globalThis.__voxleafAdaptivePassiveIsolation;
       isolation?.observer?.disconnect();
       const observation = {
         sawSettling: isolation?.sawSettling === true,
       };
       delete globalThis.__voxleafAdaptivePassiveIsolation;
       delete globalThis.__voxleafAdaptivePassiveNavigationStartY;
       return observation;`,
    );
    assert(
      afterPassiveNavigation?.stalePlaybackObserved === false &&
        afterPassiveNavigation.rangeValid === true &&
        afterPassiveNavigation.clearCount === passiveMarker.clearCount &&
        passiveIsolation.sawSettling === false,
      "Native synchronized narration proof failed.",
    );

    return passiveIsolationMs;
  }

  async function exerciseChapterTransition(driver, setStage) {
    setStage("adaptive exact-host chapter transition");
    const chapterMarker = await currentAdaptiveHighlightMarker(driver);
    const beforeChapter = await adaptivePlaybackRateObservation(driver);
    assert(
      Number.isSafeInteger(beforeChapter?.playbackIndex) &&
        beforeChapter.playbackIndex > 0,
      "Native synchronized narration proof failed.",
    );
    const chapterStartedAtMs = now();
    const chapterActivated = await driver.execute(
      `const next = document.querySelector(
         '[data-reader-action="next-chapter"]',
       );
       if (!(next instanceof HTMLButtonElement) || next.disabled) {
         return false;
       }
       next.click();
       return true;`,
    );
    assert(
      chapterActivated === true,
      "Native synchronized narration proof failed.",
    );
    await waitForCondition(
      driver,
      `const state =
         globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
       return state?.clearCount > ${String(chapterMarker.clearCount)};`,
      STARTUP_TIMEOUT_MS,
    );
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".product-narration");
       return owner?.getAttribute("data-narration-navigation-settling") ===
           "true" ||
         owner?.getAttribute("data-narration-phase") !== "playing";`,
      STARTUP_TIMEOUT_MS,
    );
    await forbidAdaptiveHighlightKey(driver, chapterMarker.currentKey);
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".product-narration");
       const state =
         globalThis.__voxleafAdaptiveSynchronizationInstrumentation;
       return owner?.getAttribute("data-narration-phase") === "playing" &&
         owner.getAttribute("data-narration-navigation-settling") === "false" &&
         state?.transitionCount > ${String(chapterMarker.transitionCount)} &&
         Number.isSafeInteger(state.currentDocumentId) &&
         state.currentDocumentId !== ${String(
           chapterMarker.currentDocumentId,
         )};`,
      4 * STARTUP_TIMEOUT_MS,
    );
    const chapterRestartMs = now() - chapterStartedAtMs;
    const afterChapter = await adaptiveSynchronizationObservation(driver);
    assert(
      afterChapter?.stalePlaybackObserved === false &&
        afterChapter.rangeValid === true,
      "Native synchronized narration proof failed.",
    );

    return {
      chapterRestartMs,
      priorPlaybackIndex: beforeChapter.playbackIndex,
    };
  }

  async function exerciseActiveCancellation(driver, setStage) {
    setStage("adaptive exact-host active cancellation generation");
    const cancellationPassageButton = await driver.findElement(
      '[data-narration-action="next-passage"]',
    );
    await driver.sendKeys(cancellationPassageButton, WEBDRIVER_SPACE);
    await waitForCondition(
      driver,
      `return document.querySelector(".product-narration")
         ?.getAttribute("data-narration-service-state") === "generating";`,
      STARTUP_TIMEOUT_MS,
    );
    setStage("adaptive exact-host active cancellation stop");
    const expectedStop = await driver.execute(
      `const owner = document.querySelector(".product-narration");
         return owner === null ? null : {
           stopIndex: Number(owner.getAttribute("data-narration-stop-index")) + 1,
           synthesisIndex: Number(owner.getAttribute("data-narration-active-synthesis-index")),
         };`,
    );
    const cancellationAtMs = now();
    const stopButton = await driver.findElement(
      '[data-narration-action="stop"]',
    );
    await driver.sendKeys(stopButton, WEBDRIVER_SPACE);
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".product-narration");
       return owner?.getAttribute("data-narration-phase") === "idle" &&
         owner.getAttribute("data-narration-retained-units") === "0" &&
         owner.getAttribute("data-narration-discarded-units") === "0";`,
      STARTUP_TIMEOUT_MS,
    );
    const stopCleanupMs = now() - cancellationAtMs;
    const receipt = await driver.execute(
      `const owner = document.querySelector(".product-narration");
         return owner === null ? null : {
           stopIndex: Number(owner.getAttribute("data-narration-cancelled-stop-index")),
           synthesisIndex: Number(owner.getAttribute("data-narration-cancelled-synthesis-index")),
           elapsedMs: owner.hasAttribute("data-narration-terminal-cancellation-ms")
             ? Number(owner.getAttribute("data-narration-terminal-cancellation-ms")) : null,
         };`,
    );
    const cancellationMs =
      expectedStop?.stopIndex === receipt?.stopIndex
        ? matchingNarrationElapsedMs(
            expectedStop?.synthesisIndex,
            receipt?.synthesisIndex,
            receipt?.elapsedMs,
          )
        : null;
    setStage("adaptive exact-host active cancellation highlight cleanup");
    await waitForCondition(
      driver,
      `return CSS.highlights?.has(
         "voxleaf-narration-active",
       ) !== true;`,
    );
    setStage("adaptive exact-host active cancellation reader state");
    const checkpointObservation =
      await adaptiveReaderExperienceObservation(driver);
    console.error(
      `ADAPTIVE_TTS_CANCELLATION_OBSERVATION ${JSON.stringify({
        cancellationMs,
        stopCleanupMs,
        ...checkpointObservation,
      })}`,
    );
    assert(
      checkpointObservation?.leafCount === 1 &&
        // A fast engine may make the requested passage audible before stop,
        // while a slower engine can still be holding it as a non-audible
        // preview. Both states prove that preparing/audible authority was
        // cleared; requiring only checkpoint made cancellation timing-dependent.
        ["checkpoint", "preview"].includes(checkpointObservation.leafState) &&
        checkpointObservation.leafAriaCurrent === false &&
        checkpointObservation.compactVisible === true &&
        checkpointObservation.detailExpanded === true &&
        checkpointObservation.progressBarCount === 0,
      "Native synchronized narration proof failed.",
    );
    return { stopCleanupMs, cancellationMs, checkpointObservation };
  }

  async function exercisePreparedPlayback(driver, setStage, rootProcessId) {
    setStage("adaptive exact-host prepared mode selection");
    await openReaderSettings(driver);
    await driver.execute(
      `document.querySelector(
         '.reader-settings-dialog input[name="adaptive-preparation-mode"][value="prepared"]',
       )?.click();
       return true;`,
    );
    await waitForCondition(
      driver,
      `const prepared = document.querySelector(
         '.reader-settings-dialog input[name="adaptive-preparation-mode"][value="prepared"]',
       );
       const target = document.querySelector(
         ".reader-settings-dialog .adaptive-preparation-target select",
       );
       return prepared instanceof HTMLInputElement &&
         prepared.checked === true &&
         target instanceof HTMLSelectElement &&
         target.disabled === false &&
         target.value === "60000";`,
    );
    await closeReaderSettings(driver);

    setStage("adaptive exact-host one-minute prepared checkpoint leaf start");
    // The earlier active-leaf replacement proves keyboard activation. Use the
    // native WebDriver click here after applying the same visible/focused leaf
    // guard so prepared-mode startup cannot race the post-Settings layout.
    await runWebDriverElementInteractionWithRetry({
      action: async () => {
        const preparedButton = await prepareParagraphLeafForInteraction(driver);
        await driver.click(preparedButton);
      },
      accepted: async () => await paragraphLeafActivationDelivered(driver),
      onAttempt: async (attempt, maximumAttempts) => {
        setStage(
          `adaptive exact-host one-minute prepared checkpoint leaf start (attempt ${String(attempt)} of ${String(maximumAttempts)})`,
        );
      },
      onRetry: async () => await delay(250),
    });
    await waitForCondition(
      driver,
      `return document.querySelector(".paragraph-leaf")
         ?.getAttribute("data-leaf-state") === "preparing";`,
    );
    await waitForCondition(
      driver,
      `return document.querySelector(".product-narration")
         ?.getAttribute("data-narration-phase") === "playing";`,
      5 * STARTUP_TIMEOUT_MS,
    );
    const preparedObservation = await driver.execute(
      `const owner = document.querySelector(".product-narration");
       return owner === null ? null : {
         commandToAudibleMs: Number(
           owner.getAttribute("data-narration-command-to-audible-ms"),
         ),
         playableMs: Number(
           owner.getAttribute("data-narration-playable-ms"),
         ),
         retainedUnits: Number(
           owner.getAttribute("data-narration-retained-units"),
         ),
         targetMs: Number(
           owner.getAttribute("data-narration-target-ms"),
         ),
       };`,
    );
    assert(
      preparedObservation?.targetMs === 60_000 &&
        preparedObservation.playableMs >= 60_000 &&
        preparedObservation.retainedUnits > 0,
      "Native synchronized narration proof failed.",
    );
    // Scheduler admission proves the prepared lead above. Rendering may begin
    // later: measure its confirmation without charging device-start waiting
    // or requiring 60 seconds to remain after playback has consumed frames.
    setStage("adaptive exact-host prepared confirmed rendering");
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".product-narration");
       return owner?.getAttribute("data-narration-phase") === "playing" &&
         Number(owner.getAttribute("data-narration-command-to-audible-ms")) > 0;`,
      STARTUP_TIMEOUT_MS,
    );
    preparedObservation.commandToAudibleMs = await driver.execute(
      `return Number(document.querySelector(".product-narration")
         ?.getAttribute("data-narration-command-to-audible-ms"));`,
    );
    const leafStartObservation =
      await adaptiveReaderExperienceObservation(driver);
    assert(
      leafStartObservation?.leafCount === 1 &&
        leafStartObservation.leafState === "audible" &&
        leafStartObservation.leafAriaCurrent === true &&
        leafStartObservation.compactVisible === true &&
        leafStartObservation.detailExpanded === true &&
        leafStartObservation.progressBarCount === 0,
      "Native synchronized narration proof failed.",
    );
    const preparedWorkingSetBytes = await processWorkingSetBytes(rootProcessId);
    const preparedGpu = await nvidiaSnapshot();

    setStage("adaptive exact-host prepared playback final stop");
    const finalStopStartedAtMs = now();
    const finalStopButton = await driver.findElement(
      '[data-narration-action="stop"]',
    );
    await driver.click(finalStopButton);
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".product-narration");
       return owner?.getAttribute("data-narration-phase") === "idle" &&
         owner.getAttribute("data-narration-failure") === "none" &&
         owner.getAttribute("data-narration-retained-units") === "0" &&
         owner.getAttribute("data-narration-discarded-units") === "0";`,
      STARTUP_TIMEOUT_MS,
    );
    const finalStopMs = now() - finalStopStartedAtMs;
    const finalStopReaderExperience =
      await adaptiveReaderExperienceObservation(driver);
    assert(
      finalStopReaderExperience?.leafCount === 1 &&
        ["checkpoint", "preview"].includes(
          finalStopReaderExperience.leafState,
        ) &&
        finalStopReaderExperience.leafAriaCurrent === false &&
        finalStopReaderExperience.progressBarCount === 0,
      "Native synchronized narration proof failed.",
    );
    return {
      preparedObservation,
      leafStartObservation,
      preparedWorkingSetBytes,
      preparedGpu,
      finalStopMs,
    };
  }

  async function exerciseTerminalScene(driver, setStage, terminalFixturePath) {
    setStage("VF-0048 VF-0053 native terminal scene and saved speed");
    await selectAdaptivePlaybackRate(driver, 100);
    await driver.setWindowRect(960, 1000);
    await injectNativeFile(driver, terminalFixturePath);
    await waitForCondition(
      driver,
      `return document.querySelector('.product-narration')?.getAttribute('data-narration-availability') === 'available' &&
            document.querySelector('[data-narration-action="play"]')?.disabled === false;`,
    );
    setStage("VF-0053 native final-scene completion");
    await driver.click(
      await driver.findElement('[data-narration-action="play"]'),
    );
    await waitForCondition(
      driver,
      `return document.querySelector('.product-narration')?.getAttribute('data-narration-phase') === 'complete';`,
      2 * STARTUP_TIMEOUT_MS,
    );
    const terminalSceneProof = await driver.execute(`
          const owner = document.querySelector('.product-narration');
          return { active: owner.getAttribute('data-narration-active-rate-percent'),
            pending: owner.getAttribute('data-narration-pending-rate-percent'),
            acceptedUnits: Number(owner.getAttribute('data-narration-accepted-units')),
            intentionalWaitMs: Number(owner.getAttribute('data-narration-intentional-wait-ms')),
            playedMs: Number(owner.getAttribute('data-narration-playback-ms')) };
        `);
    console.error(
      `ADAPTIVE_TTS_TERMINAL_SCENE ${JSON.stringify(terminalSceneProof)}`,
    );
    assert(
      terminalSceneProof.active === "none" &&
        terminalSceneProof.pending === "none" &&
        terminalSceneProof.acceptedUnits === 2 &&
        terminalSceneProof.playedMs > 0 &&
        terminalSceneProof.playedMs < 15000 &&
        terminalSceneProof.intentionalWaitMs >= 1200 &&
        terminalSceneProof.intentionalWaitMs < 2000,
      "Native terminal scene or rate retirement failed.",
    );
    setStage("VF-0048 native completed speed selection");
    await selectAdaptivePlaybackRate(driver, 75);
    assert(
      await driver.execute(
        `return document.querySelector('.product-narration')?.getAttribute('data-narration-pending-rate-percent') === 'none';`,
      ),
      "Native completed rate selection retained a pending boundary.",
    );
    await driver.click(
      await driver.findElement('[data-narration-action="stop"]'),
    );
    setStage("VF-0048 native replay of saved paragraph at saved speed");
    await waitForCondition(
      driver,
      `return document.querySelector('.product-narration')?.getAttribute('data-narration-phase') === 'idle';`,
      STARTUP_TIMEOUT_MS,
    );
    await driver.click(await prepareParagraphLeafForInteraction(driver));
    await waitForCondition(
      driver,
      `const owner = document.querySelector('.product-narration'); return owner?.getAttribute('data-narration-phase') === 'playing' && owner.getAttribute('data-narration-active-rate-percent') === '75';`,
      2 * STARTUP_TIMEOUT_MS,
    );
    await driver.click(
      await driver.findElement('[data-narration-action="stop"]'),
    );
    await waitForCondition(
      driver,
      `return document.querySelector('.product-narration')?.getAttribute('data-narration-phase') === 'idle';`,
      STARTUP_TIMEOUT_MS,
    );
    return terminalSceneProof;
  }

  async function verifyPlaybackCleanup(
    driver,
    setStage,
    rootProcessId,
    baselineWorkingSetBytes,
    baselineGpu,
  ) {
    const finalDetailToggle = await driver.findElement(
      '[data-narration-action="details-toggle"]',
    );
    if (
      await driver.execute(
        `return document.querySelector('[data-narration-action="details-toggle"]')?.getAttribute('aria-expanded') === 'true';`,
      )
    ) {
      await driver.sendKeys(finalDetailToggle, WEBDRIVER_SPACE);
    }
    await waitForCondition(
      driver,
      `return document.querySelector(
         '[data-narration-action="details-toggle"]',
       )?.getAttribute("aria-expanded") === "false" &&
         document.querySelector(".product-narration-detail") === null;`,
    );
    await waitForCondition(
      driver,
      `return CSS.highlights?.has(
         "voxleaf-narration-active",
       ) !== true;`,
    );

    setStage("adaptive exact-host cleanup observation");
    const cleanupObservation = await adaptiveSynchronizationObservation(driver);
    const cleanupReaderExperience =
      await adaptiveReaderExperienceObservation(driver);
    assertNativeSmokeInvariants([
      [
        "cleanup-highlight-cleared",
        cleanupObservation?.highlightPresent === false,
      ],
      [
        "cleanup-no-stale-playback",
        cleanupObservation?.stalePlaybackObserved === false,
      ],
      [
        "cleanup-reader-scroll-owner",
        cleanupReaderExperience?.readerScrollOwnerCount === 1,
      ],
      [
        "cleanup-compact-visible",
        cleanupReaderExperience?.compactVisible === true,
      ],
      [
        "cleanup-detail-collapsed",
        cleanupReaderExperience?.detailExpanded === false &&
          cleanupReaderExperience?.detailVisible === false,
      ],
      [
        "cleanup-progressbar-absent",
        cleanupReaderExperience?.progressBarCount === 0,
      ],
      [
        "cleanup-leaf-bounded",
        cleanupReaderExperience?.leafCount === 1 &&
          ["checkpoint", "preview"].includes(
            cleanupReaderExperience?.leafState,
          ),
      ],
      [
        "cleanup-leaf-inactive",
        cleanupReaderExperience?.leafAriaCurrent === false,
      ],
    ]);
    setStage("adaptive exact-host bounded resource cleanup");
    const audioContextLifecycle = await driver.execute(
      `const owner = globalThis.__voxleafNarrationLifecycle; return { createdContexts: owner.createdContexts, closedContexts: owner.closedContexts };`,
    );
    assert(
      audioContextLifecycle.createdContexts > 0 &&
        audioContextLifecycle.createdContexts ===
          audioContextLifecycle.closedContexts,
      "Native audio context lifecycle cleanup failed.",
    );
    const cleanupResources = await waitForAdaptiveResourceCleanup(
      rootProcessId,
      baselineWorkingSetBytes,
      baselineGpu,
    );
    const cleanupWorkingSetBytes = cleanupResources.workingSetBytes;
    const cleanupGpu = cleanupResources.gpu;
    const cleanupResourceReleaseMs = cleanupResources.releaseMs;
    return {
      cleanupObservation,
      cleanupReaderExperience,
      audioContextLifecycle,
      cleanupWorkingSetBytes,
      cleanupGpu,
      cleanupResourceReleaseMs,
    };
  }

  async function verifyPrivacyAndNetwork(driver, setStage, temporaryDirectory) {
    setStage("adaptive exact-host privacy and network assertions");
    const bodyIsContentSafe = await driver.execute(
      `return !document.body.textContent?.includes(
         "VOXLEAF_TTS_DEV_MODEL_ROOT",
       ) && !document.body.textContent?.includes("\\\\Users\\\\");`,
    );
    assert(
      bodyIsContentSafe === true,
      "Native application exposed the synthetic fixture filename.",
    );
    const generatedAudioFiles =
      await generatedAudioFileCount(temporaryDirectory);
    assert(
      generatedAudioFiles === 0,
      "Native generated audio persistence was detected.",
    );
    const externalLoadedResourceCount = await driver.execute(
      externalResourceCountScript,
    );
    assert(
      externalLoadedResourceCount === 0,
      "Native application attempted an external request.",
    );
    const browserLogs = await driver.getLogs("browser");
    const performanceLogs = inspectPerformanceLogs(
      await driver.getLogs("performance"),
    );
    assert(
      browserLogs.every((entry) => entry?.level !== "SEVERE") &&
        performanceLogs.runtimeErrorCount === 0,
      "Native application emitted a page or console error.",
    );
    assert(
      performanceLogs.externalRequestCount === 0,
      "Native application attempted an external request.",
    );
    return generatedAudioFiles;
  }

  async function selectAdaptiveTtsProfile(
    driver,
    profileId,
    exerciseSwitch = false,
  ) {
    const serializedProfileId = JSON.stringify(profileId);
    if (profileId === CHATTERBOX_BILINGUAL_PROFILE_ID) {
      await waitForCondition(
        driver,
        `const state = document.querySelector(".optional-chatterbox-controls")
         ?.getAttribute("data-optional-profile-state");
       return state === "installed" || state === "failed";`,
        OPTIONAL_PROFILE_VERIFICATION_TIMEOUT_MS,
      );
      const optionalState = await driver.execute(
        `return document.querySelector(".optional-chatterbox-controls")
         ?.getAttribute("data-optional-profile-state") ?? "missing";`,
      );
      console.log(
        `ADAPTIVE_TTS_OPTIONAL_PROFILE ${JSON.stringify({
          profileId,
          state: optionalState,
          failure: await driver.execute(
            `return globalThis.__TAURI_INTERNALS__.invoke("optional_chatterbox_snapshot").then((snapshot) => snapshot.failure ?? null);`,
          ),
        })}`,
      );
      assert(
        optionalState === "installed",
        "Native synchronized narration proof failed.",
      );
    }
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".hardware-compatibility");
     return owner?.getAttribute("data-compatibility-status") !== "checking";`,
    );
    const hostCapacity = await driver.execute(
      `return globalThis.__TAURI_INTERNALS__.invoke(
       "detect_host_profile_compatibility",
     ).then((report) => ({
       availableDedicatedMemoryMiB:
         report?.providers?.cuda?.availableDedicatedMemoryMiB?.value ?? null,
       dedicatedMemoryMiB:
         report?.providers?.cuda?.dedicatedMemoryMiB?.value ?? null,
       probeStatus: report?.probeStatus ?? null,
     }));`,
    );
    const observation = await driver.execute(
      `const profileId = ${serializedProfileId};
     const inputs = Array.from(
       document.querySelectorAll('input[name="hardware-profile"]'),
     );
     const input = inputs.find((candidate) => candidate.value === profileId);
     const profileEntry = Array.from(
       document.querySelectorAll(
         '[aria-label="Measured narration profiles"] li',
       ),
     ).find((candidate) => candidate.dataset.profileId === profileId);
     const owner = document.querySelector(".hardware-compatibility");
     return {
       activeProfileId:
         owner?.getAttribute("data-compatibility-profile") ?? null,
       requestedProfileSelectable: input instanceof HTMLInputElement,
       requestedProfileReason: profileEntry?.dataset.profileReason ?? null,
       requestedProfileState: profileEntry?.dataset.profileState ?? null,
       profileSummaries: Array.from(
         document.querySelectorAll(
           '[aria-label="Measured narration profiles"] li',
         ),
         (item) => item.textContent?.trim() ?? "",
       ),
       selectableProfileIds: inputs.map((candidate) => candidate.value),
       status:
         owner?.getAttribute("data-compatibility-status") ?? "missing",
     };`,
    );
    console.log(
      `ADAPTIVE_TTS_PROFILE_SELECTION ${JSON.stringify({
        ...observation,
        hostCapacity,
      })}`,
    );
    if (
      observation?.requestedProfileSelectable !== true &&
      EXPECTED_UNAVAILABLE_PROFILE_REASON !== undefined
    ) {
      assert(
        observation?.requestedProfileState === "incompatible" &&
          observation?.requestedProfileReason ===
            EXPECTED_UNAVAILABLE_PROFILE_REASON,
        "Native synchronized narration proof failed.",
      );
      return false;
    }
    assert(
      observation?.requestedProfileSelectable === true,
      "Native synchronized narration proof failed.",
    );
    if (exerciseSwitch) {
      await selectAdaptiveTtsAlternateProfile({
        driver,
        profileId,
        waitForCondition,
        assert,
        timeoutMs: STARTUP_TIMEOUT_MS,
      });
    }
    await waitForCondition(
      driver,
      `const profileId = ${serializedProfileId};
     const input = Array.from(
       document.querySelectorAll('input[name="hardware-profile"]'),
     ).find((candidate) => candidate.value === profileId);
     return input instanceof HTMLInputElement && !input.matches(":disabled");`,
      OPTIONAL_PROFILE_SELECTION_TIMEOUT_MS,
    );
    const selected = await driver.execute(
      `const profileId = ${serializedProfileId};
     const input = Array.from(
       document.querySelectorAll('input[name="hardware-profile"]'),
     ).find((candidate) => candidate.value === profileId);
     if (!(input instanceof HTMLInputElement)) {
       return false;
     }
     if (!input.checked) {
       input.click();
     }
     return true;`,
    );
    assert(selected === true, "Native synchronized narration proof failed.");
    await waitForCondition(
      driver,
      `return document.querySelector(".hardware-compatibility")
       ?.getAttribute("data-compatibility-profile") ===
       ${serializedProfileId};`,
      profileId === CHATTERBOX_BILINGUAL_PROFILE_ID
        ? OPTIONAL_PROFILE_SELECTION_TIMEOUT_MS
        : STARTUP_TIMEOUT_MS,
    );
    return true;
  }

  async function selectNarrationLanguage(driver, language) {
    const serializedLanguage = JSON.stringify(language);
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".hardware-compatibility");
     const input = Array.from(
       document.querySelectorAll('input[name="narration-language"]'),
     ).find((candidate) => candidate.value === ${serializedLanguage});
     return owner?.getAttribute("data-compatibility-status") !== "checking" &&
       input instanceof HTMLInputElement &&
       input.disabled === false;`,
    );
    const selected = await driver.execute(
      `const input = document.querySelector(
       'input[name="narration-language"][value="${language}"]',
     );
     const setter = Object.getOwnPropertyDescriptor(
       HTMLInputElement.prototype,
       "checked",
     )?.set;
     if (!(input instanceof HTMLInputElement) || setter === undefined) {
       return false;
     }
     setter.call(input, true);
     input.dispatchEvent(new MouseEvent("click", { bubbles: true }));
     return true;`,
    );
    assert(selected === true, "Native narration language proof failed.");
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".hardware-compatibility");
     return owner?.getAttribute("data-narration-language") ===
         ${serializedLanguage} &&
       owner?.getAttribute("data-compatibility-status") !== "checking";`,
      INTERACTION_TIMEOUT_MS,
    );
  }

  async function exerciseNarrationLanguagePreference(driver, finalLanguage) {
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".hardware-compatibility");
     return owner?.getAttribute("data-compatibility-status") !== "checking" &&
       document.querySelectorAll('input[name="narration-language"]').length === 2;`,
    );
    const initial = await driver.execute(
      `const owner = document.querySelector(".hardware-compatibility");
     const english = document.querySelector(
       'input[name="narration-language"][value="en"]',
     );
     return {
       language: owner?.getAttribute("data-narration-language") ?? null,
       englishChecked:
         english instanceof HTMLInputElement ? english.checked : false,
       persisted:
         localStorage.getItem("voxleaf.narration.language-preference") !== null,
     };`,
    );
    assert(
      initial?.language === "en" &&
        initial?.englishChecked === true &&
        initial?.persisted === false,
      "Native narration language proof failed.",
    );
    await selectNarrationLanguage(driver, "es");
    const persisted = await driver.execute(
      `const serialized = localStorage.getItem(
       "voxleaf.narration.language-preference",
     );
     if (serialized === null) {
       return null;
     }
     const value = JSON.parse(serialized);
     return {
       keys: Object.keys(value).sort(),
       language: value.language,
       schemaVersion: value.schemaVersion,
       serializedLength: serialized.length,
     };`,
    );
    assert(
      persisted?.schemaVersion === 2 &&
        persisted?.language === "es" &&
        persisted?.serializedLength <= 256 &&
        JSON.stringify(persisted?.keys) ===
          JSON.stringify(["language", "schemaVersion"]),
      "Native narration language proof failed.",
    );
    await selectNarrationLanguage(driver, "en");
    if (finalLanguage === "es") {
      await selectNarrationLanguage(driver, "es");
    }
    const finalPersistedLanguage = await driver.execute(
      `const value = JSON.parse(
       localStorage.getItem("voxleaf.narration.language-preference") ?? "null",
     );
     return value?.language ?? null;`,
    );
    assert(
      finalPersistedLanguage === finalLanguage,
      "Native narration language proof failed.",
    );
  }

  async function exerciseNativeTtsProtocolProbe(driver, setStage) {
    setStage("native TTS protocol probe dispatch");
    const started = await driver.execute(
      `if (typeof globalThis.__voxleafRunTtsProtocolProbe !== "function") {
       return false;
     }
     globalThis.__voxleafTtsProtocolProbeObservation = { status: "pending" };
     globalThis.__voxleafRunTtsProtocolProbe()
       .then((observation) => {
         globalThis.__voxleafTtsProtocolProbeObservation = {
           status: "complete",
           observation,
         };
       })
       .catch((error) => {
         const code =
           error?.code === "tts-probe-response-invalid" ||
           error?.code === "tts-probe-unavailable"
             ? error.code
             : "tts-probe-unexpected";
         const detail =
           error?.detail === "array" ||
           error?.detail === "binary-object" ||
           error?.detail === "byte-length" ||
           error?.detail === "non-finite" ||
           error?.detail === "other" ||
           error?.detail === "other-view" ||
           error?.detail === "prefix" ||
           error?.detail === "sample-length"
             ? error.detail
             : "none";
         globalThis.__voxleafTtsProtocolProbeObservation = {
            status: "failed",
            code,
            detail,
          };
       });
     return true;`,
    );
    assert(
      started === true,
      "Native TTS protocol probe did not deliver bounded binary audio.",
    );

    setStage("native TTS protocol probe binary delivery");
    await waitForCondition(
      driver,
      `return globalThis.__voxleafTtsProtocolProbeObservation?.status !==
       "pending";`,
    );
    const result = await driver.execute(
      `const result = globalThis.__voxleafTtsProtocolProbeObservation;
     delete globalThis.__voxleafTtsProtocolProbeObservation;
     return result;`,
    );
    if (result?.status === "failed") {
      assert(
        result.code !== "tts-probe-response-invalid",
        result.detail === "array"
          ? "Native TTS protocol probe returned a serialized array."
          : result.detail === "binary-object"
            ? "Native TTS protocol probe returned an unknown binary object."
            : result.detail === "other-view"
              ? "Native TTS protocol probe returned an unsupported binary view."
              : "Native TTS protocol probe response was invalid.",
      );
      assert(
        result.code !== "tts-probe-unavailable",
        "Native TTS protocol probe command was unavailable.",
      );
    }
    assert(
      result?.status === "complete" &&
        result.observation?.byteLength === 19_200 &&
        result.observation?.sampleCount === 4_800 &&
        result.observation?.sampleFormat === "float32-le",
      "Native TTS protocol probe did not deliver bounded binary audio.",
    );
  }

  async function exerciseNativeTtsServiceLifecycle(driver, setStage) {
    setStage("native TTS service lifecycle dispatch");
    const started = await driver.execute(
      `if (
       typeof globalThis.__voxleafRunTtsServiceLifecycleProbe !== "function"
     ) {
       return false;
     }
     globalThis.__voxleafTtsServiceLifecycleObservation = {
       status: "pending",
     };
     globalThis.__voxleafRunTtsServiceLifecycleProbe()
       .then((observation) => {
         globalThis.__voxleafTtsServiceLifecycleObservation = {
           status: "complete",
           observation,
         };
       })
       .catch((error) => {
         const code =
           typeof error?.code === "string" &&
           error.code.startsWith("tts-service-")
             ? error.code
             : "tts-service-unexpected";
         globalThis.__voxleafTtsServiceLifecycleObservation = {
           status: "failed",
           code,
         };
       });
     return true;`,
    );
    assert(started === true, "Native TTS service lifecycle probe failed.");

    setStage("native TTS service lifecycle completion");
    await waitForCondition(
      driver,
      `return globalThis.__voxleafTtsServiceLifecycleObservation?.status !==
       "pending";`,
    );
    const result = await driver.execute(
      `const result = globalThis.__voxleafTtsServiceLifecycleObservation;
     delete globalThis.__voxleafTtsServiceLifecycleObservation;
     return result;`,
    );
    assert(
      result?.status === "complete" &&
        result.observation?.normalPayloadBytes === 19_200 &&
        result.observation?.normalSampleCountSamples === 4_800 &&
        result.observation?.cancellationCode === "tts-service-cancelled" &&
        result.observation?.finalState === "stopped" &&
        result.observation?.retainedAudioUnits === 0,
      "Native TTS service lifecycle probe failed.",
    );
  }

  return {
    cancelAdaptiveStartup,
    paragraphLeafActivationDelivered,
    waitForAdaptivePlaying,
    observeAdaptiveDepletionOrStablePlayback,
    observeAdaptiveRefill,
    exerciseAdaptivePlaybackSpeedMatrix,
    runAdaptiveTtsExactHostMatrix,
    selectAdaptiveTtsProfile,
    exerciseNarrationLanguagePreference,
    exerciseNativeTtsProtocolProbe,
    exerciseNativeTtsServiceLifecycle,
  };
}
