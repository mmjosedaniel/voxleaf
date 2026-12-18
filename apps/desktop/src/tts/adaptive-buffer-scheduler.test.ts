import { decodeLocatorRangeV1, decodeReadingLocatorV1 } from "@voxleaf/shared";
import {
  createManualClock,
  VALID_SYNTHETIC_DOCUMENT_FIXTURE,
  type ManualClock,
} from "@voxleaf/shared/testing";
import { describe, expect, it } from "vitest";

import {
  ADAPTIVE_BUFFER_AUTHORITY_V1,
  evaluateAdaptiveBufferResources,
  sampleFramesFromPlayableMilliseconds,
  type AdaptiveBufferResourceSnapshot,
} from "./adaptive-buffer-authority";
import {
  AdaptiveBufferScheduler,
  canReserveAdaptiveBufferServiceUnit,
  type AdaptiveBufferAudioUnit,
  type AdaptiveBufferPreparedSegment,
  type AdaptiveBufferSchedulerObservation,
} from "./adaptive-buffer-scheduler";
import type { PlaybackTransitionPauseMs } from "./playback-transition-policy";
import type { NarrationPlaybackRatePercentV3 } from "./narration-playback-rate";

const IDENTITY = Object.freeze({
  sessionId: "session:synthetic-scheduler-1",
  generationId: "generation:synthetic-scheduler-1",
});
const TRACE_UNIT_MS = 250;
const SOURCE_START = decodeReadingLocatorV1(
  VALID_SYNTHETIC_DOCUMENT_FIXTURE.spineDocuments[0]!.blocks[0]!.locator,
);

interface OwnedUnit extends AdaptiveBufferAudioUnit {
  readonly releaseCount: number;
}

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

function segment(
  index: number,
  transitionPauseMs: PlaybackTransitionPauseMs = 0,
): AdaptiveBufferPreparedSegment {
  return Object.freeze({
    segmentId: `segment:synthetic-${index}`,
    sequence: index - 1,
    sourceRange: decodeLocatorRangeV1({
      schemaVersion: 1,
      start: {
        ...SOURCE_START,
        textOffsetCodePoints: SOURCE_START.textOffsetCodePoints + index,
      },
      end: {
        ...SOURCE_START,
        textOffsetCodePoints: SOURCE_START.textOffsetCodePoints + index + 1,
      },
    }),
    narrationCodePoints: 20,
    narrationUtf8Bytes: 20,
    sentenceCount: 1,
    transitionPauseMs,
  });
}

function ownedUnit(
  segmentId: string,
  playableMs: number,
  identity = IDENTITY,
  payloadByteAdjustment = 0,
): OwnedUnit {
  const sampleCountSamples = sampleFramesFromPlayableMilliseconds(playableMs);
  let releaseCount = 0;
  const payload = new Uint8Array(sampleCountSamples * 4);
  return {
    metadata: Object.freeze({
      ...identity,
      segmentId,
      sampleRateHz: 24_000,
      channelCount: 1,
      sampleFormat: "float32-le",
      sampleCountSamples,
      payloadBytes: sampleCountSamples * 4 + payloadByteAdjustment,
      endOfSegment: true,
    }),
    payload,
    get releaseCount() {
      return releaseCount;
    },
    release() {
      releaseCount += 1;
    },
  };
}

function renderWhilePlaying(
  scheduler: AdaptiveBufferScheduler,
  frames: number,
): number {
  expect(scheduler.observe().playbackState).toBe("playing");
  return scheduler.accountRenderedSampleFrames(frames);
}

function makeReadyScheduler(
  clock: ManualClock,
  playbackRatePercent: NarrationPlaybackRatePercentV3 = 100,
): AdaptiveBufferScheduler {
  const scheduler = new AdaptiveBufferScheduler(
    clock,
    IDENTITY,
    playbackRatePercent,
  );
  expect(scheduler.observe().nextAction).toEqual({ kind: "start-service" });
  scheduler.beginServiceStart();
  scheduler.markServiceStarted();
  expect(scheduler.observe().nextAction).toEqual({ kind: "prepare-service" });
  scheduler.beginServicePrepare();
  scheduler.markServiceReady();
  return scheduler;
}

function prepare(
  scheduler: AdaptiveBufferScheduler,
  segments: readonly AdaptiveBufferPreparedSegment[],
  complete = false,
): void {
  expect(scheduler.observe().nextAction).toEqual({
    kind: "prepare-narration",
  });
  scheduler.beginNarrationPreparation();
  scheduler.acceptPreparedBatch({ segments, complete });
}

function synthesize(scheduler: AdaptiveBufferScheduler, unit: OwnedUnit): void {
  expect(scheduler.beginSynthesis()).toBe(unit.metadata.segmentId);
  expect(scheduler.acceptCompletedUnit(unit)).toBe("accepted");
}

