import {
  DEFAULT_NARRATION_LANGUAGE_V2,
  isNarrationLanguageV1,
  type NarrationLanguageV1,
} from "../tts/narration-language";
import {
  readPreferenceEnvelope,
  writePreferenceEnvelope,
  type PreferenceStorage,
} from "./preference-envelope";

export type NarrationLanguagePreferenceReadResult =
  | Readonly<{ status: "ready"; language: NarrationLanguageV1 }>
  | Readonly<{
      status:
        | "malformed"
        | "missing"
        | "over-limit"
        | "unavailable"
        | "unsupported-version";
      language: typeof DEFAULT_NARRATION_LANGUAGE_V2;
    }>;

export type NarrationLanguagePreferenceWriteResult =
  | Readonly<{ status: "saved" }>
  | Readonly<{
      status:
        | "invalid-language"
        | "over-limit"
        | "unavailable"
        | "unsupported-version";
    }>;

export interface NarrationLanguagePreferenceRepository {
  read(): Promise<NarrationLanguagePreferenceReadResult>;
  write(
    language: NarrationLanguageV1,
  ): Promise<NarrationLanguagePreferenceWriteResult>;
  reset(): Promise<NarrationLanguagePreferenceWriteResult>;
}

export const NARRATION_LANGUAGE_PREFERENCE_V1 = Object.freeze({
  storageKey: "voxleaf.narration.language-preference",
  schemaVersion: 1,
});

export const NARRATION_LANGUAGE_PREFERENCE_V2 = Object.freeze({
  storageKey: NARRATION_LANGUAGE_PREFERENCE_V1.storageKey,
  schemaVersion: 2,
  maximumEnvelopeUtf8Bytes: 256,
});

const FAIL_CLOSED = Object.freeze({
  status: "malformed" as const,
  language: DEFAULT_NARRATION_LANGUAGE_V2,
});

function failed(
  status: Exclude<NarrationLanguagePreferenceReadResult["status"], "ready">,
): NarrationLanguagePreferenceReadResult {
  return status === "malformed"
    ? FAIL_CLOSED
    : Object.freeze({
        status,
        language: DEFAULT_NARRATION_LANGUAGE_V2,
      });
}

export function createWebStorageNarrationLanguagePreferenceRepository(
  storage: () => PreferenceStorage = () => window.localStorage,
): NarrationLanguagePreferenceRepository {
  return Object.freeze({
    async read(): Promise<NarrationLanguagePreferenceReadResult> {
      const envelope = readPreferenceEnvelope(
        storage,
        NARRATION_LANGUAGE_PREFERENCE_V2,
      );
      if (envelope.status !== "ready") return failed(envelope.status);
      const decoded = envelope.value;
      if (
        decoded.schemaVersion !==
          NARRATION_LANGUAGE_PREFERENCE_V1.schemaVersion &&
        decoded.schemaVersion !== NARRATION_LANGUAGE_PREFERENCE_V2.schemaVersion
      ) {
        return failed("malformed");
      }
      if (
        Object.keys(decoded).length !== 2 ||
        !Object.hasOwn(decoded, "language") ||
        !isNarrationLanguageV1(decoded.language)
      ) {
        return failed("malformed");
      }
      return Object.freeze({
        status: "ready",
        language: decoded.language,
      });
    },

    async write(
      language: NarrationLanguageV1,
    ): Promise<NarrationLanguagePreferenceWriteResult> {
      if (!isNarrationLanguageV1(language)) {
        return Object.freeze({ status: "invalid-language" });
      }
      const serialized = JSON.stringify({
        schemaVersion: NARRATION_LANGUAGE_PREFERENCE_V2.schemaVersion,
        language,
      });
      return writePreferenceEnvelope(
        storage,
        NARRATION_LANGUAGE_PREFERENCE_V2,
        serialized,
      );
    },

    async reset(): Promise<NarrationLanguagePreferenceWriteResult> {
      return this.write(DEFAULT_NARRATION_LANGUAGE_V2);
    },
  });
}
