import { getVersion } from "@tauri-apps/api/app";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
} from "react";

import {
  ReaderAppearanceSettingsControls,
  ReaderReadingSettingsControls,
} from "../reader/ReaderPreferences";
import type {
  ReaderPreferenceName,
  ReaderPreferencesV1,
} from "../reader/reader-preferences";
import type { AdaptiveBufferStartMode } from "../tts/adaptive-buffer-scheduler";
import { HardwareCompatibilityControls } from "../tts/HardwareCompatibilityControls";
import { isSavedHealthyPiperSelection } from "./narration-settings-actions";
import { OptionalChatterboxControls } from "../tts/OptionalChatterboxControls";
import {
  chatterboxAcquisitionPresentation,
  type HardwareProfileCompatibilityCoordinator,
} from "../tts/hardware-profile-compatibility";
import type { NarrationLanguageV1 } from "../tts/narration-language";
import { NarrationStartPreferenceControls } from "../tts/NarrationStartPreferenceControls";
import { CHATTERBOX_BILINGUAL_PROFILE_ID } from "../tts/hardware-profile-registry";
import { OptionalChatterboxClient } from "../tts/optional-chatterbox-client";
import type { ProductNarrationCoordinator } from "../tts/product-narration-coordinator";
import { useCoordinatorSnapshot } from "../tts/use-coordinator-snapshot";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

type PreferenceStatus =
  | "loading"
  | "malformed"
  | "missing"
  | "over-limit"
  | "ready"
  | "unavailable"
  | "unsupported-version";

interface FallbackNarrationStartState {
  readonly selection: AdaptiveBufferStartMode;
  readonly status: PreferenceStatus;
  readonly canPersist: boolean;
  readonly onSelectionChange: (
    selection: AdaptiveBufferStartMode,
  ) => Promise<boolean>;
}

export interface ReaderSettingsDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly readerPreferences: ReaderPreferencesV1;
  readonly readerPreferencesStatus: PreferenceStatus;
  readonly canPersistReaderPreferences: boolean;
  readonly onReaderPreferenceChange: (
    preference: ReaderPreferenceName,
    value: string,
  ) => void;
  readonly hardwareCompatibility: HardwareProfileCompatibilityCoordinator;
  readonly narrationCoordinator?: ProductNarrationCoordinator;
  readonly fallbackNarrationStart: FallbackNarrationStartState;
  readonly onSelectProfile: (profileId: string) => Promise<boolean>;
  readonly onSelectLanguage: (
    language: NarrationLanguageV1,
  ) => Promise<boolean>;
  readonly onResetNarrationSettings: () => Promise<boolean>;
  readonly narrationSettingsPending?: boolean;
  readonly onRecoveryEpisodeReset: () => void;
  readonly optionalChatterbox: OptionalChatterboxClient;
  readonly onActivateChatterbox: () => Promise<boolean>;
  readonly onRemoveChatterbox: () => Promise<void>;
  readonly loadApplicationVersion?: () => Promise<string>;
}

function NarrationStartSettingsControls({
  selection,
  status,
  active = false,
  disabled = false,
  onSelectionChange,
}: Readonly<{
  selection: AdaptiveBufferStartMode;
  status: PreferenceStatus;
  active?: boolean;
  disabled?: boolean;
  onSelectionChange: (selection: AdaptiveBufferStartMode) => Promise<boolean>;
}>): ReactElement {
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
          The saved startup preference is too large to change.
        </p>
      ) : status === "unsupported-version" ? (
        <p role="status">
          The saved startup preference uses a newer version. Use a compatible
          VoxLeaf version to change it.
        </p>
      ) : failed ? (
        <p role="status" aria-live="polite">
          The startup preference could not be applied. Review the current value
          and try again.
        </p>
      ) : null}
    </>
  );
}

function CoordinatorNarrationStartSettings({
  coordinator,
  disabled = false,
}: Readonly<{
  coordinator: ProductNarrationCoordinator;
  disabled?: boolean;
}>): ReactElement {
  const snapshot = useCoordinatorSnapshot(coordinator);
  const active =
    snapshot.state !== undefined &&
    snapshot.state.phase !== "stopped" &&
    snapshot.state.phase !== "complete";
  return (
    <NarrationStartSettingsControls
      selection={snapshot.selection}
      status={snapshot.startPreferenceStatus}
      active={active}
      disabled={disabled || !snapshot.canPersistStartPreference}
      onSelectionChange={(selection) => coordinator.setSelection(selection)}
    />
  );
}

