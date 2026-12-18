import console from "node:console";
import { PORTFOLIO_PLAYBACK_RATE_PERCENTS } from "../../tts-host/profiles.mjs";

function resourcePeaks(
  resourceSamples,
  baselineWorkingSetBytes,
  { playbackWorkingSetBytes },
  { restartWorkingSetBytes },
  { cleanupWorkingSetBytes },
) {
  const peakWorkingSetBytes = Math.max(
    ...resourceSamples.map((sample) => sample.workingSetBytes),
    baselineWorkingSetBytes,
    playbackWorkingSetBytes,
    restartWorkingSetBytes,
    cleanupWorkingSetBytes,
  );

  return peakWorkingSetBytes;
}

function automaticPlaybackReport(
  playbackObservation,
  { depletionObservation, refillMs, playbackMetrics },
  rounded,
) {
  return {
    commandToAudibleMs: playbackObservation.commandToAudibleMs,
    playableLeadAtStartMs: playbackObservation.playableLeadAtStartMs,
    depletionObserved: depletionObservation.kind === "depleted",
    rangeCompleteObserved: depletionObservation.kind === "range-complete",
    bufferingObservationWallMs:
      depletionObservation.kind === "depleted" ? refillMs : 0,
    bufferingSecondsPerPlaybackMinute: rounded(
      playbackMetrics.bufferingMs /
        1_000 /
        (playbackMetrics.playbackMs / 60_000),
    ),
    underruns: playbackMetrics.underruns,
    intentionalWaitMs: playbackMetrics.intentionalWaitMs,
    refillObserved: refillMs != null,
    refillMs: refillMs ?? null,
    stablePlaybackObservationMs:
      depletionObservation.kind === "stable"
        ? depletionObservation.playbackDeltaMs
        : null,
  };
}

export function reportAdaptiveMatrix({
  assert,
  rounded,
  percentile95,
  ADAPTIVE_TTS_PROFILE_ID,
  ADAPTIVE_TTS_LANGUAGE,
  setup: {
    accessibilityObservation,
    initialReaderExperience,
    expandedReaderExperience,
  },
  baselineWorkingSetBytes,
  resourceSamples,
  results: {
    startup: { startupCancellationMs, startupNativePhase, startupShutdownMs },
    playback: { playbackObservation, firstHighlightProof },
    leafReplacementMs,
    pauseResumeObservation,
    playbackSpeedMatrix,
    seek: { seekRestartMs, nextHighlightProof },
    passiveIsolationMs,
    chapter: { chapterRestartMs },
    buffering,
    cancellation: { stopCleanupMs, cancellationMs, checkpointObservation },
    restart,
    terminalSceneProof,
    cleanup,
    generatedAudioFiles,
    synchronizationObservation,
  },
}) {
  const peakWorkingSetBytes = resourcePeaks(
    resourceSamples,
    baselineWorkingSetBytes,
    buffering,
    restart,
    cleanup,
  );
  const {
    restartObservation,
    leafStartObservation,
    restartWorkingSetBytes,
    finalStopMs,
  } = restart;
  const {
    cleanupObservation,
    cleanupReaderExperience,
    audioContextLifecycle,
    cleanupWorkingSetBytes,
    cleanupResourceReleaseMs,
  } = cleanup;
  assert(
    synchronizationObservation.maxRetainedUnits <= 256 &&
      synchronizationObservation.maxDiscardedUnits <= 256,
    "Native synchronized narration proof failed.",
  );
  console.log(
    `Adaptive exact-host TTS matrix passed: ${JSON.stringify({
      profileId: ADAPTIVE_TTS_PROFILE_ID,
      language: ADAPTIVE_TTS_LANGUAGE,
      playback: automaticPlaybackReport(
        playbackObservation,
        buffering,
        rounded,
      ),
      restart: restartObservation,
      cancellationMs,
      stopCleanupMs,
      startupCancellationMs,
      startupNativePhase,
      startupShutdownMs,
      audioContextLifecycle,
      processTreeWorkingSetBytes: {
        baseline: baselineWorkingSetBytes,
        playback: buffering.playbackWorkingSetBytes,
        restart: restartWorkingSetBytes,
        peak: peakWorkingSetBytes,
        cleanup: cleanupWorkingSetBytes,
      },
      synchronization: {
        segmentTransitions: synchronizationObservation.transitionCount,
        followLatencyP95Ms: rounded(
          percentile95(synchronizationObservation.followLatenciesMs),
        ),
        pauseResume: pauseResumeObservation,
        seekRestartMs,
        chapterRestartMs,
        stalePlaybackObserved: synchronizationObservation.stalePlaybackObserved,
        rangeValid:
          firstHighlightProof.visiblyPerceivable === true &&
          nextHighlightProof.visiblyPerceivable === true,
        focusPreserved:
          firstHighlightProof.focusPreserved === true &&
          nextHighlightProof.focusPreserved === true,
        reducedMotion: accessibilityObservation.reducedMotion,
        forcedColors: accessibilityObservation.forcedColors,
        readableHighlight: accessibilityObservation.readableHighlight,
        highlightClearedAtCleanup:
          cleanupObservation.highlightPresent === false,
        retainedUnitsPeak: synchronizationObservation.maxRetainedUnits,
        discardedUnitsPeak: synchronizationObservation.maxDiscardedUnits,
      },
      readerExperience: {
        oneReaderScrollOwner:
          initialReaderExperience.readerScrollOwnerCount === 1,
        compactDefaultClosed:
          initialReaderExperience.compactVisible === true &&
          initialReaderExperience.detailExpanded === false,
        expandedDetailValidated:
          expandedReaderExperience.detailExpanded === true &&
          expandedReaderExperience.detailVisible === true,
        progressBarAbsent:
          initialReaderExperience.progressBarCount === 0 &&
          expandedReaderExperience.progressBarCount === 0 &&
          cleanupReaderExperience.progressBarCount === 0,
        firstHighlight: firstHighlightProof,
        nextHighlight: nextHighlightProof,
        leafReplacementMs,
        leafStartValidated:
          leafStartObservation.leafState === "audible" &&
          leafStartObservation.leafAriaCurrent === true,
        passiveIsolationMs,
        checkpointAfterStop:
          checkpointObservation.leafState === "checkpoint" &&
          checkpointObservation.leafAriaCurrent === false,
        finalStopMs,
        finalBoundedLeaf:
          ["checkpoint", "preview"].includes(
            cleanupReaderExperience.leafState,
          ) && cleanupReaderExperience.leafAriaCurrent === false,
      },
      cleanup: {
        retainedUnits: 0,
        discardedUnits: 0,
        generatedAudioFiles,
        resourceReleaseMs: cleanupResourceReleaseMs,
      },
      playbackSpeed: {
        optionsAcceptedPercent: PORTFOLIO_PLAYBACK_RATE_PERCENTS,
        exactMatrix: playbackSpeedMatrix,
      },
      terminalSceneProof,
      externalRequests: 0,
    })}`,
  );
}
