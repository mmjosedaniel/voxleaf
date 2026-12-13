import { WebDriverClientError } from "../native-webdriver-client.mjs";
import { nativeSmokeInvariantFailureCode } from "../native-smoke-invariants.mjs";
import { nativeProcessObservationFailureCode } from "./resource-observation.mjs";

const FIXED_FAILURE_CODES = new Map([
  [
    "Native restart processes did not exit.",
    "native-restart-process-exit-timeout",
  ],
  [
    "Native restart process wait is invalid.",
    "native-restart-process-wait-invalid",
  ],
  ["Native smoke cleanup failed.", "native-cleanup-failed"],
  [
    "Native cleanup pre-DELETE capture failed.",
    "native-cleanup-pre-delete-capture",
  ],
  [
    "Native cleanup post-DELETE capture failed.",
    "native-cleanup-post-delete-capture",
  ],
  [
    "Native cleanup tree termination failed.",
    "native-cleanup-tree-termination",
  ],
  ["Native cleanup root stop failed.", "native-cleanup-root-stop"],
  [
    "Native owned-process cleanup could not be verified.",
    "native-process-ownership-unverified",
  ],
  ["Tauri WebDriver exited before startup.", "tauri-driver-exited"],
  ["Tauri WebDriver did not become ready.", "tauri-driver-timeout"],
  [
    "Native synthetic publication did not open.",
    "synthetic-publication-open-failed",
  ],
  [
    "Native publication raster image did not decode from a local object URL.",
    "synthetic-image-decode-failed",
  ],
  [
    "Native application did not clear the synthetic file selection.",
    "synthetic-selection-not-cleared",
  ],
  [
    "Native application exposed the synthetic fixture filename.",
    "synthetic-filename-exposed",
  ],
  [
    "Native application did not preserve the publication after picker cancellation.",
    "native-picker-cancellation-failed",
  ],
  [
    "Native application did not replace the ready publication.",
    "native-publication-replacement-failed",
  ],
  [
    "Native application did not reselect the same local file.",
    "native-same-file-reselection-failed",
  ],
  [
    "Native application did not cancel the stale local file read.",
    "native-file-read-cancellation-failed",
  ],
  [
    "Native application rejected the exact local file-size boundary before EPUB validation.",
    "native-exact-file-size-failed",
  ],
  [
    "Native application did not reject the local file-size maximum plus one.",
    "native-over-limit-file-size-failed",
  ],
  [
    "Native application did not recover after local file-ingress failures.",
    "native-file-ingress-recovery-failed",
  ],
  [
    "Native publication raster image remained mounted after close.",
    "synthetic-image-not-released",
  ],
  [
    "Native application did not persist the synthetic continuation locator.",
    "synthetic-position-not-persisted",
  ],
  [
    "Native application did not restore the synthetic continuation locator.",
    "synthetic-position-not-restored",
  ],
  [
    "Native saved-position restoration moved keyboard focus.",
    "synthetic-restoration-focus-moved",
  ],
  [
    "Native saved-position restoration remained pending.",
    "synthetic-restoration-pending",
  ],
  [
    "Native saved-position restoration reached an unexpected safe state.",
    "synthetic-restoration-unexpected-state",
  ],
  [
    "Native reader did not fit the approved narrow viewport.",
    "synthetic-narrow-layout-failed",
  ],
  [
    "Native reader skip or return navigation was not keyboard operable.",
    "synthetic-keyboard-skip-failed",
  ],
  [
    "Native reader did not preserve native scrolling-key behavior.",
    "synthetic-native-scroll-key-failed",
  ],
  [
    "Native reader navigation was not keyboard operable.",
    "synthetic-keyboard-navigation-failed",
  ],
  [
    "Native reader controls did not expose the approved keyboard order.",
    "synthetic-keyboard-order-failed",
  ],
  [
    "Native reader accessibility media behavior was unavailable.",
    "synthetic-accessibility-media-failed",
  ],
  [
    "Native reader zoom behavior was unavailable.",
    "synthetic-zoom-layout-failed",
  ],
  [
    "Native reader preferences were not persisted or restored.",
    "synthetic-preferences-not-restored",
  ],
  [
    "Native synchronization feasibility proof failed.",
    "synchronization-feasibility-failed",
  ],
  [
    "Native synchronized narration proof failed.",
    "synchronized-narration-proof-failed",
  ],
  [
    "Native synchronized narration cleanup failed.",
    "synchronized-narration-cleanup-failed",
  ],
  [
    "Native generated audio persistence was detected.",
    "generated-audio-persistence-detected",
  ],
  [
    "Native reader performance metrics were unavailable.",
    "reader-performance-metrics-unavailable",
  ],
  [
    "Native reader exceeded the approved performance limits.",
    "reader-performance-limit-exceeded",
  ],
  [
    "Native reader resources remained active after close.",
    "reader-resource-release-failed",
  ],
  [
    "Native over-limit reader recovery failed.",
    "reader-over-limit-recovery-failed",
  ],
  ["Native application root did not mount.", "application-root-not-mounted"],
  [
    "Native application main landmark is not visible.",
    "application-main-not-visible",
  ],
  [
    "Native application emitted a page or console error.",
    "application-runtime-error",
  ],
  [
    "Native application attempted an external request.",
    "external-request-observed",
  ],
  [
    "Native TTS protocol probe did not deliver bounded binary audio.",
    "tts-protocol-probe-failed",
  ],
  [
    "Native TTS protocol probe response was invalid.",
    "tts-protocol-probe-response-invalid",
  ],
  [
    "Native TTS protocol probe command was unavailable.",
    "tts-protocol-probe-unavailable",
  ],
  [
    "Native TTS protocol probe returned a serialized array.",
    "tts-protocol-probe-serialized-array",
  ],
  [
    "Native TTS protocol probe returned an unknown binary object.",
    "tts-protocol-probe-unknown-binary",
  ],
  [
    "Native TTS protocol probe returned an unsupported binary view.",
    "tts-protocol-probe-unsupported-view",
  ],
  [
    "Native TTS supervisor host matrix failed.",
    "tts-supervisor-host-matrix-failed",
  ],
  [
    "Native TTS service lifecycle probe failed.",
    "tts-service-lifecycle-probe-failed",
  ],
  ["Native driver logs were invalid.", "native-driver-log-invalid"],
  ["RPI image source capacity exceeded.", "rpi-source-capacity"],
  ["RPI offscreen image retained its source.", "rpi-source-retirement"],
  ["RPI image owner cleanup failed.", "rpi-owner-cleanup"],
  [
    "RPI appearance replaced the canonical checkpoint.",
    "rpi-appearance-checkpoint",
  ],
  ["RPI close replaced the canonical checkpoint.", "rpi-close-checkpoint"],
  [
    "RPI canonical checkpoint did not survive process restart.",
    "rpi-restart-checkpoint",
  ],
]);

export function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function failureCode(error) {
  if (error instanceof WebDriverClientError) {
    return error.code;
  }
  const invariantCode = nativeSmokeInvariantFailureCode(error);
  if (invariantCode !== undefined) {
    return invariantCode;
  }
  const processCode = nativeProcessObservationFailureCode(error);
  if (processCode !== undefined) return processCode;
  if (!(error instanceof Error)) {
    return "unexpected-error";
  }
  return FIXED_FAILURE_CODES.get(error.message) ?? "unexpected-error";
}

export function nativeSmokeFailureCodes(error) {
  const pending = [error];
  const codes = new Set();
  // Keep diagnostics bounded even for cyclic causes or large aggregates. Only
  // fixed codes escape; raw errors can contain paths, driver data or book text.
  for (let index = 0; index < pending.length; index++) {
    const current = pending[index];
    if (nativeProcessObservationFailureCode(current) !== undefined) {
      codes.add("native-process-ownership-unverified");
    }
    codes.add(failureCode(current));
    if (current instanceof AggregateError) {
      pending.push(...current.errors.slice(0, 16 - pending.length));
    } else if (current instanceof Error && current.cause !== undefined) {
      if (pending.length < 16) pending.push(current.cause);
    }
  }
  return [...codes];
}
