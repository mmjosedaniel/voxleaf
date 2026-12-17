import { InterfaceLanguageControl } from "../UiProvider";
import { useUi } from "../ui-language";
import { ReaderIcon } from "../ReaderIcon";
import { version as applicationVersion } from "../../src-tauri/tauri.conf.json";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
} from "react";

import {
  ReaderAppearanceSettingsControls,
  ReaderReadingSettingsControls,
} from "../reader/ReaderPreferences";
import type { ReaderPreferenceName } from "../reader/reader-preferences";
import type { AdaptiveBufferStartMode } from "../tts/adaptive-buffer-scheduler";
import {
  HardwareCompatibilityControls,
  type HardwareCompatibilityControlsProps,
} from "../tts/controls/HardwareCompatibilityControls";
import { type HardwareProfileCompatibilityCoordinator } from "../tts/hardware-profile-compatibility";
import type { NarrationLanguageV1 } from "../tts/narration-language";
import { NarrationStartPreferenceControls } from "../tts/controls/NarrationStartPreferenceControls";
import type {
  ProductNarrationCoordinator,
  ProductNarrationSnapshot,
} from "../tts/product-narration-coordinator";
import { useCoordinatorSnapshot } from "../tts/controls/use-coordinator-snapshot";
import type {
  NarrationStartPreferencePresentation,
  ReaderPreferencePresentation,
} from "./app-preference-effects";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

interface FallbackNarrationStartState extends NarrationStartPreferencePresentation {
  readonly onSelectionChange: (
    selection: AdaptiveBufferStartMode,
  ) => Promise<boolean>;
}

export interface ReaderSettingsDialogProps {
  readonly open: boolean;
  readonly desktop: boolean;
  readonly handoffMessage?: string | undefined;
  readonly languageFailed?: boolean;
  readonly focusReading?: boolean;
  readonly onClose: () => void;
  readonly appearance: ReaderPreferencePresentation;
  readonly onReaderPreferenceChange: (
    preference: ReaderPreferenceName,
    value: string,
  ) => void;
  readonly hardwareCompatibility: HardwareProfileCompatibilityCoordinator;
  readonly narrationCoordinator?: ProductNarrationCoordinator;
  readonly fallbackNarrationStart: FallbackNarrationStartState;
  readonly onSelectLanguage: (
    language: NarrationLanguageV1,
  ) => Promise<boolean>;
  readonly onResetNarrationSettings: () => Promise<boolean>;
  readonly narrationSettingsPending?: boolean;
  readonly onRecoveryEpisodeReset: () => void;
}

function NarrationStartSettingsControls({
  selection,
  status,
  active = false,
  disabled = false,
  onSelectionChange,
}: Readonly<{
  selection: AdaptiveBufferStartMode;
  status: NarrationStartPreferencePresentation["status"];
  active?: boolean;
  disabled?: boolean;
  onSelectionChange: (selection: AdaptiveBufferStartMode) => Promise<boolean>;
}>): ReactElement {
  const { t } = useUi();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <NarrationStartPreferenceControls
        selection={selection}
        active={active}
        disabled={disabled || pending || status === "loading"}
        onSelectionChange={(next) => {
          setFailed(false);
          setPending(true);
          void onSelectionChange(next)
            .then(
              (accepted) => setFailed(!accepted),
              () => setFailed(true),
            )
            .finally(() => setPending(false));
        }}
      />
      {status === "over-limit" ? (
        <p role="status">
          {t("The saved startup preference is too large to change.")}
        </p>
      ) : status === "unsupported-version" ? (
        <p role="status">
          {t(
            "The saved startup preference uses a newer version. Use a compatible VoxLeaf version to change it.",
          )}
        </p>
      ) : failed ? (
        <p role="status" aria-live="polite">
          {t(
            "The startup preference could not be applied. Review the current value and try again.",
          )}
        </p>
      ) : null}
    </>
  );
}

const noNarrator = {
  subscribe: () => () => undefined,
  observe: () => undefined,
};

function NarrationSettings({
  narrationCoordinator: coordinator,
  fallback,
  ...controls
}: HardwareCompatibilityControlsProps & {
  readonly narrationCoordinator: ProductNarrationCoordinator | undefined;
  readonly fallback: FallbackNarrationStartState;
}): ReactElement {
  const snapshot = useCoordinatorSnapshot<ProductNarrationSnapshot | undefined>(
    coordinator ?? noNarrator,
  );
  const active =
    snapshot?.state !== undefined &&
    snapshot.state.phase !== "stopped" &&
    snapshot.state.phase !== "complete";
  return (
    <HardwareCompatibilityControls {...controls} narration={snapshot}>
      <NarrationStartSettingsControls
        selection={snapshot?.selection ?? fallback.selection}
        status={snapshot?.startPreferenceStatus ?? fallback.status}
        active={active}
        disabled={
          controls.disabled ||
          !(snapshot?.canPersistStartPreference ?? fallback.canPersist)
        }
        onSelectionChange={
          coordinator
            ? (selection) => coordinator.setSelection(selection)
            : fallback.onSelectionChange
        }
      />
    </HardwareCompatibilityControls>
  );
}

function focusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter((element) => {
    if (
      element.matches(":disabled") ||
      element.closest('[hidden], [aria-hidden="true"]')
    )
      return false;
    const closedDetails = element.closest("details:not([open])");
    return (
      closedDetails === null ||
      closedDetails.querySelector("summary")?.contains(element) === true
    );
  });
}

