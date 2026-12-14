import { decodeHostProfileCompatibilityReportV1 } from "@voxleaf/shared";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { cloneElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import report from "../../../../packages/shared/fixtures/contracts/host-profile-compatibility-report/v1/valid-synthetic.json" with { type: "json" };
import { DEFAULT_READER_PREFERENCES } from "../reader/reader-preferences";
import { DEFAULT_NARRATION_START_PREFERENCE_V1 } from "../persistence/narration-start-preference";
import { HardwareProfileCompatibilityCoordinator } from "../tts/hardware-profile-compatibility";
import { CHATTERBOX_BILINGUAL_PROFILE_ID } from "../tts/hardware-profile-registry";
import { HostProfileDetectionClientError } from "../tts/host-profile-client";
import { OptionalChatterboxClient } from "../tts/optional-chatterbox-client";
import type {
  ProductNarrationCoordinator,
  ProductNarrationSnapshot,
} from "../tts/product-narration-coordinator";
import {
  ReaderSettingsDialog,
  type ReaderSettingsDialogProps,
} from "./ReaderSettingsDialog";

afterEach(() => cleanup());

function renderSettings(
  overrides: {
    readonly onClose?: () => void;
    readonly loadApplicationVersion?: () => Promise<string>;
    readonly chatterboxState?: "absent" | "failed" | "withheld" | "installed";
    readonly chatterboxActive?: boolean;
    readonly onActivateChatterbox?: () => Promise<boolean>;
    readonly open?: boolean;
    readonly narrationCoordinator?: ProductNarrationCoordinator;
    readonly hardwareCompatibility?: HardwareProfileCompatibilityCoordinator;
  } = {},
) {
  const hardwareCompatibility =
    overrides.hardwareCompatibility ??
    new HardwareProfileCompatibilityCoordinator();
  if (overrides.chatterboxActive === true) {
    const activeSnapshot = Object.freeze({
      ...hardwareCompatibility.observe(),
      activeProfileId: CHATTERBOX_BILINGUAL_PROFILE_ID,
    });
    vi.spyOn(hardwareCompatibility, "observe").mockReturnValue(activeSnapshot);
  }
  const ensureChecked = vi.spyOn(hardwareCompatibility, "ensureChecked");
  const checkCompatibility = vi.spyOn(hardwareCompatibility, "check");
  const onClose = overrides.onClose ?? vi.fn();
  const onReaderPreferenceChange = vi.fn();
  const onSelectProfile = vi.fn(async () => true);
  const onSelectLanguage = vi.fn(async () => true);
  const onResetNarrationSettings = vi.fn(async () => true);
  const onRecoveryEpisodeReset = vi.fn();
  const onActivateChatterbox =
    overrides.onActivateChatterbox ?? vi.fn(async () => true);
  const optionalChatterbox = new OptionalChatterboxClient(async () => ({
    profileId: "chatterbox-multilingual-v3-cuda-bf16-default-v4",
    state: overrides.chatterboxState ?? "withheld",
    removalSupported: overrides.chatterboxState === "installed",
    downloadBytes: null,
    downloadedBytes: 0,
    installedBytes: null,
    temporaryBytes: null,
    minimumFreeBytes: null,
    coldStartSeconds: null,
    minimumLogicalProcessors: 8,
    minimumTotalRamMiB: 24_576,
    minimumAvailableRamMiB: 4_096,
    measuredPeakDedicatedVramMiB: 3_644,
    minimumTotalDedicatedVramMiB: 5_632,
    minimumAvailableDedicatedVramMiB: 4_668,
    recommendedTotalDedicatedVramMiB: 7_680,
    licenseSummary:
      "Chatterbox, its reviewed model/default conditioning, and PerTh are MIT-licensed.",
    failure:
      overrides.chatterboxState === "failed"
        ? "tts-optional-profile-incompatible-host"
        : null,
  }));
  const refresh = vi.spyOn(optionalChatterbox, "refresh");
  const download = vi.spyOn(optionalChatterbox, "download");
  const cancel = vi.spyOn(optionalChatterbox, "cancel");

  const element = (
    <ReaderSettingsDialog
      open={overrides.open ?? true}
      {...(overrides.narrationCoordinator === undefined
        ? {}
        : { narrationCoordinator: overrides.narrationCoordinator })}
      onClose={onClose}
      readerPreferences={DEFAULT_READER_PREFERENCES}
      readerPreferencesStatus="ready"
      canPersistReaderPreferences
      onReaderPreferenceChange={onReaderPreferenceChange}
      hardwareCompatibility={hardwareCompatibility}
      fallbackNarrationStart={{
        selection: DEFAULT_NARRATION_START_PREFERENCE_V1,
        status: "ready",
        canPersist: true,
        onSelectionChange: vi.fn(),
      }}
      onSelectProfile={onSelectProfile}
      onSelectLanguage={onSelectLanguage}
      onResetNarrationSettings={onResetNarrationSettings}
      onRecoveryEpisodeReset={onRecoveryEpisodeReset}
      optionalChatterbox={optionalChatterbox}
      onActivateChatterbox={onActivateChatterbox}
      onRemoveChatterbox={vi.fn(async () => undefined)}
      loadApplicationVersion={
        overrides.loadApplicationVersion ?? (async () => "0.1.0")
      }
    />
  );
  const rendered = render(element);

  return {
    ...rendered,
    rerenderSettings: (
      props: Partial<
        Omit<ReaderSettingsDialogProps, "narrationCoordinator">
      > & {
        readonly narrationCoordinator?: ProductNarrationCoordinator | undefined;
      },
    ) => rendered.rerender(cloneElement(element, props)),
    refresh,
    download,
    cancel,
    ensureChecked,
    checkCompatibility,
    onClose,
    onReaderPreferenceChange,
    onSelectProfile,
    onSelectLanguage,
    onResetNarrationSettings,
    onRecoveryEpisodeReset,
    onActivateChatterbox,
  };
}

function observableSource<Snapshot>(initial: Snapshot) {
  let current = initial;
  const listeners = new Set<() => void>();
  return {
    listeners,
    observe: vi.fn(() => current),
    subscribe: vi.fn((listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
    publish: (snapshot: Snapshot, notify = true) => {
      current = snapshot;
      if (notify) {
        listeners.forEach((listener) => listener());
      }
    },
  };
}

function narrationSource() {
  return {
    ...observableSource<
      Pick<
        ProductNarrationSnapshot,
        | "selection"
        | "state"
        | "startPreferenceStatus"
        | "canPersistStartPreference"
      >
    >({
      selection: { kind: "quick" },
      state: undefined,
      startPreferenceStatus: "ready",
      canPersistStartPreference: true,
    }),
    checkAvailability: vi.fn(),
    setSelection: vi
      .fn<ProductNarrationCoordinator["setSelection"]>()
      .mockResolvedValue(true),
    start: vi.fn(),
    stop: vi.fn(),
    close: vi.fn(),
  };
}

function hardwareSource() {
  return {
    ...observableSource(
      new HardwareProfileCompatibilityCoordinator().observe(),
    ),
    check: vi.fn(),
    ensureChecked: vi.fn(),
    close: vi.fn(),
  };
}

function chatterboxReport(major = 12) {
  return decodeHostProfileCompatibilityReportV1({
    ...report,
    cudaComputeCapability: { status: "known", major, minor: 0 },
  });
}

function chatterboxHardware(detect = async () => chatterboxReport()) {
  return new HardwareProfileCompatibilityCoordinator({
    detector: { detect },
    developmentGate: { exactDemoAvailability: async () => "unavailable" },
  });
}

describe("reader Settings dialog", () => {
  it("RAF-08 continuing narrator determines active label independently of fresh-start compatibility", async () => {
    const source = narrationSource();
    const observe = source.observe;
    let current = {
      ...observe(),
      profileId: CHATTERBOX_BILINGUAL_PROFILE_ID as string,
    };
    source.observe = vi.fn(() => current);
    const subject = renderSettings({
      chatterboxState: "installed",
      narrationCoordinator: source as unknown as ProductNarrationCoordinator,
    });
    expect(
      await screen.findByText("Chatterbox is active."),
    ).toBeInTheDocument();
    current = {
      ...current,
      profileId: "piper-1-4-2-onnx-cpu-en-us-joe-medium-v1",
    };
    subject.rerenderSettings({
      narrationCoordinator: source as unknown as ProductNarrationCoordinator,
    });
    expect(
      await screen.findByText("Chatterbox is not active."),
    ).toBeInTheDocument();
  });
  it.each([
    ["unsupported-version", /newer saved profile preference/i],
    ["over-limit", /saved profile preference is too large/i],
    ["unavailable", /profile preference storage is unavailable/i],
  ] as const)(
    "NSL-01 F02 explains %s profile protection until a successful reread",
    async (preferenceStatus, message) => {
      const hardware = hardwareSource();
      const available = await chatterboxHardware().ensureChecked();
      hardware.publish({
        ...available,
        preferenceStatus,
        canPersistSelection: false,
      });
      const activate = vi.fn(async () => true);
      renderSettings({
        hardwareCompatibility:
          hardware as unknown as HardwareProfileCompatibilityCoordinator,
        chatterboxState: "installed",
        onActivateChatterbox: activate,
      });
      const button = await screen.findByRole("button", {
        name: "Activate Chatterbox",
      });
      expect(button).toBeDisabled();
      fireEvent.click(button);
      expect(activate).not.toHaveBeenCalled();
      expect(screen.getByRole("radio", { name: "Spanish" })).toBeEnabled();
      expect(screen.getByText(message)).toBeVisible();
      act(() => hardware.publish(available));
      expect(button).toBeEnabled();
      expect(screen.queryByText(message)).not.toBeInTheDocument();
    },
  );

  it("NSL-04 closing Settings retains pending ownership until reset settles", async () => {
    let finish!: (accepted: boolean) => void;
    const reset = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
    );
    const hardware = hardwareSource();
    hardware.publish({ ...hardware.observe(), status: "compatible" });
    const subject = renderSettings({
      hardwareCompatibility:
        hardware as unknown as HardwareProfileCompatibilityCoordinator,
    });
    subject.rerenderSettings({ onResetNarrationSettings: reset });
    fireEvent.click(
      screen.getByRole("button", { name: "Reset narration settings" }),
    );
    subject.rerenderSettings({ open: false, onResetNarrationSettings: reset });
    subject.rerenderSettings({ open: true, onResetNarrationSettings: reset });
    try {
      expect(
        screen.getByRole("radio", { name: /Prepared playback/ }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Reset narration settings" }),
      ).toBeDisabled();
    } finally {
      // A newer App-owned operation must remain locked when the retired
      // controls finish their own callback after the dialog was reopened.
      subject.rerenderSettings({ narrationSettingsPending: true });
      await act(async () => finish(true));
    }
    expect(
      screen.getByRole("radio", { name: /Prepared playback/ }),
    ).toBeDisabled();
    subject.rerenderSettings({ narrationSettingsPending: false });
    expect(
      screen.getByRole("radio", { name: /Prepared playback/ }),
    ).toBeEnabled();
  });

  it("SPM-02 reports rejected startup selection and clears it after retry", async () => {
    const source = narrationSource();
    source.publish({ ...source.observe(), startPreferenceStatus: "loading" });
    source.setSelection
      .mockResolvedValueOnce(false)
      .mockImplementation(async (selection) => {
        source.publish({ ...source.observe(), selection });
        return true;
      });
    renderSettings({
      narrationCoordinator: source as unknown as ProductNarrationCoordinator,
    });
    const quick = screen.getByRole("radio", { name: /Quick start/ });
    const prepared = screen.getByRole("radio", { name: /Prepared playback/ });
    const target = screen.getByLabelText("Prepared audio target");
    expect(prepared).toBeDisabled();
    act(() =>
      source.publish({ ...source.observe(), startPreferenceStatus: "ready" }),
    );
    expect(quick).toBeChecked();
    expect(quick).not.toHaveAttribute("tabindex", "-1");
    expect(prepared).not.toHaveAttribute("tabindex", "-1");
    expect(target).toBeDisabled();
    fireEvent.click(prepared);
    const message =
      "The startup preference could not be applied. Review the current value and try again.";
    await waitFor(() => expect(screen.getByText(message)).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(prepared);
    });
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(prepared).toBeChecked();
    expect(target).toBeEnabled();
    expect(target).toHaveValue("60000");
    expect(
      within(target)
        .getAllByRole("option")
        .map((option) => option.getAttribute("value")),
    ).toEqual(["60000", "120000", "300000", "600000"]);
    await act(async () => {
      fireEvent.change(target, { target: { value: "300000" } });
    });
    expect(source.setSelection).toHaveBeenLastCalledWith({
      kind: "prepared",
      targetMs: 300_000,
    });
    expect(target).toHaveValue("300000");
    await act(async () => {
      fireEvent.click(quick);
    });
    expect(quick).toBeChecked();
    expect(target).toBeDisabled();
  });
  it.each(["select", "download"] as const)(
    "EFC-07 reconciles cached %s preflight failure after mounted Recheck",
    async (action) => {
      const hardware = hardwareSource();
      hardware.check.mockImplementation(async () => {
        hardware.publish({
          ...hardware.observe(),
          status: "compatible",
          profiles: [
            {
              profileId: CHATTERBOX_BILINGUAL_PROFILE_ID,
              role: "standard",
              supportState: "supported",
              state: "compatible",
              reason: undefined,
            },
          ],
        });
      });
      const native = vi.fn(async (command: string) => {
        if (action === "download" && command === "select_optional_chatterbox")
          return {
            ...new OptionalChatterboxClient().observe(),
            state: "confirming",
            confirmationId: "1",
          };
        if (command !== "optional_chatterbox_snapshot")
          throw "tts-optional-profile-incompatible-host";
        return {
          ...new OptionalChatterboxClient().observe(),
          state: "absent",
          failure: null,
        };
      });
      const client = new OptionalChatterboxClient(native);
      const subject = renderSettings({
        hardwareCompatibility:
          hardware as unknown as HardwareProfileCompatibilityCoordinator,
      });
      subject.rerenderSettings({ optionalChatterbox: client });
      await act(async () => {
        await client.refresh();
        if (action === "download") await client.select();
        await client[action]();
      });
      expect(client.observe().state).toBe(
        action === "download" ? "confirming" : "failed",
      );
      native.mockClear();
      fireEvent.click(
        await screen.findByRole("button", {
          name: "Recheck device compatibility",
        }),
      );
      await waitFor(() => expect(client.observe().state).toBe("absent"));
      expect(
        screen.getByRole("button", { name: "Review Chatterbox download" }),
      ).toBeEnabled();
      expect(native.mock.calls.map(([command]) => command)).toEqual([
        "optional_chatterbox_snapshot",
      ]);
      expect(subject.onActivateChatterbox).not.toHaveBeenCalled();
    },
  );
  it.each(["complete", "stopped", "playing", "failed"] as const)(
    "SAF-03 startup changes after %s preserve activity restrictions",
    async (phase) => {
      const source = narrationSource();
      source.publish({
        ...source.observe(),
        state: { phase } as NonNullable<ProductNarrationSnapshot["state"]>,
      });
      renderSettings({
        narrationCoordinator: source as unknown as ProductNarrationCoordinator,
      });
      const prepared = screen.getByRole("radio", { name: /Prepared playback/ });
      if (phase === "complete" || phase === "stopped") {
        expect(prepared).toBeEnabled();
        fireEvent.click(prepared);
        expect(source.setSelection).toHaveBeenCalledWith({
          kind: "prepared",
          targetMs: 60_000,
        });
      } else {
        expect(prepared).toBeDisabled();
        expect(source.setSelection).not.toHaveBeenCalled();
      }
    },
  );

  it.each(["loading", "unavailable"] as const)(
    "SAF-03 completion retains %s persistence restriction",
    (restriction) => {
      const source = narrationSource();
      source.publish({
        ...source.observe(),
        state: { phase: "complete" } as NonNullable<
          ProductNarrationSnapshot["state"]
        >,
        startPreferenceStatus: restriction === "loading" ? "loading" : "ready",
        canPersistStartPreference: restriction !== "unavailable",
      });
      renderSettings({
        narrationCoordinator: source as unknown as ProductNarrationCoordinator,
      });
      expect(
        screen.getByRole("radio", { name: /Prepared playback/ }),
      ).toBeDisabled();
    },
  );

  it("observes narration replacement and fallback transitions only while Settings is open", async () => {
    const first = narrationSource();
    const second = narrationSource();
    const hardware = hardwareSource();
    const firstCoordinator = first as unknown as ProductNarrationCoordinator;
    const secondCoordinator = second as unknown as ProductNarrationCoordinator;
    const loadApplicationVersion = vi.fn(async () => "0.1.0");
    const subject = renderSettings({
      open: false,
      narrationCoordinator: firstCoordinator,
      hardwareCompatibility:
        hardware as unknown as HardwareProfileCompatibilityCoordinator,
      loadApplicationVersion,
    });
    expect(first.listeners.size).toBe(0);
    expect(hardware.listeners.size).toBe(0);
    expect(subject.refresh).not.toHaveBeenCalled();
    expect(loadApplicationVersion).not.toHaveBeenCalled();
    subject.rerenderSettings({ open: true });
    await screen.findByText("VoxLeaf 0.1.0.");
    expect(first.listeners.size).toBe(2);
    expect(hardware.listeners.size).toBe(3);
    expect(subject.refresh).toHaveBeenCalledOnce();
    act(() =>
      first.publish({
        ...first.observe(),
        selection: { kind: "prepared", targetMs: 120_000 },
        canPersistStartPreference: false,
      }),
    );
    expect(screen.getByLabelText("Prepared audio target")).toHaveValue(
      "120000",
    );
    expect(screen.getByRole("radio", { name: /Quick start/ })).toBeDisabled();
    subject.rerenderSettings({
      open: true,
      narrationCoordinator: secondCoordinator,
    });
    expect(first.listeners.size).toBe(0);
    expect(second.listeners.size).toBe(2);
    act(() =>
      second.publish({
        ...second.observe(),
        selection: { kind: "prepared", targetMs: 60_000 },
      }),
    );
    expect(
      screen.getByRole("radio", { name: /Prepared playback/ }),
    ).toBeChecked();
    act(() =>
      first.publish({
        ...first.observe(),
        selection: { kind: "prepared", targetMs: 300_000 },
      }),
    );
    expect(screen.getByLabelText("Prepared audio target")).toHaveValue("60000");
    subject.rerenderSettings({ open: true, narrationCoordinator: undefined });
    expect(second.listeners.size).toBe(0);
    expect(screen.getByRole("radio", { name: /Quick start/ })).toBeEnabled();
    subject.rerenderSettings({
      open: true,
      narrationCoordinator: secondCoordinator,
    });
    expect(second.listeners.size).toBe(2);
    subject.rerenderSettings({ open: false });
    expect(
      first.listeners.size + second.listeners.size + hardware.listeners.size,
    ).toBe(0);
    subject.rerenderSettings({
      open: true,
      narrationCoordinator: secondCoordinator,
    });
    expect(second.listeners.size).toBe(2);
    expect(hardware.listeners.size).toBe(3);
    expect(loadApplicationVersion).toHaveBeenCalledTimes(2);
    expect(subject.refresh).toHaveBeenCalledTimes(2);
    subject.unmount();
    expect(second.listeners.size + hardware.listeners.size).toBe(0);
    for (const source of [first, second]) {
      for (const action of [
        source.checkAvailability,
        source.start,
        source.stop,
        source.close,
        source.setSelection,
      ]) {
        expect(action).not.toHaveBeenCalled();
      }
    }
    expect(hardware.check).not.toHaveBeenCalled();
    expect(hardware.ensureChecked).not.toHaveBeenCalled();
    expect(hardware.close).not.toHaveBeenCalled();
    expect(subject.onActivateChatterbox).not.toHaveBeenCalled();
    expect(subject.download).not.toHaveBeenCalled();
    expect(subject.cancel).not.toHaveBeenCalled();
  });

  it("updates hardware status and acquisition eligibility and isolates a replacement source", async () => {
    const first = hardwareSource();
    const second = hardwareSource();
    const subject = renderSettings({
      chatterboxState: "absent",
      hardwareCompatibility:
        first as unknown as HardwareProfileCompatibilityCoordinator,
    });
    const review = await screen.findByRole("button", {
      name: "Review Chatterbox download",
    });
    expect(review).toBeDisabled();
    const eligible = {
      ...first.observe(),
      status: "compatible" as const,
      profiles: [
        {
          profileId: CHATTERBOX_BILINGUAL_PROFILE_ID,
          role: "standard" as const,
          supportState: "supported" as const,
          state: "compatible" as const,
          reason: undefined,
        },
      ],
    };
    act(() => first.publish(eligible));
    expect(review).toBeEnabled();
    expect(
      screen.getByText("Local narration is compatible on this device."),
    ).toBeInTheDocument();
    subject.rerenderSettings({
      hardwareCompatibility:
        second as unknown as HardwareProfileCompatibilityCoordinator,
    });
    expect(first.listeners.size).toBe(0);
    expect(second.listeners.size).toBe(3);
    expect(review).toBeDisabled();
    act(() => second.publish(eligible));
    expect(review).toBeEnabled();
    act(() => first.publish({ ...eligible, status: "failed", profiles: [] }));
    expect(review).toBeEnabled();
    expect(subject.checkCompatibility).not.toHaveBeenCalled();
    expect(second.check).not.toHaveBeenCalled();
    expect(subject.onActivateChatterbox).not.toHaveBeenCalled();
    expect(subject.download).not.toHaveBeenCalled();
    subject.unmount();
    expect(second.listeners.size).toBe(0);
  });

  it("VAF H1 reconciles only after the optional explicit recheck settles", async () => {
    const hardware = hardwareSource();
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    hardware.check.mockImplementation(() => pending);
    const subject = renderSettings({
      chatterboxState: "failed",
      hardwareCompatibility:
        hardware as unknown as HardwareProfileCompatibilityCoordinator,
    });
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Recheck device compatibility",
      }),
    );
    expect(hardware.check).toHaveBeenCalledWith("explicit-recheck");
    expect(subject.onRecoveryEpisodeReset).not.toHaveBeenCalled();
    const fresh = Object.freeze({
      ...hardware.observe(),
      status: "unavailable" as const,
    });
    hardware.publish(fresh, false);
    hardware.observe.mockClear();
    await act(async () => {
      finish();
      await pending;
      expect(hardware.observe).toHaveBeenCalledOnce();
      expect(hardware.observe.mock.results[0]?.value).toBe(fresh);
    });
    expect(subject.onActivateChatterbox).not.toHaveBeenCalled();
    expect(subject.download).not.toHaveBeenCalled();
    expect(subject.onRecoveryEpisodeReset).toHaveBeenCalledOnce();
  });

  it("VAF H7 traps forward and reverse Tab at the last summary while checking", async () => {
    const hardware = hardwareSource();
    hardware.publish({ ...hardware.observe(), status: "checking" });
    renderSettings({
      hardwareCompatibility:
        hardware as unknown as HardwareProfileCompatibilityCoordinator,
    });
    const dialog = screen.getByRole("dialog");
    const close = screen.getByRole("button", { name: "Close Settings" });
    const summary = within(dialog).getByText("Measured profile reasons");
    expect(
      screen.getByRole("button", { name: "Check compatibility again" }),
    ).toBeDisabled();
    summary.focus();
    fireEvent.keyDown(summary, { key: "Tab" });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(summary).toHaveFocus();
  });

  it("renders the frozen section order and keeps playback speed in the compact bar", () => {
    renderSettings();
    const dialog = screen.getByRole("dialog", { name: "Settings" });
    expect(
      within(dialog)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([
      "Reading",
      "Appearance",
      "Narration",
      "Device compatibility",
      "About",
    ]);
    expect(within(dialog).getByLabelText("Text size")).toHaveValue("standard");
    expect(within(dialog).getByLabelText("Theme")).toHaveValue("system");
    expect(
      within(dialog).queryByLabelText("Playback speed"),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(/open VoxLeaf in Windows Installed apps/),
    ).toBeInTheDocument();
  });

  it("shows the installed application version instead of a stale placeholder", async () => {
    renderSettings({ loadApplicationVersion: async () => "0.1.0" });
    expect(await screen.findByText("VoxLeaf 0.1.0.")).toBeInTheDocument();
    expect(screen.queryByText(/0\.0\.0/)).not.toBeInTheDocument();
  });

  it("focuses Close, closes with Escape, and performs no lifecycle action on open", () => {
    const subject = renderSettings();
    const dialog = screen.getByRole("dialog", { name: "Settings" });
    const close = screen.getByRole("button", { name: "Close Settings" });
    expect(close).toHaveFocus();

    expect(subject.ensureChecked).not.toHaveBeenCalled();
    expect(subject.onSelectProfile).not.toHaveBeenCalled();
    expect(subject.onSelectLanguage).not.toHaveBeenCalled();
    expect(subject.onResetNarrationSettings).not.toHaveBeenCalled();
    expect(subject.onRecoveryEpisodeReset).not.toHaveBeenCalled();

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(subject.onClose).toHaveBeenCalledTimes(1);
  });

  it("VF-0121 handles Escape at the viewport when acquisition replaces the focused Review button", async () => {
    const hardware = hardwareSource();
    hardware.publish({
      ...hardware.observe(),
      status: "compatible",
      profiles: [
        {
          profileId: CHATTERBOX_BILINGUAL_PROFILE_ID,
          role: "standard",
          supportState: "supported",
          state: "compatible",
          reason: undefined,
        },
      ],
    });
    const client = new OptionalChatterboxClient(async (command) => ({
      ...new OptionalChatterboxClient().observe(),
      state: command === "select_optional_chatterbox" ? "confirming" : "absent",
      ...(command === "select_optional_chatterbox"
        ? { confirmationId: "1" }
        : {}),
      failure: null,
    }));
    const view = renderSettings({
      hardwareCompatibility:
        hardware as unknown as HardwareProfileCompatibilityCoordinator,
    });
    view.rerenderSettings({ optionalChatterbox: client });
    const review = await screen.findByRole("button", {
      name: "Review Chatterbox download",
    });
    review.focus();
    expect(review).toHaveFocus();
    fireEvent.click(review);
    await screen.findByRole("button", { name: "Download Chatterbox" });
    expect(review.isConnected).toBe(false);
    expect(document.body).toHaveFocus();
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(false);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(view.onClose).toHaveBeenCalledTimes(1);

    view.rerenderSettings({ open: false });
    expect(fireEvent.keyDown(document.body, { key: "Escape" })).toBe(true);
    expect(view.onClose).toHaveBeenCalledTimes(1);
  });

  it("routes a changed reading control through the existing preference boundary", () => {
    const subject = renderSettings();
    fireEvent.change(screen.getByLabelText("Content width"), {
      target: { value: "wide" },
    });
    expect(subject.onReaderPreferenceChange).toHaveBeenCalledWith(
      "contentWidth",
      "wide",
    );
  });

  it("EXP-0016 F03 blocks only activation on an incompatible device until a compatible recheck", async () => {
    const detect = vi
      .fn(async () => chatterboxReport())
      .mockResolvedValueOnce(chatterboxReport(11));
    const hardware = chatterboxHardware(detect);
    const initial = await hardware.ensureChecked();
    expect(initial.status).toBe("compatible");
    expect(
      initial.profiles.find(
        (profile) => profile.profileId === CHATTERBOX_BILINGUAL_PROFILE_ID,
      )?.state,
    ).toBe("incompatible");
    const subject = renderSettings({
      chatterboxState: "installed",
      hardwareCompatibility: hardware,
    });
    const activate = await screen.findByRole("button", {
      name: "Activate Chatterbox",
    });
    expect(activate).toBeDisabled();
    fireEvent.click(activate);
    expect(subject.onActivateChatterbox).not.toHaveBeenCalled();
    expect(subject.onRecoveryEpisodeReset).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Remove Chatterbox" }),
    ).toBeEnabled();
    const message = screen.getByText(
      /does not currently meet the Chatterbox requirements/,
    );
    expect(message).toBeVisible();
    expect(
      screen.queryByText(/Activate it before starting narration/),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Check compatibility again" }),
    );
    await waitFor(() => expect(activate).toBeEnabled());
    expect(message).not.toBeInTheDocument();
    expect(subject.onActivateChatterbox).not.toHaveBeenCalled();
    expect(subject.download).not.toHaveBeenCalled();

    let rejectProbe!: (failure: Error) => void;
    detect.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectProbe = reject;
        }),
    );
    act(() => {
      void hardware.check("operating-system-resume");
    });
    expect(hardware.observe().status).toBe("checking");
    expect(activate).toBeEnabled();
    await act(async () => {
      rejectProbe(
        new HostProfileDetectionClientError("host-profile-probe-busy"),
      );
      await hardware.ensureChecked();
    });
    expect(hardware.observe().status).toBe("busy");
    expect(activate).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Remove Chatterbox" }),
    ).toBeEnabled();
  });

  it("clears an existing recovery episode after Chatterbox activates", async () => {
    const hardware = chatterboxHardware();
    await hardware.ensureChecked();
    const subject = renderSettings({
      chatterboxState: "installed",
      hardwareCompatibility: hardware,
    });

    fireEvent.click(
      await screen.findByRole("button", { name: "Activate Chatterbox" }),
    );

    await waitFor(() =>
      expect(subject.onActivateChatterbox).toHaveBeenCalledTimes(1),
    );
    expect(subject.onRecoveryEpisodeReset).toHaveBeenCalledTimes(1);
  });

  it("derives the installed Chatterbox active state from compatibility selection", async () => {
    renderSettings({ chatterboxState: "installed", chatterboxActive: true });

    expect(
      await screen.findByText(
        "The verified Chatterbox package is installed and selected.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Activate Chatterbox" }),
    ).not.toBeInTheDocument();
  });

  it("preserves recovery when Chatterbox activation is rejected", async () => {
    const hardware = chatterboxHardware();
    await hardware.ensureChecked();
    const subject = renderSettings({
      chatterboxState: "installed",
      hardwareCompatibility: hardware,
      onActivateChatterbox: vi.fn(async () => false),
    });

    fireEvent.click(
      await screen.findByRole("button", { name: "Activate Chatterbox" }),
    );

    await waitFor(() =>
      expect(subject.onActivateChatterbox).toHaveBeenCalledTimes(1),
    );
    expect(subject.onRecoveryEpisodeReset).not.toHaveBeenCalled();
  });

  it("rechecks fresh hardware facts without activating Chatterbox", async () => {
    const subject = renderSettings({ chatterboxState: "failed" });

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Recheck device compatibility",
      }),
    );

    await waitFor(() =>
      expect(subject.checkCompatibility).toHaveBeenCalledWith(
        "explicit-recheck",
      ),
    );
    expect(subject.onActivateChatterbox).not.toHaveBeenCalled();
  });
});

it("R8-06 contains late programmatic focus and removes the guard on close and unmount", async () => {
  const outside = document.createElement("button");
  document.body.append(outside);
  const view = renderSettings();
  try {
    const close = screen.getByRole("button", { name: "Close Settings" });
    await waitFor(() => expect(close).toHaveFocus());
    outside.focus();
    expect(close).toHaveFocus();
    const inside = screen.getByLabelText("Text size");
    inside.focus();
    expect(inside).toHaveFocus();
    view.rerenderSettings({ open: false });
    outside.focus();
    expect(outside).toHaveFocus();
    view.rerenderSettings({ open: true });
    outside.focus();
    expect(
      screen.getByRole("button", { name: "Close Settings" }),
    ).toHaveFocus();
    view.unmount();
    outside.focus();
    expect(outside).toHaveFocus();
  } finally {
    view.unmount();
    outside.remove();
  }
});
