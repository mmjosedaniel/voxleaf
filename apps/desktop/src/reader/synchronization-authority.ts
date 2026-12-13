import { ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX } from "./active-visual-locator";

export const SYNCHRONIZATION_AUTHORITY_V1 = Object.freeze({
  authorityVersion: 1,
  timing: Object.freeze({
    granularity: "prepared-segment-source-range" as const,
    wordTiming: "unsupported" as const,
    insideSegmentStart: "replay-containing-segment" as const,
    previousNext: "stable-prepared-segment" as const,
  }),
  highlighting: Object.freeze({
    mechanism: "css-custom-highlight" as const,
    name: "voxleaf-narration-active",
    mutation: "none" as const,
  }),
  following: Object.freeze({
    comfortInsetPx: ACTIVE_VISUAL_LOCATOR_READING_LINE_INSET_PX,
    geometryUnavailable: "highlight-without-follow" as const,
    scrollBehavior: "auto" as const,
    focus: "preserve" as const,
    visualSampling: "suspend-until-follow-settled" as const,
  }),
  manualNavigation: Object.freeze({
    passiveScroll: "inspect-without-replacing-narration" as const,
    addressablePassage: "explicit-visible-locator-or-leaf" as const,
    activePlayIntent: "preserve-until-explicit-target" as const,
    pausedIntent: "preserve-until-explicit-target" as const,
  }),
  observation: Object.freeze({
    maximumProgressIntervalMs: 250,
    exactTransitions: Object.freeze([
      "segment-started",
      "segment-completed",
    ] as const),
  }),
  persistence: Object.freeze({
    segmentStarted: "segment-start" as const,
    segmentCompleted: "segment-end" as const,
    interruption: "latest-heard-checkpoint" as const,
    midSegmentRestore: "segment-start" as const,
    periodicWrites: "prohibited" as const,
  }),
  invalidation: Object.freeze({
    ordering: Object.freeze([
      "replace-work-identity",
      "stop-playback",
      "abort-preparation",
      "release-queued-units",
      "contain-active-synthesis",
      "settle-target",
      "restart-if-authorized",
    ] as const),
  }),
  boundaries: Object.freeze({
    sharedSchemaChange: false,
    ttsProtocolChange: false,
    narrationSegmentationChange: false,
  }),
});

export interface SynchronizationRect {
  readonly top: number;
  readonly bottom: number;
}

export function isFiniteSynchronizationRect(
  rect: SynchronizationRect | undefined,
): rect is SynchronizationRect {
  return (
    rect !== undefined &&
    Number.isFinite(rect.top) &&
    Number.isFinite(rect.bottom) &&
    rect.bottom >= rect.top
  );
}

export function synchronizationFollowGeometry(
  viewport: SynchronizationRect | undefined,
  audibleRange: SynchronizationRect | undefined,
): { readonly scrollBy: number; readonly visible: boolean } | undefined {
  if (
    !isFiniteSynchronizationRect(viewport) ||
    !isFiniteSynchronizationRect(audibleRange)
  ) {
    return undefined;
  }
  const height = viewport.bottom - viewport.top;
  if (height <= 0) return undefined;
  const inset = Math.min(
    SYNCHRONIZATION_AUTHORITY_V1.following.comfortInsetPx,
    Math.max(0, (height - 1) / 2),
  );
  const comfortTop = viewport.top + inset;
  const outside =
    audibleRange.bottom < comfortTop ||
    audibleRange.top > viewport.bottom - inset;
  return {
    scrollBy: outside ? audibleRange.top - comfortTop : 0,
    visible:
      audibleRange.bottom > viewport.top && audibleRange.top < viewport.bottom,
  };
}
