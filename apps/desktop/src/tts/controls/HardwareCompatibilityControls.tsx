import { useUi } from "../../ui-language";
import {
  useCallback,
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
import { settingsVoiceFeedback } from "./product-narration-presentation";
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
  const [retryStage, setRetryStage] = useState<"hardware" | "voice">();
  const [failedAction, setFailedAction] = useState<"language" | "reset">();
  const [confirming, setConfirming] = useState(false);
  const resetId = useId();
  const snapshot = useCoordinatorSnapshot(coordinator);
  const pending = disabled || selectionPending;
  const checking = snapshot.status === "checking";
  const feedback = settingsVoiceFeedback(narration, snapshot, pending);
  const message = handoffMessage ?? feedback.message;
  // The native voice check can outlive the hardware probe. Keep the
  // initiating button focused but inert through both parts of a retry.
  const retrying =
    retryStage === "hardware" ||
    (retryStage === "voice" &&
      narration?.availability === "checking" &&
      !pending);
  if (retryStage === "voice" && !retrying) setRetryStage(undefined);
  const showRetry = !handoffMessage && (feedback.retry || retrying);
  const canReset =
    snapshot.canPersistLanguage ||
    (snapshot.languagePreferenceStatus === "unavailable" &&
      onResetNarrationSettings !== undefined);
  const resetDisabled = pending || checking || !canReset;
  const resetButton = useRef<HTMLButtonElement>(null);
  const selectedVoice = useRef<HTMLInputElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const retryRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    return () => {
      if (document.activeElement === button) restoreFocus.current = button;
    };
  }, []);
  useLayoutEffect(() => {
    if (pending || checking) return;
    const previous = restoreFocus.current;
    restoreFocus.current = null;
    if (!previous || document.activeElement !== document.body) return;
    if (previous.isConnected) previous.focus();
    else if (
      selectedVoice.current &&
      !selectedVoice.current.matches(":disabled")
    )
      selectedVoice.current.focus();
    else if (resetButton.current?.matches(":enabled"))
      resetButton.current.focus();
    else
      resetButton.current
        ?.closest('[role="dialog"]')
        ?.querySelector<HTMLElement>(".reader-settings-close")
        ?.focus();
  }, [pending, checking, showRetry]);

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
  const recheck = async () => {
    if (retrying || !feedback.retry) return;
    setRetryStage("hardware");
    const result = await coordinator.check("explicit-recheck");
    if (result.status !== "busy" && result === coordinator.observe()) {
      onRecoveryEpisodeReset?.();
      setRetryStage("voice");
    } else setRetryStage(undefined);
  };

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
                ref={snapshot.language === value ? selectedVoice : undefined}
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
        aria-live="polite"
        aria-atomic="true"
      >
        {message && t(message)}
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
        <p role="status">{t("Language preference storage is unavailable.")}</p>
      ) : !snapshot.canPersistLanguage ? (
        <p role="status">
          {snapshot.languagePreferenceStatus === "over-limit"
            ? t("The saved language preference is too large to change.")
            : t(
                "A newer saved language preference is preserved and cannot be changed by this version.",
              )}
        </p>
      ) : null}
      {showRetry && (
        <button
          ref={retryRef}
          type="button"
          data-narration-action="recheck"
          aria-disabled={retrying}
          tabIndex={retrying ? -1 : undefined}
          onClick={() => void recheck()}
        >
          {t("Retry")}
        </button>
      )}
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
