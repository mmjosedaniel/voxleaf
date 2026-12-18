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

// Hardware admission and the native voice check settle independently.
// Only apply a native result to the selection that produced it.
export function playerAvailabilityMessage(
  snapshot:
    | (Pick<
        ProductNarrationSnapshot,
        "availability" | "profileId" | "language"
      > &
        Partial<NarrationInterruption>)
    | undefined,
  hardware:
    | (Pick<
        HardwareCompatibilitySnapshotV1,
        "language" | "status" | "activeProfileId" | "reason"
      > &
        Partial<Pick<HardwareCompatibilitySnapshotV1, "profiles">>)
    | undefined,
  desktop: boolean,
  pending = false,
  context: "player" | "settings" = "player",
): string {
  if (!desktop) return "Open the Windows app to listen.";
  if (pending || hardware?.status === "checking") return "Checking voice…";
  const settings = context === "settings";
  if (hardware?.status === "busy") return busyVoiceMessage(settings);
  if (hardware?.status === "failed")
    return settings
      ? "Voice check failed."
      : "Voice check failed. Retry in Settings.";
  if (hardware?.status === "unknown" || hardware?.status === "unavailable") {
    // The aggregate can be unknown because of the other voice.
    const selected = hardware.profiles?.find((profile) =>
      profileSupportsNarrationLanguageV1(profile.profileId, hardware.language),
    );
    if (hardware.status === "unknown" && selected?.state !== "incompatible")
      return settings
        ? "Voice check inconclusive."
        : "Voice check inconclusive. Retry in Settings.";
    if (
      hardware.reason &&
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
      ].includes(hardware.reason)
    )
      return settings
        ? "Device requirements not met."
        : "Device requirements not met. Check Settings.";
    return settings
      ? "Voice unavailable. Choose another voice or retry."
      : "Voice unavailable. Check compatibility in Settings.";
  }
  if (
    !snapshot ||
    (hardware &&
      (hardware.language !== snapshot.language ||
        hardware.activeProfileId !== snapshot.profileId ||
        !profileSupportsNarrationLanguageV1(
          snapshot.profileId,
          hardware.language,
        )))
  )
    return "Checking voice…";
  switch (snapshot.availability) {
    case "available":
      return (
        interruptionMessage(snapshot) ??
        (settings ? "Voice available" : "Ready")
      );
    case "checking":
      return "Checking voice…";
    case "unavailable":
      // An unverified Stop also blocks this voice until cleanup succeeds.
      if (
        (snapshot.recovery && snapshot.recovery.phase !== "operational") ||
        snapshot.serviceState === "stopping"
      ) {
        const interruption = interruptionMessage(snapshot);
        if (interruption) return interruption;
      }
      if (!hardware)
        return "Voice unavailable. Check compatibility in Settings.";
      return settings
        ? "Voice not configured. Choose another voice or retry."
        : "Voice not configured. Choose another voice or check Settings.";
    default:
      return (
        productNarrationAvailabilityMessage(
          snapshot.availability,
          snapshot.profileId,
          settings,
        ) ?? "Check compatibility in Settings to try again."
      );
  }
}
