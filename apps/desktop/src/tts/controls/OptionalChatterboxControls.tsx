import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
} from "react";

import {
  OptionalChatterboxClient,
  type OptionalChatterboxSnapshot,
} from "../transport/optional-chatterbox-client";
import { exportDownloadDiagnostic } from "../transport/optional-download-diagnostic";

export interface OptionalChatterboxControlsProps {
  readonly client: OptionalChatterboxClient;
  readonly active?: boolean;
  readonly onActivate: () => Promise<boolean>;
  readonly onRecheck: () => Promise<boolean>;
  readonly onRemove: () => Promise<void>;
  readonly disabled?: boolean;
  readonly activationAllowed?: boolean;
  /** The renderer-side presentation gate; native repeats this before network. */
  readonly acquisitionAllowed?: boolean;
  readonly acquisitionBlockMessage?: string;
}

function displayBytes(value: number | undefined): string {
  if (value === undefined) {
    return "measured size pending";
  }
  return `${(value / 1_073_741_824).toFixed(2)} GiB`;
}

function displayMiB(value: number): string {
  return `${(value / 1_024).toFixed(2)} GiB`;
}

const CANCELLATION_SCOPE_COPY =
  "Cancelling download or verification removes only this operation's incomplete staging and partial files. It cannot resume later and never removes a verified installed package.";

function displayStorageMeasurement(value: number | undefined): string {
  if (value === undefined) return "measured size pending";
  return `${value.toLocaleString("en-US")} bytes (${(value / 1_000_000_000).toFixed(2)} GB / ${displayBytes(value)})`;
}

function ChatterboxDisclosure({
  snapshot,
}: Readonly<{ snapshot: OptionalChatterboxSnapshot }>): ReactElement {
  return (
    <div className="optional-chatterbox-disclosure">
      <p>
        Chatterbox is generally more natural and expressive than Piper, though
        voice preference varies by listener.
      </p>
      <p>
        Download: {displayStorageMeasurement(snapshot.downloadBytes)}. Installed
        local storage: {displayStorageMeasurement(snapshot.installedBytes)}.
        Temporary storage during setup:{" "}
        {displayStorageMeasurement(snapshot.temporaryBytes)}. Free storage
        required before setup:{" "}
        {displayStorageMeasurement(snapshot.minimumFreeBytes)}.
      </p>
      <p>
        Installed storage is disk space, not permanent RAM or VRAM. Loading and
        inference use GPU/VRAM, RAM, and CPU and can reduce computer
        responsiveness. The visual reader remains usable, but narration and
        model controls may be temporarily unavailable.
      </p>
      <p>
        The first model load can exceed one minute; VoxLeaf does not show a
        fixed countdown or a made-up percentage for that work.
      </p>
      <p>
        Historical v2 observations, not current package measurements or
        guarantees: Quick audible start was 39.966 seconds (Spanish) and 33.905
        seconds (English); direct cold runs were 29.61 and 82.34 seconds;
        working-set peaks were 4,861,247,488 and 4,896,034,816 bytes; VRAM peaks
        were 3,711 and 3,731 MiB.
      </p>
    </div>
  );
}

function renderOptionalChatterboxFailure(
  failure: OptionalChatterboxSnapshot["failure"],
): ReactElement {
  switch (failure) {
    case "installed-package-invalid":
    case "tts-optional-profile-invalid":
      return (
        <p role="status">
          The local Chatterbox package did not pass its integrity check. Piper
          remains available. Check it again or remove and download Chatterbox
          again.
        </p>
      );
    case "tts-optional-profile-incompatible-host":
      return (
        <p role="status">
          This device does not currently meet the Chatterbox requirements. Piper
          remains available. Free system resources, then check again.
        </p>
      );
    case "tts-optional-profile-insufficient-space":
      return (
        <p role="status">
          Chatterbox needs more free application storage. Piper remains
          available. Free storage, then check again.
        </p>
      );
    case "tts-optional-profile-busy":
      return (
        <p role="status">
          Another check or operation is in progress. Try again when it finishes.
        </p>
      );
    case "tts-optional-profile-cancelled":
      return (
        <p role="status">
          The Chatterbox operation was cancelled. Piper remains available. Check
          the optional package when you are ready to continue.
        </p>
      );
    case "tts-optional-profile-cleanup-failed":
      return (
        <p role="status">
          Chatterbox could not finish cleaning its application-owned files.
          Close any apps using those files, then try Remove Chatterbox again.
        </p>
      );
    case "tts-optional-profile-download-failed":
      return (
        <p role="status">
          The Chatterbox download did not complete. Piper remains available.
          Export the last download error for details, then try again when ready.
        </p>
      );
    case "tts-optional-profile-unavailable":
    case "optional-profile-operation-failed":
    case undefined:
      return (
        <p role="status">
          Chatterbox setup did not complete. Piper remains available. Check the
          optional package again before retrying.
        </p>
      );
  }
}

