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
import { DEFAULT_NARRATION_START_PREFERENCE_V1 } from "../persistence/narration-start-preference";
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
      fallbackNarrationStart={{
        selection: DEFAULT_NARRATION_START_PREFERENCE_V1,
        status: "ready",
        canPersist: true,
        onSelectionChange: vi.fn(),
      }}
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

    expect(prepared).toBeDisabled();
    act(() =>
      source.publish({ ...source.observe(), startPreferenceStatus: "ready" }),
    );
    expect(quick).toBeChecked();
    expect(quick).not.toHaveAttribute("tabindex", "-1");
    expect(prepared).not.toHaveAttribute("tabindex", "-1");
    expect(
      screen.queryByLabelText("Prepared audio target"),
    ).not.toBeInTheDocument();
    fireEvent.click(prepared);
    const message =
      "The startup preference could not be applied. Review the current value and try again.";
    await waitFor(() => expect(screen.getByText(message)).toBeInTheDocument());
    await act(async () => {
      fireEvent.click(prepared);
    });
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(prepared).toBeChecked();
    const target = screen.getByLabelText("Prepared audio target");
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
    expect(
      screen.queryByLabelText("Prepared audio target"),
    ).not.toBeInTheDocument();
  });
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
    const subject = renderSettings({
      open: false,
      narrationCoordinator: firstCoordinator,
      hardwareCompatibility:
        hardware as unknown as HardwareProfileCompatibilityCoordinator,
    });
    expect(first.listeners.size).toBe(0);
    expect(hardware.listeners.size).toBe(0);
    subject.rerenderSettings({ open: true });
    expect(screen.getByText("Narration diagnostics")).toBeInTheDocument();
    expect(first.listeners.size).toBe(1);
    expect(hardware.listeners.size).toBe(1);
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
    expect(second.listeners.size).toBe(1);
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
        source.setSelection,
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
    expect(
      screen.getByText("Voice check failed. Retry in Narration diagnostics."),
    ).toBeInTheDocument();
    subject.rerenderSettings({
      hardwareCompatibility:
        second as unknown as HardwareProfileCompatibilityCoordinator,
    });
    expect(first.listeners.size).toBe(0);
    expect(second.listeners.size).toBe(1);
    act(() => second.publish(failed));
    act(() => first.publish({ ...failed, status: "checking", profiles: [] }));
    expect(
      screen.getByText("Voice check failed. Retry in Narration diagnostics."),
    ).toBeInTheDocument();
    expect(subject.checkCompatibility).not.toHaveBeenCalled();
    expect(second.check).not.toHaveBeenCalled();
    subject.unmount();
    expect(second.listeners.size).toBe(0);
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
    fireEvent.click(within(dialog).getByText("Narration diagnostics"));
    expect(
      screen.getByRole("button", { name: "Check compatibility again" }),
    ).toBeDisabled();
    summary.focus();
    fireEvent.keyDown(summary, { key: "Tab" });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(summary).toHaveFocus();
  });

  it("groups diagnostics in Narration and keeps playback speed in the compact bar", () => {
    renderSettings();
    const dialog = screen.getByRole("dialog", { name: "Settings" });
    expect(
      within(dialog)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Reading", "Appearance", "Narration"]);
    expect(within(dialog).getByLabelText("Text size")).toHaveValue("standard");
    expect(within(dialog).getByRole("radio", { name: "System" })).toBeChecked();
    fireEvent.click(within(dialog).getByText("About"));
    expect(
      within(dialog).queryByLabelText("Playback speed"),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(/open Installed apps in Windows Settings/),
    ).toHaveTextContent(
      /choose whether to remove preferences and reading positions/,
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
    fireEvent.click(screen.getByText("Narration diagnostics"));
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Check compatibility again",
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
