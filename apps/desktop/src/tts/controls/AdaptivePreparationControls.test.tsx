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
    playableSampleFrames: 48_000,
    playableDurationMs: 2_000,
    effectiveListeningDurationMs: 2_000,
    initialPlaybackLeadMs: null,
    bufferingMs: 0,
    activeRefillIndex: undefined,
    lastCompletedRefill: undefined,
    playbackRateState: Object.freeze({
      selectedRatePercent: 100,
      activeRatePercent: null,
      pendingRatePercent: null,
    }),
    targetBufferMs: 3_000,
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
  it("shows the recovery gate separately from estimated waiting time", () => {
    const state = createAdaptivePreparationUiState({
      scheduler: observation({ playbackState: "buffering" }),
      estimatedWaitMs: 1_200,
    });
    render(<AdaptivePreparationControls state={state} />);
    expect(screen.getByText(/Resumes at 3 seconds\./)).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent(
      "2 seconds of 3 seconds ready. Estimated wait: about 2 seconds.",
    );
    expect(compactAudioTime(state, "en")).toBe("2 s ready · resumes at 3 s");
    expect(compactAudioTime(state, "es")).toBe(
      "Audio listo 2 s · reanuda con 3 s",
    );
  });

  it("distinguishes startup, the playback goal and a complete short remainder", () => {
    const start = createAdaptivePreparationUiState({
      scheduler: observation(),
    });
    expect(compactAudioTime(start, "es")).toBe(
      "Audio listo 2 s · inicio con 3 s",
    );
    const playing = createAdaptivePreparationUiState({
      scheduler: observation({
        playbackState: "playing",
        targetBufferMs: 15_000,
        playableSampleFrames: 62_000 * 24,
        playableDurationMs: 62_000,
        effectiveListeningDurationMs: 62_000,
      }),
    });
    expect(compactAudioTime(playing, "en")).toBe(
      "1 min 2 s ready · goal 15 s ahead",
    );
    expect(compactAudioTime(playing, "es")).toBe(
      "Audio listo 1 min 2 s · meta 15 s",
    );
    const { rerender } = render(
      <AdaptivePreparationControls state={playing} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "The goal is to keep 15 seconds of audio ready ahead of the voice.",
    );
    expect(screen.queryByText(/Active target/)).toBeNull();
    const end = createAdaptivePreparationUiState({
      scheduler: observation({ rangeComplete: true, pendingSegmentCount: 0 }),
    });
    expect(compactAudioTime(end, "en")).toBe("2 s left · all ready");
    expect(compactAudioTime(end, "es")).toBe("Quedan 2 s · todo listo");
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
        scheduler: observation({
          playbackState: "playing",
          targetBufferMs: 15_000,
          playableSampleFrames: readyMs * 24,
          playableDurationMs: readyMs,
          effectiveListeningDurationMs: readyMs,
        }),
      });
      render(<AdaptivePreparationControls state={state} />);
      expect(
        screen.getByText(`Playable audio loaded: ${label} ready at 1.00×.`),
      ).toBeInTheDocument();
    },
  );

  it("B01 reports capacity with truthful loaded and requested duration", () => {
    const state = createAdaptivePreparationUiState({
      scheduler: observation({
        canPlayAvailableAudio: true,
        nextAction: { kind: "none", reason: "backpressure" },
      }),
    });
    render(<AdaptivePreparationControls state={state} />);
    expect(
      screen.getByText(/2 seconds of 3 seconds ready/),
    ).toBeInTheDocument();
  });

  it("keeps changing times out of the player’s live announcements", () => {
    const state = createAdaptivePreparationUiState({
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
      "Preparing audio — 2 seconds of 3 seconds ready. Calculating preparation time…",
    );
    expect(
      screen.getByText(
        "Playable audio loaded: 2 seconds ready at 1.00×. Starts at 3 seconds.",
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
          scheduler: observation({
            playbackState: "playing",
            targetBufferMs: 15_000,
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
          scheduler: observation({
            playbackState: "paused",
            targetBufferMs: 15_000,
          }),
        })}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Playback paused. Preparing audio with a goal of 15 seconds.",
    );
  });
});
