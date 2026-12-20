import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  MAX_LOCAL_EPUB_FILE_BYTES,
  type LocalEpubFileReadResult,
} from "./local-epub-file";

export type LibraryToken = `v1:${string}`;
export type LocalEpubSource = File | LibraryToken;

export function isLibraryToken(value: unknown): value is LibraryToken {
  return (
    typeof value === "string" &&
    value.length <= 16384 &&
    /^v1:(?:[0-9a-f]{2})+$/.test(value)
  );
}

export function canChooseLibraryFile(): boolean {
  return isTauri() && navigator.userAgent.includes("Windows");
}

// Only the native picker can issue a new location. Null means the reader
// dismissed it. An unavailable picker must not replace the current book.
export async function chooseLibraryFile(): Promise<
  LibraryToken | null | "unavailable"
> {
  try {
    const value = await invoke<unknown>("choose_library_epub");
    if (value === null || isLibraryToken(value)) return value;
  } catch {
    // Never forward native failures, file names or locations.
  }
  return "unavailable";
}

let sequence = 0;
let previousRead: Promise<void> | undefined;

export async function readLibraryFile(
  token: LibraryToken,
  signal: AbortSignal,
): Promise<LocalEpubFileReadResult> {
  if (!canChooseLibraryFile() || !isLibraryToken(token)) {
    return { status: "rejected", reason: "read-failed" };
  }
  // The native reader retains its one slot until cancellation finishes.
  // Only the latest non-aborted intent may start after that drain.
  await previousRead;
  if (signal.aborted) return { status: "cancelled" };
  const requestId = ++sequence;
  const cancel = () => {
    void invoke("cancel_library_epub_read", { requestId }).catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const read = invoke<unknown>("read_library_epub", { token, requestId });
    previousRead = read.then(
      () => undefined,
      () => undefined,
    );
    const value = await read;
    if (signal.aborted) return { status: "cancelled" };
    if (!(value instanceof ArrayBuffer || value instanceof Uint8Array)) {
      return { status: "rejected", reason: "read-failed" };
    }
    if (value.byteLength > MAX_LOCAL_EPUB_FILE_BYTES) {
      return { status: "rejected", reason: "too-large" };
    }
    return {
      status: "ready",
      bytes: value instanceof Uint8Array ? value : new Uint8Array(value),
    };
  } catch (error) {
    if (signal.aborted || error === "cancelled") return { status: "cancelled" };
    return {
      status: "rejected",
      reason: error === "too-large" ? "too-large" : "read-failed",
    };
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}
