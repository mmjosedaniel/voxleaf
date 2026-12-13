import type { AdaptiveBufferStartMode } from "../tts/adaptive-buffer-scheduler";
import {
  readPreferenceEnvelope,
  writePreferenceEnvelope,
  type PreferenceStorage,
} from "./preference-envelope";

export const NARRATION_START_PREFERENCE_V1 = Object.freeze({
  storageKey: "voxleaf.narration.start-preference",
  schemaVersion: 1,
  maximumEnvelopeUtf8Bytes: 256,
  // Keep the persisted V1 schema independent of future runtime choices.
  preparedTargetMs: Object.freeze([60_000, 120_000, 300_000, 600_000] as const),
});

export const DEFAULT_NARRATION_START_PREFERENCE_V1: AdaptiveBufferStartMode =
  Object.freeze({ kind: "quick" });

export type NarrationStartPreferenceReadResult =
  | Readonly<{ status: "ready"; selection: AdaptiveBufferStartMode }>
  | Readonly<{
      status:
        | "malformed"
        | "missing"
        | "over-limit"
        | "unavailable"
        | "unsupported-version";
      selection: AdaptiveBufferStartMode;
    }>;

export type NarrationStartPreferenceWriteResult =
  | Readonly<{ status: "saved" }>
  | Readonly<{
      status:
        | "invalid-selection"
        | "over-limit"
        | "unavailable"
        | "unsupported-version";
    }>;

export interface NarrationStartPreferenceRepository {
  read(): Promise<NarrationStartPreferenceReadResult>;
  write(
    selection: AdaptiveBufferStartMode,
  ): Promise<NarrationStartPreferenceWriteResult>;
  reset(): Promise<NarrationStartPreferenceWriteResult>;
}

function isPreparedTarget(
  value: unknown,
): value is (typeof NARRATION_START_PREFERENCE_V1.preparedTargetMs)[number] {
  return NARRATION_START_PREFERENCE_V1.preparedTargetMs.some(
    (target) => target === value,
  );
}

function decodeSelection(
  value: Readonly<Record<string, unknown>>,
): AdaptiveBufferStartMode | undefined {
  if (Object.keys(value).length !== 3) {
    return undefined;
  }
  if (
    value.schemaVersion !== NARRATION_START_PREFERENCE_V1.schemaVersion ||
    (value.mode !== "quick" && value.mode !== "prepared") ||
    !isPreparedTarget(value.preparedTargetMs)
  ) {
    return undefined;
  }
  if (value.mode === "quick") {
    return value.preparedTargetMs === 60_000
      ? DEFAULT_NARRATION_START_PREFERENCE_V1
      : undefined;
  }
  return Object.freeze({ kind: "prepared", targetMs: value.preparedTargetMs });
}

function failed(
  status: Exclude<NarrationStartPreferenceReadResult["status"], "ready">,
): NarrationStartPreferenceReadResult {
  return Object.freeze({
    status,
    selection: DEFAULT_NARRATION_START_PREFERENCE_V1,
  });
}

function serializeSelection(
  selection: AdaptiveBufferStartMode,
): string | undefined {
  if (selection.kind === "quick") {
    return JSON.stringify({
      schemaVersion: NARRATION_START_PREFERENCE_V1.schemaVersion,
      mode: "quick",
      preparedTargetMs: 60_000,
    });
  }
  if (!isPreparedTarget(selection.targetMs)) {
    return undefined;
  }
  return JSON.stringify({
    schemaVersion: NARRATION_START_PREFERENCE_V1.schemaVersion,
    mode: "prepared",
    preparedTargetMs: selection.targetMs,
  });
}

export function createWebStorageNarrationStartPreferenceRepository(
  storage: () => PreferenceStorage = () => window.localStorage,
): NarrationStartPreferenceRepository {
  const write = async (
    selection: AdaptiveBufferStartMode,
  ): Promise<NarrationStartPreferenceWriteResult> => {
    const serialized = serializeSelection(selection);
    if (serialized === undefined) {
      return Object.freeze({ status: "invalid-selection" });
    }
    return writePreferenceEnvelope(
      storage,
      NARRATION_START_PREFERENCE_V1,
      serialized,
    );
  };

  return Object.freeze({
    async read(): Promise<NarrationStartPreferenceReadResult> {
      const envelope = readPreferenceEnvelope(
        storage,
        NARRATION_START_PREFERENCE_V1,
      );
      if (envelope.status !== "ready") return failed(envelope.status);
      const selection = decodeSelection(envelope.value);
      return selection === undefined
        ? failed("malformed")
        : Object.freeze({ status: "ready", selection });
    },
    write,
    async reset(): Promise<NarrationStartPreferenceWriteResult> {
      return write(DEFAULT_NARRATION_START_PREFERENCE_V1);
    },
  });
}
