import console from "node:console";
import { PORTFOLIO_PLAYBACK_RATE_PERCENTS } from "../../tts-host/profiles.mjs";

export function matchingNarrationElapsedMs(
  expectedIndex,
  observedIndex,
  elapsedMs,
) {
  return Number.isSafeInteger(expectedIndex) &&
    expectedIndex > 0 &&
    expectedIndex === observedIndex &&
    Number.isFinite(elapsedMs) &&
    elapsedMs >= 0
    ? elapsedMs
    : null;
}

export function createPlaybackChecks({
  assert,
  waitForCondition,
  now,
  STARTUP_TIMEOUT_MS,
  percentile95,
  delay,
  processWorkingSetBytes,
  nvidiaSnapshot,
}) {
  async function adaptivePlaybackRateObservation(driver) {
    return driver.execute(
      `const owner = document.querySelector(".product-narration");
     const speed = document.querySelector(
       'select[aria-label="Playback speed"]',
     );
     return owner === null || !(speed instanceof HTMLSelectElement)
       ? null
       : {
           acceptedUnits: Number(
             owner.getAttribute("data-narration-accepted-units"),
           ),
           activeRatePercent:
             owner.getAttribute("data-narration-active-rate-percent"),
           disabled: speed.disabled,
           failure: owner.getAttribute("data-narration-failure"),
           intentionalWaitMs: Number(
             owner.getAttribute("data-narration-intentional-wait-ms"),
           ),
           options: Array.from(speed.options, (option) =>
             Number(option.value),
           ),
           pendingRatePercent:
             owner.getAttribute("data-narration-pending-rate-percent"),
           phase: owner.getAttribute("data-narration-phase"),
           playbackMs: Number(
             owner.getAttribute("data-narration-playback-ms"),
           ),
           playbackIndex: Number(
             owner.getAttribute("data-narration-refill-playback-index"),
           ),
           selectedRatePercent: Number(
             owner.getAttribute("data-narration-selected-rate-percent"),
           ),
           transition: owner.hasAttribute("data-narration-rate-transition-sequence")
             ? Object.fromEntries(
                 Object.entries({
                   sequence: "transition-sequence",
                   ratePercent: "transition-percent",
                   preparationMs: "preparation-ms",
                   handoffMs: "handoff-ms",
                   activationMs: "activation-ms",
                 }).map(([key, attribute]) => {
                   const value = owner.getAttribute("data-narration-rate-" + attribute);
                   return [key, value === null || value === "" ? null : Number(value)];
                 }),
               )
             : undefined,
           value: Number(speed.value),
         };`,
    );
  }

  async function selectAdaptivePlaybackRate(driver, ratePercent) {
    const changed = await driver.execute(
      `const speed = document.querySelector(
       'select[aria-label="Playback speed"]',
     );
     if (!(speed instanceof HTMLSelectElement) || speed.disabled) {
       return false;
     }
     speed.value = ${String(ratePercent)};
     speed.dispatchEvent(new Event("change", { bubbles: true }));
     return true;`,
    );
    assert(changed === true, "Native synchronized narration proof failed.");
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".product-narration");
     const speed = document.querySelector(
       'select[aria-label="Playback speed"]',
     );
     return owner?.getAttribute(
       "data-narration-selected-rate-percent",
     ) === "${String(ratePercent)}" &&
       speed instanceof HTMLSelectElement &&
       speed.value === "${String(ratePercent)}";`,
    );
  }

  async function waitForAdaptivePlaybackRateBoundary(
    driver,
    ratePercent,
    before,
  ) {
    const selectedAtMs = now();
    const priorSequence = before.transition?.sequence ?? -1;
    await waitForCondition(
      driver,
      `const owner = document.querySelector(".product-narration");
     return owner?.getAttribute("data-narration-phase") === "playing" &&
       owner.getAttribute("data-narration-failure") === "none" &&
       owner.getAttribute("data-narration-selected-rate-percent") ===
         "${String(ratePercent)}" &&
       owner.getAttribute("data-narration-active-rate-percent") ===
         "${String(ratePercent)}" &&
       owner.getAttribute("data-narration-pending-rate-percent") === "none" &&
       owner.getAttribute("data-narration-rate-transition-percent") ===
         "${String(ratePercent)}" &&
       owner.hasAttribute("data-narration-rate-transition-sequence") &&
       Number(owner.getAttribute("data-narration-rate-transition-sequence")) >
         ${String(priorSequence)};`,
      4 * STARTUP_TIMEOUT_MS,
    );
    const after = await adaptivePlaybackRateObservation(driver);
    const transition = after?.transition;
    assert(
      after?.acceptedUnits >= before.acceptedUnits &&
        after.playbackMs >= before.playbackMs &&
        after.intentionalWaitMs >= before.intentionalWaitMs &&
        Number.isSafeInteger(before.playbackIndex) &&
        before.playbackIndex > 0 &&
        after.playbackIndex === before.playbackIndex &&
        after.activeRatePercent === String(ratePercent) &&
        after.selectedRatePercent === ratePercent &&
        Number.isSafeInteger(transition?.sequence) &&
        transition.sequence > priorSequence &&
        transition.ratePercent === ratePercent &&
        [
          transition.preparationMs,
          transition.handoffMs,
          transition.activationMs,
        ].every((value) => Number.isFinite(value) && value >= 0) &&
        transition.activationMs >=
          Math.max(transition.preparationMs, transition.handoffMs),
      "Native synchronized narration proof failed.",
    );
    return Object.freeze({
      activeRatePercent: ratePercent,
      ratePreparationMs: transition.preparationMs,
      eligibleHandoffMs: transition.handoffMs,
      activationMs: transition.activationMs,
      boundaryDeferredWallMs: now() - selectedAtMs,
      intentionalWaitDeltaMs:
        after.intentionalWaitMs - before.intentionalWaitMs,
      playbackProgressDeltaMs: after.playbackMs - before.playbackMs,
    });
  }

  async function exerciseAdaptivePlaybackSpeedMatrix(driver, setStage) {
    setStage("adaptive exact-host playback-speed presentation");
    const initial = await adaptivePlaybackRateObservation(driver);
    assert(
      initial?.disabled === false &&
        JSON.stringify(initial.options) ===
          JSON.stringify(PORTFOLIO_PLAYBACK_RATE_PERCENTS) &&
        initial.selectedRatePercent === 100 &&
        initial.value === 100 &&
        initial.activeRatePercent === "100" &&
        initial.pendingRatePercent === "none",
      "Native synchronized narration proof failed.",
    );

    const transitions = [];
    let before = initial;
    for (const ratePercent of [95, 90, 85, 80]) {
      setStage(`adaptive exact-host ${String(ratePercent)} percent boundary`);
      await selectAdaptivePlaybackRate(driver, ratePercent);
      const selected = await adaptivePlaybackRateObservation(driver);
      assert(
        selected?.selectedRatePercent === ratePercent &&
          [before.activeRatePercent, String(ratePercent)].includes(
            selected.activeRatePercent,
          ) &&
          [String(ratePercent), "none"].includes(selected.pendingRatePercent),
        "Native synchronized narration proof failed.",
      );
      const transition = await waitForAdaptivePlaybackRateBoundary(
        driver,
        ratePercent,
        before,
      );
      transitions.push(transition);
      before = await adaptivePlaybackRateObservation(driver);
    }

    setStage("adaptive exact-host latest playback-speed selection wins");
    await selectAdaptivePlaybackRate(driver, 90);
    await selectAdaptivePlaybackRate(driver, 75);
    const latestSelected = await adaptivePlaybackRateObservation(driver);
    assert(
      latestSelected?.selectedRatePercent === 75 &&
        ["75", "none"].includes(latestSelected.pendingRatePercent) &&
        ["80", "75"].includes(latestSelected.activeRatePercent),
      "Native synchronized narration proof failed.",
    );
    transitions.push(
      await waitForAdaptivePlaybackRateBoundary(driver, 75, before),
    );

    setStage("adaptive exact-host one-times playback bypass restoration");
    before = await adaptivePlaybackRateObservation(driver);
    await selectAdaptivePlaybackRate(driver, 100);
    transitions.push(
      await waitForAdaptivePlaybackRateBoundary(driver, 100, before),
    );
    const final = await adaptivePlaybackRateObservation(driver);
    const [first, ...recurring] = transitions;
    const firstActivationWaitMs = first.activationMs;
    const recurringWaitsMs = recurring.map(
      ({ intentionalWaitDeltaMs }) => intentionalWaitDeltaMs,
    );
    const recurringHandoffOverheadsMs = recurring.map(
      ({ eligibleHandoffMs }) => eligibleHandoffMs,
    );
    console.error(
      `ADAPTIVE_TTS_PLAYBACK_RATE_MATRIX ${JSON.stringify({
        final,
        firstActivationWaitMs,
        recurringHandoffOverheadsMs,
        recurringWaitsMs,
        transitions,
      })}`,
    );
    assert(
      firstActivationWaitMs <= 1_000 &&
        recurring.every(({ ratePreparationMs }) => ratePreparationMs === 0) &&
        recurringHandoffOverheadsMs.every((value) => value <= 250) &&
        final?.selectedRatePercent === 100 &&
        final.activeRatePercent === "100" &&
        final.pendingRatePercent === "none" &&
        final.failure === "none" &&
        final.phase === "playing",
      "Native synchronized narration proof failed.",
    );
    return Object.freeze({
      exercisedRatePercents: Object.freeze([100, 95, 90, 85, 80, 75]),
      firstActivationWaitMs,
      latestSelectionWins: true,
      recurringHandoffOverheadP95Ms: percentile95(recurringHandoffOverheadsMs),
      recurringIntentionalWaitP95Ms: percentile95(recurringWaitsMs),
      transitions: Object.freeze(transitions),
    });
  }

  async function observeAdaptiveDepletionOrStablePlayback(
    driver,
    priorPlaybackIndex,
  ) {
    const timeoutAt = now() + 2 * STARTUP_TIMEOUT_MS;
    let observation;
    let baseline;
    while (now() < timeoutAt) {
      observation = await driver.execute(
        `const owner = document.querySelector(".product-narration");
       return owner === null ? undefined : {
         bufferingMs: Number(
           owner.getAttribute("data-narration-buffering-ms"),
         ),
         intentionalWaitMs: Number(
           owner.getAttribute("data-narration-intentional-wait-ms"),
         ),
         failure: owner.getAttribute("data-narration-failure"),
         phase: owner.getAttribute("data-narration-phase"),
         playIntent: owner.getAttribute("data-narration-play-intent"),
         navigationSettling:
           owner.getAttribute("data-narration-navigation-settling"),
         activeRefillIndex: Number(owner.getAttribute("data-narration-active-refill-index")),
         playbackIndex: Number(owner.getAttribute("data-narration-refill-playback-index")),
         completedRefillIndex: Number(owner.getAttribute("data-narration-completed-refill-index")),
         completedRefillMs: owner.hasAttribute("data-narration-completed-refill-ms")
           ? Number(owner.getAttribute("data-narration-completed-refill-ms")) : null,
         playbackMs: Number(
           owner.getAttribute("data-narration-playback-ms"),
         ),
         retainedUnits: Number(
           owner.getAttribute("data-narration-retained-units"),
         ),
         serviceState: owner.getAttribute("data-narration-service-state"),
         underruns: Number(
           owner.getAttribute("data-narration-underruns"),
         ),
       };`,
      );
      assert(
        Number.isSafeInteger(observation?.playbackIndex) &&
          observation.playbackIndex > 0 &&
          observation.playbackIndex !== priorPlaybackIndex &&
          Number.isFinite(observation.playbackMs) &&
          observation.playbackMs >= 0,
        "Native synchronized narration proof failed.",
      );
      baseline ??= observation;
      const playbackDeltaMs = observation.playbackMs - baseline.playbackMs;
      assert(
        observation.playbackIndex === baseline.playbackIndex &&
          observation.navigationSettling === "false" &&
          playbackDeltaMs >= 0,
        "Native synchronized narration proof failed.",
      );
      if (
        observation?.phase === "buffering" ||
        observation?.activeRefillIndex > 0 ||
        observation?.completedRefillIndex > 0
      ) {
        return Object.freeze({ kind: "depleted", observation });
      }
      if (observation?.phase === "complete") {
        return Object.freeze({ kind: "range-complete", observation });
      }
      if (observation?.phase === "playing" && playbackDeltaMs >= 60_000) {
        return Object.freeze({ kind: "stable", observation, playbackDeltaMs });
      }
      if (
        observation?.phase === "failed" ||
        (["idle", "stopped"].includes(observation?.phase) &&
          observation.playIntent !== "playing")
      ) {
        console.error(
          `ADAPTIVE_TTS_DEPLETION_OBSERVATION ${JSON.stringify(observation)}`,
        );
      }
      assert(
        observation?.phase !== "failed" &&
          !(
            ["idle", "stopped"].includes(observation?.phase) &&
            observation.playIntent !== "playing"
          ),
        "Native synchronized narration proof failed.",
      );
      await delay(250);
    }
    console.error(
      `ADAPTIVE_TTS_DEPLETION_OBSERVATION ${JSON.stringify(observation)}`,
    );
    throw new Error("Native synchronized narration proof failed.");
  }

  async function observeAdaptiveRefill(driver, depletion) {
    const expectedIndex =
      depletion.completedRefillIndex || depletion.activeRefillIndex;
    if (expectedIndex <= 0 || depletion.playbackIndex <= 0) return null;
    const deadline = now() + 5 * STARTUP_TIMEOUT_MS;
    let observation = depletion;
    while (now() < deadline) {
      if (observation?.playbackIndex !== depletion.playbackIndex) return null;
      const elapsed = matchingNarrationElapsedMs(
        expectedIndex,
        observation?.completedRefillIndex,
        observation?.completedRefillMs,
      );
      if (elapsed !== null) return elapsed;
      if (
        observation?.phase === "failed" ||
        observation?.phase === "complete" ||
        observation?.activeRefillIndex !== expectedIndex
      ) {
        return null;
      }
      await delay(100);
      observation = await driver.execute(
        `const owner = document.querySelector(".product-narration");
         return owner === null ? null : {
           phase: owner.getAttribute("data-narration-phase"),
           activeRefillIndex: Number(owner.getAttribute("data-narration-active-refill-index")),
           playbackIndex: Number(owner.getAttribute("data-narration-refill-playback-index")),
           completedRefillIndex: Number(owner.getAttribute("data-narration-completed-refill-index")),
           completedRefillMs: owner.hasAttribute("data-narration-completed-refill-ms")
             ? Number(owner.getAttribute("data-narration-completed-refill-ms")) : null,
         };`,
      );
    }
    return null;
  }

  async function exerciseDepletionAndRefill(
    driver,
    setStage,
    priorPlaybackIndex,
    rootProcessId,
  ) {
    setStage("adaptive exact-host depletion");
    const depletionObservation = await observeAdaptiveDepletionOrStablePlayback(
      driver,
      priorPlaybackIndex,
    );
    let quickMetrics;
    if (depletionObservation.kind === "depleted") {
      setStage("adaptive exact-host refill");
    }
    const [refillMs, quickResourceWorkingSetBytes, quickGpu] =
      await Promise.all([
        depletionObservation.kind === "depleted"
          ? observeAdaptiveRefill(driver, depletionObservation.observation)
          : null,
        processWorkingSetBytes(rootProcessId),
        nvidiaSnapshot(),
      ]);
    if (depletionObservation.kind === "depleted") {
      assert(
        depletionObservation.observation.intentionalWaitMs >= 0 &&
          depletionObservation.observation.playbackMs > 0 &&
          depletionObservation.observation.underruns > 0,
        "Native synchronized narration proof failed.",
      );
      await delay(500);
      quickMetrics = await driver.execute(
        `const owner = document.querySelector(".product-narration");
         return owner === null ? null : {
           bufferingMs: Number(
             owner.getAttribute("data-narration-buffering-ms"),
           ),
           intentionalWaitMs: Number(
             owner.getAttribute("data-narration-intentional-wait-ms"),
           ),
           playbackMs: Number(
             owner.getAttribute("data-narration-playback-ms"),
           ),
           underruns: Number(
             owner.getAttribute("data-narration-underruns"),
           ),
         };`,
      );
      assert(
        quickMetrics?.bufferingMs > 0 &&
          quickMetrics.intentionalWaitMs >= 0 &&
          quickMetrics.playbackMs > 0 &&
          quickMetrics.underruns > 0,
        "Native synchronized narration proof failed.",
      );
    } else {
      quickMetrics = depletionObservation.observation;
      assert(
        quickMetrics.bufferingMs === 0 &&
          quickMetrics.intentionalWaitMs >= 0 &&
          quickMetrics.playbackMs > 0 &&
          (depletionObservation.kind === "range-complete" ||
            quickMetrics.playbackMs >= 60_000) &&
          quickMetrics.underruns === 0,
        "Native synchronized narration proof failed.",
      );
    }
    return {
      depletionObservation,
      refillMs,
      quickResourceWorkingSetBytes,
      quickGpu,
      quickMetrics,
    };
  }

  return {
    adaptivePlaybackRateObservation,
    selectAdaptivePlaybackRate,
    observeAdaptiveDepletionOrStablePlayback,
    observeAdaptiveRefill,
    exerciseAdaptivePlaybackSpeedMatrix,
    exerciseDepletionAndRefill,
  };
}
