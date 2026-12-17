import { useUi } from "./ui-language";
import { InterfaceLanguageControl } from "./UiProvider";
import { isTauri } from "@tauri-apps/api/core";
import { BookMark, ReaderIcon } from "./ReaderIcon";
import type { ChangeEvent } from "react";

import type { ReaderPreferencesReadResult } from "./persistence/reader-position-repository";
import type { ReaderBookStartReason } from "./persistence/reader-position-restore-coordinator";
import type { ReaderInitialRestorationSettlement } from "./reader/ReaderPublication";
import type {
  ReaderFailureReason,
  ReaderLifecycleState,
  ReaderPublicationSummary,
} from "./publication/reader-lifecycle";

export type LifecyclePresentation =
  | Readonly<{ status: Exclude<ReaderLifecycleState["status"], "failure"> }>
  | Readonly<{ status: "failure"; reason: ReaderFailureReason }>;

export type NarrationHandoff = "ready" | "pending" | "failed";

export type RestorationPresentation =
  | Readonly<{ status: "loading" }>
  | Readonly<{
      status: "ready";
      settlement: "pending" | ReaderInitialRestorationSettlement["status"];
      position:
        | Readonly<{ mode: "exact" }>
        | Readonly<{ mode: "recovered" }>
        | Readonly<{ mode: "book-start"; reason: ReaderBookStartReason }>;
      preferenceStatus: ReaderPreferencesReadResult["status"];
      appearanceSaveFailed?: true;
    }>;

const FAILURE_MESSAGE: Readonly<Record<ReaderFailureReason, string>> =
  Object.freeze({
    "close-failed":
      "VoxLeaf could not finish closing the EPUB. Restart VoxLeaf before opening another EPUB.",
    "file-read-failed": "VoxLeaf could not read that local file.",
    "file-too-large": "That file is larger than the 100 MiB EPUB limit.",
    "internal-failure":
      "VoxLeaf could not open that EPUB because of an internal failure.",
    "open-interrupted":
      "Opening the EPUB was interrupted. Try opening it again or choose another local EPUB.",
    "invalid-epub": "That file is not a valid supported EPUB.",
    "rendering-failed":
      "VoxLeaf could not display that EPUB. Reopen it or choose another local EPUB.",
    "resource-exhausted": "That EPUB exceeds VoxLeaf's safe processing limits.",
    "unsupported-epub": "That EPUB uses features VoxLeaf does not support yet.",
  });

function statusMessage(state: LifecyclePresentation): string {
  switch (state.status) {
    case "empty":
      return "This EPUB has no supported readable content.";
    case "failure":
      return FAILURE_MESSAGE[state.reason];
    case "idle":
      return "No local EPUB is open.";
    case "opening":
      return "Validating and opening the selected EPUB.";
    case "ready":
      return "The EPUB opened successfully.";
  }
}

function readyStatusMessage(
  restoration: RestorationPresentation | undefined,
): string {
  if (
    restoration === undefined ||
    restoration.status === "loading" ||
    restoration.settlement === "pending"
  ) {
    return "Restoring saved reader state.";
  }
  if (restoration.settlement === "unavailable") {
    return "The EPUB opened, but its saved reading position could not be aligned.";
  }
  if (restoration.settlement === "superseded") {
    return "The EPUB opened successfully.";
  }

  const { position } = restoration;
  if (position.mode === "exact") {
    return "Reading position restored.";
  }
  if (position.mode === "recovered") {
    return "Reading position restored to the nearest available passage.";
  }
  if (position.reason === "missing") {
    return "The EPUB opened successfully.";
  }
  if (position.reason === "unavailable") {
    return "The EPUB opened, but saved reader state is unavailable.";
  }
  return "The EPUB opened at the beginning because its saved position could not be used.";
}

function restorationNotice(
  restoration: Extract<RestorationPresentation, { status: "ready" }>,
): string | undefined {
  const { position } = restoration;
  if (restoration.settlement === "unavailable") {
    return "VoxLeaf could not align the saved reading position.";
  }
  if (restoration.settlement !== "settled") {
    return undefined;
  }
  if (position.mode === "recovered") {
    return "The saved reading position was adjusted to the nearest available passage.";
  }
  if (position.mode === "book-start" && position.reason !== "missing") {
    return position.reason === "unavailable"
      ? "Saved reader state is unavailable. Reading continues from the beginning."
      : "The saved reading position could not be used. Reading continues from the beginning.";
  }
  if (
    restoration.preferenceStatus !== "ready" &&
    restoration.preferenceStatus !== "missing"
  ) {
    if (restoration.appearanceSaveFailed)
      return "Reader appearance settings could not be saved. Your current settings are still active.";
    return "Saved reader appearance settings could not be used. Default settings are active.";
  }
  return undefined;
}

interface ApplicationBarProps {
  readonly lifecycle: LifecyclePresentation;
  readonly restoration: RestorationPresentation | undefined;
  readonly openDisabled: boolean;
  readonly onSelection: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly summary: ReaderPublicationSummary | undefined;
  readonly settingsOpen: boolean;
  readonly onOpenSettings: (
    trigger: HTMLButtonElement,
    reading: boolean,
  ) => void;
  readonly contentsHost: (element: HTMLDivElement | null) => void;
  readonly focusMode: boolean;
  readonly onToggleFocus: () => void;
}