function StatusCopy({
  snapshot,
  downloadRequested,
  active,
  activationAllowed,
}: Readonly<{
  snapshot: OptionalChatterboxSnapshot;
  downloadRequested: boolean;
  active: boolean;
  activationAllowed: boolean;
}>): ReactElement {
  if (downloadRequested && snapshot.state === "confirming") {
    return <p aria-live="polite">Starting the Chatterbox download.</p>;
  }
  switch (snapshot.state) {
    case "absent":
      return snapshot.failure === "tts-optional-profile-busy" ? (
        renderOptionalChatterboxFailure(snapshot.failure)
      ) : (
        <p>The Chatterbox quality profile is not installed.</p>
      );
    case "confirming":
      return snapshot.failure === undefined ? (
        <p>Review the local download before starting it.</p>
      ) : (
        renderOptionalChatterboxFailure(snapshot.failure)
      );
    case "downloading":
      return (
        <p aria-live="polite">
          Downloading Chatterbox: {displayBytes(snapshot.downloadedBytes)} of{" "}
          {displayBytes(snapshot.downloadBytes)}.
        </p>
      );
    case "verifying":
      return <p aria-live="polite">Verifying the downloaded package.</p>;
    case "installed":
      return (
        <p>
          {active
            ? "The verified Chatterbox package is installed and selected."
            : "The verified Chatterbox package is installed locally."}
          {!active && activationAllowed
            ? " Activate it before starting narration."
            : null}
        </p>
      );
    case "removing":
      return <p aria-live="polite">Removing the local Chatterbox package.</p>;
    case "failed":
      return snapshot.removalSupported === false &&
        snapshot.failure !== "tts-optional-profile-busy" ? (
        <p role="status">
          The staged Chatterbox package could not be verified. Check it again
          after its local files are restored.
        </p>
      ) : (
        renderOptionalChatterboxFailure(snapshot.failure)
      );
    case "withheld":
      return (
        <p>
          The optional Chatterbox download is not available to end users yet.
          Clean-host validation is still pending. Piper remains available
          without it.
        </p>
      );
  }
}