it("RCF-20 floors the summed effective duration once", () => {
  const scheduler = makeReadyScheduler(createManualClock(0), 75);
  prepare(scheduler, [segment(1), segment(2)], true);
  synthesize(scheduler, ownedUnit(segment(1).segmentId, 2));
  synthesize(scheduler, ownedUnit(segment(2).segmentId, 2));
  expect(scheduler.observe().effectiveListeningDurationMs).toBe(5);
  scheduler.invalidate();
  scheduler.releaseDiscardedAudioUnits(2);
});

it.each([
  ["startup", -1],
  ["startup", 0],
  ["startup", 1],
  ["refill", -1],
  ["refill", 0],
  ["refill", 1],
] as const)(
  "DCR-24 %s exact threshold at frame neighbor %s",
  (phase, delta) => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    const warmup = phase === "refill" ? 1 : 0;
    prepare(
      scheduler,
      Array.from({ length: 4 + warmup }, (_, index) => segment(index + 1)),
    );
    if (warmup) {
      synthesize(scheduler, ownedUnit(segment(1).segmentId, 15_000));
      renderWhilePlaying(scheduler, 360_000);
      expect(scheduler.observe().playbackState).toBe("buffering");
    }
    const counts = [16_399, 17_301, 18_663, 19_637 + delta];
    for (const [index, frames] of counts.entries()) {
      const base = ownedUnit(segment(index + warmup + 1).segmentId, 1);
      synthesize(scheduler, {
        ...base,
        metadata: {
          ...base.metadata,
          sampleCountSamples: frames,
          payloadBytes: frames * 4,
        },
        payload: new Uint8Array(frames * 4),
      });
    }
    expect(scheduler.observe()).toMatchObject({
      effectiveListeningDurationMs: 3_000 - (delta < 0 ? 1 : 0),
      playbackState:
        delta < 0 ? (warmup ? "buffering" : "preparing") : "playing",
    });
    scheduler.invalidate();
    scheduler.releaseDiscardedAudioUnits(4);
  },
);

it.each([-1, 0, 1])(
  "RCF-20 exact startup and partially consumed mixed rates, frame neighbor %s",
  (neighbor) => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    prepare(scheduler, [segment(1), segment(2)]);
    for (const [index, frames] of [36_011, 35_989 + neighbor].entries()) {
      const original = ownedUnit(segment(index + 1).segmentId, 1);
      synthesize(scheduler, {
        ...original,
        metadata: {
          ...original.metadata,
          sampleCountSamples: frames,
          payloadBytes: frames * 4,
        },
        payload: new Uint8Array(frames * 4),
      });
    }
    expect(scheduler.observe().effectiveListeningDurationMs).toBe(
      neighbor < 0 ? 2_999 : 3_000,
    );
    expect(scheduler.observe().playbackState).toBe(
      neighbor < 0 ? "preparing" : "playing",
    );
    scheduler.playAvailableAudio();
    scheduler.activateCurrentPlaybackRate();
    scheduler.selectPlaybackRatePercent(75);
    renderWhilePlaying(scheduler, 11);
    expect(scheduler.observe().effectiveListeningDurationMs).toBe(
      Math.floor(36_000 / 24 + (35_989 + neighbor) / 18),
    );
    scheduler.invalidate();
    scheduler.releaseDiscardedAudioUnits(2);
  },
);

it.each([true, false])(
  "RCF-21 suppresses low-buffer only for exhausted positive tail: %s",
  (complete) => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    prepare(scheduler, [segment(1)], complete);
    synthesize(scheduler, ownedUnit(segment(1).segmentId, 15_000));
    renderWhilePlaying(scheduler, 359_999);
    expect(scheduler.observe()).toMatchObject({
      playableSampleFrames: 1,
      effectiveListeningDurationMs: 0,
      lowBuffer: !complete,
    });
    scheduler.invalidate();
    scheduler.releaseDiscardedAudioUnits(1);
  },
);

function assertWithinAuthority(
  observation: AdaptiveBufferSchedulerObservation,
): void {
  expect(evaluateAdaptiveBufferResources(observation.resourceSnapshot)).toEqual(
    { accepted: true },
  );
  expect(observation.playableSampleFrames).toBeLessThanOrEqual(
    ADAPTIVE_BUFFER_AUTHORITY_V1.audioLimits.maximumSampleFrames,
  );
}

