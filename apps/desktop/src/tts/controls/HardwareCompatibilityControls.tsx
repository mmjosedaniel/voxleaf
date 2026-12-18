import { useUi } from "../../ui-language";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type Ref,
} from "react";

import { type HardwareProfileCompatibilityCoordinator } from "../hardware-profile-compatibility";
import type { HardwareProfileRejectionReasonV1 } from "../hardware-profile-matcher";
import {
  NARRATION_LANGUAGES_V2,
  type NarrationLanguageV1,
} from "../narration-language";
import type { ProductNarrationSnapshot } from "../product-narration-coordinator";
import { playerAvailabilityMessage } from "./product-narration-presentation";
import { useCoordinatorSnapshot } from "./use-coordinator-snapshot";

export interface HardwareCompatibilityControlsProps {
  readonly coordinator: HardwareProfileCompatibilityCoordinator;
  readonly narration?: ProductNarrationSnapshot | undefined;
  readonly handoffMessage?: string | undefined;
  readonly languageFailed?: boolean;
  readonly resetFailed?: boolean;
  readonly cancelResetRef?: Ref<HTMLButtonElement>;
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

export function HardwareCompatibilityControls({
  coordinator,
  narration,
  handoffMessage,
  onRecoveryEpisodeReset,
  onSelectLanguage,
  onResetNarrationSettings,
  onSelectionPendingChange,
  disabled = false,
  languageFailed,
  resetFailed,
  cancelResetRef,
}: HardwareCompatibilityControlsProps): ReactElement {
  const { t } = useUi();
  const [selectionPending, setSelectionPending] = useState(false);
  const [failedAction, setFailedAction] = useState<"language" | "reset">();
  const [confirming, setConfirming] = useState(false);
  const resetId = useId();
  const snapshot = useCoordinatorSnapshot(coordinator);
  const pending = disabled || selectionPending;
  const checking = snapshot.status === "checking";
  const canReset =
    snapshot.canPersistLanguage ||
    (snapshot.languagePreferenceStatus === "unavailable" &&
      onResetNarrationSettings !== undefined);
  const resetDisabled = pending || checking || !canReset;
  const resetButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (pending || checking) return;
    // A disabled control can lose focus. Respect a reader who moved on.
    if (document.activeElement === document.body) restoreFocus.current?.focus();
    restoreFocus.current = null;
  }, [pending, checking]);

  const runChange = async (
    action: "language" | "reset",
    operation: () => Promise<boolean>,
  ) => {
    setFailedAction(undefined);
    setSelectionPending(true);
    onSelectionPendingChange?.(true);
    try {
      if (!(await operation())) setFailedAction(action);
    } catch {
      setFailedAction(action);
    } finally {
      setSelectionPending(false);
      onSelectionPendingChange?.(false);
    }
  };
  const recheck = async (button: HTMLButtonElement) => {
    restoreFocus.current = button;
    const result = await coordinator.check("explicit-recheck");
    if (result.status !== "busy") onRecoveryEpisodeReset?.();
  };

  const message =
    handoffMessage ??
    playerAvailabilityMessage(narration, snapshot, true, pending, "settings");
  const retry =
    snapshot.languagePreferenceStatus === "unavailable" ||
    (!checking && snapshot.status !== "compatible") ||
    (narration !== undefined &&
      narration.language === snapshot.language &&
      narration.profileId === snapshot.activeProfileId &&
      narration.availability !== "available" &&
      narration.availability !== "checking");
  return (
    <div
      className="hardware-compatibility"
      data-compatibility-status={snapshot.status}
      data-compatibility-profile={snapshot.activeProfileId ?? "none"}
      data-narration-language={snapshot.language}
    >
      <fieldset disabled={pending || checking || !snapshot.canPersistLanguage}>
        <legend>{t("Narration language")}</legend>
        <div className="settings-choices">
          {NARRATION_LANGUAGES_V2.map(({ value, label }) => (
            <label key={value}>
              <input
                type="radio"
                name="narration-language"
                value={value}
                checked={snapshot.language === value}
                onChange={(event) => {
                  restoreFocus.current = event.currentTarget;
                  setConfirming(false);
                  void runChange("language", () =>
                    onSelectLanguage
                      ? onSelectLanguage(value)
                      : coordinator.selectLanguage(value),
                  );
                }}
              />
              <span>
                {t(label)} · {value === "es" ? "Davefx" : "Joe"}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p
        className="hardware-compatibility-selected"
        data-ready={message === "Voice available"}
        aria-live="polite"
        aria-atomic="true"
      >
        {t(message)}
        {!pending &&
        !handoffMessage &&
        snapshot.reason !== undefined &&
        (snapshot.status === "unknown" || snapshot.status === "unavailable")
          ? ` ${t(REASON_MESSAGES[snapshot.reason])}`
          : null}
      </p>
      {pending ? (
        <p role="status" aria-live="polite">
          {t(
            "Applying narration settings. Existing settings remain available.",
          )}
        </p>
      ) : (languageFailed ?? failedAction === "language") ? (
        <p role="status">
          {t(
            "The narration selection could not be applied. Review the current values and try again.",
          )}
        </p>
      ) : null}
      {snapshot.languagePreferenceStatus === "unavailable" ? (
        <p role="status">
          {t(
            "Language preference storage is unavailable. Retry to check again.",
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
      <button
        type="button"
        data-narration-action="recheck"
        disabled={checking || pending}
        onClick={(event) => void recheck(event.currentTarget)}
      >
        {t(retry ? "Retry" : "Check compatibility again")}
      </button>
      <button
        ref={resetButton}
        type="button"
        disabled={resetDisabled}
        aria-expanded={confirming}
        onClick={() => setConfirming((current) => !current)}
      >
        {t("Reset narration settings")}
      </button>
      {confirming && (
        <div className="settings-reset" role="group" aria-labelledby={resetId}>
          <p id={resetId}>
            {t(
              "This stops playback and restores English narration and 1× speed.",
            )}
          </p>
          <button
            ref={cancelResetRef}
            type="button"
            autoFocus
            onClick={() => {
              setConfirming(false);
              resetButton.current?.focus();
            }}
          >
            {t("Cancel")}
          </button>
          <button
            type="button"
            disabled={resetDisabled}
            onClick={() => {
              setConfirming(false);
              restoreFocus.current = resetButton.current;
              void runChange("reset", () =>
                onResetNarrationSettings
                  ? onResetNarrationSettings()
                  : coordinator.resetLanguage(),
              );
            }}
          >
            {t("Confirm reset")}
          </button>
        </div>
      )}
      {(resetFailed ?? failedAction === "reset") && (
        <p role="status">
          {t(
            "Not all narration settings were reset. Review the current values and try again.",
          )}
        </p>
      )}
    </div>
  );
}