export function OptionalChatterboxControls({
  client,
  active = false,
  onActivate,
  onRecheck,
  onRemove,
  disabled = false,
  activationAllowed = true,
  acquisitionAllowed = true,
  acquisitionBlockMessage = "",
}: OptionalChatterboxControlsProps): ReactElement {
  const snapshot = useSyncExternalStore(
    (listener) => client.subscribe(listener),
    () => client.observe(),
    () => client.observe(),
  );
  const [pending, setPending] = useState(false);
  const pendingOwner = useRef<object | undefined>(undefined);
  const [activationFailed, setActivationFailed] = useState(false);
  const [actionFailure, setActionFailure] = useState<string | undefined>();
  const downloadRequested = useSyncExternalStore(
    (listener) => client.subscribe(listener),
    () => client.downloadPending,
    () => client.downloadPending,
  );
  const cancelRequested = useSyncExternalStore(
    (listener) => client.subscribe(listener),
    () => client.cancelPending,
    () => client.cancelPending,
  );
  const actionPending = pending || cancelRequested;
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState("");
  const storageFootprintBytes = snapshot.installedBytes;
  const retryAcquisition =
    snapshot.removalSupported !== false &&
    (snapshot.failure === "tts-optional-profile-download-failed" ||
      snapshot.failure === "tts-optional-profile-insufficient-space" ||
      snapshot.failure === "tts-optional-profile-invalid");
  const hostDenied =
    snapshot.failure === "tts-optional-profile-incompatible-host";
  const acquisitionBlock = !acquisitionAllowed && acquisitionBlockMessage;
  const recheckCompatibility =
    hostDenied || (retryAcquisition && !acquisitionAllowed);

  useEffect(() => {
    void client.refresh();
  }, [client]);

  useEffect(() => {
    let current = true;
    queueMicrotask(() => {
      if (current && pendingOwner.current === undefined) {
        setPending(false);
        setActionFailure(undefined);
      }
    });
    return () => {
      current = false;
      pendingOwner.current = undefined;
    };
  }, [client, onRemove]);

  useEffect(() => {
    if (
      !downloadRequested &&
      !["downloading", "verifying", "removing"].includes(snapshot.state)
    ) {
      return;
    }
    const timer = window.setInterval(() => void client.refresh(), 250);
    return () => window.clearInterval(timer);
  }, [client, downloadRequested, snapshot.state]);

  const run = (
    operation: () => Promise<unknown>,
    failure = "Chatterbox could not complete this action. Try again.",
  ): void => {
    const owner = {};
    pendingOwner.current = owner;
    setPending(true);
    setActionFailure(undefined);
    setActivationFailed(false);
    void (async () => operation())()
      .catch(() => {
        if (pendingOwner.current === owner) setActionFailure(failure);
      })
      .finally(() => {
        if (pendingOwner.current === owner) {
          pendingOwner.current = undefined;
          setPending(false);
        }
      });
  };

  const activate = async (): Promise<void> => {
    const owner = {};
    pendingOwner.current = owner;
    setActivationFailed(false);
    setPending(true);
    try {
      setActivationFailed(!(await onActivate()));
    } catch {
      setActivationFailed(true);
    } finally {
      if (pendingOwner.current === owner) {
        pendingOwner.current = undefined;
        setPending(false);
      }
    }
  };

  const download = (): void => {
    run(() => client.download());
  };

  const exportError = async (): Promise<void> => {
    setExporting(true);
    setExportStatus("");
    try {
      const report = await client.readDownloadDiagnostic();
      if (report === undefined) {
        setExportStatus("No download error has been recorded in this session.");
      } else {
        exportDownloadDiagnostic(report);
        setExportStatus("Diagnostic download requested.");
      }
    } catch {
      setExportStatus("Could not export the download error. Try again.");
    } finally {
      setExporting(false);
    }
  };

  const removeButton =
    snapshot.removalSupported !== true ? null : (
      <button
        type="button"
        disabled={disabled || actionPending || downloadRequested}
        onClick={() =>
          run(
            onRemove,
            "Chatterbox could not be removed. Wait for any active operation to finish, then try again.",
          )
        }
      >
        Remove Chatterbox
      </button>
    );

  return (
    <section
      className="optional-chatterbox-controls"
      aria-labelledby="optional-chatterbox-heading"
      data-optional-profile-state={
        client.hasSnapshot ? snapshot.state : "checking"
      }
    >
      <h4 id="optional-chatterbox-heading">Chatterbox quality voice</h4>
      <details>
        <summary>Download troubleshooting</summary>
        <p>
          The last download error is kept only until VoxLeaf closes. Exporting
          saves a technical report on this computer; it is not sent anywhere.
        </p>
        <button
          type="button"
          disabled={exporting}
          onClick={() => void exportError()}
        >
          Export last download error
        </button>
        {exportStatus ? <p role="status">{exportStatus}</p> : null}
      </details>
      {!client.hasSnapshot ? (
        <p role="status">Checking Chatterbox package status.</p>
      ) : hostDenied && acquisitionBlock ? (
        <p role="status">{acquisitionBlock}</p>
      ) : (
        <StatusCopy
          snapshot={snapshot}
          downloadRequested={downloadRequested}
          active={active}
          activationAllowed={activationAllowed}
        />
      )}
      {actionFailure ? (
        <p role="status" aria-live="polite">
          {actionFailure}
        </p>
      ) : null}
      {activationFailed && snapshot.failure !== "tts-optional-profile-busy" ? (
        <p role="status" aria-live="polite">
          Chatterbox could not be activated. Review the current narration
          settings and try again.
        </p>
      ) : null}
      {snapshot.state === "absent" ? (
        <ChatterboxDisclosure snapshot={snapshot} />
      ) : null}
      {(!acquisitionAllowed || recheckCompatibility) &&
      (snapshot.state === "absent" || snapshot.state === "confirming") ? (
        <div>
          {!hostDenied && acquisitionBlock ? (
            <p role="status">{acquisitionBlock}</p>
          ) : null}
          <button
            type="button"
            disabled={disabled || actionPending}
            onClick={() => run(() => client.recheckCompatibility(onRecheck))}
          >
            Recheck device compatibility
          </button>
        </div>
      ) : null}
      {snapshot.state === "installed" || snapshot.state === "failed" ? (
        <>
          <p>{`Chatterbox is ${active ? "active" : "not active"}.`}</p>
          {storageFootprintBytes === undefined ? null : (
            <p>{`Local package storage: ${displayBytes(storageFootprintBytes)}.`}</p>
          )}
        </>
      ) : null}
      {snapshot.state === "absent" ? (
        <button
          type="button"
          disabled={disabled || actionPending || !acquisitionAllowed}
          onClick={() => run(() => client.select())}
        >
          Review Chatterbox download
        </button>
      ) : null}
      {snapshot.state === "confirming" ? (
        <div className="optional-chatterbox-confirmation">
          <p>
            Spanish and English on Windows x64. Download{" "}
            {displayBytes(snapshot.downloadBytes)}; install{" "}
            {displayBytes(snapshot.installedBytes)}; temporary storage{" "}
            {displayBytes(snapshot.temporaryBytes)}; free space required{" "}
            {displayBytes(snapshot.minimumFreeBytes)}. Historical v2 profile: A
            representative cold start rounded to{" "}
            {snapshot.coldStartSeconds ?? "a measured number of"} seconds;
            actual startup varies and can exceed one minute.
          </p>
          <ChatterboxDisclosure snapshot={snapshot} />
          <p>
            GPU: Historical v2 profile: Chatterbox measured{" "}
            {displayMiB(snapshot.measuredPeakDedicatedVramMiB)} VRAM. VoxLeaf
            requires {displayMiB(snapshot.minimumTotalDedicatedVramMiB)} total
            and {displayMiB(snapshot.minimumAvailableDedicatedVramMiB)}{" "}
            available. A nominal 8-GB GPU (
            {displayMiB(snapshot.recommendedTotalDedicatedVramMiB)} reported) is
            recommended and was the evaluated class; 6-GB-class hardware is
            admitted only when the available memory check passes.
          </p>
          <p>
            System: {snapshot.minimumLogicalProcessors} logical processors,{" "}
            {displayMiB(snapshot.minimumTotalRamMiB)} RAM total, and{" "}
            {displayMiB(snapshot.minimumAvailableRamMiB)} RAM available.
          </p>
          <p>{snapshot.licenseSummary}</p>
          <p>{CANCELLATION_SCOPE_COPY}</p>
          <button
            type="button"
            disabled={
              disabled ||
              actionPending ||
              downloadRequested ||
              !acquisitionAllowed ||
              recheckCompatibility
            }
            onClick={download}
          >
            Download Chatterbox
          </button>
          <button
            type="button"
            disabled={cancelRequested || (pending && !downloadRequested)}
            onClick={() => run(() => client.cancel())}
          >
            Cancel
          </button>
        </div>
      ) : null}
      {snapshot.state === "downloading" || snapshot.state === "verifying" ? (
        <div className="optional-chatterbox-progress">
          {snapshot.state === "downloading" &&
          snapshot.downloadBytes !== undefined ? (
            <progress
              aria-label="Chatterbox download progress"
              max={snapshot.downloadBytes}
              value={snapshot.downloadedBytes}
            />
          ) : null}
          <p>{CANCELLATION_SCOPE_COPY}</p>
          <button
            type="button"
            disabled={cancelRequested || (pending && !downloadRequested)}
            onClick={() => run(() => client.cancel())}
          >
            Cancel download
          </button>
        </div>
      ) : null}
      {snapshot.state === "installed" ? (
        <div>
          {!active && !activationAllowed && acquisitionBlock ? (
            <p role="status">
              {acquisitionBlock} Use <strong>Check compatibility again</strong>{" "}
              under Device compatibility.
            </p>
          ) : null}
          {downloadRequested ? (
            <p role="status">
              Wait for the Chatterbox operation to finish before removing the
              package.
            </p>
          ) : null}
          {active ? null : (
            <button
              type="button"
              disabled={disabled || actionPending || !activationAllowed}
              onClick={() => void activate()}
            >
              Activate Chatterbox
            </button>
          )}
          {removeButton}
        </div>
      ) : null}
      {snapshot.state === "failed" ? (
        <div>
          <button
            type="button"
            disabled={disabled || actionPending}
            onClick={() =>
              run(
                recheckCompatibility
                  ? () => client.recheckCompatibility(onRecheck)
                  : retryAcquisition
                    ? () => client.select()
                    : () => client.retryCleanup(),
              )
            }
          >
            {recheckCompatibility
              ? "Recheck device compatibility"
              : retryAcquisition
                ? "Review Chatterbox download again"
                : "Check Chatterbox again"}
          </button>
          {removeButton}
        </div>
      ) : null}
    </section>
  );
}
