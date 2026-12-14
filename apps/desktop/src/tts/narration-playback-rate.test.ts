// @vitest-environment node

import { describe, expect, it } from "vitest";

import { ADAPTIVE_BUFFER_AUTHORITY_V1 } from "./adaptive-buffer-authority";
import {
  activateNarrationPlaybackRateAtBoundaryV3,
  effectiveListeningMillisecondsFromSampleFramesV3,
  initialNarrationPlaybackRateStateV3,
  isNarrationPlaybackRatePercentV3,
  minimumSourceSampleFramesForEffectiveListeningMillisecondsV3,
  narrationPlaybackRateForPercentV3,
  NARRATION_PLAYBACK_RATES_V3,
  selectNarrationPlaybackRateV3,
  type NarrationPlaybackRatePercentV3,
} from "./narration-playback-rate";

const RATE_EXPECTATIONS: ReadonlyArray<
  readonly [
    percent: NarrationPlaybackRatePercentV3,
    label: string,
    quickStartSourceFrames: number,
    maximumEffectiveListeningMs: number,
  ]
> = [
  [100, "1.00x", 360_000, 1_800_000],
  [95, "0.95x", 342_000, 1_894_736],
  [90, "0.90x", 324_000, 2_000_000],
  [85, "0.85x", 306_000, 2_117_647],
  [80, "0.80x", 288_000, 2_250_000],
  [75, "0.75x", 270_000, 2_400_000],
];

describe("narration playback rate", () => {
  it("freezes the six existing exact rates and arithmetic", () => {
    expect(NARRATION_PLAYBACK_RATES_V3.map((rate) => rate.percent)).toEqual([
      100, 95, 90, 85, 80, 75,
    ]);
    expect(Object.isFrozen(NARRATION_PLAYBACK_RATES_V3)).toBe(true);

    for (const [
      percent,
      label,
      quickStartSourceFrames,
      maximumEffectiveListeningMs,
    ] of RATE_EXPECTATIONS) {
      expect(isNarrationPlaybackRatePercentV3(percent)).toBe(true);
      const rate = narrationPlaybackRateForPercentV3(percent);
      expect(Object.isFrozen(rate)).toBe(true);
      expect(rate).toEqual({
        percent,
        label,
        numerator: percent,
        denominator: 100,
      });
      expect(
        minimumSourceSampleFramesForEffectiveListeningMillisecondsV3(
          15_000,
          percent,
        ),
      ).toBe(quickStartSourceFrames);
      expect(
        effectiveListeningMillisecondsFromSampleFramesV3(
          quickStartSourceFrames - 1,
          percent,
        ),
      ).toBe(14_999);
      expect(
        effectiveListeningMillisecondsFromSampleFramesV3(
          quickStartSourceFrames,
          percent,
        ),
      ).toBe(15_000);
      expect(
        effectiveListeningMillisecondsFromSampleFramesV3(
          ADAPTIVE_BUFFER_AUTHORITY_V1.audioLimits.maximumSampleFrames,
          percent,
        ),
      ).toBe(maximumEffectiveListeningMs);
    }

    // One millisecond at 95% needs 22.8 source frames, rounded up.
    expect(
      minimumSourceSampleFramesForEffectiveListeningMillisecondsV3(1, 95),
    ).toBe(23);
  });

  it("rejects unsupported rates and out-of-bounds frames and durations", () => {
    for (const invalid of [
      undefined,
      null,
      "95",
      0,
      50,
      70,
      74,
      75.5,
      105,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ]) {
      expect(isNarrationPlaybackRatePercentV3(invalid)).toBe(false);
      expect(() => narrationPlaybackRateForPercentV3(invalid)).toThrow(
        RangeError,
      );
    }
    for (const invalid of [
      -1,
      0.5,
      43_200_001,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ]) {
      expect(() =>
        effectiveListeningMillisecondsFromSampleFramesV3(invalid, 100),
      ).toThrow(RangeError);
    }
    for (const invalid of [0, 0.5, 1_800_001, Number.NaN]) {
      expect(() =>
        minimumSourceSampleFramesForEffectiveListeningMillisecondsV3(
          invalid,
          100,
        ),
      ).toThrow(RangeError);
    }
  });

  it("keeps the active unit immutable and applies only the latest pending value", () => {
    const initial = initialNarrationPlaybackRateStateV3();
    const selected85 = selectNarrationPlaybackRateV3(initial, 85);
    const firstActive = activateNarrationPlaybackRateAtBoundaryV3(
      selected85,
      "initial-unit-start",
    );
    const selected80 = selectNarrationPlaybackRateV3(firstActive, 80);
    const selected75 = selectNarrationPlaybackRateV3(selected80, 75);

    expect(selected75).toEqual({
      selectedRatePercent: 75,
      activeRatePercent: 85,
      pendingRatePercent: 75,
    });

    const successor = activateNarrationPlaybackRateAtBoundaryV3(
      selected75,
      "after-complete-unit-ended-before-successor-start",
    );
    expect(successor).toEqual({
      selectedRatePercent: 75,
      activeRatePercent: 75,
      pendingRatePercent: null,
    });
  });

  it("rejects mid-unit activation and impossible boundary order", () => {
    expect(() =>
      activateNarrationPlaybackRateAtBoundaryV3(
        initialNarrationPlaybackRateStateV3(),
        "after-complete-unit-ended-before-successor-start",
      ),
    ).toThrow(RangeError);
    const state = activateNarrationPlaybackRateAtBoundaryV3(
      selectNarrationPlaybackRateV3(initialNarrationPlaybackRateStateV3(), 90),
      "initial-unit-start",
    );
    const pending = selectNarrationPlaybackRateV3(state, 80);

    expect(() =>
      activateNarrationPlaybackRateAtBoundaryV3(pending, "mid-unit"),
    ).toThrow(RangeError);
    expect(() =>
      activateNarrationPlaybackRateAtBoundaryV3(pending, "initial-unit-start"),
    ).toThrow(RangeError);
    expect(pending.activeRatePercent).toBe(90);
  });

  it("cancels a pending change when the latest selection returns to the active rate", () => {
    const active = activateNarrationPlaybackRateAtBoundaryV3(
      initialNarrationPlaybackRateStateV3(),
      "initial-unit-start",
    );
    const pending = selectNarrationPlaybackRateV3(active, 75);
    const restored = selectNarrationPlaybackRateV3(pending, 100);

    expect(restored).toEqual({
      selectedRatePercent: 100,
      activeRatePercent: 100,
      pendingRatePercent: null,
    });
  });
});