export function ReaderSettingsDialog({
  open,
  desktop,
  handoffMessage,
  languageFailed = false,
  focusReading = false,
  onClose,
  appearance,
  onReaderPreferenceChange,
  hardwareCompatibility,
  narrationCoordinator,
  fallbackNarrationStart,
  onSelectLanguage,
  onResetNarrationSettings,
  narrationSettingsPending = false,
  onRecoveryEpisodeReset,
}: ReaderSettingsDialogProps): ReactElement | null {
  const { t } = useUi();
  const titleId = useId();
  const descriptionId = useId();
  const closing = useRef(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const cancelResetRef = useRef<HTMLButtonElement>(null);
  const [resetFailed, setResetFailed] = useState(false);
  const resetNarration = async (): Promise<boolean> => {
    setResetFailed(false);
    try {
      const accepted = await onResetNarrationSettings();
      setResetFailed(!accepted);
      return accepted;
    } catch {
      setResetFailed(true);
      return false;
    }
  };
  const [pendingSelection, setNarrationSelectionPending] = useState(false);
  const narrationSelectionPending =
    narrationSettingsPending || pendingSelection;
  const requestClose = useCallback((): void => {
    if (closing.current) return;
    closing.current = true;
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    closing.current = false;
    const containFocus = (event: FocusEvent): void => {
      const dialog = dialogRef.current;
      if (
        !closing.current &&
        dialog !== null &&
        event.target instanceof Node &&
        !dialog.contains(event.target)
      ) {
        (focusableElements(dialog)[0] ?? dialog).focus({ preventScroll: true });
      }
    };
    const textSize = focusReading
      ? dialogRef.current?.querySelector<HTMLSelectElement>(
          'select[name="textScale"]:enabled',
        )
      : null;
    (textSize ?? closeButtonRef.current)?.focus({ preventScroll: true });
    document.addEventListener("focusin", containFocus);
    return () => document.removeEventListener("focusin", containFocus);
  }, [open, focusReading]);

  useEffect(() => {
    if (!open) return;
    // A focused action can be replaced and leave focus on the viewport.
    const dismissOnEscape = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (cancelResetRef.current) cancelResetRef.current.click();
      else requestClose();
    };
    window.addEventListener("keydown", dismissOnEscape, true);
    return () => window.removeEventListener("keydown", dismissOnEscape, true);
  }, [open, requestClose]);

  if (!open) {
    return null;
  }

  const readerControlsDisabled =
    appearance.status === "loading" || !appearance.canPersist;

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    if (event.key !== "Tab" || dialogRef.current === null) {
      return;
    }
    const focusable = focusableElements(dialogRef.current);
    if (focusable.length === 0) {
      event.preventDefault();
      dialogRef.current.focus({ preventScroll: true });
      return;
    }
    const first = focusable[0]!;
    const last = focusable.at(-1)!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="settings-backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          requestClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="reader-settings-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <header className="reader-settings-header">
          <div>
            <h2 id={titleId}>{t("Settings")}</h2>
            <p id={descriptionId}>
              {desktop
                ? t("Reading and narration choices stay on this device.")
                : t("Reading choices stay on this device.")}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="reader-settings-close"
            title={t("Close Settings")}
            onClick={requestClose}
          >
            <ReaderIcon name="close" />
            <span className="visually-hidden">{t("Close Settings")}</span>
          </button>
        </header>

        <div className="reader-settings-content">
          <section aria-labelledby={`${titleId}-reading`}>
            <h3 id={`${titleId}-reading`}>{t("Reading")}</h3>
            <ReaderReadingSettingsControls
              disabled={readerControlsDisabled}
              preferences={appearance.preferences}
              onChange={onReaderPreferenceChange}
            />
          </section>

          <section aria-labelledby={`${titleId}-appearance`}>
            <h3 id={`${titleId}-appearance`}>{t("Appearance")}</h3>
            {appearance.status === "unavailable" ||
            appearance.status === "malformed" ||
            appearance.status === "over-limit" ? (
              <p role="status">
                {t(
                  "Appearance settings could not be saved or read. Your current appearance applies to this session.",
                )}
              </p>
            ) : appearance.status === "unsupported-version" ? (
              <p role="status">
                {t(
                  "Appearance settings were saved by a newer version and cannot be overwritten.",
                )}
              </p>
            ) : null}
            <InterfaceLanguageControl />
            <ReaderAppearanceSettingsControls
              disabled={readerControlsDisabled}
              preferences={appearance.preferences}
              onChange={onReaderPreferenceChange}
            />
          </section>

          <section aria-labelledby={`${titleId}-narration`}>
            <h3 id={`${titleId}-narration`}>{t("Narration")}</h3>
            {desktop ? (
              <NarrationSettings
                coordinator={hardwareCompatibility}
                handoffMessage={handoffMessage}
                narrationCoordinator={narrationCoordinator}
                fallback={fallbackNarrationStart}
                disabled={narrationSelectionPending}
                languageFailed={languageFailed}
                resetFailed={resetFailed}
                cancelResetRef={cancelResetRef}
                onSelectLanguage={onSelectLanguage}
                onResetNarrationSettings={resetNarration}
                onSelectionPendingChange={setNarrationSelectionPending}
                onRecoveryEpisodeReset={onRecoveryEpisodeReset}
              />
            ) : (
              <p>{t("Open the Windows app to listen.")}</p>
            )}
          </section>
          <details>
            <summary>{t("About")}</summary>
            {desktop && <p>VoxLeaf {applicationVersion}</p>}
            <p>
              {desktop
                ? t(
                    "EPUB processing and speech generation run locally. Generated narration is kept in bounded memory and is not saved by default.",
                  )
                : t("Your book stays on this device.")}
            </p>
            {desktop && (
              <p>
                {t(
                  "To uninstall VoxLeaf, open Installed apps in Windows Settings. You can choose whether to remove preferences and reading positions.",
                )}
              </p>
            )}
          </details>
        </div>
      </section>
    </div>
  );
}
