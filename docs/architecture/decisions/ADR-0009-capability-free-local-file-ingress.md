# ADR-0009: Use capability-free WebView file selection for local EPUB ingress

## Status

Accepted for the WebView file input. [ADR-0093](ADR-0093-windows-library-file-access.md)
adds a Windows picker for reopening saved books. The WebView input reads the selected file with
[FileReader](../../../apps/desktop/src/file-ingress/local-epub-file.ts).
The reader transfers bounded bytes into the publication session without
giving the renderer filesystem permissions or host paths. The
[native commands](../../../apps/desktop/src-tauri/src/main.rs) for speech,
compatibility and packages are independent of EPUB selection.

## Context

VoxLeaf needs to let a user select one local EPUB and transfer only its bounded bytes into the framework-independent `@voxleaf/epub` opener. ADR-0007 limits compressed input to 100 MiB and prohibits host paths, filesystem access, extraction, persistence, and network access inside the EPUB package. ADR-0001 requires evidence before the desktop adds a Tauri command, plugin, or capability.

The original Windows comparison considered a browser file input, Tauri
dialog and filesystem plugins, and custom Rust dialog and read commands.

The boundary also needs cancellation and stale-result protection. `File.arrayBuffer()` creates suitable in-memory bytes but does not expose an operation that can abort an active browser read. The browser `FileReader` API provides the same local in-memory result with an explicit `abort()` operation.

## Decision

Use an application-owned `<input type="file" accept=".epub,application/epub+zip">` in the Tauri WebView and read the selected `File` through `FileReader.readAsArrayBuffer`.

This is a browser-platform boundary and requires no Tauri frontend API, command, plugin, capability, Rust change, production dependency, host-path contract, or CSP change. The `accept` value is only a picker hint; it is not trusted as validation.

The desktop boundary must:

- reject a non-safe, negative, or greater-than-100-MiB reported size before constructing a reader;
- permit exactly 100 MiB and reject the next byte;
- keep at most one application-owned active read, abort it when a replacement selection starts or the owning UI unmounts, and reject every stale completion by request identity;
- verify after the read that the returned `ArrayBuffer` length exactly matches the preflighted `File.size` and remains within the 100-MiB ceiling;
- expose only a caller-owned `Uint8Array` or a closed `cancelled`/fixed-reason rejected result;
- clear the input value after capturing the `File` so selecting the same file again produces a new selection;
- treat picker cancellation as a normal content-free state; and
- never return, display, persist, or log the `File`, filename, host path, MIME claim, raw browser error, bytes, or rejected value.

The desktop passes bounded bytes to the
[publication session](../../../apps/desktop/src/publication/publication-session.ts)
and `openEpubPublication`. Replacement aborts an active read and closes the
prior session. Stale results cannot become visible. Cancelling the picker
preserves the ready or idle state. Only validated title and authors or a
fixed outcome reach the opening UI.

### Evidence

Deterministic desktop tests cover the file-input accept hint, small reads, exact/max-plus-one size preflight, invalid sizes, byte-length mismatch, fixed failure mapping, active-read abort, picker cancellation, same-owner cleanup, stale-completion rejection, cleared input state, and absence of a private filename from rendered UI.

The packaged WebView2 probe exercised reselection, cancellation,
replacement, cleared input and recovery without displaying filenames.
A 104,857,600-byte invalid file reached package validation. The next byte
triggered rejection before reading. A controlled pending `FileReader`
made replacement cancellation deterministic. The other reads used native
WebView2. See [testing](../../development/testing.md) for current commands.

## Consequences

- The WebView input alone requires no native IPC or filesystem permission.
- Browser file bytes are transient and bounded to one 100-MiB read owned by the open flow. After handoff, the UI and coordinator retain no separate byte reference; the opened publication owns only the package state required for its explicit lifecycle.
- The desktop repeats ADR-0007's compressed-input ceiling as an early resource guard; `@voxleaf/epub` remains the security authority and validates the bytes again during every open.
- Filename extension and MIME type remain untrusted. A renamed or malformed file reaches EPUB validation only after the size gate.
- An automatically updated WebView2 runtime remains part of the platform matrix. The native selection probe must be repeated after material WebView/Tauri changes or if file selection regresses.
- [ADR-0093](ADR-0093-windows-library-file-access.md) records the later one-click reopening requirement and its narrow native boundary.

## Alternatives considered

### Use `File.arrayBuffer()`

Rejected for the cancellable boundary. It is smaller syntactically but offers no handle for aborting an in-flight read. `FileReader` preserves the capability-free browser design while bounding active work through `abort()`.

### Add official Tauri dialog and filesystem plugins

Rejected because the native release probe satisfied selection, cancellation, reselection, and size-boundary behavior without a plugin, path contract, dependency, or capability. Plugins remain a fallback only if a future demonstrated requirement cannot be met by the WebView boundary.

### Add repository-owned Rust commands

Rejected because they would create a new IPC/path/error/permission boundary and duplicate browser behavior that already works. A custom command requires separate evidence that official narrowly scoped capabilities cannot satisfy a future requirement.

### Stream the selected file incrementally

Deferred. The accepted EPUB opener currently requires one complete `Uint8Array`, and the 100-MiB absolute limit bounds the browser read. A streaming ingress would not remove the package's complete-input requirement without a separately planned public contract and ingestion redesign.
