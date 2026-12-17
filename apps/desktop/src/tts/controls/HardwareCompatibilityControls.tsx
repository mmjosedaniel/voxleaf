import { useUi } from "../../ui-language";
import { useLayoutEffect, useRef, useState, type ReactElement } from "react";

import {
  type HardwareCompatibilitySnapshotV1,
  type HardwareProfileCompatibilityCoordinator,
} from "../hardware-profile-compatibility";
import type {
  HardwareProfileMatchV1,
  HardwareProfileRejectionReasonV1,
} from "../hardware-profile-matcher";
import {
  PIPER_ENGLISH_CPU_PROFILE_ID,
  PIPER_SPANISH_CPU_PROFILE_ID,
} from "../hardware-profile-registry";
import {
  NARRATION_LANGUAGES_V2,
  type NarrationLanguageV1,
} from "../narration-language";
import { useCoordinatorSnapshot } from "./use-coordinator-snapshot";

export interface HardwareCompatibilityControlsProps {
  readonly coordinator: HardwareProfileCompatibilityCoordinator;
  readonly presentation: "device" | "narration";
  readonly onRecoveryEpisodeReset?: () => void;
  readonly onSelectLanguage?: (
    language: NarrationLanguageV1,
  ) => Promise<boolean>;
  readonly onResetNarrationSettings?: () => Promise<boolean>;
  readonly onSelectionPendingChange?: (pending: boolean) => void;
  readonly disabled?: boolean;
}

const REASON_MESSAGES: Readonly<
  Record<HardwareProfileRejectionReasonV1, string>
> = Object.freeze({
  "contract-version": "The compatibility report version is not supported.",
  "probe-incomplete": "The compatibility check did not return complete facts.",
  "registry-entry-invalid": "The measured profile record is not valid.",
  "support-state-not-admitted":
    "This profile did not pass the required product evaluation.",
  "evidence-invalid": "The measured profile evidence is not valid.",
  "operating-system": "The operating system is not compatible.",
  architecture: "The processor architecture is not compatible.",
  "logical-processors": "The required processor capacity is not available.",
  "total-ram": "The required total memory is not available.",
  "available-ram": "The required free memory is not available.",
  "application-volume-storage":
    "The required free application storage is not available.",
  provider: "The required local acceleration provider is not available.",
  precision: "The required local numeric precision is not available.",
  "device-class": "The available device class is not compatible.",
});

function statusMessage(snapshot: HardwareCompatibilitySnapshotV1): string {
  switch (snapshot.status) {
    case "checking":
      return "Checking local narration compatibility.";
    case "busy":
      return "Another compatibility check is in progress. Try again when it finishes.";
    case "compatible":
      return "Local narration is compatible on this device.";
    case "unavailable":
      return "Local narration is unavailable on this device.";
    case "unknown":
      return "Local narration compatibility could not be established.";
    case "failed":
      return "The local narration compatibility check failed.";
  }
}

function profileLabel(profile: HardwareProfileMatchV1): string {
  switch (profile.profileId) {
    case PIPER_SPANISH_CPU_PROFILE_ID:
      return "Piper and davefx Spanish fast CPU profile";
    case PIPER_ENGLISH_CPU_PROFILE_ID:
      return "Piper and joe English fast CPU profile";
    default:
      return "Measured local narration profile";
  }
}

function profileState(profile: HardwareProfileMatchV1): string {
  if (profile.state === "compatible") {
    return "Compatible";
  }
  if (profile.state === "unknown") {
    return "Compatibility not established";
  }
  return "Unavailable";
}

