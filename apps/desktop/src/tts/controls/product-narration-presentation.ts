import type { HardwareCompatibilitySnapshotV1 } from "../hardware-profile-compatibility";
import { profileSupportsNarrationLanguageV1 } from "../narration-profile-language-registry";
import {
  PIPER_SPANISH_CPU_PROFILE_ID,
  PIPER_ENGLISH_CPU_PROFILE_ID,
} from "../hardware-profile-registry";
import type { ProductNarrationSnapshot } from "../product-narration-coordinator";

export const NARRATION_HANDOFF_MESSAGES = {
  ready: undefined,
  pending: "Stopping previous narration.",
  failed:
    "Narration could not be stopped. Restart VoxLeaf before playing another book.",
} as const;
export type NarrationHandoff = keyof typeof NARRATION_HANDOFF_MESSAGES;

function busyVoiceMessage(settings: boolean): string {
  return settings
    ? "Another compatibility check is in progress. Retry when it finishes."
    : "Another compatibility check is in progress. Retry in Settings when it finishes.";
}

export function productNarrationAvailabilityMessage(
  availability: ProductNarrationSnapshot["availability"],
  profileId: string,
  settings = false,
): string | undefined {
  switch (availability) {
    case "available":
      if (
        profileId === PIPER_SPANISH_CPU_PROFILE_ID ||
        profileId === PIPER_ENGLISH_CPU_PROFILE_ID
      ) {
        return "The selected local Piper CPU narration profile is available.";
      }
      return "The selected local narration profile is available.";
    case "checking":
      return "Checking the selected local narration profile.";
    case "busy":
      return busyVoiceMessage(settings);
    case "check-cancelled":
      return settings
        ? "The narration check was cancelled."
        : "The narration check was cancelled. Check compatibility in Settings to try again.";
    case "check-failed":
      return settings
        ? "Voice check failed."
        : "The narration check failed. Check compatibility in Settings to try again.";
    case "check-timeout":
      return settings
        ? "The narration check timed out."
        : "The narration check timed out. Check compatibility in Settings to try again.";
    case "unavailable":
      return "The selected local narration profile is not configured on this device.";
  }
}

type NarrationInterruption = Pick<
  ProductNarrationSnapshot,
  "failure" | "serviceState"
> & {
  readonly recovery: Pick<
    ProductNarrationSnapshot["recovery"],
    "phase" | "action"
  > &
    Partial<Pick<ProductNarrationSnapshot["recovery"], "failureCode">>;
};

function interruptionMessage(
  snapshot: Partial<NarrationInterruption>,
): string | undefined {
  switch (snapshot.recovery?.phase) {
    case "invalidating":
    case "releasing":
    case "containing-service":
    case "verifying-cleanup":
      return "Containing the local narration failure.";
    case "recovery-available":
      return snapshot.recovery.action === "select-compatible-profile"
        ? "Recheck device compatibility in Settings."
        : "Local narration can be restarted once.";
    case "recovering":
      return "Restarting local narration.";
    case "unavailable":
      return "Local narration recovery is unavailable.";
    case "contained":
      if (snapshot.serviceState === "stopping")
        return "Cancellation is still pending. Check compatibility in Settings once it finishes.";
      if (snapshot.recovery.failureCode === "cleanup-failed")
        return "Could not finish stopping narration. Retry in Settings or restart VoxLeaf.";
      return "Local narration is safely contained.";
    case "operational":
      break;
  }
  if (snapshot.failure !== undefined) {
    return snapshot.failure === "tts-profile-unavailable"
      ? "Local narration compatibility changed."
      : "Local narration failed.";
  }
  if (snapshot.serviceState === "stopping")
    return "Cancelling local narration. Wait before starting again.";
  return undefined;
}