function NarrationStartSettings({
  coordinator,
  fallback,
  disabled = false,
}: Readonly<{
  coordinator?: ProductNarrationCoordinator;
  fallback: FallbackNarrationStartState;
  disabled?: boolean;
}>): ReactElement {
  if (coordinator !== undefined) {
    return (
      <CoordinatorNarrationStartSettings
        coordinator={coordinator}
        disabled={disabled}
      />
    );
  }
  return (
    <NarrationStartSettingsControls
      selection={fallback.selection}
      status={fallback.status}
      disabled={disabled || !fallback.canPersist}
      onSelectionChange={fallback.onSelectionChange}
    />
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

function OptionalChatterboxSettings({
  client,
  hardwareCompatibility,
  narrationCoordinator,
  onActivate,
  onRemove,
  onRecoveryEpisodeReset,
  disabled = false,
}: Readonly<{
  client: OptionalChatterboxClient;
  hardwareCompatibility: HardwareProfileCompatibilityCoordinator;
  narrationCoordinator?: ProductNarrationCoordinator;
  onActivate: () => Promise<boolean>;
  onRemove: () => Promise<void>;
  onRecoveryEpisodeReset: () => void;
  disabled?: boolean;
}>): ReactElement {
  const compatibility = useCoordinatorSnapshot(hardwareCompatibility);
  const activeProfileId = useSyncExternalStore(
    useCallback(
      (listener: () => void) =>
        narrationCoordinator?.subscribe(listener) ?? (() => undefined),
      [narrationCoordinator],
    ),
    useCallback(
      () =>
        narrationCoordinator?.observe().profileId ??
        compatibility.activeProfileId,
      [narrationCoordinator, compatibility.activeProfileId],
    ),
  );
  const acquisition = chatterboxAcquisitionPresentation(compatibility);
  return (
    <OptionalChatterboxControls
      client={client}
      active={activeProfileId === CHATTERBOX_BILINGUAL_PROFILE_ID}
      onActivate={onActivate}
      onRecheck={async () => {
        await hardwareCompatibility.check("explicit-recheck");
        const current = hardwareCompatibility.observe();
        if (current.status === "busy") return false;
        onRecoveryEpisodeReset();
        return chatterboxAcquisitionPresentation(current).allowed;
      }}
      onRemove={onRemove}
      disabled={disabled}
      activationAllowed={
        compatibility.status !== "busy" &&
        compatibility.canPersistSelection &&
        compatibility.preferenceStatus !== "unavailable"
      }
      acquisitionAllowed={acquisition.allowed}
      acquisitionBlockMessage={acquisition.message}
    />
  );
}

export function ReaderSettingsDialog({
  open,
  onClose,
  readerPreferences,
  readerPreferencesStatus,
  canPersistReaderPreferences,
  onReaderPreferenceChange,
  hardwareCompatibility,
  narrationCoordinator,
  fallbackNarrationStart,
  onSelectProfile,
  onSelectLanguage,
  onResetNarrationSettings,
  narrationSettingsPending = false,
  onRecoveryEpisodeReset,
  optionalChatterbox,
  onActivateChatterbox,
  onRemoveChatterbox,
  loadApplicationVersion = getVersion,
}: ReaderSettingsDialogProps): ReactElement | null {
  const titleId = useId();
  const descriptionId = useId();
  const closing = useRef(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const [applicationVersion, setApplicationVersion] = useState<
    string | undefined
  >();
  const [pendingSelections, setPendingSelections] = useState(0);
  const setNarrationSelectionPending = useCallback((pending: boolean): void => {
    setPendingSelections((count) => count + (pending ? 1 : -1));
  }, []);
  const narrationSelectionPending =
    narrationSettingsPending || pendingSelections > 0;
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
    closeButtonRef.current?.focus({ preventScroll: true });
    document.addEventListener("focusin", containFocus);
    return () => document.removeEventListener("focusin", containFocus);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // A focused action can be replaced and leave focus on the viewport.
    const dismissOnEscape = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      requestClose();
    };
    document.addEventListener("keydown", dismissOnEscape);
    return () => document.removeEventListener("keydown", dismissOnEscape);
  }, [open, requestClose]);

  useEffect(() => {
    if (!open) {
      return;
    }
    let current = true;
    void loadApplicationVersion()
      .then((version) => {
        const normalized = version.trim();
        if (current && normalized.length > 0 && normalized.length <= 64) {
          setApplicationVersion(normalized);
        }
      })
      .catch(() => {
        if (current) {
          setApplicationVersion(undefined);
        }
      });
    return () => {
      current = false;
    };
  }, [loadApplicationVersion, open]);

  if (!open) {
    return null;
  }

  const readerControlsDisabled =
    readerPreferencesStatus === "loading" || !canPersistReaderPreferences;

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

  const handleChatterboxActivation = async (): Promise<boolean> => {
    const activated = await onActivateChatterbox();
    if (activated) {
      onRecoveryEpisodeReset();
    }
    return activated;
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
            <p className="reader-settings-eyebrow">Reader preferences</p>
            <h2 id={titleId}>Settings</h2>
            <p id={descriptionId}>
              Reading and narration choices stay on this device.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="reader-settings-close"
            onClick={requestClose}
          >
            Close Settings
          </button>
        </header>

        <div className="reader-settings-content">
          <section aria-labelledby={`${titleId}-reading`}>
            <h3 id={`${titleId}-reading`}>Reading</h3>
            <ReaderReadingSettingsControls
              disabled={readerControlsDisabled}
              preferences={readerPreferences}
              onChange={onReaderPreferenceChange}
            />
          </section>

          <section aria-labelledby={`${titleId}-appearance`}>
            <h3 id={`${titleId}-appearance`}>Appearance</h3>
            {readerPreferencesStatus === "unavailable" ||
            readerPreferencesStatus === "malformed" ||
            readerPreferencesStatus === "over-limit" ? (
              <p role="status">
                Appearance settings could not be saved or read. Your current
                appearance applies to this session.
              </p>
            ) : readerPreferencesStatus === "unsupported-version" ? (
              <p role="status">
                Appearance settings were saved by a newer version and cannot be
                overwritten.
              </p>
            ) : null}
            <ReaderAppearanceSettingsControls
              disabled={readerControlsDisabled}
              preferences={readerPreferences}
              onChange={onReaderPreferenceChange}
            />
          </section>

          <section aria-labelledby={`${titleId}-narration`}>
            <h3 id={`${titleId}-narration`}>Narration</h3>
            <HardwareCompatibilityControls
              coordinator={hardwareCompatibility}
              presentation="narration"
              onSelectProfile={onSelectProfile}
              isProfileSelectionNoop={(profileId) =>
                isSavedHealthyPiperSelection(
                  profileId,
                  hardwareCompatibility.observe(),
                  narrationCoordinator,
                ) ||
                (profileId === CHATTERBOX_BILINGUAL_PROFILE_ID &&
                  hardwareCompatibility.observe().activeProfileId ===
                    profileId &&
                  narrationCoordinator?.isHealthyLoadedProfile?.(profileId) ===
                    true)
              }
              onSelectLanguage={onSelectLanguage}
              onResetNarrationSettings={onResetNarrationSettings}
              onRecoveryEpisodeReset={onRecoveryEpisodeReset}
              onSelectionPendingChange={setNarrationSelectionPending}
              disabled={narrationSelectionPending}
            />
            <OptionalChatterboxSettings
              client={optionalChatterbox}
              {...(narrationCoordinator === undefined
                ? {}
                : { narrationCoordinator })}
              hardwareCompatibility={hardwareCompatibility}
              onActivate={handleChatterboxActivation}
              onRemove={onRemoveChatterbox}
              onRecoveryEpisodeReset={onRecoveryEpisodeReset}
              disabled={narrationSelectionPending}
            />
            <NarrationStartSettings
              {...(narrationCoordinator === undefined
                ? {}
                : { coordinator: narrationCoordinator })}
              fallback={fallbackNarrationStart}
              disabled={narrationSelectionPending}
            />
          </section>

          <section aria-labelledby={`${titleId}-device`}>
            <h3 id={`${titleId}-device`}>Device compatibility</h3>
            <HardwareCompatibilityControls
              coordinator={hardwareCompatibility}
              presentation="device"
              onRecoveryEpisodeReset={onRecoveryEpisodeReset}
            />
          </section>

          <section
            className="reader-settings-about"
            aria-labelledby={`${titleId}-about`}
          >
            <h3 id={`${titleId}-about`}>About</h3>
            <p>
              {applicationVersion === undefined
                ? "VoxLeaf version unavailable."
                : `VoxLeaf ${applicationVersion}.`}
            </p>
            <p>
              EPUB processing and speech generation run locally. Generated
              narration is kept in bounded memory and is not saved by default.
            </p>
            <p>
              To uninstall VoxLeaf and choose whether to remove Chatterbox or
              reader state, open VoxLeaf in Windows Installed apps. If you keep
              Chatterbox, reinstall this same VoxLeaf product to manage or
              remove it later.
            </p>
          </section>
        </div>
      </section>
    </div>
  );
}
