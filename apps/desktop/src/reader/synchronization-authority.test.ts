import { describe, expect, it } from "vitest";

import {
  SYNCHRONIZATION_AUTHORITY_V1,
  synchronizationFollowGeometry,
} from "./synchronization-authority";

describe("synchronization authority v1", () => {
  it("freezes segment-level timing, interaction, progress, and persistence policy", () => {
    expect(SYNCHRONIZATION_AUTHORITY_V1).toEqual({
      authorityVersion: 1,
      timing: {
        granularity: "prepared-segment-source-range",
        wordTiming: "unsupported",
        insideSegmentStart: "replay-containing-segment",
        previousNext: "stable-prepared-segment",
      },
      highlighting: {
        mechanism: "css-custom-highlight",
        name: "voxleaf-narration-active",
        mutation: "none",
      },
      following: {
        comfortInsetPx: 24,
        geometryUnavailable: "highlight-without-follow",
        scrollBehavior: "auto",
        focus: "preserve",
        visualSampling: "suspend-until-follow-settled",
      },
      manualNavigation: {
        passiveScroll: "inspect-without-replacing-narration",
        addressablePassage: "explicit-visible-locator-or-leaf",
        activePlayIntent: "preserve-until-explicit-target",
        pausedIntent: "preserve-until-explicit-target",
      },
      observation: {
        maximumProgressIntervalMs: 250,
        exactTransitions: ["segment-started", "segment-completed"],
      },
      persistence: {
        segmentStarted: "segment-start",
        segmentCompleted: "segment-end",
        interruption: "latest-heard-checkpoint",
        midSegmentRestore: "segment-start",
        periodicWrites: "prohibited",
      },
      invalidation: {
        ordering: [
          "replace-work-identity",
          "stop-playback",
          "abort-preparation",
          "release-queued-units",
          "contain-active-synthesis",
          "settle-target",
          "restart-if-authorized",
        ],
      },
      boundaries: {
        sharedSchemaChange: false,
        ttsProtocolChange: false,
        narrationSegmentationChange: false,
      },
    });
    expect(Object.isFrozen(SYNCHRONIZATION_AUTHORITY_V1)).toBe(true);
    expect(Object.isFrozen(SYNCHRONIZATION_AUTHORITY_V1.timing)).toBe(true);
    expect(
      Object.isFrozen(SYNCHRONIZATION_AUTHORITY_V1.invalidation.ordering),
    ).toBe(true);
  });

  it("distinguishes a visible edge from a range outside the viewport", () => {
    const viewport = { top: 0, bottom: 720 };
    expect(
      synchronizationFollowGeometry(viewport, { top: -40, bottom: 23 }),
    ).toEqual({ scrollBy: -64, visible: true });
    expect(
      synchronizationFollowGeometry(viewport, { top: 697, bottom: 710 }),
    ).toEqual({ scrollBy: 673, visible: true });
    expect(
      synchronizationFollowGeometry(viewport, { top: 720, bottom: 730 }),
    ).toEqual({ scrollBy: 696, visible: false });
  });

  it("rejects empty viewports and malformed geometry", () => {
    const range = { top: 0, bottom: 1 };
    expect(
      synchronizationFollowGeometry({ top: 0, bottom: 0 }, range),
    ).toBeUndefined();
    expect(
      synchronizationFollowGeometry({ top: Number.NaN, bottom: 720 }, range),
    ).toBeUndefined();
    expect(
      synchronizationFollowGeometry(range, { top: 2, bottom: 1 }),
    ).toBeUndefined();
  });
});
