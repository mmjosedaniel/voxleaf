import {
  isNarrationPlaybackRatePercentV3,
  type NarrationPlaybackRatePercentV3,
} from "../tts/narration-playback-rate";
import {
  readPreferenceEnvelope,
  writePreferenceEnvelope,
  type PreferenceStorage,
} from "./preference-envelope";

export const NARRATION_PLAYBACK_PREFERENCE_V1 = Object.freeze({
  storageKey: "voxleaf.narration.playback-preference",
  schemaVersion: 1,
  maximumEnvelopeUtf8Bytes: 256,
});

export const DEFAULT_NARRATION_PLAYBACK_RATE_PERCENT_V1: NarrationPlaybackRatePercentV3 = 100;

export type NarrationPlaybackPreferenceReadResult =
  | Readonly<{
      status: "ready";
      playbackRatePercent: NarrationPlaybackRatePercentV3;
    }>
  | Readonly<{
      status:
        | "malformed"
        | "missing"
        | "over-limit"
        | "unavailable"
        | "unsupported-version";
      playbackRatePercent: NarrationPlaybackRatePercentV3;
    }>;

export type NarrationPlaybackPreferenceWriteResult =
  | Readonly<{ status: "saved" }>
  | Readonly<{
      status:
        | "invalid-selection"
        | "over-limit"
        | "unavailable"
        | "unsupported-version";
    }>;

export interface NarrationPlaybackPreferenceRepository {
  read(): Promise<NarrationPlaybackPreferenceReadResult>;
  write(
    playbackRatePercent: NarrationPlaybackRatePercentV3,
  ): Promise<NarrationPlaybackPreferenceWriteResult>;
  reset(): Promise<NarrationPlaybackPreferenceWriteResult>;
}

function failed(
  status: Exclude<NarrationPlaybackPreferenceReadResult["status"], "ready">,
): NarrationPlaybackPreferenceReadResult {
  return Object.freeze({
    status,
    playbackRatePercent: DEFAULT_NARRATION_PLAYBACK_RATE_PERCENT_V1,
  });
}

function decodePlaybackRate(
  value: Readonly<Record<string, unknown>>,
): NarrationPlaybackRatePercentV3 | undefined {
  if (
    Object.keys(value).length !== 2 ||
    value.schemaVersion !== NARRATION_PLAYBACK_PREFERENCE_V1.schemaVersion ||
    !isNarrationPlaybackRatePercentV3(value.playbackRatePercent)
  ) {
    return undefined;
  }
  return value.playbackRatePercent;
}

export function createWebStorageNarrationPlaybackPreferenceRepository(
  storage: () => PreferenceStorage = () => window.localStorage,
): NarrationPlaybackPreferenceRepository {
  const write = async (
    playbackRatePercent: NarrationPlaybackRatePercentV3,
  ): Promise<NarrationPlaybackPreferenceWriteResult> => {
    if (!isNarrationPlaybackRatePercentV3(playbackRatePercent)) {
      return Object.freeze({ status: "invalid-selection" });
    }
    const serialized = JSON.stringify({
      schemaVersion: NARRATION_PLAYBACK_PREFERENCE_V1.schemaVersion,
      playbackRatePercent,
    });
    return writePreferenceEnvelope(
      storage,
      NARRATION_PLAYBACK_PREFERENCE_V1,
      serialized,
    );
  };

  return Object.freeze({
    async read(): Promise<NarrationPlaybackPreferenceReadResult> {
      const envelope = readPreferenceEnvelope(
        storage,
        NARRATION_PLAYBACK_PREFERENCE_V1,
      );
      if (envelope.status !== "ready") return failed(envelope.status);
      const playbackRatePercent = decodePlaybackRate(envelope.value);
      return playbackRatePercent === undefined
        ? failed("malformed")
        : Object.freeze({ status: "ready", playbackRatePercent });
    },
    write,
    async reset(): Promise<NarrationPlaybackPreferenceWriteResult> {
      return write(DEFAULT_NARRATION_PLAYBACK_RATE_PERCENT_V1);
    },
  });
}
