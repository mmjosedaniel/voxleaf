# ADR-0092 — Keep a local catalog of opened books

## Status

Accepted for the desktop reader and browser preview.

## Context

A reader should be able to browse previously opened titles after restarting
VoxLeaf. The [checkpoint repository](ADR-0011-bounded-web-storage-reader-state.md)
stores up to 128 positions by exact book identity in recency order. Those
records contain no titles, authors or access to files. Using them as a catalog
would also remove older books whenever their checkpoints expired.

## Decision

The [desktop catalog](../../../apps/desktop/src/persistence/book-library.ts)
owns a separate IndexedDB database, `voxleaf.library`, version 1, with a
single `books` store keyed by `id`. A readable publication supplies its
existing exact-byte content ID, title and joined author names. Each display
field is limited to 1,024 Unicode code points. Replace control characters
with spaces in the display fields only. These values can reveal
reading history to anyone using the same profile. Keep them out of logs and
diagnostics. [ADR-0093](ADR-0093-windows-library-file-access.md) adds an
optional protected Windows location in the same record. Ignore a malformed
reference and keep the display fields. A manual open without a location
preserves an existing link. No migration is needed. The catalog holds no
plain paths, file handles, EPUB bytes, prose, images, audio or playback state.

The [application hook](../../../apps/desktop/src/persistence/use-book-library.ts)
orders startup, admission and removal. Keep up to 4,096 entries per profile
to bound the local sort. Check capacity and existing keys in the same write
transaction. Confirm changes after commit. Keep existing books at capacity
and let the reader remove an entry before adding another. Ignore malformed
records. Opening an unsupported later database version fails without
downgrading or clearing it.

Storage is best effort. A failed save can leave a temporary entry within
the same limit. Committed entries take priority over temporary ones. An
aborted removal of a known stored book keeps the entry and permits retry.
Attempt to remove even a temporary entry from the catalog in case a failed
startup read hid an existing record. If storage remains unavailable, explain
that the temporary entry was removed for this session only. Report trouble
without exposing raw errors. Leave file selection available. Other windows
see a snapshot until they reload or reconcile after a storage error.

After a storage failure, perform at most one reconciliation read per
subsequent successful operation. Merge confirmed records with pending
temporary entries and respect session-only removals. A write alone cannot
prove that startup loaded the whole list. Clear the availability warning
after a successful read accounts for pending entries. If a saved row
displaces a temporary one at capacity, retain only the pending identity
within the session limit. Do not retry writes or deletions automatically.

The [library view](../../../apps/desktop/src/BookLibrary.tsx) orders titles
with the interface locale and numeric collation, then authors, then content
ID. Page after sorting so the result is stable across page boundaries.
Identical files share one entry even after a rename. Number indistinguishable
editions without exposing their identifiers.

**Library** closes the book, drains admitted position writes and uses
the same narration containment as replacement. Windows attempts to read
the saved reference only on activation. Older rows and the browser preview
require selection. The [lifecycle](../../../apps/desktop/src/publication/reader-lifecycle.ts)
checks exact identity before activating the publication. On mismatch keep
the validated candidate inactive while the reader compares the books.
Confirmation activates that same candidate with its own checkpoint.
Retry or cancellation closes the pending publication. A matching file can
update its link after a move or rename. Keep the previous location and
report a failed update. Never search for the file or infer deletion.

### Windows retention

Extend the [uninstall choice](ADR-0047-separate-chatterbox-uninstall-retention.md)
to include the title and author history. Preserve both stores by default,
on repair and during update. The confirmation page takes precedence over
the switch. Only the explicit removal switch applies in silent or passive
mode. Explicit removal covers `Local Storage` and
`IndexedDB\http_tauri.localhost_0.indexeddb.leveldb` under the app's
`EBWebView\Default` profile. The second path is the observed store for
the packaged origin `http://tauri.localhost`. It covers that origin's
IndexedDB databases. The catalog stores bounded strings and uses no blobs.
Recheck the scope if the origin, storage layout or stored data changes.

The [NSIS hooks](../../../apps/desktop/src-tauri/windows/nsis-hooks.nsh)
validate ancestors and reject linked trees. Verify absence separately for
each target. Leave other origins' IndexedDB directories, other profiles
and EPUBs alone. Report incomplete cleanup so the reader can retry.
Removal across directories is not atomic. See the
[Windows instructions](../../user/windows-release.md#uninstall).

## Consequences and alternatives

The library starts empty for previous users. Opening an older book adds it
and can restore its [existing checkpoint](ADR-0071-reader-checkpoint-and-image-lifetime.md).
Removing an entry leaves the original file and progress alone. Profiles
are local to each app origin and can be cleared by the host.

A separate asynchronous store permits a larger, independently bounded
collection without rewriting the position envelope. Caching copies would
retain the book itself. A title, filename or location alone cannot
establish which edition owns a saved passage.

See the [reader guide](../../product/reader-settings-and-playback-controls.md#library).