export function productNarrationPhaseMessage(
  snapshot: NarrationInterruption &
    Pick<
      ProductNarrationSnapshot,
      "availability" | "profileId" | "hasConfirmedRendering"
    > & {
      readonly state:
        | Pick<NonNullable<ProductNarrationSnapshot["state"]>, "phase">
        | undefined;
    },
): string {
  const interruption = interruptionMessage(snapshot);
  if (interruption) return interruption;
  if (snapshot.state?.phase === "preparing") {
    switch (snapshot.serviceState) {
      case "stopped":
        return "Checking local narration configuration.";
      case "starting":
      case "handshaking":
      case "unloaded":
      case "loading":
      case "warming":
        return "Starting the local narration service and model.";
      case "ready":
        return "Preparing narration.";
      case "generating":
        return "Generating the first audio.";
      default:
        return "Preparing local narration.";
    }
  }
  switch (snapshot.state?.phase) {
    case "buffering":
      return "Buffering generated narration.";
    case "complete":
      return "Narration complete.";
    case "failed":
      return "Local narration failed.";
    case "intentional-wait":
      return "Narration is briefly waiting.";
    case "paused":
      return "Narration paused.";
    case "playing":
      return snapshot.hasConfirmedRendering
        ? "Narration playing."
        : "Preparing audio playback.";
    case "stopped":
      return "Narration stopped.";
    case undefined:
      return (
        productNarrationAvailabilityMessage(
          snapshot.availability,
          snapshot.profileId,
        ) ?? "Narration ready."
      );
  }
}

export function productNarrationFailureMessage(
  snapshot: Pick<ProductNarrationSnapshot, "failure"> & {
    readonly recovery: Pick<
      ProductNarrationSnapshot["recovery"],
      "phase" | "action" | "canRecover"
    >;
  },
): string {
  if (snapshot.failure === "narration-preparation-failed") {
    return "The current EPUB passage could not be prepared. Stop and choose another passage before trying again.";
  }
  if (snapshot.recovery.phase === "contained") {
    return "Restart the application or check compatibility before trying again.";
  }
  if (snapshot.recovery.phase === "unavailable") {
    return "Check compatibility or restart the application before trying again.";
  }
  if (snapshot.recovery.canRecover) {
    if (snapshot.recovery.action === "select-compatible-profile") {
      return "Check compatibility in Settings before trying again.";
    }
    return "Restart resumes from the latest heard passage and does not reuse old audio.";
  }
  if (snapshot.failure === "tts-profile-unavailable") {
    return "Check compatibility before starting narration again.";
  }
  return "Local narration cleanup is in progress.";
}

type VoiceSnapshot = Pick<
  ProductNarrationSnapshot,
  "availability" | "profileId" | "language"
> &
  Partial<NarrationInterruption>;

type HardwareSnapshot = Pick<
  HardwareCompatibilitySnapshotV1,
  "language" | "status" | "activeProfileId" | "reason"
> &
  Partial<
    Pick<
      HardwareCompatibilitySnapshotV1,
      "profiles" | "languagePreferenceStatus"
    >
  >;

interface VoiceFeedback {
  readonly message: string | undefined;
  readonly retry: boolean;
}

export function playerAvailabilityMessage(
  snapshot: VoiceSnapshot | undefined,
  hardware: HardwareSnapshot | undefined,
  desktop: boolean,
  pending = false,
): string {
  if (!desktop) return "Open the Windows app to listen.";
  return voiceFeedback(snapshot, hardware, pending, false).message ?? "Ready";
}

export function settingsVoiceFeedback(
  snapshot: VoiceSnapshot | undefined,
  hardware: HardwareSnapshot,
  pending = false,
): VoiceFeedback {
  const feedback = voiceFeedback(snapshot, hardware, pending, true);
  // Never compete with active cleanup or a restart already in progress.
  if (!feedback.retry || !snapshot) return feedback;
  const phase = snapshot.recovery?.phase;
  // After a held Cancel times out, the last published service state can
  // remain "stopping" even after the native shutdown receipt arrives.
  const retry =
    phase === "contained" ||
    phase === "unavailable" ||
    ((phase === undefined ||
      phase === "operational" ||
      phase === "recovery-available") &&
      snapshot.serviceState !== "stopping");
  return { message: feedback.message, retry };
}

