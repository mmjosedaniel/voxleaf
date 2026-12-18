import { describe, expect, it } from "vitest";

import {
  ADAPTIVE_BUFFER_AUTHORITY_V1,
  sampleFramesFromPlayableMilliseconds,
  type AdaptiveBufferResourceSnapshot,
} from "./adaptive-buffer-authority";
import type { AdaptiveBufferSchedulerObservation } from "./adaptive-buffer-scheduler";
import {
  AdaptivePreparationError,
  AdaptivePreparationEstimator,
  createAdaptivePreparationUiState,
} from "./adaptive-preparation";

function emptyResources(): AdaptiveBufferResourceSnapshot {
  return {
    audioSampleFrames: 0,
    audioPayloadBytes: 0,
    completeAudioUnits: 0,
    audioMetadataEntries: 0,
    retainedPreparedBatches: 0,
    retainedPreparedSegments: 0,
    retainedNarrationCodePoints: 0,
    retainedNarrationUtf8Bytes: 0,
    retainedNarrationSentences: 0,
    activeNarrationPreparations: 0,
    activeSyntheses: 0,
    serviceQueuedSyntheses: 0,
  };
}

function schedulerObservation(
  changes: Partial<AdaptiveBufferSchedulerObservation> = {},
): AdaptiveBufferSchedulerObservation {
  const readyMs = changes.effectiveListeningDurationMs ?? 5_000;
  return Object.freeze({
    observedAtMs: 0,
    serviceState: "ready",
    playbackState: "playing",
    playableSampleFrames: sampleFramesFromPlayableMilliseconds(readyMs),
    playableDurationMs: readyMs,
    effectiveListeningDurationMs: readyMs,
    initialPlaybackLeadMs: null,
    bufferingMs: 0,
    activeRefillIndex: undefined,
    lastCompletedRefill: undefined,
    playbackRateState: Object.freeze({
      selectedRatePercent: 100,
      activeRatePercent: null,
      pendingRatePercent: null,
    }),
    targetBufferMs: 15_000,
    lowBuffer: false,
    rangeComplete: false,
    pendingSegmentCount: 1,
    retainedAudioUnitCount: 1,
    discardedAudioUnitCount: 0,
    resourceSnapshot: Object.freeze(emptyResources()),
    nextAction: Object.freeze({
      kind: "synthesize",
      segmentId: "segment:synthetic-ui",
    }),
    ...changes,
  });
}

describe("adaptive preparation estimate", () => {
  it("estimates only measured synthesis and leaves restart time unknown", () => {
    const estimator = new AdaptivePreparationEstimator();
    expect(estimator.estimate(schedulerObservation())).toBeUndefined();
    estimator.record({
      elapsedMs: 10_000,
      acceptedSampleFrames: sampleFramesFromPlayableMilliseconds(5_000),
    });

    expect(estimator.estimate(schedulerObservation())).toBe(20_000);
    expect(
      estimator.estimate(schedulerObservation({ serviceState: "stopped" })),
    ).toBeUndefined();
    expect(
      estimator.estimate(schedulerObservation({ serviceState: "preparing" })),
    ).toBeUndefined();
    expect(
      estimator.estimate(
        schedulerObservation({
          effectiveListeningDurationMs: 15_000,
          serviceState: "stopped",
        }),
      ),
    ).toBeUndefined();
    expect(
      estimator.estimate(schedulerObservation({ serviceState: "failed" })),
    ).toBeUndefined();
    expect(
      estimator.estimate(
        schedulerObservation({
          serviceState: "generating",
          playbackRateState: {
            selectedRatePercent: 75,
            activeRatePercent: 100,
            pendingRatePercent: 75,
          },
        }),
      ),
    ).toBe(15_000);
    expect(
      estimator.estimate(
        schedulerObservation({ effectiveListeningDurationMs: 15_000 }),
      ),
    ).toBe(0);
  });

  it("keeps only eight observations and clears estimates on identity replacement", () => {
    const estimator = new AdaptivePreparationEstimator();
    for (let index = 1; index <= 9; index += 1) {
      estimator.record({
        elapsedMs: index * 1_000,
        acceptedSampleFrames: sampleFramesFromPlayableMilliseconds(1_000),
      });
    }
    const empty = schedulerObservation({ effectiveListeningDurationMs: 0 });
    // The last eight timings average 5.5 seconds per second of audio.
    expect(estimator.estimate(empty)).toBe(82_500);

    estimator.reset();
    expect(estimator.estimate(empty)).toBeUndefined();
  });

  it("rejects invalid timing without content-bearing diagnostics", () => {
    const estimator = new AdaptivePreparationEstimator();
    expect(() =>
      estimator.record({ elapsedMs: 0, acceptedSampleFrames: 24_000 }),
    ).toThrowError(AdaptivePreparationError);
    try {
      estimator.record({ elapsedMs: 0, acceptedSampleFrames: 24_000 });
    } catch (error) {
      expect(error).toMatchObject({
        code: "invalid-estimate-observation",
        message: "Adaptive preparation operation failed.",
      });
    }
  });
});

describe("adaptive preparation UI state", () => {
  it("keeps an intentional wait distinct from involuntary buffering", () => {
    const waiting = createAdaptivePreparationUiState({
      scheduler: schedulerObservation({
        playbackState: "playing",
        lowBuffer: true,
      }),
      intentionalBoundaryWait: true,
    });
    const buffering = createAdaptivePreparationUiState({
      scheduler: schedulerObservation({
        playbackState: "buffering",
        targetBufferMs: 3_000,
        effectiveListeningDurationMs: 0,
      }),
    });

    expect(waiting.phase).toBe("intentional-wait");
    expect(waiting.canPause).toBe(true);
    expect(buffering.phase).toBe("buffering");
    expect(buffering.canPause).toBe(false);
  });

  it("reports bounded pause continuation, completion, and ceiling state", () => {
    const paused = createAdaptivePreparationUiState({
      scheduler: schedulerObservation({
        playbackState: "paused",
        targetBufferMs: 15_000,
      }),
      estimatedWaitMs: 50_000,
      volumePercent: 65,
    });
    expect(paused).toMatchObject({
      phase: "paused",
      pauseContinuesPreparation: true,
      canResume: true,
      canStop: true,
      targetMs: 15_000,
      volumePercent: 65,
      playbackRate: 1,
      selectedPlaybackRatePercent: 100,
      activePlaybackRatePercent: null,
      pendingPlaybackRatePercent: null,
    });

    const resources = {
      ...emptyResources(),
      audioSampleFrames:
        ADAPTIVE_BUFFER_AUTHORITY_V1.audioLimits.maximumSampleFrames,
    };
    const complete = createAdaptivePreparationUiState({
      scheduler: schedulerObservation({
        rangeComplete: true,
        pendingSegmentCount: 0,
        targetBufferMs: 15_000,
        resourceSnapshot: Object.freeze(resources),
        nextAction: Object.freeze({ kind: "none", reason: "complete" }),
      }),
    });
    expect(complete).toMatchObject({
      allRemainingAudioReady: true,
      resourceCeilingReached: true,
    });
  });

  it("rejects contradictory content-free scheduler presentation state", () => {
    expect(() =>
      createAdaptivePreparationUiState({
        scheduler: schedulerObservation({ targetBufferMs: 60_000 }),
      }),
    ).toThrowError(AdaptivePreparationError);
    expect(() =>
      createAdaptivePreparationUiState({
        scheduler: schedulerObservation({ playableDurationMs: 4_999 }),
      }),
    ).toThrowError(AdaptivePreparationError);
  });
});