export function ApplicationBar({
  lifecycle,
  restoration,
  openDisabled,
  onSelection,
  summary,
  settingsOpen,
  onOpenSettings,
  contentsHost,
  focusMode,
  onToggleFocus,
}: ApplicationBarProps) {
  const { t } = useUi();
  const ready = lifecycle.status === "ready";
  const focusLabel = t(focusMode ? "Exit focus mode" : "Focus mode");
  return (
    <header
      className={`shell-header application-bar ${ready ? "application-bar-reader" : "application-bar-empty"}`}
    >
      <h1 className="shell-brand" id="shell-title" aria-label="VoxLeaf">
        <BookMark />
        <span>VoxLeaf</span>
      </h1>
      {ready ? (
        <div className="contents-host" ref={contentsHost} />
      ) : (
        <ShellWelcome />
      )}
      {summary ? <PublicationHeading summary={summary} /> : null}
      <OpenBookControl
        lifecycle={lifecycle}
        restoration={restoration}
        disabled={openDisabled}
        onSelection={onSelection}
      />
      {ready ? (
        <>
          <button
            type="button"
            className="reader-appearance-trigger"
            title={t("Reading preferences")}
            aria-label={t("Reading preferences")}
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            onClick={(event) => onOpenSettings(event.currentTarget, true)}
          >
            Aa
          </button>
          <button
            type="button"
            className="reader-focus-mode"
            aria-label={focusLabel}
            title={focusLabel}
            aria-pressed={focusMode}
            onClick={onToggleFocus}
          >
            <ReaderIcon name={focusMode ? "exit" : "focus"} />
            {focusMode ? <span>{focusLabel}</span> : null}
          </button>
          <div className="application-bar-actions">
            <button
              type="button"
              title={t("Settings")}
              aria-haspopup="dialog"
              aria-expanded={settingsOpen}
              onClick={(event) => onOpenSettings(event.currentTarget, false)}
            >
              <ReaderIcon name="settings" />
              <span className="visually-hidden">{t("Settings")}</span>
            </button>
          </div>
        </>
      ) : (
        <div className="welcome-language">
          <InterfaceLanguageControl />
        </div>
      )}
    </header>
  );
}

function ShellWelcome() {
  const { t } = useUi();
  return (
    <div className="shell-welcome">
      <p className="shell-label">
        {t(
          isTauri()
            ? "Read and listen to your EPUBs."
            : "Read your EPUBs. Listen in the Windows app.",
        )}
      </p>
      <p className="shell-description">
        {t("Your book stays on this device.")}
      </p>
    </div>
  );
}

export function NarrationHandoffNotice({
  status,
  hasPendingProfileCleanup,
}: {
  readonly status: NarrationHandoff;
  readonly hasPendingProfileCleanup: boolean;
}) {
  const { t } = useUi();
  if (status === "pending") {
    return <p role="status">{t("Stopping previous narration.")}</p>;
  }
  if (status === "failed") {
    return (
      <p role="alert">
        {t(
          "Narration could not be stopped. Restart VoxLeaf before playing another book.",
        )}
      </p>
    );
  }
  if (!hasPendingProfileCleanup) return null;
  return (
    <p role="status">
      {t(
        "A previous narration check did not confirm cleanup in time. You can try again.",
      )}
    </p>
  );
}

export function EmptyPublicationNotice() {
  const { t } = useUi();
  return (
    <section
      className="empty-publication"
      aria-labelledby="empty-publication-title"
    >
      <h2 id="empty-publication-title">{t("No readable content")}</h2>
      <p>
        {t(
          "VoxLeaf could not find a supported readable passage. Choose another book to continue.",
        )}
      </p>
    </section>
  );
}

function OpenBookControl({
  lifecycle,
  restoration,
  disabled,
  onSelection,
}: {
  readonly lifecycle: LifecyclePresentation;
  readonly restoration: RestorationPresentation | undefined;
  readonly disabled: boolean;
  readonly onSelection: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const { t } = useUi();
  const statusClassName =
    lifecycle.status === "failure"
      ? "open-status open-status-error"
      : "open-status";
  const showOpenStatus =
    lifecycle.status !== "idle" && lifecycle.status !== "ready";
  return (
    <div className="shell-open-controls">
      <label
        className="file-picker file-picker-button"
        title={t("Open a book")}
      >
        <ReaderIcon name="folder" />
        <span>{t("Open a book")}</span>
        <input
          type="file"
          accept=".epub,application/epub+zip"
          aria-label={t("Open a book")}
          aria-describedby="open-status"
          disabled={disabled}
          onChange={onSelection}
        />
      </label>
      <p
        id="open-status"
        className={`${statusClassName}${showOpenStatus ? "" : " visually-hidden"}`}
        role="status"
        aria-live="polite"
      >
        {lifecycle.status === "ready"
          ? t(readyStatusMessage(restoration))
          : t(statusMessage(lifecycle))}
      </p>
    </div>
  );
}

function PublicationHeading({
  summary,
}: {
  readonly summary: ReaderPublicationSummary;
}) {
  const { t } = useUi();
  return (
    <div className="publication-header">
      <div className="publication-heading">
        <h2 id="publication-title">{summary.title}</h2>
        <p className="publication-authors">
          {summary.authors.length === 0
            ? t("Author not provided")
            : `${t("By")} ${summary.authors.join(", ")}`}
        </p>
      </div>
    </div>
  );
}

export function RestorationNotice({
  restoration,
  dismissed,
  onDismiss,
}: {
  readonly restoration: RestorationPresentation | undefined;
  readonly dismissed: boolean;
  readonly onDismiss: () => void;
}) {
  const { t } = useUi();
  const message =
    restoration?.status === "ready"
      ? restorationNotice(restoration)
      : undefined;
  return dismissed || message === undefined ? null : (
    <aside
      className="reader-restoration-notice"
      aria-label={t("Reading position recovery")}
    >
      <p>{t(message)}</p>
      <button type="button" onClick={onDismiss}>
        {t("Dismiss restoration notice")}
      </button>
    </aside>
  );
}