describe("adaptive buffer scheduler", () => {
  it.each([
    [100, 1],
    [100, 23],
    [100, 24],
    [75, 1],
    [75, 17],
    [75, 18],
  ] as const)(
    "VAF H8 completes truthful %i-percent PCM with %i frames",
    (rate, frames) => {
      const scheduler = makeReadyScheduler(createManualClock(0), rate);
      const original = ownedUnit(segment(1).segmentId, 1);
      const unit = {
        ...original,
        metadata: {
          ...original.metadata,
          sampleCountSamples: frames,
          payloadBytes: frames * 4,
        },
        payload: new Uint8Array(frames * 4),
      };
      prepare(scheduler, [segment(1)], true);
      expect(scheduler.beginSynthesis()).toBe(segment(1).segmentId);
      expect(scheduler.acceptCompletedUnit(unit)).toBe("accepted");
      expect(scheduler.observe()).toMatchObject({
        playbackState: "playing",
        playableSampleFrames: frames,
        playableDurationMs: Math.floor(frames / 24),
      });
      expect(renderWhilePlaying(scheduler, frames)).toBe(frames);
      expect(original.releaseCount).toBe(1);
      expect(scheduler.observe()).toMatchObject({
        playbackState: "complete",
        playableSampleFrames: 0,
        resourceSnapshot: {
          audioSampleFrames: 0,
          audioPayloadBytes: 0,
          completeAudioUnits: 0,
        },
      });
    },
  );
  it("B01 permits capacity escape at startup and refill", () => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    expect(scheduler.playAvailableAudio()).toBe(false);
    for (let index = 1; index <= 256; index += 1) {
      const prepared = segment(index);
      prepare(scheduler, [prepared]);
      expect(scheduler.playAvailableAudio()).toBe(false);
      synthesize(scheduler, ownedUnit(prepared.segmentId, 10));
    }
    expect(scheduler.playAvailableAudio()).toBe(true);
    renderWhilePlaying(scheduler, 256 * 240);
    expect(scheduler.observe().playbackState).toBe("buffering");
    expect(scheduler.playAvailableAudio()).toBe(false);
    for (let index = 257; index <= 512; index += 1) {
      const prepared = segment(index);
      prepare(scheduler, [prepared]);
      synthesize(scheduler, ownedUnit(prepared.segmentId, 10));
    }
    expect(scheduler.observe().canPlayAvailableAudio).toBe(true);
    expect(scheduler.playAvailableAudio()).toBe(true);
    expect(scheduler.observe().targetBufferMs).toBe(15_000);
    scheduler.invalidate();
    expect(scheduler.playAvailableAudio()).toBe(false);
    scheduler.releaseDiscardedAudioUnits(256);
    assertWithinAuthority(scheduler.observe());
  });

  it("B01 offers an explicit escape when 256 short units cannot reach the requested target", () => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    for (let index = 1; index <= 256; index += 1) {
      const prepared = segment(index);
      prepare(scheduler, [prepared]);
      synthesize(scheduler, ownedUnit(prepared.segmentId, 10));
    }
    expect(scheduler.observe()).toMatchObject({
      playbackState: "preparing",
      effectiveListeningDurationMs: 2_560,
      targetBufferMs: 3_000,
      retainedAudioUnitCount: 256,
      nextAction: { kind: "none", reason: "backpressure" },
      canPlayAvailableAudio: true,
    });
    expect(scheduler.playAvailableAudio()).toBe(true);
    expect(scheduler.observe()).toMatchObject({
      playbackState: "playing",
      targetBufferMs: 15_000,
      retainedAudioUnitCount: 256,
      canPlayAvailableAudio: false,
    });
    expect(scheduler.playAvailableAudio()).toBe(false);
    scheduler.selectPlaybackRatePercent(95);
    scheduler.selectPlaybackRatePercent(100);
    expect(scheduler.observe()).toMatchObject({
      playbackState: "playing",
      effectiveListeningDurationMs: 2_560,
      playbackRateState: { activeRatePercent: null },
    });
    renderWhilePlaying(scheduler, 240);
    expect(scheduler.observe()).toMatchObject({
      retainedAudioUnitCount: 255,
      nextAction: { kind: "prepare-narration" },
    });
    const next = segment(257);
    prepare(scheduler, [next]);
    synthesize(scheduler, ownedUnit(next.segmentId, 10));
    assertWithinAuthority(scheduler.observe());
    scheduler.pausePlayback();
    expect(scheduler.playAvailableAudio()).toBe(false);
  });

  it("uses effective listening lead while retaining source-frame authority", () => {
    const scheduler = makeReadyScheduler(createManualClock(0), 75);
    const prepared = segment(1);
    prepare(scheduler, [prepared]);
    synthesize(scheduler, ownedUnit(prepared.segmentId, 2_249));
    expect(scheduler.observe()).toMatchObject({
      playbackState: "preparing",
      playableDurationMs: 2_249,
      effectiveListeningDurationMs: 2_998,
      resourceSnapshot: {
        audioSampleFrames: sampleFramesFromPlayableMilliseconds(2_249),
      },
    });

    const schedulerAtThreshold = makeReadyScheduler(createManualClock(0), 75);
    prepare(schedulerAtThreshold, [prepared]);
    synthesize(schedulerAtThreshold, ownedUnit(prepared.segmentId, 2_250));
    expect(schedulerAtThreshold.observe()).toMatchObject({
      playbackState: "playing",
      playableDurationMs: 2_250,
      effectiveListeningDurationMs: 3_000,
    });
  });

  it("keeps the audible rate immutable and applies only the latest boundary selection", () => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    const first = segment(1);
    const second = segment(2);
    prepare(scheduler, [first, second], true);
    const firstUnit = ownedUnit(first.segmentId, 12_000);
    synthesize(scheduler, firstUnit);
    synthesize(scheduler, ownedUnit(second.segmentId, 15_000));

    expect(scheduler.activateCurrentPlaybackRate()).toBe(100);
    scheduler.selectPlaybackRatePercent(85);
    scheduler.selectPlaybackRatePercent(75);
    expect(scheduler.observe()).toMatchObject({
      effectiveListeningDurationMs: 32_000,
      playbackRateState: {
        selectedRatePercent: 75,
        activeRatePercent: 100,
        pendingRatePercent: 75,
      },
    });

    renderWhilePlaying(scheduler, firstUnit.metadata.sampleCountSamples);
    expect(scheduler.activateCurrentPlaybackRate()).toBe(75);
    expect(scheduler.observe().playbackRateState).toEqual({
      selectedRatePercent: 75,
      activeRatePercent: 75,
      pendingRatePercent: null,
    });
  });

  it("retains only a bounded numeric transition pause with the matching audio unit", () => {
    const clock = createManualClock(0);
    const scheduler = makeReadyScheduler(clock);
    const prepared = segment(1, 900);
    prepare(scheduler, [prepared], true);
    synthesize(scheduler, ownedUnit(prepared.segmentId, 16_000));

    expect(scheduler.currentPlaybackUnit()).toMatchObject({
      sequence: prepared.sequence,
      transitionPauseMs: 900,
    });
    expect(JSON.stringify(scheduler.observe())).not.toContain(
      "transitionPause",
    );
  });

  it("rejects an unfrozen transition pause value", () => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    scheduler.beginNarrationPreparation();

    expect(() =>
      scheduler.acceptPreparedBatch({
        segments: [
          {
            ...segment(1),
            transitionPauseMs: 1 as PlaybackTransitionPauseMs,
          },
        ],
        complete: true,
      }),
    ).toThrow("Adaptive buffer scheduler operation failed.");
  });

  it("accepts a spoken fragment with no recognized sentence boundary", () => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    const fragment = Object.freeze({
      ...segment(1),
      sentenceCount: 0,
    });

    prepare(scheduler, [fragment], true);

    expect(scheduler.observe()).toMatchObject({
      resourceSnapshot: {
        retainedNarrationSentences: 0,
        retainedPreparedSegments: 1,
      },
      nextAction: {
        kind: "synthesize",
        segmentId: fragment.segmentId,
      },
    });
  });

  it("projects immutable source ranges only while their FIFO units are eligible", () => {
    const clock = createManualClock(0);
    const scheduler = makeReadyScheduler(clock);
    const first = segment(1);
    const second = segment(2);
    prepare(scheduler, [first, second], true);
    synthesize(scheduler, ownedUnit(first.segmentId, 16_000));

    expect(scheduler.currentPlaybackUnit()).toMatchObject({
      sequence: first.sequence,
      sourceRange: first.sourceRange,
      metadata: {
        ...IDENTITY,
        segmentId: first.segmentId,
      },
    });
    expect(Object.isFrozen(scheduler.currentPlaybackUnit()?.sourceRange)).toBe(
      true,
    );
    expect(JSON.stringify(scheduler.observe())).not.toContain("sourceRange");

    scheduler.invalidate();

    expect(scheduler.currentPlaybackUnit()).toBeUndefined();
    expect(JSON.stringify(scheduler.observe())).not.toContain("sourceRange");
  });

  it("NOV17 records the initial lead and exact buffering transitions without polling", () => {
    const clock = createManualClock(0);
    const scheduler = makeReadyScheduler(clock);
    const first = segment(1);
    const segments = [
      first,
      segment(2),
      segment(3),
      segment(4),
      segment(5),
      segment(6),
    ];
    prepare(scheduler, segments, true);
    synthesize(scheduler, ownedUnit(first.segmentId, 15_000));
    expect(scheduler.observe()).toMatchObject({ initialPlaybackLeadMs: null });
    scheduler.activateCurrentPlaybackRate();
    renderWhilePlaying(scheduler, sampleFramesFromPlayableMilliseconds(15_000));
    clock.advanceBy(32);
    for (const prepared of segments.slice(1, 5)) {
      synthesize(scheduler, ownedUnit(prepared.segmentId, 750));
    }
    clock.advanceBy(100);
    expect(scheduler.observe()).toMatchObject({
      playbackState: "playing",
      bufferingMs: 132,
      activeRefillIndex: 1,
      initialPlaybackLeadMs: 15_000,
    });
    renderWhilePlaying(scheduler, sampleFramesFromPlayableMilliseconds(3_000));
    expect(scheduler.observe().lastCompletedRefill).toEqual({
      index: 1,
      elapsedMs: 132,
    });
    clock.advanceBy(20);
    scheduler.pausePlayback();
    clock.advanceBy(500);
    synthesize(scheduler, ownedUnit(segments[5]!.segmentId, 1_000));
    expect(scheduler.observe()).toMatchObject({ bufferingMs: 152 });
    scheduler.resumePlayback();
    renderWhilePlaying(scheduler, sampleFramesFromPlayableMilliseconds(1_000));
    clock.advanceBy(100);
    expect(scheduler.observe()).toMatchObject({
      playbackState: "complete",
      bufferingMs: 152,
      initialPlaybackLeadMs: 15_000,
    });
  });

  it("starts playback only from contiguous complete units and fills toward the reserve", () => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    prepare(scheduler, [segment(1), segment(2), segment(3)]);

    const first = ownedUnit(segment(1).segmentId, 1_280);
    synthesize(scheduler, first);
    expect(scheduler.observe()).toMatchObject({
      playbackState: "preparing",
      playableDurationMs: 1_280,
      targetBufferMs: 3_000,
    });

    const second = ownedUnit(segment(2).segmentId, 1_880);
    synthesize(scheduler, second);
    expect(scheduler.observe()).toMatchObject({
      playbackState: "playing",
      playableDurationMs: 3_160,
      targetBufferMs: 15_000,
      nextAction: {
        kind: "synthesize",
        segmentId: segment(3).segmentId,
      },
    });
    expect(first.releaseCount).toBe(0);
    expect(second.releaseCount).toBe(0);
    expect(scheduler.currentPlaybackUnit()).toMatchObject({
      sequence: 0,
      metadata: { segmentId: segment(1).segmentId },
      consumedSampleFrames: 0,
    });

    expect(
      renderWhilePlaying(scheduler, first.metadata.sampleCountSamples),
    ).toBe(first.metadata.sampleCountSamples);
    expect(first.releaseCount).toBe(1);
    expect(second.releaseCount).toBe(0);
    expect(scheduler.currentPlaybackUnit()).toMatchObject({
      sequence: 1,
      metadata: { segmentId: segment(2).segmentId },
      consumedSampleFrames: 0,
    });
    assertWithinAuthority(scheduler.observe());
  });

  it("continues bounded generation while playback alone is paused", () => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    prepare(scheduler, [segment(1), segment(2), segment(3), segment(4)]);

    synthesize(scheduler, ownedUnit(segment(1).segmentId, 4_000));
    expect(scheduler.observe().playbackState).toBe("playing");
    scheduler.pausePlayback();
    expect(scheduler.observe()).toMatchObject({
      playbackState: "paused",
      targetBufferMs: 15_000,
      nextAction: {
        kind: "synthesize",
        segmentId: segment(2).segmentId,
      },
    });

    synthesize(scheduler, ownedUnit(segment(2).segmentId, 4_000));
    synthesize(scheduler, ownedUnit(segment(3).segmentId, 4_000));
    synthesize(scheduler, ownedUnit(segment(4).segmentId, 4_000));
    expect(scheduler.observe()).toMatchObject({
      playbackState: "paused",
      playableDurationMs: 16_000,
      nextAction: { kind: "none", reason: "backpressure" },
    });

    scheduler.resumePlayback();
    expect(scheduler.observe().playbackState).toBe("playing");
  });

  it("requests whole units strictly below 15 seconds and warns only at or below two seconds", () => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    prepare(scheduler, [segment(1), segment(2), segment(3)]);
    const first = ownedUnit(segment(1).segmentId, 20_000);
    synthesize(scheduler, first);
    renderWhilePlaying(scheduler, 120_000);
    expect(scheduler.observe()).toMatchObject({
      effectiveListeningDurationMs: 15_000,
      nextAction: { kind: "none", reason: "backpressure" },
    });
    renderWhilePlaying(scheduler, 1);
    expect(scheduler.observe().nextAction).toEqual({
      kind: "synthesize",
      segmentId: segment(2).segmentId,
    });
    const second = ownedUnit(segment(2).segmentId, 20_000);
    synthesize(scheduler, second);
    expect(scheduler.observe()).toMatchObject({
      effectiveListeningDurationMs: 34_999,
      nextAction: { kind: "none", reason: "backpressure" },
    });
    renderWhilePlaying(scheduler, 359_999);
    expect(first.releaseCount).toBe(1);
    renderWhilePlaying(scheduler, 431_999);
    expect(scheduler.observe().lowBuffer).toBe(false);
    renderWhilePlaying(scheduler, 1);
    expect(scheduler.observe()).toMatchObject({
      lowBuffer: true,
      playbackState: "playing",
    });
    scheduler.invalidate();
    scheduler.releaseDiscardedAudioUnits(1);
    expect(second.releaseCount).toBe(1);
  });

  it("starts a shorter complete remaining range", () => {
    const shortScheduler = makeReadyScheduler(createManualClock(0));
    prepare(shortScheduler, [segment(4), segment(5)], true);
    synthesize(shortScheduler, ownedUnit(segment(4).segmentId, 1_000));
    expect(shortScheduler.observe().playbackState).toBe("preparing");
    synthesize(shortScheduler, ownedUnit(segment(5).segmentId, 1_000));
    expect(shortScheduler.observe()).toMatchObject({
      playbackState: "playing",
      playableDurationMs: 2_000,
      rangeComplete: true,
    });
    renderWhilePlaying(
      shortScheduler,
      sampleFramesFromPlayableMilliseconds(2_000),
    );
    expect(shortScheduler.observe()).toMatchObject({
      playbackState: "complete",
      playableDurationMs: 0,
    });
  });

  it("five-pass 3.2 rechecks startup lead before allocating the first unit", () => {
    const scheduler = makeReadyScheduler(createManualClock(0), 75);
    const segments = [segment(1), segment(2), segment(3), segment(4)];
    prepare(scheduler, segments);
    const units = segments.map(({ segmentId }) => ownedUnit(segmentId, 750));
    try {
      for (const unit of units.slice(0, 3)) synthesize(scheduler, unit);
      expect(scheduler.observe()).toMatchObject({
        playbackState: "playing",
        playableDurationMs: 2_250,
        effectiveListeningDurationMs: 3_000,
        playbackRateState: { activeRatePercent: null },
      });

      scheduler.selectPlaybackRatePercent(100);
      expect(scheduler.observe()).toMatchObject({
        playbackState: "preparing",
        playableDurationMs: 2_250,
        effectiveListeningDurationMs: 2_250,
        retainedAudioUnitCount: 3,
        nextAction: { kind: "synthesize", segmentId: segments[3]!.segmentId },
      });
      synthesize(scheduler, units[3]!);
      expect(scheduler.observe().playbackState).toBe("playing");
      expect(scheduler.activateCurrentPlaybackRate()).toBe(100);
      renderWhilePlaying(scheduler, 1);
      expect(scheduler.observe().playbackState).toBe("playing");
    } finally {
      scheduler.invalidate();
      scheduler.releaseDiscardedAudioUnits(4);
    }
  });

  it("applies exact 30-minute reservation backpressure across every audio dimension", () => {
    const oneReservation = ADAPTIVE_BUFFER_AUTHORITY_V1.audioLimits;
    const beforeExactSaturation: AdaptiveBufferResourceSnapshot = {
      ...emptyResources(),
      audioSampleFrames:
        oneReservation.maximumSampleFrames -
        oneReservation.serviceUnitReservationSampleFrames,
      audioPayloadBytes:
        oneReservation.maximumPayloadBytes -
        oneReservation.serviceUnitReservationPayloadBytes,
      completeAudioUnits: 89,
      audioMetadataEntries: 89,
    };
    const exactSaturation: AdaptiveBufferResourceSnapshot = {
      ...emptyResources(),
      audioSampleFrames: oneReservation.maximumSampleFrames,
      audioPayloadBytes: oneReservation.maximumPayloadBytes,
      completeAudioUnits: 90,
      audioMetadataEntries: 90,
    };

    expect(canReserveAdaptiveBufferServiceUnit(beforeExactSaturation)).toBe(
      true,
    );
    expect(canReserveAdaptiveBufferServiceUnit(exactSaturation)).toBe(false);
    expect(evaluateAdaptiveBufferResources(exactSaturation)).toEqual({
      accepted: true,
    });
  });

  it("makes queued units stale before cancellation and releases owners in bounded turns", () => {
    const clock = createManualClock(0);
    const scheduler = makeReadyScheduler(clock);
    prepare(scheduler, [segment(1), segment(2), segment(3)]);
    const first = ownedUnit(segment(1).segmentId, 8_000);
    const second = ownedUnit(segment(2).segmentId, 6_000);
    synthesize(scheduler, first);
    synthesize(scheduler, second);
    const activeSegmentId = scheduler.beginSynthesis();
    const late = ownedUnit(activeSegmentId, 8_000);

    expect(scheduler.invalidate()).toBe("cancel");
    expect(scheduler.observe()).toMatchObject({
      serviceState: "cancelling",
      playbackState: "stopped",
      playableDurationMs: 0,
      retainedAudioUnitCount: 2,
      discardedAudioUnitCount: 2,
      nextAction: { kind: "none", reason: "invalidated" },
    });
    expect(first.releaseCount).toBe(0);
    expect(second.releaseCount).toBe(0);
    expect(scheduler.acceptCompletedUnit(late)).toBe("stale");
    expect(late.releaseCount).toBe(1);
    expect(scheduler.releaseDiscardedAudioUnits(1)).toBe(1);
    expect(first.releaseCount).toBe(1);
    expect(second.releaseCount).toBe(0);
    expect(scheduler.releaseDiscardedAudioUnits(1)).toBe(0);
    expect(second.releaseCount).toBe(1);
    expect(scheduler.observe().resourceSnapshot).toEqual(emptyResources());

    scheduler.settleServiceStop();
    expect(scheduler.observe().serviceState).toBe("stopped");
  });

  it("releases an invalid active completion once and removes its reservation", () => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    prepare(scheduler, [segment(1)]);
    const segmentId = scheduler.beginSynthesis();
    const invalid = ownedUnit(segmentId, 1_000, IDENTITY, 4);

    expect(scheduler.acceptCompletedUnit(invalid)).toBe("invalid");
    expect(invalid.releaseCount).toBe(1);
    expect(scheduler.observe()).toMatchObject({
      serviceState: "failed",
      playbackState: "failed",
      playableDurationMs: 0,
      retainedAudioUnitCount: 0,
      resourceSnapshot: {
        audioSampleFrames: 0,
        audioPayloadBytes: 0,
        completeAudioUnits: 0,
        audioMetadataEntries: 0,
        activeSyntheses: 0,
      },
    });
  });

  it("rejects non-finite PCM without making it playable", () => {
    const scheduler = makeReadyScheduler(createManualClock(0));
    prepare(scheduler, [segment(1)]);
    const segmentId = scheduler.beginSynthesis();
    const invalid = ownedUnit(segmentId, 1_000);
    new DataView(invalid.payload.buffer).setFloat32(0, Number.NaN, true);

    expect(scheduler.acceptCompletedUnit(invalid)).toBe("invalid");
    expect(invalid.releaseCount).toBe(1);
    expect(scheduler.observe()).toMatchObject({
      playbackState: "failed",
      playableSampleFrames: 0,
      retainedAudioUnitCount: 0,
    });
  });

  it("requires an explicit stopped-to-started-to-prepared recovery before later synthesis", () => {
    const clock = createManualClock(500);
    const scheduler = makeReadyScheduler(clock);
    prepare(scheduler, [segment(1)]);
    scheduler.beginSynthesis();
    expect(scheduler.invalidate()).toBe("cancel");
    scheduler.settleServiceStop();

    expect(scheduler.observe()).toMatchObject({
      serviceState: "stopped",
      retainedAudioUnitCount: 0,
      resourceSnapshot: emptyResources(),
      nextAction: { kind: "none", reason: "invalidated" },
    });
    const replacement = new AdaptiveBufferScheduler(clock, {
      sessionId: "session:replacement",
      generationId: "generation:replacement",
    });
    expect(replacement.observe()).toMatchObject({
      observedAtMs: 500,
      serviceState: "stopped",
      nextAction: { kind: "start-service" },
    });
    replacement.beginServiceStart();
    expect(replacement.observe().nextAction).toEqual({
      kind: "none",
      reason: "service-transition",
    });
    replacement.markServiceStarted();
    expect(replacement.observe().nextAction).toEqual({
      kind: "prepare-service",
    });
    replacement.beginServicePrepare();
    expect(replacement.observe().nextAction).toEqual({
      kind: "none",
      reason: "service-transition",
    });
    replacement.markServiceReady();
    expect(replacement.observe()).toMatchObject({
      serviceState: "ready",
      nextAction: { kind: "prepare-narration" },
    });
  });

  it("continues through bursty completions and exposes low-water then failure", () => {
    const clock = createManualClock(0);
    const scheduler = makeReadyScheduler(clock);
    prepare(scheduler, [segment(1), segment(2), segment(3), segment(4)]);
    synthesize(scheduler, ownedUnit(segment(1).segmentId, 8_000));
    synthesize(scheduler, ownedUnit(segment(2).segmentId, 1_000));
    expect(scheduler.observe().playbackState).toBe("playing");

    clock.advanceBy(5_000);
    synthesize(scheduler, ownedUnit(segment(3).segmentId, 1_000));
    renderWhilePlaying(scheduler, sampleFramesFromPlayableMilliseconds(8_000));
    expect(scheduler.observe()).toMatchObject({
      playbackState: "playing",
      playableDurationMs: 2_000,
      lowBuffer: true,
    });

    clock.advanceBy(100);
    scheduler.beginSynthesis();
    scheduler.failActiveSynthesis();
    expect(scheduler.observe()).toMatchObject({
      serviceState: "failed",
      playbackState: "playing",
    });
    renderWhilePlaying(scheduler, sampleFramesFromPlayableMilliseconds(2_000));
    expect(scheduler.observe()).toMatchObject({
      serviceState: "failed",
      playbackState: "failed",
      playableDurationMs: 0,
    });
  });

  it("warns during slow synthesis and resumes rendered output after a full refill", () => {
    // Each second of synthesis supplies half a second of audio.
    const trace = runSyntheticTrace(2);
    const { clock, scheduler } = trace;
    expect(trace.initialPlayableMs).toBe(3_000);
    expect(trace.playbackBeforeBufferingMs).toBe(6_000);
    expect(trace.lowWaterObserved).toBe(true);
    expect(trace.maximumObservedResourcesAccepted).toBe(true);
    expect(scheduler.observe()).toMatchObject({
      playbackState: "buffering",
      playableDurationMs: 0,
    });

    clock.advanceBy(5_999);
    expect(scheduler.observe()).toMatchObject({
      playbackState: "buffering",
      playableDurationMs: 2_750,
    });
    clock.advanceBy(1);
    expect(scheduler.observe().playableDurationMs).toBe(3_000);
    expect(renderWhilePlaying(scheduler, 1)).toBe(1);
    expect(scheduler.observe().lastCompletedRefill).toEqual({
      index: 1,
      elapsedMs: 6_000,
    });
  });

  it("keeps a faster-than-real-time trace supplied while bounded by the target", () => {
    const trace = runSyntheticTrace(0.5);

    expect(trace.playbackBeforeBufferingMs).toBe(120_000);
    expect(trace.scheduler.observe().playbackState).toBe("playing");
    expect(trace.maximumPlayableMs).toBeLessThanOrEqual(15_250);
    expect(trace.maximumObservedResourcesAccepted).toBe(true);
  });
});

