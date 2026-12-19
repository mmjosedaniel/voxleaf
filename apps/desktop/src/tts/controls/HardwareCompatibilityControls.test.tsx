import { decodeHostProfileCompatibilityReportV1 } from "@voxleaf/shared";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { NarrationLanguagePreferenceRepository } from "../../persistence/narration-language-preference";
import { HardwareCompatibilityControls } from "./HardwareCompatibilityControls";
import { HardwareProfileCompatibilityCoordinator } from "../hardware-profile-compatibility";
import {
  PIPER_SPANISH_CPU_PROFILE_ID,
  PIPER_ENGLISH_CPU_PROFILE_ID,
} from "../hardware-profile-registry";

afterEach(() => {
  cleanup();
});

function unknownQuantity() {
  return { status: "unknown" as const };
}

function knownQuantity(value: number) {
  return { status: "known" as const, value };
}

function unavailableProvider() {
  return {
    availability: "unavailable" as const,
    deviceClass: "unknown" as const,
    dedicatedMemoryMiB: unknownQuantity(),
    availableDedicatedMemoryMiB: unknownQuantity(),
    precisions: {
      float32: "unavailable" as const,
      float16: "unavailable" as const,
      bfloat16: "unavailable" as const,
      int8: "unavailable" as const,
    },
  };
}

function compatibleReport(
  availableRamMiB = 16_384,
  availableDedicatedVramMiB = 9_216,
) {
  return decodeHostProfileCompatibilityReportV1({
    schemaVersion: 1,
    probeStatus: "complete",
    platform: {
      operatingSystem: "windows",
      architecture: "x86_64",
    },
    processor: { logicalProcessorCount: knownQuantity(12) },
    memory: {
      totalPhysicalMiB: knownQuantity(24_576),
      availablePhysicalMiB: knownQuantity(availableRamMiB),
    },
    storage: {
      applicationVolumeAvailableMiB: knownQuantity(40_960),
    },
    providers: {
      cpu: {
        availability: "available",
        deviceClass: "cpu",
        dedicatedMemoryMiB: knownQuantity(0),
        availableDedicatedMemoryMiB: knownQuantity(0),
        precisions: {
          float32: "available",
          float16: "unknown",
          bfloat16: "unknown",
          int8: "unknown",
        },
      },
      cuda: {
        availability: "available",
        deviceClass: "discrete-gpu",
        dedicatedMemoryMiB: knownQuantity(12_288),
        availableDedicatedMemoryMiB: knownQuantity(availableDedicatedVramMiB),
        precisions: {
          float32: "available",
          float16: "available",
          bfloat16: "available",
          int8: "unknown",
        },
      },
      directml: {
        availability: "unknown",
        deviceClass: "unknown",
        dedicatedMemoryMiB: unknownQuantity(),
        availableDedicatedMemoryMiB: unknownQuantity(),
        precisions: {
          float32: "unknown",
          float16: "unknown",
          bfloat16: "unknown",
          int8: "unknown",
        },
      },
      rocm: unavailableProvider(),
      metal: unavailableProvider(),
    },
  });
}

function languagePreference(): NarrationLanguagePreferenceRepository {
  return {
    read: vi.fn(async () => ({
      status: "ready" as const,
      language: "es" as const,
    })),
    write: vi.fn(async () => ({ status: "saved" as const })),
    reset: vi.fn(async () => ({ status: "saved" as const })),
  };
}

function coordinator(
  options: {
    availableRamMiB?: number;
    availableDedicatedVramMiB?: number;
    languagePreference?: NarrationLanguagePreferenceRepository;
  } = {},
) {
  return new HardwareProfileCompatibilityCoordinator({
    detector: {
      detect: vi.fn(async () =>
        compatibleReport(
          options.availableRamMiB ?? 16_384,
          options.availableDedicatedVramMiB ?? 9_216,
        ),
      ),
    },
    languagePreferenceRepository:
      options.languagePreference ?? languagePreference(),
  });
}

async function ensureChecked(
  subject: HardwareProfileCompatibilityCoordinator,
): Promise<void> {
  await act(async () => {
    await subject.ensureChecked();
  });
}

