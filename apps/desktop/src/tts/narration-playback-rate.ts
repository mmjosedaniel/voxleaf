import {
  ADAPTIVE_BUFFER_AUTHORITY_V1,
  playableMillisecondsFromSampleFrames,
} from "./adaptive-buffer-authority";

export type NarrationPlaybackRatePercentV3 = 100 | 95 | 90 | 85 | 80 | 75;

export interface NarrationPlaybackRateAuthorityV3 {
  readonly percent: NarrationPlaybackRatePercentV3;
  readonly label: string;
  readonly numerator: NarrationPlaybackRatePercentV3;
  readonly denominator: 100;
}

export interface NarrationPlaybackRateStateV3 {
  readonly selectedRatePercent: NarrationPlaybackRatePercentV3;
  readonly activeRatePercent: NarrationPlaybackRatePercentV3 | null;
  readonly pendingRatePercent: NarrationPlaybackRatePercentV3 | null;
}

function playbackRate(
  percent: NarrationPlaybackRatePercentV3,
  label: string,
): NarrationPlaybackRateAuthorityV3 {
  return Object.freeze({
    percent,
    label,
    numerator: percent,
    denominator: 100,
  });
}

export const NARRATION_PLAYBACK_RATES_V3 = Object.freeze([
  playbackRate(100, "1.00x"),
  playbackRate(95, "0.95x"),
  playbackRate(90, "0.90x"),
  playbackRate(85, "0.85x"),
  playbackRate(80, "0.80x"),
  playbackRate(75, "0.75x"),
] as const);

export function isNarrationPlaybackRatePercentV3(
  value: unknown,
): value is NarrationPlaybackRatePercentV3 {
  return (
    typeof value === "number" &&
    NARRATION_PLAYBACK_RATES_V3.some((rate) => rate.percent === value)
  );
}

export function narrationPlaybackRateForPercentV3(
  value: unknown,
): NarrationPlaybackRateAuthorityV3 {
  const rate = NARRATION_PLAYBACK_RATES_V3.find(
    (candidate) => candidate.percent === value,
  );
  if (rate === undefined) {
    throw new RangeError("Unsupported v3 narration playback rate.");
  }
  return rate;
}

export function initialNarrationPlaybackRateStateV3(): NarrationPlaybackRateStateV3 {
  return Object.freeze({
    selectedRatePercent: 100,
    activeRatePercent: null,
    pendingRatePercent: null,
  });
}

export function selectNarrationPlaybackRateV3(
  state: NarrationPlaybackRateStateV3,
  value: unknown,
): NarrationPlaybackRateStateV3 {
  const selectedRate = narrationPlaybackRateForPercentV3(value).percent;
  const pendingRate =
    state.activeRatePercent === selectedRate ? null : selectedRate;
  return Object.freeze({
    selectedRatePercent: selectedRate,
    activeRatePercent: state.activeRatePercent,
    pendingRatePercent: pendingRate,
  });
}

export function activateNarrationPlaybackRateAtBoundaryV3(
  state: NarrationPlaybackRateStateV3,
  boundary: unknown,
): NarrationPlaybackRateStateV3 {
  const initialStart = boundary === "initial-unit-start";
  const successorStart =
    boundary === "after-complete-unit-ended-before-successor-start";
  if (
    (!initialStart && !successorStart) ||
    (initialStart && state.activeRatePercent !== null) ||
    (successorStart && state.activeRatePercent === null)
  ) {
    throw new RangeError("Unsupported v3 playback-rate activation boundary.");
  }

  return Object.freeze({
    selectedRatePercent: state.selectedRatePercent,
    activeRatePercent: state.pendingRatePercent ?? state.selectedRatePercent,
    pendingRatePercent: null,
  });
}

function assertBoundedSourceSampleFrames(sampleFrames: number): void {
  if (
    !Number.isSafeInteger(sampleFrames) ||
    sampleFrames < 0 ||
    sampleFrames > ADAPTIVE_BUFFER_AUTHORITY_V1.audioLimits.maximumSampleFrames
  ) {
    throw new RangeError("Invalid bounded source sample-frame count.");
  }
}

export function sourceMediaMillisecondsFromSampleFramesV3(
  sampleFrames: number,
): number {
  assertBoundedSourceSampleFrames(sampleFrames);
  return playableMillisecondsFromSampleFrames(sampleFrames);
}

interface PlaybackRateRatio {
  readonly numerator: number;
  readonly denominator: 100;
}

export function effectiveListeningMillisecondsAtRate(
  sampleFrames: number,
  rate: PlaybackRateRatio,
): number {
  assertBoundedSourceSampleFrames(sampleFrames);
  const sampleRateHz = ADAPTIVE_BUFFER_AUTHORITY_V1.audioFormat.sampleRateHz;
  return Math.floor(
    (sampleFrames * 1_000 * rate.denominator) / (sampleRateHz * rate.numerator),
  );
}

export function minimumSourceSampleFramesAtRate(
  effectiveListeningMilliseconds: number,
  rate: PlaybackRateRatio,
): number {
  const maximumEffectiveListeningMilliseconds =
    effectiveListeningMillisecondsAtRate(
      ADAPTIVE_BUFFER_AUTHORITY_V1.audioLimits.maximumSampleFrames,
      rate,
    );
  if (
    !Number.isSafeInteger(effectiveListeningMilliseconds) ||
    effectiveListeningMilliseconds <= 0 ||
    effectiveListeningMilliseconds > maximumEffectiveListeningMilliseconds
  ) {
    throw new RangeError("Invalid effective listening duration.");
  }
  const sampleRateHz = ADAPTIVE_BUFFER_AUTHORITY_V1.audioFormat.sampleRateHz;
  return Math.ceil(
    (effectiveListeningMilliseconds * sampleRateHz * rate.numerator) /
      (1_000 * rate.denominator),
  );
}

export function effectiveListeningMillisecondsFromSampleFramesV3(
  sampleFrames: number,
  playbackRatePercent: NarrationPlaybackRatePercentV3,
): number {
  return effectiveListeningMillisecondsAtRate(
    sampleFrames,
    narrationPlaybackRateForPercentV3(playbackRatePercent),
  );
}

export function minimumSourceSampleFramesForEffectiveListeningMillisecondsV3(
  effectiveListeningMilliseconds: number,
  playbackRatePercent: NarrationPlaybackRatePercentV3,
): number {
  return minimumSourceSampleFramesAtRate(
    effectiveListeningMilliseconds,
    narrationPlaybackRateForPercentV3(playbackRatePercent),
  );
}