export function HardwareCompatibilityControls({
  coordinator,
  presentation,
  onRecoveryEpisodeReset,
  onSelectLanguage,
  onResetNarrationSettings,
  onSelectionPendingChange,
  disabled = false,
}: HardwareCompatibilityControlsProps): ReactElement {
  const { language, t } = useUi();
  const [selectionPending, setSelectionPending] = useState(false);
  const [selectionError, setSelectionError] = useState<string>();
  const snapshot = useCoordinatorSnapshot(coordinator);
  const languageFocus = useRef<HTMLInputElement | null>(null);
  useLayoutEffect(() => {
    if (selectionPending || disabled || snapshot.status === "checking") return;
    // Disabling a fieldset can drop keyboard focus. Respect a user who moved on.
    if (document.activeElement === document.body)
      languageFocus.current?.focus();
    languageFocus.current = null;
  }, [selectionPending, disabled, snapshot.status]);
  const canReset =
    snapshot.canPersistLanguage ||
    (snapshot.languagePreferenceStatus === "unavailable" &&
      onResetNarrationSettings !== undefined);

  const setNarrationSelectionPending = (pending: boolean): void => {
    setSelectionPending(pending);
    onSelectionPendingChange?.(pending);
  };

  const selected = snapshot.profiles.find(
    (profile) => profile.profileId === snapshot.activeProfileId,
  );
  const runNarrationSettingsChange = async (
    operation: () => Promise<boolean>,
    action: "language" | "reset",
  ): Promise<void> => {
    const failureMessage =
      action === "reset"
        ? "Not all narration settings were reset. Review the current values and try again."
        : "The narration selection could not be applied. Review the current values and try again.";
    setSelectionError(undefined);
    setNarrationSelectionPending(true);
    try {
      const selected = await operation();
      if (selected) {
        onRecoveryEpisodeReset?.();
      } else {
        setSelectionError(failureMessage);
      }
    } catch {
      setSelectionError(failureMessage);
    } finally {
      setNarrationSelectionPending(false);
    }
  };

  const handleLanguageSelection = async (
    language: NarrationLanguageV1,
  ): Promise<void> => {
    await runNarrationSettingsChange(
      () =>
        onSelectLanguage === undefined
          ? coordinator.selectLanguage(language)
          : onSelectLanguage(language),
      "language",
    );
  };

  const handleRecheck = async (): Promise<void> => {
    const result = await coordinator.check("explicit-recheck");
    if (result.status !== "busy") onRecoveryEpisodeReset?.();
  };

  const handleReset = async (): Promise<void> => {
    await runNarrationSettingsChange(
      () =>
        onResetNarrationSettings === undefined
          ? coordinator.resetLanguage()
          : onResetNarrationSettings(),
      "reset",
    );
  };

  const dataAttributes = {
    "data-compatibility-status": snapshot.status,
    "data-compatibility-profile": snapshot.activeProfileId ?? "none",
    "data-narration-language": snapshot.language,
  } as const;

  const narrationSettings = (
    <div className="hardware-compatibility-narration">
      {selectionPending ? (
        <p role="status" aria-live="polite" aria-atomic="true">
          {t(
            "Applying narration settings. Existing settings remain available.",
          )}
        </p>
      ) : null}
      {selectionError ? (
        <p role="status" aria-live="polite" aria-atomic="true">
          {t(selectionError)}
        </p>
      ) : null}
      <fieldset
        disabled={
          selectionPending ||
          disabled ||
          snapshot.status === "checking" ||
          !snapshot.canPersistLanguage
        }
      >
        <legend>{t("Narration language")}</legend>
        {NARRATION_LANGUAGES_V2.map(({ value, label }) => (
          <label key={value}>
            <input
              type="radio"
              name="narration-language"
              value={value}
              checked={snapshot.language === value}
              onChange={(event) => {
                languageFocus.current = event.currentTarget;
                void handleLanguageSelection(value);
              }}
            />
            <span>{t(label)}</span>
          </label>
        ))}
      </fieldset>
      <p aria-live="polite" aria-atomic="true">
        {language === "es"
          ? snapshot.languageReason === "no-profile-for-language"
            ? `No hay una voz local evaluada para el idioma ${snapshot.language === "en" ? "inglés" : "español"}.`
            : `Idioma seleccionado: ${snapshot.language === "en" ? "inglés" : "español"}.`
          : snapshot.languageReason === "no-profile-for-language"
            ? `No evaluated local narration profile is available for ${
                snapshot.language === "en" ? "English" : "Spanish"
              }.`
            : `The selected narration language is ${
                snapshot.language === "en" ? "English" : "Spanish"
              }.`}
      </p>
      {snapshot.languagePreferenceStatus === "unavailable" ? (
        <p role="status">
          {language === "es" ? (
            "No se pudo acceder al idioma guardado. Selecciona «Volver a comprobar compatibilidad» en Compatibilidad del equipo."
          ) : (
            <>
              Language preference storage is unavailable. To retry, select{" "}
              <strong>{t("Check compatibility again")}</strong> under Device
              compatibility.
            </>
          )}
        </p>
      ) : !snapshot.canPersistLanguage ? (
        <p role="status">
          {snapshot.languagePreferenceStatus === "over-limit"
            ? t("The saved language preference is too large to change.")
            : t(
                "A newer saved language preference is preserved and cannot be changed by this version.",
              )}
        </p>
      ) : null}
      {selected && <p aria-live="polite">{t(profileLabel(selected))}</p>}
      <button
        type="button"
        disabled={
          selectionPending ||
          disabled ||
          snapshot.status === "checking" ||
          !canReset
        }
        onClick={() => void handleReset()}
      >
        {t("Reset narration settings")}
      </button>
    </div>
  );

  const deviceSettings = (
    <div className="hardware-compatibility-device">
      <p className="hardware-compatibility-selected" aria-live="polite">
        {t(statusMessage(snapshot))}
      </p>
      {snapshot.reason === undefined ? null : (
        <p className="hardware-compatibility-reason">
          {t(REASON_MESSAGES[snapshot.reason])}
        </p>
      )}
      <details className="hardware-compatibility-reasons">
        <summary>{t("Measured profile reasons")}</summary>
        <ul aria-label={t("Measured narration profiles")}>
          {snapshot.profiles.map((profile) => (
            <li
              key={profile.profileId}
              data-profile-id={profile.profileId}
              data-profile-state={profile.state}
              data-profile-reason={profile.reason ?? "none"}
            >
              <span>{t(profileLabel(profile))}: </span>
              <span>{t(profileState(profile))}.</span>
              {profile.reason === undefined ? null : (
                <span> {t(REASON_MESSAGES[profile.reason])}</span>
              )}
            </li>
          ))}
        </ul>
      </details>
      <button
        type="button"
        disabled={snapshot.status === "checking"}
        onClick={() => void handleRecheck()}
      >
        {t("Check compatibility again")}
      </button>
    </div>
  );

  if (presentation === "narration") {
    return (
      <div className="hardware-compatibility" {...dataAttributes}>
        {narrationSettings}
      </div>
    );
  }
  return (
    <div className="hardware-compatibility" {...dataAttributes}>
      {deviceSettings}
    </div>
  );
}