// Hardware admission and the native voice check settle independently.
// Only apply a native result to the selection that produced it.
function voiceFeedback(
  snapshot: VoiceSnapshot | undefined,
  hardware: HardwareSnapshot | undefined,
  pending: boolean,
  settings: boolean,
): VoiceFeedback {
  const checking = { message: "Checking voice…", retry: false };
  if (pending || hardware?.status === "checking") return checking;
  // The same probe also reads the saved language. That read can recover
  // even if this device can never admit the selected voice.
  const retryStorage =
    settings && hardware?.languagePreferenceStatus === "unavailable";
  if (hardware?.status === "busy")
    return { message: busyVoiceMessage(settings), retry: true };
  if (hardware?.status === "failed")
    return {
      message: settings
        ? "Voice check failed."
        : "Voice check failed. Retry in Settings.",
      retry: true,
    };
  if (hardware?.status === "unknown" || hardware?.status === "unavailable") {
    // The aggregate can be unknown because of the other voice.
    const selected = hardware.profiles?.find((profile) =>
      profileSupportsNarrationLanguageV1(profile.profileId, hardware.language),
    );
    const reason = selected?.reason ?? hardware.reason;
    const inconclusive =
      hardware.status === "unknown" && selected?.state !== "incompatible";
    const retry =
      retryStorage ||
      reason === "available-ram" ||
      reason === "application-volume-storage" ||
      reason === "probe-incomplete" ||
      (inconclusive &&
        reason !== "contract-version" &&
        reason !== "registry-entry-invalid" &&
        reason !== "evidence-invalid");
    if (inconclusive)
      return {
        message:
          settings || !retry
            ? "Voice check inconclusive."
            : "Voice check inconclusive. Retry in Settings.",
        retry,
      };
    if (
      reason &&
      [
        "operating-system",
        "architecture",
        "logical-processors",
        "total-ram",
        "available-ram",
        "application-volume-storage",
        "provider",
        "precision",
        "device-class",
      ].includes(reason)
    )
      return {
        message: settings
          ? "Device requirements not met."
          : "Device requirements not met. Check Settings.",
        retry,
      };
    return {
      message: settings
        ? "Voice unavailable. Choose another voice."
        : "Voice unavailable. Check compatibility in Settings.",
      retry,
    };
  }
  if (snapshot?.availability === "checking") return checking;
  if (
    !snapshot ||
    (hardware &&
      (hardware.language !== snapshot.language ||
        hardware.activeProfileId !== snapshot.profileId ||
        !profileSupportsNarrationLanguageV1(
          snapshot.profileId,
          hardware.language,
        )))
  ) {
    // A failed preference read can select the default language while the
    // player still owns the previous voice. Only the storage error is current.
    return retryStorage ? { message: undefined, retry: true } : checking;
  }
  const phase = snapshot.recovery?.phase;
  const awaitingRestart =
    phase === "recovery-available" &&
    snapshot.recovery?.action !== "select-compatible-profile";
  const interrupted =
    (phase !== undefined && phase !== "operational" && !awaitingRestart) ||
    snapshot.serviceState === "stopping";
  if (
    snapshot.availability === "available" ||
    (interrupted && (settings || snapshot.availability === "unavailable"))
  ) {
    return {
      message: interruptionMessage(snapshot),
      retry:
        retryStorage ||
        interrupted ||
        (!awaitingRestart && snapshot.failure === "tts-profile-unavailable"),
    };
  }
  if (snapshot.availability === "unavailable") {
    if (!hardware)
      return {
        message: "Voice unavailable. Check compatibility in Settings.",
        retry: true,
      };
    return {
      message: settings
        ? "Voice not configured. Choose another voice or retry."
        : "Voice not configured. Choose another voice or check Settings.",
      retry: true,
    };
  }
  return {
    message: productNarrationAvailabilityMessage(
      snapshot.availability,
      snapshot.profileId,
      settings,
    ),
    retry: true,
  };
}
