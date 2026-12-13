export interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface EnvelopePolicy {
  readonly storageKey: string;
  readonly schemaVersion: number;
  readonly maximumEnvelopeUtf8Bytes: number;
}

type EnvelopeRead =
  | { status: "ready"; value: Readonly<Record<string, unknown>> }
  | {
      status:
        | "missing"
        | "malformed"
        | "over-limit"
        | "unavailable"
        | "unsupported-version";
    };

export function isProtectedPreferenceStatus(
  status: string,
): status is "over-limit" | "unsupported-version" {
  return status === "over-limit" || status === "unsupported-version";
}

export function isRecord(
  value: unknown,
): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exceedsEnvelopeLimit(value: string, policy: EnvelopePolicy): boolean {
  // Check the lower bound before allocating an encoded copy.
  return (
    value.length > policy.maximumEnvelopeUtf8Bytes ||
    new TextEncoder().encode(value).byteLength > policy.maximumEnvelopeUtf8Bytes
  );
}

export function readPreferenceEnvelope(
  storage: () => PreferenceStorage,
  policy: EnvelopePolicy,
): EnvelopeRead {
  let serialized: string | null;
  try {
    serialized = storage().getItem(policy.storageKey);
  } catch {
    return { status: "unavailable" };
  }
  if (serialized === null) return { status: "missing" };
  if (exceedsEnvelopeLimit(serialized, policy)) return { status: "over-limit" };
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    return { status: "malformed" };
  }
  if (!isRecord(value)) return { status: "malformed" };
  const version = value.schemaVersion;
  if (
    typeof version !== "number" ||
    !Number.isSafeInteger(version) ||
    version < 1
  ) {
    return { status: "malformed" };
  }
  return version > policy.schemaVersion
    ? { status: "unsupported-version" }
    : { status: "ready", value };
}

export function writePreferenceEnvelope(
  storage: () => PreferenceStorage,
  policy: EnvelopePolicy,
  serialized: string,
) {
  if (exceedsEnvelopeLimit(serialized, policy)) {
    return Object.freeze({ status: "over-limit" as const });
  }
  try {
    // Explicit writes may replace malformed data, but never a protected envelope.
    const { status } = readPreferenceEnvelope(storage, policy);
    if (isProtectedPreferenceStatus(status) || status === "unavailable") {
      return Object.freeze({ status });
    }
    storage().setItem(policy.storageKey, serialized);
  } catch {
    return Object.freeze({ status: "unavailable" as const });
  }
  return Object.freeze({ status: "saved" as const });
}
