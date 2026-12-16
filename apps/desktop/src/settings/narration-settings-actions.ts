import type { NarrationStartPreferenceRepository } from "../persistence/narration-start-preference";
import type { NarrationPlaybackPreferenceRepository } from "../persistence/narration-playback-preference";
import type { HardwareProfileCompatibilityCoordinator } from "../tts/hardware-profile-compatibility";
import type { NarrationLanguageV1 } from "../tts/narration-language";
import type { ProductNarrationCoordinator } from "../tts/product-narration-coordinator";

/** Reserve the operation before it can start, even when Settings closes. */
export function runPendingSettingsAction<T>(
  pending: { current: Promise<T> | undefined },
  action: () => Promise<T>,
  onPendingChange?: (active: boolean) => void,
): Promise<T> {
  if (pending.current !== undefined) return pending.current;
  onPendingChange?.(true);
  const operation = Promise.resolve()
    .then(action)
    .finally(() => {
      if (pending.current !== operation) return;
      pending.current = undefined;
      onPendingChange?.(false);
    });
  pending.current = operation;
  return operation;
}

type NarrationSettings = Pick<
  ProductNarrationCoordinator,
  | "stopForConfigurationChange"
  | "refreshSelectedProfile"
  | "resetStartPreference"
  | "resetPlaybackPreference"
> & {
  beginConfigurationChange?(): () => void;
};

async function stopForConfigurationChange(
  coordinator: NarrationSettings | undefined,
) {
  if (coordinator === undefined) return;
  if ((await coordinator.stopForConfigurationChange()) !== "contained")
    throw new Error("Narration cleanup did not complete.");
}

export function createNarrationSettingsActions() {
  return {
    async selectLanguage(
      language: NarrationLanguageV1,
      hardware: Pick<
        HardwareProfileCompatibilityCoordinator,
        "selectLanguage" | "check"
      > &
        Partial<Pick<HardwareProfileCompatibilityCoordinator, "observe">>,
      coordinator: NarrationSettings | undefined,
      isCurrent?: () => boolean,
    ): Promise<boolean> {
      if (
        isCurrent?.() === false ||
        hardware.observe?.().canPersistLanguage === false
      )
        return false;
      const release = coordinator?.beginConfigurationChange?.();
      try {
        await stopForConfigurationChange(coordinator);
        if (isCurrent?.() === false) return false;
        const selected = await hardware.selectLanguage(language);
        if (!selected || isCurrent?.() === false) return false;
        await hardware.check("explicit-recheck");
        if (isCurrent?.() === false) return false;
        await coordinator?.refreshSelectedProfile({
          resetRecovery: true,
          isCurrent,
        });
        return isCurrent?.() !== false;
      } finally {
        release?.();
      }
    },
    async reset({
      hardware,
      coordinator,
      startPreference,
      playbackPreference,
      onStartPreferenceReset,
    }: {
      hardware: Pick<
        HardwareProfileCompatibilityCoordinator,
        "resetLanguage" | "check"
      >;
      coordinator: NarrationSettings | undefined;
      startPreference: Pick<NarrationStartPreferenceRepository, "reset">;
      playbackPreference: Pick<NarrationPlaybackPreferenceRepository, "reset">;
      onStartPreferenceReset: () => void;
    }): Promise<boolean> {
      const release = coordinator?.beginConfigurationChange?.();
      try {
        await stopForConfigurationChange(coordinator);
        const languageReset = await hardware.resetLanguage();
        const startReset =
          coordinator === undefined
            ? (await startPreference.reset()).status === "saved"
            : await coordinator.resetStartPreference();
        const playbackReset =
          coordinator === undefined
            ? (await playbackPreference.reset()).status === "saved"
            : await coordinator.resetPlaybackPreference();
        if (startReset) {
          onStartPreferenceReset();
        }
        if (languageReset) {
          await hardware.check("explicit-recheck");
          await coordinator?.refreshSelectedProfile({
            resetRecovery: startReset && playbackReset,
          });
        }
        return languageReset && startReset && playbackReset;
      } finally {
        release?.();
      }
    },
  };
}
