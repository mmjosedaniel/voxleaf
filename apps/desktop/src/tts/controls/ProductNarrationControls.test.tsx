import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProductNarrationControls } from "./ProductNarrationControls";
import type {
  ProductNarrationCoordinator,
  ProductNarrationSnapshot,
} from "../product-narration-coordinator";
import { INITIAL_OPERATIONAL_RECOVERY_SNAPSHOT_V1 } from "../operational-recovery";

afterEach(() => {
  cleanup();
});

function snapshot(): ProductNarrationSnapshot {
  return Object.freeze({
    availability: "available",
    profileId: "qwen3-tts-12hz-1-7b-customvoice-serena-cuda-bf16-v1",
    language: "es",
    selection: Object.freeze({ kind: "quick" }),
    startPreferenceStatus: "ready",
    canPersistStartPreference: true,
    playbackRatePercent: 100,
    playbackPreferenceStatus: "ready",
    canPersistPlaybackPreference: true,
    state: undefined,
    failure: undefined,
    preparationFailure: undefined,
    hasConfirmedRendering: false,
    metrics: Object.freeze({
      commandToAudibleMs: undefined,
      bufferingMs: 0,
      intentionalWaitMs: 0,
      playbackMs: 0,
      underrunCount: 0,
      acceptedAudioUnitCount: 0,
      acceptedAudioSampleFrames: 0,
      retainedAudioUnitCount: 2,
      discardedAudioUnitCount: 1,
    }),
    serviceState: "stopped",
    recovery: INITIAL_OPERATIONAL_RECOVERY_SNAPSHOT_V1,
    navigation: Object.freeze({
      playIntent: "playing",
      settling: false,
      canGoPrevious: true,
      canGoNext: true,
    }),
  });
}

