import { describe, expect, it } from "vitest";

import {
  ADAPTIVE_BUFFER_AUTHORITY_V1,
  sampleFramesFromPlayableMilliseconds,
  type AdaptiveBufferResourceSnapshot,
} from "./adaptive-buffer-authority";
import type { AdaptiveBufferSchedulerObservation } from "./adaptive-buffer-scheduler";
import {
  AdaptivePreparationError,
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

  it("reports paused controls and the resource ceiling", () => {
    const paused = createAdaptivePreparationUiState({
      scheduler: schedulerObservation({
        playbackState: "paused",
        targetBufferMs: 15_000,
      }),
      volumePercent: 65,
    });
    expect(paused).toMatchObject({
      phase: "paused",
      canResume: true,
      canStop: true,
      targetMs: 15_000,
      volumePercent: 65,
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