describe("hardware compatibility controls", () => {
  it.each(["language", "reset"] as const)(
    "SPM-02 explains rejected %s and clears feedback after retry",
    async (action) => {
      const subject = coordinator();
      const operation = vi.fn(async () => false);
      render(
        <HardwareCompatibilityControls
          coordinator={subject}

          onSelectLanguage={operation}
          onResetNarrationSettings={operation}
        />,
      );
      await ensureChecked(subject);
      const trigger =
        action === "reset"
          ? screen.getByRole("button", { name: "Reset narration settings" })
          : screen.getByRole("radio", {
              name: "English · Joe",
            });
      fireEvent.click(trigger);
      if (action === "reset")
        fireEvent.click(screen.getByRole("button", { name: "Confirm reset" }));
      const message =
        action === "reset"
          ? "Not all narration settings were reset. Review the current values and try again."
          : "The narration selection could not be applied. Review the current values and try again.";
      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(message),
      );
      operation.mockResolvedValue(true);
      fireEvent.click(trigger);
      if (action === "reset")
        fireEvent.click(screen.getByRole("button", { name: "Confirm reset" }));
      await waitFor(() =>
        expect(screen.queryByText(message)).not.toBeInTheDocument(),
      );
    },
  );
  it.each([
    ["language", "selectLanguage", ["en"]],
    ["reset", "resetLanguage", []],
  ] as const)(
    "orders deferred %s settings changes",
    async (operation, method, args) => {
      for (const callbackProvided of [false, true]) {
        for (const accepted of [false, true]) {
          const subject = coordinator();
          let settle!: (value: boolean) => void;
          const pending = new Promise<boolean>((resolve) => {
            settle = resolve;
          });
          const events: string[] = [];
          const fallback = vi
            .spyOn(subject, method)
            .mockImplementation(function (
              this: HardwareProfileCompatibilityCoordinator,
            ) {
              expect(this).toBe(subject);
              events.push("operation");
              return pending;
            });
          const callback = vi.fn(() => {
            events.push("operation");
            return pending;
          });
          const onRecoveryEpisodeReset = vi.fn(() => {
            events.push("recovery");
          });
          const onSelectionPendingChange = vi.fn((value: boolean) => {
            events.push(`pending:${value}`);
          });
          const callbacks = !callbackProvided
            ? {}
            : operation === "language"
              ? { onSelectLanguage: callback }
              : { onResetNarrationSettings: callback };
          const rendered = render(
            <HardwareCompatibilityControls
              coordinator={subject}

              onRecoveryEpisodeReset={onRecoveryEpisodeReset}
              onSelectionPendingChange={onSelectionPendingChange}
              {...callbacks}
            />,
          );
          await ensureChecked(subject);
          const radios = screen.getAllByRole("radio");
          const reset = screen.getByRole("button", {
            name: "Reset narration settings",
          });
          const trigger =
            operation === "reset"
              ? reset
              : screen.getByRole("radio", {
                  name: "English · Joe",
                });
          fireEvent.click(trigger);
          if (operation === "reset") {
            expect(events).toEqual([]);
            fireEvent.click(
              screen.getByRole("button", { name: "Confirm reset" }),
            );
          }
          expect(events).toEqual(["pending:true", "operation"]);
          expect(screen.getAllByRole("radio")).toEqual(radios);
          for (const control of [...radios, reset]) {
            expect(control).toBeInTheDocument();
            expect(control).toBeDisabled();
          }
          expect(screen.getByRole("status")).toHaveTextContent(
            "Applying narration settings. Existing settings remain available.",
          );
          expect(onRecoveryEpisodeReset).not.toHaveBeenCalled();
          if (callbackProvided) {
            expect(callback).toHaveBeenCalledExactlyOnceWith(...args);
            expect(fallback).not.toHaveBeenCalled();
          } else {
            expect(fallback).toHaveBeenCalledExactlyOnceWith(...args);
            expect(callback).not.toHaveBeenCalled();
          }
          await act(async () => {
            settle(accepted);
            await pending;
          });
          expect(events).toEqual([
            "pending:true",
            "operation",
            "pending:false",
          ]);
          expect(onSelectionPendingChange.mock.calls).toEqual([
            [true],
            [false],
          ]);
          // The selection action already owns the refresh. Do not probe again.
          expect(onRecoveryEpisodeReset).not.toHaveBeenCalled();
          for (const control of [...radios, reset])
            expect(control).toBeEnabled();
          if (accepted)
            expect(screen.queryByRole("status")).not.toBeInTheDocument();
          else
            expect(screen.getByRole("status")).toHaveTextContent("try again");
          rendered.unmount();
        }
      }
    },
  );

  it("keeps deferred explicit recheck outside selection pending", async () => {
    const subject = coordinator({ availableRamMiB: 0 });
    await ensureChecked(subject);
    let settle!: (value: ReturnType<typeof subject.observe>) => void;
    const pending = new Promise<ReturnType<typeof subject.observe>>(
      (resolve) => {
        settle = resolve;
      },
    );
    const check = vi.spyOn(subject, "check").mockImplementation(function (
      this: HardwareProfileCompatibilityCoordinator,
    ) {
      expect(this).toBe(subject);
      return pending;
    });
    const onRecoveryEpisodeReset = vi.fn();
    const onSelectionPendingChange = vi.fn();
    render(
      <HardwareCompatibilityControls
        coordinator={subject}

        onRecoveryEpisodeReset={onRecoveryEpisodeReset}
        onSelectionPendingChange={onSelectionPendingChange}
      />,
    );
    const recheck = screen.getByRole("button", {
      name: "Retry",
    });
    recheck.focus();
    fireEvent.click(recheck);
    expect(recheck).toHaveAttribute("aria-disabled", "true");
    expect(recheck.tabIndex).toBe(-1);
    fireEvent.click(recheck);
    expect(check).toHaveBeenCalledExactlyOnceWith("explicit-recheck");
    expect(onRecoveryEpisodeReset).not.toHaveBeenCalled();
    expect(onSelectionPendingChange).not.toHaveBeenCalled();
    await act(async () => {
      settle(subject.observe());
      await pending;
    });
    expect(onRecoveryEpisodeReset).toHaveBeenCalledOnce();
    expect(onSelectionPendingChange).not.toHaveBeenCalled();
    expect(recheck).toHaveFocus();
    expect(recheck).toHaveAttribute("aria-disabled", "false");
  });

  it("keeps both Piper profiles without diagnostics or a recheck while waiting for the voice", async () => {
    const subject = coordinator();
    render(<HardwareCompatibilityControls coordinator={subject} />);
    await ensureChecked(subject);
    expect(
      screen.queryByRole("list", { name: "Device compatibility" }),
    ).toBeNull();
    const profiles = subject.observe().profiles;
    expect(profiles).toHaveLength(2);
    for (const profileId of [
      PIPER_SPANISH_CPU_PROFILE_ID,
      PIPER_ENGLISH_CPU_PROFILE_ID,
    ]) {
      expect(profiles).toContainEqual(
        expect.objectContaining({ profileId, state: "compatible" }),
      );
    }
    expect(screen.getByText("Checking voice…")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /Retry|Check compatibility again/ }),
    ).toBeNull();
  });
  it("keeps narration settings populated and announces a pending selection", async () => {
    const subject = coordinator();
    let settle: ((value: boolean) => void) | undefined;
    const onSelectLanguage = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          settle = resolve;
        }),
    );
    render(
      <HardwareCompatibilityControls
        coordinator={subject}

        onSelectLanguage={onSelectLanguage}
      />,
    );
    await ensureChecked(subject);
    const profile = await screen.findByRole("radio", {
      name: "English · Joe",
    });

    fireEvent.click(profile);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Applying narration settings. Existing settings remain available.",
    );
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
    expect(profile).toBeInTheDocument();
    expect(profile).toBeDisabled();
    expect(screen.queryByRole("button", { name: /cancel/i })).toBeNull();

    settle?.(true);
    await waitFor(() => expect(profile).toBeEnabled());
  });

  it("offers an accessible bilingual radio group and selects the admitted English fallback", async () => {
    const languageRepository = languagePreference();
    const subject = coordinator({ languagePreference: languageRepository });
    render(<HardwareCompatibilityControls coordinator={subject} />);
    await ensureChecked(subject);
    await waitFor(() => expect(subject.observe().status).toBe("compatible"));

    const group = screen.getByRole("group", {
      name: "Narration language",
    });
    expect(group).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Spanish · Davefx" }),
    ).toBeChecked();
    const english = screen.getByRole("radio", { name: "English · Joe" });
    english.focus();
    fireEvent.click(english);

    await waitFor(() =>
      expect(languageRepository.write).toHaveBeenCalledWith("en"),
    );
    expect(english).toHaveFocus();
    expect(english).toBeChecked();
    const status = screen.getByText("Checking voice…");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(screen.getByRole("radio", { name: "English · Joe" })).toBeVisible();
    expect(subject.activeProfileId()).toBe(PIPER_ENGLISH_CPU_PROFILE_ID);
  });

  it("EXP-0016 F01 leaves profile and partial reset available when language storage is unavailable", async () => {
    const language = languagePreference();
    vi.mocked(language.read).mockResolvedValueOnce({
      status: "unavailable",
      language: "en",
    });
    const subject = coordinator({ languagePreference: language });
    const reset = vi.fn(async () => false);
    render(
      <HardwareCompatibilityControls
        coordinator={subject}

        onResetNarrationSettings={reset}
      />,
    );
    await ensureChecked(subject);
    expect(screen.getByRole("radio", { name: "English · Joe" })).toBeChecked();
    expect(
      screen.getByRole("radio", { name: "Spanish · Davefx" }),
    ).toBeDisabled();
    expect(
      screen.getByText(/language preference storage is unavailable/i),
    ).toBeVisible();
    expect(screen.getByRole("radio", { name: "English · Joe" })).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: "Reset narration settings" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm reset" }));
    expect(
      await screen.findByText(/Not all narration settings were reset/),
    ).toBeVisible();
    expect(reset).toHaveBeenCalledOnce();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    });
    expect(
      screen.getByRole("radio", { name: "Spanish · Davefx" }),
    ).toBeEnabled();
    expect(
      screen.queryByText(/language preference storage is unavailable/i),
    ).toBeNull();
  });

  it("exposes one explicit narration reset that returns language to English", async () => {
    const languageRepository = languagePreference();
    const subject = coordinator({ languagePreference: languageRepository });
    const onResetNarrationSettings = vi.fn(async () => subject.resetLanguage());
    render(
      <HardwareCompatibilityControls
        coordinator={subject}

        onResetNarrationSettings={onResetNarrationSettings}
      />,
    );
    await ensureChecked(subject);
    await waitFor(() => expect(subject.observe().status).toBe("compatible"));

    fireEvent.click(
      screen.getByRole("button", { name: "Reset narration settings" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm reset" }));
    await waitFor(() =>
      expect(
        screen.getByRole("radio", { name: "English · Joe" }),
      ).toBeChecked(),
    );
    expect(onResetNarrationSettings).toHaveBeenCalledOnce();
    expect(languageRepository.reset).toHaveBeenCalledOnce();
  });

  it("keeps unavailable and failure presentation content-free", async () => {
    const unavailable = coordinator({
      availableRamMiB: 0,
    });
    const { unmount } = render(
      <HardwareCompatibilityControls coordinator={unavailable} />,
    );
    await ensureChecked(unavailable);
    await waitFor(() =>
      expect(
        screen.getByText(
          /Device requirements not met\. The required free memory is not available\./,
        ),
      ).toBeInTheDocument(),
    );
    expect(document.body.textContent).not.toContain("24576");
    expect(document.body.textContent).not.toContain("C:\\");
    unmount();

    const failed = new HardwareProfileCompatibilityCoordinator({
      languagePreferenceRepository: languagePreference(),
      detector: {
        detect: vi
          .fn(async () => compatibleReport())
          .mockRejectedValueOnce(new Error("private-adapter-name")),
      },
    });
    render(<HardwareCompatibilityControls coordinator={failed} />);
    await ensureChecked(failed);
    await waitFor(() =>
      expect(screen.getByText("Voice check failed.")).toBeInTheDocument(),
    );
    expect(document.body.textContent).not.toContain("private-adapter-name");
    const retry = screen.getByRole("button", { name: "Retry" });
    retry.focus();
    fireEvent.click(retry);
    await waitFor(() => expect(failed.observe().status).toBe("compatible"));
    await waitFor(() => expect(retry).not.toBeInTheDocument());
    expect(screen.getByRole("radio", { checked: true })).toHaveFocus();
    expect(screen.queryByText("Voice check failed.")).toBeNull();
  });
});
