import {
  ADAPTIVE_BUFFER_AUTHORITY_V1,
  PIPER_BUFFER_THRESHOLDS,
  playableMillisecondsFromSampleFrames,
} from "./adaptive-buffer-authority";
import type {
  AdaptiveBufferPlaybackState,
  AdaptiveBufferSchedulerObservation,
} from "./adaptive-buffer-scheduler";

export class AdaptivePreparationError extends Error {
  public readonly code = "invalid-ui-state";

  public constructor() {
    super("Adaptive preparation operation failed.");
    this.name = "AdaptivePreparationError";
  }
}

export type AdaptivePreparationUiPhase =
  | "buffering"
  | "complete"
  | "failed"
  | "intentional-wait"
  | "paused"
  | "playing"
  | "preparing"
  | "stopped";

export interface AdaptivePreparationUiState {
  readonly canPlayAvailableAudio?: boolean;
  readonly phase: AdaptivePreparationUiPhase;
  readonly readyMs: number;
  readonly targetMs: number;
  readonly lowBuffer: boolean;
  readonly resourceCeilingReached: boolean;
  readonly canPause: boolean;
  readonly canResume: boolean;
  readonly canStop: boolean;
  readonly volumePercent: number;
  readonly selectedPlaybackRatePercent: number;
  readonly activePlaybackRatePercent: number | null;
  readonly pendingPlaybackRatePercent: number | null;
  readonly hasUnfinishedAudioSection?: boolean;
}

export interface AdaptivePreparationUiInput {
  readonly scheduler: AdaptiveBufferSchedulerObservation;
  readonly intentionalBoundaryWait?: boolean;
  readonly volumePercent?: number;
  readonly hasUnfinishedAudioSection?: boolean;
}

function isResourceCeilingReached(
  observation: AdaptiveBufferSchedulerObservation,
): boolean {
  const resources = observation.resourceSnapshot;
  const audio = ADAPTIVE_BUFFER_AUTHORITY_V1.audioLimits;
  return (
    resources.audioSampleFrames >= audio.maximumSampleFrames ||
    resources.audioPayloadBytes >= audio.maximumPayloadBytes ||
    resources.completeAudioUnits >= audio.maximumCompleteUnits ||
    resources.audioMetadataEntries >= audio.maximumMetadataEntries
  );
}

function phaseFrom(
  playbackState: AdaptiveBufferPlaybackState,
  intentionalBoundaryWait: boolean,
): AdaptivePreparationUiPhase {
  return intentionalBoundaryWait && playbackState === "playing"
    ? "intentional-wait"
    : playbackState;
}

export function createAdaptivePreparationUiState(
  input: AdaptivePreparationUiInput,
): AdaptivePreparationUiState {
  const sourceReadyMs = playableMillisecondsFromSampleFrames(
    input.scheduler.playableSampleFrames,
  );
  const readyMs = input.scheduler.effectiveListeningDurationMs;
  const targetMs = input.scheduler.targetBufferMs;
  const volumePercent =
    input.volumePercent ??
    ADAPTIVE_BUFFER_AUTHORITY_V1.playback.defaultVolumePercent;
  if (
    !Number.isInteger(volumePercent) ||
    volumePercent <
      ADAPTIVE_BUFFER_AUTHORITY_V1.playback.minimumVolumePercent ||
    volumePercent >
      ADAPTIVE_BUFFER_AUTHORITY_V1.playback.maximumVolumePercent ||
    sourceReadyMs !== input.scheduler.playableDurationMs ||
    (targetMs !== PIPER_BUFFER_THRESHOLDS.playbackGateMs &&
      targetMs !== PIPER_BUFFER_THRESHOLDS.reserveMs)
  ) {
    throw new AdaptivePreparationError();
  }
  const phase = phaseFrom(
    input.scheduler.playbackState,
    input.intentionalBoundaryWait ?? false,
  );

  return Object.freeze({
    phase,
    readyMs,
    targetMs,
    lowBuffer: input.scheduler.lowBuffer,
    resourceCeilingReached: isResourceCeilingReached(input.scheduler),
    canPause: phase === "playing" || phase === "intentional-wait",
    canResume: phase === "paused",
    canPlayAvailableAudio: input.scheduler.canPlayAvailableAudio === true,
    canStop: !["complete", "failed", "stopped"].includes(phase),
    volumePercent,
    selectedPlaybackRatePercent:
      input.scheduler.playbackRateState.selectedRatePercent,
    activePlaybackRatePercent:
      input.scheduler.playbackRateState.activeRatePercent,
    pendingPlaybackRatePercent:
      input.scheduler.playbackRateState.pendingRatePercent,
    ...(input.hasUnfinishedAudioSection === undefined
      ? {}
      : { hasUnfinishedAudioSection: input.hasUnfinishedAudioSection }),
  });
}