interface TraceResult {
  readonly clock: ManualClock;
  readonly scheduler: AdaptiveBufferScheduler;
  readonly initialPlayableMs: number;
  readonly playbackBeforeBufferingMs: number;
  readonly lowWaterObserved: boolean;
  readonly maximumPlayableMs: number;
  readonly maximumObservedResourcesAccepted: boolean;
}

function runSyntheticTrace(rtf: number): TraceResult {
  const clock = createManualClock(0);
  const scheduler = makeReadyScheduler(clock);
  let nextSegment = 1;
  let lowWaterObserved = false;
  let maximumPlayableMs = 0;
  let maximumObservedResourcesAccepted = true;
  let scheduledCompletion = false;

  const observe = () => {
    const observation = scheduler.observe();
    lowWaterObserved ||=
      observation.playbackState === "playing" && observation.lowBuffer;
    maximumPlayableMs = Math.max(
      maximumPlayableMs,
      observation.playableDurationMs,
    );
    maximumObservedResourcesAccepted &&= evaluateAdaptiveBufferResources(
      observation.resourceSnapshot,
    ).accepted;
    return observation;
  };

  const drive = () => {
    let action = observe().nextAction;
    if (action.kind === "prepare-narration") {
      const segments = Array.from({ length: 16 }, () => segment(nextSegment++));
      prepare(scheduler, segments);
      action = observe().nextAction;
    }
    if (action.kind === "synthesize" && !scheduledCompletion) {
      const segmentId = scheduler.beginSynthesis();
      scheduledCompletion = true;
      clock.schedule(Math.round(rtf * TRACE_UNIT_MS), () => {
        scheduledCompletion = false;
        expect(
          scheduler.acceptCompletedUnit(ownedUnit(segmentId, TRACE_UNIT_MS)),
        ).toBe("accepted");
        drive();
      });
    }
  };

  drive();
  while (observe().playbackState !== "playing") {
    clock.advanceBy(1);
  }
  const initialPlayableMs = observe().playableDurationMs;
  let playbackBeforeBufferingMs = 0;
  while (
    playbackBeforeBufferingMs < 120_000 &&
    observe().playbackState === "playing"
  ) {
    clock.advanceBy(1_000);
    if (observe().playbackState === "playing") {
      renderWhilePlaying(
        scheduler,
        sampleFramesFromPlayableMilliseconds(1_000),
      );
      playbackBeforeBufferingMs += 1_000;
      drive();
    }
  }
  return Object.freeze({
    clock,
    scheduler,
    initialPlayableMs,
    playbackBeforeBufferingMs,
    lowWaterObserved,
    maximumPlayableMs,
    maximumObservedResourcesAccepted,
  });
}
