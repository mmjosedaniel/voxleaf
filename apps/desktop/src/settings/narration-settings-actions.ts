import type { NarrationStartPreferenceRepository } from "../persistence/narration-start-preference";
import type { NarrationPlaybackPreferenceRepository } from "../persistence/narration-playback-preference";
import type { HardwareProfileCompatibilityCoordinator } from "../tts/hardware-profile-compatibility";
import type { NarrationLanguageV1 } from "../tts/narration-language";
import { profileSupportsNarrationLanguageV1 } from "../tts/narration-profile-language-registry";
import type { OptionalChatterboxClient } from "../tts/optional-chatterbox-client";
import type { ProductNarrationCoordinator } from "../tts/product-narration-coordinator";
import {
  CHATTERBOX_BILINGUAL_PROFILE_ID,
  PIPER_CPU_FALLBACK_PROFILE_ID,
  PIPER_ENGLISH_CPU_PROFILE_ID,
} from "../tts/hardware-profile-registry";
import type { HardwareCompatibilitySnapshotV1 } from "../tts/hardware-profile-compatibility";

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

type HardwareSettings = Pick<
  HardwareProfileCompatibilityCoordinator,
  "selectProfile" | "selectLanguage"
>;
type NarrationSettings = Pick<
  ProductNarrationCoordinator,
  | "stop"
  | "refreshSelectedProfile"
  | "resetStartPreference"
  | "resetPlaybackPreference"
> & {
  stopForConfigurationChange?(): Promise<"contained" | "failed">;
  beginConfigurationChange?(): () => void;
  isHealthyLoadedProfile?(profileId: string): boolean;
};

export function isSavedHealthyPiperSelection(
  profileId: string,
  snapshot: HardwareCompatibilitySnapshotV1 | undefined,
  coordinator: Pick<NarrationSettings, "isHealthyLoadedProfile"> | undefined,
): boolean {
  return (
    (profileId === PIPER_CPU_FALLBACK_PROFILE_ID ||
      profileId === PIPER_ENGLISH_CPU_PROFILE_ID) &&
    snapshot?.selectionSource === "preference" &&
    snapshot.preferenceStatus === "used" &&
    snapshot.activeProfileId === profileId &&
    profileSupportsNarrationLanguageV1(profileId, snapshot.language) &&
    coordinator?.isHealthyLoadedProfile?.(profileId) === true
  );
}

async function stopForConfigurationChange(
  coordinator: NarrationSettings | undefined,
) {
  if (coordinator?.stopForConfigurationChange !== undefined) {
    if ((await coordinator.stopForConfigurationChange()) !== "contained")
      throw new Error("Narration cleanup did not complete.");
  } else await coordinator?.stop();
}

export function createNarrationSettingsActions(development: boolean) {
  return {
    async selectProfile(
      profileId: string,
      hardware: Pick<HardwareSettings, "selectProfile"> &
        Partial<Pick<HardwareProfileCompatibilityCoordinator, "observe">>,
      coordinator: NarrationSettings | undefined,
      optional: Pick<OptionalChatterboxClient, "select">,
      isCurrent?: () => boolean,
    ): Promise<boolean> {
      if (isCurrent?.() === false) return false;
      if (
        isSavedHealthyPiperSelection(
          profileId,
          hardware.observe?.(),
          coordinator,
        )
      )
        return true;
      if (
        profileId === CHATTERBOX_BILINGUAL_PROFILE_ID &&
        coordinator?.isHealthyLoadedProfile?.(profileId)
      )
        return true;
      const eligible = (): boolean => {
        const snapshot = hardware.observe?.();
        return (
          snapshot === undefined ||
          (snapshot.status !== "busy" &&
            snapshot.canPersistSelection &&
            snapshot.preferenceStatus !== "unavailable" &&
            profileSupportsNarrationLanguageV1(profileId, snapshot.language) &&
            snapshot.profiles.some(
              (profile) =>
                profile.profileId === profileId &&
                profile.state === "compatible" &&
                (profile.supportState === "supported" ||
                  profile.supportState === "development-only"),
            ))
        );
      };
      if (!eligible()) return false;
      const release = coordinator?.beginConfigurationChange?.();
      try {
        // Packaged selection uses the native-owned optional package lifecycle;
        // the exact developer environment retains its explicit separate path.
        if (profileId === CHATTERBOX_BILINGUAL_PROFILE_ID && !development) {
          const snapshot = await optional.select();
          if (isCurrent?.() === false || snapshot.state !== "installed") {
            return false;
          }
        }
        if (isCurrent?.() === false || !eligible()) return false;
        await stopForConfigurationChange(coordinator);
        if (isCurrent?.() === false) return false;
        const selected = await (isCurrent === undefined
          ? hardware.selectProfile(profileId)
          : hardware.selectProfile(profileId, isCurrent));
        if (isCurrent?.() === false) return false;
        if (selected) {
          await coordinator?.refreshSelectedProfile();
        }
        return selected && isCurrent?.() !== false;
      } finally {
        release?.();
      }
    },
    activateChatterbox(selectProfile: (profileId: string) => Promise<boolean>) {
      return selectProfile(CHATTERBOX_BILINGUAL_PROFILE_ID);
    },
    async removeChatterbox(
      coordinator: NarrationSettings | undefined,
      optional: Pick<
        OptionalChatterboxClient,
        "remove" | "observe" | "downloadPending"
      >,
      onAdmitted?: () => void,
    ): Promise<void> {
      const snapshot = optional.observe();
      if (snapshot.removalSupported !== true) return;
      if (
        optional.downloadPending ||
        ["confirming", "downloading", "verifying", "removing"].includes(
          snapshot.state,
        )
      ) {
        throw new Error("Chatterbox is busy.");
      }
      onAdmitted?.();
      const release = coordinator?.beginConfigurationChange?.();
      try {
        await stopForConfigurationChange(coordinator);
        await optional.remove();
        await coordinator?.refreshSelectedProfile();
      } finally {
        release?.();
      }
    },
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
        await coordinator?.refreshSelectedProfile();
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
          await coordinator?.refreshSelectedProfile();
        }
        return languageReset && startReset && playbackReset;
      } finally {
        release?.();
      }
    },
  };
}
