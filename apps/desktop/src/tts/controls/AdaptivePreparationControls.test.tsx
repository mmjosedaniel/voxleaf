import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { AdaptiveBufferResourceSnapshot } from "../adaptive-buffer-authority";
import type { AdaptiveBufferSchedulerObservation } from "../adaptive-buffer-scheduler";
import { createAdaptivePreparationUiState } from "../adaptive-preparation";
import { AdaptivePreparationControls } from "./AdaptivePreparationControls";

afterEach(cleanup);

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

function observation(
  changes: Partial<AdaptiveBufferSchedulerObservation> = {},
): AdaptiveBufferSchedulerObservation {
  return Object.freeze({
    observedAtMs: 0,
    serviceState: "ready",
    playbackState: "preparing",
    playableSampleFrames: 120_000,
    playableDurationMs: 5_000,
    effectiveListeningDurationMs: 5_000,
    initialPlaybackLeadMs: null,
    bufferingMs: 0,
    activeRefillIndex: undefined,
    lastCompletedRefill: undefined,
    playbackRateState: Object.freeze({
      selectedRatePercent: 100,
      activeRatePercent: null,
      pendingRatePercent: null,
    }),
    targetBufferMs: 60_000,
    lowBuffer: false,
    rangeComplete: false,
    pendingSegmentCount: 1,
    retainedAudioUnitCount: 1,
    discardedAudioUnitCount: 0,
    resourceSnapshot: Object.freeze(emptyResources()),
    nextAction: Object.freeze({
      kind: "synthesize",
      segmentId: "segment:synthetic-controls",
    }),
    ...changes,
  });
}

describe("adaptive preparation controls", () => {
  it.each([60_000, 120_000, 300_000, 600_000] as const)(
    "VF-0041 distinguishes the refill threshold from production target %s",
    (targetMs) => {
      const state = createAdaptivePreparationUiState({
        mode: { kind: "prepared", targetMs },
        scheduler: observation({
          playbackState: "buffering",
          targetBufferMs: targetMs,
        }),
      });
      render(<AdaptivePreparationControls state={state} />);
      expect(
        screen.getByText(
          new RegExp(
            `Resumes at 1 minute\\. Production target: ${targetMs / 60_000} minute`,
          ),
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent(
        "5 seconds of 1 minute ready",
      );
      expect(state.targetMs).toBe(targetMs);
    },
  );
  it.each([
    [59_999, "59 seconds"],
    [60_000, "1 minute"],
    [61_000, "1 minute 1 second"],
    [119_999, "1 minute 59 seconds"],
    [120_000, "2 minutes"],
  ] as const)(
    "SFA-05 reports only loaded whole seconds at %i ms",
    (readyMs, label) => {
      const state = createAdaptivePreparationUiState({
        mode: { kind: "prepared", targetMs: 120_000 },
        scheduler: observation({
          targetBufferMs: 120_000,
          playableSampleFrames: readyMs * 24,
          playableDurationMs: readyMs,
          effectiveListeningDurationMs: readyMs,
        }),
        estimatedWaitMs: 61_000,
      });
      render(<AdaptivePreparationControls state={state} />);
      expect(screen.getByRole("status")).toHaveTextContent(
        `Preparing audio — ${label} of 2 minutes ready. Estimated wait: about 2 minutes.`,
      );
      expect(
        screen.getByText(
          `Playable audio loaded: ${label} ready at 1.00×. Starts at 2 minutes.`,
        ),
      ).toBeInTheDocument();
    },
  );

  it("B01 reports capacity with truthful loaded and requested duration", () => {
    const state = createAdaptivePreparationUiState({
      mode: { kind: "prepared", targetMs: 600_000 },
      scheduler: observation({
        targetBufferMs: 600_000,
        canPlayAvailableAudio: true,
        nextAction: { kind: "none", reason: "backpressure" },
      }),
    });
    render(<AdaptivePreparationControls state={state} />);
    expect(
      screen.getByText(/5 seconds of 10 minutes ready/),
    ).toBeInTheDocument();
  });

  it("announces preparation progress and completion in the same live region", () => {
    const state = createAdaptivePreparationUiState({
      mode: { kind: "prepared", targetMs: 60_000 },
      scheduler: observation(),
    });
    const { rerender } = render(
      <AdaptivePreparationControls startHint="Checking local narration." />,
    );
    expect(screen.getByText("Checking local narration.")).toHaveAttribute(
      "aria-live",
      "polite",
    );
    rerender(<AdaptivePreparationControls state={state} />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Preparing audio — 5 seconds of 1 minute ready. Calculating preparation time…",
    );
    expect(
      screen.getByText(
        "Playable audio loaded: 5 seconds ready at 1.00×. Starts at 1 minute.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-atomic", "true");
    const region = screen.getByRole("region", { name: "Narration details" });
    expect(region).toHaveAttribute("aria-busy", "true");
    rerender(
      <AdaptivePreparationControls
        state={createAdaptivePreparationUiState({
          mode: state.mode,
          scheduler: observation({
            playbackState: "complete",
            playableSampleFrames: 0,
            playableDurationMs: 0,
            effectiveListeningDurationMs: 0,
            rangeComplete: true,
            pendingSegmentCount: 0,
            nextAction: { kind: "none", reason: "complete" },
          }),
        })}
      />,
    );
    expect(region).toHaveAttribute("aria-busy", "false");
    expect(status).toHaveTextContent("Playback is complete.");
  });

  it("distinguishes low audio, planned waits, buffering, and paused preparation", () => {
    const { rerender } = render(
      <AdaptivePreparationControls
        state={createAdaptivePreparationUiState({
          mode: { kind: "quick" },
          scheduler: observation({
            playbackState: "playing",
            lowBuffer: true,
          }),
          intentionalBoundaryWait: true,
          estimatedWaitMs: 9_000,
        })}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Brief pause between narration passages.",
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Audio is running low.",
    );

    rerender(
      <AdaptivePreparationControls
        state={createAdaptivePreparationUiState({
          mode: { kind: "quick" },
          scheduler: observation({
            playbackState: "buffering",
            playableSampleFrames: 0,
            playableDurationMs: 0,
            effectiveListeningDurationMs: 0,
          }),
          estimatedWaitMs: 21_000,
        })}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Playback paused while VoxLeaf generates more audio",
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Estimated wait: about 21 seconds.",
    );

    rerender(
      <AdaptivePreparationControls
        state={createAdaptivePreparationUiState({
          mode: { kind: "prepared", targetMs: 120_000 },
          scheduler: observation({
            playbackState: "paused",
            targetBufferMs: 120_000,
          }),
        })}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Playback paused. Preparing up to 2 minutes of audio.",
    );
  });
});
