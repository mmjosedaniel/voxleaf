import { invoke } from "@tauri-apps/api/core";
import { calculateProfileCapacityRequirementMiB } from "../hardware-profile-authority";
import {
  CHATTERBOX_BILINGUAL_PROFILE_ID,
  HARDWARE_PROFILE_REGISTRY_V1,
} from "../hardware-profile-registry";

import {
  decodeDownloadDiagnostic,
  type OptionalDownloadDiagnostic,
} from "./optional-download-diagnostic";

const chatterboxRequirements = HARDWARE_PROFILE_REGISTRY_V1.find(
  (entry) => entry.identity.profileId === CHATTERBOX_BILINGUAL_PROFILE_ID,
)!.requirements;

export type OptionalChatterboxState =
  | "absent"
  | "confirming"
  | "downloading"
  | "verifying"
  | "installed"
  | "failed"
  | "removing"
  | "withheld";

export type OptionalChatterboxFailure =
  | "installed-package-invalid"
  | "optional-profile-operation-failed"
  | "tts-optional-profile-busy"
  | "tts-optional-profile-cancelled"
  | "tts-optional-profile-cleanup-failed"
  | "tts-optional-profile-download-failed"
  | "tts-optional-profile-incompatible-host"
  | "tts-optional-profile-insufficient-space"
  | "tts-optional-profile-invalid"
  | "tts-optional-profile-unavailable";

export interface OptionalChatterboxSnapshot {
  readonly profileId: typeof CHATTERBOX_BILINGUAL_PROFILE_ID;
  readonly state: OptionalChatterboxState;
  readonly downloadBytes: number | undefined;
  readonly downloadedBytes: number;
  readonly installedBytes: number | undefined;
  readonly removalSupported?: boolean;
  readonly confirmationId?: string;
  readonly temporaryBytes: number | undefined;
  readonly minimumFreeBytes: number | undefined;
  readonly coldStartSeconds: number | undefined;
  readonly minimumLogicalProcessors: number;
  readonly minimumTotalRamMiB: number;
  readonly minimumAvailableRamMiB: number;
  readonly measuredPeakDedicatedVramMiB: number;
  readonly minimumTotalDedicatedVramMiB: number;
  readonly minimumAvailableDedicatedVramMiB: number;
  readonly recommendedTotalDedicatedVramMiB: number;
  readonly licenseSummary: string;
  readonly failure: OptionalChatterboxFailure | undefined;
}

interface OptionalInstallationAction {
  readonly phase: "started" | "completed";
  readonly generation: number;
}

type InvokePort = (
  command: string,
  args?: Record<string, unknown>,
) => Promise<unknown>;

const STATES = new Set<OptionalChatterboxState>([
  "absent",
  "confirming",
  "downloading",
  "verifying",
  "installed",
  "failed",
  "removing",
  "withheld",
]);

const FAILURES = new Set<OptionalChatterboxFailure>([
  "installed-package-invalid",
  "optional-profile-operation-failed",
  "tts-optional-profile-busy",
  "tts-optional-profile-cancelled",
  "tts-optional-profile-cleanup-failed",
  "tts-optional-profile-download-failed",
  "tts-optional-profile-incompatible-host",
  "tts-optional-profile-insufficient-space",
  "tts-optional-profile-invalid",
  "tts-optional-profile-unavailable",
]);

const INITIAL_SNAPSHOT: OptionalChatterboxSnapshot = Object.freeze({
  profileId: CHATTERBOX_BILINGUAL_PROFILE_ID,
  state: "withheld",
  downloadBytes: undefined,
  downloadedBytes: 0,
  installedBytes: undefined,
  temporaryBytes: undefined,
  minimumFreeBytes: undefined,
  coldStartSeconds: undefined,
  minimumLogicalProcessors: 8,
  minimumTotalRamMiB: 24_576,
  minimumAvailableRamMiB: Math.max(
    chatterboxRequirements.minimumAvailableRamMiB ?? 0,
    calculateProfileCapacityRequirementMiB(
      "ram",
      chatterboxRequirements.measuredPeakRamMiB,
    ),
  ),
  measuredPeakDedicatedVramMiB: 3_644,
  minimumTotalDedicatedVramMiB: 5_632,
  minimumAvailableDedicatedVramMiB: 4_668,
  recommendedTotalDedicatedVramMiB: 7_680,
  licenseSummary:
    "Chatterbox, its reviewed model/default conditioning, and PerTh are MIT-licensed.",
  failure: undefined,
});

function boundedOptionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : undefined;
}

function decodeFailure(value: unknown): OptionalChatterboxFailure | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  return typeof value === "string" &&
    FAILURES.has(value as OptionalChatterboxFailure)
    ? (value as OptionalChatterboxFailure)
    : undefined;
}

function decodeSnapshot(value: unknown): OptionalChatterboxSnapshot {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("optional-chatterbox-invalid-response");
  }
  const object = value as Record<string, unknown>;
  const state = object.state;
  const profileId = object.profileId;
  const confirmationId = object.confirmationId;
  const downloadedBytes = boundedOptionalNumber(object.downloadedBytes);
  const failure = decodeFailure(object.failure);
  if (
    profileId !== CHATTERBOX_BILINGUAL_PROFILE_ID ||
    typeof state !== "string" ||
    !STATES.has(state as OptionalChatterboxState) ||
    downloadedBytes === undefined ||
    (state === "confirming"
      ? typeof confirmationId !== "string" ||
        !/^[1-9][0-9]{0,19}$/u.test(confirmationId)
      : confirmationId !== undefined) ||
    (object.removalSupported !== undefined &&
      typeof object.removalSupported !== "boolean") ||
    typeof object.licenseSummary !== "string" ||
    object.licenseSummary.length === 0 ||
    (object.failure !== null &&
      object.failure !== undefined &&
      failure === undefined)
  ) {
    throw new Error("optional-chatterbox-invalid-response");
  }
  const optionalNumbers = [
    "downloadBytes",
    "installedBytes",
    "temporaryBytes",
    "minimumFreeBytes",
    "coldStartSeconds",
  ] as const;
  const values = optionalNumbers.map((key) => {
    const candidate = object[key];
    if (candidate === null || candidate === undefined) {
      return undefined;
    }
    const number = boundedOptionalNumber(candidate);
    if (number === undefined) {
      throw new Error("optional-chatterbox-invalid-response");
    }
    return number;
  });
  const requiredNumbers = [
    "minimumLogicalProcessors",
    "minimumTotalRamMiB",
    "minimumAvailableRamMiB",
    "measuredPeakDedicatedVramMiB",
    "minimumTotalDedicatedVramMiB",
    "minimumAvailableDedicatedVramMiB",
    "recommendedTotalDedicatedVramMiB",
  ] as const;
  const requiredValues = requiredNumbers.map((key) => {
    const number = boundedOptionalNumber(object[key]);
    if (number === undefined || number === 0) {
      throw new Error("optional-chatterbox-invalid-response");
    }
    return number;
  });
  return Object.freeze({
    profileId: CHATTERBOX_BILINGUAL_PROFILE_ID,
    state: state as OptionalChatterboxState,
    downloadBytes: values[0],
    downloadedBytes,
    installedBytes: values[1],
    // A decoded ordinary response omits this field. Synthetic snapshots
    // never pass through this decoder and keep the capability unknown.
    removalSupported: object.removalSupported ?? true,
    ...(typeof confirmationId === "string" ? { confirmationId } : {}),
    temporaryBytes: values[2],
    minimumFreeBytes: values[3],
    coldStartSeconds: values[4],
    minimumLogicalProcessors: requiredValues[0]!,
    minimumTotalRamMiB: requiredValues[1]!,
    minimumAvailableRamMiB: requiredValues[2]!,
    measuredPeakDedicatedVramMiB: requiredValues[3]!,
    minimumTotalDedicatedVramMiB: requiredValues[4]!,
    minimumAvailableDedicatedVramMiB: requiredValues[5]!,
    recommendedTotalDedicatedVramMiB: requiredValues[6]!,
    licenseSummary: object.licenseSummary,
    failure,
  });
}

export class OptionalChatterboxClient {
  readonly #invoke: InvokePort;
  readonly #listeners = new Set<
    (installation?: OptionalInstallationAction) => void
  >();
  #snapshot = INITIAL_SNAPSHOT;
  #nextRequestId = 0;
  #actionGeneration = 0;
  #refreshInFlight: Promise<OptionalChatterboxSnapshot> | undefined;
  #downloadAttempt:
    | {
        generation: number;
        promise: Promise<OptionalChatterboxSnapshot>;
        completedInstallation: () => boolean;
      }
    | undefined;
  #cancelGeneration: number | undefined;

