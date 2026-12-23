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

import { version as applicationVersion } from "../../src-tauri/tauri.conf.json";
import { DEFAULT_READER_PREFERENCES } from "../reader/reader-preferences";
import { PIPER_ENGLISH_CPU_PROFILE_ID } from "../tts/hardware-profile-registry";
import { HardwareProfileCompatibilityCoordinator } from "../tts/hardware-profile-compatibility";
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
    readonly open?: boolean;
    readonly desktop?: boolean;
    readonly narrationCoordinator?: ProductNarrationCoordinator;
    readonly hardwareCompatibility?: HardwareProfileCompatibilityCoordinator;
  } = {},
) {
  const hardwareCompatibility =
    overrides.hardwareCompatibility ??
    new HardwareProfileCompatibilityCoordinator();
  const ensureChecked = vi.spyOn(hardwareCompatibility, "ensureChecked");
  const checkCompatibility = vi.spyOn(hardwareCompatibility, "check");
  const onClose = overrides.onClose ?? vi.fn();
  const onReaderPreferenceChange = vi.fn();
  const onSelectLanguage = vi.fn(async () => true);
  const onResetNarrationSettings = vi.fn(async () => true);
  const onRecoveryEpisodeReset = vi.fn();

  const element = (
    <ReaderSettingsDialog
      desktop={overrides.desktop ?? true}
      open={overrides.open ?? true}
      {...(overrides.narrationCoordinator === undefined
        ? {}
        : { narrationCoordinator: overrides.narrationCoordinator })}
      onClose={onClose}
      appearance={{
        preferences: DEFAULT_READER_PREFERENCES,
        status: "ready",
        canPersist: true,
      }}
      onReaderPreferenceChange={onReaderPreferenceChange}
      hardwareCompatibility={hardwareCompatibility}
      onSelectLanguage={onSelectLanguage}
      onResetNarrationSettings={onResetNarrationSettings}
      onRecoveryEpisodeReset={onRecoveryEpisodeReset}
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
    ensureChecked,
    checkCompatibility,
    onClose,
    onReaderPreferenceChange,
    onSelectLanguage,
    onResetNarrationSettings,
    onRecoveryEpisodeReset,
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
      Pick<ProductNarrationSnapshot, "availability" | "language" | "profileId">
    >({
      availability: "checking",
      language: "en",
      profileId: PIPER_ENGLISH_CPU_PROFILE_ID,
    }),
    checkAvailability: vi.fn(),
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

describe("reader Settings dialog", () => {
  it("cancels a reset on Escape, clears unconfirmed intent on close and reports a partial reset across reopening", async () => {
    const hardware = hardwareSource();
    hardware.publish({ ...hardware.observe(), status: "compatible" });
    const view = renderSettings({
      hardwareCompatibility:
        hardware as unknown as HardwareProfileCompatibilityCoordinator,
    });
    const trigger = () =>
      screen.getByRole("button", { name: "Reset narration settings" });
    const confirm = () =>
      screen.queryByRole("button", { name: "Confirm reset" });
    fireEvent.click(trigger());
    expect(
      screen.getByRole("group", {
        name: "This stops playback and restores English narration and 1× speed.",
      }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(trigger()).toHaveFocus();
    expect(view.onClose).not.toHaveBeenCalled();
    fireEvent.click(trigger());
    view.rerenderSettings({ open: false });
    view.rerenderSettings({ open: true });
    expect(confirm()).toBeNull();
    expect(view.onResetNarrationSettings).not.toHaveBeenCalled();
    let finish!: (accepted: boolean) => void;
    const reset = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
    );
    view.rerenderSettings({ onResetNarrationSettings: reset });
    fireEvent.click(trigger());
    fireEvent.click(confirm()!);
    view.rerenderSettings({ open: false });
    await act(async () => finish(false));
    view.rerenderSettings({ open: true });
    expect(
      screen.getByText(/Not all narration settings were reset/),
    ).toBeVisible();
    expect(reset).toHaveBeenCalledOnce();
  });

  it("shows browser reading controls without Windows actions or diagnostics", () => {
    const subject = renderSettings({ desktop: false });
    expect(screen.getByText("Open the Windows app to listen.")).toBeVisible();
    expect(screen.queryByText("Narration diagnostics")).toBeNull();
    expect(screen.queryByText("Reset narration settings")).toBeNull();
    fireEvent.click(screen.getByText("About"));
    expect(screen.queryByText(/uninstall|version unavailable/i)).toBeNull();
    expect(screen.queryByText(`VoxLeaf ${applicationVersion}`)).toBeNull();
    expect(subject.checkCompatibility).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(subject.onReaderPreferenceChange).toHaveBeenCalledWith(
      "theme",
      "dark",
    );
  });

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
    fireEvent.click(screen.getByRole("button", { name: "Confirm reset" }));
    subject.rerenderSettings({ open: false, onResetNarrationSettings: reset });
    subject.rerenderSettings({ open: true, onResetNarrationSettings: reset });
    try {
      expect(screen.getByRole("radio", { name: /Davefx/ })).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Reset narration settings" }),
      ).toBeDisabled();
    } finally {
      // A newer App-owned operation must remain locked when the retired
      // controls finish their own callback after the dialog was reopened.
      subject.rerenderSettings({ narrationSettingsPending: true });
      await act(async () => finish(true));
    }
    expect(screen.getByRole("radio", { name: /Davefx/ })).toBeDisabled();
    subject.rerenderSettings({ narrationSettingsPending: false });
    expect(screen.getByRole("radio", { name: /Davefx/ })).toBeEnabled();
  });

  it("observes narration replacement and fallback transitions only while Settings is open", async () => {
    const first = narrationSource();
    const second = narrationSource();
    const hardware = hardwareSource();
    hardware.publish({
      ...hardware.observe(),
      status: "compatible",
      activeProfileId: PIPER_ENGLISH_CPU_PROFILE_ID,
    });
    const firstCoordinator = first as unknown as ProductNarrationCoordinator;
    const secondCoordinator = second as unknown as ProductNarrationCoordinator;
    const subject = renderSettings({
      open: false,
      narrationCoordinator: firstCoordinator,
      hardwareCompatibility:
        hardware as unknown as HardwareProfileCompatibilityCoordinator,
    });
    expect(first.listeners.size).toBe(0);
    expect(hardware.listeners.size).toBe(0);
    subject.rerenderSettings({ open: true });
    expect(screen.queryByText("Narration diagnostics")).toBeNull();
    expect(first.listeners.size).toBe(1);
    expect(hardware.listeners.size).toBe(1);
    act(() => first.publish({ ...first.observe(), availability: "available" }));
    expect(screen.queryByText(/Voice available|Checking voice/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Retry|Check compatibility again/ }),
    ).toBeNull();
    subject.rerenderSettings({
      open: true,
      narrationCoordinator: secondCoordinator,
    });
    expect(first.listeners.size).toBe(0);
    expect(second.listeners.size).toBe(1);
    expect(screen.getByText("Checking voice…")).toBeVisible();
    act(() =>
      second.publish({ ...second.observe(), availability: "unavailable" }),
    );
    act(() => first.publish({ ...first.observe(), availability: "checking" }));
    expect(screen.getByText(/Voice not configured/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
    subject.rerenderSettings({ open: true, narrationCoordinator: undefined });
    expect(second.listeners.size).toBe(0);
    expect(screen.getByText("Checking voice…")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    subject.rerenderSettings({
      open: true,
      narrationCoordinator: secondCoordinator,
    });
    expect(second.listeners.size).toBe(1);
    subject.rerenderSettings({ open: false });
    expect(
      first.listeners.size + second.listeners.size + hardware.listeners.size,
    ).toBe(0);
    subject.rerenderSettings({
      open: true,
      narrationCoordinator: secondCoordinator,
    });
    expect(second.listeners.size).toBe(1);
    expect(hardware.listeners.size).toBe(1);
    subject.unmount();
    expect(second.listeners.size + hardware.listeners.size).toBe(0);
    for (const source of [first, second]) {
      for (const action of [
        source.checkAvailability,
        source.start,
        source.stop,
        source.close,
      ]) {
        expect(action).not.toHaveBeenCalled();
      }
    }
    expect(hardware.check).not.toHaveBeenCalled();
    expect(hardware.ensureChecked).not.toHaveBeenCalled();
    expect(hardware.close).not.toHaveBeenCalled();
  });

  it("updates hardware status and isolates a replacement source", async () => {
    const first = hardwareSource();
    const second = hardwareSource();
    const subject = renderSettings({
      hardwareCompatibility:
        first as unknown as HardwareProfileCompatibilityCoordinator,
    });
    const failed = {
      ...first.observe(),
      status: "failed" as const,
    };
    act(() => first.publish(failed));
    expect(screen.getByText("Voice check failed.")).toBeInTheDocument();
    subject.rerenderSettings({
      hardwareCompatibility:
        second as unknown as HardwareProfileCompatibilityCoordinator,
    });
    expect(first.listeners.size).toBe(0);
    expect(second.listeners.size).toBe(1);
    act(() => second.publish(failed));
    act(() => first.publish({ ...failed, status: "checking", profiles: [] }));
    expect(screen.getByText("Voice check failed.")).toBeInTheDocument();
    expect(subject.checkCompatibility).not.toHaveBeenCalled();
    expect(second.check).not.toHaveBeenCalled();
    subject.unmount();
    expect(second.listeners.size).toBe(0);
  });

  it.each(["retry", "elsewhere"])(
    "restores focus only for the retiring Retry action (focus on %s)",
    async (focus) => {
      const hardware = hardwareSource();
      hardware.publish({
        ...hardware.observe(),
        status: "compatible",
        activeProfileId: PIPER_ENGLISH_CPU_PROFILE_ID,
      });
      const voice = narrationSource();
      voice.publish({ ...voice.observe(), availability: "check-failed" });
      const view = renderSettings({
        hardwareCompatibility:
          hardware as unknown as HardwareProfileCompatibilityCoordinator,
        narrationCoordinator: voice as unknown as ProductNarrationCoordinator,
      });
      hardware.check.mockResolvedValue(hardware.observe());
      view.onRecoveryEpisodeReset.mockImplementation(() =>
        voice.publish({ ...voice.observe(), availability: "checking" }),
      );
      const retry = screen.getByRole("button", { name: "Retry" });
      const selected = screen.getByRole("radio", { name: "English · Joe" });
      const theme = screen.getByRole("radio", { name: "Dark" });
      retry.focus();
      await act(async () => {
        fireEvent.click(retry);
      });
      expect(retry).toHaveFocus();
      expect(retry).toHaveAttribute("aria-disabled", "true");
      expect(selected).toBeEnabled();
      act(() =>
        voice.publish({ ...voice.observe(), availability: "check-timeout" }),
      );
      expect(retry).toHaveFocus();
      expect(retry).toHaveAttribute("aria-disabled", "false");
      await act(async () => {
        fireEvent.click(retry);
      });
      if (focus === "elsewhere") theme.focus();
      act(() =>
        voice.publish({ ...voice.observe(), availability: "available" }),
      );
      expect(retry).not.toBeInTheDocument();
      expect(focus === "elsewhere" ? theme : selected).toHaveFocus();
      expect(hardware.check).toHaveBeenCalledTimes(2);
    },
  );

  it("offers Retry for a storage failure without resetting recovery from a superseded probe", async () => {
    const hardware = hardwareSource();
    const failed = {
      ...hardware.observe(),
      status: "compatible",
      activeProfileId: PIPER_ENGLISH_CPU_PROFILE_ID,
      languagePreferenceStatus: "unavailable",
      canPersistLanguage: false,
    } as const;
    hardware.publish(failed);
    const voice = narrationSource();
    voice.publish({ ...voice.observe(), availability: "available" });
    const view = renderSettings({
      hardwareCompatibility:
        hardware as unknown as HardwareProfileCompatibilityCoordinator,
      narrationCoordinator: voice as unknown as ProductNarrationCoordinator,
    });
    expect(
      screen.getByText(/language preference storage is unavailable/i),
    ).toBeVisible();
    hardware.check.mockResolvedValue(failed);
    const retry = screen.getByRole("button", { name: "Retry" });
    retry.focus();
    await act(async () => {
      fireEvent.click(retry);
      hardware.publish({
        ...failed,
        languagePreferenceStatus: "unsupported-version",
      });
    });
    expect(view.onRecoveryEpisodeReset).not.toHaveBeenCalled();
    expect(retry).not.toBeInTheDocument();
    expect(screen.getByText(/newer saved language preference/)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Close Settings" }),
    ).toHaveFocus();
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
    const summary = within(dialog).getByText("About");
    expect(
      screen.queryByRole("button", { name: /Retry|Check compatibility again/ }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Reset narration settings" }),
    ).toBeDisabled();
    summary.focus();
    fireEvent.keyDown(summary, { key: "Tab" });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(summary).toHaveFocus();
  });

  it("keeps recheck out of initial checks and playback speed in the compact bar", () => {
    renderSettings();
    const dialog = screen.getByRole("dialog", { name: "Settings" });
    expect(
      within(dialog)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Reading", "Appearance", "Narration"]);
    expect(
      within(dialog).queryByText(/Quick start|Prepared playback/),
    ).toBeNull();
    expect(dialog).not.toHaveAttribute("aria-describedby");
    expect(
      within(dialog).queryByRole("button", {
        name: /Retry|Check compatibility again/,
      }),
    ).toBeNull();
    expect(within(dialog).queryByLabelText("Prepared audio target")).toBeNull();
    expect(within(dialog).getByLabelText("Text size")).toHaveValue("standard");
    expect(within(dialog).getByRole("radio", { name: "System" })).toBeChecked();
    fireEvent.click(within(dialog).getByText("About"));
    expect(
      within(dialog).queryByLabelText("Playback speed"),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(/open Installed apps in Windows Settings/),
    ).toHaveTextContent(
      /Only the standalone installer lets you choose whether to remove preferences and reading positions/,
    );
  });

  it("shows the packaged version when About is expanded", () => {
    renderSettings();
    fireEvent.click(screen.getByText("About"));
    expect(screen.getByText(`VoxLeaf ${applicationVersion}`)).toBeVisible();
  });

  it("focuses Close, closes with Escape, and performs no lifecycle action on open", () => {
    const subject = renderSettings();
    const dialog = screen.getByRole("dialog", { name: "Settings" });
    const close = screen.getByRole("button", { name: "Close Settings" });
    expect(close).toHaveFocus();

    expect(subject.ensureChecked).not.toHaveBeenCalled();
    expect(subject.onSelectLanguage).not.toHaveBeenCalled();
    expect(subject.onResetNarrationSettings).not.toHaveBeenCalled();
    expect(subject.onRecoveryEpisodeReset).not.toHaveBeenCalled();

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(subject.onClose).toHaveBeenCalledTimes(1);
  });

  it("routes a changed reading control through the existing preference boundary", () => {
    const subject = renderSettings();
    const font = screen.getByRole("combobox", { name: "Font" });
    expect(font).toHaveValue("georgia");
    expect(
      within(font)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual([
      "Georgia",
      "Literata",
      "EB Garamond",
      "Source Sans 3",
      "Atkinson Hyperlegible Next",
    ]);
    fireEvent.change(font, { target: { value: "eb-garamond" } });
    expect(subject.onReaderPreferenceChange).toHaveBeenCalledWith(
      "fontFamily",
      "eb-garamond",
    );
    fireEvent.change(screen.getByLabelText("Content width"), {
      target: { value: "wide" },
    });
    expect(subject.onReaderPreferenceChange).toHaveBeenCalledWith(
      "contentWidth",
      "wide",
    );
  });

  it("rechecks fresh hardware facts without changing language", async () => {
    const hardwareCompatibility = new HardwareProfileCompatibilityCoordinator({
      detector: {
        detect: async () => {
          throw new Error("Unavailable");
        },
      },
    });
    await hardwareCompatibility.ensureChecked();
    const subject = renderSettings({ hardwareCompatibility });
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Retry",
      }),
    );

    await waitFor(() =>
      expect(subject.checkCompatibility).toHaveBeenCalledWith(
        "explicit-recheck",
      ),
    );
    expect(subject.onSelectLanguage).not.toHaveBeenCalled();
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