describe("product narration controls", () => {
  it("VF-0153 announces a pending rate only while an unfinished section owns it", () => {
    let current: ProductNarrationSnapshot = {
      ...snapshot(),
      playbackRatePercent: 75,
      state: {
        mode: { kind: "quick" },
        phase: "buffering",
        readyMs: 0,
        targetMs: 60_000,
        estimatedWaitMs: undefined,
        lowBuffer: false,
        allRemainingAudioReady: false,
        resourceCeilingReached: false,
        pauseContinuesPreparation: false,
        canPlayAvailableAudio: false,
        canPause: false,
        canResume: false,
        canStop: true,
        volumePercent: 100,
        playbackRate: 0.75,
        selectedPlaybackRatePercent: 75,
        activePlaybackRatePercent: 100,
        pendingPlaybackRatePercent: 75,
      },
    };
    const coordinator = {
      observe: () => current,
      subscribe: () => () => undefined,
      checkAvailability: vi.fn(),
    } as unknown as ProductNarrationCoordinator;
    const subject = render(
      <ProductNarrationControls coordinator={coordinator} />,
    );
    expect(
      screen.queryByText(/will apply after the current audio section/),
    ).toBeNull();

    const pausedWithAudio = {
      ...current.state!,
      hasUnfinishedAudioSection: true,
      phase: "paused" as const,
      canResume: true,
    };
    current = { ...current, state: pausedWithAudio };
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(
      screen.getByText(/will apply after the current audio section/),
    ).toBeVisible();
  });

  it.each(["unavailable", "unsupported-version"] as const)(
    "RAF-03 compact speed exposes %s persistence feedback and clears it after success",
    (status) => {
      let current = {
        ...snapshot(),
        playbackRatePercent: 75 as const,
        playbackPreferenceStatus: status,
        canPersistPlaybackPreference: status !== "unsupported-version",
      } as ProductNarrationSnapshot;
      const coordinator = {
        observe: () => current,
        subscribe: () => () => undefined,
        checkAvailability: vi.fn(),
        setPlaybackRatePercent: vi.fn(),
      } as unknown as ProductNarrationCoordinator;
      const subject = render(
        <ProductNarrationControls coordinator={coordinator} />,
      );
      expect(
        screen.getByRole("combobox", { name: "Playback speed" }),
      ).toHaveValue("75");
      expect(screen.getByRole("status")).toHaveTextContent(
        status === "unavailable"
          ? "Playback speed could not be saved"
          : "Playback speed preferences use a newer version",
      );
      if (status === "unsupported-version")
        expect(
          screen.getByRole("combobox", { name: "Playback speed" }),
        ).toBeDisabled();
      current = {
        ...current,
        playbackPreferenceStatus: "ready",
        canPersistPlaybackPreference: true,
      };
      subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
      expect(screen.queryByRole("status")).toBeNull();
    },
  );
  it("PSC-01 disables Resume until paused navigation settles", () => {
    let current: ProductNarrationSnapshot = {
      ...snapshot(),
      profileId: "chatterbox-multilingual-v3-cuda-bf16-default-v4",
      availability: "checking",
      serviceState: "ready",
      navigation: {
        ...snapshot().navigation,
        playIntent: "paused",
        resumeRequiresStart: false,
      },
      state: {
        mode: { kind: "quick" },
        phase: "paused",
        readyMs: 0,
        targetMs: 15_000,
        estimatedWaitMs: undefined,
        lowBuffer: false,
        allRemainingAudioReady: false,
        resourceCeilingReached: false,
        pauseContinuesPreparation: false,
        canPlayAvailableAudio: false,
        canPause: false,
        canResume: true,
        canStop: true,
        volumePercent: 100,
        playbackRate: 1,
        selectedPlaybackRatePercent: 100,
        activePlaybackRatePercent: null,
        pendingPlaybackRatePercent: null,
      },
    };
    const coordinator = {
      subscribe: vi.fn(() => () => undefined),
      observe: () => current,
      checkAvailability: vi.fn(async () => undefined),
      resume: vi.fn(),
    } as unknown as ProductNarrationCoordinator;
    const subject = render(
      <ProductNarrationControls coordinator={coordinator} />,
    );
    const resume = screen.getByRole("button", { name: "Resume" });
    expect(resume).toBeEnabled();
    expect(screen.getByText("Narration paused.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancel start" })).toBeEnabled();
    current = {
      ...current,
      navigation: { ...current.navigation, canStart: false },
    };
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(resume).toBeDisabled();
    current = {
      ...current,
      availability: "available",
      serviceState: "stopped",
      navigation: {
        ...current.navigation,
        canStart: true,
        resumeRequiresStart: true,
        settling: true,
      },
    };
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(screen.getByRole("button", { name: "Stop" })).toBeEnabled();
    expect(screen.queryByText(/Chatterbox may take/)).toBeNull();
    expect(resume).toBeDisabled();
    fireEvent.click(resume);
    expect(coordinator.resume).not.toHaveBeenCalled();
    current = {
      ...current,
      navigation: { ...current.navigation, settling: false },
    };
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(resume).toBeEnabled();
    expect(coordinator.resume).not.toHaveBeenCalled();
    fireEvent.click(resume);
    expect(coordinator.resume).toHaveBeenCalledOnce();
  });

  // The expanded controls cover the shared duration formatter. Verify the
  // compact surface before and beyond the selected target.
  it.each([
    [119_999, "1 minute 59 seconds"],
    [120_001, "2 minutes"],
  ] as const)(
    "SFA-05 compact loaded label at %i ms preserves target and start ownership",
    (readyMs, label) => {
      const current: ProductNarrationSnapshot = {
        ...snapshot(),
        selection: { kind: "prepared", targetMs: 120_000 },
        state: {
          mode: { kind: "prepared", targetMs: 120_000 },
          phase: "preparing",
          readyMs,
          targetMs: 120_000,
          estimatedWaitMs: undefined,
          lowBuffer: false,
          allRemainingAudioReady: false,
          resourceCeilingReached: false,
          pauseContinuesPreparation: false,
          canPlayAvailableAudio: false,
          canPause: false,
          canResume: false,
          canStop: true,
          volumePercent: 100,
          playbackRate: 1,
          selectedPlaybackRatePercent: 100,
          activePlaybackRatePercent: null,
          pendingPlaybackRatePercent: null,
        },
      };
      const coordinator = {
        subscribe: vi.fn(() => () => undefined),
        observe: () => current,
        checkAvailability: vi.fn(async () => undefined),
        start: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        stop: vi.fn(async () => undefined),
      } as unknown as ProductNarrationCoordinator;
      render(<ProductNarrationControls coordinator={coordinator} />);
      expect(
        screen.getByText(
          `Playable audio loaded: ${label} ready at 1.00×. Starts at 2 minutes.`,
        ),
      ).toBeInTheDocument();
      expect(coordinator.start).not.toHaveBeenCalled();
    },
  );

  it("B01 keeps one capacity action across details and dispatches only eligible clicks", () => {
    let current: ProductNarrationSnapshot = Object.freeze({
      ...snapshot(),
      selection: Object.freeze({ kind: "prepared", targetMs: 600_000 }),
      state: Object.freeze({
        mode: Object.freeze({ kind: "prepared", targetMs: 600_000 }),
        phase: "preparing",
        readyMs: 5_000,
        targetMs: 600_000,
        estimatedWaitMs: undefined,
        lowBuffer: false,
        allRemainingAudioReady: false,
        resourceCeilingReached: true,
        pauseContinuesPreparation: false,
        canPlayAvailableAudio: true,
        canPause: false,
        canResume: false,
        canStop: true,
        volumePercent: 100,
        playbackRate: 1,
        selectedPlaybackRatePercent: 100,
        activePlaybackRatePercent: null,
        pendingPlaybackRatePercent: null,
      }),
    });
    const coordinator = {
      subscribe: vi.fn(() => () => undefined),
      observe: vi.fn(() => current),
      checkAvailability: vi.fn(async () => undefined),
      start: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      stop: vi.fn(async () => undefined),
      playAvailableAudio: vi.fn(),
    } as unknown as ProductNarrationCoordinator;
    const subject = render(
      <ProductNarrationControls coordinator={coordinator} />,
    );
    const action = { name: "Play available audio" };
    expect(screen.getAllByRole("button", action)).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", action));
    expect(coordinator.playAvailableAudio).toHaveBeenCalledTimes(1);
    fireEvent.click(
      screen.getByRole("button", { name: "Show narration details" }),
    );
    expect(screen.getAllByRole("button", action)).toHaveLength(1);
    expect(coordinator.playAvailableAudio).toHaveBeenCalledTimes(1);
    expect(coordinator.start).not.toHaveBeenCalled();
    expect(coordinator.pause).not.toHaveBeenCalled();
    expect(coordinator.resume).not.toHaveBeenCalled();
    expect(coordinator.stop).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", action));
    expect(coordinator.playAvailableAudio).toHaveBeenCalledTimes(2);
    current = Object.freeze({
      ...current,
      state: Object.freeze({ ...current.state!, canPlayAvailableAudio: false }),
    });
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(screen.queryByRole("button", action)).not.toBeInTheDocument();
    current = Object.freeze({
      ...current,
      state: Object.freeze({ ...current.state!, canPlayAvailableAudio: true }),
      recovery: Object.freeze({
        ...current.recovery,
        phase: "recovery-available",
      }),
    });
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(screen.queryByRole("button", action)).not.toBeInTheDocument();
    expect(coordinator.playAvailableAudio).toHaveBeenCalledTimes(2);
  });

  it("updates from live notifications while availability remains owned by the coordinator effect", () => {
    let current = snapshot();
    const listeners = new Set<() => void>();
    const source = {
      subscribe: vi.fn((listener: () => void) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      }),
      observe: vi.fn(() => current),
      checkAvailability: vi.fn(async () => undefined),
      start: vi.fn(),
      stop: vi.fn(),
      close: vi.fn(),
    };
    const coordinator = source as unknown as ProductNarrationCoordinator;
    const subject = render(
      <ProductNarrationControls coordinator={coordinator} />,
    );
    expect(screen.getByRole("button", { name: "Play" })).toBeEnabled();
    act(() => {
      current = Object.freeze({ ...current, availability: "unavailable" });
      listeners.forEach((listener) => listener());
    });
    expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
    expect(
      screen.getByText(
        "The selected local narration profile is not configured on this device.",
      ),
    ).toBeInTheDocument();
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(source.checkAvailability).toHaveBeenCalledOnce();
    subject.unmount();
    expect(listeners.size).toBe(0);
    expect(source.start).not.toHaveBeenCalled();
    expect(source.stop).not.toHaveBeenCalled();
    expect(source.close).not.toHaveBeenCalled();
  });

  it("exposes keyboard-operable, content-free passage actions", () => {
    let current = snapshot();
    const coordinator = {
      subscribe: vi.fn(() => () => undefined),
      observe: vi.fn(() => current),
      checkAvailability: vi.fn(async () => undefined),
      setSelection: vi.fn(),
      start: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      stop: vi.fn(async () => undefined),
      setVolumePercent: vi.fn(),
      setPlaybackRatePercent: vi.fn(async () => true),
      goToPreviousBoundary: vi.fn(),
      goToNextBoundary: vi.fn(),
      startAtVisibleLocator: vi.fn(),
    } as unknown as ProductNarrationCoordinator;

    const view = render(<ProductNarrationControls coordinator={coordinator} />);

    const narration = screen.getByRole("region", {
      name: "Local narration",
    });
    const detailToggle = screen.getByRole("button", {
      name: "Show narration details",
    });
    expect(detailToggle).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("group", {
        name: "Narration passage navigation",
      }),
    ).not.toBeInTheDocument();

    const play = screen.getByRole("button", { name: "Play" });
    expect(play).toHaveAttribute("data-narration-action", "play");
    expect(detailToggle).toHaveAttribute(
      "data-narration-action",
      "details-toggle",
    );
    fireEvent.click(play);
    expect(coordinator.startAtVisibleLocator).toHaveBeenCalledOnce();
    expect(coordinator.start).not.toHaveBeenCalled();
    fireEvent.click(detailToggle);
    expect(
      screen.getByRole("button", { name: "Hide narration details" }),
    ).toHaveAttribute("aria-expanded", "true");
    const details = screen.getByRole("region", { name: "Narration details" });
    expect(
      screen.getByRole("region", { name: "Local narration" }),
    ).toContainElement(details);

    const group = screen.getByRole("group", {
      name: "Narration passage navigation",
    });
    const previous = screen.getByRole("button", {
      name: "Previous narration passage",
    });
    const next = screen.getByRole("button", {
      name: "Next narration passage",
    });
    const startHere = screen.getByRole("button", {
      name: "Start narration at visible passage",
    });

    expect(group).toContainElement(previous);
    expect(group).toContainElement(next);
    expect(group).toContainElement(startHere);
    expect(previous).toHaveAttribute(
      "data-narration-action",
      "previous-passage",
    );
    expect(next).toHaveAttribute("data-narration-action", "next-passage");
    expect(startHere).toHaveAttribute(
      "data-narration-action",
      "visible-passage",
    );
    expect(previous).toBeEnabled();
    expect(next).toBeEnabled();
    expect(startHere).toBeEnabled();
    expect(narration).toHaveAttribute("data-narration-retained-units", "2");
    expect(narration).toHaveAttribute("data-narration-discarded-units", "1");
    expect(narration).toHaveAttribute("data-narration-play-intent", "playing");
    expect(narration).toHaveAttribute(
      "data-narration-navigation-settling",
      "false",
    );
    expect(narration).toHaveAttribute("data-narration-failure", "none");
    expect(narration.querySelector(".product-narration-error")).toBeNull();
    const speed = screen.getByRole("combobox", { name: "Playback speed" });
    expect(speed).toBeEnabled();
    expect(speed).toHaveValue("100");
    expect(screen.getAllByRole("option")).toHaveLength(6);
    fireEvent.change(speed, { target: { value: "75" } });
    expect(coordinator.setPlaybackRatePercent).toHaveBeenCalledWith(75);

    current = {
      ...current,
      availability: "check-timeout",
      navigation: {
        ...current.navigation,
        canGoPrevious: false,
        canGoNext: false,
      },
    };
    view.rerender(<ProductNarrationControls coordinator={coordinator} />);
    for (const action of [previous, next, startHere]) {
      expect(action).toBeDisabled();
      expect(action.title).toMatch(/narration check timed out/i);
    }
    current = snapshot();
    view.rerender(<ProductNarrationControls coordinator={coordinator} />);
    fireEvent.click(previous);
    fireEvent.click(next);
    fireEvent.click(startHere);

    expect(coordinator.goToPreviousBoundary).toHaveBeenCalledOnce();
    expect(coordinator.goToNextBoundary).toHaveBeenCalledOnce();
    expect(coordinator.startAtVisibleLocator).toHaveBeenCalledTimes(2);
    expect(group.textContent).not.toContain("Private");
    fireEvent.click(detailToggle);
    expect(details).not.toBeInTheDocument();
    expect(screen.getByRole("region")).toBe(narration);
  });

  it("keeps active failure recovery and exact loaded duration on the compact surface", () => {
    const current: ProductNarrationSnapshot = Object.freeze({
      ...snapshot(),
      state: Object.freeze({
        mode: Object.freeze({ kind: "quick" }),
        phase: "failed",
        readyMs: 12_000,
        targetMs: 15_000,
        estimatedWaitMs: undefined,
        lowBuffer: true,
        allRemainingAudioReady: false,
        resourceCeilingReached: false,
        pauseContinuesPreparation: false,
        canPause: false,
        canResume: false,
        canStop: false,
        volumePercent: 100,
        playbackRate: 1,
        selectedPlaybackRatePercent: 100,
        activePlaybackRatePercent: null,
        pendingPlaybackRatePercent: null,
      }),
      failure: "tts-service-failed",
      recovery: Object.freeze({
        ...INITIAL_OPERATIONAL_RECOVERY_SNAPSHOT_V1,
        phase: "recovery-available",
        failureCode: "service-crashed",
        action: "explicit-service-restart",
        canRecover: true,
      }),
    });
    const coordinator = {
      subscribe: vi.fn(() => () => undefined),
      observe: vi.fn(() => current),
      checkAvailability: vi.fn(async () => undefined),
      setSelection: vi.fn(),
      start: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      stop: vi.fn(async () => undefined),
      recover: vi.fn(),
      setVolumePercent: vi.fn(),
      goToPreviousBoundary: vi.fn(),
      goToNextBoundary: vi.fn(),
      startAtVisibleLocator: vi.fn(),
    } as unknown as ProductNarrationCoordinator;

    render(<ProductNarrationControls coordinator={coordinator} />);

    expect(
      screen.getByText("Local narration can be restarted once."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Restart resumes from the latest heard passage and does not reuse old audio.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Playable audio loaded: 12 seconds ready at 1.00×. Active target: 15 seconds.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Audio is running low and may briefly buffer."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Restart local narration" }),
    ).toHaveAttribute("data-narration-action", "recover");
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();

    const toggle = screen.getByRole("button", {
      name: "Show narration details",
    });
    toggle.focus();
    fireEvent.click(toggle);
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAccessibleName("Hide narration details");
    expect(
      screen.getByRole("combobox", { name: "Playback speed" }),
    ).toBeEnabled();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    const volume = screen.getByRole("slider", { name: "Narration volume" });
    expect(volume).toHaveAttribute("step", "5");
    fireEvent.change(volume, { target: { value: "60" } });
    expect(coordinator.setVolumePercent).toHaveBeenCalledWith(60);
    fireEvent.click(toggle);
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("slider", { name: "Narration volume" })).toBe(
      volume,
    );
    expect(coordinator.start).not.toHaveBeenCalled();
    expect(coordinator.stop).not.toHaveBeenCalled();

    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Restart local narration" }),
    );
    expect(coordinator.recover).toHaveBeenCalledOnce();
  });

  it("CCF-C09 uses confirmed rendering for startup wording independently of latency", () => {
    let current: ProductNarrationSnapshot = Object.freeze({
      ...snapshot(),
      state: Object.freeze({
        mode: Object.freeze({ kind: "quick" }),
        phase: "preparing",
        readyMs: 0,
        targetMs: 15_000,
        estimatedWaitMs: undefined,
        lowBuffer: false,
        allRemainingAudioReady: false,
        resourceCeilingReached: false,
        pauseContinuesPreparation: false,
        canPause: false,
        canResume: false,
        canStop: true,
        volumePercent: 100,
        playbackRate: 1,
        selectedPlaybackRatePercent: 100,
        activePlaybackRatePercent: null,
        pendingPlaybackRatePercent: null,
      }),
      serviceState: "starting",
    });
    const coordinator = {
      subscribe: vi.fn(() => () => undefined),
      observe: vi.fn(() => current),
      checkAvailability: vi.fn(async () => undefined),
      setSelection: vi.fn(),
      start: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      stop: vi.fn(async () => undefined),
      setVolumePercent: vi.fn(),
      setPlaybackRatePercent: vi.fn(async () => true),
      goToPreviousBoundary: vi.fn(),
      goToNextBoundary: vi.fn(),
      startAtVisibleLocator: vi.fn(),
    } as unknown as ProductNarrationCoordinator;

    const subject = render(
      <ProductNarrationControls coordinator={coordinator} />,
    );

    expect(
      screen.getByText("Starting the local narration service and model."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel start" }));
    expect(coordinator.stop).toHaveBeenCalledOnce();

    current = Object.freeze({
      ...current,
      state: Object.freeze({ ...current.state!, phase: "playing" }),
      serviceState: "ready",
    });
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(
      screen.getByRole("button", { name: "Cancel start" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Preparing audio playback.")).toBeInTheDocument();
    current = Object.freeze({
      ...current,
      hasConfirmedRendering: true,
    });
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(screen.getByText("Narration playing.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel start" })).toBeNull();
    current = Object.freeze({
      ...current,
      metrics: { ...current.metrics, commandToAudibleMs: 0 },
      state: Object.freeze({ ...current.state!, phase: "buffering" }),
    });
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
    current = Object.freeze({
      ...current,
      hasConfirmedRendering: false,
      state: Object.freeze({ ...current.state!, phase: "complete" }),
    });
    subject.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(screen.getByText("Narration complete.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
  });

  it("discloses variable Chatterbox load cost before first audible playback", () => {
    const current: ProductNarrationSnapshot = Object.freeze({
      ...snapshot(),
      profileId: "chatterbox-multilingual-v3-cuda-bf16-default-v4",
    });
    const coordinator = {
      subscribe: vi.fn(() => () => undefined),
      observe: vi.fn(() => current),
      checkAvailability: vi.fn(async () => undefined),
      setSelection: vi.fn(),
      start: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      stop: vi.fn(async () => undefined),
      setVolumePercent: vi.fn(),
      setPlaybackRatePercent: vi.fn(async () => true),
      goToPreviousBoundary: vi.fn(),
      goToNextBoundary: vi.fn(),
      startAtVisibleLocator: vi.fn(),
    } as unknown as ProductNarrationCoordinator;

    render(<ProductNarrationControls coordinator={coordinator} />);

    expect(
      screen.getByText(/Chatterbox may take more than one minute to load/),
    ).toHaveTextContent(
      "visual reading remains available. Cancel start stops this work without keeping stale audio.",
    );
  });

  it("reports preparation failure without calling it active cleanup", () => {
    const current: ProductNarrationSnapshot = Object.freeze({
      ...snapshot(),
      failure: "narration-preparation-failed",
      preparationFailure: "operation-active",
    });
    const coordinator = {
      subscribe: vi.fn(() => () => undefined),
      observe: vi.fn(() => current),
      checkAvailability: vi.fn(async () => undefined),
      setSelection: vi.fn(),
      start: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      stop: vi.fn(async () => undefined),
      recover: vi.fn(),
      setVolumePercent: vi.fn(),
      goToPreviousBoundary: vi.fn(),
      goToNextBoundary: vi.fn(),
      startAtVisibleLocator: vi.fn(),
    } as unknown as ProductNarrationCoordinator;

    render(<ProductNarrationControls coordinator={coordinator} />);

    expect(
      screen.getByText(
        "The current EPUB passage could not be prepared. Stop and choose another passage before trying again.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Local narration cleanup is in progress."),
    ).not.toBeInTheDocument();
    expect(document.querySelector(".product-narration")).toHaveAttribute(
      "data-narration-preparation-failure",
      "operation-active",
    );
  });
});

it.each(["checking", "unavailable", "reader-unavailable"] as const)(
  "R8-08 blocks recovery when admission is %s and waits for explicit retry",
  (condition) => {
    let current: ProductNarrationSnapshot = {
      ...snapshot(),
      recovery: {
        ...INITIAL_OPERATIONAL_RECOVERY_SNAPSHOT_V1,
        phase: "recovery-available",
        failureCode: "service-crashed",
        action: "explicit-service-restart",
        canRecover: true,
      },
    };
    const coordinator = {
      observe: () => current,
      subscribe: vi.fn(() => () => undefined),
      checkAvailability: vi.fn(async () => undefined),
      recover: vi.fn(),
    } as unknown as ProductNarrationCoordinator;
    const view = render(<ProductNarrationControls coordinator={coordinator} />);
    expect(
      screen.getByRole("button", { name: "Restart local narration" }),
    ).toBeEnabled();
    current = {
      ...current,
      availability:
        condition === "reader-unavailable" ? "available" : condition,
      navigation: {
        ...current.navigation,
        canStart: condition !== "reader-unavailable",
      },
    };
    view.rerender(<ProductNarrationControls coordinator={coordinator} />);
    const restart = screen.queryByRole("button", {
      name: "Restart local narration",
    });
    if (restart !== null) {
      expect(restart).toBeDisabled();
      fireEvent.click(restart);
    }
    expect(coordinator.recover).not.toHaveBeenCalled();
    current = {
      ...current,
      availability: "available",
      navigation: { ...current.navigation, canStart: true },
    };
    view.rerender(<ProductNarrationControls coordinator={coordinator} />);
    expect(coordinator.recover).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Restart local narration" }),
    );
    expect(coordinator.recover).toHaveBeenCalledOnce();
  },
);
