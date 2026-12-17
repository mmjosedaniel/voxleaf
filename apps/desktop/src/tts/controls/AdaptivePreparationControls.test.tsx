import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { AdaptiveBufferResourceSnapshot } from "../adaptive-buffer-authority";
import type { AdaptiveBufferSchedulerObservation } from "../adaptive-buffer-scheduler";
import { createAdaptivePreparationUiState } from "../adaptive-preparation";
import { compactAudioTime } from "./adaptive-preparation-presentation";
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
      expect(compactAudioTime(state, "en")).toBe(
        "5 s ready · resumes at 1 min",
      );
      expect(compactAudioTime(state, "es")).toBe(
        "Audio listo 5 s · reanuda con 1 min",
      );
    },
  );
  it("distinguishes startup, the playback goal and a complete short remainder", () => {
    const quick = { kind: "quick" } as const;
    const start = createAdaptivePreparationUiState({
      mode: quick,
      scheduler: observation({ targetBufferMs: 15_000 }),
    });
    expect(compactAudioTime(start, "es")).toBe(
      "Audio listo 5 s · inicio con 15 s",
    );
    const playing = createAdaptivePreparationUiState({
      mode: quick,
      scheduler: observation({
        playbackState: "playing",
        playableSampleFrames: 62_000 * 24,
        playableDurationMs: 62_000,
        effectiveListeningDurationMs: 62_000,
      }),
    });
    expect(compactAudioTime(playing, "en")).toBe(
      "1 min 2 s ready · goal 1 min ahead",
    );
    expect(compactAudioTime(playing, "es")).toBe(
      "Audio listo 1 min 2 s · meta 1 min",
    );
    const { rerender } = render(
      <AdaptivePreparationControls state={playing} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "The goal is to keep 1 minute of audio ready ahead of the voice.",
    );
    expect(screen.queryByText(/Active target/)).toBeNull();
    const end = createAdaptivePreparationUiState({
      mode: quick,
      scheduler: observation({ rangeComplete: true, pendingSegmentCount: 0 }),
    });
    expect(compactAudioTime(end, "en")).toBe("5 s left · all ready");
    expect(compactAudioTime(end, "es")).toBe("Quedan 5 s · todo listo");
    rerender(<AdaptivePreparationControls state={end} />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "All remaining audio is ready.",
    );
    expect(screen.queryByText(/Starts at|Calculating preparation/)).toBeNull();
  });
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

  it("keeps changing times out of the player’s live announcements", () => {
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
    expect(status).toHaveAttribute("aria-live", "off");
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