  public constructor(invokePort: InvokePort = invoke) {
    this.#invoke = invokePort;
  }

  public observe(): OptionalChatterboxSnapshot {
    return this.#snapshot;
  }

  public get hasSnapshot(): boolean {
    return this.#snapshot !== INITIAL_SNAPSHOT;
  }

  public get downloadPending(): boolean {
    return this.#downloadAttempt !== undefined;
  }

  public get cancelPending(): boolean {
    return this.#cancelGeneration === this.#actionGeneration;
  }

  public async readDownloadDiagnostic(): Promise<
    OptionalDownloadDiagnostic | undefined
  > {
    return decodeDownloadDiagnostic(
      await this.#invoke("optional_chatterbox_download_diagnostic"),
    );
  }

  public subscribe(
    listener: (installation?: OptionalInstallationAction) => void,
  ): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  public async refresh(): Promise<OptionalChatterboxSnapshot> {
    return this.#refreshInFlight ?? this.#startSnapshotRead();
  }

  #startSnapshotRead(): Promise<OptionalChatterboxSnapshot> {
    const request = this.#call("optional_chatterbox_snapshot");
    this.#refreshInFlight = request;
    void request.finally(() => {
      if (this.#refreshInFlight === request) {
        this.#refreshInFlight = undefined;
      }
    });
    return request;
  }

  public async select(): Promise<OptionalChatterboxSnapshot> {
    if (this.downloadPending) return this.#snapshot;
    return this.#call("select_optional_chatterbox", {
      profileId: CHATTERBOX_BILINGUAL_PROFILE_ID,
    });
  }

  public async retryCleanup(): Promise<OptionalChatterboxSnapshot> {
    return this.#call("optional_chatterbox_snapshot", { retryCleanup: true });
  }

  public async recheckCompatibility(
    check: () => Promise<boolean>,
  ): Promise<OptionalChatterboxSnapshot> {
    const cancelling = this.cancelPending;
    const generation = ++this.#actionGeneration;
    ++this.#nextRequestId;
    if (cancelling) this.#publish();
    const allowed = await check();
    if (!allowed || generation !== this.#actionGeneration) {
      return this.#snapshot;
    }
    // Start a fresh observation after the probe, not an older coalesced poll.
    return this.#call("optional_chatterbox_snapshot");
  }

  public async download(): Promise<OptionalChatterboxSnapshot> {
    const confirmationId = this.#snapshot.confirmationId;
    if (this.#snapshot.state !== "confirming" || confirmationId === undefined)
      return this.#snapshot;
    let completedInstallation = false;
    const attempt = {
      generation: this.#actionGeneration + 1,
      promise: this.#call(
        "download_optional_chatterbox",
        { profileId: CHATTERBOX_BILINGUAL_PROFILE_ID, confirmationId },
        (result) => {
          completedInstallation =
            result.state === "installed" && result.failure === undefined;
        },
      ),
      completedInstallation: () => completedInstallation,
    };
    this.#downloadAttempt = attempt;
    this.#publish();
    try {
      return await attempt.promise;
    } finally {
      if (this.#downloadAttempt === attempt) {
        this.#downloadAttempt = undefined;
        this.#publish();
      }
    }
  }

  public async cancel(): Promise<OptionalChatterboxSnapshot> {
    if (this.cancelPending) return this.#snapshot;
    const pairedDownload = this.#downloadAttempt;
    const generation = this.#actionGeneration + 1;
    this.#cancelGeneration = generation;
    const request = this.#call("cancel_optional_chatterbox", {
      profileId: CHATTERBOX_BILINGUAL_PROFILE_ID,
    });
    this.#publish();
    try {
      const cancelled = await request;
      if (generation !== this.#actionGeneration) return cancelled;
      const mayHaveCommitted =
        cancelled.state === "installed" ||
        cancelled.failure === "tts-optional-profile-invalid";
      if (!mayHaveCommitted || pairedDownload === undefined) {
        if (this.#downloadAttempt === pairedDownload)
          this.#downloadAttempt = undefined;
        return cancelled;
      }
      // Invalid can arrive after commit and failed cleanup. In both cases
      // the paired download still owns cleanup and native state is authoritative.
      await pairedDownload.promise;
      if (generation !== this.#actionGeneration) return this.#snapshot;
      const current = await this.#startSnapshotRead();
      if (
        generation === this.#actionGeneration &&
        pairedDownload.generation === generation - 1 &&
        pairedDownload.completedInstallation() &&
        current.state === "installed" &&
        current.failure === undefined
      ) {
        this.#publish({
          phase: "completed",
          generation: pairedDownload.generation,
        });
      }
      return current;
    } finally {
      if (this.#cancelGeneration === generation) {
        this.#cancelGeneration = undefined;
        this.#publish();
      }
    }
  }

  public async remove(): Promise<OptionalChatterboxSnapshot> {
    if (this.#snapshot.removalSupported !== true) return this.#snapshot;
    return this.#call("remove_optional_chatterbox", {
      profileId: CHATTERBOX_BILINGUAL_PROFILE_ID,
    });
  }

  async #call(
    command: string,
    args?: Record<string, unknown>,
    observeAcceptedResponse?: (result: OptionalChatterboxSnapshot) => void,
  ): Promise<OptionalChatterboxSnapshot> {
    const isRefresh =
      command === "optional_chatterbox_snapshot" && args?.retryCleanup !== true;
    const actionGeneration = isRefresh
      ? this.#actionGeneration
      : ++this.#actionGeneration;
    const requestId = ++this.#nextRequestId;
    const installationAction =
      command === "select_optional_chatterbox" ||
      command === "download_optional_chatterbox" ||
      args?.retryCleanup === true;
    if (installationAction)
      this.#publish({ phase: "started", generation: actionGeneration });
    if (
      !isRefresh &&
      command !== "download_optional_chatterbox" &&
      command !== "cancel_optional_chatterbox"
    ) {
      this.#downloadAttempt = undefined;
      this.#publish();
    }
    let result: OptionalChatterboxSnapshot;
    try {
      result = decodeSnapshot(await this.#invoke(command, args));
      observeAcceptedResponse?.(result);
    } catch (error) {
      const failure =
        decodeFailure(error) ?? "optional-profile-operation-failed";
      const knownHostDenial =
        command === "download_optional_chatterbox" &&
        failure === "tts-optional-profile-incompatible-host";
      const confirming =
        knownHostDenial && this.#snapshot.state === "confirming";
      result = Object.freeze({
        ...this.#snapshot,
        state: confirming ? "confirming" : "failed",
        installedBytes: confirming ? this.#snapshot.installedBytes : undefined,
        failure,
      });
      const admissionBusy =
        failure === "tts-optional-profile-busy" &&
        (command === "select_optional_chatterbox" ||
          command === "download_optional_chatterbox");
      const uncertainDownload =
        command === "download_optional_chatterbox" &&
        (failure === "optional-profile-operation-failed" ||
          failure === "tts-optional-profile-cleanup-failed");
      if (
        (admissionBusy || uncertainDownload) &&
        actionGeneration === this.#actionGeneration
      ) {
        try {
          const current = decodeSnapshot(
            await this.#invoke("optional_chatterbox_snapshot"),
          );
          if (admissionBusy) {
            // Busy cannot complete activation or transfer consent to a new review.
            if (
              current.state === "absent" ||
              (current.state === "confirming" &&
                current.confirmationId === args?.confirmationId)
            ) {
              result = Object.freeze({ ...current, failure });
            }
          } else {
            result =
              current.state === "confirming"
                ? Object.freeze({ ...current, failure })
                : current;
          }
        } catch {
          // The operation state could not be recovered.
        }
      }
    }
    if (
      actionGeneration !== this.#actionGeneration ||
      (isRefresh && requestId !== this.#nextRequestId)
    ) {
      return Object.freeze({
        ...this.#snapshot,
        state: "failed",
        installedBytes: undefined,
        failure: "tts-optional-profile-busy",
      });
    }
    // Polls may report progress without superseding the pending user action.
    // Its terminal publication invalidates every poll started before it.
    if (!isRefresh) ++this.#nextRequestId;
    this.#snapshot = result;
    this.#publish(
      installationAction && result.state === "installed"
        ? { phase: "completed", generation: actionGeneration }
        : undefined,
    );
    return result;
  }

  #publish(installation?: OptionalInstallationAction): void {
    for (const listener of this.#listeners) {
      listener(installation);
    }
  }
}
